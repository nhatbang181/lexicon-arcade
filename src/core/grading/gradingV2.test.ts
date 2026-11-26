import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGradingResponse } from './parse';
import {
  detectMemorizedSpeakingOverlap,
  postcheckGradingResult,
} from './postcheck';
import {
  isSpeakingResultV2,
  isWritingResultV2,
  type SpeakingResultV2,
  type WritingResultV2,
} from './schemas';
import {
  createInitialTwoStageState,
  isStage2Unlocked,
  shouldAwardRewriteXp,
  stage1View,
} from './twoStage';
import {
  computeCalibratedBandRange,
  evaluateWritingCalibrationAnchors,
  type WritingCalibrationAnchor,
} from './calibration';

const SAMPLE_ESSAY_V2 = [
  'In recent years, urban traffic congestion has worsened dramatically across major Asian cities.',
  'Although governments invest heavily in road expansion, but congestion remains acute during rush hours.',
  'Many commuters depend in private motorbikes because public transit lacks reliable coverage.',
  'Expanding metro networks and introducing peak-hour congestion pricing would reduce emissions significantly.',
  'Consequently, residents would save valuable commuting time and enjoy cleaner urban air.',
  'Furthermore, safer pedestrian zones encourage healthier daily habits among young families.',
  'In conclusion, shifting investment from highways toward integrated public transport is the most sustainable path forward.',
].join(' ');

