import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ErrorBoss } from '../../core/boss/engine';
import { BossAvatar } from './BossAvatar';
import {
  buildArenaPlan,
  buildWeaponRuleOptions,
  compactWeaponRuleVi,
  computeRound2Damage,
  deriveFixReplacement,
  evaluateRound3Rewrite,
  ROUND1_COUNT,
  ROUND2_COUNT,
  ROUND3_COUNT,
  tokenizeSentenceForTap,
} from './engine';
import type { BossBaitItem } from './n1Loader';

const MOCK_BAITS: BossBaitItem[] = Array.from({ length: 14 }, (_, i) => ({
  id: `bait:${i + 1}`,
  code: 'ART-ZERO-UNCOUNT',
  bossFamily: 'ART',
  wrongSentence: `Advisers should give students a practical advice on topic ${i + 1}.`,
  errorSpan: 'a practical advice',
  clueChoices: ['a practical advice', 'practical advice', 'No change needed'],
  fixedSentences: [`Advisers should give students practical advice on topic ${i + 1}.`],
  explainVi: "'advice' là danh từ không đếm được nên bỏ 'a'.",
}));

const MOCK_BOSS: ErrorBoss = {
  code: 'ART-ZERO-UNCOUNT',
  family: 'ART',
  status: 'active',
  hp: 100,
  maxHp: 100,
  cleanOutputStreak: 0,
  occurrenceCount: 3,
  recentQuotes: ['Governments should provide a useful information to citizens.'],
  source: 'output',
  createdAt: 1000,
  updatedAt: 1000,
};

describe('N1 Error Boss engine & BossAvatar', () => {
  it('tokenizes sentences cleanly and flags overlapping errorSpan tokens without leaking boundaries', () => {
    const tokens = tokenizeSentenceForTap(
      'Career advisers should give students a practical advice before graduation.',
      'a practical advice',
    );
    const flagged = tokens.filter((t) => t.isErrorToken).map((t) => t.text);
    expect(flagged).toEqual(['a', 'practical', 'advice']);
    expect(tokens.length).toBe(10);
  });

  it('derives corrected replacement phrase from wrongSentence and fixedSentence', () => {
    const rep = deriveFixReplacement(
      'Career advisers should give students a practical advice before graduation.',
      'a practical advice',
      'Career advisers should give students practical advice before graduation.',
    );
    expect(rep).toBe('practical advice');
  });

  it('builds 3 weapon rule options with 1 exact rule (<= 20 words) and 2 distractors', () => {
    const weapons = buildWeaponRuleOptions('ART-ZERO-UNCOUNT', 'seed-1');
    expect(weapons).toHaveLength(3);
    expect(weapons.filter((w) => w.isCorrectRule)).toHaveLength(1);
    for (const w of weapons) {
      expect(w.ruleVi.split(/\s+/).length).toBeLessThanOrEqual(20);
    }
    expect(compactWeaponRuleVi('one '.repeat(25)).split(/\s+/).length).toBeLessThanOrEqual(20);
  });

  it('builds 3-round arena (6+5+3) and prioritizes user real error quotes in Round 3', () => {
    const plan = buildArenaPlan(MOCK_BOSS, MOCK_BAITS);
    expect(plan.round1).toHaveLength(ROUND1_COUNT);
    expect(plan.round2).toHaveLength(ROUND2_COUNT);
    expect(plan.round3).toHaveLength(ROUND3_COUNT);
    expect(plan.round3[0].source).toBe('user_quote');
    expect(plan.round3[0].wrongSentence).toBe(MOCK_BOSS.recentQuotes[0]);
    expect(plan.round3[1].source).toBe('bait');
  });

  it('awards extra damage in Round 2 when both fix and rule weapon are correct', () => {
    expect(computeRound2Damage(false, true)).toBe(0);
    const base = computeRound2Damage(true, false);
    const crit = computeRound2Damage(true, true);
    expect(base).toBeGreaterThan(0);
    expect(crit).toBeGreaterThan(base);
  });

  it('evaluates Round 3 rewrite rejecting unchanged text, leftover errorSpan, and surface typos', () => {
    const plan = buildArenaPlan(MOCK_BOSS, MOCK_BAITS);
    const baitQ = plan.round3[1];

    const unchanged = evaluateRound3Rewrite(baitQ.wrongSentence, baitQ);
    expect(unchanged.passed).toBe(false);

    const surfaceBad = evaluateRound3Rewrite(
      baitQ.fixedSentences[0].replace('Advisers', 'advisers') + '  an university',
      baitQ,
    );
    expect(surfaceBad.passed).toBe(false);
    expect(surfaceBad.surfaceReport.issues.length).toBeGreaterThan(0);

    const exactGood = evaluateRound3Rewrite(baitQ.fixedSentences[0], baitQ);
    expect(exactGood.passed).toBe(true);

    // User real quote rewrite passes when genuinely edited and surface-clean
    const userGood = evaluateRound3Rewrite(
      'Governments should provide useful information to citizens.',
      plan.round3[0],
    );
    expect(userGood.passed).toBe(true);
  });

  it('renders BossAvatar SVG cleanly for all 5 families and 3 statuses', () => {
    const families = ['ART', 'TENSE_SVA', 'PREP_COL', 'MORPH', 'SYN_AWK'] as const;
    const statuses = ['active', 'stunned', 'defeated'] as const;
    for (const fam of families) {
      for (const st of statuses) {
        const { unmount } = render(<BossAvatar family={fam} status={st} size={80} />);
        expect(screen.getByTestId(`boss-avatar-${fam.toLowerCase()}`)).toBeTruthy();
        unmount();
      }
    }
  });

  it('rejects Round 3 rewrite when faulty errorSpan still remains verbatim', () => {
    const plan = buildArenaPlan(MOCK_BOSS, MOCK_BAITS);
    const baitQ = plan.round3[1];
    const stillWrong = evaluateRound3Rewrite(
      `${baitQ.wrongSentence} Really.`,
      baitQ,
    );
    expect(stillWrong.passed).toBe(false);
    expect(stillWrong.feedbackVi).toContain(baitQ.errorSpan);
  });

  it('falls back to same-family baits when a Boss code has fewer than 6 exact baits', () => {
    const sparseBoss: ErrorBoss = { ...MOCK_BOSS, code: 'ART-SUPERLATIVE', recentQuotes: [] };
    const plan = buildArenaPlan(sparseBoss, MOCK_BAITS);
    expect(plan.round1).toHaveLength(ROUND1_COUNT);
    expect(plan.round2).toHaveLength(ROUND2_COUNT);
    expect(plan.round3).toHaveLength(ROUND3_COUNT);
  });
});
