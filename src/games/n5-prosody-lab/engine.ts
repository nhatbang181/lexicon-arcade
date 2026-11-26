/**
 * Pure engine for N5 · Prosody Lab (4 Tracks).
 * ZERO React, ZERO DOM dependencies.
 *
 * Tracks (`20-DANH-MUC-GAME.md` §3.18):
 *  - Track 1: Ending Sound Sniper (HVPT multi-voice, 10 pairs x 4s, NO mic required)
 *  - Track 2: Word Production Proxy (3-level rating: Đúng / Gần / Chưa — NEVER 0-100 score;
 *             always includes PRONUNCIATION_PROXY_DISCLAIMER_VI; mastery unlocked at >= 85% Track 1)
 *  - Track 3: Stress Tap (Academic word stress, 10 words x 3s, >= 44px syllable tiles, NO mic required)
 *  - Track 4: Shadow with `/` chunk dividers + dual-layer waveform + chunk rhythm heatmap (uses `_shared/shadow` `'n5-chunked'`)
 */

import { PRONUNCIATION_PROXY_DISCLAIMER_VI } from '../../core/speech/metrics';
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import type {
  N5MinimalPair,
  N5ShadowingSentence,
  N5StressTapWord,
} from './n5Loader';

export type N5TrackId = 'sniper' | 'production' | 'stress' | 'shadow';
export type N5Accent = 'uk' | 'us' | 'au';

export const N5_SNIPER_ROUND_SIZE = 10;
export const N5_SNIPER_TIME_LIMIT_SEC = 4;
export const N5_STRESS_ROUND_SIZE = 10;
export const N5_STRESS_TIME_LIMIT_SEC = 3;
export const N5_PRODUCTION_ROUND_SIZE = 6;
export const N5_HVPT_MASTERY_THRESHOLD_PCT = 85;
export const N5_KV_HVPT_STATS = 'n5_hvpt_recognition_stats_v1';

export interface N5SniperQuestion {
  index: number;
  pair: N5MinimalPair;
  targetSide: 'A' | 'B';
  targetWord: string;
  targetIpa: string;
  accent: N5Accent;
  audioPath: string;
}

export interface N5HvptGroupStat {
  correct: number;
  total: number;
}

export type N5HvptStatsMap = Record<string, N5HvptGroupStat>;

export type N5ProductionTier = 'correct' | 'near' | 'retry';

export interface N5ProductionAssessment {
  tier: N5ProductionTier;
  /** Strictly 3-level Vietnamese label: 'Đúng' | 'Gần' | 'Chưa' (NEVER 0-100 score!). */
  labelVi: 'Đúng' | 'Gần' | 'Chưa';
  explanationVi: string;
  disclaimerVi: string;
  masteryEligible: boolean;
  masteryGateNoteVi: string;
  usedAsr: boolean;
  detectedTranscript?: string;
}

export interface N5ChunkToken {
  text: string;
  stressed: boolean;
}

export interface N5ParsedThoughtGroup {
  raw: string;
  tokens: N5ChunkToken[];
}

export interface N5ChunkHeatmapCell {
  chunkIndex: number;
  text: string;
  level: 'strong' | 'fair' | 'needs_work';
  labelVi: string;
}

// ---------------------------------------------------------------------------
// Track 1: HVPT Ending Sound Sniper
// ---------------------------------------------------------------------------

const ACCENT_CYCLE: readonly N5Accent[] = ['uk', 'us', 'au'];

