import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildStep1Checks,
  buildStep3Candidates,
  detectSpecificNumbersInOverview,
  evaluateGroupingPartition,
  evaluateStep3Selection,
  evaluateStep4Completion,
  extractGroupingItems,
} from './engine';
import { N2OverviewForgePackSchema, type N2ForgeItem } from './n2Loader';

const SAMPLE_BAR_ITEM: N2ForgeItem = {
  id: 'w1:001',
  kind: 'bar',
  topic: 'energy',
  difficulty: 2,
  prompt:
    'The bar chart shows the percentage of electricity generated from renewable sources in five regions in 2010 and 2024.',
  chart: {
    title: 'Renewable Share (2010 vs 2024)',
    unit: '%',
    xLabel: 'Region',
    yLabel: 'Share (%)',
    categories: ['Nordvale', 'Suncoast', 'Highland', 'Midplain', 'Eastbay'],
    series: [
      { name: '2010', values: [42, 18, 29, 12, 8] },
      { name: '2024', values: [78, 54, 61, 34, 21] },
    ],
    pie: false,
  },
  groups: [
    {
      id: 'grp_rank',
      strategyVi: 'Gom theo nhóm dẫn đầu vs nhóm thấp hơn',
      buckets: [
        { label: 'Leading', items: ['Nordvale', 'Suncoast'] },
        { label: 'Trailing', items: ['Highland', 'Midplain', 'Eastbay'] },
      ],
    },
    {
      id: 'grp_change',
      strategyVi: 'Gom theo biên độ thay đổi',
      buckets: [
        { label: 'Fast', items: ['Nordvale', 'Highland', 'Eastbay'] },
        { label: 'Steady', items: ['Suncoast', 'Midplain'] },
      ],
    },
  ],
  keyFeatures: [
    { id: 'kf1', kind: 'overall_trend', textEn: 'All five regions expanded renewable share between 2010 and 2024.' },
    { id: 'kf2', kind: 'highest', textEn: 'Nordvale maintained a clear lead in both years.' },
    { id: 'kf3', kind: 'change', textEn: 'Suncoast tripled its renewable share.' },
  ],
  distractorFeatures: [
    { id: 'df1', textEn: 'All regions stayed completely flat.', whyWrongVi: 'Sai lệch số liệu gốc.' },
    { id: 'df2', textEn: 'Eastbay surpassed Nordvale.', whyWrongVi: 'Đảo ngược thứ hạng.' },
  ],
  overviewReference:
    'Overall, all five regions expanded their renewable electricity share substantially between 2010 and 2024, with Nordvale consistently ahead and Eastbay trailing.',
  modelBand8: 'The bar chart compares renewable electricity generation across five regions...',
};

const SAMPLE_PROCESS_ITEM: N2ForgeItem = {
  ...SAMPLE_BAR_ITEM,
  id: 'w1:proc',
  kind: 'process',
  prompt: 'The diagram illustrates how glass bottles are recycled into new containers.',
  chart: undefined,
};

