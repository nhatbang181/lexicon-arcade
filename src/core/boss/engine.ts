import { z } from 'zod';
import {
  BOSS_FAMILIES,
  getTaxonomyItem,
  isValidErrorBossCode,
  type BossFamilyId,
} from './taxonomy';

// ---------------------------------------------------------------------------
// N1 Error Boss Lifecycle Engine (INV-PED-05 · 20-DANH-MUC-GAME.md §3.14 & §4.4)
// ---------------------------------------------------------------------------

export const ERROR_BOSSES_KV_KEY = 'error_bosses';
export const MAX_LIVE_BOSSES = 5;
export const BOSS_MAX_HP = 100;
export const BOSS_ARENA_ROUND_DAMAGE = 34; // 3 rounds -> >= 100 damage -> hp = 0 -> 'stunned'
export const BOSS_RECURRENCE_HEAL_RATIO = 0.5;
export const BOSS_DEFEAT_CLEAN_STREAK = 3;
export const BOSS_DEFEAT_MASTERY_XP = 150;
export const MAX_BOSS_QUOTES = 6;

export const BossStatusSchema = z.enum(['active', 'stunned', 'defeated']);
export type BossStatus = z.infer<typeof BossStatusSchema>;

export const BossFamilyIdSchema = z.enum(['ART', 'TENSE_SVA', 'PREP_COL', 'MORPH', 'SYN_AWK']);

export const ErrorBossSchema = z.object({
  code: z.string().min(1),
  family: BossFamilyIdSchema,
  status: BossStatusSchema,
  hp: z.number().int().min(0).max(BOSS_MAX_HP),
  maxHp: z.number().int().positive().default(BOSS_MAX_HP),
  cleanOutputStreak: z.number().int().min(0),
  occurrenceCount: z.number().int().min(1),
  recentQuotes: z.array(z.string()).max(MAX_BOSS_QUOTES).default([]),
  source: z.enum(['output', 'diagnostic_seed']).default('output'),
  createdAt: z.number(),
  updatedAt: z.number(),
  stunnedAt: z.number().optional(),
  defeatedAt: z.number().optional(),
});
export type ErrorBoss = z.infer<typeof ErrorBossSchema>;

const SingleHitRecordSchema = z.object({
  lastAttemptId: z.string().min(1),
  lastTs: z.number(),
  quote: z.string().optional(),
});

export const ErrorBossStoreSchema = z.object({
  version: z.literal(1).default(1),
  liveBosses: z.array(ErrorBossSchema).max(MAX_LIVE_BOSSES).default([]),
  waitQueue: z.array(z.string().min(1)).default([]),
  defeatedBosses: z.array(ErrorBossSchema).default([]),
  singleHitHistory: z.record(z.string(), SingleHitRecordSchema).default({}),
  lastProcessedAttemptIds: z.array(z.string()).max(50).default([]),
});
export type ErrorBossStore = z.infer<typeof ErrorBossStoreSchema>;

export function createInitialBossStore(): ErrorBossStore {
  return {
    version: 1,
    liveBosses: [],
    waitQueue: [],
    defeatedBosses: [],
    singleHitHistory: {},
    lastProcessedAttemptIds: [],
  };
}

/**
 * Parse arbitrary KV value safely using Zod `safeParse` (same defensive contract as `charms`).
 */
export function parseBossStore(raw: unknown): ErrorBossStore {
  const parsed = ErrorBossStoreSchema.safeParse(raw);
  if (!parsed.success) {
    return createInitialBossStore();
  }
  const cleanLive = parsed.data.liveBosses
    .filter((b) => isValidErrorBossCode(b.code) && b.status !== 'defeated')
    .slice(0, MAX_LIVE_BOSSES);
  const liveCodes = new Set(cleanLive.map((b) => b.code));
  const cleanQueue = Array.from(
    new Set(parsed.data.waitQueue.filter((c) => isValidErrorBossCode(c) && !liveCodes.has(c))),
  );
  return {
    ...parsed.data,
    liveBosses: cleanLive,
    waitQueue: cleanQueue,
  };
}

function makeFreshBoss(
  code: string,
  source: 'output' | 'diagnostic_seed',
  now: number,
  initialCount: number,
  quotes: string[],
): ErrorBoss {
  const item = getTaxonomyItem(code);
  const family: BossFamilyId = item?.bossFamily ?? 'SYN_AWK';
  return {
    code,
    family,
    status: 'active',
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    cleanOutputStreak: 0,
    occurrenceCount: Math.max(1, initialCount),
    recentQuotes: dedupeQuotes(quotes),
    source,
    createdAt: now,
    updatedAt: now,
  };
}

