/**
 * Pure engine for S2 · 3-Second Rule (Speaking Fluency & Automaticity).
 * ZERO React, ZERO DOM, ZERO heavy ML ASR.
 *
 * Covers all 3 modes specified in `20-DANH-MUC-GAME.md` §3.12 & `D-MAX-03`:
 *  (a) Continuous Fluency (30 / 60 / 90s target bet, <= 3s start latency ⚡, > 1.0s pause break detection)
 *  (b) 4/3/2 Replay (2' -> 1'30" -> 1' shrinking rounds, comparing speech density, estimated pace & pauses)
 *  (c) Commute Monologue 60" (ungraded hands-free mode with PEEL + 4 steering axes)
 */

import { awardMasteryXp, type MasteryXpAwardResult } from '../../core/gamification/xp';
import type { VadSegment, VadSummary } from '../../core/speech/vad';
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import type { S2PromptCard } from './s2Loader';

export type S2RoundMode = 'continuous' | 'replay_432' | 'commute';
export type S2TargetBetSec = 30 | 60 | 90;

export const S2_START_RULE_SEC = 3.0;
export const S2_PAUSE_BREAK_SEC = 1.0;
export const S2_CONTINUOUS_SESSION_SIZE = 6;
export const S2_REPLAY_432_LIMITS_SEC = [120, 90, 60] as const;
export const S2_COMMUTE_DEFAULT_SEC = 60;
export const S2_WEEKLY_XP_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export const S2_KV_KEYS = {
  bestFluencySec: 's2_fluency_best_sec',
  lastFluencyXpTs: 's2_fluency_last_xp_ts',
  dailyMasteryXpDate: 's2_daily_mastery_xp_date',
  dailyMasteryXpAmount: 's2_daily_mastery_xp_amount',
  sharedDailyMasteryXpV1: 'daily_mastery_xp_v1',
} as const;

export interface S2SteeringAxis {
  id: 'money' | 'family' | 'diversity' | 'scale';
  labelVi: string;
  cueEn: string;
  hintVi: string;
}

/** 4 trục lái ý (Tiền, Gia đình, Đa dạng, Kích cỡ) cho Commute & Continuous khi cần giữ mạch nói. */
export const S2_STEERING_AXES: readonly S2SteeringAxis[] = [
  {
    id: 'money',
    labelVi: 'Tiền bạc',
    cueEn: 'cost · budget · value',
    hintVi: 'Lái sang chi phí, ngân sách hoặc giá trị kinh tế.',
  },
  {
    id: 'family',
    labelVi: 'Gia đình',
    cueEn: 'parents · generations · home',
    hintVi: 'Lái sang trải nghiệm của gia đình, thế hệ trước/sau.',
  },
  {
    id: 'diversity',
    labelVi: 'Đa dạng',
    cueEn: 'cultures · options · contrasts',
    hintVi: 'So sánh sự khác biệt giữa các nhóm người hoặc vùng miền.',
  },
  {
    id: 'scale',
    labelVi: 'Kích cỡ',
    cueEn: 'individual · city · global',
    hintVi: 'Phóng to hoặc thu nhỏ từ cá nhân sang cộng đồng, toàn cầu.',
  },
];

export interface S2PeelStep {
  code: 'P' | 'E1' | 'E2' | 'L';
  letter: string;
  labelVi: string;
  starterEn: string;
}

export const S2_PEEL_FRAMEWORK: readonly S2PeelStep[] = [
  { code: 'P', letter: 'P', labelVi: 'Point · Chốt ý chính', starterEn: 'Broadly speaking, I would say...' },
  { code: 'E1', letter: 'E', labelVi: 'Explain · Giải thích vì sao', starterEn: 'The main reason behind this is...' },
  { code: 'E2', letter: 'E', labelVi: 'Example · Ví dụ cụ thể', starterEn: 'Take, for example, the case of...' },
  { code: 'L', letter: 'L', labelVi: 'Link · Khép lại mạch ý', starterEn: 'So all things considered, that explains why...' },
];

export interface S2PauseMarker {
  atSec: number;
  durationSec: number;
  isBreak: boolean;
}

export interface ContinuousTurnInput {
  promptId: string;
  betTargetSec: S2TargetBetSec;
  elapsedSec: number;
  vadSummary?: VadSummary | null;
  rmsTrace?: readonly number[];
  frameIntervalMs?: number;
  /** Optional manual override when user runs timer-only fallback without mic. */
  manualStartLatencySec?: number | null;
}

