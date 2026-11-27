import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PersonalVocabRecord, VocabSenseOption, VocabSyncCardUpsert } from '../../src/core/vocab/types';
import {
  clearJwksCache,
  constantTimeEqual,
  verifyAccessJwt,
  verifyExtAuth,
  type VocabD1Database,
  type VocabD1PreparedStatement,
  type VocabEnv,
  type VocabR2Bucket,
} from './_lib/auth';
import {
  BARE_DISAMBIGUATION_SCHEMA,
  GROQ_DEFAULT_MODEL,
  GROQ_FALLBACK_MODEL,
  WORKERS_AI_PRIMARY_MODEL,
  runContextualLookup,
} from './_lib/contextTranslator';
import {
  buildDictSenseOption,
  buildMwAudioUrl,
  cacheAudioToR2,
  lookupPhase1,
  parseGtxResponse,
  resolveMwSubdir,
} from './_lib/dictSources';
import {
  AI_IMAGE_DAILY_CAP,
  AI_IMAGE_QUOTA_EXCEEDED_MSG,
  FLUX_MODEL,
  WIKIMEDIA_USER_AGENT,
  detectAllowedImageMagicBytes,
  handleImageRequest,
  type ImageProviderEnv,
} from './_lib/imageProviders';
import { mergeSrsCard, mergeVocabRecord } from './_lib/syncSeq';
import { onRequest as onCaptureRequest } from './ext/capture';
import { MAX_LEMMAS_BYTES, MAX_LEMMAS_COUNT, onRequest as onLemmasRequest } from './ext/lemmas';
import { onRequest as onRecentRequest } from './ext/recent';
import { onRequest as onImageRequest } from './vocab/image';
import { onRequest as onMediaRequest } from './vocab/media/[[path]]';
import { onRequest as onSyncRequest } from './vocab/sync';

/**
 * Lightweight in-memory mock for Cloudflare D1 supporting the 6 tables of 0001_vocab_studio.sql.
 */
function createMockD1() {
  const personalVocab = new Map<
    string,
    { id: string; lemma: string; payload_json: string; status: string; updated_at: number; server_seq: number; deleted_at: number | null }
  >();
  const srsCards = new Map<
    string,
    { card_id: string; item_id: string; payload_json: string; reps: number; last_review: number | null; updated_at: number; server_seq: number }
  >();
  const dictCache = new Map<string, { lemma: string; payload_json: string; expires_at: number }>();
  const contextCache = new Map<string, { lemma: string; sentence_hash: string; payload_json: string; expires_at: number }>();
  const dailyQuotas = new Map<string, { day_key: string; ai_enrich_count: number; ai_image_count: number }>();
  let seqCounter = 0;

  const makeStmt = (sql: string, bound: unknown[] = []): VocabD1PreparedStatement => ({
    bind(...values: unknown[]) {
      return makeStmt(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s.startsWith('UPDATE sync_seq_counter SET seq = seq + 1')) {
        seqCounter += 1;
        return { seq: seqCounter } as T;
      }
      if (s.startsWith('SELECT seq FROM sync_seq_counter')) {
        return { seq: seqCounter } as T;
      }
      if (s.startsWith('SELECT payload_json FROM dict_cache')) {
        const [lemma, now] = bound as [string, number];
        const row = dictCache.get(lemma);
        if (row && row.expires_at > now) return { payload_json: row.payload_json } as T;
        return null;
      }
      if (s.startsWith('SELECT payload_json FROM context_cache')) {
        const [lemma, sentenceHash, now] = bound as [string, string, number];
        const row = contextCache.get(`${lemma}::${sentenceHash}`);
        if (row && row.expires_at > now) return { payload_json: row.payload_json } as T;
        return null;
      }
      if (s.startsWith('SELECT ai_enrich_count FROM daily_quotas')) {
        const [dayKey] = bound as [string];
        const row = dailyQuotas.get(dayKey);
        return row ? ({ ai_enrich_count: row.ai_enrich_count } as T) : null;
      }
      if (s.startsWith('SELECT ai_image_count FROM daily_quotas')) {
        const [dayKey] = bound as [string];
        const row = dailyQuotas.get(dayKey);
        return row ? ({ ai_image_count: row.ai_image_count } as T) : null;
      }
      if (s.startsWith('SELECT payload_json FROM personal_vocab WHERE id = ?')) {
        const [id] = bound as [string];
        const row = personalVocab.get(id);
        return row ? ({ payload_json: row.payload_json } as T) : null;
      }
      if (s.startsWith('SELECT card_id, item_id, payload_json, reps, last_review, updated_at FROM srs_cards_sync')) {
        const [cardId] = bound as [string];
        const row = srsCards.get(cardId);
        return row ? (row as unknown as T) : null;
      }
      return null;
    },
    async all<T = Record<string, unknown>>() {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s.includes('FROM personal_vocab WHERE server_seq > ?')) {
        const [sinceSeq] = bound as [number];
        const results = Array.from(personalVocab.values())
          .filter((r) => r.server_seq > sinceSeq)
          .sort((a, b) => a.server_seq - b.server_seq)
          .map((r) => ({ payload_json: r.payload_json, server_seq: r.server_seq }));
        return { results: results as T[], success: true };
      }
      if (s.includes('FROM srs_cards_sync WHERE server_seq > ?')) {
        const [sinceSeq] = bound as [number];
        const results = Array.from(srsCards.values())
          .filter((r) => r.server_seq > sinceSeq)
          .sort((a, b) => a.server_seq - b.server_seq)
          .map((r) => ({
            card_id: r.card_id,
            item_id: r.item_id,
            payload_json: r.payload_json,
            server_seq: r.server_seq,
          }));
        return { results: results as T[], success: true };
      }
      if (s.includes('FROM personal_vocab WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 15')) {
        const results = Array.from(personalVocab.values())
          .filter((r) => r.deleted_at === null)
          .sort((a, b) => b.updated_at - a.updated_at)
          .slice(0, 15)
          .map((r) => ({ payload_json: r.payload_json }));
        return { results: results as T[], success: true };
      }
      if (s.includes("FROM personal_vocab WHERE deleted_at IS NULL AND status = 'active'")) {
        const results = Array.from(personalVocab.values())
          .filter((r) => r.deleted_at === null && r.status === 'active')
          .sort((a, b) => b.updated_at - a.updated_at)
          .slice(0, 1200)
          .map((r) => ({
            id: r.id,
            lemma: r.lemma,
            payload_json: r.payload_json,
            status: r.status,
            updated_at: r.updated_at,
          }));
        return { results: results as T[], success: true };
      }
      if (s === 'SELECT item_id, payload_json FROM srs_cards_sync') {
        const results = Array.from(srsCards.values()).map((r) => ({
          item_id: r.item_id,
          payload_json: r.payload_json,
        }));
        return { results: results as T[], success: true };
      }
      return { results: [], success: true };
    },
    async run() {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s.startsWith('INSERT OR REPLACE INTO dict_cache')) {
        const [lemma, payload_json, expires_at] = bound as [string, string, number];
        dictCache.set(lemma, { lemma, payload_json, expires_at });
      } else if (s.startsWith('INSERT OR REPLACE INTO context_cache')) {
        const [lemma, sentence_hash, payload_json, expires_at] = bound as [string, string, string, number];
        contextCache.set(`${lemma}::${sentence_hash}`, { lemma, sentence_hash, payload_json, expires_at });
      } else if (s.startsWith('INSERT INTO daily_quotas')) {
        const [dayKey] = bound as [string];
        const cur = dailyQuotas.get(dayKey) ?? { day_key: dayKey, ai_enrich_count: 0, ai_image_count: 0 };
        if (s.includes('ai_image_count = ai_image_count + 1')) {
          cur.ai_image_count += 1;
        } else {
          cur.ai_enrich_count += 1;
        }
        dailyQuotas.set(dayKey, cur);
      } else if (s.startsWith('INSERT OR REPLACE INTO personal_vocab')) {
        const [id, lemma, payload_json, status, updated_at, server_seq, deleted_at] = bound as [
          string,
          string,
          string,
          string,
          number,
          number,
          number | null,
        ];
        personalVocab.set(id, { id, lemma, payload_json, status, updated_at, server_seq, deleted_at });
      } else if (s.startsWith('INSERT OR REPLACE INTO srs_cards_sync')) {
        const [card_id, item_id, payload_json, reps, last_review, updated_at, server_seq] = bound as [
          string,
          string,
          string,
          number,
          number | null,
          number,
          number,
        ];
        srsCards.set(card_id, { card_id, item_id, payload_json, reps, last_review, updated_at, server_seq });
      }
      return { success: true };
    },
  });

  const db: VocabD1Database = {
    prepare(query: string) {
      return makeStmt(query);
    },
    async batch<T = Record<string, unknown>>(statements: VocabD1PreparedStatement[]) {
      const out = [];
      for (const st of statements) out.push(await st.run());
      return out as Array<{ results?: T[]; success?: boolean; meta?: Record<string, unknown> }>;
    },
  };

  return { db, personalVocab, srsCards, dictCache, contextCache, dailyQuotas };
}

