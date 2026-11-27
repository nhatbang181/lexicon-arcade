import type { VocabPos, VocabSenseOption } from '../../../src/core/vocab/types';
import type { VocabD1Database, VocabEnv, VocabR2Bucket } from './auth';
import { computeSenseHash6, normalizePrimaryTerm, slugifyLemma } from './syncSeq';

export const DICT_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * Pure dictionary cache record (C-VS-02, INV-VS-11):
 * MUST NEVER contain `disambiguation` or sentence-specific fields.
 */
export interface DictCachePayload {
  lemma: string;
  ipaUs?: string;
  ipaUk?: string;
  audioUsUrl?: string;
  audioUkUrl?: string;
  cefr?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  wordFamily?: Array<{ form: string; pos: string }>;
  etymologyVi?: string;
  synonyms?: string[];
  collocations?: string[];
  senses: VocabSenseOption[];
}

export interface GtxSentence {
  trans?: string;
  orig?: string;
}

export interface GtxDictEntry {
  word?: string;
  reverse_translation?: string[];
  score?: number;
}

export interface GtxDictBlock {
  pos?: string;
  terms?: string[];
  entry?: GtxDictEntry[];
}

export interface GtxDefinitionBlock {
  pos?: string;
  entry?: Array<{
    gloss?: string;
    example?: string;
  }>;
}

export interface GtxResponse {
  sentences?: GtxSentence[];
  dict?: GtxDictBlock[];
  definitions?: GtxDefinitionBlock[];
}

/**
 * Resolves Merriam-Webster audio subdirectory per official spec (BV-21):
 * - starts with "bix" -> "bix"
 * - starts with "gg" -> "gg"
 * - starts with digit or underscore -> "number"
 * - otherwise -> first lowercase letter
 */
export function resolveMwSubdir(base: string): string {
  const clean = base.trim();
  if (!clean) return 'a';
  if (clean.startsWith('bix')) return 'bix';
  if (clean.startsWith('gg')) return 'gg';
  if (/^[0-9_]/.test(clean)) return 'number';
  return clean[0]!.toLowerCase();
}

export function buildMwAudioUrl(base: string): string {
  const subdir = resolveMwSubdir(base);
  return `https://media.merriam-webster.com/audio/prons/en/us/mp3/${subdir}/${encodeURIComponent(base)}.mp3`;
}

export function normalizePos(raw?: string): VocabPos {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'n' || lower === 'noun' || lower === 'danh từ') return 'n';
  if (lower === 'v' || lower === 'verb' || lower === 'động từ') return 'v';
  if (lower === 'adj' || lower === 'adjective' || lower === 'tính từ') return 'adj';
  if (lower === 'adv' || lower === 'adverb' || lower === 'trạng từ') return 'adv';
  if (lower === 'prep' || lower === 'preposition' || lower === 'giới từ') return 'prep';
  if (lower === 'idiom' || lower === 'thành ngữ') return 'idiom';
  if (lower === 'phr' || lower === 'phrase' || lower === 'phrasal verb' || lower === 'cụm từ') return 'phr';
  return 'other';
}

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function posToContextTagVi(pos: VocabPos): string {
  switch (pos) {
    case 'n':
      return 'Danh từ';
    case 'v':
      return 'Động từ';
    case 'adj':
      return 'Tính từ';
    case 'adv':
      return 'Trạng từ';
    case 'prep':
      return 'Giới từ';
    case 'idiom':
      return 'Thành ngữ';
    case 'phr':
      return 'Cụm từ';
    default:
      return 'Nghĩa phổ biến';
  }
}

export function buildDictSenseOption(params: {
  lemma: string;
  pos: VocabPos;
  meaningVi: string;
  primaryTerm: string;
  definitionEn?: string;
  exampleEn?: string;
  contextTagVi?: string;
  collocations?: string[];
}): VocabSenseOption {
  const lemmaSlug = slugifyLemma(params.lemma);
  const normTerm = normalizePrimaryTerm(params.primaryTerm || params.meaningVi) || lemmaSlug;
  const senseKey = `dict:${lemmaSlug}:${params.pos}:${normTerm}`;
  return {
    senseKey,
    senseHash6: computeSenseHash6(senseKey),
    senseSource: 'dict',
    pos: params.pos,
    meaningVi: params.meaningVi.trim(),
    contextTagVi: params.contextTagVi?.trim() || posToContextTagVi(params.pos),
    definitionEn: params.definitionEn?.trim() || '',
    exampleEn: params.exampleEn?.trim() || '',
    collocations: params.collocations,
    concreteness: 'abstract',
  };
}

