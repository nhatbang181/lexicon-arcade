import { describe, expect, it } from 'vitest';
import { createNewCard } from '../srs/fsrsAdapter';
import { computeKnownWordCoverage } from '../../games/n4-input-garden/engine';
import type { N4Article } from '../../games/n4-input-garden/n4Loader';
import type { PersonalVocabRecord } from './types';

describe('TDD-8 · N4 computeKnownWordCoverage recognizes pvocab:* lemma via personalVocab map', () => {
  const sampleArticle: N4Article = {
    id: 'n4-test-1',
    title: 'Mitigating Urban Risks',
    source: 'IceElse',
    topic: 'environment',
    wordCount: 30,
    estimatedReadMin: 1,
    coverageByBand: { b60: 0.72, b65: 0.78, b70: 0.85, b75: 0.9, b80: 0.95 },
    paragraphs: [
      {
        label: 'A',
        text: 'Cities mitigate flood hazards through resilient infrastructure and pragmatic sanctions.',
      },
    ],
    comprehensionQuestions: [],
    seedChunks: [],
    syntacticCards: [],
  };

  it('maps pvocab:<lemmaSlug>_<senseHash6> to record.lemma accurately instead of raw hash split', () => {
    const pvMap = new Map<string, PersonalVocabRecord>([
      [
        'pvocab:mitigate_a1b2c3',
        {
          id: 'pvocab:mitigate_a1b2c3',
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
          updatedAt: 1000,
          deletedAt: null,
        },
      ],
      [
        'pvocab:resilient_d4e5f6',
        {
          id: 'pvocab:resilient_d4e5f6',
          term: 'resilient',
          lemma: 'resilient',
          senseKey: 'vault:vocab:resilient',
          senseSource: 'vault',
          pos: ['adj'],
          meaningVi: 'kiên cường',
          tags: [],
          status: 'active',
          enrichStatus: 'ready',
          rescueCount: 0,
          exposures: 0,
          usedInOutputCount: 0,
          encounterCount: 1,
          captureOrigin: 'web_ctrl_k',
          createdAt: 1000,
          updatedAt: 1000,
          deletedAt: null,
        },
      ],
    ]);

    const cards = [
      { ...createNewCard('pvocab:mitigate_a1b2c3', 'recog', { source: 'personal_vocab' }), reps: 2 },
      { ...createNewCard('pvocab:resilient_d4e5f6', 'recog', { source: 'personal_vocab' }), reps: 3 },
    ];

    const baseline = computeKnownWordCoverage({
      article: sampleArticle,
      cards: [],
      userBandEstimate: 6.0,
    });
    const withPersonal = computeKnownWordCoverage({
      article: sampleArticle,
      cards,
      personalVocab: pvMap,
      userBandEstimate: 6.0,
    });

    expect(withPersonal.source).toBe('cards_plus_band');
    expect(withPersonal.coverageRatio).toBeGreaterThan(baseline.coverageRatio);
  });
});
