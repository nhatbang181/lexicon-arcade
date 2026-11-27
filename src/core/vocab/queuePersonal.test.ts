import { describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import { createNewCard, type SRSCard } from '../srs/fsrsAdapter';
import {
  applyTinkhamGuard,
  buildPersonalStudyQueue,
  computePersonalNewLimit,
  hasRealAudioUrl,
  isCardNeedsRescue,
  resolvePersonalStudyStage,
} from './queuePersonal';
import type { PersonalVocabRecord } from './types';

const NOW = new Date('2026-11-27T10:00:00Z');
const DAY_MS = 86_400_000;

function makeRecord(overrides: Partial<PersonalVocabRecord> & { id: string; lemma: string }): PersonalVocabRecord {
  return {
    term: overrides.lemma,
    senseKey: `vault:${overrides.lemma}`,
    senseSource: 'vault',
    pos: ['v'],
    meaningVi: `nghĩa của ${overrides.lemma}`,
    tags: [],
    status: 'active',
    enrichStatus: 'ready',
    rescueCount: 0,
    exposures: 0,
    usedInOutputCount: 0,
    encounterCount: 1,
    captureOrigin: 'web_ctrl_k',
    createdAt: NOW.getTime() - 5 * DAY_MS,
    updatedAt: NOW.getTime() - 5 * DAY_MS,
    deletedAt: null,
    ...overrides,
  };
}

function makeDueCard(itemId: string, overrides: Partial<SRSCard> = {}): SRSCard {
  const base = createNewCard(itemId, 'recog', { now: NOW, source: 'personal_vocab' });
  return {
    ...base,
    state: State.Review,
    stability: 4,
    difficulty: 5,
    reps: 2,
    due: NOW.getTime() - 3_600_000,
    last_review: NOW.getTime() - 3 * DAY_MS,
    ...overrides,
  };
}

describe('TDD-5 · queuePersonal: van tự co 8/15, Recovery sync queue.ts, Tinkham Guard & Rescue', () => {
  it('defaults to 8/day, caps at 15/day, and formats banner strings accurately', () => {
    const def = computePersonalNewLimit({ duePersonal: 5, dueTotal: 10 });
    expect(def.baseLimit).toBe(8);
    expect(def.effectiveLimit).toBe(8);
    expect(def.remainingToday).toBe(8);
    expect(def.bannerTextVi).toBe('Hôm nay nhận thêm 8 từ nữa');

    const capped = computePersonalNewLimit({ baseLimit: 25, duePersonal: 5, dueTotal: 10, newDoneToday: 15 });
    expect(capped.baseLimit).toBe(15);
    expect(capped.effectiveLimit).toBe(15);
    expect(capped.remainingToday).toBe(0);
    expect(capped.bannerTextVi).toBe('Hôm nay đủ 15 từ rồi, mai nhận tiếp nha');
  });

  it('throttles to 3/day when duePersonal > 40 OR retention7d < 0.80', () => {
    const dueHeavy = computePersonalNewLimit({ baseLimit: 12, duePersonal: 41, dueTotal: 45 });
    expect(dueHeavy.effectiveLimit).toBe(3);
    expect(dueHeavy.throttled).toBe(true);
    expect(dueHeavy.reason).toBe('due_personal_overload');

    const lowRet = computePersonalNewLimit({
      baseLimit: 8,
      duePersonal: 10,
      dueTotal: 20,
      retention7d: 0.75,
    });
    expect(lowRet.effectiveLimit).toBe(3);
    expect(lowRet.throttled).toBe(true);
    expect(lowRet.reason).toBe('low_retention');
  });

  it('pauses new cards to 0 when queue.ts Recovery Mode triggers (dueTotal > 80, absence >= 3 && due > 50, or due > 150)', () => {
    expect(computePersonalNewLimit({ duePersonal: 5, dueTotal: 81 }).effectiveLimit).toBe(0);
    expect(
      computePersonalNewLimit({ duePersonal: 5, dueTotal: 51, absenceDays: 3 }).effectiveLimit,
    ).toBe(0);
    expect(computePersonalNewLimit({ duePersonal: 5, dueTotal: 151 }).effectiveLimit).toBe(0);
    expect(computePersonalNewLimit({ duePersonal: 5, dueTotal: 51, absenceDays: 2 }).effectiveLimit).toBe(8);
  });

  it('Tinkham Guard spaces synonymous / confusable State.New cards >= 2 days apart', () => {
    const recMitigate = makeRecord({
      id: 'pvocab:mitigate_111111',
      lemma: 'mitigate',
      synonyms: ['alleviate', 'lessen'],
    });
    const recAlleviate = makeRecord({
      id: 'pvocab:alleviate_222222',
      lemma: 'alleviate',
      synonyms: ['mitigate'],
    });
    const recResilient = makeRecord({
      id: 'pvocab:resilient_333333',
      lemma: 'resilient',
      synonyms: ['durable'],
    });

    const cardMit = createNewCard(recMitigate.id, 'recog', { now: NOW, source: 'personal_vocab' });
    const cardAll = createNewCard(recAlleviate.id, 'recog', { now: NOW, source: 'personal_vocab' });
    const cardRes = createNewCard(recResilient.id, 'recog', { now: NOW, source: 'personal_vocab' });

    // Same batch: mitigate & alleviate cannot both enter as State.New together
    const vocabMap = new Map([
      [recMitigate.id, recMitigate],
      [recAlleviate.id, recAlleviate],
      [recResilient.id, recResilient],
    ]);
    const guardBatch = applyTinkhamGuard({
      newCandidates: [cardMit, cardAll, cardRes],
      vocabById: vocabMap,
      recentlyOpenedRecords: [],
      limit: 5,
    });
    expect(guardBatch.selected.map((c) => c.itemId)).toEqual([recMitigate.id, recResilient.id]);
    expect(guardBatch.deferred.map((c) => c.itemId)).toEqual([recAlleviate.id]);

    // Opened 1 day ago (< 2 days): alleviate is still deferred; at 3 days ago (>= 2 days): allowed!
    const recent1d = new Map([[recMitigate.id, NOW.getTime() - 1 * DAY_MS]]);
    const q1d = buildPersonalStudyQueue({
      now: NOW,
      allCards: [cardAll, cardRes],
      personalVocab: [recMitigate, recAlleviate, recResilient],
      recentNewOpenedAtByItemId: recent1d,
    });
    // Note: recentNewOpenedAtByItemId applies when recMitigate also has a card in allCards
    const mitReviewedCard = makeDueCard(recMitigate.id, {
      due: NOW.getTime() + 5 * DAY_MS,
      reps: 1,
      last_review: NOW.getTime() - 1 * DAY_MS,
    });
    const q1dWithMit = buildPersonalStudyQueue({
      now: NOW,
      allCards: [mitReviewedCard, cardAll, cardRes],
      personalVocab: [recMitigate, recAlleviate, recResilient],
      recentNewOpenedAtByItemId: recent1d,
    });
    expect(q1dWithMit.queue.map((i) => i.record.id)).toEqual([recResilient.id]);
    expect(q1dWithMit.deferredByTinkhamCount).toBe(1);

    const recent3d = new Map([[recMitigate.id, NOW.getTime() - 3 * DAY_MS]]);
    const mitReviewed3d = makeDueCard(recMitigate.id, {
      due: NOW.getTime() + 5 * DAY_MS,
      reps: 1,
      last_review: NOW.getTime() - 3 * DAY_MS,
    });
    const q3dWithMit = buildPersonalStudyQueue({
      now: NOW,
      allCards: [mitReviewed3d, cardAll, cardRes],
      personalVocab: [recMitigate, recAlleviate, recResilient],
      recentNewOpenedAtByItemId: recent3d,
    });
    expect(q3dWithMit.queue.map((i) => i.record.id)).toEqual([recAlleviate.id, recResilient.id]);
    expect(q1d.queue.length).toBeGreaterThan(0);
  });

  it('flags needsRescue when lapses >= 3 and blocks listen_spell without real MP3 (BV-06)', () => {
    expect(isCardNeedsRescue({ lapses: 2 })).toBe(false);
    expect(isCardNeedsRescue({ lapses: 3 })).toBe(true);

    expect(hasRealAudioUrl('/api/vocab/media/audio/mitigate-us.mp3')).toBe(true);
    expect(hasRealAudioUrl('')).toBe(false);

    expect(resolvePersonalStudyStage({ stability: 11 }, { audioUsUrl: undefined }).stage).toBe(
      'recall_cloze',
    );
    expect(
      resolvePersonalStudyStage({ stability: 11 }, { audioUsUrl: '/api/vocab/media/audio/mitigate-us.mp3' })
        .stage,
    ).toBe('listen_spell');
  });
});