/**
 * Parses Google Translate `client=gtx&dj=1&sl=en&tl=vi&dt=t&dt=bd&dt=md&dt=ex&dt=rm` JSON
 * strictly by named fields (no fragile positional array parser) and verifies `trans !== q` (C-VS-18).
 */
export function parseGtxResponse(
  query: string,
  data: GtxResponse,
  lemma?: string,
): { primaryTranslation: string | null; senses: VocabSenseOption[] } {
  const targetLemma = (lemma || query).trim().toLowerCase();
  const qNorm = query.trim().toLowerCase();

  const joinedTrans = Array.isArray(data?.sentences)
    ? data.sentences
        .map((s) => (typeof s?.trans === 'string' ? s.trans : ''))
        .join('')
        .trim()
    : '';

  const validPrimary =
    joinedTrans && joinedTrans.toLowerCase() !== qNorm ? joinedTrans : null;

  const defByPos = new Map<VocabPos, Array<{ gloss: string; example: string }>>();
  if (Array.isArray(data?.definitions)) {
    for (const block of data.definitions) {
      const pos = normalizePos(block?.pos);
      const list = defByPos.get(pos) ?? [];
      for (const entry of block?.entry ?? []) {
        if (entry?.gloss) {
          list.push({
            gloss: entry.gloss.trim(),
            example: (entry.example ?? '').trim(),
          });
        }
      }
      defByPos.set(pos, list);
    }
  }

  const senses: VocabSenseOption[] = [];
  const seenKeys = new Set<string>();

  if (Array.isArray(data?.dict)) {
    for (const block of data.dict) {
      const pos = normalizePos(block?.pos);
      const defs = defByPos.get(pos) ?? [];
      const entries = Array.isArray(block?.entry) ? block.entry : [];
      let defIdx = 0;

      for (const item of entries.slice(0, 6)) {
        const word = (item?.word ?? '').trim();
        if (!word || word.toLowerCase() === qNorm) continue;
        const rev = Array.isArray(item?.reverse_translation) ? item.reverse_translation : [];
        const primaryTerm = rev[0]?.trim() || word;
        const matchedDef = defs[defIdx] ?? defs[0];
        defIdx += 1;

        const option = buildDictSenseOption({
          lemma: targetLemma,
          pos,
          meaningVi: word,
          primaryTerm,
          definitionEn: matchedDef?.gloss || rev.slice(0, 3).join(', '),
          exampleEn: matchedDef?.example || '',
          contextTagVi: rev.length > 0 ? rev.slice(0, 2).join(' / ') : posToContextTagVi(pos),
        });

        if (!seenKeys.has(option.senseKey)) {
          seenKeys.add(option.senseKey);
          senses.push(option);
        }
      }
    }
  }

  if (senses.length === 0 && validPrimary) {
    const firstDef = Array.from(defByPos.values())[0]?.[0];
    const fallbackSense = buildDictSenseOption({
      lemma: targetLemma,
      pos: 'other',
      meaningVi: validPrimary,
      primaryTerm: validPrimary,
      definitionEn: firstDef?.gloss || '',
      exampleEn: firstDef?.example || '',
    });
    senses.push(fallbackSense);
  }

  return { primaryTranslation: validPrimary, senses };
}

export async function fetchGoogleTranslateGtx(
  term: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ primaryTranslation: string | null; senses: VocabSenseOption[] }> {
  const url =
    'https://translate.googleapis.com/translate_a/single' +
    `?client=gtx&dj=1&sl=en&tl=vi&dt=t&dt=bd&dt=md&dt=ex&dt=rm&q=${encodeURIComponent(term)}`;
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { primaryTranslation: null, senses: [] };
    const data = (await res.json()) as GtxResponse;
    return parseGtxResponse(term, data);
  } catch {
    return { primaryTranslation: null, senses: [] };
  }
}

export interface PronunciationResult {
  ipaUs?: string;
  ipaUk?: string;
  audioUsUrl?: string;
  audioUkUrl?: string;
  definitions?: Array<{ pos: VocabPos; gloss: string; example?: string }>;
}

