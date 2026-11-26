import { z } from 'zod';
import { roundIeltsBand } from '../band/tables';
import { db as defaultDb, type LexiconV3DB } from '../storage/db';

// ---------------------------------------------------------------------------
// L/R Subskill Elo Engine (INV-PED-01 & 20-DANH-MUC-GAME.md §2.2 & §4.2)
// Tracks per-question-type skill ratings for Listening & Reading drills
// without polluting official X1 GOLD_CAMBRIDGE Band estimates.
// Persisted in `db.kv['subskill_elo']` via Zod safeParse.
// ---------------------------------------------------------------------------

export const SUBSKILL_ELO_KV_KEY = 'subskill_elo';

export const LR_SUBSKILLS = [
  // Listening (5 question types)
  'L_COMPLETION',
  'L_MCQ',
  'L_MAP_LABEL',
  'L_MATCHING',
  'L_PART4_SUMMARY',
  // Reading (10 question types across R1, R2, R3)
  'R_TFNG',
  'R_YNNG',
  'R_MCQ',
  'R_HEADINGS',
  'R_MATCH_INFO',
  'R_MATCH_FEATURES',
  'R_SENTENCE_ENDINGS',
  'R_COMPLETION',
  'R_DIAGRAM',
  'R_SHORT_ANSWER',
] as const;

export const LrSubskillSchema = z.enum(LR_SUBSKILLS);
export type LrSubskill = z.infer<typeof LrSubskillSchema>;

export const DEFAULT_SUBSKILL_ELO = 1400; // ≈ Band 6.0 baseline
export const MIN_SUBSKILL_ELO = 900;
export const MAX_SUBSKILL_ELO = 2100;

export const SubskillRatingSchema = z.object({
  elo: z.number().min(MIN_SUBSKILL_ELO).max(MAX_SUBSKILL_ELO),
  attempts: z.number().int().min(0),
  correctCount: z.number().int().min(0),
  updatedAt: z.number(),
});
export type SubskillRating = z.infer<typeof SubskillRatingSchema>;

export const SubskillEloStoreSchema = z.object({
  version: z.literal(1).default(1),
  ratings: z.record(z.string(), SubskillRatingSchema).default({}),
});
export type SubskillEloStore = z.infer<typeof SubskillEloStoreSchema>;

export function createInitialSubskillEloStore(): SubskillEloStore {
  return { version: 1, ratings: {} };
}

export function parseSubskillEloStore(raw: unknown): SubskillEloStore {
  const parsed = SubskillEloStoreSchema.safeParse(raw);
  if (!parsed.success) return createInitialSubskillEloStore();
  return parsed.data;
}

/**
 * Expected probability of answering correctly given learner Elo and item Elo.
 */
export function expectedEloWinProbability(learnerElo: number, itemElo: number): number {
  return 1 / (1 + 10 ** ((itemElo - learnerElo) / 400));
}

/**
 * Map IELTS Band (4.0..9.0) ↔ Elo (1000..2000; 200 Elo per 1.0 Band, 1400 = Band 6.0).
 */
export function bandToElo(band: number): number {
  const clamped = Math.min(9.0, Math.max(4.0, band));
  return Math.round(1000 + (clamped - 4.0) * 200);
}

/**
 * Map Elo (1000..2000) → equivalent IELTS Band (0.5 step, clamped 4.0..9.0) for Today planner.
 */
export function eloToEquivalentBand(elo: number): number {
  const rawBand = 4.0 + (elo - 1000) / 200;
  return Math.min(9.0, Math.max(4.0, roundIeltsBand(rawBand)));
}

/**
 * Map fine-grained game difficulty level (1..10) to item Elo (1000..1900).
 */
export function levelToItemElo(level: number): number {
  const clamped = Math.min(10, Math.max(1, level));
  return Math.round(1000 + (clamped - 1) * 100);
}

