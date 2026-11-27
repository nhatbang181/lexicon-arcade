import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import { createNewCard, type SRSCard } from '../srs/fsrsAdapter';
import { db } from '../storage/db';
import { attemptRepo } from '../storage/repos/attemptRepo';
import { createDefaultProfile } from '../storage/repos/profileRepo';
import { readDailyMasteryXpEarnedInDb } from '../gamification/xp';
import {
  buildAudioWalkPlaylist,
  buildCollocationDrill,
  buildContrastiveDuel,
  buildSpeedFluencyPool,
  buildStoryWeaverPool,
  buildWordFamilyDrill,
  computeVocabStats,
  computeW1PersonalVocabTransfer,
  evaluateMicroOutput,
  evaluateStoryWeaver,
  GYM_MATURITY_STABILITY_DAYS,
  incrementVocabExposures,
  loadRealValveSignals,
  pickDailyGymSuggestion,
} from './gymEngines';
import type { PersonalVocabRecord } from './types';

function makeVocab(
  id: string,
  term: string,
  overrides: Partial<PersonalVocabRecord> = {},
): PersonalVocabRecord {
  const now = Date.now();
  return {
    id,
    term,
    lemma: term.toLowerCase(),
    senseKey: `vault:vocab:${term.toLowerCase()}`,
    senseSource: 'vault',
    pos: ['v'],
    ipaUs: `/ˈ${term.toLowerCase()}/`,
    meaningVi: `nghĩa của ${term}`,
    tags: [],
    status: 'active',
    enrichStatus: 'ready',
    rescueCount: 0,
    exposures: 0,
    usedInOutputCount: 0,
    encounterCount: 1,
    captureOrigin: 'web_ctrl_k',
    createdAt: now - 86_400_000,
    updatedAt: now - 86_400_000,
    deletedAt: null,
    ...overrides,
  };
}

function makeCard(
  itemId: string,
  overrides: Partial<SRSCard> = {},
): SRSCard {
  const base = createNewCard(itemId, 'recog', { source: 'personal_vocab' });
  return {
    ...base,
    state: State.Review,
    reps: 4,
    stability: 25,
    due: Date.now() - 1000,
    ...overrides,
  };
}