export async function fetchMerriamWebster(
  lemma: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PronunciationResult | null> {
  const url = `https://www.dictionaryapi.com/api/v3/references/collegiate/json/${encodeURIComponent(lemma)}?key=${encodeURIComponent(apiKey)}`;
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const entries = (await res.json()) as Array<{
      fl?: string;
      hwi?: { prs?: Array<{ mw?: string; sound?: { audio?: string } }> };
      shortdef?: string[];
    }>;
    if (!Array.isArray(entries) || entries.length === 0 || typeof entries[0] !== 'object') {
      return null;
    }

    let ipaUs: string | undefined;
    let audioUsUrl: string | undefined;
    const definitions: Array<{ pos: VocabPos; gloss: string }> = [];

    for (const entry of entries.slice(0, 4)) {
      if (!entry || typeof entry !== 'object') continue;
      for (const pr of entry.hwi?.prs ?? []) {
        if (!ipaUs && pr?.mw) {
          ipaUs = pr.mw.startsWith('/') ? pr.mw : `/${pr.mw}/`;
        }
        if (!audioUsUrl && pr?.sound?.audio) {
          audioUsUrl = buildMwAudioUrl(pr.sound.audio);
        }
      }
      const pos = normalizePos(entry.fl);
      for (const def of entry.shortdef ?? []) {
        if (def) definitions.push({ pos, gloss: def });
      }
    }

    if (!ipaUs && !audioUsUrl && definitions.length === 0) return null;
    return { ipaUs, audioUsUrl, definitions };
  } catch {
    return null;
  }
}

export async function fetchDictionaryApi(
  lemma: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PronunciationResult | null> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lemma)}`;
  try {
    // Hard 1500ms timeout per spec §3.2 / INV-VS-04
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const entries = (await res.json()) as Array<{
      phonetic?: string;
      phonetics?: Array<{ text?: string; audio?: string }>;
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string; example?: string }>;
      }>;
    }>;
    if (!Array.isArray(entries) || entries.length === 0) return null;

    let ipaUs: string | undefined;
    let ipaUk: string | undefined;
    let audioUsUrl: string | undefined;
    let audioUkUrl: string | undefined;
    let fallbackAudio: string | undefined;
    let fallbackIpa: string | undefined;
    const definitions: Array<{ pos: VocabPos; gloss: string; example?: string }> = [];

    for (const entry of entries.slice(0, 3)) {
      if (!fallbackIpa && entry.phonetic) fallbackIpa = entry.phonetic;
      for (const ph of entry.phonetics ?? []) {
        const audio = (ph?.audio ?? '').trim();
        const text = (ph?.text ?? '').trim();
        const lowerAudio = audio.toLowerCase();
        if (lowerAudio.includes('-us.') || lowerAudio.includes('/us/') || lowerAudio.endsWith('us.mp3')) {
          if (!audioUsUrl && audio) audioUsUrl = audio;
          if (!ipaUs && text) ipaUs = text;
        } else if (lowerAudio.includes('-uk.') || lowerAudio.includes('/uk/') || lowerAudio.endsWith('uk.mp3')) {
          if (!audioUkUrl && audio) audioUkUrl = audio;
          if (!ipaUk && text) ipaUk = text;
        } else {
          if (!fallbackAudio && audio) fallbackAudio = audio;
          if (!fallbackIpa && text) fallbackIpa = text;
        }
      }
      for (const m of entry.meanings ?? []) {
        const pos = normalizePos(m.partOfSpeech);
        for (const d of (m.definitions ?? []).slice(0, 3)) {
          if (d?.definition) {
            definitions.push({ pos, gloss: d.definition, example: d.example });
          }
        }
      }
    }

    return {
      ipaUs: ipaUs || fallbackIpa,
      ipaUk,
      audioUsUrl: audioUsUrl || fallbackAudio,
      audioUkUrl,
      definitions,
    };
  } catch {
    return null;
  }
}

export async function fetchWiktionary(
  lemma: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PronunciationResult | null> {
  const url = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(lemma)}`;
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'IceElse-Private/1.0',
      },
      signal: AbortSignal.timeout(1800),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      en?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string; parsedExamples?: Array<{ example?: string }> }>;
      }>;
    };
    const enBlocks = Array.isArray(data?.en) ? data.en : [];
    if (enBlocks.length === 0) return null;

    const definitions: Array<{ pos: VocabPos; gloss: string; example?: string }> = [];
    for (const block of enBlocks.slice(0, 4)) {
      const pos = normalizePos(block.partOfSpeech);
      for (const d of (block.definitions ?? []).slice(0, 3)) {
        const gloss = d?.definition ? stripHtmlTags(d.definition) : '';
        const example = d?.parsedExamples?.[0]?.example
          ? stripHtmlTags(d.parsedExamples[0].example)
          : undefined;
        if (gloss) definitions.push({ pos, gloss, example });
      }
    }

    return definitions.length > 0 ? { definitions } : null;
  } catch {
    return null;
  }
}