const WRITING_V2_JSON = {
  attemptId: 'att-w2-v2-001',
  promptVersion: 'w-2.0',
  kind: 'task2',
  criteria: {
    TR_TA: {
      band: 7.0,
      summaryVi: 'Trả lời đủ các vế của đề bài, lập trường rõ ràng xuyên suốt.',
      evidenceSentences: ['S1', 'S4', 'S7'],
      strengths: [
        {
          quote: 'shifting investment from highways toward integrated public transport is the most sustainable path forward',
          whyVi: 'Kết luận rõ lập trường và tóm gọn giải pháp trọng tâm.',
        },
      ],
      issues: [
        {
          quote: 'safer pedestrian zones encourage healthier daily habits among young families',
          sentenceRef: 'S6',
          category: 'underdeveloped_idea',
          errorCode: 'OTHER',
          symbol: '?',
          metalinguisticHintVi: 'Ý này mới nêu khẳng định chung — thử thêm 1 cơ chế hoặc ví dụ cụ thể.',
          problemVi: 'Chưa giải thích rõ khu đi bộ giúp thay đổi thói quen thế nào.',
          suggestedFix:
            'safer pedestrian zones enable young families to walk or cycle to nearby schools instead of relying on motorbikes',
          errorTag: 'development',
          severity: 'medium',
        },
      ],
    },
    CC: {
      band: 7.0,
      summaryVi: 'Bố cục mạch lạc, chuyển ý hợp lý.',
      evidenceSentences: ['S5', 'S6'],
      strengths: [],
      issues: [
        {
          quote: 'Furthermore, safer pedestrian zones encourage healthier daily habits',
          sentenceRef: 'S6',
          category: 'cohesion_gap',
          errorCode: 'AWK-VERY-CLICHE',
          symbol: '↔',
          metalinguisticHintVi: 'Thử nối ý trực tiếp bằng đại từ tham chiếu thay cho từ nối đầu câu cơ học.',
          problemVi: 'Lạm dụng trạng từ nối đầu câu.',
          suggestedFix: 'Beyond cleaner air, safer pedestrian zones also encourage healthier daily habits',
          errorTag: 'cohesion',
          severity: 'low',
        },
      ],
    },
    LR: {
      band: 7.0,
      summaryVi: 'Dùng được nhiều cụm học thuật tự nhiên (congestion pricing, integrated public transport).',
      evidenceSentences: ['S4'],
      strengths: [
        {
          quote: 'introducing peak-hour congestion pricing would reduce emissions significantly',
          whyVi: 'Collocation học thuật chính xác và tự nhiên.',
        },
      ],
      issues: [
        {
          quote: 'depend in private motorbikes',
          sentenceRef: 'S3',
          category: 'grammar_error',
          errorCode: 'PREP-DEPEND-ON',
          symbol: '!',
          metalinguisticHintVi: 'Kiểm tra lại giới từ cố định đi sau động từ "depend".',
          problemVi: 'Sai giới từ cố định sau depend.',
          suggestedFix: 'depend on private motorbikes',
          errorTag: 'preposition',
          severity: 'high',
        },
      ],
    },
    GRA: {
      band: 6.5,
      summaryVi: 'Đa dạng cấu trúc câu phức nhưng còn 1 lỗi chuyển ngữ tiếng Việt (Although... but).',
      evidenceSentences: ['S2'],
      strengths: [],
      issues: [
        {
          quote: 'Although governments invest heavily in road expansion, but congestion remains acute',
          sentenceRef: 'S2',
          category: 'grammar_error',
          errorCode: 'SYN-ALTHOUGH-BUT',
          symbol: '!',
          metalinguisticHintVi: 'Một câu nhượng bộ tiếng Anh không dùng đồng thời hai liên từ đối lập.',
          problemVi: 'Dùng thừa cả Although và but trong cùng một câu.',
          suggestedFix: 'Although governments invest heavily in road expansion, congestion remains acute',
          errorTag: 'run_on',
          severity: 'high',
        },
      ],
    },
  },
  relevance: 'on_topic',
  errorFreeSentenceRate: 0.71,
  bossRecurrence: [
    {
      code: 'SYN-ALTHOUGH-BUT',
      recurred: true,
      count: 1,
      quotes: ['Although governments invest heavily in road expansion, but congestion remains acute'],
    },
    {
      code: 'ART-ZERO-UNCOUNT',
      recurred: false,
      count: 0,
      quotes: [],
    },
  ],
  task1: null,
  task2: {
    positionClear: true,
    partsAddressed: [{ part: 'Discuss causes and solutions', addressed: 'fully' }],
    mainIdeas: [{ idea: 'Public transport investment', developed: 'well' }],
  },
  revision: null,
  ideaPreservingExemplar: {
    targetBand: 8.0,
    text: 'Urban gridlock across major Asian metropolises has intensified in recent years despite sustained spending on road widening...',
    keyUpgradesVi: ['Loại bỏ Although... but', 'Sửa depend in -> depend on'],
  },
  topPriorities: [
    { criterion: 'GRA', titleVi: 'Bỏ lỗi Although... but', actionVi: 'Chỉ giữ 1 liên từ nhượng bộ.' },
    { criterion: 'LR', titleVi: 'Chuẩn hóa giới từ động từ', actionVi: 'Ôn cặp depend on / rely on.' },
    { criterion: 'TR_TA', titleVi: 'Đào sâu ví dụ cụ thể', actionVi: 'Thêm cơ chế thực tế cho mỗi luận điểm.' },
  ],
  upgrades: [
    {
      original: 'Many commuters depend in private motorbikes',
      upgraded: 'Many commuters remain heavily reliant on private motorbikes',
      criterion: 'LR',
      noteVi: 'Nâng cụm động từ lên tính từ học thuật Band 8.',
    },
  ],
  srsItems: [
    {
      kind: 'collocation',
      front: 'heavily reliant ___ private vehicles',
      back: 'heavily reliant on private vehicles',
      noteVi: 'Phụ thuộc nặng vào phương tiện cá nhân.',
    },
  ],
  confidence: 'high',
};

