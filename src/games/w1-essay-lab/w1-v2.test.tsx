import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import type { WritingResultV2 } from '../../core/grading';
import { shouldAwardRewriteXp, type TwoStageUnlockState } from '../../core/grading';
import { analyzeConnectorDiet } from '../_shared/ConnectorDiet';
import {
  evaluatePlanGateReadiness,
  selectIdeaBankSuggestions,
  type IdeaBankEntry,
} from '../_shared/PlanGate';
import { GradingPanel } from '../_shared/GradingPanel';
import {
  createWritingPacketInput,
  extractBossErrorsFromGradingResult,
} from './engine';

const SAMPLE_V2_RESULT: WritingResultV2 = {
  attemptId: 'att-w1-v2-test',
  promptVersion: 'w-2.0',
  kind: 'task2',
  relevance: 'on_topic',
  confidence: 'high',
  errorFreeSentenceRate: 0.72,
  bossRecurrence: [
    {
      code: 'ART-ZERO-UNCOUNT',
      recurred: true,
      count: 2,
      quotes: ['a useful advice', 'a practical information'],
    },
  ],
  criteria: {
    TR_TA: {
      band: 7.0,
      summaryVi: 'Lập trường rõ và có phát triển.',
      strengths: [{ quote: 'Public rail transit reduces congestion.', whyVi: 'Ý chính rõ.' }],
      issues: [],
    },
    CC: {
      band: 7.0,
      summaryVi: 'Mạch liên kết ổn.',
      strengths: [],
      issues: [],
    },
    LR: {
      band: 6.5,
      summaryVi: 'Từ vựng khá nhưng còn cụm chưa tự nhiên.',
      strengths: [],
      issues: [
        {
          quote: 'make a big crime',
          sentenceRef: 'S4',
          category: 'awkward_phrasing',
          errorCode: 'COL-MAKE-DO',
          symbol: '~',
          metalinguisticHintVi: 'Động từ đi với crime không dùng make.',
          problemVi: 'Sai collocation động từ.',
          suggestedFix: 'commit a serious crime',
          fix: 'commit a serious crime',
          errorTag: 'l1_collocation',
          severity: 'medium',
        },
      ],
    },
    GRA: {
      band: 6.5,
      summaryVi: 'Cần sửa lỗi mạo từ lặp lại.',
      strengths: [],
      issues: [
        {
          quote: 'give students a practical advice',
          sentenceRef: 'S2',
          category: 'grammar_error',
          errorCode: 'ART-ZERO-UNCOUNT',
          symbol: '!',
          metalinguisticHintVi: 'Danh từ advice không đếm được — xem lại mạo từ.',
          problemVi: 'Thừa mạo từ a trước danh từ không đếm được.',
          suggestedFix: 'give students practical advice',
          fix: 'give students practical advice',
          errorTag: 'article',
          severity: 'high',
        },
      ],
    },
  },
  topPriorities: [
    { criterion: 'GRA', titleVi: 'Bỏ mạo từ trước danh từ không đếm được', actionVi: 'Rà advice/information.' },
    { criterion: 'LR', titleVi: 'Chuẩn hóa collocation', actionVi: 'Dùng commit a crime.' },
    { criterion: 'TR_TA', titleVi: 'Thêm ví dụ cụ thể', actionVi: 'Nêu dẫn chứng thực tế.' },
  ],
  upgrades: [
    {
      original: 'give students a practical advice',
      upgraded: 'offer students actionable career guidance',
      criterion: 'LR',
      noteVi: 'Tự nhiên và học thuật hơn.',
    },
  ],
  srsItems: [],
  task1: null,
  task2: {
    positionClear: true,
    partsAddressed: [{ part: 'opinion', addressed: 'fully' }],
    mainIdeas: [{ idea: 'Rail investment', developed: 'well' }],
  },
  revision: null,
  ideaPreservingExemplar: {
    targetBand: 8.0,
    text: 'Prioritising urban rail networks offers durable relief from chronic road congestion while preserving public space.',
    keyUpgradesVi: ['Nâng động từ học thuật', 'Bỏ lỗi mạo từ'],
  },
};