export function buildSniperSession(
  pairs: readonly N5MinimalPair[],
  count = N5_SNIPER_ROUND_SIZE,
  seed = 0,
): N5SniperQuestion[] {
  if (pairs.length === 0 || count <= 0) return [];
  const total = Math.min(count, pairs.length);
  const start = Math.abs(Math.floor(seed)) % pairs.length;
  const result: N5SniperQuestion[] = [];

  for (let i = 0; i < total; i++) {
    const pair = pairs[(start + i * 7) % pairs.length];
    const targetSide: 'A' | 'B' = (seed + i) % 2 === 0 ? 'A' : 'B';
    const accent = ACCENT_CYCLE[(seed + i) % ACCENT_CYCLE.length];
    const sideAudio = targetSide === 'A' ? pair.audio.wordA : pair.audio.wordB;
    const preferredPath =
      (accent === 'us' ? sideAudio?.us : sideAudio?.uk) ??
      sideAudio?.uk ??
      sideAudio?.us ??
      pair.audio.path ??
      pair.audio.src;

    result.push({
      index: i,
      pair,
      targetSide,
      targetWord: targetSide === 'A' ? pair.wordA : pair.wordB,
      targetIpa: targetSide === 'A' ? pair.ipaA : pair.ipaB,
      accent,
      audioPath: preferredPath,
    });
  }
  return result;
}

export function getHvptAccuracyPct(
  stats: N5HvptStatsMap,
  key: string,
): number {
  const entry = stats[key];
  if (!entry || entry.total <= 0) return 0;
  return Math.round((entry.correct / entry.total) * 100);
}

export function isProductionMasteryUnlocked(
  stats: N5HvptStatsMap,
  pair: Pick<N5MinimalPair, 'id' | 'groupId'>,
): boolean {
  const pairAcc = getHvptAccuracyPct(stats, pair.id);
  const groupAcc = getHvptAccuracyPct(stats, pair.groupId);
  return pairAcc >= N5_HVPT_MASTERY_THRESHOLD_PCT || groupAcc >= N5_HVPT_MASTERY_THRESHOLD_PCT;
}

export function mergeHvptStats(
  prev: N5HvptStatsMap,
  outcomes: ReadonlyArray<{ pairId: string; groupId: string; correct: boolean }>,
): N5HvptStatsMap {
  const next: N5HvptStatsMap = { ...prev };
  for (const o of outcomes) {
    for (const key of [o.pairId, o.groupId]) {
      const cur = next[key] ?? { correct: 0, total: 0 };
      next[key] = {
        correct: cur.correct + (o.correct ? 1 : 0),
        total: cur.total + 1,
      };
    }
  }
  return next;
}

