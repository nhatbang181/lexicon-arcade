import { z } from 'zod';
import type {
  ContextualLookupDisambiguation,
  ContextualLookupRequest,
  ContextualLookupResponse,
  VocabLookupProvider,
  VocabSenseOption,
} from '../../../src/core/vocab/types';
import type { VocabD1Database, VocabEnv } from './auth';
import { lookupPhase1 } from './dictSources';
import { computeChecksum, normalizeSentence } from './syncSeq';

export const CONTEXT_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const WORKERS_AI_DAILY_CAP = 800;
export const WORKERS_AI_PRIMARY_MODEL = '@cf/qwen/qwen3-30b-a3b-fp8';
export const WORKERS_AI_FALLBACK_MODEL = '@cf/meta/llama-3.1-8b-instruct-fp8-fast';
export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-20b';
export const GROQ_FALLBACK_MODEL = 'qwen/qwen3.8-27b';
export const GEMINI_DEFAULT_MODEL = 'gemini-3.0-flash-lite';

/**
 * Bare JSON Schema for Cloudflare Workers AI `response_format` (BV-25: no wrapper `{ name, schema }`).
 */
export const BARE_DISAMBIGUATION_SCHEMA = {
  type: 'object',
  properties: {
    matchedSenseIndex: { type: ['integer', 'null'] },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    sourceSentenceVi: { type: 'string' },
    whyInContextVi: { type: 'string' },
  },
  required: ['matchedSenseIndex', 'confidence', 'sourceSentenceVi', 'whyInContextVi'],
  additionalProperties: false,
} as const;

const LlmDisambiguationSchema = z.object({
  matchedSenseIndex: z.number().int().nullable(),
  confidence: z.enum(['high', 'medium', 'low']),
  sourceSentenceVi: z.string().max(300).optional(),
  whyInContextVi: z.string().max(200).optional(),
});

type LlmDisambiguationOutput = z.infer<typeof LlmDisambiguationSchema>;

export interface ContextCacheEntry {
  disambiguation: ContextualLookupDisambiguation;
  sourceSentenceVi?: string;
  providerUsed: VocabLookupProvider;
}

const SYSTEM_PROMPT = [
  'You are an English-Vietnamese IELTS lexicographer.',
  'Given an English word/phrase, a single context sentence, and a numbered list of dictionary senses (0..N-1):',
  '1. ONLY choose `matchedSenseIndex` as an integer from 0..N-1 that matches the sentence context, or `null` if ambiguous/none match.',
  '2. NEVER invent a new sense or slug outside the numbered list.',
  '3. Set `confidence`: "high" (unambiguous match), "medium" (likely match), or "low" (ambiguous/uncertain).',
  '4. Provide `sourceSentenceVi`: natural Vietnamese translation of the context sentence (<= 25 words).',
  '5. Provide `whyInContextVi`: concise Vietnamese explanation why this sense fits (<= 15 words).',
  'Return strictly valid JSON matching the schema.',
].join('\n');

export function buildDisambiguationPrompt(
  term: string,
  sourceSentence: string,
  senses: VocabSenseOption[],
): string {
  const numbered = senses
    .map(
      (s, i) =>
        `${i}: [${s.pos}] ${s.meaningVi} (${s.contextTagVi})${s.definitionEn ? ` — ${s.definitionEn}` : ''}`,
    )
    .join('\n');
  return `Term: "${term}"\nSentence: "${sourceSentence}"\nSenses:\n${numbered}`;
}

/**
 * Extracts raw text from Workers AI responses, honoring BV-25 fallback order:
 * `choices?.[0]?.message?.content ?? choices?.[0]?.message?.reasoning_content ?? response`
 */
export function extractWorkersAiRawText(res: unknown): string {
  if (!res || typeof res !== 'object') {
    return typeof res === 'string' ? res : '';
  }
  const obj = res as {
    choices?: Array<{
      message?: {
        content?: string | null;
        reasoning_content?: string | null;
      };
    }>;
    response?: unknown;
  };
  const msg = obj.choices?.[0]?.message;
  const fromChoice = msg?.content ?? msg?.reasoning_content;
  if (typeof fromChoice === 'string' && fromChoice.trim()) {
    return fromChoice;
  }
  if (typeof obj.response === 'string') {
    return obj.response;
  }
  if (obj.response && typeof obj.response === 'object') {
    return JSON.stringify(obj.response);
  }
  return '';
}

export function parseLlmDisambiguation(
  raw: string,
  senseCount: number,
): LlmDisambiguationOutput | null {
  if (!raw || !raw.trim()) return null;
  let cleaned = raw.trim();

  // Strip optional markdown code fences (BV-09)
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(cleaned);
  if (fenceMatch?.[1]) {
    cleaned = fenceMatch[1].trim();
  }

  // Fallback to outermost JSON object
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return null;
  }

  const check = LlmDisambiguationSchema.safeParse(parsedJson);
  if (!check.success) return null;

  const data = check.data;
  if (data.matchedSenseIndex !== null) {
    if (data.matchedSenseIndex < 0 || data.matchedSenseIndex >= senseCount) {
      return {
        ...data,
        matchedSenseIndex: null,
        confidence: 'low',
      };
    }
  }
  return data;
}

function getUtcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

async function tryConsumeWorkersAiQuota(
  db: VocabD1Database | undefined,
  now: number,
  dailyCap = WORKERS_AI_DAILY_CAP,
): Promise<boolean> {
  if (!db) return true;
  const dayKey = getUtcDayKey(now);
  try {
    const row = await db
      .prepare('SELECT ai_enrich_count FROM daily_quotas WHERE day_key = ?')
      .bind(dayKey)
      .first<{ ai_enrich_count: number }>();
    const current = row?.ai_enrich_count ?? 0;
    if (current >= dailyCap) {
      return false;
    }
    await db
      .prepare(
        'INSERT INTO daily_quotas (day_key, ai_enrich_count, ai_image_count) VALUES (?, 1, 0) ' +
          'ON CONFLICT(day_key) DO UPDATE SET ai_enrich_count = ai_enrich_count + 1',
      )
      .bind(dayKey)
      .run();
    return true;
  } catch {
    // Allow call if quota table isn't initialized yet
    return true;
  }
}

export async function readContextCache(
  db: VocabD1Database | undefined,
  lemma: string,
  sentenceHash: string,
  now = Date.now(),
): Promise<ContextCacheEntry | null> {
  if (!db) return null;
  try {
    const row = await db
      .prepare(
        'SELECT payload_json FROM context_cache WHERE lemma = ? AND sentence_hash = ? AND expires_at > ?',
      )
      .bind(lemma, sentenceHash, now)
      .first<{ payload_json: string }>();
    if (!row?.payload_json) return null;
    return JSON.parse(row.payload_json) as ContextCacheEntry;
  } catch {
    return null;
  }
}

export async function writeContextCache(
  db: VocabD1Database | undefined,
  lemma: string,
  sentenceHash: string,
  entry: ContextCacheEntry,
  now = Date.now(),
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        'INSERT OR REPLACE INTO context_cache (lemma, sentence_hash, payload_json, expires_at) VALUES (?, ?, ?, ?)',
      )
      .bind(lemma, sentenceHash, JSON.stringify(entry), now + CONTEXT_CACHE_TTL_MS)
      .run();
  } catch {
    // Non-fatal
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function callWorkersAi(
  env: VocabEnv,
  userPrompt: string,
  senseCount: number,
  now: number,
  skipQuotaCheck: boolean,
): Promise<LlmDisambiguationOutput | null> {
  if (!env.AI) return null;
  if (!skipQuotaCheck) {
    const allowed = await tryConsumeWorkersAiQuota(env.VOCAB_DB, now);
    if (!allowed) return null;
  }

  // Primary: Qwen3 with thinking disabled + bare json_schema + reasoning_content fallback (BV-25)
  try {
    const res = await withTimeout(
      env.AI.run(WORKERS_AI_PRIMARY_MODEL, {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        chat_template_kwargs: { enable_thinking: false },
        temperature: 0.1,
        max_tokens: 240,
        response_format: {
          type: 'json_schema',
          json_schema: BARE_DISAMBIGUATION_SCHEMA,
        },
      }),
      4000,
    );
    const parsed = parseLlmDisambiguation(extractWorkersAiRawText(res), senseCount);
    if (parsed) return parsed;
  } catch {
    // Fall through to secondary Workers AI model
  }

  // Secondary Workers AI fallback: Llama 3.1 8B fast
  try {
    const res = await withTimeout(
      env.AI.run(WORKERS_AI_FALLBACK_MODEL, {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 240,
        response_format: {
          type: 'json_schema',
          json_schema: BARE_DISAMBIGUATION_SCHEMA,
        },
      }),
      4000,
    );
    return parseLlmDisambiguation(extractWorkersAiRawText(res), senseCount);
  } catch {
    return null;
  }
}

async function callGroq(
  env: VocabEnv,
  userPrompt: string,
  senseCount: number,
  fetchImpl: typeof fetch,
): Promise<LlmDisambiguationOutput | null> {
  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const primaryModel = env.GROQ_MODEL?.trim() || GROQ_DEFAULT_MODEL;
  const models = primaryModel === GROQ_FALLBACK_MODEL ? [primaryModel] : [primaryModel, GROQ_FALLBACK_MODEL];

  for (const model of models) {
    try {
      const res = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.1,
          max_tokens: 240,
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null; reasoning_content?: string | null } }>;
      };
      const raw =
        data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.message?.reasoning_content ?? '';
      const parsed = parseLlmDisambiguation(raw, senseCount);
      if (parsed) return parsed;
    } catch {
      // Try next Groq fallback model
    }
  }
  return null;
}

async function callGemini(
  env: VocabEnv,
  userPrompt: string,
  senseCount: number,
  fetchImpl: typeof fetch,
): Promise<LlmDisambiguationOutput | null> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 240,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return parseLlmDisambiguation(raw, senseCount);
  } catch {
    return null;
  }
}

export interface RunContextualLookupOptions {
  fetchImpl?: typeof fetch;
  now?: number;
  cacheAudio?: boolean;
}

