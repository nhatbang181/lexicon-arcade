import { describe, expect, it } from 'vitest';
import {
  JUDGEMENT_CHIP_FACTOR,
  baseChipsForBand,
  computeMultiplier,
  computeQuestionScore,
  computeSessionTarget,
  createSessionScoreState,
  recordSessionAnswer,
} from './sessionScore';

describe('core/gamification/sessionScore', () => {
  it('maps band difficulty to base chips (<=5: 10, 6: 15, >=7: 20)', () => {
    expect(baseChipsForBand(4)).toBe(10);
    expect(baseChipsForBand(5)).toBe(10);
    expect(baseChipsForBand(6)).toBe(15);
    expect(baseChipsForBand(6.5)).toBe(15);
    expect(baseChipsForBand(7)).toBe(20);
    expect(baseChipsForBand(8.5)).toBe(20);
    expect(baseChipsForBand(undefined)).toBe(15);
    expect(baseChipsForBand(Number.NaN)).toBe(15);
  });

  it('computes multiplier = min(3.0, 1.0 + 0.25 * combo) and resets to 1.0 on MISS', () => {
    expect(computeMultiplier(0, 'PERFECT')).toBe(1.0);
    expect(computeMultiplier(1, 'PERFECT')).toBe(1.25);
    expect(computeMultiplier(4, 'GREAT')).toBe(2.0);
    expect(computeMultiplier(8, 'GOOD')).toBe(3.0);
    expect(computeMultiplier(20, 'PERFECT')).toBe(3.0);
    expect(computeMultiplier(10, 'MISS')).toBe(1.0);
    expect(computeMultiplier(-2, 'PERFECT')).toBe(1.0);
  });

  it('applies exact judgement chip factors (P 1.0, G 0.8, Good 0.6, Near 0.3, Miss 0)', () => {
    expect(JUDGEMENT_CHIP_FACTOR).toEqual({
      PERFECT: 1.0,
      GREAT: 0.8,
      GOOD: 0.6,
      NEAR: 0.3,
      MISS: 0,
    });
    expect(computeQuestionScore({ judgement: 'PERFECT', bandDifficulty: 7, combo: 4 })).toEqual({
      chips: 20,
      mult: 2.0,
      points: 40,
    });
    expect(computeQuestionScore({ judgement: 'GREAT', bandDifficulty: 6, combo: 2 })).toEqual({
      chips: 12,
      mult: 1.5,
      points: 18,
    });
    expect(computeQuestionScore({ judgement: 'GOOD', bandDifficulty: 5, combo: 0 })).toEqual({
      chips: 6,
      mult: 1.0,
      points: 6,
    });
    expect(computeQuestionScore({ judgement: 'NEAR', bandDifficulty: 5, combo: 0 })).toEqual({
      chips: 3,
      mult: 1.0,
      points: 3,
    });
    expect(computeQuestionScore({ judgement: 'MISS', bandDifficulty: 8, combo: 5 })).toEqual({
      chips: 0,
      mult: 1.0,
      points: 0,
    });
  });

  it('computes sessionTarget = totalQuestions * 15 * 1.5 and fires justReachedTarget exactly once', () => {
    expect(computeSessionTarget(10)).toBe(225);
    expect(computeSessionTarget(0)).toBe(0);
    expect(computeSessionTarget(-4)).toBe(0);

    let state = createSessionScoreState(4); // target = 90
    expect(state.target).toBe(90);
    expect(state.targetReached).toBe(false);

    // Q1: band 7 PERFECT -> combo 1, mult 1.25, chips 20 -> 25 pts (total 25)
    let step = recordSessionAnswer(state, { judgement: 'PERFECT', bandDifficulty: 7 });
    expect(step.points).toBe(25);
    expect(step.justReachedTarget).toBe(false);
    state = step.state;

    // Q2: band 7 PERFECT -> combo 2, mult 1.5, chips 20 -> 30 pts (total 55)
    step = recordSessionAnswer(state, { judgement: 'PERFECT', bandDifficulty: 7 });
    expect(step.points).toBe(30);
    expect(step.justReachedTarget).toBe(false);
    state = step.state;

    // Q3: band 7 PERFECT -> combo 3, mult 1.75, chips 20 -> 35 pts (total 90 >= 90 -> FIRST REACH!)
    step = recordSessionAnswer(state, { judgement: 'PERFECT', bandDifficulty: 7 });
    expect(step.points).toBe(35);
    expect(step.state.totalScore).toBe(90);
    expect(step.justReachedTarget).toBe(true);
    expect(step.state.targetReached).toBe(true);
    state = step.state;

    // Q4: another PERFECT -> total 130, justReachedTarget MUST be false on subsequent steps
    step = recordSessionAnswer(state, { judgement: 'PERFECT', bandDifficulty: 7 });
    expect(step.justReachedTarget).toBe(false);
    expect(step.state.targetReached).toBe(true);
    expect(step.state.maxCombo).toBe(4);
    expect(step.state.counts.PERFECT).toBe(4);
  });

  it('resets combo and mult to 1.0 on MISS and NEAR while preserving maxCombo', () => {
    let state = createSessionScoreState(5, 500);
    state = recordSessionAnswer(state, { judgement: 'PERFECT', bandDifficulty: 6 }).state;
    state = recordSessionAnswer(state, { judgement: 'GREAT', bandDifficulty: 6 }).state;
    expect(state.combo).toBe(2);
    expect(state.maxCombo).toBe(2);

    const missStep = recordSessionAnswer(state, { judgement: 'MISS', bandDifficulty: 6 });
    expect(missStep.points).toBe(0);
    expect(missStep.mult).toBe(1.0);
    expect(missStep.state.combo).toBe(0);
    expect(missStep.state.maxCombo).toBe(2);

    const nearStep = recordSessionAnswer(missStep.state, { judgement: 'NEAR', bandDifficulty: 5 });
    expect(nearStep.points).toBe(3);
    expect(nearStep.mult).toBe(1.0);
    expect(nearStep.state.combo).toBe(0);
    expect(nearStep.state.counts.NEAR).toBe(1);
    expect(nearStep.state.counts.MISS).toBe(1);
  });
});
