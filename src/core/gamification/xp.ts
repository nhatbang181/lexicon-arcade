import type { Grade } from 'ts-fsrs';
import type { LexiconV3DB } from '../storage/db';

/** Giá trị enum `Rating` của `ts-fsrs` (Again=1, Hard=2, Good=3, Easy=4). */
const FSRS_RATING_AGAIN = 1;
const FSRS_RATING_HARD = 2;
const FSRS_RATING_GOOD = 3;
const FSRS_RATING_EASY = 4;

// ---------------------------------------------------------------------------
// Legacy Turn XP API (kept for backward compatibility with Stage 4 games)
// ---------------------------------------------------------------------------

export type XpActionType =
  | 'srs_review'
  | 'exam_question'
  | 'writing_essay'
  | 'writing_sprint'
  | 'speaking_mock'
  | 'speaking_sprint'
  | 'dictation_sentence';

export interface XpAwardInput {
  action: XpActionType;
  correct?: boolean;
  rating?: Grade;
  /** Replaying an already-completed item in the same window awards 0 XP (docs/02 §2.4). */
  isRepeat?: boolean;
  /** Rare Mastered card (1/30 chance) awards 3x XP (docs/02 §2.3). */
  isRareCard?: boolean;
  /** Consecutive correct answers in current session (capped multiplier up to 1.5x). */
  comboCount?: number;
}

export interface XpLevelInfo {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
}

const BASE_XP_BY_ACTION: Record<XpActionType, number> = {
  srs_review: 10,
  exam_question: 15,
  dictation_sentence: 12,
  writing_sprint: 30,
  speaking_sprint: 25,
  writing_essay: 80,
  speaking_mock: 80,
};

/**
 * Legacy turn XP calculator (retained for backward compatibility with un-upgraded games).
 * New Level-Max mastery logic MUST use `awardMasteryXp` (D-MAX-06 / INV-PED-04).
 */
export function calculateTurnXp(input: XpAwardInput): number {
  if (input.isRepeat) return 0;

  let base = BASE_XP_BY_ACTION[input.action] ?? 10;

  if (input.action === 'srs_review' && input.rating !== undefined) {
    switch (input.rating) {
      case FSRS_RATING_AGAIN:
        base = 2;
        break;
      case FSRS_RATING_HARD:
        base = 8;
        break;
      case FSRS_RATING_GOOD:
        base = 10;
        break;
      case FSRS_RATING_EASY:
        base = 12;
        break;
    }
  } else if (input.correct === false) {
    base = Math.min(2, base);
  }

  const combo = Math.max(0, input.comboCount ?? 0);
  const comboMult =
    input.correct === false || input.rating === FSRS_RATING_AGAIN
      ? 1
      : 1 + Math.min(5, Math.floor(combo / 3)) * 0.1;

  const rareMult =
    input.isRareCard && input.correct !== false && input.rating !== FSRS_RATING_AGAIN
      ? 3
      : 1;

  return Math.round(base * comboMult * rareMult);
}

/**
 * Deterministically decide if a Mastered card spawns as a Rare Card (~1/30 chance, docs/02 §2.3).
 */
export function isRareMasteredCard(
  isMastered: boolean,
  randomValue: number = Math.random(),
): boolean {
  if (!isMastered) return false;
  return randomValue < 1 / 30;
}

/**
 * Compute XP required to advance from `level` to `level + 1`.
 */
export function xpRequiredForLevel(level: number): number {
  const lvl = Math.max(1, Math.floor(level));
  return 100 + (lvl - 1) * 50;
}

/**
 * Level-Max progression curve (20-DANH-MUC-GAME.md §4.4): `round(100 * level^1.6)`.
 */
export function masteryXpRequiredForLevel(level: number): number {
  const lvl = Math.max(1, Math.floor(level));
  return Math.round(100 * lvl ** 1.6);
}

/**
 * Map total cumulative XP to level & progress info.
 */