/**
 * Full 2-phase contextual lookup pipeline (01-SPEC §3.2):
 * - Phase 1: `dict_cache` + MW/DictAPI/Wiktionary/Datamuse/gtx (zero `disambiguation` in `dict_cache`).
 * - Phase 2: `context_cache (lemma, sentence_hash)` + rotation Workers AI -> Groq -> Gemini -> Phase 1 fallback.
 * Never throws 500 when keys/bindings are missing (INV-VS-10).
 */
export async function runContextualLookup(
  req: ContextualLookupRequest,
  env: VocabEnv,
  options?: RunContextualLookupOptions,
): Promise<ContextualLookupResponse> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const now = options?.now ?? Date.now();
  const term = req.term.trim();
  const sourceSentence = req.sourceSentence?.trim().slice(0, 300) || undefined;

  const phase1 = await lookupPhase1(term, env, {
    clientSenses: req.clientSenses,
    fetchImpl,
    now,
    cacheAudio: options?.cacheAudio,
  });

  const dict = phase1.data;
  const senses = dict.senses;
  const baseProvider: VocabLookupProvider = phase1.fromCache
    ? 'cache'
    : req.clientSenses?.some((s) => s.senseSource === 'vault')
      ? 'vault'
      : 'google_dict';

  const makeResponse = (
    disambiguation: ContextualLookupDisambiguation,
    providerUsed: VocabLookupProvider,
    sourceSentenceVi?: string,
  ): ContextualLookupResponse => ({
    term,
    lemma: dict.lemma,
    ipaUs: dict.ipaUs,
    ipaUk: dict.ipaUk,
    audioUsUrl: dict.audioUsUrl,
    audioUkUrl: dict.audioUkUrl,
    cefr: dict.cefr,
    wordFamily: dict.wordFamily,
    etymologyVi: dict.etymologyVi,
    synonyms: dict.synonyms,
    sourceSentenceVi,
    disambiguation,
    senses,
    providerUsed,
  });

  // No sentence context or no candidate senses -> return Phase 1 directly
  if (!sourceSentence || senses.length === 0) {
    return makeResponse(
      {
        mode: senses.length > 1 ? 'ambiguous_multi' : 'no_context',
        confidence: senses.length === 1 ? 'high' : 'low',
        matchedSenseIndex: senses.length === 1 ? 0 : null,
      },
      baseProvider,
    );
  }

  const sentenceHash = computeChecksum(normalizeSentence(sourceSentence));

  // Check `context_cache (lemma, sentence_hash)` unless benchmarking a specific provider
  if (!req.forceProvider) {
    const cachedCtx = await readContextCache(env.VOCAB_DB, dict.lemma, sentenceHash, now);
    if (cachedCtx) {
      const idx = cachedCtx.disambiguation.matchedSenseIndex;
      const validIdx = idx !== null && idx >= 0 && idx < senses.length ? idx : null;
      return makeResponse(
        {
          ...cachedCtx.disambiguation,
          matchedSenseIndex: validIdx,
        },
        'cache',
        cachedCtx.sourceSentenceVi,
      );
    }
  }

  const userPrompt = buildDisambiguationPrompt(term, sourceSentence, senses);
  const providers: Array<'workers_ai' | 'groq' | 'gemini'> = req.forceProvider
    ? [req.forceProvider]
    : ['workers_ai', 'groq', 'gemini'];

  let llmResult: LlmDisambiguationOutput | null = null;
  let winnerProvider: VocabLookupProvider | null = null;

  for (const provider of providers) {
    if (provider === 'workers_ai') {
      llmResult = await callWorkersAi(
        env,
        userPrompt,
        senses.length,
        now,
        Boolean(req.forceProvider),
      );
    } else if (provider === 'groq') {
      llmResult = await callGroq(env, userPrompt, senses.length, fetchImpl);
    } else if (provider === 'gemini') {
      llmResult = await callGemini(env, userPrompt, senses.length, fetchImpl);
    }
    if (llmResult) {
      winnerProvider = provider;
      break;
    }
  }

  if (!llmResult || !winnerProvider) {
    return makeResponse(
      {
        mode: senses.length > 1 ? 'ambiguous_multi' : 'no_context',
        confidence: 'low',
        matchedSenseIndex: null,
      },
      baseProvider,
    );
  }

  const disambiguation: ContextualLookupDisambiguation = {
    mode: llmResult.matchedSenseIndex !== null ? 'matched_context' : 'ambiguous_multi',
    confidence: llmResult.confidence,
    matchedSenseIndex: llmResult.matchedSenseIndex,
    whyInContextVi: llmResult.whyInContextVi?.trim() || undefined,
  };

  if (!req.forceProvider) {
    await writeContextCache(
      env.VOCAB_DB,
      dict.lemma,
      sentenceHash,
      {
        disambiguation,
        sourceSentenceVi: llmResult.sourceSentenceVi?.trim() || undefined,
        providerUsed: winnerProvider,
      },
      now,
    );
  }

  return makeResponse(disambiguation, winnerProvider, llmResult.sourceSentenceVi?.trim() || undefined);
}
