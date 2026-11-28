import type { Judgement, Rank } from '../../skins/_contract/types';

export type JudgementCounts = Partial<Record<Judgement, number>>;

export const RANK_MIN_QUESTIONS = 5;
export const RANK_SSS_MIN_QUESTIONS = 10;

export const JUDGEMENT_WEIGHTS: Readonly<Record<Judgement, number>> = {
  PERFECT: 1,
  GREAT: 0.85,
  GOOD: 0.7,
  NEAR: 0.35,
  MISS: 0,
};

const RANK_ORDER: Readonly<Record<Rank, number>> = {
  D: 0,
  C: 1,
  B: 2,
  A: 3,
  S: 4,
  SS: 5,
  SSS: 6,
};

export interface SessionRankResult {
  rank: Rank | null;
  accuracy: number;
  totalQuestions: number;
  misses: number;
}

function sanitizeCount(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

export function computeWeightedAccuracy(counts: JudgementCounts): {
  accuracy: number;
  totalQuestions: number;
  misses: number;
} {
  const perfect = sanitizeCount(counts.PERFECT);
  const great = sanitizeCount(counts.GREAT);
  const good = sanitizeCount(counts.GOOD);
  const near = sanitizeCount(counts.NEAR);
  const miss = sanitizeCount(counts.MISS);

  const totalQuestions = perfect + great + good + near + miss;
  if (totalQuestions === 0) {
    return { accuracy: 0, totalQuestions: 0, misses: 0 };
  }

  const weighted =
    perfect * JUDGEMENT_WEIGHTS.PERFECT +
    great * JUDGEMENT_WEIGHTS.GREAT +
    good * JUDGEMENT_WEIGHTS.GOOD +
    near * JUDGEMENT_WEIGHTS.NEAR +
    miss * JUDGEMENT_WEIGHTS.MISS;

  return {
    accuracy: weighted / totalQuestions,
    totalQuestions,
    misses: miss,
  };
}

/**
 * Xếp hạng cuối phiên theo bảng 02-KIEN-TRUC §5.6.
 * Phiên < 5 câu trả `null`. Không có màn FAIL (D là bậc thấp nhất, luôn tích cực).
 */
export function evaluateSessionRank(counts: JudgementCounts): SessionRankResult {
  const { accuracy, totalQuestions, misses } = computeWeightedAccuracy(counts);

  if (totalQuestions < RANK_MIN_QUESTIONS) {
    return { rank: null, accuracy, totalQuestions, misses };
  }

  let rank: Rank;
  if (accuracy >= 0.98 && misses === 0 && totalQuestions >= RANK_SSS_MIN_QUESTIONS) {
    rank = 'SSS';
  } else if (accuracy >= 0.95) {
    rank = 'SS';
  } else if (accuracy >= 0.9) {
    rank = 'S';
  } else if (accuracy >= 0.8) {
    rank = 'A';
  } else if (accuracy >= 0.65) {
    rank = 'B';
  } else if (accuracy >= 0.5) {
    rank = 'C';
  } else {
    rank = 'D';
  }

  return { rank, accuracy, totalQuestions, misses };
}

export function computeSessionRank(counts: JudgementCounts): Rank | null {
  return evaluateSessionRank(counts).rank;
}

export function isRankAtLeast(rank: Rank | null | undefined, minRank: Rank): boolean {
  if (!rank) return false;
  return RANK_ORDER[rank] >= RANK_ORDER[minRank];
}
