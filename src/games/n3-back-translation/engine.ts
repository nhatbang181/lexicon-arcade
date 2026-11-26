import {
  awardMasteryXp,
  type MasteryXpAwardResult,
} from '../../core/gamification/xp';
import { db as defaultDb, type LexiconV3DB, type N3QueueRecord } from '../../core/storage/db';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import type { N3HighlightChunk, N3Passage } from './n3Loader';

export const MAX_N3_HARVEST = 5;
export const N3_MIN_DELAY_HOURS = 24;
export const N3_MAX_DELAY_HOURS = 72;
export const N3_DEFAULT_DELAY_HOURS = 48;

export type ChunkMatchStatus = 'matched' | 'acceptable_diff' | 'missing_chunk';
export type SelfAssessmentVerdict = 'equal' | 'weaker';

export interface N3ChunkDiffItem {
  id: string;
  chunk: string;
  meaningVi: string;
  functionVi: string;
  status: ChunkMatchStatus;
  /** Nhận định tham chiếu để hiệu chuẩn tự đánh giá (calibration). */
  referenceVerdict: SelfAssessmentVerdict;
  selfRating?: SelfAssessmentVerdict;
}

export interface N3TextSegment {
  text: string;
  tone: 'neutral' | 'matched' | 'acceptable' | 'missing';
  chunkId?: string;
}

export interface N3DiffResult {
  chunkItems: N3ChunkDiffItem[];
  userSegments: N3TextSegment[];
  modelSegments: N3TextSegment[];
  matchedCount: number;
  acceptableCount: number;
  missingCount: number;
  verbatimRatio: number;
  /** Cảnh báo chống học vẹt khi giống nguyên văn quá cao (NC-SR-31). */
  isLikelyRote: boolean;
  userWordCount: number;
  modelWordCount: number;
  coveragePct: number;
}

export interface N3CalibrationSummary {
  ratedCount: number;
  alignedCount: number;
  accuracyPct: number | null;
  isAccurate: boolean;
}

const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'as',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'that',
  'this',
  'these',
  'those',
  'it',
  'its',
  'they',
  'their',
  'them',
  'who',
  'which',
]);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  return norm ? norm.split(' ').filter(Boolean) : [];
}

/** Rút gốc nhẹ cho so khớp cụm tiếng Anh (không cần thư viện ngoài). */
function lightStem(word: string): string {
  const w = word.toLowerCase().replace(/^'+|'+$/g, '');
  if (w.length <= 4) return w;
  if (w.endsWith('ies') && w.length > 5) return `${w.slice(0, -3)}y`;
  if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('es') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 4) return w.slice(0, -1);
  return w;
}

export function slugifyN3Key(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Gợi ý số từ khoá ban đầu theo level:
 * - Level thấp (<= 4): gợi ý 5 từ khoá
 * - Level trung (5..7): gợi ý 4 từ khoá
 * - Level cao (>= 8): gợi ý 3 từ khoá (ít từ khoá hơn = thử thách mastery cao hơn)
 */
export function extractRecommendedKeywords(passage: N3Passage, level = 1): string[] {
  const count = level <= 4 ? 5 : level <= 7 ? 4 : 3;
  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const kw of passage.keywordsSuggest) {
    const clean = kw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
    if (deduped.length >= count) break;
  }
  return deduped;
}

export function parseCustomKeywords(raw: string): string[] {
  const parts = raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const k = p.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= 12) break;
  }
  return out;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Chia văn bản đoạn mẫu thành các đoạn có đánh dấu cụm `highlightChunks`
 * để người học chạm trực tiếp vào cụm trên khối mẫu và thu hoạch.
 */
