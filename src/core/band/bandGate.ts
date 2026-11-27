import { z } from 'zod';
import { claimDailyMasteryXpInDb } from '../gamification/xp';
import { db as defaultDb, type LexiconV3DB } from '../storage/db';
import { createDefaultProfile } from '../storage/repos/profileRepo';
import type { IeltsSkill, SourceProvenanceTier } from './estimator';

// ---------------------------------------------------------------------------
// Band Gates (6.5, 7.0, 7.5, 8.0) — 20-DANH-MUC-GAME.md §4.3 & INV-PED-01/02
// Persisted in `db.kv['band_gates']` with Zod safeParse (0 changes to db.ts).
// ---------------------------------------------------------------------------

export const BAND_GATES_KV_KEY = 'band_gates';
export const BAND_GATE_LEVELS = [6.5, 7.0, 7.5, 8.0] as const;
export type BandGateLevel = (typeof BAND_GATE_LEVELS)[number];
export type StudyPhase = 'G-A' | 'G-B' | 'G-C' | 'G-D';

export const BAND_GATE_MASTERY_XP = 500; // Ngoài trần ngày (D-MAX-06)

export interface BandGateRule {
  level: BandGateLevel;
  /** Minimum raw score out of 40 for L & R (2 consecutive first-attempt GOLD_CAMBRIDGE X1 mocks). */
  lrMinRawOutOf40: number;
  /** Minimum calibrated lowerBound for W & S (2 consecutive graded essays/mocks). */
  wsMinLowerBound: number;
  /** Optional minimum calibrated upperBound for W & S (Gate 8.0 requires lower >= 7.5 AND upper >= 8.0). */
  wsMinUpperBound?: number;
  /** Required consecutive qualifying sessions (always 2 per §4.3). */
  consecutiveRequired: number;
  /** Gate 7.0 Writing requirement: >= 40% error-free sentences. */
  writingMinErrorFreeRate?: number;
  /** Gate 7.5 Speaking requirement: >= 30% reduction in mid-clause pauses vs G-C baseline. */
  speakingMinPauseReductionRatio?: number;
  unlocksVi: string;
}

export const BAND_GATE_RULES: Readonly<Record<BandGateLevel, BandGateRule>> = {
  6.5: {
    level: 6.5,
    lrMinRawOutOf40: 27,
    wsMinLowerBound: 6.5,
    consecutiveRequired: 2,
    unlocksVi: 'Khu Gió Bắc: giọng UK vùng/Úc ở L1/L2, cấp 6 các chế độ và Part 3 ở S1.',
  },
  7.0: {
    level: 7.0,
    lrMinRawOutOf40: 30,
    wsMinLowerBound: 7.0,
    consecutiveRequired: 2,
    writingMinErrorFreeRate: 0.4,
    unlocksVi: 'Cấp 7–8, thang thời gian nấc 3 mặc định, bậc Luật sư & nối cặp paraphrase.',
  },
  7.5: {
    level: 7.5,
    lrMinRawOutOf40: 33,
    wsMinLowerBound: 7.5,
    consecutiveRequired: 2,
    speakingMinPauseReductionRatio: 0.3,
    unlocksVi: 'Cấp 9, Boss hỗn hợp và các chủ đề học thuật đón đầu độ khó cao.',
  },
  8.0: {
    level: 8.0,
    lrMinRawOutOf40: 35,
    wsMinLowerBound: 7.5,
    wsMinUpperBound: 8.0,
    consecutiveRequired: 2,
    unlocksVi: 'Cấp 10 và Khu Đỉnh — sẵn sàng cán mốc IELTS 8.0+ Academic.',
  },
};

// ---------------------------------------------------------------------------
// Evidence Input & Persisted State Schemas
// ---------------------------------------------------------------------------

export interface ObjectiveGateAttempt {
  attemptId: string;
  skill: 'L' | 'R';
  ts: number;
  /** Must be 'x1' (INV-PED-01). */
  sourceGameId: string;
  /** Must be 'GOLD_CAMBRIDGE' (INV-PED-01 / D-MAX-02). */
  provenanceTier: SourceProvenanceTier;
  /** Must be true — retries / Safe Redo NEVER count (INV-PED-01). */
  isFirstAttempt: boolean;
  /** Must be false — mocks where answers were already viewed NEVER count. */
  answersPreviouslyViewed?: boolean;
  correct: number;
  total: number;
}