describe('N2 Overview Forge engine', () => {
  it('builds 3 Step-1 checks with accurate unit, period, and tense for bar and process charts', () => {
    const barChecks = buildStep1Checks(SAMPLE_BAR_ITEM);
    expect(barChecks).toHaveLength(3);
    expect(barChecks[0].options[barChecks[0].correctIndex]).toContain('%');
    expect(barChecks[2].options[barChecks[2].correctIndex]).toContain('Quá khứ đơn');

    const procChecks = buildStep1Checks(SAMPLE_PROCESS_ITEM);
    expect(procChecks[2].options[procChecks[2].correctIndex]).toContain('Hiện tại đơn');
  });

  it('extracts grouping items and flexibly accepts ANY valid partition in groups[] regardless of order', () => {
    const items = extractGroupingItems(SAMPLE_BAR_ITEM);
    expect(items).toHaveLength(5);

    // Strategy 1 in reversed bucket order & reversed item order
    const match1 = evaluateGroupingPartition(
      [
        ['Eastbay', 'Midplain', 'Highland'],
        ['Suncoast', 'Nordvale'],
      ],
      SAMPLE_BAR_ITEM,
    );
    expect(match1.passed).toBe(true);
    expect(match1.exactStrategyMatch).toBe(true);

    // Strategy 2
    const match2 = evaluateGroupingPartition(
      [
        ['Suncoast', 'Midplain'],
        ['Nordvale', 'Highland', 'Eastbay'],
      ],
      SAMPLE_BAR_ITEM,
    );
    expect(match2.passed).toBe(true);
    expect(match2.exactStrategyMatch).toBe(true);

    // Incomplete fails
    const incomplete = evaluateGroupingPartition([['Nordvale'], ['Eastbay']], SAMPLE_BAR_ITEM);
    expect(incomplete.passed).toBe(false);

    // Single bucket fails
    const single = evaluateGroupingPartition([items], SAMPLE_BAR_ITEM);
    expect(single.passed).toBe(false);
  });

  it('filters 3 keyFeatures vs 2 distractorFeatures and returns distractor explanations', () => {
    const cands = buildStep3Candidates(SAMPLE_BAR_ITEM);
    expect(cands).toHaveLength(5);
    expect(cands.filter((c) => c.isKeyFeature)).toHaveLength(3);

    const perfect = evaluateStep3Selection(['kf1', 'kf2', 'kf3'], cands);
    expect(perfect.passed).toBe(true);
    expect(perfect.correctCount).toBe(3);

    const withDistractor = evaluateStep3Selection(['kf1', 'kf2', 'df1'], cands);
    expect(withDistractor.passed).toBe(false);
    expect(withDistractor.pickedDistractors).toHaveLength(1);
    expect(withDistractor.pickedDistractors[0].whyWrongVi).toBe('Sai lệch số liệu gốc.');
  });

  it('warns on specific raw data numbers in Overview while allowing calendar years', () => {
    const clean = detectSpecificNumbersInOverview(
      'Overall, all five regions grew markedly between 2010 and 2024, while Nordvale stayed clearly ahead.',
    );
    expect(clean.hasSpecificNumbers).toBe(false);

    const noisy = detectSpecificNumbersInOverview(
      'Overall, Nordvale rose from 42% to 78% between 2010 and 2024.',
    );
    expect(noisy.hasSpecificNumbers).toBe(true);
    expect(noisy.flaggedTokens).toEqual(['42%', '78%']);
  });

  it('awards Mastery XP (+30) once when reaching 3/3 on a new chart kind and 0 on repeat/noisy overview', () => {
    const goodOverview =
      'Overall, every region increased its reliance on renewable electricity between 2010 and 2024, with Nordvale consistently leading and Eastbay lagging behind.';

    const firstMastery = evaluateStep4Completion({
      overviewText: goodOverview,
      checklist: { hasMainTrend: true, hasKeyComparison: true, noRawDetails: true },
      chartKind: 'bar',
      masteredKinds: [],
      dailyXpEarnedSoFar: 0,
    });
    expect(firstMastery.perfect3of3).toBe(true);
    expect(firstMastery.isNewChartKindMastered).toBe(true);
    expect(firstMastery.xpAward?.awardedXp).toBe(30);

    // Already mastered -> no duplicate Mastery XP
    const repeat = evaluateStep4Completion({
      overviewText: goodOverview,
      checklist: { hasMainTrend: true, hasKeyComparison: true, noRawDetails: true },
      chartKind: 'bar',
      masteredKinds: ['bar'],
      dailyXpEarnedSoFar: 30,
    });
    expect(repeat.isNewChartKindMastered).toBe(false);
    expect(repeat.xpAward).toBeNull();

    // Contains raw figure -> cannot get 3/3 even if user ticked noRawDetails
    const rawNum = evaluateStep4Completion({
      overviewText: `${goodOverview} Nordvale reached 78%.`,
      checklist: { hasMainTrend: true, hasKeyComparison: true, noRawDetails: true },
      chartKind: 'line',
      masteredKinds: [],
      dailyXpEarnedSoFar: 0,
    });
    expect(rawNum.checklistScore).toBe(2);
    expect(rawNum.perfect3of3).toBe(false);
  });

  it('accepts balanced alternative 2-bucket grouping even when different from canonical strategies', () => {
    const alt = evaluateGroupingPartition(
      [
        ['Nordvale', 'Midplain'],
        ['Suncoast', 'Highland', 'Eastbay'],
      ],
      SAMPLE_BAR_ITEM,
    );
    expect(alt.passed).toBe(true);
    expect(alt.exactStrategyMatch).toBe(false);
  });

  it('derives map Step-1 unit and past-tense comparison check cleanly', () => {
    const mapItem: N2ForgeItem = {
      ...SAMPLE_BAR_ITEM,
      id: 'w1:map',
      kind: 'map',
      prompt: 'The maps below show the redevelopment of Alderbury Harbourfront between 1995 and 2025.',
      chart: undefined,
      groundTruthTable: { title: 'Maps', unit: 'zones', columns: ['Period'], rows: [['1995']] },
    };
    const checks = buildStep1Checks(mapItem);
    expect(checks[0].options[checks[0].correctIndex]).toContain('bản đồ');
    expect(checks[1].options[checks[1].correctIndex]).toContain('1995');
  });

  it('validates the real public/data/writing/n2_overview_forge.json pack cleanly', () => {
    const raw = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/data/writing/n2_overview_forge.json'), 'utf8'),
    );
    const parsed = N2OverviewForgePackSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(JSON.stringify(parsed.error.issues.slice(0, 6), null, 2));
    }
    expect(parsed.data.items.length).toBeGreaterThanOrEqual(35);
  });
});
