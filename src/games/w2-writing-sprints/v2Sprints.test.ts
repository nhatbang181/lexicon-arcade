import { describe, expect, it } from 'vitest';
import { SPRINT_CATALOG } from './engine';
import {
  buildSpecificityLadder4Rungs,
  evaluateFreewriteSession,
  isV2SprintType,
  scoreExaminerRating,
  scoreNoLinkerResponse,
  scoreSpecificityOrder,
  scoreUpgrade5Response,
  type ExaminerAnchorItem,
  type NoLinkerItem,
  type SpecificityItem,
  type Upgrade5Item,
} from './v2Sprints';

const SAMPLE_UP5: Upgrade5Item = {
  id: 'w2up:001',
  sentence: 'Because schools use technology more, students learn faster.',
  technique: 'nominalisation',
  techniqueVi: 'Danh từ hóa cụm động từ',
  topic: 'education',
  upgradedRefs: [
    'The growing integration of classroom technology accelerates student learning.',
  ],
  whyVi: 'Nén thông tin thành cụm danh từ học thuật.',
};

const SAMPLE_SPEC: SpecificityItem = {
  id: 'spec:001',
  topic: 'education',
  rung1Vague: 'Schools should improve how they teach students.',
  rung2Specific: 'Integrating coding into secondary curricula builds analytical habits.',
  rung3ConcreteBand8:
    'Integrating coding into secondary curricula builds analytical habits. Estonia ProgeTiger embeds algorithmic thinking nationwide.',
  shiftNoteVi: 'Thêm cơ chế và ví dụ chương trình thực tế.',
  targetCollocations: ['computational thinking'],
};

const SAMPLE_NOLINK: NoLinkerItem = {
  id: 'nolink:001',
  topic: 'education',
  sentenceA: 'Many state schools struggle to recruit qualified physics teachers.',
  clunkySentenceB: 'Moreover, this makes students get lower grades in STEM subjects.',
  clunkyLinker: 'Moreover,',
  cohesiveSentenceB: 'This chronic staffing shortage directly depresses student attainment in STEM subjects.',
  technique: 'shell_noun',
  explainVi: 'Thay Moreover bằng danh từ vỏ bọc.',
};

const SAMPLE_ANCHOR: ExaminerAnchorItem = {
  id: 'anchor:1',
  topic: 'education',
  prompt: 'Economic progress vs other progress.',
  essay: 'Sample anchor essay text...',
  wordCount: 270,
  overallBand: 6.0,
  criteria: { TR: 6.5, CC: 6.0, LR: 5.5, GRA: 6.0 },
  evidenceQuotes: ['Sample quote'],
  capCriterion: 'LR',
  capReasonVi: 'Lặp từ vựng phổ thông.',
};

describe('W2 Writing Sprints v2 (5 new sprint types)', () => {
  it('registers all 10 sprints (5 existing + 5 new) in SPRINT_CATALOG', () => {
    expect(SPRINT_CATALOG).toHaveLength(10);
    const types = SPRINT_CATALOG.map((m) => m.type);
    expect(types).toEqual([
      'overview',
      'idea',
      'thesis',
      'cliche',
      'upgrade',
      'upgrade5',
      'specificity',
      'no_linker',
      'examiner',
      'freewrite',
    ]);
    expect(isV2SprintType('upgrade5')).toBe(true);
    expect(isV2SprintType('overview')).toBe(false);
  });

  it('scores Nâng câu 5 kỹ thuật accurately', () => {
    expect(scoreUpgrade5Response(SAMPLE_UP5.sentence, SAMPLE_UP5).stars).toBe(0);

    const good = scoreUpgrade5Response(
      'The wider integration of classroom technology accelerates student learning significantly.',
      SAMPLE_UP5,
    );
    expect(good.stars).toBe(3);
    expect(good.surfaceClean).toBe(true);
  });

  it('builds 4-rung Specificity Ladder and scores ordering + concrete rewrite', () => {
    const rungs = buildSpecificityLadder4Rungs(SAMPLE_SPEC);
    expect(rungs).toHaveLength(4);
    expect(rungs.map((r) => r.level)).toEqual([1, 2, 3, 4]);

    const perfect = scoreSpecificityOrder(
      [1, 2, 3, 4],
      'Integrating algorithmic coding courses across secondary schools equips teenagers with structured logic, as shown in Estonia.',
    );
    expect(perfect.stars).toBe(3);
    expect(perfect.orderCorrectCount).toBe(4);
  });

  it('scores Nối không từ nối and penalizes keeping mechanical linkers', () => {
    const keptLinker = scoreNoLinkerResponse(
      'Moreover, this shortage lowers student grades in STEM subjects.',
      SAMPLE_NOLINK,
    );
    expect(keptLinker.removedMechanicalLinker).toBe(false);
    expect(keptLinker.stars).toBe(1);

    const cohesive = scoreNoLinkerResponse(
      'This chronic staffing shortage directly depresses student attainment in STEM subjects.',
      SAMPLE_NOLINK,
    );
    expect(cohesive.removedMechanicalLinker).toBe(true);
    expect(cohesive.stars).toBe(3);
  });

  it('scores Tập làm Giám khảo with MAE, per-criterion tone, and cap criterion match', () => {
    const sharp = scoreExaminerRating(
      { TR: 6.5, CC: 6.0, LR: 6.0, GRA: 6.0, capCriterion: 'LR' },
      SAMPLE_ANCHOR,
    );
    expect(sharp.stars).toBe(3);
    expect(sharp.mae).toBeLessThanOrEqual(0.5);
    expect(sharp.capMatched).toBe(true);
    expect(sharp.deltas.every((d) => d.tone === 'correct')).toBe(true);

    const off = scoreExaminerRating(
      { TR: 8.5, CC: 8.0, LR: 8.0, GRA: 8.0, capCriterion: 'TR' },
      SAMPLE_ANCHOR,
    );
    expect(off.stars).toBe(1);
    expect(off.capMatched).toBe(false);
  });

  it('evaluates Viết trôi 5 phút with WPM and calm non-punitive flow feedback', () => {
    const fast = evaluateFreewriteSession(Array(120).fill('writing').join(' '), 300);
    expect(fast.wordCount).toBe(120);
    expect(fast.wpm).toBe(24);
    expect(fast.stars).toBe(3);
  });
});