export interface ProductiveGateAttempt {
  attemptId: string;
  skill: 'W' | 'S';
  ts: number;
  /** Calibrated lower bound of the band interval (INV-PED-02). */
  lowerBound: number;
  /** Calibrated upper bound of the band interval (INV-PED-02). */
  upperBound: number;
  /** Writing: ratio 0..1 of error-free sentences (checked at Gate 7.0 >= 0.40). */
  errorFreeSentenceRate?: number;
  /** Speaking: mid-clause pauses (> 1s) per minute for Gate 7.5 reduction check. */
  midClausePausesPerMin?: number;
  /** Speaking: baseline mid-clause pauses per min when entering G-C (optional). */
  baselineMidClausePausesPerMin?: number;
}

export type BandGateAttempt = ObjectiveGateAttempt | ProductiveGateAttempt;

const SkillGateProgressSchema = z.object({
  unlockedGates: z.array(z.union([z.literal(6.5), z.literal(7.0), z.literal(7.5), z.literal(8.0)])).default([]),
  unlockedAt: z.record(z.string(), z.number()).default({}),
});

export const BandGateStoreSchema = z.object({
  version: z.literal(1).default(1),
  skills: z.object({
    L: SkillGateProgressSchema,
    R: SkillGateProgressSchema,
    W: SkillGateProgressSchema,
    S: SkillGateProgressSchema,
  }),
  speakingPauseBaselinePerMin: z.number().nonnegative().nullable().default(null),
  updatedAt: z.number().default(0),
});
export type BandGateStore = z.infer<typeof BandGateStoreSchema>;

export function createInitialBandGateStore(): BandGateStore {
  return {
    version: 1,
    skills: {
      L: { unlockedGates: [], unlockedAt: {} },
      R: { unlockedGates: [], unlockedAt: {} },
      W: { unlockedGates: [], unlockedAt: {} },
      S: { unlockedGates: [], unlockedAt: {} },
    },
    speakingPauseBaselinePerMin: null,
    updatedAt: 0,
  };
}

export function parseBandGateStore(raw: unknown): BandGateStore {
  const parsed = BandGateStoreSchema.safeParse(raw);
  if (!parsed.success) {
    return createInitialBandGateStore();
  }
  return parsed.data;
}

// ---------------------------------------------------------------------------
// Eligibility & Gate Evaluation Logic (INV-PED-01 & INV-PED-02)
// ---------------------------------------------------------------------------

/**
 * Strictly enforce `INV-PED-01` for L/R Band Gate attempts:
 * ONLY first-attempt `X1 Exam Room` mocks on `GOLD_CAMBRIDGE` unseen tests qualify.
 */
export function isEligibleObjectiveGateAttempt(attempt: ObjectiveGateAttempt): boolean {
  if (attempt.sourceGameId !== 'x1') return false;
  if (attempt.provenanceTier !== 'GOLD_CAMBRIDGE') return false;
  if (!attempt.isFirstAttempt) return false;
  if (attempt.answersPreviouslyViewed === true) return false;
  if (!Number.isFinite(attempt.total) || attempt.total <= 0) return false;
  if (!Number.isFinite(attempt.correct) || attempt.correct < 0) return false;
  return true;
}

function normalizedRawOutOf40(correct: number, total: number): number {
  if (total === 40) return correct;
  return (Math.min(total, Math.max(0, correct)) / total) * 40;
}

function objectiveAttemptPassesGate(attempt: ObjectiveGateAttempt, rule: BandGateRule): boolean {
  return normalizedRawOutOf40(attempt.correct, attempt.total) >= rule.lrMinRawOutOf40;
}