export async function loadHvptStats(database: LexiconV3DB = defaultDb): Promise<N5HvptStatsMap> {
  try {
    const row = await database.kv.get(N5_KV_HVPT_STATS);
    if (row && row.value && typeof row.value === 'object') {
      return row.value as N5HvptStatsMap;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export async function saveHvptStats(
  stats: N5HvptStatsMap,
  database: LexiconV3DB = defaultDb,
): Promise<void> {
  try {
    await database.kv.put({ key: N5_KV_HVPT_STATS, value: stats });
  } catch {
    // ignore storage errors
  }
}

// ---------------------------------------------------------------------------
// Track 2: Word Production Proxy (3 levels ONLY: Đúng / Gần / Chưa; NO 0-100 score)
// ---------------------------------------------------------------------------

function normalizeWord(w: string): string {
  return w.trim().toLowerCase().replace(/[^a-z']/g, '');
}

/**
 * Evaluate spoken single-word production using local energy envelope tail ratio
 * (detects fricative/plosive ending release vs dropped ending) + optional browser ASR transcript.
 * Strictly returns 3-level categorical feedback ('Đúng' | 'Gần' | 'Chưa') — NEVER 0-100.
 */
export function evaluateWordProductionProxy(input: {
  targetWord: string;
  contrastWord: string;
  rmsFrames: readonly number[];
  asrTranscript?: string;
  asrConfidence?: number | null;
  masteryEligible: boolean;
}): N5ProductionAssessment {
  const masteryGateNoteVi = input.masteryEligible
    ? 'Cặp âm này đã đạt ≥ 85% ở Track 1 Nhận diện — kết quả được tính mastery.'
    : 'Chế độ mở sớm: cặp âm này chưa đạt ≥ 85% ở Track 1 Nhận diện nên lượt luyện chưa tính mastery.';

  const targetNorm = normalizeWord(input.targetWord);
  const contrastNorm = normalizeWord(input.contrastWord);
  const transcriptNorm = normalizeWord(input.asrTranscript ?? '');
  const usedAsr = transcriptNorm.length > 0;

  // Analyze acoustic envelope (peak energy + ending tail presence)
  const activeFrames = input.rmsFrames.filter((v) => v >= 0.012);
  const maxRms = input.rmsFrames.reduce((m, v) => (v > m ? v : m), 0);

  let tailRatio = 0;
  if (activeFrames.length >= 4 && maxRms > 0) {
    const tailStart = Math.floor(activeFrames.length * 0.7);
    const tailSlice = activeFrames.slice(tailStart);
    const tailMean = tailSlice.reduce((a, b) => a + b, 0) / Math.max(1, tailSlice.length);
    tailRatio = tailMean / maxRms;
  }

  // Case 1: Optional browser ASR transcript is provided
  if (usedAsr) {
    const words = transcriptNorm.split(/\s+/).filter(Boolean);
    const hitTarget = words.includes(targetNorm);
    const hitContrast = words.includes(contrastNorm);

    if (hitTarget && !hitContrast) {
      return {
        tier: 'correct',
        labelVi: 'Đúng',
        explanationVi: `Nhận diện khớp từ mục tiêu "${input.targetWord}" với luồng hơi cuối từ rõ ràng.`,
        disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
        masteryEligible: input.masteryEligible,
        masteryGateNoteVi,
        usedAsr: true,
        detectedTranscript: input.asrTranscript,
      };
    }

    if (hitContrast) {
      return {
        tier: 'retry',
        labelVi: 'Chưa',
        explanationVi: `Giọng thu nghe gần với từ đối lập "${input.contrastWord}" hơn là "${input.targetWord}". Hãy bật rõ âm cuối và thử lại.`,
        disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
        masteryEligible: input.masteryEligible,
        masteryGateNoteVi,
        usedAsr: true,
        detectedTranscript: input.asrTranscript,
      };
    }

    // Close phonetic match (same first 2 letters or strong tail energy)
    if (
      (targetNorm.length >= 2 && transcriptNorm.startsWith(targetNorm.slice(0, 2))) ||
      tailRatio >= 0.22
    ) {
      return {
        tier: 'near',
        labelVi: 'Gần',
        explanationVi: `Phát âm gần với "${input.targetWord}" nhưng âm cuối chưa thật sắc nét. Kéo nhẹ nguyên âm và chốt rõ phụ âm cuối.`,
        disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
        masteryEligible: input.masteryEligible,
        masteryGateNoteVi,
        usedAsr: true,
        detectedTranscript: input.asrTranscript,
      };
    }
  }

  // Case 2: Pure local acoustic envelope (default offline mode, 0 ASR required)
  if (activeFrames.length < 3 || maxRms < 0.015) {
    return {
      tier: 'retry',
      labelVi: 'Chưa',
      explanationVi: `Chưa thu được tín hiệu rõ cho từ "${input.targetWord}". Đưa micro gần hơn và bật rõ âm cuối.`,
      disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
      masteryEligible: input.masteryEligible,
      masteryGateNoteVi,
      usedAsr: false,
    };
  }

  if (tailRatio >= 0.26 && activeFrames.length >= 6) {
    return {
      tier: 'correct',
      labelVi: 'Đúng',
      explanationVi: `Đường bao năng lượng cho thấy luồng hơi cuối từ "${input.targetWord}" được giữ trọn, không bị nuốt âm.`,
      disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
      masteryEligible: input.masteryEligible,
      masteryGateNoteVi,
      usedAsr: false,
    };
  }

  if (tailRatio >= 0.14) {
    return {
      tier: 'near',
      labelVi: 'Gần',
      explanationVi: `Có tín hiệu âm cuối ở từ "${input.targetWord}" nhưng hơi nhẹ — hãy nhấn rõ phần kết từ thêm một chút.`,
      disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
      masteryEligible: input.masteryEligible,
      masteryGateNoteVi,
      usedAsr: false,
    };
  }

  return {
    tier: 'retry',
    labelVi: 'Chưa',
    explanationVi: `Năng lượng tụt nhanh ở cuối từ "${input.targetWord}" (dấu hiệu nuốt âm cuối). Thử nghe lại mẫu và nhả hơi rõ ở âm kết.`,
    disclaimerVi: PRONUNCIATION_PROXY_DISCLAIMER_VI,
    masteryEligible: input.masteryEligible,
    masteryGateNoteVi,
    usedAsr: false,
  };
}

// ---------------------------------------------------------------------------
// Track 3: Stress Tap (Academic Word Stress, 10 words x 3s, NO mic)
// ---------------------------------------------------------------------------

/**
 * Split an English word into EXACTLY `syllableCount` readable orthographic syllable tiles
 * so the learner can tap the primary stressed syllable (`0..syllableCount-1`).
 */
export function splitWordIntoSyllables(word: string, syllableCount: number): string[] {
  const clean = word.trim();
  const target = Math.max(1, Math.floor(syllableCount));
  if (!clean) return [];
  if (target === 1 || clean.length <= target) {
    return target === 1 ? [clean] : Array.from(clean).slice(0, target);
  }

  // Locate vowel clusters (excluding trailing silent 'e' when we already have enough clusters)
  const lower = clean.toLowerCase();
  const clusters: Array<{ start: number; end: number }> = [];
  let i = 0;
  while (i < lower.length) {
    if (/[aeiouy]/.test(lower[i])) {
      const start = i;
      while (i < lower.length && /[aeiouy]/.test(lower[i])) i++;
      clusters.push({ start, end: i });
    } else {
      i++;
    }
  }

  // Drop final silent 'e' cluster if it causes extra clusters
  if (
    clusters.length > target &&
    lower.endsWith('e') &&
    clusters[clusters.length - 1].end === lower.length &&
    clusters[clusters.length - 1].start === lower.length - 1
  ) {
    clusters.pop();
  }

  // If vowel clusters match target syllable count, split cleanly between consecutive vowel clusters
  if (clusters.length === target) {
    const splits: number[] = [];
    for (let k = 0; k < clusters.length - 1; k++) {
      const gapStart = clusters[k].end;
      const gapEnd = clusters[k + 1].start;
      const gapLen = gapEnd - gapStart;
      if (gapLen <= 0) {
        splits.push(gapStart);
      } else if (gapLen === 1) {
        // V-CV rule: consonant goes with next syllable (e-co-no-my)
        splits.push(gapStart);
      } else {
        // VC-CV rule: keep common digraphs/blends together on the right when possible
        const rightTwo = lower.slice(gapEnd - 2, gapEnd);
        const keepOnRight = /^(ch|sh|th|ph|wh|tr|dr|cr|br|pr|gr|fr|pl|cl|bl|fl|gl|st|sp|sk)$/.test(
          rightTwo,
        );
        splits.push(keepOnRight && gapLen >= 2 ? gapEnd - 2 : gapStart + Math.floor(gapLen / 2));
      }
    }

    const tiles: string[] = [];
    let prev = 0;
    for (const s of splits) {
      const safeS = Math.max(prev + 1, Math.min(clean.length - 1, s));
      tiles.push(clean.slice(prev, safeS));
      prev = safeS;
    }
    tiles.push(clean.slice(prev));
    if (tiles.length === target && tiles.every((t) => t.length > 0)) {
      return tiles;
    }
  }

  // Fallback proportional split guaranteed to produce exact `target` non-empty tiles
  const tiles: string[] = [];
  for (let k = 0; k < target; k++) {
    const start = Math.floor((k * clean.length) / target);
    const end = k === target - 1 ? clean.length : Math.floor(((k + 1) * clean.length) / target);
    tiles.push(clean.slice(start, Math.max(start + 1, end)));
  }
  return tiles;
}

export function buildStressTapSession(
  words: readonly N5StressTapWord[],
  count = N5_STRESS_ROUND_SIZE,
  seed = 0,
): N5StressTapWord[] {
  if (words.length === 0 || count <= 0) return [];
  const total = Math.min(count, words.length);
  const start = Math.abs(Math.floor(seed)) % words.length;
  const result: N5StressTapWord[] = [];
  for (let i = 0; i < total; i++) {
    result.push(words[(start + i * 11) % words.length]);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Track 4: Chunked Shadowing helpers (`/` + bold stressed words + chunk heatmap)
// ---------------------------------------------------------------------------

/**
 * Parse `chunkedMarkedText` like `"I **WENT** into this **FIELD** / because ..."`
 * into thought groups with stressed-word markers.
 */
export function parseChunkedMarkedText(markedText: string): N5ParsedThoughtGroup[] {
  const parts = markedText
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);

  return parts.map((group) => {
    const tokens: N5ChunkToken[] = [];
    const regex = /\*\*([^*]+)\*\*|([^*]+)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(group)) !== null) {
      if (m[1]) {
        tokens.push({ text: m[1], stressed: true });
      } else if (m[2]) {
        tokens.push({ text: m[2], stressed: false });
      }
    }
    return { raw: group.replace(/\*\*/g, ''), tokens };
  });
}

/**
 * Compute per-thought-group rhythm heatmap comparing model vs learner normalized envelopes.
 */
export function computeChunkHeatmap(
  thoughtGroups: readonly string[],
  modelEnvelope: readonly number[],
  learnerEnvelope: readonly number[],
): N5ChunkHeatmapCell[] {
  if (thoughtGroups.length === 0) return [];
  const bins = Math.min(modelEnvelope.length, learnerEnvelope.length);
  const totalChars = thoughtGroups.reduce((sum, g) => sum + Math.max(1, g.length), 0);

  let cursor = 0;
  return thoughtGroups.map((text, idx) => {
    if (bins === 0) {
      return {
        chunkIndex: idx,
        text,
        level: 'fair',
        labelVi: 'Chưa so sóng',
      };
    }

    const share = Math.max(1, Math.round((Math.max(1, text.length) / totalChars) * bins));
    const start = Math.min(bins - 1, cursor);
    const end = idx === thoughtGroups.length - 1 ? bins : Math.min(bins, start + share);
    cursor = end;

    let diffSum = 0;
    let count = 0;
    for (let i = start; i < end; i++) {
      diffSum += Math.abs(modelEnvelope[i] - learnerEnvelope[i]);
      count += 1;
    }
    const meanDiff = count > 0 ? diffSum / count : 0.5;
    if (meanDiff <= 0.22) {
      return { chunkIndex: idx, text, level: 'strong', labelVi: 'Khớp nhịp tốt' };
    }
    if (meanDiff <= 0.4) {
      return { chunkIndex: idx, text, level: 'fair', labelVi: 'Khá sát nhịp' };
    }
    return { chunkIndex: idx, text, level: 'needs_work', labelVi: 'Lệch nhịp — nhại lại' };
  });
}

export function selectShadowSentences(
  sentences: readonly N5ShadowingSentence[],
  count = 5,
  seed = 0,
): N5ShadowingSentence[] {
  if (sentences.length === 0 || count <= 0) return [];
  const total = Math.min(count, sentences.length);
  const start = Math.abs(Math.floor(seed)) % sentences.length;
  const out: N5ShadowingSentence[] = [];
  for (let i = 0; i < total; i++) {
    out.push(sentences[(start + i * 5) % sentences.length]);
  }
  return out;
}