export function xpToLevel(totalXp: number): XpLevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = safeXp;
  let needed = xpRequiredForLevel(level);

  while (remaining >= needed) {
    remaining -= needed;
    level++;
    needed = xpRequiredForLevel(level);
  }

  return {
    level,
    totalXp: safeXp,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progress: needed > 0 ? remaining / needed : 0,
  };
}

// ---------------------------------------------------------------------------
// Mastery XP Economy (D-MAX-06 · INV-PED-04 · 20-DANH-MUC-GAME.md §4.4)
// - Daily cap = 400 XP (EXCEPT `boss_defeated = 150` and `band_gate_passed = 500`)
// - Combo NEVER multiplies Mastery XP (in-session score/pitch only)
// - Repeat / retry / safe redo / session completion / question count = 0 XP
// ---------------------------------------------------------------------------

export const DAILY_MASTERY_XP_CAP = 400;

export type MasteryXpEventType =
  | 'card_mastered_first'
  | 'card_stage4_sentence'
  | 'card_face_unlocked'
  | 'boss_defeated'
  | 'writing_rewrite_delta'
  | 'writing_error_free_record'
  | 'lr_section_tier3_budget'
  | 'lr_time_tier_unlock'
  | 'n2_overview_new_chart'
  | 's2_fluency_record'
  | 'harvested_chunk_used'
  | 'daily_paraphrase_perfect'
  | 'n4_known_words_500'
  | 'calibration_accurate'
  | 'band_gate_passed'
  // Explicitly zero-XP non-mastery events (INV-PED-04)
  | 'retry'
  | 'safe_redo'
  | 'session_complete'
  | 'regular_question'
  | 'time_spent';

export interface MasteryXpEventSpec {
  xp: number;
  bypassesDailyCap: boolean;
  labelVi: string;
}

export const MASTERY_XP_TABLE: Readonly<Record<MasteryXpEventType, MasteryXpEventSpec>> = {
  card_mastered_first: {
    xp: 10,
    bypassesDailyCap: false,
    labelVi: 'Thẻ đạt Mastered lần đầu (stability ≥ 21 ngày & 3 lần gần nhất đúng)',
  },
  card_stage4_sentence: {
    xp: 5,
    bypassesDailyCap: false,
    labelVi: 'Thẻ lên bậc 4 (dùng từ đúng trong câu tự đặt)',
  },
  card_face_unlocked: {
    xp: 5,
    bypassesDailyCap: false,
    labelVi: 'Thẻ mở khóa mặt gợi nhớ mới / tăng bậc trí nhớ',
  },
  boss_defeated: {
    xp: 150,
    bypassesDailyCap: true,
    labelVi: 'Hạ gục Boss lỗi N1 (sạch 3 bài đầu ra thật liên tiếp)',
  },
  writing_rewrite_delta: {
    xp: 60,
    bypassesDailyCap: false,
    labelVi: 'Sửa bài Draft 2 tăng ≥ +0.5 ở ít nhất 1 tiêu chí',
  },
  writing_error_free_record: {
    xp: 40,
    bypassesDailyCap: false,
    labelVi: 'Kỷ lục cá nhân mới về % câu không lỗi ở W1',
  },
  lr_section_tier3_budget: {
    xp: 50,
    bypassesDailyCap: false,
    labelVi: 'Section L/R lần đầu ở nấc giờ 3 đạt ≤ 5 lỗi',
  },
  lr_time_tier_unlock: {
    xp: 40,
    bypassesDailyCap: false,
    labelVi: 'Mở khóa nấc thời gian mới cho 1 dạng câu L/R',
  },
  n2_overview_new_chart: {
    xp: 30,
    bypassesDailyCap: false,
    labelVi: 'Overview N2 đạt 3/3 ở dạng biểu đồ mới',
  },
  s2_fluency_record: {
    xp: 30,
    bypassesDailyCap: false,
    labelVi: 'Kỷ lục nói liền mạch mới ở S2',
  },
  harvested_chunk_used: {
    xp: 10,
    bypassesDailyCap: false,
    labelVi: 'Dùng lại đúng cụm thu hoạch ở W1/S1 sau ≥ 7 ngày',
  },
  daily_paraphrase_perfect: {
    xp: 10,
    bypassesDailyCap: false,
    labelVi: 'Câu đố Paraphrase hôm nay đạt 3/3 ô',
  },
  n4_known_words_500: {
    xp: 50,
    bypassesDailyCap: false,
    labelVi: 'Vườn Input N4 đạt mốc +500 từ đã biết',
  },
  calibration_accurate: {
    xp: 20,
    bypassesDailyCap: false,
    labelVi: 'Tự dự đoán band lệch ≤ 0.5',
  },
  band_gate_passed: {
    xp: 500,
    bypassesDailyCap: true,
    labelVi: 'Vượt Cổng Band (Band Gate)',
  },
  retry: {
    xp: 0,
    bypassesDailyCap: false,
    labelVi: 'Làm lại (0 Mastery XP)',
  },
  safe_redo: {
    xp: 0,
    bypassesDailyCap: false,
    labelVi: 'Safe Redo câu sai trong 24h (0 Mastery XP)',
  },
  session_complete: {
    xp: 0,
    bypassesDailyCap: false,
    labelVi: 'Hoàn thành phiên thường (0 Mastery XP)',
  },
  regular_question: {
    xp: 0,
    bypassesDailyCap: false,
    labelVi: 'Số câu làm thường (0 Mastery XP)',
  },
  time_spent: {
    xp: 0,
    bypassesDailyCap: false,
    labelVi: 'Thời gian ngồi học (0 Mastery XP)',
  },
};