function productiveAttemptPassesGate(
  attempt: ProductiveGateAttempt,
  rule: BandGateRule,
  baselinePausePerMin: number | null,
): boolean {
  if (attempt.lowerBound < rule.wsMinLowerBound) return false;
  if (rule.wsMinUpperBound !== undefined && attempt.upperBound < rule.wsMinUpperBound) {
    return false;
  }
  if (
    attempt.skill === 'W' &&
    rule.writingMinErrorFreeRate !== undefined &&
    attempt.errorFreeSentenceRate !== undefined &&
    attempt.errorFreeSentenceRate < rule.writingMinErrorFreeRate
  ) {
    return false;
  }
  if (
    attempt.skill === 'S' &&
    rule.speakingMinPauseReductionRatio !== undefined &&
    attempt.midClausePausesPerMin !== undefined
  ) {
    const baseline = attempt.baselineMidClausePausesPerMin ?? baselinePausePerMin;
    if (baseline !== null && baseline > 0) {
      const reduction = (baseline - attempt.midClausePausesPerMin) / baseline;
      if (reduction < rule.speakingMinPauseReductionRatio) {
        return false;
      }
    }
  }
  return true;
}

function hasConsecutivePasses<T>(
  chronologicalAttempts: readonly T[],
  required: number,
  predicate: (item: T) => boolean,
): boolean {
  let streak = 0;
  for (const item of chronologicalAttempts) {
    if (predicate(item)) {
      streak++;
      if (streak >= required) return true;
    } else {
      streak = 0;
    }
  }
  return false;
}

export interface GateCheckDetail {
  level: BandGateLevel;
  passed: boolean;
  alreadyUnlocked: boolean;
  newlyUnlocked: boolean;
  consecutiveStreak: number;
  requiredStreak: number;
}

export interface SkillGateEvaluation {
  skill: IeltsSkill;
  gates: Record<BandGateLevel, GateCheckDetail>;
  highestUnlocked: BandGateLevel | null;
  newlyUnlockedLevels: BandGateLevel[];
}

export interface FullBandGateEvaluation {
  store: BandGateStore;
  bySkill: Record<IeltsSkill, SkillGateEvaluation>;
  newlyUnlocked: Array<{ skill: IeltsSkill; level: BandGateLevel }>;
  /** 500 Mastery XP per newly unlocked gate (outside daily 400 XP cap). */
  masteryXpEarned: number;
  /** Study phase (`G-A..G-D`) derived from the weakest skill's highest passed gate. */
  phase: StudyPhase;
}

/**
 * Map a skill's highest passed gate to its study phase (`20-DANH-MUC-GAME.md` §4.3):
 * - none passed -> G-A (6.0 -> 6.5)
 * - 6.5 passed  -> G-B (6.5 -> 7.0)
 * - 7.0 passed  -> G-C (7.0 -> 7.5)
 * - 7.5/8.0     -> G-D (7.5 -> 8.0+)
 */
export function gateToPhase(highestGate: BandGateLevel | null): StudyPhase {
  if (highestGate === null) return 'G-A';
  if (highestGate === 6.5) return 'G-B';
  if (highestGate === 7.0) return 'G-C';
  return 'G-D';
}

const PHASE_ORDER: Record<StudyPhase, number> = {
  'G-A': 0,
  'G-B': 1,
  'G-C': 2,
  'G-D': 3,
};

/**
 * Evaluate all 4 Band Gates (`6.5, 7.0, 7.5, 8.0`) across L, R, W, S from attempt history,
 * merging monotonically into `currentStore` (unlocked gates are never revoked).
 */
