export interface StreakState {
  count: number;
  longest: number;
  /** YYYY-MM-DD theo giờ địa phương, chuyển ngày 04:00 (xem formatDateKey) */
  lastActiveDay: string | null;
  /** Available streak freezes (0..2, earned 1 per 7 consecutive days) */
  freezes: number;
  /** Dates automatically protected by a streak freeze */
  freezeUsedDates: string[];
  /**
   * Up to 2 planned rest weekdays per week (0 = Sunday .. 6 = Saturday, 20-DANH-MUC-GAME.md §4.5).
   * Planned rest days automatically protect the streak WITHOUT consuming an emergency freeze!
   */
  plannedRestDays?: number[];
  /** Dates protected by planned rest days (for telemetry / calendar display). */
  restUsedDates?: string[];
}

export interface StreakUpdateResult {
  state: StreakState;
  changed: boolean;
  freezeUsed: boolean;
  freezeEarned: boolean;
  broken: boolean;
  /** Planned rest days that protected the gap without spending a freeze. */
  plannedRestUsedDates?: string[];
}

export type StreakEventKind =
  | 'started'
  | 'extended'
  | 'freeze_used'
  | 'freeze_earned'
  | 'broken'
  | 'unchanged';

export interface StreakEvent {
  kind: StreakEventKind;
  count: number;
  freezes: number;
  freezeUsed: boolean;
  freezeEarned: boolean;
  broken: boolean;
  protectedDate?: string;
}

export function toStreakEvent(result: StreakUpdateResult): StreakEvent {
  let kind: StreakEventKind = 'unchanged';
  if (result.freezeUsed) {
    kind = 'freeze_used';
  } else if (result.freezeEarned) {
    kind = 'freeze_earned';
  } else if (result.broken) {
    kind = 'broken';
  } else if (result.changed) {
    kind = result.state.count === 1 ? 'started' : 'extended';
  }
  const protectedDate = result.freezeUsed
    ? result.state.freezeUsedDates[result.state.freezeUsedDates.length - 1]
    : undefined;
  return {
    kind,
    count: result.state.count,
    freezes: result.state.freezes,
    freezeUsed: result.freezeUsed,
    freezeEarned: result.freezeEarned,
    broken: result.broken,
    protectedDate,
  };
}

export interface DailyActivityQualification {
  cardsReviewed?: number;
  sessionsCompleted?: number;
}

export const MAX_STREAK_FREEZES = 2;
export const FREEZE_EARN_INTERVAL = 7;
export const MAX_PLANNED_REST_DAYS_PER_WEEK = 2;

/**
 * Normalize & validate planned rest weekdays (`0..6`, Sunday=0..Saturday=6),
 * deduplicated and capped at 2 days per week (`20-DANH-MUC-GAME.md` §4.5).
 */
export function normalizePlannedRestDays(days?: readonly number[]): number[] {
  if (!days || days.length === 0) return [];
  const valid = new Set<number>();
  for (const d of days) {
    if (Number.isInteger(d) && d >= 0 && d <= 6) {
      valid.add(d);
    }
    if (valid.size >= MAX_PLANNED_REST_DAYS_PER_WEEK) break;
  }
  return [...valid].sort((a, b) => a - b);
}

/**
 * Return the weekday (`0..6`, Sunday=0 .. Saturday=6) for a `YYYY-MM-DD` date key.
 */
export function getWeekdayFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function createInitialStreak(plannedRestDays?: readonly number[]): StreakState {
  const normalizedRest = normalizePlannedRestDays(plannedRestDays);
  return {
    count: 0,
    longest: 0,
    lastActiveDay: null,
    freezes: 1, // Start with 1 freeze so early busy day doesn't punish learner
    freezeUsedDates: [],
    ...(normalizedRest.length > 0 ? { plannedRestDays: normalizedRest, restUsedDates: [] } : {}),
  };
}

/** Giờ chuyển ngày theo giờ địa phương: 00:00-03:59 vẫn tính là ngày hôm trước (F3). */
export const DAY_ROLLOVER_HOUR = 4;