export interface MasteryXpAwardInput {
  event: MasteryXpEventType;
  /** Capped Mastery XP already earned today (excluding boss_defeated / band_gate_passed). */
  dailyXpEarnedSoFar: number;
  /** Repeat / replay within 24h always yields 0 Mastery XP. */
  isRepeat?: boolean;
  /** Retry / Safe Redo always yields 0 Mastery XP. */
  isRetry?: boolean;
  /** Pressed emergency unlock instead of Draft 2 -> 0 Rewrite XP (INV-PED-03). */
  emergencyUnlocked?: boolean;
  /** Accepted for telemetry only — NEVER multiplies Mastery XP (D-MAX-06). */
  comboCount?: number;
}

export interface MasteryXpAwardResult {
  awardedXp: number;
  rawEventXp: number;
  bypassedDailyCap: boolean;
  cappedByDailyLimit: boolean;
  remainingDailyCap: number;
  nextDailyCappedXp: number;
  reason: 'awarded' | 'bypassed_cap' | 'daily_cap_reached' | 'zero_non_mastery';
}

/**
 * Award Mastery XP strictly enforcing `D-MAX-06` & `INV-PED-04`:
 * - Daily cap = 400 XP/day (except `boss_defeated` = 150 & `band_gate_passed` = 500).
 * - Combo NEVER multiplies Mastery XP.
 * - Repeats, retries, Safe Redo, emergency unlocks, and regular question counts award 0 XP.
 */