function buildModelSegments(
  modelText: string,
  chunkItems: readonly N3ChunkDiffItem[],
): N3TextSegment[] {
  if (chunkItems.length === 0) {
    return [{ text: modelText, tone: 'neutral' }];
  }

  interface SpanMatch {
    start: number;
    end: number;
    chunkId: string;
    tone: N3TextSegment['tone'];
  }

  const spans: SpanMatch[] = [];
  const lowerModel = modelText.toLowerCase();

  for (const item of chunkItems) {
    const needle = item.chunk.trim().toLowerCase();
    if (!needle) continue;
    let idx = lowerModel.indexOf(needle);
    if (idx === -1) {
      // Thử tìm cụm bằng regex nới lỏng khoảng trắng/dấu câu
      const words = needle.split(/\s+/).filter(Boolean).map(escapeRegExp);
      if (words.length >= 2) {
        const re = new RegExp(words.join('[\\s\\W]+'), 'i');
        const m = re.exec(modelText);
        if (m && m.index !== undefined) {
          idx = m.index;
          spans.push({
            start: idx,
            end: idx + m[0].length,
            chunkId: item.id,
            tone:
              item.status === 'matched'
                ? 'matched'
                : item.status === 'acceptable_diff'
                  ? 'acceptable'
                  : 'missing',
          });
          continue;
        }
      }
      continue;
    }

    spans.push({
      start: idx,
      end: idx + needle.length,
      chunkId: item.id,
      tone:
        item.status === 'matched'
          ? 'matched'
          : item.status === 'acceptable_diff'
            ? 'acceptable'
            : 'missing',
    });
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const nonOverlapping: SpanMatch[] = [];
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start >= cursor) {
      nonOverlapping.push(sp);
      cursor = sp.end;
    }
  }

  const out: N3TextSegment[] = [];
  let pos = 0;
  for (const sp of nonOverlapping) {
    if (sp.start > pos) {
      out.push({ text: modelText.slice(pos, sp.start), tone: 'neutral' });
    }
    out.push({
      text: modelText.slice(sp.start, sp.end),
      tone: sp.tone,
      chunkId: sp.chunkId,
    });
    pos = sp.end;
  }
  if (pos < modelText.length) {
    out.push({ text: modelText.slice(pos), tone: 'neutral' });
  }
  return out;
}

/**
 * Tô màu bản viết của người học theo mức độ khớp với mô hình:
 * - Cụm khớp chính xác / gần khớp từ gốc: xanh lá ('matched')
 * - Câu có nội dung tự diễn đạt hợp lệ (khác từ nhưng giữ ý): vàng ấm ('acceptable')
 */
function buildUserSegments(
  userText: string,
  modelTokens: readonly string[],
  chunkItems: readonly N3ChunkDiffItem[],
): N3TextSegment[] {
  const trimmed = userText.trim();
  if (!trimmed) return [];

  const modelStems = new Set(
    modelTokens.filter((w) => !STOPWORDS.has(w)).map(lightStem),
  );
  const matchedChunkTokens = new Set<string>();
  for (const item of chunkItems) {
    if (item.status === 'matched') {
      for (const t of tokenize(item.chunk)) {
        if (!STOPWORDS.has(t)) matchedChunkTokens.add(lightStem(t));
      }
    }
  }

  const sentences = trimmed.split(/(?<=[.!?])\s+/);
  const segments: N3TextSegment[] = [];

  sentences.forEach((sentence, sIdx) => {
    if (sIdx > 0) segments.push({ text: ' ', tone: 'neutral' });
    const parts = sentence.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        segments.push({ text: part, tone: 'neutral' });
        continue;
      }
      const clean = normalizeText(part);
      const stem = lightStem(clean);
      if (!clean || STOPWORDS.has(clean)) {
        segments.push({ text: part, tone: 'neutral' });
      } else if (matchedChunkTokens.has(stem)) {
        segments.push({ text: part, tone: 'matched' });
      } else if (modelStems.has(stem)) {
        segments.push({ text: part, tone: 'matched' });
      } else {
        segments.push({ text: part, tone: 'acceptable' });
      }
    }
  });

  return segments;
}

/**
 * So sánh theo cụm (`highlightChunks`), KHÔNG chấm 100% giống nguyên văn là tốt nhất (`NC-SR-31`).
 */