function dedupeQuotes(quotes: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of quotes) {
    const trimmed = q.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out.slice(-MAX_BOSS_QUOTES);
}

// ---------------------------------------------------------------------------
// 1. Seed Diagnostic Bosses (Day 0 · 15-question diagnostic quiz)
// ---------------------------------------------------------------------------

export interface DiagnosticAnswerInput {
  errorCode: string;
  correct: boolean;
  quote?: string;
}

export interface DiagnosticSeedResult {
  store: ErrorBossStore;
  spawnedCodes: string[];
  queuedCodes: string[];
}

const SEVERITY_WEIGHT = { high: 3, medium: 2, low: 1 } as const;

/**
 * Spawn Day-0 seed Bosses ("Boss mồi") from the 15-question diagnostic quiz.
 * Prioritizes codes missed most frequently (and higher severity on ties),
 * filling up to 5 live Boss slots and queueing any overflow in `waitQueue`.
 */
export function seedDiagnosticBosses(
  current: ErrorBossStore,
  answers: readonly DiagnosticAnswerInput[],
  now: number = Date.now(),
): DiagnosticSeedResult {
  const missed = new Map<string, { count: number; quotes: string[] }>();
  for (const ans of answers) {
    if (ans.correct) continue;
    if (!isValidErrorBossCode(ans.errorCode)) continue;
    const entry = missed.get(ans.errorCode) ?? { count: 0, quotes: [] };
    entry.count++;
    if (ans.quote) entry.quotes.push(ans.quote);
    missed.set(ans.errorCode, entry);
  }

  const ranked = [...missed.entries()].sort((a, b) => {
    if (b[1].count !== a[1].count) return b[1].count - a[1].count;
    const sevA = SEVERITY_WEIGHT[getTaxonomyItem(a[0])?.severity ?? 'low'];
    const sevB = SEVERITY_WEIGHT[getTaxonomyItem(b[0])?.severity ?? 'low'];
    return sevB - sevA;
  });

  const liveBosses = [...current.liveBosses];
  const waitQueue = [...current.waitQueue];
  const liveSet = new Set(liveBosses.map((b) => b.code));
  const queueSet = new Set(waitQueue);
  const spawnedCodes: string[] = [];
  const queuedCodes: string[] = [];

  for (const [code, info] of ranked) {
    if (liveSet.has(code) || queueSet.has(code)) continue;
    if (liveBosses.length < MAX_LIVE_BOSSES) {
      liveBosses.push(makeFreshBoss(code, 'diagnostic_seed', now, info.count, info.quotes));
      liveSet.add(code);
      spawnedCodes.push(code);
    } else {
      waitQueue.push(code);
      queueSet.add(code);
      queuedCodes.push(code);
    }
  }

  return {
    store: {
      ...current,
      liveBosses,
      waitQueue,
    },
    spawnedCodes,
    queuedCodes,
  };
}

// ---------------------------------------------------------------------------
// 2. Arena Combat in N1 (3 rounds -> hp = 0 -> 'stunned', NEVER 'defeated'!)
// ---------------------------------------------------------------------------

export interface ArenaHitResult {
  store: ErrorBossStore;
  boss: ErrorBoss | null;
  becameStunned: boolean;
}

/**
 * Apply damage from an N1 Error Boss arena round (`INV-PED-05`):
 * Reducing HP to 0 ONLY transitions the Boss to `'stunned'` ("Choáng"), never `'defeated'`.
 */
export function applyArenaDamage(
  current: ErrorBossStore,
  code: string,
  damage: number = BOSS_ARENA_ROUND_DAMAGE,
  now: number = Date.now(),
): ArenaHitResult {
  const idx = current.liveBosses.findIndex((b) => b.code === code);
  if (idx === -1) {
    return { store: current, boss: null, becameStunned: false };
  }

  const target = current.liveBosses[idx];
  const safeDamage = Math.max(0, Math.round(damage));
  const nextHp = Math.max(0, target.hp - safeDamage);
  const becameStunned = target.status === 'active' && nextHp === 0;

  const updated: ErrorBoss = {
    ...target,
    hp: nextHp,
    status: nextHp === 0 ? 'stunned' : target.status,
    stunnedAt: nextHp === 0 ? (target.stunnedAt ?? now) : target.stunnedAt,
    updatedAt: now,
  };

  const liveBosses = [...current.liveBosses];
  liveBosses[idx] = updated;

  return {
    store: { ...current, liveBosses },
    boss: updated,
    becameStunned,
  };
}