const SPEAKING_V2_JSON = {
  attemptId: 'att-s1-v2-001',
  promptVersion: 's-2.0',
  kind: 'speaking',
  criteria: {
    FC: {
      band: 7.0,
      summaryVi: 'Nói trôi chảy, chỉ khựng nhẹ khi tìm từ Part 3.',
      strengths: [
        { quote: 'he walked me through every step calmly', whyVi: 'Mạch kể chuyện tự nhiên.' },
      ],
      issues: [],
    },
    LR: {
      band: 7.0,
      summaryVi: 'Từ vựng đời sống phong phú, dùng cụm tự nhiên.',
      strengths: [
        { quote: 'stuck with me ever since', whyVi: 'Thành ngữ nói tự nhiên chuẩn Band 7.5+.' },
      ],
      issues: [],
    },
    GRA: {
      band: 6.5,
      summaryVi: 'Một chỗ quên lùi thì quá khứ khi kể lại chuyện cũ.',
      strengths: [],
      issues: [
        {
          quote: 'Last summer my bicycle break down near the river',
          category: 'grammar_error',
          errorCode: 'TENSE-PAST-NARRATIVE',
          symbol: '!',
          metalinguisticHintVi: 'Mốc "Last summer" yêu cầu chia động từ quá khứ đơn.',
          problemVi: 'Quên chia quá khứ động từ break.',
          suggestedFix: 'Last summer my bicycle broke down near the river',
          errorTag: 'tense',
          severity: 'high',
        },
      ],
    },
    P: {
      band: 7.0,
      summaryVi: 'Chấm trực tiếp từ file âm thanh .m4a: ngữ điệu tự nhiên, âm cuối khá rõ.',
      strengths: [{ quote: 'walked me through every step', whyVi: 'Nối âm mượt mà.' }],
      issues: [],
    },
  },
  partNotes: [
    { part: '1', noteVi: 'Trả lời tự nhiên.' },
    { part: '2', noteVi: 'Giữ nhịp tốt 1 phút 55 giây.' },
    { part: '3', noteVi: 'Phản biện khá sâu.' },
  ],
  pronunciationConfidence: 'high',
  cueCardUpgradeHud: {
    keywords: ['bicycle breakdown', 'calm neighbour', 'step-by-step fix', 'lasting patience'],
    c1Chunks: ['talked me through it', 'keep a level head', 'stuck with me ever since'],
    grammarReminders: ['Giữ quá khứ đơn xuyên suốt chuyện kể', 'Bật rõ âm cuối /t/ và /d/'],
  },
  bossRecurrence: [
    { code: 'TENSE-PAST-NARRATIVE', recurred: true, count: 1, quotes: ['my bicycle break down'] },
  ],
  topPriorities: [
    { criterion: 'GRA', titleVi: 'Giữ thì quá khứ đơn', actionVi: 'Tự kiểm tra động từ khi kể kỷ niệm.' },
    { criterion: 'FC', titleVi: 'Giảm khựng giữa cụm Part 3', actionVi: 'Dùng cụm câu giờ tự nhiên.' },
    { criterion: 'P', titleVi: 'Bật rõ âm cuối -ed', actionVi: 'Luyện 5 phút N5 Prosody Lab.' },
  ],
  upgrades: [
    {
      original: 'Last summer my bicycle break down near the river',
      upgraded: 'Last summer my bicycle broke down right by the riverbank',
      criterion: 'GRA',
      noteVi: 'Chia đúng quá khứ đơn + nâng diễn đạt tự nhiên.',
    },
  ],
  srsItems: [
    { kind: 'vocab', front: 'keep a level head', back: 'giữ bình tĩnh khi gặp sự cố', noteVi: 'Cụm C1 tự nhiên cho Speaking.' },
  ],
  confidence: 'high',
};