export function evaluateBandGates(
  currentStore: BandGateStore,
  attempts: readonly BandGateAttempt[],
  now: number = Date.now(),
): FullBandGateEvaluation {
  const nextStore: BandGateStore = {
    version: 1,
    skills: {
      L: {
        unlockedGates: [...currentStore.skills.L.unlockedGates],
        unlockedAt: { ...currentStore.skills.L.unlockedAt },
      },
      R: {
        unlockedGates: [...currentStore.skills.R.unlockedGates],
        unlockedAt: { ...currentStore.skills.R.unlockedAt },
      },
      W: {
        unlockedGates: [...currentStore.skills.W.unlockedGates],
        unlockedAt: { ...currentStore.skills.W.unlockedAt },
      },
      S: {
        unlockedGates: [...currentStore.skills.S.unlockedGates],
        unlockedAt: { ...currentStore.skills.S.unlockedAt },
      },
    },
    speakingPauseBaselinePerMin: currentStore.speakingPauseBaselinePerMin,
    updatedAt: now,
  };

  const newlyUnlocked: Array<{ skill: IeltsSkill; level: BandGateLevel }> = [];
  const bySkill = {} as Record<IeltsSkill, SkillGateEvaluation>;

  const skills: readonly IeltsSkill[] = ['L', 'R', 'W', 'S'];
  for (const skill of skills) {
    const skillProg = nextStore.skills[skill];
    const unlockedSet = new Set<BandGateLevel>(skillProg.unlockedGates);
    const skillNewlyUnlocked: BandGateLevel[] = [];
    const gates = {} as Record<BandGateLevel, GateCheckDetail>;

    if (skill === 'L' || skill === 'R') {
      const eligible = attempts
        .filter(
          (a): a is ObjectiveGateAttempt =>
            a.skill === skill && isEligibleObjectiveGateAttempt(a as ObjectiveGateAttempt),
        )
        .sort((a, b) => a.ts - b.ts);

      for (const level of BAND_GATE_LEVELS) {
        const rule = BAND_GATE_RULES[level];
        const alreadyUnlocked = unlockedSet.has(level);
        const passedNow = hasConsecutivePasses(eligible, rule.consecutiveRequired, (a) =>
          objectiveAttemptPassesGate(a, rule),
        );

        // Compute current trailing consecutive streak
        let trailing = 0;
        for (let i = eligible.length - 1; i >= 0; i--) {
          if (objectiveAttemptPassesGate(eligible[i], rule)) trailing++;
          else break;
        }

        const isNew = passedNow && !alreadyUnlocked;
        if (isNew) {
          unlockedSet.add(level);
          skillProg.unlockedGates.push(level);
          skillProg.unlockedAt[String(level)] = now;
          skillNewlyUnlocked.push(level);
          newlyUnlocked.push({ skill, level });
        }

        gates[level] = {
          level,
          passed: passedNow || alreadyUnlocked,
          alreadyUnlocked,
          newlyUnlocked: isNew,
          consecutiveStreak: trailing,
          requiredStreak: rule.consecutiveRequired,
        };
      }
    } else {
      const prodAttempts = attempts
        .filter((a): a is ProductiveGateAttempt => a.skill === skill)
        .sort((a, b) => a.ts - b.ts);

      for (const level of BAND_GATE_LEVELS) {
        const rule = BAND_GATE_RULES[level];
        const alreadyUnlocked = unlockedSet.has(level);
        const passedNow = hasConsecutivePasses(prodAttempts, rule.consecutiveRequired, (a) =>
          productiveAttemptPassesGate(a, rule, nextStore.speakingPauseBaselinePerMin),
        );

        let trailing = 0;
        for (let i = prodAttempts.length - 1; i >= 0; i--) {
          if (
            productiveAttemptPassesGate(
              prodAttempts[i],
              rule,
              nextStore.speakingPauseBaselinePerMin,
            )
          ) {
            trailing++;
          } else {
            break;
          }
        }

        const isNew = passedNow && !alreadyUnlocked;
        if (isNew) {
          unlockedSet.add(level);
          skillProg.unlockedGates.push(level);
          skillProg.unlockedAt[String(level)] = now;
          skillNewlyUnlocked.push(level);
          newlyUnlocked.push({ skill, level });
        }

        gates[level] = {
          level,
          passed: passedNow || alreadyUnlocked,
          alreadyUnlocked,
          newlyUnlocked: isNew,
          consecutiveStreak: trailing,
          requiredStreak: rule.consecutiveRequired,
        };
      }
    }

    skillProg.unlockedGates.sort((a, b) => a - b);
    const highestUnlocked =
      skillProg.unlockedGates.length > 0
        ? skillProg.unlockedGates[skillProg.unlockedGates.length - 1]
        : null;

    bySkill[skill] = {
      skill,
      gates,
      highestUnlocked,
      newlyUnlockedLevels: skillNewlyUnlocked,
    };
  }

  // Overall phase = weakest skill's phase (20-DANH-MUC-GAME.md §4.3)
  let weakestPhase: StudyPhase = 'G-D';
  for (const skill of skills) {
    const p = gateToPhase(bySkill[skill].highestUnlocked);
    if (PHASE_ORDER[p] < PHASE_ORDER[weakestPhase]) {
      weakestPhase = p;
    }
  }

  return {
    store: nextStore,
    bySkill,
    newlyUnlocked,
    masteryXpEarned: newlyUnlocked.length * BAND_GATE_MASTERY_XP,
    phase: weakestPhase,
  };
}