function createMockR2() {
  const store = new Map<string, { bytes: Uint8Array; contentType?: string }>();
  const bucket: VocabR2Bucket = {
    async head(key: string) {
      const item = store.get(key);
      if (!item) return null;
      return {
        key,
        size: item.bytes.byteLength,
        httpMetadata: { contentType: item.contentType },
      };
    },
    async get(key: string, options) {
      const item = store.get(key);
      if (!item) return null;
      const total = item.bytes.byteLength;
      let slice = item.bytes;
      if (options?.range) {
        if (options.range.suffix !== undefined) {
          const len = Math.min(options.range.suffix, total);
          slice = item.bytes.slice(total - len);
        } else if (options.range.offset !== undefined) {
          const start = options.range.offset;
          const end =
            options.range.length !== undefined ? start + options.range.length : total;
          slice = item.bytes.slice(start, end);
        }
      }
      return {
        key,
        size: total,
        httpMetadata: { contentType: item.contentType },
        body: slice,
      };
    },
    async put(key: string, value, options) {
      const bytes =
        value instanceof Uint8Array
          ? value
          : value instanceof ArrayBuffer
            ? new Uint8Array(value)
            : typeof value === 'string'
              ? new TextEncoder().encode(value)
              : new Uint8Array();
      store.set(key, { bytes, contentType: options?.httpMetadata?.contentType });
      return { key, size: bytes.byteLength, httpMetadata: options?.httpMetadata };
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) store.delete(k);
    },
  };
  return { bucket, store };
}

function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createSignedTestJwt(
  payload: Record<string, unknown>,
  kid = 'test-kid-1',
): Promise<{ token: string; publicJwk: JsonWebKey }> {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const publicJwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey & {
    kid?: string;
    alg?: string;
    use?: string;
  };
  publicJwk.kid = kid;
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';

  const headerSeg = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid }));
  const payloadSeg = toBase64Url(JSON.stringify(payload));
  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, signingInput);
  const sigSeg = toBase64Url(new Uint8Array(signature));
  return { token: `${headerSeg}.${payloadSeg}.${sigSeg}`, publicJwk };
}

describe('0001_vocab_studio.sql migration', () => {
  it('defines all 6 required D1 tables with composite PK on context_cache and singleton sync_seq_counter', () => {
    const sqlPath = path.resolve(process.cwd(), 'functions/migrations/0001_vocab_studio.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS personal_vocab');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS srs_cards_sync');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS dict_cache');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS context_cache');
    expect(sql).toContain('PRIMARY KEY (lemma, sentence_hash)');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS daily_quotas');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS sync_seq_counter');
    expect(sql).toContain('CHECK (id = 1)');
  });
});

