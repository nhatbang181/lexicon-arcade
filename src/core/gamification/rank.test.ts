import { describe, expect, it } from 'vitest';
import {
  JUDGEMENT_WEIGHTS,
  computeSessionRank,
  computeWeightedAccuracy,
  evaluateSessionRank,
  isRankAtLeast,
} from './rank';

describe('core/gamification/rank', () => {
  it('returns null when fewer than 5 questions answered', () => {
    expect(computeSessionRank({})).toBeNull();
    expect(computeSessionRank({ PERFECT: 4 })).toBeNull();
    expect(evaluateSessionRank({ PERFECT: 3, GREAT: 1 })).toMatchObject({
      rank: null,
      totalQuestions: 4,
      misses: 0,
    });
  });

  it('requires acc >= 0.98, 0 MISS, and >= 10 questions for SSS', () => {
    // 10 PERFECT -> SSS
    expect(computeSessionRank({ PERFECT: 10 })).toBe('SSS');
    // 9 PERFECT + 1 GREAT -> acc = 9.85/10 = 0.985 >= 0.98, 0 miss, 10 q -> SSS
    expect(computeSessionRank({ PERFECT: 9, GREAT: 1 })).toBe('SSS');
    // Only 9 questions (all PERFECT) -> SS, NOT SSS
    expect(computeSessionRank({ PERFECT: 9 })).toBe('SS');
    // 49 PERFECT + 1 MISS -> acc = 0.98, >= 10 q, but 1 MISS -> SS, NOT SSS
    expect(computeSessionRank({ PERFECT: 49, MISS: 1 })).toBe('SS');
  });

  it('maps SS, S, A, B, C, D thresholds accurately using weights 1 / .85 / .7 / .35 / 0', () => {
    expect(JUDGEMENT_WEIGHTS).toEqual({
      PERFECT: 1,
      GREAT: 0.85,
      GOOD: 0.7,
      NEAR: 0.35,
      MISS: 0,
    });

    // SS: >= 0.95 (e.g., 19 PERFECT + 1 MISS = 0.95)
    expect(computeSessionRank({ PERFECT: 19, MISS: 1 })).toBe('SS');
    // S: >= 0.90 (e.g., 9 PERFECT + 1 MISS = 0.90)
    expect(computeSessionRank({ PERFECT: 9, MISS: 1 })).toBe('S');
    // A: >= 0.80 (e.g., 8 PERFECT + 2 MISS = 0.80)
    expect(computeSessionRank({ PERFECT: 8, MISS: 2 })).toBe('A');
    // B: >= 0.65 (e.g., 5 GOOD = 0.70 -> B; 13 PERFECT + 7 MISS = 0.65 -> B)
    expect(computeSessionRank({ GOOD: 5 })).toBe('B');
    expect(computeSessionRank({ PERFECT: 13, MISS: 7 })).toBe('B');
    // C: >= 0.50 (e.g., 5 PERFECT + 5 MISS = 0.50)
    expect(computeSessionRank({ PERFECT: 5, MISS: 5 })).toBe('C');
    // D: < 0.50 (positive fallback, never FAIL)
    expect(computeSessionRank({ NEAR: 5 })).toBe('D');
    expect(computeSessionRank({ MISS: 5 })).toBe('D');
  });

  it('sanitizes negative and NaN counts in computeWeightedAccuracy', () => {
    const res = computeWeightedAccuracy({ PERFECT: 4, GREAT: -2, MISS: Number.NaN, GOOD: 1.9 });
    expect(res.totalQuestions).toBe(5);
    expect(res.misses).toBe(0);
    expect(res.accuracy).toBeCloseTo((4 * 1 + 1 * 0.7) / 5, 6);
  });

  it('isRankAtLeast compares rank hierarchy D < C < B < A < S < SS < SSS', () => {
    expect(isRankAtLeast('SSS', 'S')).toBe(true);
    expect(isRankAtLeast('SS', 'S')).toBe(true);
    expect(isRankAtLeast('S', 'S')).toBe(true);
    expect(isRankAtLeast('A', 'S')).toBe(false);
    expect(isRankAtLeast(null, 'D')).toBe(false);
    expect(isRankAtLeast(undefined, 'D')).toBe(false);
  });
});