export async function fetchDatamuse(
  lemma: string,
  apiKey?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ collocations: string[]; synonyms: string[] }> {
  const keyParam = apiKey ? `&k=${encodeURIComponent(apiKey)}` : '';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) headers['X-API-Key'] = apiKey;

  const fetchWords = async (rel: string): Promise<string[]> => {
    try {
      const url = `https://api.datamuse.com/words?${rel}=${encodeURIComponent(lemma)}&max=8${keyParam}`;
      const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(1500) });
      if (!res.ok) return [];
      const rows = (await res.json()) as Array<{ word?: string }>;
      return Array.isArray(rows)
        ? rows.map((r) => (r?.word ?? '').trim()).filter(Boolean).slice(0, 6)
        : [];
    } catch {
      return [];
    }
  };

  const [jjb, syn] = await Promise.all([fetchWords('rel_jjb'), fetchWords('rel_syn')]);
  const collocations = jjb.map((adj) => `${adj} ${lemma}`);
  return { collocations, synonyms: syn };
}

/**
 * Downloads external US MP3 and caches it in R2 under `user-media/audio/<lemmaSlug>-us.mp3`
 * so playback is same-origin `/api/vocab/media/audio/<lemmaSlug>-us.mp3` (INV-VS-04, BV-21, BV-22).
 */
export async function cacheAudioToR2(
  lemma: string,
  sourceAudioUrl: string,
  bucket?: VocabR2Bucket,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  if (!bucket || !sourceAudioUrl || !/^https?:\/\//i.test(sourceAudioUrl)) {
    return sourceAudioUrl;
  }
  const lemmaSlug = slugifyLemma(lemma);
  const objectKey = `user-media/audio/${lemmaSlug}-us.mp3`;
  const proxyUrl = `/api/vocab/media/audio/${lemmaSlug}-us.mp3`;

  try {
    if (bucket.head) {
      const existing = await bucket.head(objectKey);
      if (existing && existing.size > 0) {
        return proxyUrl;
      }
    }
    const res = await fetchImpl(sourceAudioUrl, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return sourceAudioUrl;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 512 * 1024) {
      return sourceAudioUrl;
    }
    await bucket.put(objectKey, bytes, {
      httpMetadata: {
        contentType: 'audio/mpeg',
        cacheControl: 'private, max-age=604800',
      },
    });
    return proxyUrl;
  } catch {
    return sourceAudioUrl;
  }
}

function sanitizeDictCachePayload(raw: DictCachePayload): DictCachePayload {
  // Strictly strip `disambiguation` so `dict_cache` can NEVER leak context-specific picks (C-VS-02).
  const clean: DictCachePayload = {
    lemma: raw.lemma,
    senses: Array.isArray(raw.senses) ? raw.senses : [],
  };
  if (raw.ipaUs) clean.ipaUs = raw.ipaUs;
  if (raw.ipaUk) clean.ipaUk = raw.ipaUk;
  if (raw.audioUsUrl) clean.audioUsUrl = raw.audioUsUrl;
  if (raw.audioUkUrl) clean.audioUkUrl = raw.audioUkUrl;
  if (raw.cefr) clean.cefr = raw.cefr;
  if (raw.wordFamily?.length) clean.wordFamily = raw.wordFamily;
  if (raw.etymologyVi) clean.etymologyVi = raw.etymologyVi;
  if (raw.synonyms?.length) clean.synonyms = raw.synonyms;
  if (raw.collocations?.length) clean.collocations = raw.collocations;
  return clean;
}

export async function readDictCache(
  db: VocabD1Database | undefined,
  lemma: string,
  now = Date.now(),
): Promise<DictCachePayload | null> {
  if (!db) return null;
  try {
    const row = await db
      .prepare('SELECT payload_json FROM dict_cache WHERE lemma = ? AND expires_at > ?')
      .bind(lemma, now)
      .first<{ payload_json: string }>();
    if (!row?.payload_json) return null;
    const parsed = JSON.parse(row.payload_json) as DictCachePayload;
    return sanitizeDictCachePayload(parsed);
  } catch {
    return null;
  }
}

export async function writeDictCache(
  db: VocabD1Database | undefined,
  payload: DictCachePayload,
  now = Date.now(),
): Promise<void> {
  if (!db) return;
  const clean = sanitizeDictCachePayload(payload);
  try {
    await db
      .prepare('INSERT OR REPLACE INTO dict_cache (lemma, payload_json, expires_at) VALUES (?, ?, ?)')
      .bind(clean.lemma, JSON.stringify(clean), now + DICT_CACHE_TTL_MS)
      .run();
  } catch {
    // Non-fatal cache write error
  }
}

export interface LookupPhase1Options {
  clientSenses?: VocabSenseOption[];
  fetchImpl?: typeof fetch;
  now?: number;
  cacheAudio?: boolean;
}