export function computeChunkDiff(userText: string, passage: N3Passage): N3DiffResult {
  const normUser = normalizeText(userText);
  const userTokens = tokenize(userText);
  const modelTokens = tokenize(passage.englishModel);
  const userStems = new Set(userTokens.map(lightStem));

  // Tính tỷ lệ giống nguyên văn dựa trên bigram overlap
  const modelBigrams = new Set<string>();
  for (let i = 0; i < modelTokens.length - 1; i++) {
    modelBigrams.add(`${modelTokens[i]} ${modelTokens[i + 1]}`);
  }
  let sharedBigrams = 0;
  for (let i = 0; i < userTokens.length - 1; i++) {
    if (modelBigrams.has(`${userTokens[i]} ${userTokens[i + 1]}`)) {
      sharedBigrams += 1;
    }
  }
  const verbatimRatio =
    modelBigrams.size > 0
      ? Math.min(1, sharedBigrams / Math.max(1, Math.min(modelBigrams.size, userTokens.length - 1)))
      : 0;
  const lengthRatio =
    modelTokens.length > 0 ? userTokens.length / modelTokens.length : 0;
  const isLikelyRote =
    userTokens.length >= 20 && verbatimRatio >= 0.94 && lengthRatio >= 0.85 && lengthRatio <= 1.15;

  const chunkItems: N3ChunkDiffItem[] = passage.highlightChunks.map((hc, idx) => {
    const id = `${passage.id}::chunk_${idx}_${slugifyN3Key(hc.chunk)}`;
    const normChunk = normalizeText(hc.chunk);
    const chunkTokens = tokenize(hc.chunk);
    const contentTokens = chunkTokens.filter((t) => !STOPWORDS.has(t));
    const targetTokens = contentTokens.length > 0 ? contentTokens : chunkTokens;

    let status: ChunkMatchStatus = 'missing_chunk';

    if (normChunk && normUser.includes(normChunk)) {
      status = 'matched';
    } else if (targetTokens.length > 0) {
      let stemHits = 0;
      for (const ct of targetTokens) {
        if (userStems.has(lightStem(ct))) stemHits += 1;
      }
      const ratio = stemHits / targetTokens.length;
      if (ratio >= 0.85) {
        status = 'matched';
      } else if (ratio >= 0.5) {
        status = 'acceptable_diff';
      } else {
        status = 'missing_chunk';
      }
    }

    return {
      id,
      chunk: hc.chunk,
      meaningVi: hc.meaningVi,
      functionVi: hc.functionVi,
      status,
      referenceVerdict: status === 'missing_chunk' ? 'weaker' : 'equal',
    };
  });

  const matchedCount = chunkItems.filter((c) => c.status === 'matched').length;
  const acceptableCount = chunkItems.filter((c) => c.status === 'acceptable_diff').length;
  const missingCount = chunkItems.filter((c) => c.status === 'missing_chunk').length;
  const totalChunks = chunkItems.length;
  const coveragePct =
    totalChunks > 0
      ? Math.round(((matchedCount + acceptableCount * 0.6) / totalChunks) * 100)
      : 0;

  return {
    chunkItems,
    userSegments: buildUserSegments(userText, modelTokens, chunkItems),
    modelSegments: buildModelSegments(passage.englishModel, chunkItems),
    matchedCount,
    acceptableCount,
    missingCount,
    verbatimRatio,
    isLikelyRote,
    userWordCount: countWords(userText),
    modelWordCount: passage.wordCount || countWords(passage.englishModel),
    coveragePct,
  };
}

/**
 * Đánh giá hiệu chuẩn tự nhận xét (`equal` vs `weaker`) so với nhận định tham chiếu.
 */
export function computeCalibrationSummary(
  chunkItems: readonly N3ChunkDiffItem[],
): N3CalibrationSummary {
  const rated = chunkItems.filter((c) => c.selfRating !== undefined);
  if (rated.length === 0) {
    return { ratedCount: 0, alignedCount: 0, accuracyPct: null, isAccurate: false };
  }
  const alignedCount = rated.filter((c) => c.selfRating === c.referenceVerdict).length;
  const accuracyPct = Math.round((alignedCount / rated.length) * 100);
  return {
    ratedCount: rated.length,
    alignedCount,
    accuracyPct,
    isAccurate: rated.length >= 2 && accuracyPct >= 66,
  };
}

/**
 * Thu hoạch tối đa 5 cụm từ hay hơn từ N3 vào thẻ V1 (`userItemRepo` + `cardRepo`).
 */
export async function harvestN3Chunks(
  chunks: readonly N3HighlightChunk[],
  passage: Pick<N3Passage, 'id' | 'topic'>,
  database: LexiconV3DB = defaultDb,
): Promise<{ savedIds: string[]; count: number }> {
  const capped = chunks.slice(0, MAX_N3_HARVEST);
  const savedIds: string[] = [];
  const now = new Date();

  for (const hc of capped) {
    const cleanChunk = hc.chunk.trim();
    if (!cleanChunk) continue;
    const itemId = `col:n3_${slugifyN3Key(cleanChunk) || Date.now()}`;
    await userItemRepo.upsertWithCard(
      {
        id: itemId,
        kind: 'collocation',
        front: cleanChunk,
        back: hc.meaningVi.trim() || cleanChunk,
        noteVi: `${hc.functionVi} (Thu hoạch từ N3 · ${passage.id})`,
        source: 'n3_reconstruction',
      },
      'col_gap',
      { now, cardSource: 'user', unlocked: true },
      database,
    );
    savedIds.push(itemId);
  }

  return { savedIds, count: savedIds.length };
}

/**
 * Đường B · Phiên 1: Lưu bản dịch tiếng Việt vào `db.n3Queue` hẹn lịch 24–72h.
 */