export interface SubskillEloUpdateInput {
  subskill: LrSubskill;
  correct: boolean;
  /** Item difficulty Elo (default 1400, or derive via `bandToElo` / `levelToItemElo`). */
  itemElo?: number;
  /** Retries / Safe Redo MUST NOT change Elo (`00-SPEC` §5.2). */
  isRetry?: boolean;
  now?: number;
}

export interface SubskillEloUpdateResult {
  store: SubskillEloStore;
  subskill: LrSubskill;
  prevElo: number;
  nextElo: number;
  delta: number;
  equivalentBand: number;
  skippedRetry: boolean;
}

/**
 * Update Elo rating for a single L/R question subskill.
 * - Uses K=32 while `attempts < 20` (fast calibration), K=20 afterwards.
 * - No-op when `isRetry === true` (Safe Redo invariant).
 */
export function updateSubskillElo(
  current: SubskillEloStore,
  input: SubskillEloUpdateInput,
): SubskillEloUpdateResult {
  const now = input.now ?? Date.now();
  const prev = current.ratings[input.subskill] ?? {
    elo: DEFAULT_SUBSKILL_ELO,
    attempts: 0,
    correctCount: 0,
    updatedAt: now,
  };

  if (input.isRetry) {
    return {
      store: current,
      subskill: input.subskill,
      prevElo: prev.elo,
      nextElo: prev.elo,
      delta: 0,
      equivalentBand: eloToEquivalentBand(prev.elo),
      skippedRetry: true,
    };
  }

  const itemElo = input.itemElo ?? DEFAULT_SUBSKILL_ELO;
  const expected = expectedEloWinProbability(prev.elo, itemElo);
  const k = prev.attempts < 20 ? 32 : 20;
  const score = input.correct ? 1 : 0;
  const rawDelta = Math.round(k * (score - expected));
  const nextElo = Math.min(MAX_SUBSKILL_ELO, Math.max(MIN_SUBSKILL_ELO, prev.elo + rawDelta));

  const nextStore: SubskillEloStore = {
    version: 1,
    ratings: {
      ...current.ratings,
      [input.subskill]: {
        elo: nextElo,
        attempts: prev.attempts + 1,
        correctCount: prev.correctCount + (input.correct ? 1 : 0),
        updatedAt: now,
      },
    },
  };

  return {
    store: nextStore,
    subskill: input.subskill,
    prevElo: prev.elo,
    nextElo,
    delta: nextElo - prev.elo,
    equivalentBand: eloToEquivalentBand(nextElo),
    skippedRetry: false,
  };
}

export function getWeakestLrSubskills(
  store: SubskillEloStore,
  skillPrefix?: 'L_' | 'R_',
  limit = 3,
): Array<{ subskill: LrSubskill; elo: number; equivalentBand: number; attempts: number }> {
  const candidates = LR_SUBSKILLS.filter((s) => !skillPrefix || s.startsWith(skillPrefix)).map(
    (subskill) => {
      const rec = store.ratings[subskill];
      const elo = rec?.elo ?? DEFAULT_SUBSKILL_ELO;
      return {
        subskill,
        elo,
        equivalentBand: eloToEquivalentBand(elo),
        attempts: rec?.attempts ?? 0,
      };
    },
  );
  candidates.sort((a, b) => a.elo - b.elo);
  return candidates.slice(0, Math.max(0, limit));
}

export async function readSubskillEloStore(
  database: LexiconV3DB = defaultDb,
): Promise<SubskillEloStore> {
  try {
    const row = await database.kv.get(SUBSKILL_ELO_KV_KEY);
    return parseSubskillEloStore(row?.value);
  } catch {
    return createInitialSubskillEloStore();
  }
}

export async function writeSubskillEloStore(
  store: SubskillEloStore,
  database: LexiconV3DB = defaultDb,
): Promise<SubskillEloStore> {
  const clean = parseSubskillEloStore(store);
  await database.kv.put({ key: SUBSKILL_ELO_KV_KEY, value: clean });
  return clean;
}