describe('1. auth.ts — constant-time X-IceElse-Key & WebCrypto RS256 JWKS cache', () => {
  beforeEach(() => {
    clearJwksCache();
  });

  it('compares strings in constant time and rejects invalid X-IceElse-Key with 401 + nosniff', async () => {
    expect(constantTimeEqual('secret-key-123', 'secret-key-123')).toBe(true);
    expect(constantTimeEqual('secret-key-123', 'secret-key-124')).toBe(false);
    expect(constantTimeEqual('short', 'longer-secret')).toBe(false);

    const req = new Request('https://iceelse.pages.dev/api/ext/recent', {
      headers: { 'X-IceElse-Key': 'wrong-key' },
    });
    const res = await verifyExtAuth(req, { EXT_API_KEY: 'right-key' });
    expect(res).not.toBeNull();
    expect(res!.status).toBe(401);
    expect(res!.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res!.headers.get('Cache-Control')).toBe('no-store');
  });

  it('verifies RS256 Access JWT with WebCrypto and caches JWKS certs across calls (TTL 1h)', async () => {
    const now = Date.now();
    const aud = 'test-aud-tag-123';
    const { token, publicJwk } = await createSignedTestJwt({
      aud: [aud],
      exp: Math.floor(now / 1000) + 3600,
      sub: 'service-token-1',
    });

    const mockFetch = vi.fn(async () => new Response(JSON.stringify({ keys: [publicJwk] }), { status: 200 }));

    const first = await verifyAccessJwt(token, 'iceelse.cloudflareaccess.com', aud, {
      fetchImpl: mockFetch as unknown as typeof fetch,
      now,
    });
    expect(first.ok).toBe(true);

    const second = await verifyAccessJwt(token, 'iceelse.cloudflareaccess.com', aud, {
      fetchImpl: mockFetch as unknown as typeof fetch,
      now: now + 10 * 60 * 1000, // +10 min still inside 1h TTL
    });
    expect(second.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Full verifyExtAuth passes with valid key + valid JWT
    const reqOk = new Request('https://iceelse.pages.dev/api/ext/lookup', {
      headers: {
        'X-IceElse-Key': 'super-secret',
        'Cf-Access-Jwt-Assertion': token,
      },
    });
    const authRes = await verifyExtAuth(
      reqOk,
      {
        EXT_API_KEY: 'super-secret',
        CF_ACCESS_AUD: aud,
        CF_ACCESS_TEAM_DOMAIN: 'iceelse.cloudflareaccess.com',
      },
      { fetchImpl: mockFetch as unknown as typeof fetch, now },
    );
    expect(authRes).toBeNull();

    // Tampered token rejected with 403
    const tampered = `${token.slice(0, -4)}AAAA`;
    const reqBad = new Request('https://iceelse.pages.dev/api/ext/lookup', {
      headers: {
        'X-IceElse-Key': 'super-secret',
        'Cf-Access-Jwt-Assertion': tampered,
      },
    });
    const badRes = await verifyExtAuth(
      reqBad,
      {
        EXT_API_KEY: 'super-secret',
        CF_ACCESS_AUD: aud,
        CF_ACCESS_TEAM_DOMAIN: 'iceelse.cloudflareaccess.com',
      },
      { fetchImpl: mockFetch as unknown as typeof fetch, now },
    );
    expect(badRes?.status).toBe(403);
  });
});

describe('2. dictSources.ts — MW subdir, gtx dj=1, no MyMemory, dict_cache hygiene, R2 audio', () => {
  it('resolves all 4 Merriam-Webster audio subdirectory branches (BV-21)', () => {
    expect(resolveMwSubdir('bixample')).toBe('bix');
    expect(resolveMwSubdir('ggalpha')).toBe('gg');
    expect(resolveMwSubdir('9lives')).toBe('number');
    expect(resolveMwSubdir('_underscore')).toBe('number');
    expect(resolveMwSubdir('Sanction01')).toBe('s');
    expect(buildMwAudioUrl('bix01')).toBe(
      'https://media.merriam-webster.com/audio/prons/en/us/mp3/bix/bix01.mp3',
    );
  });

  it('parses gtx dj=1&sl=en JSON, rejects untranslated echo (trans === q), never calls MyMemory, and forbids disambiguation in dict_cache', async () => {
    const echoResult = parseGtxResponse('sanction', {
      sentences: [{ trans: 'Sanction', orig: 'sanction' }],
    });
    expect(echoResult.primaryTranslation).toBeNull();
    expect(echoResult.senses).toHaveLength(0);

    const mockD1 = createMockD1();
    const mockR2 = createMockR2();
    const calledUrls: string[] = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.includes('translate.googleapis.com')) {
        return new Response(
          JSON.stringify({
            sentences: [{ trans: 'lệnh trừng phạt', orig: 'sanction' }],
            dict: [
              {
                pos: 'noun',
                entry: [
                  { word: 'lệnh trừng phạt', reverse_translation: ['penalty', 'sanction'] },
                  { word: 'sự phê chuẩn', reverse_translation: ['approval', 'authorization'] },
                ],
              },
            ],
            definitions: [
              {
                pos: 'noun',
                entry: [
                  { gloss: 'a threatened penalty for disobeying a law or rule' },
                  { gloss: 'official permission or approval for an action' },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.dictionaryapi.dev')) {
        return new Response(
          JSON.stringify([
            {
              phonetics: [
                {
                  text: '/ˈsæŋk.ʃən/',
                  audio: 'https://cdn.example.com/sanction-us.mp3',
                },
              ],
            },
          ]),
          { status: 200 },
        );
      }
      if (url.includes('cdn.example.com/sanction-us.mp3')) {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x01]), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const env: VocabEnv = { VOCAB_DB: mockD1.db, VAULT_BUCKET: mockR2.bucket };
    const phase1 = await lookupPhase1('sanction', env, {
      fetchImpl: mockFetch as unknown as typeof fetch,
      cacheAudio: true,
    });

    // Never calls MyMemory
    expect(calledUrls.some((u) => u.toLowerCase().includes('mymemory'))).toBe(false);
    expect(phase1.data.senses.length).toBeGreaterThanOrEqual(2);
    expect(phase1.data.ipaUs).toBe('/ˈsæŋk.ʃən/');
    expect(phase1.data.audioUsUrl).toBe('/api/vocab/media/audio/sanction-us.mp3');
    expect(mockR2.store.has('user-media/audio/sanction-us.mp3')).toBe(true);

    // dict_cache MUST NOT contain disambiguation
    const rawCache = mockD1.dictCache.get('sanction')?.payload_json ?? '';
    expect(rawCache).toBeTruthy();
    expect(JSON.parse(rawCache)).not.toHaveProperty('disambiguation');

    // Direct R2 cacheAudioToR2 hit test
    const cachedUrl = await cacheAudioToR2(
      'sanction',
      'https://cdn.example.com/sanction-us.mp3',
      mockR2.bucket,
      mockFetch as unknown as typeof fetch,
    );
    expect(cachedUrl).toBe('/api/vocab/media/audio/sanction-us.mp3');
  });
});

describe('3. contextTranslator.ts — Qwen3 BV-25 params, reasoning_content fallback, context_cache isolation, provider rotation', () => {
  const twoSenses: VocabSenseOption[] = [
    buildDictSenseOption({
      lemma: 'sanction',
      pos: 'n',
      meaningVi: 'lệnh trừng phạt',
      primaryTerm: 'penalty',
      definitionEn: 'a threatened penalty for disobeying a law',
    }),
    buildDictSenseOption({
      lemma: 'sanction',
      pos: 'n',
      meaningVi: 'sự phê chuẩn',
      primaryTerm: 'approval',
      definitionEn: 'official permission or approval for an action',
    }),
  ];

  it('sends enable_thinking:false + bare json_schema to Qwen3, reads reasoning_content when content is null, and isolates context_cache per sentence', async () => {
    const mockD1 = createMockD1();
    const aiCalls: Array<{ model: string; inputs: Record<string, unknown> }> = [];

    const env: VocabEnv = {
      VOCAB_DB: mockD1.db,
      AI: {
        async run(model, inputs) {
          aiCalls.push({ model, inputs });
          const userMsg = String((inputs.messages as Array<{ content: string }>)[1]?.content ?? '');
          const isApproval = userMsg.includes('council gave its sanction');
          return {
            choices: [
              {
                message: {
                  content: null,
                  reasoning_content: JSON.stringify({
                    matchedSenseIndex: isApproval ? 1 : 0,
                    confidence: 'high',
                    sourceSentenceVi: isApproval
                      ? 'Hội đồng đã chính thức phê chuẩn kế hoạch.'
                      : 'Chính phủ áp đặt lệnh trừng phạt kinh tế.',
                    whyInContextVi: isApproval ? 'Đi với gave its sanction' : 'Đi với impose economic sanctions',
                  }),
                },
              },
            ],
          };
        },
      },
    };

    const res1 = await runContextualLookup(
      {
        term: 'sanction',
        sourceSentence: 'The government imposed tough economic sanctions on the regime.',
        clientSenses: twoSenses,
      },
      env,
      { fetchImpl: vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch },
    );

    expect(aiCalls[0]?.model).toBe(WORKERS_AI_PRIMARY_MODEL);
    expect(aiCalls[0]?.inputs.chat_template_kwargs).toEqual({ enable_thinking: false });
    expect(aiCalls[0]?.inputs.response_format).toEqual({
      type: 'json_schema',
      json_schema: BARE_DISAMBIGUATION_SCHEMA,
    });
    expect(res1.disambiguation.matchedSenseIndex).toBe(0);
    expect(res1.disambiguation.mode).toBe('matched_context');
    expect(res1.providerUsed).toBe('workers_ai');

    // Second sentence with SAME lemma MUST NOT hit first sentence's context_cache!
    const res2 = await runContextualLookup(
      {
        term: 'sanction',
        sourceSentence: 'The council gave its sanction to the historic renovation plan.',
        clientSenses: twoSenses,
      },
      env,
      { fetchImpl: vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch },
    );
    expect(res2.disambiguation.matchedSenseIndex).toBe(1);
    expect(mockD1.contextCache.size).toBe(2);

    // Repeating first sentence hits context_cache without calling AI again
    const prevAiCount = aiCalls.length;
    const res1Cached = await runContextualLookup(
      {
        term: 'sanction',
        sourceSentence: 'The government imposed tough economic sanctions on the regime.',
        clientSenses: twoSenses,
      },
      env,
      { fetchImpl: vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch },
    );
    expect(res1Cached.providerUsed).toBe('cache');
    expect(res1Cached.disambiguation.matchedSenseIndex).toBe(0);
    expect(aiCalls.length).toBe(prevAiCount);
  });

  it('rotates Workers AI -> Groq (never llama-3.3-70b-versatile) -> Gemini -> Phase 1 fallback without 500', async () => {
    const groqModelsUsed: string[] = [];
    const geminiUrls: string[] = [];

    const mockFetchGroqFailGeminiOk = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('api.groq.com')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { model: string };
        groqModelsUsed.push(body.model);
        return new Response('rate limited', { status: 429 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        geminiUrls.push(url);
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        matchedSenseIndex: 1,
                        confidence: 'high',
                        sourceSentenceVi: 'Hội đồng phê chuẩn đề xuất.',
                        whyInContextVi: 'Ngữ cảnh cấp phép chính thức',
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 500 });
    });

    const envWithAll: VocabEnv = {
      AI: {
        async run() {
          throw new Error('Workers AI down');
        },
      },
      GROQ_API_KEY: 'gsk_test',
      GEMINI_API_KEY: 'gem_test',
    };

    const res = await runContextualLookup(
      {
        term: 'sanction',
        sourceSentence: 'The council gave its sanction to the project.',
        clientSenses: twoSenses,
      },
      envWithAll,
      { fetchImpl: mockFetchGroqFailGeminiOk as unknown as typeof fetch },
    );

    expect(groqModelsUsed).toEqual([GROQ_DEFAULT_MODEL, GROQ_FALLBACK_MODEL]);
    expect(groqModelsUsed).not.toContain('llama-3.3-70b-versatile');
    expect(geminiUrls[0]).toContain('gemini-3.0-flash-lite');
    expect(res.providerUsed).toBe('gemini');
    expect(res.disambiguation.matchedSenseIndex).toBe(1);

    // Out-of-bounds index downgraded to null + low confidence, and 0-AI env never crashes
    const resZeroAi = await runContextualLookup(
      {
        term: 'sanction',
        sourceSentence: 'The council gave its sanction.',
        clientSenses: twoSenses,
      },
      {},
      { fetchImpl: vi.fn(async () => new Response('', { status: 500 })) as unknown as typeof fetch },
    );
    expect(resZeroAi.disambiguation.matchedSenseIndex).toBeNull();
    expect(resZeroAi.disambiguation.confidence).toBe('low');
    expect(resZeroAi.senses).toHaveLength(2);
  });
});

describe('4. sync.ts, ext/capture.ts & ext/recent.ts — monotonic server_seq, soft-delete, mergeSrsCard', () => {
  it('merges SRS cards without ever regressing reps or lastReview, and respects deletedAt', () => {
    const highReps: VocabSyncCardUpsert = {
      cardId: 'c1',
      itemId: 'pvocab:sanction_123456',
      payload: { lapses: 1 },
      reps: 5,
      lastReview: 1000,
      updatedAt: 1000,
    };
    const staleLowReps: VocabSyncCardUpsert = {
      cardId: 'c1',
      itemId: 'pvocab:sanction_123456',
      payload: { lapses: 0 },
      reps: 2,
      lastReview: 2000,
      updatedAt: 9999,
    };
    expect(mergeSrsCard(highReps, staleLowReps).reps).toBe(5);
    expect(mergeSrsCard(staleLowReps, highReps).reps).toBe(5);

    const deletedRec: PersonalVocabRecord = {
      id: 'pvocab:sanction_111111',
      term: 'sanction',
      lemma: 'sanction',
      senseKey: 'dict:sanction:n:penalty',
      senseSource: 'dict',
      pos: ['n'],
      meaningVi: 'lệnh trừng phạt',
      tags: [],
      status: 'inbox',
      enrichStatus: 'ready',
      rescueCount: 0,
      exposures: 0,
      usedInOutputCount: 0,
      encounterCount: 1,
      captureOrigin: 'extension_quick',
      createdAt: 100,
      updatedAt: 500,
      deletedAt: 500,
    };
    const staleEdit: PersonalVocabRecord = {
      ...deletedRec,
      updatedAt: 400,
      deletedAt: null,
    };
    expect(mergeVocabRecord(deletedRec, staleEdit).deletedAt).toBe(500);
  });

  it('allocates monotonic server_seq across sync & capture and serves recent 15 items', async () => {
    const mockD1 = createMockD1();
    const env: VocabEnv = { VOCAB_DB: mockD1.db, EXT_API_KEY: 'k1' };
    const sense = buildDictSenseOption({
      lemma: 'mitigate',
      pos: 'v',
      meaningVi: 'giảm nhẹ',
      primaryTerm: 'alleviate',
    });

    const capturePayload = {
      clientId: 'uuid-1',
      term: 'mitigate',
      selectedSenses: [sense],
      sourceSentence: 'Policies help mitigate climate risks.',
      captureOrigin: 'extension_quick',
    };

    const cap1 = await onCaptureRequest({
      request: new Request('https://iceelse.pages.dev/api/ext/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-IceElse-Key': 'k1' },
        body: JSON.stringify(capturePayload),
      }),
      env,
    });
    expect(cap1.status).toBe(200);
    const body1 = (await cap1.json()) as { saved: Array<{ record: PersonalVocabRecord; serverSeq: number; alreadyExisted: boolean }> };
    expect(body1.saved[0]!.serverSeq).toBe(1);
    expect(body1.saved[0]!.alreadyExisted).toBe(false);

    // Capturing same sense again bumps encounterCount & allocates seq=2
    const cap2 = await onCaptureRequest({
      request: new Request('https://iceelse.pages.dev/api/ext/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-IceElse-Key': 'k1' },
        body: JSON.stringify({ ...capturePayload, clientId: 'uuid-2' }),
      }),
      env,
    });
    const body2 = (await cap2.json()) as { saved: Array<{ record: PersonalVocabRecord; serverSeq: number; alreadyExisted: boolean }> };
    expect(body2.saved[0]!.serverSeq).toBe(2);
    expect(body2.saved[0]!.alreadyExisted).toBe(true);
    expect(body2.saved[0]!.record.encounterCount).toBe(2);

    // Sync pulls delta > 0 and merges SRS card
    const syncRes = await onSyncRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sinceSeq: 0,
          vocabUpserts: [],
          cardUpserts: [
            {
              cardId: 'card-1',
              itemId: body1.saved[0]!.record.id,
              payload: { state: 2, stability: 12 },
              reps: 4,
              lastReview: 10000,
              updatedAt: 10000,
            },
          ],
        }),
      }),
      env,
    });
    expect(syncRes.status).toBe(200);
    const syncBody = (await syncRes.json()) as { latestSeq: number; vocabChanges: unknown[]; cardChanges: Array<{ payload: Record<string, unknown> }> };
    expect(syncBody.latestSeq).toBe(3);
    expect(syncBody.vocabChanges).toHaveLength(1);
    expect(syncBody.cardChanges).toHaveLength(1);

    // Recent endpoint returns the saved word
    const recentRes = await onRecentRequest({
      request: new Request('https://iceelse.pages.dev/api/ext/recent', {
        method: 'GET',
        headers: { 'X-IceElse-Key': 'k1' },
      }),
      env,
    });
    expect(recentRes.status).toBe(200);
    const recentBody = (await recentRes.json()) as { items: PersonalVocabRecord[] };
    expect(recentBody.items).toHaveLength(1);
    expect(recentBody.items[0]!.lemma).toBe('mitigate');
  });
});

