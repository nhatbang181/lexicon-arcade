import { describe, expect, it } from 'vitest';
import { evaluateJudgement, judgementToJuiceEvent } from './judgement';

describe('core/gamification/judgement', () => {
  it('maps first-attempt correct without hint to PERFECT -> answer.perfect', () => {
    expect(evaluateJudgement({ correct: true })).toEqual({
      judgement: 'PERFECT',
      event: 'answer.perfect',
    });
    expect(evaluateJudgement({ correct: true, attempt: 1, hintUsed: false })).toEqual({
      judgement: 'PERFECT',
      event: 'answer.perfect',
    });
  });

  it('maps first-attempt correct with hint to GREAT -> answer.great', () => {
    expect(evaluateJudgement({ correct: true, attempt: 1, hintUsed: true })).toEqual({
      judgement: 'GREAT',
      event: 'answer.great',
    });
    expect(evaluateJudgement({ correct: true, hintUsed: true })).toEqual({
      judgement: 'GREAT',
      event: 'answer.great',
    });
  });

  it('maps retry (attempt >= 2) correct to GOOD -> answer.good regardless of hint', () => {
    expect(evaluateJudgement({ correct: true, attempt: 2, hintUsed: false })).toEqual({
      judgement: 'GOOD',
      event: 'answer.good',
    });
    expect(evaluateJudgement({ correct: true, attempt: 3, hintUsed: true })).toEqual({
      judgement: 'GOOD',
      event: 'answer.good',
    });
  });

  it('maps incorrect with partial >= 0.5 to NEAR -> answer.near', () => {
    expect(evaluateJudgement({ correct: false, partial: 0.5 })).toEqual({
      judgement: 'NEAR',
      event: 'answer.near',
    });
    expect(evaluateJudgement({ correct: false, partial: 0.85 })).toEqual({
      judgement: 'NEAR',
      event: 'answer.near',
    });
  });

  it('maps incorrect without partial or partial < 0.5 to MISS -> answer.miss', () => {
    expect(evaluateJudgement({ correct: false })).toEqual({
      judgement: 'MISS',
      event: 'answer.miss',
    });
    expect(evaluateJudgement({ correct: false, partial: 0.49 })).toEqual({
      judgement: 'MISS',
      event: 'answer.miss',
    });
    expect(evaluateJudgement({ correct: false, partial: Number.NaN })).toEqual({
      judgement: 'MISS',
      event: 'answer.miss',
    });
  });

  it('INV-SK-06: never depends on response time, speed, or extra timing metadata', () => {
    const fast = evaluateJudgement({
      correct: true,
      attempt: 1,
      hintUsed: false,
      ...({ elapsedMs: 120, responseTimeMs: 100 } as Record<string, unknown>),
    });
    const slow = evaluateJudgement({
      correct: true,
      attempt: 1,
      hintUsed: false,
      ...({ elapsedMs: 95_000, responseTimeMs: 120_000 } as Record<string, unknown>),
    });
    expect(fast).toEqual(slow);
    expect(fast.judgement).toBe('PERFECT');
  });

  it('judgementToJuiceEvent maps all 5 judgements cleanly', () => {
    expect(judgementToJuiceEvent('PERFECT')).toBe('answer.perfect');
    expect(judgementToJuiceEvent('GREAT')).toBe('answer.great');
    expect(judgementToJuiceEvent('GOOD')).toBe('answer.good');
    expect(judgementToJuiceEvent('NEAR')).toBe('answer.near');
    expect(judgementToJuiceEvent('MISS')).toBe('answer.miss');
  });
});
