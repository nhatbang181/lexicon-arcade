export type SensePos = 'n' | 'v' | 'adj' | 'adv' | 'phr' | 'idiom' | 'prep' | 'other';

export interface ClipperSenseOption {
  senseKey: string;
  senseHash6: string;
  senseSource: 'vault' | 'dict' | 'ctx_fallback';
  pos: SensePos;
  meaningVi: string;
  contextTagVi: string;
  definitionEn: string;
  exampleEn: string;
  exampleVi?: string;
  concreteness: 'concrete' | 'abstract';
}

export interface ClipperLookupResult {
  term: string;
  lemma: string;
  ipaUs?: string;
  ipaUk?: string;
  audioUsUrl?: string;
  audioUkUrl?: string;
  sourceSentenceVi?: string;
  disambiguation: {
    mode: 'matched_context' | 'ambiguous_multi' | 'no_context';
    confidence: 'high' | 'medium' | 'low';
    matchedSenseIndex: number | null;
    whyInContextVi?: string;
  };
  senses: ClipperSenseOption[];
  providerUsed: string;
}

/**
 * Deterministic 64-bit FNV-1a checksum identical to `src/core/storage/backup.ts:213-226`.
 */
export function computeChecksum(payloadString: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payloadString.length; i++) {
    const ch = payloadString.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}${hex2}`;
}

export function slugifyLemma(lemma: string): string {
  return (
    lemma
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'term'
  );
}

function normalizePrimaryTerm(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePos(raw?: string): SensePos {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'noun' || lower === 'n') return 'n';
  if (lower === 'verb' || lower === 'v') return 'v';
  if (lower === 'adjective' || lower === 'adj') return 'adj';
  if (lower === 'adverb' || lower === 'adv') return 'adv';
  if (lower === 'preposition' || lower === 'prep') return 'prep';
  if (lower === 'idiom') return 'idiom';
  if (lower === 'phrase' || lower === 'phr') return 'phr';
  return 'other';
}

function posTagVi(pos: SensePos): string {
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

export function buildSense(
  lemma: string,
  pos: SensePos,
  meaningVi: string,
  primaryTerm: string,
  definitionEn = '',
  exampleEn = '',
  contextTagVi = '',
  senseSource: 'dict' | 'ctx_fallback' = 'dict',
): ClipperSenseOption {
  const slug = slugifyLemma(lemma);
  const norm = normalizePrimaryTerm(primaryTerm || meaningVi) || slug;
  const senseKey =
    senseSource === 'ctx_fallback'
      ? `ctx:${norm.slice(0, 160)}`
      : `dict:${slug}:${pos}:${norm}`;
  return {
    senseKey,
    senseHash6: computeChecksum(senseKey).slice(0, 6),
    senseSource,
    pos,
    meaningVi: meaningVi.trim(),
    contextTagVi: contextTagVi.trim() || posTagVi(pos),
    definitionEn: definitionEn.trim(),
    exampleEn: exampleEn.trim(),
    concreteness: 'abstract',
  };
}

export const GTX_MIN_INTERVAL_MS = 300;
export const GTX_CIRCUIT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes after 2x 429 (BV-16)

export interface GtxGuardState {
  lastRequestAt: number;
  consecutive429: number;
  circuitOpenUntil: number;
}

const guardState: GtxGuardState = {
  lastRequestAt: 0,
  consecutive429: 0,
  circuitOpenUntil: 0,
};

export function resetGtxGuard(): void {
  guardState.lastRequestAt = 0;
  guardState.consecutive429 = 0;
  guardState.circuitOpenUntil = 0;
}

export function getGtxGuardState(): Readonly<GtxGuardState> {
  return { ...guardState };
}

interface GtxPayload {
  sentences?: Array<{ trans?: string; orig?: string }>;
  dict?: Array<{
    pos?: string;
    entry?: Array<{ word?: string; reverse_translation?: string[] }>;
  }>;
  definitions?: Array<{
    pos?: string;
    entry?: Array<{ gloss?: string; example?: string }>;
  }>;
}

export function parseGtxJson(query: string, data: GtxPayload): ClipperLookupResult {
  const qNorm = query.trim().toLowerCase();
  const lemma = qNorm;
  const joinedTrans = Array.isArray(data?.sentences)
    ? data.sentences
        .map((s) => (typeof s?.trans === 'string' ? s.trans : ''))
        .join('')
        .trim()
    : '';

  // Reject untranslated echo (C-VS-18)
  const validPrimary =
    joinedTrans && joinedTrans.toLowerCase() !== qNorm ? joinedTrans : '';

  const defsByPos = new Map<SensePos, Array<{ gloss: string; example: string }>>();
  for (const block of data?.definitions ?? []) {
    const pos = normalizePos(block?.pos);
    const list = defsByPos.get(pos) ?? [];
    for (const item of block?.entry ?? []) {
      if (item?.gloss) {
        list.push({ gloss: item.gloss.trim(), example: (item.example ?? '').trim() });
      }
    }
    defsByPos.set(pos, list);
  }

  const senses: ClipperSenseOption[] = [];
  const seen = new Set<string>();

  for (const block of data?.dict ?? []) {
    const pos = normalizePos(block?.pos);
    const defs = defsByPos.get(pos) ?? [];
    let defIndex = 0;
    for (const item of (block?.entry ?? []).slice(0, 6)) {
      const word = (item?.word ?? '').trim();
      if (!word || word.toLowerCase() === qNorm) continue;
      const rev = Array.isArray(item?.reverse_translation) ? item.reverse_translation : [];
      const matchedDef = defs[defIndex] ?? defs[0];
      defIndex += 1;
      const option = buildSense(
        lemma,
        pos,
        word,
        rev[0] || word,
        matchedDef?.gloss || rev.slice(0, 3).join(', '),
        matchedDef?.example || '',
        rev.length > 0 ? rev.slice(0, 2).join(' / ') : posTagVi(pos),
      );
      if (!seen.has(option.senseKey)) {
        seen.add(option.senseKey);
        senses.push(option);
      }
    }
  }

  if (senses.length === 0 && validPrimary) {
    const firstDef = Array.from(defsByPos.values())[0]?.[0];
    senses.push(
      buildSense(lemma, 'other', validPrimary, validPrimary, firstDef?.gloss || '', firstDef?.example || ''),
    );
  }

  return {
    term: query.trim(),
    lemma,
    disambiguation: {
      mode: senses.length > 1 ? 'ambiguous_multi' : 'no_context',
      confidence: senses.length === 1 ? 'medium' : 'low',
      matchedSenseIndex: senses.length > 0 ? 0 : null,
    },
    senses,
    providerUsed: 'google_dict',
  };
}

/**
 * Calls Google Translate `gtx dj=1&sl=en` through a `<= 1 req / 300ms` token bucket
 * and a 10-minute circuit breaker after 2 consecutive HTTP 429s (BV-16).
 */
export async function translateWithGtx(
  term: string,
  options?: { fetchImpl?: typeof fetch; now?: () => number },
): Promise<{ ok: true; data: ClipperLookupResult } | { ok: false; reason: 'rate_limited' | 'circuit_open' | 'failed' }> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const nowFn = options?.now ?? Date.now;
  const now = nowFn();

  if (guardState.circuitOpenUntil > now) {
    return { ok: false, reason: 'circuit_open' };
  }
  if (guardState.lastRequestAt > 0 && now - guardState.lastRequestAt < GTX_MIN_INTERVAL_MS) {
    return { ok: false, reason: 'rate_limited' };
  }
  guardState.lastRequestAt = now;

  const url =
    'https://translate.googleapis.com/translate_a/single' +
    `?client=gtx&dj=1&sl=en&tl=vi&dt=t&dt=bd&dt=md&dt=ex&dt=rm&q=${encodeURIComponent(term.trim())}`;

  try {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    });

    if (res.status === 429) {
      guardState.consecutive429 += 1;
      if (guardState.consecutive429 >= 2) {
        guardState.circuitOpenUntil = nowFn() + GTX_CIRCUIT_COOLDOWN_MS;
      }
      return { ok: false, reason: 'rate_limited' };
    }

    if (!res.ok) {
      return { ok: false, reason: 'failed' };
    }

    guardState.consecutive429 = 0;
    const json = (await res.json()) as GtxPayload;
    const parsed = parseGtxJson(term, json);
    if (parsed.senses.length === 0) {
      return { ok: false, reason: 'failed' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

interface ChromeTranslatorInstance {
  translate(input: string): Promise<string>;
}

interface ChromeTranslatorStatic {
  availability?(opts: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(opts: { sourceLanguage: string; targetLanguage: string }): Promise<ChromeTranslatorInstance>;
}

/**
 * On-device Chrome Translator fallback (Chrome 138+ `en -> vi`).
 * MUST ONLY be called in `popup.ts` / `content.ts` window contexts, NEVER in Service Worker (BV-23).
 */
export async function translateWithChromeTranslator(
  term: string,
  sourceSentence?: string,
): Promise<ClipperLookupResult | null> {
  if (typeof window === 'undefined') {
    return null;
  }
  const translatorCtor = (window as unknown as { Translator?: ChromeTranslatorStatic }).Translator;
  if (!translatorCtor || typeof translatorCtor.create !== 'function') {
    return null;
  }

  try {
    if (typeof translatorCtor.availability === 'function') {
      const status = await translatorCtor.availability({
        sourceLanguage: 'en',
        targetLanguage: 'vi',
      });
      if (status === 'unavailable') return null;
    }

    const instance = await translatorCtor.create({
      sourceLanguage: 'en',
      targetLanguage: 'vi',
    });

    const translatedWord = (await instance.translate(term.trim())).trim();
    if (!translatedWord || translatedWord.toLowerCase() === term.trim().toLowerCase()) {
      return null;
    }

    let sourceSentenceVi: string | undefined;
    if (sourceSentence?.trim()) {
      try {
        sourceSentenceVi = (await instance.translate(sourceSentence.trim())).trim() || undefined;
      } catch {
        // Ignore sentence fallback failure
      }
    }

    const lemma = term.trim().toLowerCase();
    const sense = buildSense(
      lemma,
      'other',
      translatedWord,
      sourceSentence?.trim() || translatedWord,
      '',
      sourceSentence?.trim() || '',
      'Dịch trực tiếp trên máy',
      sourceSentence?.trim() ? 'ctx_fallback' : 'dict',
    );

    return {
      term: term.trim(),
      lemma,
      sourceSentenceVi,
      disambiguation: {
        mode: 'no_context',
        confidence: 'low',
        matchedSenseIndex: 0,
      },
      senses: [sense],
      providerUsed: 'chrome_translator',
    };
  } catch {
    return null;
  }
}

export async function runInstantTranslate(
  term: string,
  options?: {
    sourceSentence?: string;
    fetchImpl?: typeof fetch;
    now?: () => number;
    allowChromeTranslator?: boolean;
  },
): Promise<ClipperLookupResult | null> {
  const gtx = await translateWithGtx(term, {
    fetchImpl: options?.fetchImpl,
    now: options?.now,
  });
  if (gtx.ok) {
    return gtx.data;
  }

  if (options?.allowChromeTranslator !== false) {
    return translateWithChromeTranslator(term, options?.sourceSentence);
  }
  return null;
}