describe('5. media/[[path]].ts — Range 206 Partial Content & path traversal protection', () => {
  it('returns 206 Partial Content for Range: bytes=0-1023 and blocks .. traversal with 400', async () => {
    const mockR2 = createMockR2();
    const audioBytes = new Uint8Array(2048);
    for (let i = 0; i < audioBytes.length; i++) audioBytes[i] = i % 256;
    await mockR2.bucket.put('user-media/audio/mitigate-us.mp3', audioBytes, {
      httpMetadata: { contentType: 'audio/mpeg' },
    });

    const res206 = await onMediaRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/media/audio/mitigate-us.mp3', {
        method: 'GET',
        headers: { Range: 'bytes=0-1023' },
      }),
      env: { VAULT_BUCKET: mockR2.bucket },
      params: { path: ['audio', 'mitigate-us.mp3'] },
    });

    expect(res206.status).toBe(206);
    expect(res206.headers.get('Content-Range')).toBe('bytes 0-1023/2048');
    expect(res206.headers.get('Content-Length')).toBe('1024');
    expect(res206.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res206.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect((await res206.arrayBuffer()).byteLength).toBe(1024);

    const resTraversal = await onMediaRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/media/../secret.txt', {
        method: 'GET',
      }),
      env: { VAULT_BUCKET: mockR2.bucket },
      params: { path: ['..', 'secret.txt'] },
    });
    expect(resTraversal.status).toBe(400);
  });
});