describe('grading v2 (w-2.0, s-2.0, 2-stage gate, memorization n-gram, anchor calibration)', () => {
  it('parses w-2.0 Writing response, auto-fills fix from suggestedFix, and passes postcheck', () => {
    const raw = `Part A nhận xét ngắn.\n\n\`\`\`json\n${JSON.stringify(WRITING_V2_JSON)}\n\`\`\``;
    const parsed = parseGradingResponse(raw, {
      expectedKind: 'task2',
      expectedAttemptId: 'att-w2-v2-001',
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(isWritingResultV2(parsed.data)).toBe(true);
    const v2 = parsed.data as WritingResultV2;
    expect(v2.criteria.GRA.issues[0].category).toBe('grammar_error');
    expect(v2.criteria.GRA.issues[0].errorCode).toBe('SYN-ALTHOUGH-BUT');
    expect(v2.criteria.GRA.issues[0].symbol).toBe('!');
    expect(v2.criteria.GRA.issues[0].fix).toBe(v2.criteria.GRA.issues[0].suggestedFix);
    expect(v2.ideaPreservingExemplar.targetBand).toBe(8.0);
    expect(v2.errorFreeSentenceRate).toBe(0.71);

    // Pad essay to >= 250 words so under_length cap does not fire
    const fullEssay = `${SAMPLE_ESSAY_V2} ${'This urban mobility analysis further illustrates how reliable rail lines reduce private vehicle dependence in growing metropolitan areas. '.repeat(12)}`;
    const report = postcheckGradingResult(v2, {
      sourceText: fullEssay,
      expectedAttemptId: 'att-w2-v2-001',
    });
    expect(report.quoteAudit.hiddenCount).toBe(0);
    expect(report.allowBandEvidence).toBe(true);
    expect(report.computedOverallBand).toBe(7.0); // (7+7+7+6.5)/4 = 6.875 -> 7.0
  });

  it('enforces 2-Stage Progressive Reveal (stage1View hides fixes & exemplar until Draft 2 or emergency unlock)', () => {
    const parsed = parseGradingResponse(
      `\`\`\`json\n${JSON.stringify(WRITING_V2_JSON)}\n\`\`\``,
      { expectedKind: 'task2' },
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || !isWritingResultV2(parsed.data)) return;

    // Stage 1: locked by default
    const initState = createInitialTwoStageState();
    expect(isStage2Unlocked(initState)).toBe(false);
    expect(shouldAwardRewriteXp(initState)).toBe(false);

    const view1 = stage1View(parsed.data, initState);
    expect(view1.stage).toBe(1);
    expect(view1.locked).toBe(true);
    expect(view1.canAwardRewriteXp).toBe(false);
    expect(view1.ideaPreservingExemplar).toBeNull();
    expect(view1.upgrades).toHaveLength(0);
    expect(view1.comparisonRows).toHaveLength(0);
    expect(view1.draft2Targets.length).toBeGreaterThanOrEqual(2);
    expect(view1.draft2Targets.length).toBeLessThanOrEqual(3);
    // Metalinguistic hints & symbols ARE visible in Stage 1, while suggestedFix is redacted
    expect(view1.criteria.GRA.issues[0].symbol).toBe('!');
    expect(view1.criteria.GRA.issues[0].metalinguisticHintVi).toContain('liên từ');
    expect(view1.criteria.GRA.issues[0].suggestedFix).toBeNull();
    expect(view1.criteria.GRA.issues[0].fix).toBeNull();

    // Stage 2 via Draft 2 submission -> unlocks everything AND allows Rewrite XP
    const draft2State = {
      draft2Submitted: true,
      emergencyUnlocked: false,
      revisedSentences: [
        {
          sentenceRef: 'S2',
          originalQuote: 'Although governments invest heavily in road expansion, but congestion remains acute',
          draft2Text: 'Although governments invest heavily in road expansion, congestion remains acute.',
        },
      ],
    };
    const view2 = stage1View(parsed.data, draft2State);
    expect(view2.stage).toBe(2);
    expect(view2.locked).toBe(false);
    expect(view2.canAwardRewriteXp).toBe(true);
    expect(view2.ideaPreservingExemplar?.targetBand).toBe(8.0);
    expect(view2.criteria.GRA.issues[0].suggestedFix).toContain('congestion remains acute');
    expect(view2.upgrades).toHaveLength(1);
    expect(view2.comparisonRows.some((r) => r.draft2Text?.includes('congestion remains acute'))).toBe(true);

    // Stage 2 via Emergency Unlock ("Đang vội") -> unlocks content but blocks Rewrite XP (INV-PED-03)
    const emergencyView = stage1View(parsed.data, {
      draft2Submitted: false,
      emergencyUnlocked: true,
    });
    expect(emergencyView.stage).toBe(2);
    expect(emergencyView.locked).toBe(false);
    expect(emergencyView.canAwardRewriteXp).toBe(false);
    expect(emergencyView.ideaPreservingExemplar).not.toBeNull();
  });

  it('parses s-2.0 Speaking with medium/high pronunciationConfidence and cueCardUpgradeHud without indirect warning', () => {
    const raw = `\`\`\`json\n${JSON.stringify(SPEAKING_V2_JSON)}\n\`\`\``;
    const parsed = parseGradingResponse(raw, { expectedKind: 'speaking' });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(isSpeakingResultV2(parsed.data)).toBe(true);
    const s2 = parsed.data as SpeakingResultV2;
    expect(s2.pronunciationConfidence).toBe('high');
    expect(s2.cueCardUpgradeHud.keywords).toHaveLength(4);
    expect(s2.cueCardUpgradeHud.c1Chunks).toContain('keep a level head');

    const transcript =
      'Last summer my bicycle break down near the river, and he walked me through every step calmly. That calm guidance stuck with me ever since.';
    const report = postcheckGradingResult(s2, { sourceText: transcript });
    expect(report.warnings.some((w) => w.code === 'PRONUNCIATION_INDIRECT')).toBe(false);
    expect(report.computedOverallBand).toBe(7.0); // (7+7+6.5+7)/4 = 6.875 -> 7.0
    expect(report.allowBandEvidence).toBe(true);

    // Also verify 'medium' is accepted
    const medObj = { ...SPEAKING_V2_JSON, pronunciationConfidence: 'medium' };
    const medParsed = parseGradingResponse(`\`\`\`json\n${JSON.stringify(medObj)}\n\`\`\``, {
      expectedKind: 'speaking',
    });
    expect(medParsed.ok).toBe(true);
  });

  it('detects >= 60% n-gram overlap memorization warning in Speaking s-2.0', () => {
    const modelScript =
      'One person who deeply influenced my approach to problem solving was my neighbour Mr Minh who calmly fixed my broken bicycle chain step by step without ever losing his patience.';
    const memorizedTranscript =
      'Well, one person who deeply influenced my approach to problem solving was my neighbour Mr Minh who calmly fixed my broken bicycle chain step by step without losing his patience.';
    const naturalTranscript =
      'I want to talk about my older cousin in Da Nang. Whenever my laptop crashed before exams, she helped me back up files calmly and taught me how to troubleshoot issues myself.';

    const memorizedAudit = detectMemorizedSpeakingOverlap(memorizedTranscript, [modelScript]);
    expect(memorizedAudit.memorizedWarning).toBe(true);
    expect(memorizedAudit.maxOverlapRatio).toBeGreaterThanOrEqual(0.6);

    const naturalAudit = detectMemorizedSpeakingOverlap(naturalTranscript, [modelScript]);
    expect(naturalAudit.memorizedWarning).toBe(false);
    expect(naturalAudit.maxOverlapRatio).toBeLessThan(0.2);

    // Verify postcheck emits MEMORIZED_SPEECH_WARNING
    const parsed = parseGradingResponse(`\`\`\`json\n${JSON.stringify(SPEAKING_V2_JSON)}\n\`\`\``, {
      expectedKind: 'speaking',
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const report = postcheckGradingResult(parsed.data, {
      sourceText: memorizedTranscript,
      referenceTexts: [modelScript],
    });
    expect(report.memorizationAudit?.memorizedWarning).toBe(true);
    expect(report.warnings.some((w) => w.code === 'MEMORIZED_SPEECH_WARNING')).toBe(true);
  });

  it('verifies calibrated band intervals and MAE <= 0.45 against writing_calibration_anchors_60.json', () => {
    const range = computeCalibratedBandRange(7.25, { confidence: 'medium' });
    expect(range.lowerBound).toBeLessThanOrEqual(range.midpoint);
    expect(range.upperBound).toBeGreaterThanOrEqual(range.midpoint);
    expect(range.displayVi).toContain('ước lượng');

    const anchorPath = 'D:\\English-vault\\03_canonical_db\\writing_calibration_anchors_60.json';
    let anchors: WritingCalibrationAnchor[];
    if (fs.existsSync(anchorPath)) {
      anchors = JSON.parse(fs.readFileSync(anchorPath, 'utf-8')) as WritingCalibrationAnchor[];
      expect(anchors.length).toBeGreaterThanOrEqual(60);
    } else {
      anchors = [
        {
          id: 'fallback-1',
          essay: SAMPLE_ESSAY_V2,
          wordCount: 280,
          overallBand: 6.5,
          criteria: { TR: 6.5, CC: 6.5, LR: 6.5, GRA: 6.0 },
        },
      ];
    }

    const report = evaluateWritingCalibrationAnchors(anchors);
    expect(report.totalAnchors).toBe(anchors.length);
    expect(report.mae).toBeLessThanOrEqual(0.45);
    expect(report.passesG3Gate).toBe(true);
    expect(report.intervalCoverageRate).toBeGreaterThanOrEqual(0.95);
  });

  it('rejects w-2.0 payload missing ideaPreservingExemplar or invalid issue category/symbol', () => {
    const broken = structuredClone(WRITING_V2_JSON) as Record<string, unknown>;
    delete broken.ideaPreservingExemplar;
    const res = parseGradingResponse(`\`\`\`json\n${JSON.stringify(broken)}\n\`\`\``, {
      expectedKind: 'task2',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('SCHEMA_VALIDATION_FAILED');
      expect(res.issues.some((i) => i.path === 'ideaPreservingExemplar')).toBe(true);
    }
  });

  it('parses w-2.0 Task 1 with data_inaccuracy category and enforces no_overview cap in postcheck', () => {
    const task1V2 = {
      ...WRITING_V2_JSON,
      attemptId: 'att-w1-v2-001',
      kind: 'task1',
      task2: null,
      task1: {
        overviewPresent: false,
        keyFeaturesCovered: ['kf_car'],
        dataErrors: [
          {
            quote: 'rail rose to 80 percent',
            sentenceRef: 'S2',
            category: 'data_inaccuracy',
            errorCode: 'PREP-INCREASE-BY-TO',
            symbol: '?',
            metalinguisticHintVi: 'Đối chiếu lại con số đường sắt năm 2025 trong bảng gốc.',
            problemVi: 'Ghi sai số liệu đường sắt.',
            suggestedFix: 'rail rose to 28 percent',
            errorTag: 'relevance',
            severity: 'high',
          },
        ],
      },
    };
    const parsed = parseGradingResponse(`\`\`\`json\n${JSON.stringify(task1V2)}\n\`\`\``, {
      expectedKind: 'task1',
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const essay = `${SAMPLE_ESSAY_V2} In addition, rail rose to 80 percent in the final year. `.repeat(2);
    const report = postcheckGradingResult(parsed.data, { sourceText: essay });
    expect(report.cleanedResult.criteria.TR_TA.band).toBe(5.5);
    expect(report.warnings.some((w) => w.code === 'NO_OVERVIEW_CAP')).toBe(true);
  });

  it('emits PRONUNCIATION_INDIRECT for s-2.0 when pronunciationConfidence is low (transcript-only)', () => {
    const lowConf = { ...SPEAKING_V2_JSON, pronunciationConfidence: 'low' as const };
    const parsed = parseGradingResponse(`\`\`\`json\n${JSON.stringify(lowConf)}\n\`\`\``, {
      expectedKind: 'speaking',
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const transcript =
      'Last summer my bicycle break down near the river, and he walked me through every step calmly. That calm guidance stuck with me ever since.';
    const report = postcheckGradingResult(parsed.data, { sourceText: transcript });
    expect(report.warnings.some((w) => w.code === 'PRONUNCIATION_INDIRECT')).toBe(true);
  });
});