export async function enqueueBackTranslation(params: {
  passage: N3Passage;
  viText: string;
  delayHours?: number;
  nowMs?: number;
  database?: LexiconV3DB;
}): Promise<N3QueueRecord> {
  const database = params.database ?? defaultDb;
  const nowMs = params.nowMs ?? Date.now();
  const clampedHours = Math.max(
    N3_MIN_DELAY_HOURS,
    Math.min(N3_MAX_DELAY_HOURS, Math.round(params.delayHours ?? N3_DEFAULT_DELAY_HOURS)),
  );
  const record: N3QueueRecord = {
    id: `n3q:${params.passage.id}:${nowMs}`,
    sourceText: params.viText.trim(),
    targetText: params.passage.englishModel,
    sourceId: params.passage.id,
    noteVi: `Hẹn dịch ngược sau ${clampedHours} giờ (${params.passage.topic})`,
    dueAt: nowMs + clampedHours * 3_600_000,
    status: 'pending',
    createdAt: nowMs,
    updatedAt: nowMs,
  };
  await database.n3Queue.put(record);
  return record;
}

export async function listN3Queue(database: LexiconV3DB = defaultDb): Promise<N3QueueRecord[]> {
  const rows = await database.n3Queue.toArray();
  return rows.sort((a, b) => a.dueAt - b.dueAt);
}

export function splitN3QueueByDue(
  records: readonly N3QueueRecord[],
  nowMs = Date.now(),
): {
  due: N3QueueRecord[];
  upcoming: N3QueueRecord[];
  completed: N3QueueRecord[];
} {
  const due: N3QueueRecord[] = [];
  const upcoming: N3QueueRecord[] = [];
  const completed: N3QueueRecord[] = [];

  for (const r of records) {
    if (r.status === 'practiced' || r.status === 'mastered' || r.status === 'dismissed') {
      completed.push(r);
    } else if (r.dueAt <= nowMs) {
      due.push(r);
    } else {
      upcoming.push(r);
    }
  }

  return { due, upcoming, completed };
}

export async function completeBackTranslationQueueItem(params: {
  id: string;
  status?: 'practiced' | 'mastered';
  nowMs?: number;
  database?: LexiconV3DB;
}): Promise<N3QueueRecord | undefined> {
  const database = params.database ?? defaultDb;
  const existing = await database.n3Queue.get(params.id);
  if (!existing) return undefined;
  const updated: N3QueueRecord = {
    ...existing,
    status: params.status ?? 'practiced',
    updatedAt: params.nowMs ?? Date.now(),
  };
  await database.n3Queue.put(updated);
  return updated;
}

function getDailyXpKey(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `mastery_xp_daily_${y}-${m}-${day}`;
}

/**
 * Cộng Mastery XP chuẩn `INV-PED-04` qua `awardMasteryXp` (trần 400 XP/ngày).
 */
export async function awardN3MasteryXp(params: {
  calibrationAccurate: boolean;
  rewriteImproved: boolean;
  isRepeat?: boolean;
  nowMs?: number;
  database?: LexiconV3DB;
}): Promise<{ totalAwarded: number; results: MasteryXpAwardResult[] }> {
  const database = params.database ?? defaultDb;
  const nowMs = params.nowMs ?? Date.now();
  const kvKey = getDailyXpKey(nowMs);
  const row = await database.kv.get(kvKey);
  let dailySoFar = typeof row?.value === 'number' ? row.value : 0;

  const results: MasteryXpAwardResult[] = [];
  let totalAwarded = 0;

  if (params.rewriteImproved) {
    const r = awardMasteryXp({
      event: 'writing_rewrite_delta',
      dailyXpEarnedSoFar: dailySoFar,
      isRepeat: params.isRepeat,
    });
    results.push(r);
    totalAwarded += r.awardedXp;
    dailySoFar = r.nextDailyCappedXp;
  }

  if (params.calibrationAccurate) {
    const r = awardMasteryXp({
      event: 'calibration_accurate',
      dailyXpEarnedSoFar: dailySoFar,
      isRepeat: params.isRepeat,
    });
    results.push(r);
    totalAwarded += r.awardedXp;
    dailySoFar = r.nextDailyCappedXp;
  }

  if (results.length === 0) {
    results.push(
      awardMasteryXp({
        event: 'session_complete',
        dailyXpEarnedSoFar: dailySoFar,
      }),
    );
  }

  await database.kv.put({ key: kvKey, value: dailySoFar });
  return { totalAwarded, results };
}