describe('6. image.ts — 150 KB cap (413), magic bytes check (415), WebP/JPEG upload & delete', () => {
  it('enforces <= 150 KB limit (413), validates WebP/JPEG magic bytes (415), and saves/deletes in R2', async () => {
    const mockR2 = createMockR2();
    const env: VocabEnv = { VAULT_BUCKET: mockR2.bucket };

    // Valid WebP magic bytes: RIFF....WEBP
    const validWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
    ]);
    expect(detectAllowedImageMagicBytes(validWebp)?.ext).toBe('webp');

    const okRes = await onImageRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload',
          id: 'pvocab_mitigate_123456',
          dataBase64: btoa(String.fromCharCode(...validWebp)),
        }),
      }),
      env,
    });
    expect(okRes.status).toBe(200);
    expect(mockR2.store.has('user-media/img/pvocab_mitigate_123456.webp')).toBe(true);

    // Oversized > 150 KB -> 413
    const oversized = new Uint8Array(150 * 1024 + 10);
    oversized.set(validWebp, 0);
    let oversizedBin = '';
    for (let i = 0; i < oversized.length; i++) oversizedBin += String.fromCharCode(oversized[i]!);
    const res413 = await onImageRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload',
          id: 'pvocab_big_1',
          dataBase64: btoa(oversizedBin),
        }),
      }),
      env,
    });
    expect(res413.status).toBe(413);

    // Invalid magic bytes (PNG header) -> 415
    const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const res415 = await onImageRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload',
          id: 'pvocab_png_1',
          dataBase64: btoa(String.fromCharCode(...fakePng)),
        }),
      }),
      env,
    });
    expect(res415.status).toBe(415);

    // Delete removes object from R2
    const delRes = await onImageRequest({
      request: new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id: 'pvocab_mitigate_123456' }),
      }),
      env,
    });
    expect(delRes.status).toBe(200);
    expect(mockR2.store.has('user-media/img/pvocab_mitigate_123456.webp')).toBe(false);
  });

  it('searches Pexels (3 src.medium) when PEXELS_API_KEY is set, and Wikimedia Commons (User-Agent IceElse-Private/1.0, width=640) when no key', async () => {
    const mockD1 = createMockD1();
    const seenHeaders: Array<{ url: string; auth: string | null; ua: string | null }> = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      seenHeaders.push({
        url,
        auth: headers.get('Authorization'),
        ua: headers.get('User-Agent'),
      });
      if (url.includes('api.pexels.com')) {
        return new Response(
          JSON.stringify({
            photos: [
              {
                url: 'https://www.pexels.com/photo/1',
                photographer: 'Minh Photo',
                alt: 'solar panel',
                src: { medium: 'https://images.pexels.com/photos/1/med.jpeg' },
              },
              {
                url: 'https://www.pexels.com/photo/2',
                photographer: 'Lan Photo',
                alt: 'wind turbine',
                src: { medium: 'https://images.pexels.com/photos/2/med.jpeg' },
              },
              {
                url: 'https://www.pexels.com/photo/3',
                photographer: 'An Photo',
                alt: 'green forest',
                src: { medium: 'https://images.pexels.com/photos/3/med.jpeg' },
              },
              {
                url: 'https://www.pexels.com/photo/4',
                photographer: 'Extra',
                alt: 'extra',
                src: { medium: 'https://images.pexels.com/photos/4/med.jpeg' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('commons.wikimedia.org')) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                '1': {
                  title: 'File:Mitigate_flood.jpg',
                  imageinfo: [
                    {
                      thumburl: 'https://upload.wikimedia.org/thumb/1/640px-Mitigate_flood.jpg',
                      mime: 'image/jpeg',
                      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Mitigate_flood.jpg',
                      extmetadata: {
                        Artist: { value: '<a href="#">Wiki Author 1</a>' },
                        LicenseShortName: { value: 'CC BY-SA 4.0' },
                      },
                    },
                  ],
                },
                '2': {
                  title: 'File:Mitigate_tree.webp',
                  imageinfo: [
                    {
                      thumburl: 'https://upload.wikimedia.org/thumb/2/640px-Mitigate_tree.webp',
                      mime: 'image/webp',
                      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Mitigate_tree.webp',
                      extmetadata: {
                        Artist: { value: 'Wiki Author 2' },
                      },
                    },
                  ],
                },
                '3': {
                  title: 'File:Mitigate_dam.jpg',
                  imageinfo: [
                    {
                      thumburl: 'https://upload.wikimedia.org/thumb/3/640px-Mitigate_dam.jpg',
                      mime: 'image/jpeg',
                    },
                  ],
                },
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    // 1. Pexels path
    const pexelsRes = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'search', query: 'renewable energy' }),
      }),
      { VOCAB_DB: mockD1.db, PEXELS_API_KEY: 'px_secret_123' },
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(pexelsRes.status).toBe(200);
    const pexelsBody = (await pexelsRes.json()) as {
      provider: string;
      items: Array<{ url: string; attribution: string }>;
      quota: { remaining: number; limit: number };
    };
    expect(pexelsBody.provider).toBe('pexels');
    expect(pexelsBody.items).toHaveLength(3);
    expect(pexelsBody.items[0]!.url).toBe('https://images.pexels.com/photos/1/med.jpeg');
    expect(pexelsBody.items[0]!.attribution).toContain('Minh Photo');
    expect(pexelsBody.quota.limit).toBe(AI_IMAGE_DAILY_CAP);
    expect(seenHeaders[0]!.auth).toBe('px_secret_123');

    // 2. Wikimedia path (no PEXELS_API_KEY)
    const wikiRes = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'search', query: 'mitigate' }),
      }),
      { VOCAB_DB: mockD1.db },
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(wikiRes.status).toBe(200);
    const wikiBody = (await wikiRes.json()) as {
      provider: string;
      items: Array<{ url: string; attribution: string }>;
    };
    expect(wikiBody.provider).toBe('wikimedia');
    expect(wikiBody.items).toHaveLength(3);
    expect(wikiBody.items[0]!.url).toContain('640px');
    expect(wikiBody.items[0]!.attribution).toContain('Wiki Author 1');
    expect(seenHeaders[1]!.url).toContain('iiurlwidth=640');
    expect(seenHeaders[1]!.ua).toBe(WIKIMEDIA_USER_AGENT);
  });

  it('selects remote image into R2 user-media/img/<id>.<ext> and rejects > 150 KB with 413', async () => {
    const mockR2 = createMockR2();
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    const oversizedBytes = new Uint8Array(150 * 1024 + 50);
    oversizedBytes.set(validJpeg, 0);

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('too-big-header')) {
        return new Response(validJpeg, {
          status: 200,
          headers: { 'Content-Length': String(200 * 1024) },
        });
      }
      if (url.includes('too-big-body')) {
        return new Response(oversizedBytes, { status: 200 });
      }
      return new Response(validJpeg, {
        status: 200,
        headers: { 'Content-Length': String(validJpeg.byteLength) },
      });
    });

    const env: ImageProviderEnv = { VAULT_BUCKET: mockR2.bucket };

    const okSelect = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'select',
          id: 'pvocab_sel_1',
          imageUrl: 'https://images.pexels.com/photos/1/ok.jpeg',
          attribution: 'Ảnh: Minh · Pexels',
        }),
      }),
      env,
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(okSelect.status).toBe(200);
    const selBody = (await okSelect.json()) as { imageUrl: string; key: string };
    expect(selBody.imageUrl).toBe('/api/vocab/media/img/pvocab_sel_1.jpg');
    expect(mockR2.store.has('user-media/img/pvocab_sel_1.jpg')).toBe(true);

    // Content-Length > 150 KB -> 413
    const headerBig = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'select',
          id: 'pvocab_big_hdr',
          imageUrl: 'https://images.pexels.com/too-big-header.jpeg',
        }),
      }),
      env,
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(headerBig.status).toBe(413);

    // Body > 150 KB without Content-Length -> 413
    const bodyBig = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'select',
          id: 'pvocab_big_body',
          imageUrl: 'https://images.pexels.com/too-big-body.jpeg',
        }),
      }),
      env,
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(bodyBig.status).toBe(413);
  });

  it('generates image via flux-1-schnell (512x512, 4 steps) and enforces hard 15/day cap returning 429', async () => {
    const mockD1 = createMockD1();
    const mockR2 = createMockR2();
    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    const validJpegB64 = btoa(String.fromCharCode(...validJpeg));
    const aiCalls: Array<{ model: string; inputs: Record<string, unknown> }> = [];
    const fixedNow = Date.UTC(2026, 10, 28, 10, 0, 0);

    const env: ImageProviderEnv = {
      VOCAB_DB: mockD1.db,
      VAULT_BUCKET: mockR2.bucket,
      AI: {
        async run(model, inputs) {
          aiCalls.push({ model, inputs });
          return { image: validJpegB64 };
        },
      },
    };

    // Call 1 succeeds and increments ai_image_count to 1
    const gen1 = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          id: 'pvocab_gen_1',
          term: 'mitigate',
          meaningVi: 'giảm nhẹ',
        }),
      }),
      env,
      { now: fixedNow },
    );
    expect(gen1.status).toBe(200);
    const gen1Body = (await gen1.json()) as {
      imageUrl: string;
      quota: { used: number; limit: number; remaining: number };
    };
    expect(gen1Body.imageUrl).toBe('/api/vocab/media/img/pvocab_gen_1.jpg');
    expect(gen1Body.quota).toEqual({ used: 1, limit: 15, remaining: 14 });
    expect(aiCalls[0]?.model).toBe(FLUX_MODEL);
    expect(aiCalls[0]?.inputs.width).toBe(512);
    expect(aiCalls[0]?.inputs.height).toBe(512);
    expect(aiCalls[0]?.inputs.num_steps).toBe(4);
    expect(mockR2.store.has('user-media/img/pvocab_gen_1.jpg')).toBe(true);

    // Simulate 15/15 used today -> 16th call MUST return 429 with exact Vietnamese message and NOT call AI
    mockD1.dailyQuotas.set('2026-11-28', {
      day_key: '2026-11-28',
      ai_enrich_count: 0,
      ai_image_count: AI_IMAGE_DAILY_CAP,
    });
    const prevAiCalls = aiCalls.length;
    const gen16 = await handleImageRequest(
      new Request('https://iceelse.pages.dev/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          id: 'pvocab_gen_16',
          term: 'sanction',
        }),
      }),
      env,
      { now: fixedNow },
    );
    expect(gen16.status).toBe(429);
    const gen16Body = (await gen16.json()) as { error: string; code: string };
    expect(gen16Body.error).toBe(AI_IMAGE_QUOTA_EXCEEDED_MSG);
    expect(aiCalls.length).toBe(prevAiCalls);
  });
});