const SAMPLE_IDEA_BANK: IdeaBankEntry[] = [
  {
    id: 'idea:1',
    topic: 'education',
    topicVi: 'Giáo dục',
    subAngle: 'Coding literacy',
    claim: 'Coding builds structured problem solving.',
    mechanism: 'Breaking problems into steps sharpens logic.',
    concreteExample: 'Estonia ProgeTiger programme.',
    counterPoint: 'May crowd out arts.',
    c1Collocations: ['computational thinking'],
  },
  {
    id: 'idea:2',
    topic: 'education',
    topicVi: 'Giáo dục',
    subAngle: 'Vocational tracks',
    claim: 'Vocational options reduce youth unemployment.',
    mechanism: 'Aligns training with labour demand.',
    concreteExample: 'German dual apprenticeship system.',
    counterPoint: 'Requires employer funding.',
    c1Collocations: ['vocational training'],
  },
  {
    id: 'idea:3',
    topic: 'education',
    topicVi: 'Giáo dục',
    subAngle: 'Teacher pay',
    claim: 'Higher pay attracts top STEM graduates.',
    mechanism: 'Reduces attrition in public schools.',
    concreteExample: 'Singapore Ministry of Education model.',
    counterPoint: 'Strains municipal budgets.',
    c1Collocations: ['teacher retention'],
  },
];

