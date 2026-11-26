import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import type { ActiveBossSummary } from '../../core/boss';
import { createNewCard, type SRSCard } from '../../core/srs/fsrsAdapter';
import { V1_FIXTURE_CONTENT } from '../../test/fixtures/v1_fixtures';
import {
  buildPromptForCard,
  checkV1MinorTypoRetry,
  computeStabilityVaultDistribution,
  createV1Run,
  getActiveNode,
  muteActiveCardDayZero,
} from './engine';

const FIXED_NOW = new Date('2026-11-26T09:00:00Z');

function makeCardWithStability(
  itemId: string,
  stability: number,
  overrides: Partial<SRSCard> = {},
): SRSCard {
  const base = createNewCard(itemId, 'recog', { now: FIXED_NOW, unlocked: true });
  return {
    ...base,
    state: State.Review,
    stability,
    difficulty: 5,
    elapsed_days: 3,
    scheduled_days: Math.max(1, Math.round(stability)),
    reps: 3,
    last_review: FIXED_NOW.getTime() - 3 * 86_400_000,
    due: FIXED_NOW.getTime() - 3_600_000,
    ...overrides,
  };
}

describe('V1 Đợt 4.1A: Mute Day 0, Minor Typo Retry, Stability Vault & Live Boss', () => {
  it('1. muteActiveCardDayZero mutes Day-0 intro/new card, keeps combo, writes 0 FSRS reviews, and advances immediately', () => {
    const newCard = createNewCard('vocab:ubiquitous', 'recog', { now: FIXED_NOW, unlocked: true });
    const dueCard = makeCardWithStability('vocab:curriculum', 10);

    const run = createV1Run({
      cards: [newCard, dueCard],
      content: V1_FIXTURE_CONTENT,
      now: FIXED_NOW,
    });
    const introIdx = run.nodes.findIndex((n) => n.itemId === 'vocab:ubiquitous');
    expect(introIdx).toBeGreaterThanOrEqual(0);

    const atIntro = { ...run, currentIndex: introIdx, combo: 4 };
    const afterMute = muteActiveCardDayZero(atIntro, FIXED_NOW);

    expect(afterMute.updatedCards[newCard.id]?.muted).toBe(true);
    expect(afterMute.allCardsSnapshot[newCard.id]?.muted).toBe(true);
    expect(afterMute.combo).toBe(4);
    expect(afterMute.reviews.length).toBe(0);
    expect(afterMute.bossCandidateCards.some((c) => c.id === newCard.id)).toBe(false);
    expect(afterMute.events.some((e) => e.type === 'card_muted_day_zero')).toBe(true);

    // Already-reviewed card (reps > 0) cannot be muted via Day-0 button
    const atReviewed = createV1Run({
      cards: [dueCard],
      content: V1_FIXTURE_CONTENT,
      now: FIXED_NOW,
    });
    const activeReviewed = getActiveNode(atReviewed);
    expect(activeReviewed?.card.reps).toBeGreaterThan(0);
    const unchanged = muteActiveCardDayZero(atReviewed, FIXED_NOW);
    expect(unchanged.updatedCards[dueCard.id]?.muted).toBeUndefined();
  });

  it('2. checkV1MinorTypoRetry catches d=1 keyboard slips without penalizing, but blocks -s/-ed/negation/exam', () => {
    const recallPrompt = buildPromptForCard('vocab:curriculum', 'recall_meaning', V1_FIXTURE_CONTENT, 5)!;
    const clozePrompt = buildPromptForCard('vocab:mitigate', 'recall_cloze', V1_FIXTURE_CONTENT, 5)!;
    const spellPrompt = buildPromptForCard('vocab:accommodate', 'listen_spell', V1_FIXTURE_CONTENT, 5)!;

    // 1-char typo -> retry amber
    const r1 = checkV1MinorTypoRetry(recallPrompt, 'curiculum');
    expect(r1.isMinorTypoRetry).toBe(true);
    expect(r1.messageVi).toContain('Trượt phím nhẹ');

    const r2 = checkV1MinorTypoRetry(clozePrompt, 'mitigte');
    expect(r2.isMinorTypoRetry).toBe(true);

    const r3 = checkV1MinorTypoRetry(spellPrompt, 'accommodte');
    expect(r3.isMinorTypoRetry).toBe(true);

    // Exact answer -> not a retry
    expect(checkV1MinorTypoRetry(recallPrompt, 'curriculum').isMinorTypoRetry).toBe(false);

    // Exam mode -> disabled
    expect(checkV1MinorTypoRetry(recallPrompt, 'curiculum', { examMode: true }).isMinorTypoRetry).toBe(false);

    // Grammatical ending error (-s) -> blocked by grammatical shield!
    const endingPrompt = buildPromptForCard('vocab:curriculum', 'recall_meaning', V1_FIXTURE_CONTENT, 5)!;
    expect(checkV1MinorTypoRetry(endingPrompt, 'curriculums').isMinorTypoRetry).toBe(false);
  });

  it('3. computeStabilityVaultDistribution buckets unlocked non-muted cards into all 5 tiers accurately', () => {
    const cards: SRSCard[] = [
      makeCardWithStability('vocab:a', 1), // seed (< 3)
      makeCardWithStability('vocab:b', 7), // rooting (3-14)
      makeCardWithStability('vocab:c', 30), // steady (15-45)
      makeCardWithStability('vocab:d', 80), // fluent (46-120)
      makeCardWithStability('vocab:e', 180), // diamond (> 120)
      makeCardWithStability('vocab:f', 150, { muted: true }), // excluded!
    ];
    const dist = computeStabilityVaultDistribution(cards);
    expect(dist.total).toBe(5);
    expect(dist.buckets.map((b) => [b.id, b.count])).toEqual([
      ['seed', 1],
      ['rooting', 1],
      ['steady', 1],
      ['fluent', 1],
      ['diamond', 1],
    ]);
  });

  it('4. createV1Run attaches activeErrorBoss and injects matching error bait cards into Boss phase', () => {
    const boss: ActiveBossSummary = {
      code: 'ART-MISSING-SG',
      family: 'ART',
      mascotNameVi: 'Mèo Mạo Từ',
      titleVi: 'Thiếu mạo từ trước danh từ đếm được số ít',
      ruleVi: 'Danh từ đếm được số ít luôn cần mạo từ.',
      status: 'active',
      hp: 80,
      cleanOutputStreak: 0,
    };
    const cards = [
      makeCardWithStability('vocab:curriculum', 4),
      makeCardWithStability('vocab:mitigate', 6),
    ];
    const run = createV1Run({
      cards,
      content: V1_FIXTURE_CONTENT,
      activeErrorBoss: boss,
      now: FIXED_NOW,
    });

    expect(run.activeErrorBoss?.mascotNameVi).toBe('Mèo Mạo Từ');
    expect(run.bossCandidateCards.some((c) => c.face === 'err_fix' && c.itemId.startsWith('err:'))).toBe(true);
  });
});