/**
 * Convenience helper for winning all 3 rounds in an N1 Error Boss battle:
 * drops Boss HP to 0 and transitions to `'stunned'` (awaiting 3 clean real outputs).
 */
export function completeArenaThreeRounds(
  current: ErrorBossStore,
  code: string,
  now: number = Date.now(),
): ArenaHitResult {
  return applyArenaDamage(current, code, BOSS_MAX_HP, now);
}

// ---------------------------------------------------------------------------
// 3. Real Output Evaluation (W1 Writing / S1 Speaking -> Spawn / Heal / Defeat)
// ---------------------------------------------------------------------------

export interface DetectedOutputError {
  code: string;
  quote?: string;
}

export interface RealOutputBossInput {
  attemptId: string;
  kind: 'writing' | 'speaking';
  detectedErrors: readonly DetectedOutputError[];
  now?: number;
}

export interface RealOutputBossTransition {
  store: ErrorBossStore;
  skippedDuplicateAttempt: boolean;
  spawnedCodes: string[];
  queuedCodes: string[];
  healedCodes: string[];
  defeatedCodes: string[];
  promotedCodes: string[];
  /** Total Mastery XP unlocked from defeated bosses (150 XP per boss, outside daily cap). */
  masteryXpEarned: number;
}

/**
 * Process a newly graded real output (`W1` or `S1`) against the Error Boss arena (`INV-PED-05`):
 * - Existing live Boss whose code DOES NOT recur -> `cleanOutputStreak += 1`;
 *   reaching `cleanOutputStreak >= 3` officially defeats the Boss (`status = 'defeated'`,
 *   +150 Mastery XP outside daily cap) and promotes the next Boss from `waitQueue`.
 * - Existing live Boss whose code DOES recur -> heals +50% max HP (capped at 100),
 *   returns to `'active'`, and resets `cleanOutputStreak = 0`.
 * - New code appearing `>= 2` times in this output OR in `>= 2` consecutive outputs ->
 *   spawns a new live Boss (max 5 live; 6th+ goes to `waitQueue`).
 */
