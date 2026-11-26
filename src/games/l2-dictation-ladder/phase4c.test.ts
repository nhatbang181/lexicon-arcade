import { describe, expect, it } from 'vitest';
import type { DictationItem } from '../../core/content/schemas';
import { DAILY_MASTERY_XP_CAP } from '../../core/gamification/xp';
import { L2_FIXTURES } from '../../test/fixtures/l2_fixtures';
import {
  advanceToNextSentence,
  computeL2Consistency,
  computeL2MasteryXpAward,
  computeLiveWordSlots,
  createL2Session,
  declineSpeedTierUp,
  evaluateDictogloss,
  evaluateRetypeFix,
  gradeDictationSentence,
  isPluralSError,
  recordNormalPlay,
  recordSlowPlay,
  setDictationInput,
  setL2MaskPercent,
  setL2WagerMode,
  setL2WrongRemedyChoice,
  startL2Session,
  submitCurrentSentence,
  summarizeL2Session,
} from './engine';

const makeItem = (overrides: Partial<DictationItem> = {}): DictationItem => ({
  ...L2_FIXTURES[0],
  ...overrides,
});

describe('Phase 4C · L2 Dictation Ladder Level-Max', () => {
  it('tracks plural_s errors alongside final_consonant without breaking existing counts', () => {
    expect(isPluralSError('students', 'student')).toBe(true);
    expect(isPluralSError('libraries', 'library')).toBe(true);
    expect(isPluralSError('applied', 'apply')).toBe(false);

    const item = makeItem({ text: 'Students applied for the past reports.' });
    const graded = gradeDictationSentence(item, 'Student apply for the pas report', {
      level: 4,
      playsUsed: 1,
      slowPlayUsed: false,
    });
    expect(graded.errorCounts.final_consonant).toBe(4);
    expect(graded.pluralSCount).toBe(2); // students->student, reports->report
    expect(graded.tokens.filter((t) => t.isPluralS)).toHaveLength(2);
  });

  it('implements listen-attempt wager (one_shot mastery vs safe 2-3 plays)', () => {
    const items = L2_FIXTURES.slice(0, 3);
    let s = startL2Session(createL2Session(items, 2, 1000), 1000);
    expect(s.wagerMode).toBe('one_shot');

    // Q1: 1 play, accurate -> wins one_shot wager
    s = recordNormalPlay(s);
    expect(s.wagerMode).toBe('one_shot');
    s = setDictationInput(s, items[0].text);
    s = submitCurrentSentence(s, 6000);
    expect(s.lastGraded?.wagerOutcome.mode).toBe('one_shot');
    expect(s.lastGraded?.wagerOutcome.won).toBe(true);
    expect(s.lastGraded?.wagerOutcome.scoreMultiplier).toBe(1.25);

    // Q2: requests 2nd play -> switches to safe mode automatically
    s = advanceToNextSentence(s, 7000);
    s = recordNormalPlay(s);
    s = recordNormalPlay(s);
    expect(s.wagerMode).toBe('safe');
    // Cannot switch back to one_shot after 2 plays
    s = setL2WagerMode(s, 'one_shot');
    expect(s.wagerMode).toBe('safe');
    s = setDictationInput(s, items[1].text);
    s = submitCurrentSentence(s, 14000);
    expect(s.lastGraded?.wagerOutcome.mode).toBe('safe');
    expect(s.lastGraded?.wagerOutcome.won).toBe(false);

    // Q3: slow play also forces safe mode
    s = advanceToNextSentence(s, 15000);
    s = recordSlowPlay(s);
    expect(s.wagerMode).toBe('safe');
  });

  it('allows declining automatic speed-tier upgrade after 3 consecutive correct answers', () => {
    const items = L2_FIXTURES.slice(0, 4);
    let s = startL2Session(createL2Session(items, 1, 1000), 1000);
    for (let i = 0; i < 3; i++) {
      s = setDictationInput(s, items[i].text);
      s = submitCurrentSentence(s, 2000 + i * 2000);
      if (i < 2) s = advanceToNextSentence(s, 2500 + i * 2000);
    }
    expect(s.justLeveledUpTier).toBe(true);
    expect(s.speedTierIndex).toBe(1);

    s = declineSpeedTierUp(s);
    expect(s.justLeveledUpTier).toBe(false);
    expect(s.speedTierIndex).toBe(0);
    expect(s.manualSpeedOverride).toBe(true);
    expect(s.tierUpsCount).toBe(0);
  });

  it('computes E1 live word-snap slots across 25/50/75/100% mask tiers without red mid-word penalty', () => {
    const ref = 'The library opens at nine every morning.';
    const partial = 'The library ope';
    const slots100 = computeLiveWordSlots(ref, partial, 100);
    expect(slots100[0].snapped).toBe(true);
    expect(slots100[1].snapped).toBe(true);
    expect(slots100[2].snapped).toBe(false);
    expect(slots100[2].typedSoFar).toBe('ope');

    const slots25 = computeLiveWordSlots(ref, '', 25);
    expect(slots25.some((sl) => sl.revealed)).toBe(true);

    let s = createL2Session(L2_FIXTURES.slice(0, 3), 2);
    s = setL2MaskPercent(s, 50);
    expect(s.maskPercent).toBe(50);
  });

  it('supports choosing Shadow or Retype for wrong sentences and evaluates Dictogloss (L5+)', () => {
    const item = makeItem({ text: 'Urban planners balance transport costs carefully.' });
    let s = startL2Session(createL2Session([item], 5, 1000), 1000);
    s = setDictationInput(s, 'wrong words');
    s = submitCurrentSentence(s, 5000);

    s = setL2WrongRemedyChoice(s, 'shadow');
    expect(s.wrongRemedyChoice).toBe('shadow');
    s = setL2WrongRemedyChoice(s, 'retype');
    expect(s.wrongRemedyChoice).toBe('retype');

    expect(evaluateRetypeFix(item.text, item.text).passed).toBe(true);
    expect(evaluateRetypeFix(item.text, 'Urban planners').passed).toBe(false);

    const dicto = evaluateDictogloss(
      'Renewable energy policies significantly reduce coastal carbon emissions.',
      'Renewable energy policies reduce coastal emissions.',
    );
    expect(dicto.coveragePct).toBeGreaterThanOrEqual(70);
    expect(dicto.matchedKeywords).toContain('renewable');
    expect(dicto.matchedKeywords).toContain('emissions');
  });

  it('computes Monkeytype-style consistency (CV) and includes it in L2SessionSummary', () => {
    const items = L2_FIXTURES.slice(0, 6);

    // Steady 100% session -> consistency 100%, CV = 0
    let steady = startL2Session(createL2Session(items, 2, 1000), 1000);
    for (let i = 0; i < 6; i++) {
      steady = setDictationInput(steady, items[i].text);
      steady = submitCurrentSentence(steady, 5000 + i * 5000);
      steady = advanceToNextSentence(steady, 5500 + i * 5000);
    }
    const steadySummary = summarizeL2Session(steady);
    expect(steadySummary.consistency.consistencyPct).toBe(100);
    expect(steadySummary.consistency.cv).toBe(0);
    expect(steadySummary.consistency.series).toHaveLength(6);
    expect(steadySummary.oneShotWins).toBe(6);

    // Fluctuating session (100% / 0% alternating) -> low consistency, CV ~ 1
    let swing = startL2Session(createL2Session(items, 2, 1000), 1000);
    for (let i = 0; i < 6; i++) {
      swing = setDictationInput(swing, i % 2 === 0 ? items[i].text : '');
      swing = submitCurrentSentence(swing, 5000 + i * 5000);
      swing = advanceToNextSentence(swing, 5500 + i * 5000);
    }
    const swingCons = computeL2Consistency(swing.results);
    expect(swingCons.cv).toBeGreaterThan(0.5);
    expect(swingCons.consistencyPct).toBeLessThan(50);

    // Mastery XP respects daily cap & retry=0 (INV-PED-04)
    const masteryOk = computeL2MasteryXpAward(steady, 0);
    expect(masteryOk.awardedXp).toBe(40); // lr_time_tier_unlock (combo does not multiply!)
    const masteryCapped = computeL2MasteryXpAward(steady, DAILY_MASTERY_XP_CAP);
    expect(masteryCapped.awardedXp).toBe(0);
    const masteryRetry = computeL2MasteryXpAward({ ...steady, isRetry: true }, 0);
    expect(masteryRetry.awardedXp).toBe(0);
  });
});
