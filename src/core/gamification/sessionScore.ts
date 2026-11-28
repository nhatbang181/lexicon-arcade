import type { Judgement } from '../../skins/_contract/types';

/**
 * Điểm phiên trình diễn kiểu chip × mult (02-KIEN-TRUC §5.5).
 * Bất biến INV-SK-05: CHỈ dùng để trình diễn trong phiên/recap,
 * tuyệt đối không ghi vào SRS/FSRS, band ước lượng hay XP.
 */

export const JUDGEMENT_CHIP_FACTOR: Readonly<Record<Judgement, number>> = {
  PERFECT: 1.0,
  GREAT: 0.8,
  GOOD: 0.6,
  NEAR: 0.3,
  MISS: 0,
};

export const SESSION_MULT_MIN = 1.0;
export const SESSION_MULT_STEP = 0.25;
export const SESSION_MULT_MAX = 3.0;
export const SESSION_TARGET_BASE_PER_QUESTION = 15;
export const SESSION_TARGET_RATIO = 1.5;

export interface SessionScoreState {
  totalQuestions: number;
  target: number;
  totalScore: number;
  combo: number;
  maxCombo: number;
  mult: number;
  answered: number;
  targetReached: boolean;
  counts: Record<Judgement, number>;
}

export interface SessionScoreStepInput {
  judgement: Judgement;
  bandDifficulty?: number;
  combo?: number;
}

export interface SessionScoreStepResult {
  state: SessionScoreState;
  chips: number;
  mult: number;
  points: number;
  justReachedTarget: boolean;
}

export function baseChipsForBand(bandDifficulty?: number): number {
  if (typeof bandDifficulty !== 'number' || !Number.isFinite(bandDifficulty)) {
    return 15;
  }
  if (bandDifficulty <= 5) return 10;
  if (bandDifficulty >= 7) return 20;
  return 15;
}

export function computeSessionTarget(totalQuestions: number): number {
  if (!Number.isFinite(totalQuestions) || totalQuestions <= 0) return 0;
  return Math.round(Math.floor(totalQuestions) * SESSION_TARGET_BASE_PER_QUESTION * SESSION_TARGET_RATIO);
}

export function computeMultiplier(combo: number, judgement: Judgement): number {
  if (judgement === 'MISS') return SESSION_MULT_MIN;
  const safeCombo = Number.isFinite(combo) && combo > 0 ? Math.floor(combo) : 0;
  const raw = SESSION_MULT_MIN + SESSION_MULT_STEP * safeCombo;
  return Math.min(SESSION_MULT_MAX, Math.round(raw * 100) / 100);
}

export function computeQuestionScore(input: {
  judgement: Judgement;
  bandDifficulty?: number;
  combo: number;
}): { chips: number; mult: number; points: number } {
  const base = baseChipsForBand(input.bandDifficulty);
  const factor = JUDGEMENT_CHIP_FACTOR[input.judgement];
  const chips = Math.round(base * factor * 100) / 100;
  const mult = computeMultiplier(input.combo, input.judgement);
  const points = Math.round(chips * mult);
  return { chips, mult, points };
}

export function createSessionScoreState(totalQuestions: number, customTarget?: number): SessionScoreState {
  const safeTotal = Number.isFinite(totalQuestions) && totalQuestions > 0 ? Math.floor(totalQuestions) : 0;
  const target =
    typeof customTarget === 'number' && Number.isFinite(customTarget) && customTarget >= 0
      ? Math.round(customTarget)
      : computeSessionTarget(safeTotal);
  return {
    totalQuestions: safeTotal,
    target,
    totalScore: 0,
    combo: 0,
    maxCombo: 0,
    mult: SESSION_MULT_MIN,
    answered: 0,
    targetReached: false,
    counts: {
      PERFECT: 0,
      GREAT: 0,
      GOOD: 0,
      NEAR: 0,
      MISS: 0,
    },
  };
}

export function recordSessionAnswer(state: SessionScoreState, input: SessionScoreStepInput): SessionScoreStepResult {
  const isCorrect = input.judgement === 'PERFECT' || input.judgement === 'GREAT' || input.judgement === 'GOOD';
  const nextCombo = isCorrect
    ? typeof input.combo === 'number' && Number.isFinite(input.combo) && input.combo >= 0
      ? Math.floor(input.combo)
      : state.combo + 1
    : 0;

  const { chips, mult, points } = computeQuestionScore({
    judgement: input.judgement,
    bandDifficulty: input.bandDifficulty,
    combo: nextCombo,
  });

  const nextTotalScore = state.totalScore + points;
  const reachedNow = state.target > 0 && nextTotalScore >= state.target;
  const justReachedTarget = !state.targetReached && reachedNow;

  const nextCounts: Record<Judgement, number> = {
    ...state.counts,
    [input.judgement]: state.counts[input.judgement] + 1,
  };

  const nextState: SessionScoreState = {
    ...state,
    totalScore: nextTotalScore,
    combo: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    mult,
    answered: state.answered + 1,
    targetReached: state.targetReached || reachedNow,
    counts: nextCounts,
  };

  return {
    state: nextState,
    chips,
    mult,
    points,
    justReachedTarget,
  };
}