describe('gymEngines · Maturity Gates, Zero-FSRS Exposure & W1 XP Cap', () => {
  beforeEach(async () => {
    await db.open();
    await Promise.all([
      db.personalVocab.clear(),
      db.cards.clear(),
      db.reviews.clear(),
      db.attempts.clear(),
      db.profile.clear(),
      db.kv.clear(),
    ]);
  });

  it('Speed Fluency & Contrastive Duel strictly enforce stability >= 21.0d (20.9d rejected, 21.0d accepted)', () => {
    const rec209 = makeVocab('pvocab:alleviate_111111', 'alleviate', {
      meaningVi: 'xoa dịu nỗi đau',
      confusables: ['mitigate'],
    });
    const rec210 = makeVocab('pvocab:mitigate_222222', 'mitigate', {
      meaningVi: 'giảm nhẹ tác hại',
      confusables: ['aggravate'],
    });
    const recVault = makeCard('vocab:resilient', {
      stability: 21.0,
      reps: 5,
    });
    const recVaultImmature = makeCard('vocab:fragile', {
      stability: 20.9,
      reps: 4,
    });

    const card209 = makeCard(rec209.id, { stability: 20.9, reps: 4 });
    const card210 = makeCard(rec210.id, { stability: 21.0, reps: 4 });

    // Speed 60s without vault toggle
    const speedPersonal = buildSpeedFluencyPool([rec209, rec210], [card209, card210, recVault, recVaultImmature]);
    expect(speedPersonal.minStabilityDays).toBe(GYM_MATURITY_STABILITY_DAYS);
    expect(speedPersonal.items.map((x) => x.term)).toEqual(['mitigate']);
    expect(speedPersonal.personalMatureCount).toBe(1);
    expect(speedPersonal.vaultMatureCount).toBe(0);

    // Speed 60s WITH vault toggle includes vocab:* >= 21.0d and rejects 20.9d
    const speedWithVault = buildSpeedFluencyPool(
      [rec209, rec210],
      [card209, card210, recVault, recVaultImmature],
      { includeVaultCards: true },
    );
    expect(speedWithVault.items.map((x) => x.id)).toEqual([rec210.id, 'vocab:resilient']);
    expect(speedWithVault.vaultMatureCount).toBe(1);

    // Contrastive Duel: 20.9d is rejected; 21.0d paired with external rival is accepted;
    // AND if a rival exists in personalVocab at 20.9d, Tinkham guard blocks pairing with it!
    const duels = buildContrastiveDuel([rec209, rec210], [card209, card210]);
    expect(duels.length).toBe(1);
    expect(duels[0].targetTerm).toBe('mitigate');
    expect(duels[0].rivalTerm).toBe('aggravate');
    expect(duels.some((d) => d.targetTerm === 'alleviate')).toBe(false);
  });

  it('Story Weaver strictly enforces >= 2 correct recalls (Barcroft guard: reps < 2 rejected)', () => {
    const rec0 = makeVocab('pvocab:zero_000000', 'zero');
    const rec1 = makeVocab('pvocab:one_111111', 'one');
    const rec2 = makeVocab('pvocab:two_222222', 'two');
    const rec2FailedReview = makeVocab('pvocab:fail_333333', 'fail');

    const card0 = makeCard(rec0.id, { state: State.New, reps: 0, stability: 0 });
    const card1 = makeCard(rec1.id, { state: State.Learning, reps: 1, stability: 1 });
    const card2 = makeCard(rec2.id, { state: State.Review, reps: 2, stability: 4 });
    const card2Fail = makeCard(rec2FailedReview.id, { state: State.Review, reps: 2, stability: 2 });

    const reviews = [
      { cardId: card2Fail.id, rating: 1 as const, correct: false, hintUsed: false, durationMs: 1200, ts: Date.now() - 2000, gameId: 'v1' as const },
      { cardId: card2Fail.id, rating: 3 as const, correct: true, hintUsed: false, durationMs: 1200, ts: Date.now() - 1000, gameId: 'v1' as const },
      { cardId: card2.id, rating: 3 as const, correct: true, hintUsed: false, durationMs: 1200, ts: Date.now() - 2000, gameId: 'v1' as const },
      { cardId: card2.id, rating: 3 as const, correct: true, hintUsed: false, durationMs: 1200, ts: Date.now() - 1000, gameId: 'v1' as const },
    ];

    const pool = buildStoryWeaverPool(
      [rec0, rec1, rec2, rec2FailedReview],
      [card0, card1, card2, card2Fail],
      reviews,
    );
    expect(pool.map((p) => p.record.term)).toEqual(['two']);
  });

  it('Audio Walk prioritizes real MP3 tracks for iOS <audio> and passive exposure NEVER writes FSRS cards/reviews', async () => {
    const recReal = makeVocab('pvocab:mitigate_111111', 'mitigate', {
      audioUsUrl: '/api/vocab/media/audio/mitigate-us.mp3',
      exposures: 2,
    });
    const recTts = makeVocab('pvocab:bolster_222222', 'bolster', {
      audioUsUrl: undefined,
      exposures: 0,
    });
    const cardReal = makeCard(recReal.id, { reps: 3, stability: 12 });
    const cardTts = makeCard(recTts.id, { reps: 1, stability: 2 });

    await db.personalVocab.bulkPut([recReal, recTts]);
    await db.cards.bulkPut([cardReal, cardTts]);

    const playlist = buildAudioWalkPlaylist([recTts, recReal], [cardReal, cardTts]);
    expect(playlist.tracks[0].term).toBe('mitigate');
    expect(playlist.tracks[0].hasRealAudio).toBe(true);
    expect(playlist.tracks[1].hasRealAudio).toBe(false);
    expect(playlist.realAudioCount).toBe(1);
    expect(playlist.ttsOnlyCount).toBe(1);

    // Passive exposure from Audio Walk / Speed 60s updates ONLY exposures, 0 touch to db.cards / db.reviews
    const beforeCard = await db.cards.get(cardReal.id);
    const updatedCount = await incrementVocabExposures([recReal.id, recTts.id], db);
    expect(updatedCount).toBe(2);

    const afterReal = await db.personalVocab.get(recReal.id);
    const afterTts = await db.personalVocab.get(recTts.id);
    const afterCard = await db.cards.get(cardReal.id);
    const reviewCount = await db.reviews.count();

    expect(afterReal?.exposures).toBe(3);
    expect(afterTts?.exposures).toBe(1);
    expect(afterCard).toEqual(beforeCard);
    expect(reviewCount).toBe(0);
  });

  it('Collocation drill, Word Family drill, Micro-Output & Story Weaver evaluation work end-to-end', () => {
    const rec = makeVocab('pvocab:mitigate_111111', 'mitigate', {
      meaningVi: 'giảm nhẹ tác hại',
      collocations: ['mitigate adverse effects', 'conduct research'],
      wordFamily: [
        { form: 'mitigate', pos: 'v' },
        { form: 'mitigation', pos: 'n' },
        { form: 'mitigating', pos: 'adj' },
      ],
      etymologyVi: 'Gốc Latin "mitis" (êm dịu) + "-igate" (làm cho).',
    });

    const colls = buildCollocationDrill([rec]);
    expect(colls.length).toBe(2);
    expect(colls[0].answerLead).toBe('mitigate');
    expect(colls[0].tailPhrase).toBe('adverse effects');
    expect(colls[1].trapWarningVi).toContain('conduct/carry out research');

    const wf = buildWordFamilyDrill([rec]);
    expect(wf.length).toBe(1);
    expect(wf[0].targetForm).toBe('mitigation');
    expect(wf[0].etymologyVi).toContain('mitis');

    const micro = evaluateMicroOutput(
      'Policymakers mitigated an university flood risk by upgrading drainage systems across coastal cities.',
      [rec],
    );
    expect(micro.matchedIds).toEqual([rec.id]);
    // Surface lint catches "an university"
    expect(micro.lintReport.issues.some((i) => i.kind === 'article_a_an')).toBe(true);

    const story = evaluateStoryWeaver(
      'Local authorities mitigated severe urban flooding over the past decade by investing heavily in permeable roads, retention ponds, and green parks. These practical policies protect vulnerable communities while keeping municipal infrastructure budgets sustainable for future generations living near rising coastal rivers.',
      [rec],
    );
    expect(story.wordCount).toBeGreaterThanOrEqual(40);
    expect(story.inIdealLengthRange).toBe(true);
    expect(story.passed).toBe(true);
    expect(story.feedbackPromptPacket).toContain('mitigate');
  });

  it('pickDailyGymSuggestion follows 4-tier priority using real user words', () => {
    const now = new Date();
    // Priority 1: >= 3 contrastive pairs with stability >= 21d
    const r1 = makeVocab('pvocab:mitigate_111111', 'mitigate', { confusables: ['alleviate'] });
    const r2 = makeVocab('pvocab:alleviate_222222', 'alleviate', { confusables: ['mitigate'] });
    const r3 = makeVocab('pvocab:affect_333333', 'affect', { confusables: ['effect'] });
    const r4 = makeVocab('pvocab:effect_444444', 'effect', { confusables: ['affect'] });
    const r5 = makeVocab('pvocab:emigrate_555555', 'emigrate', { confusables: ['immigrate'] });
    const r6 = makeVocab('pvocab:immigrate_666666', 'immigrate', { confusables: ['emigrate'] });
    const matureCards = [r1, r2, r3, r4, r5, r6].map((r) => makeCard(r.id, { stability: 22 }));

    const p1 = pickDailyGymSuggestion({ records: [r1, r2, r3, r4, r5, r6], cards: matureCards, now });
    expect(p1.mode).toBe('contrastive');
    expect(p1.reasonVi).toContain('mitigate');

    // Priority 2: >= 5 unused words with >= 2 recalls (stability < 21d so contrastive < 3)
    const storyRecs = Array.from({ length: 5 }, (_, i) =>
      makeVocab(`pvocab:word${i}_11111${i}`, `scholar${i}`, { usedInOutputCount: 0 }),
    );
    const storyCards = storyRecs.map((r) => makeCard(r.id, { stability: 5, reps: 2 }));
    const p2 = pickDailyGymSuggestion({ records: storyRecs, cards: storyCards, now });
    expect(p2.mode).toBe('story_weaver');
    expect(p2.reasonVi).toContain('scholar0');

    // Priority 3: >= 10 due cards on mobile (when usedInOutputCount >= 1 so story_weaver < 5)
    const dueRecs = Array.from({ length: 10 }, (_, i) =>
      makeVocab(`pvocab:due${i}_22222${i}`, `dueword${i}`, { usedInOutputCount: 1 }),
    );
    const dueCards = dueRecs.map((r) =>
      makeCard(r.id, { stability: 5, reps: 3, due: now.getTime() - 60_000 }),
    );
    const p3 = pickDailyGymSuggestion({
      records: dueRecs,
      cards: dueCards,
      isMobile: true,
      now,
    });
    expect(p3.mode).toBe('audio_walk');
    expect(p3.reasonVi).toContain('10');

    // Priority 4: fallback to collocation
    const colRec = makeVocab('pvocab:pose_999999', 'pose', {
      collocations: ['pose a threat'],
      usedInOutputCount: 1,
    });
    const p4 = pickDailyGymSuggestion({
      records: [colRec],
      cards: [makeCard(colRec.id, { stability: 5, reps: 1 })],
      isMobile: false,
      now,
    });
    expect(p4.mode).toBe('collocation');
    expect(p4.reasonVi).toContain('pose a threat');
  });

  it('W1 personal vocab transfer XP folds into attempt.xp ONCE without double-deducting the 400 XP/day cap', async () => {
    const chip = makeVocab('pvocab:mitigate_111111', 'mitigate', { priorityOutput: true });
    const transfer = computeW1PersonalVocabTransfer(
      'Public investment can mitigate climate risks effectively.',
      [chip],
    );
    expect(transfer.matchedRecords.map((r) => r.id)).toEqual([chip.id]);
    expect(transfer.bonusXpForAttempt).toBe(10);

    const now = Date.now();
    // Simulate W1 submitting attempt with transfer.bonusXpForAttempt folded into attempt.xp
    const prog = await attemptRepo.saveProgress(
      {
        attempt: {
          gameId: 'w1',
          mode: 'training',
          startedAt: now - 60_000,
          endedAt: now,
          score: 1,
          total: 1,
          xp: 0,
          items: [{ itemId: 't2-1', correct: true }],
        },
      },
      db,
    );
    await attemptRepo.finalize(
      prog.attemptId,
      {
        attempt: {
          gameId: 'w1',
          mode: 'training',
          startedAt: now - 60_000,
          endedAt: now,
          score: 1,
          total: 1,
          xp: transfer.bonusXpForAttempt,
          items: [{ itemId: 't2-1', correct: true }],
        },
      },
      db,
    );

    const ledger = await readDailyMasteryXpEarnedInDb(db, now);
    const profile = await db.profile.get('me');
    // Deducted ONCE from daily 400 XP cap (10, NOT 20)
    expect(ledger.earned).toBe(10);
    expect(profile?.xp).toBe(10);
  });

  it('loadRealValveSignals reads real retention7d & absenceDays from Dexie and computeVocabStats summarizes tiers', async () => {
    const now = new Date('2026-11-28T10:00:00');
    const r1 = makeVocab('pvocab:alpha_111111', 'alpha', { usedInOutputCount: 1, exposures: 4 });
    const r2 = makeVocab('pvocab:beta_222222', 'beta', { usedInOutputCount: 0, exposures: 2 });
    const c1 = makeCard(r1.id, { stability: 25, reps: 5, due: now.getTime() + 1000 });
    const c2 = makeCard(r2.id, { state: State.New, stability: 0, reps: 0 });

    await db.reviews.bulkAdd([
      { cardId: c1.id, rating: 3, correct: true, hintUsed: false, durationMs: 900, ts: now.getTime() - 86_400_000, gameId: 'v1' },
      { cardId: c1.id, rating: 3, correct: true, hintUsed: false, durationMs: 900, ts: now.getTime() - 2 * 86_400_000, gameId: 'v1' },
      { cardId: c1.id, rating: 1, correct: false, hintUsed: false, durationMs: 900, ts: now.getTime() - 3 * 86_400_000, gameId: 'v1' },
    ]);
    const defaultProfile = createDefaultProfile(now.getTime() - 10 * 86_400_000);
    await db.profile.put({
      ...defaultProfile,
      xp: 100,
      streak: { ...defaultProfile.streak, count: 2, longest: 2, lastActiveDay: '2026-11-24' },
    });

    const signals = await loadRealValveSignals(now, db);
    expect(signals.retention7d).toBeCloseTo(2 / 3, 5);
    expect(signals.absenceDays).toBe(4);

    const allReviews = await db.reviews.toArray();
    const stats = computeVocabStats([r1, r2], [c1, c2], allReviews, now);
    expect(stats.totalActive).toBe(2);
    expect(stats.activeTransferCount).toBe(1);
    expect(stats.activeTransferRate).toBe(0.5);
    expect(stats.retention7d).toBeCloseTo(2 / 3, 5);
    expect(stats.forecast7d).toHaveLength(7);
    expect(stats.stabilityTiers.find((t) => t.id === 'deep')?.count).toBe(1);
    expect(stats.stabilityTiers.find((t) => t.id === 'new')?.count).toBe(1);
  });
});