export function awardMasteryXp(input: MasteryXpAwardInput): MasteryXpAwardResult {
  const safeEarned = Math.max(0, Math.floor(input.dailyXpEarnedSoFar));
  const remainingBefore = Math.max(0, DAILY_MASTERY_XP_CAP - safeEarned);
  const spec = MASTERY_XP_TABLE[input.event];

  if (
    !spec ||
    spec.xp <= 0 ||
    input.isRepeat === true ||
    input.isRetry === true ||
    input.emergencyUnlocked === true
  ) {
    return {
      awardedXp: 0,
      rawEventXp: spec?.xp ?? 0,
      bypassedDailyCap: false,
      cappedByDailyLimit: false,
      remainingDailyCap: remainingBefore,
      nextDailyCappedXp: safeEarned,
      reason: 'zero_non_mastery',
    };
  }

  if (spec.bypassesDailyCap) {
    return {
      awardedXp: spec.xp,
      rawEventXp: spec.xp,
      bypassedDailyCap: true,
      cappedByDailyLimit: false,
      remainingDailyCap: remainingBefore,
      nextDailyCappedXp: safeEarned,
      reason: 'bypassed_cap',
    };
  }

  if (remainingBefore <= 0) {
    return {
      awardedXp: 0,
      rawEventXp: spec.xp,
      bypassedDailyCap: false,
      cappedByDailyLimit: true,
      remainingDailyCap: 0,
      nextDailyCappedXp: safeEarned,
      reason: 'daily_cap_reached',
    };
  }

  const awardedXp = Math.min(spec.xp, remainingBefore);
  const nextDailyCappedXp = safeEarned + awardedXp;
  return {
    awardedXp,
    rawEventXp: spec.xp,
    bypassedDailyCap: false,
    cappedByDailyLimit: awardedXp < spec.xp,
    remainingDailyCap: Math.max(0, DAILY_MASTERY_XP_CAP - nextDailyCappedXp),
    nextDailyCappedXp,
    reason: 'awarded',
  };
}

/**
 * In-session combo multiplier for display score & audio pitch ladder ONLY (never XP!).
 * 0..4 -> ×1, 5..9 -> ×1.5, 10+ -> ×2 (`20-DANH-MUC-GAME.md` §4.4).
 */
export function calculateSessionComboMultiplier(comboCount: number): 1 | 1.5 | 2 {
  if (comboCount >= 10) return 2;
  if (comboCount >= 5) return 1.5;
  return 1;
}

// ---------------------------------------------------------------------------
// Shared Daily Mastery XP Ledger in Dexie (`db.kv`) — INV-PED-04 / D-MAX-06
// Synchronizes both `daily_mastery_xp_v1` ({ date, earned }) and
// `mastery_xp_daily_${dateKey}` (number) so all 18 modes share one 400 XP/day cap.
// ---------------------------------------------------------------------------

export const DAILY_MASTERY_XP_KV_KEY = 'daily_mastery_xp_v1';

export function dailyMasteryXpDateKvKey(dateKey: string): string {
  return `mastery_xp_daily_${dateKey}`;
}

export function formatLocalMasteryDateKey(input: Date | number = new Date()): string {
  const d = input instanceof Date ? input : new Date(input);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface ClaimDailyMasteryXpOptions {
  /** Only `boss_defeated` (+150 XP) and `band_gate_passed` (+500 XP) may bypass the 400 XP/day cap. */
  bypassDailyCap?: boolean;
  /** Exam mode awards 0 regular XP unless `allowExamMasteryXp` or `bypassDailyCap` is explicitly set. */
  examMode?: boolean;
  /** Retry / Safe Redo always awards 0 XP (INV-PED-04). */
  isRetry?: boolean;
  /** Allow verified Mastery XP events during an exam session (e.g. X1 calibration_accurate / band_gate_passed). */
  allowExamMasteryXp?: boolean;
}

export interface ClaimDailyMasteryXpResult {
  awardedXp: number;
  dailyEarnedBefore: number;
  nextDailyCappedXp: number;
  remainingDailyCap: number;
  bypassedDailyCap: boolean;
  cappedByDailyLimit: boolean;
  dateKey: string;
}

function extractEarnedFromKvValue(value: unknown, dateKey: string): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  if (value && typeof value === 'object') {
    const rec = value as { date?: unknown; dateKey?: unknown; earned?: unknown; cappedXp?: unknown };
    const matchesDate =
      (rec.date === undefined && rec.dateKey === undefined) ||
      rec.date === dateKey ||
      rec.dateKey === dateKey;
    if (!matchesDate) return 0;
    const rawNum = typeof rec.earned === 'number' ? rec.earned : rec.cappedXp;
    if (typeof rawNum === 'number' && Number.isFinite(rawNum)) {
      return Math.max(0, Math.floor(rawNum));
    }
  }
  return 0;
}