// ---------------------------------------------------------------------------
// KV Persistence (`db.kv['band_gates']`)
// ---------------------------------------------------------------------------

export async function readBandGateStore(
  database: LexiconV3DB = defaultDb,
): Promise<BandGateStore> {
  try {
    const row = await database.kv.get(BAND_GATES_KV_KEY);
    return parseBandGateStore(row?.value);
  } catch {
    return createInitialBandGateStore();
  }
}

export async function writeBandGateStore(
  store: BandGateStore,
  database: LexiconV3DB = defaultDb,
): Promise<BandGateStore> {
  const clean = parseBandGateStore(store);
  await database.kv.put({ key: BAND_GATES_KV_KEY, value: clean });
  return clean;
}

export async function syncBandGatesInDb(
  attempts: readonly BandGateAttempt[],
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<FullBandGateEvaluation> {
  const current = await readBandGateStore(database);
  const evaluation = evaluateBandGates(current, attempts, now);
  if (evaluation.newlyUnlocked.length > 0) {
    evaluation.store = await writeBandGateStore(evaluation.store, database);
  }
  return evaluation;
}

export const PRODUCTIVE_GATE_ATTEMPTS_KV_KEY = 'productive_band_gate_attempts_v1';

export async function readRecordedProductiveGateAttempts(
  database: LexiconV3DB = defaultDb,
): Promise<ProductiveGateAttempt[]> {
  try {
    const row = await database.kv.get(PRODUCTIVE_GATE_ATTEMPTS_KV_KEY);
    return Array.isArray(row?.value) ? (row.value as ProductiveGateAttempt[]) : [];
  } catch {
    return [];
  }
}

/**
 * Persist a productive (`W` / `S`) BandGate attempt using calibrated `[lowerBound, upperBound]`
 * (`INV-PED-02`), run `syncBandGatesInDb`, and credit `+500 XP` (`band_gate_passed`,
 * `bypassDailyCap: true`) to `profile.xp` for each newly unlocked gate (`INV-PED-04`).
 */
export async function recordProductiveGateAttemptInDb(
  attempt: ProductiveGateAttempt,
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<FullBandGateEvaluation> {
  const prev = await readRecordedProductiveGateAttempts(database);
  const existingIdx = prev.findIndex(
    (item) => item.attemptId === attempt.attemptId && item.skill === attempt.skill,
  );
  const next =
    existingIdx >= 0
      ? prev.map((item, idx) => (idx === existingIdx ? attempt : item))
      : [...prev, attempt];
  await database.kv.put({
    key: PRODUCTIVE_GATE_ATTEMPTS_KV_KEY,
    value: next,
  });

  // Record initial Speaking pause baseline if not yet stored
  if (attempt.skill === 'S' && attempt.midClausePausesPerMin !== undefined) {
    const currentStore = await readBandGateStore(database);
    if (currentStore.speakingPauseBaselinePerMin === null) {
      await writeBandGateStore(
        {
          ...currentStore,
          speakingPauseBaselinePerMin:
            attempt.baselineMidClausePausesPerMin ?? attempt.midClausePausesPerMin,
          updatedAt: now,
        },
        database,
      );
    }
  }

  const evaluation = await syncBandGatesInDb(next, database, now);

  if (evaluation.newlyUnlocked.length > 0 && evaluation.masteryXpEarned > 0) {
    try {
      const claimed = await claimDailyMasteryXpInDb(
        database,
        evaluation.masteryXpEarned,
        now,
        { bypassDailyCap: true },
      );
      if (claimed.awardedXp > 0) {
        const profile = (await database.profile.get('me')) ?? createDefaultProfile();
        await database.profile.put({
          ...profile,
          xp: profile.xp + claimed.awardedXp,
        });
      }
    } catch {
      // Keep grading resilient in restricted storage
    }
  }

  return evaluation;
}