export async function lookupPhase1(
  term: string,
  env: VocabEnv,
  options?: LookupPhase1Options,
): Promise<{ data: DictCachePayload; fromCache: boolean }> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const now = options?.now ?? Date.now();
  const lemma = term.trim().toLowerCase();

  const cached = await readDictCache(env.VOCAB_DB, lemma, now);
  if (cached && cached.senses.length > 0) {
    if (options?.clientSenses?.length) {
      const merged = mergeClientAndDictSenses(options.clientSenses, cached.senses);
      return { data: { ...cached, senses: merged }, fromCache: true };
    }
    return { data: cached, fromCache: true };
  }

  // Run audio/IPA priority chain + gtx + Datamuse in parallel
  const pronPromise = (async (): Promise<PronunciationResult | null> => {
    let best: PronunciationResult | null = null;
    if (env.MW_API_KEY?.trim()) {
      best = await fetchMerriamWebster(lemma, env.MW_API_KEY.trim(), fetchImpl);
    }
    if (!best?.audioUsUrl || !best?.ipaUs) {
      const dictApi = await fetchDictionaryApi(lemma, fetchImpl);
      if (dictApi) {
        best = {
          ipaUs: best?.ipaUs || dictApi.ipaUs,
          ipaUk: best?.ipaUk || dictApi.ipaUk,
          audioUsUrl: best?.audioUsUrl || dictApi.audioUsUrl,
          audioUkUrl: best?.audioUkUrl || dictApi.audioUkUrl,
          definitions: best?.definitions?.length ? best.definitions : dictApi.definitions,
        };
      }
    }
    if (!best?.definitions?.length) {
      const wikt = await fetchWiktionary(lemma, fetchImpl);
      if (wikt) {
        best = {
          ipaUs: best?.ipaUs,
          ipaUk: best?.ipaUk,
          audioUsUrl: best?.audioUsUrl,
          audioUkUrl: best?.audioUkUrl,
          definitions: wikt.definitions,
        };
      }
    }
    return best;
  })();

  const [pron, gtx, datamuse] = await Promise.all([
    pronPromise,
    fetchGoogleTranslateGtx(term.trim(), fetchImpl),
    fetchDatamuse(lemma, env.DATAMUSE_API_KEY?.trim(), fetchImpl),
  ]);

  let senses = mergeClientAndDictSenses(options?.clientSenses ?? [], gtx.senses);

  // Enrich empty definitions/examples from dictionaryapi/MW/Wiktionary if available
  if (pron?.definitions?.length) {
    for (const s of senses) {
      if (!s.definitionEn) {
        const match = pron.definitions.find((d) => d.pos === s.pos) ?? pron.definitions[0];
        if (match) {
          s.definitionEn = match.gloss;
          if (!s.exampleEn && match.example) s.exampleEn = match.example;
        }
      }
    }
    // If gtx failed completely, construct English fallback senses so lookup never crashes (INV-VS-10)
    if (senses.length === 0) {
      for (const d of pron.definitions.slice(0, 4)) {
        senses.push(
          buildDictSenseOption({
            lemma,
            pos: d.pos,
            meaningVi: d.gloss.slice(0, 60),
            primaryTerm: d.gloss.slice(0, 40),
            definitionEn: d.gloss,
            exampleEn: d.example ?? '',
          }),
        );
      }
    }
  }

  let audioUsUrl = pron?.audioUsUrl;
  if (options?.cacheAudio && audioUsUrl && env.VAULT_BUCKET) {
    audioUsUrl = await cacheAudioToR2(lemma, audioUsUrl, env.VAULT_BUCKET, fetchImpl);
  }

  const payload: DictCachePayload = sanitizeDictCachePayload({
    lemma,
    ipaUs: pron?.ipaUs,
    ipaUk: pron?.ipaUk,
    audioUsUrl,
    audioUkUrl: pron?.audioUkUrl,
    synonyms: datamuse.synonyms,
    collocations: datamuse.collocations,
    senses,
  });

  if (payload.senses.length > 0) {
    await writeDictCache(env.VOCAB_DB, payload, now);
  }

  return { data: payload, fromCache: false };
}

function mergeClientAndDictSenses(
  clientSenses: VocabSenseOption[],
  dictSenses: VocabSenseOption[],
): VocabSenseOption[] {
  const out: VocabSenseOption[] = [];
  const seen = new Set<string>();
  for (const s of [...clientSenses, ...dictSenses]) {
    if (!s?.senseKey || seen.has(s.senseKey)) continue;
    seen.add(s.senseKey);
    out.push({ ...s });
  }
  return out;
}
