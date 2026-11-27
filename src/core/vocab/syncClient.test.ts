import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { State } from 'ts-fsrs';
import { createNewCard, type SRSCard } from '../srs/fsrsAdapter';
import { LexiconV3DB } from '../storage/db';
import {
  createShardLoader,
  LEX_INDEX_CACHE_ID,
  type ColumnarLexIndex,
  type VaultLexItem,
} from '../storage/shardLoader';
import {
  lookupContextualTerm,
  mergeSrsCard,
  syncPersonalVocab,
  VOCAB_SYNC_SEQ_KV_KEY,
} from './syncClient';
import type { PersonalVocabRecord, VocabSyncResponse } from './types';

const NOW = new Date('2026-11-27T10:00:00Z');

function makeCard(overrides: Partial<SRSCard>): SRSCard {
  return {
    ...createNewCard('pvocab:mitigate_111111', 'recog', { now: NOW, source: 'personal_vocab' }),
    ...overrides,
  };
}

describe('TDD-6 · syncClient: mergeSrsCard, softDelete sync, server_seq & Vault Tier 0 lookup', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    testDb = new LexiconV3DB(`SyncClientTest_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    await testDb.open();
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('mergeSrsCard never regresses reps or last_review', () => {
    const localHigherReps = makeCard({ reps: 5, last_review: 1000, state: State.Review });
    const remoteLowerReps = makeCard({ reps: 3, last_review: 9999, state: State.Review });
    expect(mergeSrsCard(localHigherReps, remoteLowerReps).reps).toBe(5);
    expect(mergeSrsCard(remoteLowerReps, localHigherReps).reps).toBe(5);

    const localOlderReview = makeCard({ reps: 4, last_review: 2000, state: State.Review });
    const remoteNewerReview = makeCard({ reps: 4, last_review: 5000, state: State.Review });
    expect(mergeSrsCard(localOlderReview, remoteNewerReview).last_review).toBe(5000);
    expect(mergeSrsCard(remoteNewerReview, localOlderReview).last_review).toBe(5000);
  });

  it('syncPersonalVocab advances sinceSeq monotonically, respects deletedAt tombstone, and preserves higher reps', async () => {
    const localDeleted: PersonalVocabRecord = {
      id: 'pvocab:mitigate_aaaaaa',
      term: 'mitigate',
      lemma: 'mitigate',
      senseKey: 'vault:vocab:mitigate',
      senseSource: 'vault',
      pos: ['v'],
      meaningVi: 'giảm nhẹ',
      tags: [],
      status: 'active',
      enrichStatus: 'ready',
      rescueCount: 0,
      exposures: 0,
      usedInOutputCount: 0,
      encounterCount: 1,
      captureOrigin: 'web_ctrl_k',
      createdAt: 1000,
      updatedAt: 5000,
      deletedAt: 5000,
    };
    const localCard = makeCard({
      id: 'pvocab:mitigate_aaaaaa#recog',
      itemId: 'pvocab:mitigate_aaaaaa',
      reps: 6,
      last_review: 4500,
      state: State.Review,
    });
    await testDb.personalVocab.put(localDeleted);
    await testDb.cards.put(localCard);

    const mockResp: VocabSyncResponse = {
      latestSeq: 42,
      vocabChanges: [
        // Stale non-deleted version from another device must NOT resurrect local softDelete
        {
          serverSeq: 41,
          record: { ...localDeleted, updatedAt: 4000, deletedAt: null },
        },
        // New record from another device
        {
          serverSeq: 42,
          record: {
            ...localDeleted,
            id: 'pvocab:ubiquitous_bbbbbb',
            term: 'ubiquitous',
            lemma: 'ubiquitous',
            senseKey: 'vault:vocab:ubiquitous',
            meaningVi: 'phổ biến khắp nơi',
            updatedAt: 6000,
            deletedAt: null,
          },
        },
      ],
      cardChanges: [
        {
          cardId: localCard.id,
          itemId: localCard.itemId,
          serverSeq: 42,
          payload: makeCard({
            id: localCard.id,
            itemId: localCard.itemId,
            reps: 2,
            last_review: 9000,
            state: State.Review,
          }) as unknown as Record<string, unknown>,
        },
      ],
    };

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => mockResp,
    })) as unknown as typeof fetch;

    const result = await syncPersonalVocab({
      database: testDb,
      fetchImpl: fetchMock,
      now: 7000,
    });

    expect(result.offline).toBe(false);
    expect(result.latestSeq).toBe(42);
    expect((await testDb.kv.get(VOCAB_SYNC_SEQ_KV_KEY))?.value).toBe(42);
    // Deleted record stays deleted
    expect((await testDb.personalVocab.get('pvocab:mitigate_aaaaaa'))?.deletedAt).toBe(5000);
    // Remote new record applied
    expect((await testDb.personalVocab.get('pvocab:ubiquitous_bbbbbb'))?.meaningVi).toBe(
      'phổ biến khắp nơi',
    );
    // Higher reps card preserved
    expect((await testDb.cards.get(localCard.id))?.reps).toBe(6);
  });

  it('lookupContextualTerm hits client Vault Tier 0 via shardLoader before calling /api/vocab/lookup', async () => {
    const idx: ColumnarLexIndex = {
      version: '2.0',
      totalCount: 1,
      shardSize: 250,
      posLegend: ['v'],
      cefrLegend: ['C1'],
      tagLegend: ['awl'],
      ids: ['vocab:mitigate'],
      headwords: ['mitigate'],
      pos: [0],
      cefr: [0],
      tagsBitmask: [1],
      shardIdx: [0],
    };
    const shard0: VaultLexItem[] = [
      {
        id: 'vocab:mitigate',
        headword: 'mitigate',
        pos: 'v',
        ipaUs: '/ˈmɪt̬.ə.ɡeɪt/',
        cefr: 'C1',
        meaningVi: 'giảm nhẹ tác hại',
        definitionEn: 'to make something less harmful or severe',
        examples: [{ en: 'Policies help mitigate climate risks.' }],
        shardId: 'lex-shard-000',
        media: { audioUs: '/vault/audio/mitigate-us.mp3' },
      },
    ];
    await testDb.shardCache.bulkPut([
      { id: LEX_INDEX_CACHE_ID, domain: 'index', payload: idx, updatedAt: Date.now() },
      { id: 'lex-shard-000', domain: 'lex', payload: shard0, updatedAt: Date.now() },
    ]);

    const loader = createShardLoader({ database: testDb });
    const fetchMock = vi.fn();

    const res = await lookupContextualTerm(
      { term: 'mitigate' },
      { shardLoader: loader, fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(res.providerUsed).toBe('vault');
    expect(res.ipaUs).toBe('/ˈmɪt̬.ə.ɡeɪt/');
    expect(res.senses[0].senseKey).toBe('vault:vocab:mitigate');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