export function processRealOutputForBosses(
  current: ErrorBossStore,
  input: RealOutputBossInput,
): RealOutputBossTransition {
  const now = input.now ?? Date.now();

  if (current.lastProcessedAttemptIds.includes(input.attemptId)) {
    return {
      store: current,
      skippedDuplicateAttempt: true,
      spawnedCodes: [],
      queuedCodes: [],
      healedCodes: [],
      defeatedCodes: [],
      promotedCodes: [],
      masteryXpEarned: 0,
    };
  }

  // Group valid taxonomy errors in this output
  const counts = new Map<string, { count: number; quotes: string[] }>();
  for (const err of input.detectedErrors) {
    if (!isValidErrorBossCode(err.code)) continue;
    const entry = counts.get(err.code) ?? { count: 0, quotes: [] };
    entry.count++;
    if (err.quote) entry.quotes.push(err.quote);
    counts.set(err.code, entry);
  }

  const survivingLive: ErrorBoss[] = [];
  const defeatedBosses = [...current.defeatedBosses];
  const waitQueue = [...current.waitQueue];
  const healedCodes: string[] = [];
  const defeatedCodes: string[] = [];
  const spawnedCodes: string[] = [];
  const queuedCodes: string[] = [];
  const promotedCodes: string[] = [];

  const liveCodeSetBefore = new Set(current.liveBosses.map((b) => b.code));

  // Step A: Evaluate every existing live Boss (active or stunned)
  for (const boss of current.liveBosses) {
    const hit = counts.get(boss.code);
    if (hit && hit.count > 0) {
      // Recurred in real output -> heal 50% max HP, reset cleanOutputStreak, wake to 'active'
      const healAmount = Math.round(boss.maxHp * BOSS_RECURRENCE_HEAL_RATIO);
      const nextHp = Math.min(boss.maxHp, boss.hp + healAmount);
      survivingLive.push({
        ...boss,
        status: 'active',
        hp: nextHp,
        cleanOutputStreak: 0,
        occurrenceCount: boss.occurrenceCount + hit.count,
        recentQuotes: dedupeQuotes([...boss.recentQuotes, ...hit.quotes]),
        updatedAt: now,
      });
      healedCodes.push(boss.code);
    } else {
      // Clean output for this Boss -> increment cleanOutputStreak
      const nextStreak = boss.cleanOutputStreak + 1;
      if (nextStreak >= BOSS_DEFEAT_CLEAN_STREAK) {
        const defeated: ErrorBoss = {
          ...boss,
          status: 'defeated',
          hp: 0,
          cleanOutputStreak: nextStreak,
          defeatedAt: now,
          updatedAt: now,
        };
        defeatedBosses.push(defeated);
        defeatedCodes.push(boss.code);
      } else {
        survivingLive.push({
          ...boss,
          cleanOutputStreak: nextStreak,
          updatedAt: now,
        });
      }
    }
  }

  // Step B: Promote queued bosses into any slots freed by defeats
  const liveCodeSet = new Set(survivingLive.map((b) => b.code));
  while (survivingLive.length < MAX_LIVE_BOSSES && waitQueue.length > 0) {
    const nextCode = waitQueue.shift()!;
    if (!isValidErrorBossCode(nextCode) || liveCodeSet.has(nextCode)) continue;
    const hit = counts.get(nextCode);
    survivingLive.push(
      makeFreshBoss(nextCode, 'output', now, hit?.count ?? 1, hit?.quotes ?? []),
    );
    liveCodeSet.add(nextCode);
    promotedCodes.push(nextCode);
  }

  // Step C: Spawn new Bosses (>= 2 times in this output OR >= 2 consecutive outputs)
  const nextSingleHitHistory: ErrorBossStore['singleHitHistory'] = {};
  const queueSet = new Set(waitQueue);

  for (const [code, info] of counts.entries()) {
    if (liveCodeSetBefore.has(code) || liveCodeSet.has(code) || queueSet.has(code)) {
      continue;
    }

    const hadConsecutivePrevHit = Boolean(current.singleHitHistory[code]);
    const shouldSpawn = info.count >= 2 || (info.count >= 1 && hadConsecutivePrevHit);

    if (shouldSpawn) {
      const prevQuote = current.singleHitHistory[code]?.quote;
      const combinedQuotes = prevQuote ? [prevQuote, ...info.quotes] : info.quotes;
      const totalCount = info.count + (hadConsecutivePrevHit ? 1 : 0);
      if (survivingLive.length < MAX_LIVE_BOSSES) {
        survivingLive.push(makeFreshBoss(code, 'output', now, totalCount, combinedQuotes));
        liveCodeSet.add(code);
        spawnedCodes.push(code);
      } else {
        waitQueue.push(code);
        queueSet.add(code);
        queuedCodes.push(code);
      }
    } else {
      // Single occurrence this output -> record for consecutive-output check next time
      nextSingleHitHistory[code] = {
        lastAttemptId: input.attemptId,
        lastTs: now,
        quote: info.quotes[0],
      };
    }
  }

  const nextStore: ErrorBossStore = {
    version: 1,
    liveBosses: survivingLive,
    waitQueue,
    defeatedBosses,
    singleHitHistory: nextSingleHitHistory,
    lastProcessedAttemptIds: [...current.lastProcessedAttemptIds, input.attemptId].slice(-50),
  };

  return {
    store: nextStore,
    skippedDuplicateAttempt: false,
    spawnedCodes,
    queuedCodes,
    healedCodes,
    defeatedCodes,
    promotedCodes,
    masteryXpEarned: defeatedCodes.length * BOSS_DEFEAT_MASTERY_XP,
  };
}

// ---------------------------------------------------------------------------
// Query Helpers (for Grading Packet Top-3 Boss Injection & UI)
// ---------------------------------------------------------------------------

export interface ActiveBossSummary {
  code: string;
  family: BossFamilyId;
  mascotNameVi: string;
  titleVi: string;
  ruleVi: string;
  status: BossStatus;
  hp: number;
  cleanOutputStreak: number;
}

/**
 * Return up to `limit` (default 3) highest-priority live Bosses to inject into
 * `w-2.0` / `s-2.0` grading packets (`activeErrorBosses`).
 */
export function getTopActiveBosses(
  store: ErrorBossStore,
  limit = 3,
): ActiveBossSummary[] {
  const sorted = [...store.liveBosses].sort((a, b) => {
    // Active bosses with higher HP & occurrences come first; stunned bosses still included so AI checks relapse
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    if (b.occurrenceCount !== a.occurrenceCount) return b.occurrenceCount - a.occurrenceCount;
    return b.hp - a.hp;
  });

  return sorted.slice(0, Math.max(0, limit)).map((b) => {
    const tax = getTaxonomyItem(b.code);
    const fam = BOSS_FAMILIES[b.family];
    return {
      code: b.code,
      family: b.family,
      mascotNameVi: fam.mascotNameVi,
      titleVi: tax?.titleVi ?? b.code,
      ruleVi: tax?.ruleVi ?? '',
      status: b.status,
      hp: b.hp,
      cleanOutputStreak: b.cleanOutputStreak,
    };
  });
}