describe('7. ext/lemmas.ts — 2-layer auth, active stability < 21d priority, max 600, < 50 KB', () => {
  beforeEach(() => {
    clearJwksCache();
  });

  it('enforces 2-layer verifyExtAuth (401 invalid key, 403 missing/bad JWT, 200 valid)', async () => {
    const mockD1 = createMockD1();
    const now = Date.now();
    const aud = 'aud-lemmas-test';
    const { token, publicJwk } = await createSignedTestJwt({
      aud: [aud],
      exp: Math.floor(now / 1000) + 3600,
      sub: 'svc-lemmas',
    });

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ keys: [publicJwk] }), { status: 200 })) as unknown as typeof fetch;

    try {
      const env: VocabEnv = {
        VOCAB_DB: mockD1.db,
        EXT_API_KEY: 'key-lemmas',
        CF_ACCESS_AUD: aud,
        CF_ACCESS_TEAM_DOMAIN: 'iceelse.cloudflareaccess.com',
      };

      const res401 = await onLemmasRequest({
        request: new Request('https://iceelse.pages.dev/api/ext/lemmas', {
          method: 'GET',
          headers: { 'X-IceElse-Key': 'wrong' },
        }),
        env,
      });
      expect(res401.status).toBe(401);

      const res403 = await onLemmasRequest({
        request: new Request('https://iceelse.pages.dev/api/ext/lemmas', {
          method: 'GET',
          headers: { 'X-IceElse-Key': 'key-lemmas' },
        }),
        env,
      });
      expect(res403.status).toBe(403);

      const res200 = await onLemmasRequest({
        request: new Request('https://iceelse.pages.dev/api/ext/lemmas', {
          method: 'GET',
          headers: {
            'X-IceElse-Key': 'key-lemmas',
            'Cf-Access-Jwt-Assertion': token,
          },
        }),
        env,
      });
      expect(res200.status).toBe(200);
      expect(res200.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res200.headers.get('Cache-Control')).toBe('no-store');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('returns only active records with stability < 21d, sorted by lowest stability, capped at 600 and < 50 KB', async () => {
    const mockD1 = createMockD1();
    const env: VocabEnv = { VOCAB_DB: mockD1.db, EXT_API_KEY: 'k-lemmas' };

    const insertVocab = (
      id: string,
      lemma: string,
      status: PersonalVocabRecord['status'],
      meaningVi: string,
      updatedAt: number,
      stability?: number,
    ) => {
      const rec: PersonalVocabRecord = {
        id,
        term: lemma,
        lemma,
        senseKey: `dict:${lemma}:v:test`,
        senseSource: 'dict',
        pos: ['v'],
        ipaUs: '/test/',
        meaningVi,
        tags: [],
        status,
        enrichStatus: 'ready',
        rescueCount: 0,
        exposures: 0,
        usedInOutputCount: 0,
        encounterCount: 1,
        captureOrigin: 'extension_quick',
        createdAt: updatedAt,
        updatedAt,
        deletedAt: null,
      };
      mockD1.personalVocab.set(id, {
        id,
        lemma,
        payload_json: JSON.stringify(rec),
        status,
        updated_at: updatedAt,
        server_seq: 1,
        deleted_at: null,
      });
      if (stability !== undefined) {
        mockD1.srsCards.set(`card:${id}`, {
          card_id: `card:${id}`,
          item_id: id,
          payload_json: JSON.stringify({ state: 2, stability }),
          reps: 2,
          last_review: updatedAt,
          updated_at: updatedAt,
          server_seq: 1,
        });
      }
    };

    insertVocab('pvocab:inboxword_111111', 'inboxword', 'inbox', 'từ hộp chờ', 1000, 1);
    insertVocab('pvocab:mature_222222', 'mature', 'active', 'từ đã vững', 2000, 25);
    insertVocab('pvocab:alleviate_333333', 'alleviate', 'active', 'làm dịu nhẹ', 3000, 12);
    insertVocab('pvocab:mitigate_444444', 'mitigate', 'active', 'giảm nhẹ tác động', 2500, 2.5);
    insertVocab('pvocab:newactive_555555', 'newactive', 'active', 'từ mới học', 2600);

    const res = await onLemmasRequest({
      request: new Request('https://iceelse.pages.dev/api/ext/lemmas', {
        method: 'GET',
        headers: { 'X-IceElse-Key': 'k-lemmas' },
      }),
      env,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      items: Array<{ lemma: string; id: string; meaningVi: string; ipaUs?: string; status: string }>;
      truncated: boolean;
    };

    expect(body.items.map((x) => x.lemma)).toEqual(['newactive', 'mitigate', 'alleviate']);
    expect(body.items[1]).toEqual({
      lemma: 'mitigate',
      id: 'pvocab:mitigate_444444',
      meaningVi: 'giảm nhẹ tác động',
      ipaUs: '/test/',
      status: 'active',
    });

    // Seed 700 verbose active lemmas -> must enforce <= 600 items AND < 50 KB total payload
    for (let i = 0; i < 700; i += 1) {
      insertVocab(
        `pvocab:word${i}_abcdef`,
        `academicterm${i}`,
        'active',
        `nghĩa tiếng Việt khá dài để kiểm tra giới hạn dung lượng mục số ${i}`,
        5000 + i,
        (i % 20) + 0.5,
      );
    }

    const bigRes = await onLemmasRequest({
      request: new Request('https://iceelse.pages.dev/api/ext/lemmas', {
        method: 'GET',
        headers: { 'X-IceElse-Key': 'k-lemmas' },
      }),
      env,
    });
    expect(bigRes.status).toBe(200);
    const rawText = await bigRes.text();
    const byteLen = new TextEncoder().encode(rawText).byteLength;
    expect(byteLen).toBeLessThan(MAX_LEMMAS_BYTES);
    const parsedBig = JSON.parse(rawText) as { items: unknown[]; truncated: boolean };
    expect(parsedBig.items.length).toBeLessThanOrEqual(MAX_LEMMAS_COUNT);
    expect(parsedBig.items.length).toBeGreaterThan(200);
    expect(parsedBig.truncated).toBe(true);
  });
});