describe('W1 Level-Max upgrades (ConnectorDiet, PlanGate, w-2.0 packet, 2-Stage Reveal, Boss hookup)', () => {
  it('analyzes Connector Diet and warns strictly above 6 connectors / 100 words', () => {
    const clean = analyzeConnectorDiet(
      'Public transit moves commuters efficiently across dense cities. Reliable metro corridors shorten travel time and lower particulate emissions while giving employers wider access to talent across urban districts. Expanding bus rapid transit offers immediate relief at moderate cost compared with highway widening.',
    );
    expect(clean.warning).toBe(false);
    expect(clean.connectorsPer100Words).toBeLessThanOrEqual(6);

    const stuffed = analyzeConnectorDiet(
      'Firstly, cities grow fast. Moreover, traffic increases. Furthermore, pollution rises. However, roads are small. Therefore, people suffer. Consequently, productivity drops. In addition, noise worsens. Besides, parks disappear. In conclusion, we urgently need reliable public buses for every resident living in the city today.',
    );
    expect(stuffed.wordCount).toBeGreaterThanOrEqual(40);
    expect(stuffed.connectorsPer100Words).toBeGreaterThan(6);
    expect(stuffed.warning).toBe(true);
  });

  it('evaluates PlanGate readiness and caps Idea Bank suggestions at max 2', () => {
    const empty = evaluatePlanGateReadiness({
      stance: '',
      point1: '',
      example1: '',
      point2: '',
      example2: '',
    });
    expect(empty.isReady).toBe(false);

    const ready = evaluatePlanGateReadiness({
      stance: 'Foundational coding should be taught early.',
      point1: 'Builds systematic analytical habits.',
      example1: 'Estonia ProgeTiger programme.',
      point2: 'Advanced programming should remain elective.',
      example2: '',
    });
    expect(ready.isReady).toBe(true);

    const suggestions = selectIdeaBankSuggestions(SAMPLE_IDEA_BANK, 'education', 'coding in schools', 5);
    expect(suggestions).toHaveLength(2);
    expect(suggestions[0].id).toBe('idea:1');
  });

  it('builds w-2.0 packet input with groundTruthTable, Top 3 activeErrorBosses, and localMetrics', () => {
    const input = createWritingPacketInput({
      attemptId: 'att-w1-20',
      taskType: 'task1',
      mode: 'training',
      essayText: 'Overall, all regions grew steadily over the period.',
      durationSec: 600,
      task1Prompt: {
        id: 'w1:t1',
        kind: 'bar',
        topic: 'energy',
        difficulty: 2,
        prompt: 'Compare renewable electricity share.',
        chart: {
          title: 'Renewables',
          unit: '%',
          xLabel: 'Region',
          categories: ['North', 'South'],
          series: [{ name: '2024', values: [70, 30] }],
          pie: false,
        },
        keyFeatures: [{ id: 'k1', kind: 'overall_trend', textEn: 'North led.', mustMention: true }],
        overviewModels: ['Overall, North led.'],
        overviewKeyPhrases: ['overall'],
        band8Model: { text: 'Model text', wordCount: 160 },
        provenance: {
          createdBy: 'human',
          source: 'authored',
          license: 'CC0-1.0',
          qa: { schema: 'pass' },
        },
      },
      activeErrorBosses: [
        { code: 'ART-ZERO-UNCOUNT', titleVi: 'Thừa a/an', hp: 100, status: 'active' },
      ],
      localMetrics: {
        connectorsPer100Words: 3.2,
        connectorDietWarning: false,
        surfaceErrorCount: 1,
      },
    });
    expect(input.numberSentences).toBe(true);
    expect(input.groundTruthTable).toBeDefined();
    expect(input.activeErrorBosses).toHaveLength(1);
    expect(input.localMetrics?.connectorsPer100Words).toBe(3.2);
  });

  it('extracts canonical Boss errors from WritingResultV2 for recordRealOutputInDb', () => {
    const errs = extractBossErrorsFromGradingResult(SAMPLE_V2_RESULT);
    expect(errs.filter((e) => e.code === 'ART-ZERO-UNCOUNT')).toHaveLength(2);
    expect(errs.some((e) => e.code === 'COL-MAKE-DO')).toBe(true);
  });

  it('locks Band+1 exemplar in Stage 1 and unlocks Stage 2 via Draft 2 (with Rewrite XP)', () => {
    const onUnlock = vi.fn<(s: TwoStageUnlockState) => void>();
    render(
      <GradingPanel
        packetInput={{
          attemptId: 'att-w1-v2-test',
          kind: 'task2',
          mode: 'training',
          promptText: 'Test prompt',
          essayText: 'Public rail transit reduces congestion. Advisers give students a practical advice and make a big crime.',
          durationSec: 1200,
        }}
        onTwoStageUnlocked={onUnlock}
      />,
    );

    const pasteBox = screen.getByTestId('grading-paste-input');
    fireEvent.change(pasteBox, {
      target: { value: `\`\`\`json\n${JSON.stringify(SAMPLE_V2_RESULT)}\n\`\`\`` },
    });
    fireEvent.click(screen.getByTestId('grading-parse-btn'));

    // Stage 1: error-free rate & Draft 2 gate visible; exemplar locked
    expect(screen.getByTestId('grading-v2-error-free-rate').textContent).toContain('72%');
    expect(screen.getByTestId('grading-v2-draft2-gate')).toBeTruthy();
    expect(screen.queryByTestId('grading-v2-exemplar')).toBeNull();

    // Fill Draft 2 for both flagged priority sentences
    fireEvent.change(screen.getByTestId('grading-v2-draft2-input-0'), {
      target: { value: 'give students practical advice before graduation' },
    });
    fireEvent.change(screen.getByTestId('grading-v2-draft2-input-1'), {
      target: { value: 'commit a serious crime in urban districts' },
    });
    fireEvent.click(screen.getByTestId('grading-v2-submit-draft2-btn'));

    // Stage 2 unlocked: 3-column comparison + Band+1 exemplar visible & eligible for Rewrite XP
    expect(screen.getByTestId('grading-v2-comparison')).toBeTruthy();
    expect(screen.getByTestId('grading-v2-exemplar').textContent).toContain('Band 8.0');
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(shouldAwardRewriteXp(onUnlock.mock.calls[0][0])).toBe(true);
  });

  it('supports emergency unlock link with 0 Rewrite XP (INV-PED-03)', () => {
    const onUnlock = vi.fn<(s: TwoStageUnlockState) => void>();
    render(
      <GradingPanel
        packetInput={{
          attemptId: 'att-w1-v2-test',
          kind: 'task2',
          mode: 'training',
          promptText: 'Test prompt',
          essayText: 'Public rail transit reduces congestion. Advisers give students a practical advice and make a big crime.',
          durationSec: 1200,
        }}
        onTwoStageUnlocked={onUnlock}
      />,
    );

    fireEvent.change(screen.getByTestId('grading-paste-input'), {
      target: { value: `\`\`\`json\n${JSON.stringify(SAMPLE_V2_RESULT)}\n\`\`\`` },
    });
    fireEvent.click(screen.getByTestId('grading-parse-btn'));
    fireEvent.click(screen.getByTestId('grading-v2-emergency-unlock-btn'));

    expect(screen.getByTestId('grading-v2-exemplar')).toBeTruthy();
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(onUnlock.mock.calls[0][0].emergencyUnlocked).toBe(true);
    expect(shouldAwardRewriteXp(onUnlock.mock.calls[0][0])).toBe(false);
  });
});