export async function readDailyMasteryXpEarnedInDb(
  database: LexiconV3DB,
  nowDate: Date | number = new Date(),
): Promise<{ dateKey: string; earned: number }> {
  const dateKey = formatLocalMasteryDateKey(nowDate);
  const datedKey = dailyMasteryXpDateKvKey(dateKey);
  try {
    const [v1Row, datedRow] = await Promise.all([
      database.kv.get(DAILY_MASTERY_XP_KV_KEY),
      database.kv.get(datedKey),
    ]);
    const v1Earned = extractEarnedFromKvValue(v1Row?.value, dateKey);
    const datedEarned = extractEarnedFromKvValue(datedRow?.value, dateKey);
    return { dateKey, earned: Math.max(v1Earned, datedEarned) };
  } catch {
    return { dateKey, earned: 0 };
  }
}

/**
 * Claim Mastery/session XP against the unified `400 XP/day` cap in `db.kv`.
 * Synchronizes both `daily_mastery_xp_v1` and `mastery_xp_daily_${dateKey}` atomically.
 * Safe to invoke inside an existing Dexie `rw` transaction that includes `database.kv`.
 */
export async function claimDailyMasteryXpInDb(
  database: LexiconV3DB,
  rawXp: number,
  nowDate: Date | number = new Date(),
  opts: ClaimDailyMasteryXpOptions = {},
): Promise<ClaimDailyMasteryXpResult> {
  const { dateKey, earned: dailyEarnedBefore } = await readDailyMasteryXpEarnedInDb(
    database,
    nowDate,
  );
  const remainingBefore = Math.max(0, DAILY_MASTERY_XP_CAP - dailyEarnedBefore);
  const safeRaw = Number.isFinite(rawXp) ? Math.max(0, Math.floor(rawXp)) : 0;

  if (
    safeRaw <= 0 ||
    opts.isRetry === true ||
    (opts.examMode === true && opts.allowExamMasteryXp !== true && opts.bypassDailyCap !== true)
  ) {
    return {
      awardedXp: 0,
      dailyEarnedBefore,
      nextDailyCappedXp: dailyEarnedBefore,
      remainingDailyCap: remainingBefore,
      bypassedDailyCap: false,
      cappedByDailyLimit: false,
      dateKey,
    };
  }

  if (opts.bypassDailyCap === true) {
    return {
      awardedXp: safeRaw,
      dailyEarnedBefore,
      nextDailyCappedXp: dailyEarnedBefore,
      remainingDailyCap: remainingBefore,
      bypassedDailyCap: true,
      cappedByDailyLimit: false,
      dateKey,
    };
  }

  const awardedXp = Math.min(safeRaw, remainingBefore);
  const nextDailyCappedXp = dailyEarnedBefore + awardedXp;
  if (awardedXp > 0) {
    const datedKey = dailyMasteryXpDateKvKey(dateKey);
    await Promise.all([
      database.kv.put({
        key: DAILY_MASTERY_XP_KV_KEY,
        value: { date: dateKey, earned: nextDailyCappedXp },
      }),
      database.kv.put({
        key: datedKey,
        value: nextDailyCappedXp,
      }),
    ]);
  }

  return {
    awardedXp,
    dailyEarnedBefore,
    nextDailyCappedXp,
    remainingDailyCap: Math.max(0, DAILY_MASTERY_XP_CAP - nextDailyCappedXp),
    bypassedDailyCap: false,
    cappedByDailyLimit: awardedXp < safeRaw,
    dateKey,
  };
}