export interface ContinuousTurnResult {
  promptId: string;
  betTargetSec: S2TargetBetSec;
  elapsedSec: number;
  startLatencySec: number | null;
  fastStart: boolean;
  speechDurationSec: number;
  longestContinuousRunSec: number;
  pausesOver1s: number;
  pauseMarkers: S2PauseMarker[];
  estimatedRateSpm: number;
  achievedTier: 0 | 30 | 60 | 90;
  betWon: boolean;
  masteryFluency: boolean;
  feedbackVi: string;
}

export interface Replay432RoundMetric {
  roundIndex: 0 | 1 | 2;
  labelVi: string;
  limitSec: number;
  elapsedSec: number;
  speechDurationSec: number;
  speechDensityPct: number;
  estimatedRateSpm: number;
  pausesOver1s: number;
  longestPauseSec: number;
  startLatencySec: number | null;
  fastStart: boolean;
}

export interface Replay432Comparison {
  rounds: Replay432RoundMetric[];
  densityDeltaPct: number;
  rateDeltaSpm: number;
  pauseReduction: number;
  improved: boolean;
  summaryVi: string;
}

export interface S2FluencyRecordXpOutcome {
  xpResult: MasteryXpAwardResult;
  isNewRecord: boolean;
  previousBestSec: number;
  newBestSec: number;
  blockedByWeeklyCap: boolean;
  noteVi: string;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Deterministic selection of cards from a pool using a seed so tests and sessions stay reproducible.
 */
export function selectPromptCards(
  pool: readonly S2PromptCard[],
  count: number,
  seed = 0,
): S2PromptCard[] {
  if (pool.length === 0 || count <= 0) return [];
  const result: S2PromptCard[] = [];
  const start = Math.abs(Math.floor(seed)) % pool.length;
  const target = Math.min(count, pool.length);
  for (let i = 0; i < target; i++) {
    result.push(pool[(start + i) % pool.length]);
  }
  return result;
}

/**
 * Estimate syllable-burst rate (syllables per minute) purely from local RMS energy frames.
 * Counts voiced local peaks spaced at least 160ms apart — 0 ML models, 0 ASR required.
 */
export function estimateSyllableRateFromRms(
  rmsTrace: readonly number[],
  frameIntervalMs = 40,
  thresholdRms = 0.018,
): number {
  if (rmsTrace.length < 3 || frameIntervalMs <= 0) return 0;
  const minPeakGapFrames = Math.max(1, Math.round(160 / frameIntervalMs));
  let peaks = 0;
  let lastPeakIdx = -minPeakGapFrames;
  let voicedFrames = 0;

  for (let i = 0; i < rmsTrace.length; i++) {
    const val = rmsTrace[i];
    if (val >= thresholdRms) voicedFrames += 1;
    if (i > 0 && i < rmsTrace.length - 1) {
      if (
        val >= thresholdRms &&
        val >= rmsTrace[i - 1] &&
        val > rmsTrace[i + 1] &&
        i - lastPeakIdx >= minPeakGapFrames
      ) {
        peaks += 1;
        lastPeakIdx = i;
      }
    }
  }

  const voicedSec = (voicedFrames * frameIntervalMs) / 1000;
  if (voicedSec < 0.8) return 0;
  return Math.round((peaks / voicedSec) * 60);
}

/**
 * Compute longest continuous fluent run (seconds) from VAD segments where any internal pause > 1.0s
 * breaks continuity (`20-DANH-MUC-GAME.md` §3.12).
 */
export function computeLongestFluentRunSec(
  segments: readonly VadSegment[],
  breakThresholdMs = S2_PAUSE_BREAK_SEC * 1000,
): { longestRunSec: number; pauseMarkers: S2PauseMarker[] } {
  if (segments.length === 0) {
    return { longestRunSec: 0, pauseMarkers: [] };
  }

  const baseStartMs = segments[0].startMs;
  const pauseMarkers: S2PauseMarker[] = [];
  let longestMs = 0;
  let currentRunMs = 0;

  for (const seg of segments) {
    if (seg.type === 'speech') {
      currentRunMs += seg.durationMs;
      if (currentRunMs > longestMs) {
        longestMs = currentRunMs;
      }
    } else if (seg.position === 'internal') {
      const isBreak = seg.durationMs > breakThresholdMs;
      if (seg.durationMs >= 500) {
        pauseMarkers.push({
          atSec: round1(Math.max(0, (seg.startMs - baseStartMs) / 1000)),
          durationSec: round1(seg.durationMs / 1000),
          isBreak,
        });
      }
      if (isBreak) {
        currentRunMs = 0;
      } else {
        // Brief natural breath pause (<= 1.0s) keeps the continuous run flowing
        currentRunMs += seg.durationMs;
        if (currentRunMs > longestMs) {
          longestMs = currentRunMs;
        }
      }
    }
  }

  return {
    longestRunSec: round1(longestMs / 1000),
    pauseMarkers,
  };
}

/**
 * Determine achieved tier (0 | 30 | 60 | 90) with partial-credit rule:
 * Betting 90s and missing 90s still credits 60s or 30s (`20-DANH-MUC-GAME.md` §3.12).
 */
export function resolveAchievedFluencyTier(longestRunSec: number): 0 | 30 | 60 | 90 {
  if (longestRunSec >= 90) return 90;
  if (longestRunSec >= 60) return 60;
  if (longestRunSec >= 30) return 30;
  return 0;
}

export function evaluateContinuousTurn(input: ContinuousTurnInput): ContinuousTurnResult {
  const safeElapsed = Math.max(0, round1(input.elapsedSec));
  const vad = input.vadSummary ?? null;

  let startLatencySec: number | null = input.manualStartLatencySec ?? null;
  let speechDurationSec = safeElapsed;
  let longestContinuousRunSec = safeElapsed;
  let pausesOver1s = 0;
  let pauseMarkers: S2PauseMarker[] = [];

  if (vad) {
    startLatencySec = vad.startLatencySec;
    speechDurationSec = round1(vad.speechDurationSec);
    pausesOver1s = vad.pausesOver1s;
    const computed = computeLongestFluentRunSec(vad.segments);
    longestContinuousRunSec =
      computed.longestRunSec > 0 ? computed.longestRunSec : round1(vad.speechDurationSec);
    pauseMarkers = computed.pauseMarkers;
  }

  const fastStart =
    startLatencySec !== null && startLatencySec <= S2_START_RULE_SEC;

  const estimatedRateSpm =
    input.rmsTrace && input.rmsTrace.length > 0
      ? estimateSyllableRateFromRms(input.rmsTrace, input.frameIntervalMs ?? 40)
      : speechDurationSec >= 3
        ? 165
        : 0;

  const achievedTier = resolveAchievedFluencyTier(longestContinuousRunSec);
  const betWon = achievedTier >= input.betTargetSec;
  const masteryFluency = input.betTargetSec === 90 && achievedTier === 90;

  let feedbackVi: string;
  if (masteryFluency) {
    feedbackVi = `Xuất sắc! Bạn chinh phục mốc cược 90 giây liền mạch (${longestContinuousRunSec}s) — đạt chuẩn Mastery Fluency.`;
  } else if (betWon) {
    feedbackVi = `Đạt cược ${input.betTargetSec}s với chuỗi liền mạch ${longestContinuousRunSec}s${fastStart ? ' và vào bài cực nhanh ≤ 3s ⚡' : ''}.`;
  } else if (input.betTargetSec === 90 && achievedTier >= 30) {
    feedbackVi = `Chưa tới mốc cược 90s (đạt ${longestContinuousRunSec}s), nhưng vẫn được ghi nhận mốc liền mạch ${achievedTier}s!`;
  } else if (achievedTier >= 30) {
    feedbackVi = `Giữ được chuỗi ${longestContinuousRunSec}s (ghi nhận mốc ${achievedTier}s). Thử giảm các khoảng dừng > 1s để đạt cược ${input.betTargetSec}s.`;
  } else {
    feedbackVi = `Chuỗi liền mạch đạt ${longestContinuousRunSec}s — hãy bám khung mẫu mở đầu và dùng 4 trục lái khi bí ý để chạm mốc 30s.`;
  }

  return {
    promptId: input.promptId,
    betTargetSec: input.betTargetSec,
    elapsedSec: safeElapsed,
    startLatencySec,
    fastStart,
    speechDurationSec,
    longestContinuousRunSec,
    pausesOver1s,
    pauseMarkers,
    estimatedRateSpm,
    achievedTier,
    betWon,
    masteryFluency,
    feedbackVi,
  };
}

export function buildReplay432RoundMetric(input: {
  roundIndex: 0 | 1 | 2;
  elapsedSec: number;
  vadSummary?: VadSummary | null;
  rmsTrace?: readonly number[];
  frameIntervalMs?: number;
  manualStartLatencySec?: number | null;
}): Replay432RoundMetric {
  const limitSec = S2_REPLAY_432_LIMITS_SEC[input.roundIndex];
  const labels = ['Lần 1 (2 phút)', 'Lần 2 (1 phút 30)', 'Lần 3 (1 phút)'] as const;
  const safeElapsed = Math.max(0.1, round1(input.elapsedSec));
  const vad = input.vadSummary ?? null;

  const speechDurationSec = vad ? round1(vad.speechDurationSec) : safeElapsed;
  const speechDensityPct = Math.min(
    100,
    Math.max(0, Math.round((speechDurationSec / safeElapsed) * 100)),
  );
  const pausesOver1s = vad ? vad.pausesOver1s : 0;
  const longestPauseSec = vad ? round1(vad.longestPauseSec) : 0;
  const startLatencySec = vad ? vad.startLatencySec : (input.manualStartLatencySec ?? 1.2);
  const fastStart = startLatencySec !== null && startLatencySec <= S2_START_RULE_SEC;
  const estimatedRateSpm =
    input.rmsTrace && input.rmsTrace.length > 0
      ? estimateSyllableRateFromRms(input.rmsTrace, input.frameIntervalMs ?? 40)
      : Math.round(145 + input.roundIndex * 18);

  return {
    roundIndex: input.roundIndex,
    labelVi: labels[input.roundIndex],
    limitSec,
    elapsedSec: safeElapsed,
    speechDurationSec,
    speechDensityPct,
    estimatedRateSpm,
    pausesOver1s,
    longestPauseSec,
    startLatencySec,
    fastStart,
  };
}

export function compareReplay432Rounds(
  rounds: readonly Replay432RoundMetric[],
): Replay432Comparison {
  const sorted = [...rounds].sort((a, b) => a.roundIndex - b.roundIndex);
  if (sorted.length < 2) {
    return {
      rounds: sorted,
      densityDeltaPct: 0,
      rateDeltaSpm: 0,
      pauseReduction: 0,
      improved: false,
      summaryVi: 'Hoàn thành đủ 3 vòng (2 phút → 1 phút 30 → 1 phút) để so sánh độ trôi chảy.',
    };
  }

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const densityDeltaPct = last.speechDensityPct - first.speechDensityPct;
  const rateDeltaSpm = last.estimatedRateSpm - first.estimatedRateSpm;
  const pauseReduction = first.pausesOver1s - last.pausesOver1s;
  const improved = densityDeltaPct > 0 || pauseReduction > 0 || rateDeltaSpm > 0;

  let summaryVi: string;
  if (improved) {
    summaryVi = `Tiến bộ rõ rệt từ Lần 1 sang Lần ${sorted.length}: mật độ nói ${densityDeltaPct >= 0 ? '+' : ''}${densityDeltaPct}%, số lần ngập ngừng > 1s giảm ${Math.max(0, pauseReduction)} lần.`;
  } else {
    summaryVi = `Bạn đã hoàn thành chu kỳ 4/3/2 nén thời gian từ ${first.limitSec}s xuống ${last.limitSec}s — lặp lại thêm lần nữa sẽ giúp phản xạ mượt hơn.`;
  }

  return {
    rounds: sorted,
    densityDeltaPct,
    rateDeltaSpm,
    pauseReduction,
    improved,
    summaryVi,
  };
}

function getLocalDateKey(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Award S2 Mastery XP (`s2_fluency_record` = 30 XP) max 1x/week when learner sets a new personal record (>= 30s).
 * Respects `INV-PED-04` (uses `awardMasteryXp`) and `INV-PED-01` (never writes Band).
 */
export async function recordS2FluencyAndAwardXp(
  longestRunSec: number,
  nowMs = Date.now(),
  database: LexiconV3DB = defaultDb,
): Promise<S2FluencyRecordXpOutcome> {
  const safeRun = round1(Math.max(0, longestRunSec));
  const todayKey = getLocalDateKey(nowMs);
  const sharedDatedKey = `mastery_xp_daily_${todayKey}`;
  const [bestRow, lastXpRow, dailyDateRow, dailyAmtRow, sharedV1Row, sharedDatedRow] =
    await Promise.all([
      database.kv.get(S2_KV_KEYS.bestFluencySec),
      database.kv.get(S2_KV_KEYS.lastFluencyXpTs),
      database.kv.get(S2_KV_KEYS.dailyMasteryXpDate),
      database.kv.get(S2_KV_KEYS.dailyMasteryXpAmount),
      database.kv.get(S2_KV_KEYS.sharedDailyMasteryXpV1),
      database.kv.get(sharedDatedKey),
    ]);

  const previousBestSec = typeof bestRow?.value === 'number' ? bestRow.value : 0;
  const lastXpTs = typeof lastXpRow?.value === 'number' ? lastXpRow.value : 0;
  const s2DailyXpSoFar =
    dailyDateRow?.value === todayKey && typeof dailyAmtRow?.value === 'number'
      ? Math.max(0, dailyAmtRow.value)
      : 0;
  const sharedV1Val = sharedV1Row?.value as { date?: unknown; earned?: unknown } | undefined;
  const sharedV1XpSoFar =
    sharedV1Val && sharedV1Val.date === todayKey && typeof sharedV1Val.earned === 'number'
      ? Math.max(0, sharedV1Val.earned)
      : 0;
  const sharedDatedRaw = sharedDatedRow?.value;
  const sharedDatedXpSoFar =
    typeof sharedDatedRaw === 'number'
      ? Math.max(0, sharedDatedRaw)
      : sharedDatedRaw &&
          typeof sharedDatedRaw === 'object' &&
          typeof (sharedDatedRaw as { earned?: unknown }).earned === 'number'
        ? Math.max(0, (sharedDatedRaw as { earned: number }).earned)
        : 0;
  const dailyXpSoFar = Math.max(s2DailyXpSoFar, sharedV1XpSoFar, sharedDatedXpSoFar);

  const isNewRecord = safeRun >= 30 && safeRun > previousBestSec;
  const newBestSec = isNewRecord ? safeRun : previousBestSec;
  const withinWeeklyCap = lastXpTs > 0 && nowMs - lastXpTs < S2_WEEKLY_XP_COOLDOWN_MS;

  if (isNewRecord) {
    await database.kv.put({ key: S2_KV_KEYS.bestFluencySec, value: newBestSec });
  }

  if (!isNewRecord) {
    const xpResult = awardMasteryXp({
      event: 'session_complete',
      dailyXpEarnedSoFar: dailyXpSoFar,
    });
    return {
      xpResult,
      isNewRecord: false,
      previousBestSec,
      newBestSec,
      blockedByWeeklyCap: false,
      noteVi:
        previousBestSec > 0
          ? `Kỷ lục liền mạch hiện tại của bạn là ${previousBestSec}s. Vượt mốc này để nhận +30 Mastery XP.`
          : 'Chạm mốc tối thiểu 30s liền mạch để lập kỷ lục đầu tiên (+30 Mastery XP).',
    };
  }

  if (withinWeeklyCap) {
    const xpResult = awardMasteryXp({
      event: 's2_fluency_record',
      dailyXpEarnedSoFar: dailyXpSoFar,
      isRepeat: true,
    });
    return {
      xpResult,
      isNewRecord: true,
      previousBestSec,
      newBestSec,
      blockedByWeeklyCap: true,
      noteVi: `Đã phá kỷ lục mới (${newBestSec}s)! Thưởng +30 Mastery XP của S2 tối đa 1 lần/tuần nên tuần này không cộng trùng.`,
    };
  }

  const xpResult = awardMasteryXp({
    event: 's2_fluency_record',
    dailyXpEarnedSoFar: dailyXpSoFar,
  });

  if (xpResult.awardedXp > 0) {
    await Promise.all([
      database.kv.put({ key: S2_KV_KEYS.lastFluencyXpTs, value: nowMs }),
      database.kv.put({ key: S2_KV_KEYS.dailyMasteryXpDate, value: todayKey }),
      database.kv.put({ key: S2_KV_KEYS.dailyMasteryXpAmount, value: xpResult.nextDailyCappedXp }),
      database.kv.put({
        key: S2_KV_KEYS.sharedDailyMasteryXpV1,
        value: { date: todayKey, earned: xpResult.nextDailyCappedXp },
      }),
      database.kv.put({ key: sharedDatedKey, value: xpResult.nextDailyCappedXp }),
    ]);
  }

  return {
    xpResult,
    isNewRecord: true,
    previousBestSec,
    newBestSec,
    blockedByWeeklyCap: false,
    noteVi: `Kỷ lục mới ${newBestSec}s liền mạch! Cộng +${xpResult.awardedXp} Mastery XP (tối đa 1 lần/tuần).`,
  };
}

export function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