/** Khoá ngày lịch thuần (YYYY-MM-DD) từ một mốc UTC; chỉ dùng cho phép cộng/trừ ngày. */
function formatCalendarKey(utcDate: Date): string {
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Khoá ngày học (YYYY-MM-DD) theo **giờ địa phương** của máy, ngày mới bắt đầu lúc 04:00.
 * Ví dụ ở UTC+7: 06:30 sáng thứ Ba vẫn là thứ Ba, 02:00 sáng thứ Ba còn tính thứ Hai.
 */
export function formatDateKey(date: Date): string {
  const shifted = new Date(date.getTime() - DAY_ROLLOVER_HOUR * 3_600_000);
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, '0');
  const d = String(shifted.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Số ms từ `now` đến mốc chuyển ngày kế tiếp (04:00 giờ địa phương), luôn > 0. */
export function msUntilNextDay(now: Date = new Date()): number {
  const next = new Date(now);
  next.setHours(DAY_ROLLOVER_HOUR, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return Math.max(1, next.getTime() - now.getTime());
}

export function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const [fy, fm, fd] = fromDateKey.split('-').map(Number);
  const [ty, tm, td] = toDateKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return formatCalendarKey(dt);
}

/**
 * Partition all strictly intermediate missed days (`fromDateKey + 1 .. toDateKey - 1`)
 * into planned rest days (up to 2/week, cost 0 freezes) vs unplanned missed days.
 */
function classifyMissedGap(
  fromDateKey: string,
  toDateKey: string,
  plannedRestDays?: readonly number[],
): { plannedRestMissed: string[]; unplannedMissed: string[] } {
  const diff = diffCalendarDays(fromDateKey, toDateKey);
  if (diff <= 1) {
    return { plannedRestMissed: [], unplannedMissed: [] };
  }
  const restSet = new Set(normalizePlannedRestDays(plannedRestDays));
  const plannedRestMissed: string[] = [];
  const unplannedMissed: string[] = [];

  // Cap loop to prevent runaway iteration on huge gaps (> 30 days is definitely broken)
  const steps = Math.min(diff - 1, 30);
  for (let i = 1; i <= steps; i++) {
    const dayKey = addDays(fromDateKey, i);
    const weekday = getWeekdayFromDateKey(dayKey);
    if (restSet.has(weekday)) {
      plannedRestMissed.push(dayKey);
    } else {
      unplannedMissed.push(dayKey);
    }
  }
  if (diff - 1 > steps) {
    unplannedMissed.push(addDays(fromDateKey, diff - 1));
  }

  return { plannedRestMissed, unplannedMissed };
}

/**
 * Busy-day qualification rule (docs/02 §2.3):
 * >= 5 reviewed cards in a short Daily Run OR >= 1 completed session keeps the streak alive.
 */
export function qualifiesForStreak(activity: DailyActivityQualification): boolean {
  return (activity.cardsReviewed ?? 0) >= 5 || (activity.sessionsCompleted ?? 0) >= 1;
}

/**
 * Update streak when the learner completes a qualifying study activity on `activeDateKey`.
 * - Same day: no change.
 * - Next day (or separated ONLY by planned rest days in `plannedRestDays`): increment streak
 *   with ZERO freeze spent; every 7 days earn +1 freeze (max 2).
 * - Exactly 1 unplanned missed day (+ any planned rest days) with `freezes > 0`:
 *   auto-consume 1 freeze for the 1 unplanned missed day to protect streak!
 * - >= 2 unplanned missed days (or 1 unplanned missed day with 0 freezes):
 *   reset count to 1 (never deletes longest/XP).
 */
export function updateStreak(
  current: StreakState,
  activeDateKey: string,
): StreakUpdateResult {
  if (!current.lastActiveDay) {
    const next: StreakState = {
      ...current,
      count: 1,
      longest: Math.max(current.longest, 1),
      lastActiveDay: activeDateKey,
    };
    return {
      state: next,
      changed: true,
      freezeUsed: false,
      freezeEarned: false,
      broken: false,
    };
  }

  const diff = diffCalendarDays(current.lastActiveDay, activeDateKey);

  // Same day or clock went backwards -> no change
  if (diff <= 0) {
    return {
      state: { ...current },
      changed: false,
      freezeUsed: false,
      freezeEarned: false,
      broken: false,
    };
  }

  const { plannedRestMissed, unplannedMissed } = classifyMissedGap(
    current.lastActiveDay,
    activeDateKey,
    current.plannedRestDays,
  );

  // Consecutive day OR gap consisted purely of planned rest days (0 freezes spent!)
  if (unplannedMissed.length === 0) {
    const nextCount = current.count + 1;
    const canEarnFreeze =
      nextCount % FREEZE_EARN_INTERVAL === 0 && current.freezes < MAX_STREAK_FREEZES;
    const nextRestUsed =
      plannedRestMissed.length > 0
        ? [...(current.restUsedDates ?? []), ...plannedRestMissed]
        : current.restUsedDates;
    const next: StreakState = {
      ...current,
      count: nextCount,
      longest: Math.max(current.longest, nextCount),
      lastActiveDay: activeDateKey,
      freezes: canEarnFreeze ? current.freezes + 1 : current.freezes,
      ...(nextRestUsed !== undefined ? { restUsedDates: nextRestUsed } : {}),
    };
    return {
      state: next,
      changed: true,
      freezeUsed: false,
      freezeEarned: canEarnFreeze,
      broken: false,
      ...(plannedRestMissed.length > 0 ? { plannedRestUsedDates: plannedRestMissed } : {}),
    };
  }

  // Exactly 1 unplanned missed day -> auto-apply Streak Freeze if available
  if (unplannedMissed.length === 1 && current.freezes > 0) {
    const missedDate = unplannedMissed[0];
    const nextCount = current.count + 1;
    const freezesAfterUse = current.freezes - 1;
    const canEarnFreeze =
      nextCount % FREEZE_EARN_INTERVAL === 0 && freezesAfterUse < MAX_STREAK_FREEZES;
    const nextRestUsed =
      plannedRestMissed.length > 0
        ? [...(current.restUsedDates ?? []), ...plannedRestMissed]
        : current.restUsedDates;
    const next: StreakState = {
      ...current,
      count: nextCount,
      longest: Math.max(current.longest, nextCount),
      lastActiveDay: activeDateKey,
      freezes: canEarnFreeze ? freezesAfterUse + 1 : freezesAfterUse,
      freezeUsedDates: [...current.freezeUsedDates, missedDate],
      ...(nextRestUsed !== undefined ? { restUsedDates: nextRestUsed } : {}),
    };
    return {
      state: next,
      changed: true,
      freezeUsed: true,
      freezeEarned: canEarnFreeze,
      broken: false,
      ...(plannedRestMissed.length > 0 ? { plannedRestUsedDates: plannedRestMissed } : {}),
    };
  }

  // Streak broken -> restart at 1 without touching longest/XP
  const next: StreakState = {
    ...current,
    count: 1,
    longest: Math.max(current.longest, 1),
    lastActiveDay: activeDateKey,
  };
  return {
    state: next,
    changed: true,
    freezeUsed: false,
    freezeEarned: false,
    broken: true,
  };
}

export type StreakHealth =
  | 'completed_today'
  | 'active_at_risk'
  | 'protected_by_rest'
  | 'protected_by_freeze'
  | 'broken'
  | 'not_started';

export function checkStreakStatus(
  state: StreakState,
  todayKey: string,
): { health: StreakHealth; daysSinceActive: number | null } {
  if (!state.lastActiveDay) {
    return { health: 'not_started', daysSinceActive: null };
  }
  const diff = diffCalendarDays(state.lastActiveDay, todayKey);
  if (diff <= 0) return { health: 'completed_today', daysSinceActive: 0 };

  const restSet = new Set(normalizePlannedRestDays(state.plannedRestDays));
  const { unplannedMissed } = classifyMissedGap(
    state.lastActiveDay,
    todayKey,
    state.plannedRestDays,
  );

  if (unplannedMissed.length === 0) {
    if (restSet.has(getWeekdayFromDateKey(todayKey))) {
      return { health: 'protected_by_rest', daysSinceActive: diff };
    }
    return { health: 'active_at_risk', daysSinceActive: diff };
  }

  if (unplannedMissed.length === 1 && state.freezes > 0) {
    return { health: 'protected_by_freeze', daysSinceActive: diff };
  }

  return { health: 'broken', daysSinceActive: diff };
}

/**
 * Số ngày chuỗi để HIỂN THỊ (shell và Hôm nay dùng chung, F2/F8):
 * chuỗi đã gãy (bỏ quá 1 ngày không kế hoạch mà không còn freeze) hiện 0 thay vì số cũ.
 */
export function displayStreakCount(state: StreakState, now: Date = new Date()): number {
  const { health } = checkStreakStatus(state, formatDateKey(now));
  return health === 'broken' || health === 'not_started' ? 0 : state.count;
}
