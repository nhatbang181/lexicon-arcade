import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type {
  SpeakingCueCard,
  SpeakingPart3Set,
  SpeakingPhrase,
} from '../../core/content/schemas';
import {
  getTopActiveBossesFromDb,
  recordRealOutputInDb,
  seedDiagnosticBossesInDb,
} from '../../core/boss';
import {
  buildGradingPacket,
  isSpeakingResultV2,
  parseGradingResponse,
  postcheckGradingResult,
  type SpeakingResultV2,
} from '../../core/grading';
import {
  MicVadMonitor,
  PRONUNCIATION_PROXY_DISCLAIMER_VI,
  buildExportAudioFile,
  computeSpeechMetrics,
  selectExportAudioFormat,
  type VadSummary,
} from '../../core/speech';
import { LexiconV3DB } from '../../core/storage/db';
import {
  MASTER_STORIES_KV_KEY,
  advanceFromPartTransition,
  advanceReverseSpeakingStep,
  awardS1MasteryXp,
  beginMockExam,
  buildReverseSpeakingLessons,
  buildSpeakingCalibratedEvaluation,
  buildSpeakingPacketInput,
  buildTake2CueCardHud,
  checkTranscriptMemorization,
  compareTake2Metrics,
  createMockExamState,
  createReverseSpeakingState,
  evaluateReverseSpeakingAnswer,
  extractBossErrorsFromSpeakingResult,
  extractSessionPauseMarkers,
  findRecommendedMasterStories,
  finishExaminerPrompt,
  isCalibrationPredictionAccurate,
  loadMasterStoryPersonalization,
  pruneExcessRecordingBlobs,
  saveMasterStoryPersonalization,
  startPart2SpeakingEarly,
  submitCurrentTurn,
  toggleReverseChunkSelection,
} from './engine';
import { MasterStoriesDrawer } from './MasterStoriesDrawer';
import {
  MultimodalExportCard,
  triggerSyncCopyPrompt,
  triggerSyncShareOrDownloadAudio,
} from './MultimodalExportCard';
import { ReverseSpeakingFlow } from './ReverseSpeakingFlow';
import {
  MasterStoriesMapSchema,
  type SpeakingContentBundle,
} from './speakingLoader';
import { Take2Hud } from './Take2Hud';
import { VerbatimGate } from './VerbatimGate';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const SAMPLE_CUE_CARD: SpeakingCueCard = {
  id: 's2c:001',
  rotation: '2026-Q3',
  evergreen: true,
  category: 'person',
  prompt: 'Describe a teacher or mentor who had a lasting positive influence on you.',
  bullets: [
    'who this person is and how you met them',
    'what subject or skill they taught you',
    'what made their way of teaching distinctive',
  ],
  finalBullet: 'and explain why their influence has stayed with you.',
  audio: 'audio/speaking/s2c_001.mp3',
  linkedPart3Id: 's3s:001',
  sampleNotes: ['Mr Minh - physics', 'bicycle wheel demo', 'patient with mistakes'],
  band8Sample: {
    text: 'I would like to talk about Mr Minh, my Year Eleven physics teacher who completely transformed how I think about unfamiliar problems. What really stuck with me was his calm patience whenever our experiments went wrong.',
    estSeconds: 112,
  },
  roundingOffQs: ['Do you still keep in touch with this teacher?'],
};

const SAMPLE_PHRASES: SpeakingPhrase[] = [
  {
    id: 'sph:001',
    phrase: 'what really stuck with me was',
    band6Equivalent: 'I remember very much',
    function: 'example',
    usageVi: 'Nhấn mạnh chi tiết đọng lại sâu nhất',
    example: 'What really stuck with me was how calmly he handled the crisis.',
    audio: 'audio/speaking/sp_001.mp3',
  },
  {
    id: 'sph:002',
    phrase: 'looking back on it now',
    band6Equivalent: 'now when I think about it',
    function: 'conclude',
    usageVi: 'Nhìn lại trải nghiệm với góc nhìn trưởng thành hơn',
    example: 'Looking back on it now, that setback taught me real resilience.',
    audio: 'audio/speaking/sp_002.mp3',
  },
  {
    id: 'sph:003',
    phrase: 'far more rewarding than expected',
    band6Equivalent: 'much better than I thought',
    function: 'opinion',
    usageVi: 'Đánh giá kết quả vượt mong đợi một cách tự nhiên',
    example: 'Volunteering turned out to be far more rewarding than expected.',
    audio: 'audio/speaking/sp_003.mp3',
  },
  {
    id: 'sph:004',
    phrase: 'to put it in perspective',
    band6Equivalent: 'to make it clear',
    function: 'clarify',
    usageVi: 'Đặt vấn đề vào bối cảnh rõ ràng',
    example: 'To put it in perspective, our team fixed it in under ten minutes.',
    audio: 'audio/speaking/sp_004.mp3',
  },
];

const SAMPLE_PART3_SET: SpeakingPart3Set = {
  id: 's3s:001',
  linkedCueCardId: 's2c:001',
  questions: [
    {
      qid: 's3_001_q1',
      text: 'How has the relationship between teachers and students changed in recent decades?',
      type: 'compare',
      audio: 'audio/speaking/s3_001_q1.mp3',
      followUps: [],
    },
  ],
};

const SPEAKING_V2_RESPONSE: SpeakingResultV2 = {
  attemptId: 'att-s1-v2-test',
  promptVersion: 's-2.0',
  kind: 'speaking',
  criteria: {
    FC: {
      band: 7.5,
      summaryVi: 'Mạch kể rõ ràng, giữ nhịp ổn định trên 1 phút 50 giây.',
      evidenceSentences: ['He calmly walked me through every single step without rushing.'],
      strengths: [
        {
          quote: 'He calmly walked me through every single step without rushing.',
          whyVi: 'Trôi chảy tự nhiên, không khựng tìm từ.',
        },
      ],
      issues: [],
    },
    LR: {
      band: 7.5,
      summaryVi: 'Dùng cụm nói tự nhiên chuẩn C1.',
      evidenceSentences: ['What really stuck with me was his calm patience.'],
      strengths: [
        {
          quote: 'What really stuck with me was his calm patience.',
          whyVi: 'Cụm C1 ăn khớp ngữ cảnh tự nhiên.',
        },
      ],
      issues: [],
    },
    GRA: {
      band: 7.0,
      summaryVi: 'Câu phức đa dạng, còn 1 chỗ quên chia quá khứ.',
      evidenceSentences: ['Last year my bike break down near the bridge.'],
      strengths: [],
      issues: [
        {
          quote: 'Last year my bike break down near the bridge.',
          category: 'grammar_error',
          errorCode: 'TENSE-PAST-NARRATIVE',
          symbol: '!',
          metalinguisticHintVi: 'Mốc thời gian quá khứ yêu cầu chia động từ V2.',
          problemVi: 'Quên lùi thì quá khứ động từ break.',
          suggestedFix: 'Last year my bike broke down near the bridge.',
          fix: 'Last year my bike broke down near the bridge.',
          errorTag: 'tense',
          severity: 'high',
        },
      ],
    },
    P: {
      band: 7.0,
      summaryVi: 'Chấm trực tiếp từ file .m4a: trọng âm rõ, cần bật mạnh âm cuối /t/ và /d/.',
      strengths: [
        {
          quote: 'walked me through every single step',
          whyVi: 'Nối âm tự nhiên, dễ nghe.',
        },
      ],
      issues: [],
    },
  },
  partNotes: [{ part: '2', noteVi: 'Đủ ý Cue Card và giữ nhịp tốt.' }],
  pronunciationConfidence: 'high',
  cueCardUpgradeHud: {
    keywords: ['late afternoon rain', 'flat bicycle tyre', 'calm mechanic mentor', 'step-by-step fix', 'lasting composure'],
    c1Chunks: ['talked me through it', 'keep a level head', 'stuck with me ever since'],
    grammarReminders: ['Giữ Quá khứ đơn xuyên suốt chuyện kể', 'Bật rõ âm cuối /t/, /d/, /s/'],
  },
  bossRecurrence: [
    {
      code: 'TENSE-PAST-NARRATIVE',
      recurred: true,
      count: 1,
      quotes: ['Last year my bike break down near the bridge.'],
    },
  ],
  topPriorities: [
    { criterion: 'GRA', titleVi: 'Khóa thì quá khứ đơn', actionVi: 'Tự soi động từ khi kể kỷ niệm.' },
    { criterion: 'P', titleVi: 'Bật âm cuối -ed', actionVi: 'Luyện cụm có /t/ và /d/ cuối từ.' },
    { criterion: 'FC', titleVi: 'Giảm khựng >1s Part 3', actionVi: 'Mở câu bằng cụm câu giờ tự nhiên.' },
  ],
  upgrades: [
    {
      original: 'Last year my bike break down near the bridge.',
      upgraded: 'Last year my bicycle broke down right by the riverbank bridge.',
      criterion: 'GRA',
      noteVi: 'Chia đúng quá khứ đơn và tăng hình ảnh cụ thể.',
    },
  ],
  srsItems: [
    {
      kind: 'error',
      front: 'Last year my bike break down',
      back: 'Last year my bike broke down',
      noteVi: 'Quá khứ đơn cho mốc thời gian đã qua.',
    },
  ],
  confidence: 'high',
};

function makeVadWithStumbles(): VadSummary {
  return {
    totalDurationSec: 95,
    activeDurationSec: 92,
    speechDurationSec: 80,
    silenceDurationSec: 15,
    internalSilenceDurationSec: 12,
    silenceRatio: 0.158,
    startLatencySec: 1.1,
    pauseCount: 5,
    midPauseCount: 2,
    longPauseCount: 2,
    pausesOver1s: 4,
    longestPauseSec: 2.6,
    noiseFloorRms: 0.005,
    noiseFloorDbfs: -46,
    thresholdRms: 0.018,
    calibrated: true,
    noisyEnvironment: false,
    segments: [
      { type: 'speech', startMs: 1100, endMs: 15000, durationMs: 13900 },
      { type: 'silence', startMs: 15000, endMs: 15600, durationMs: 600, position: 'internal' },
      { type: 'speech', startMs: 15600, endMs: 42000, durationMs: 26400 },
      { type: 'silence', startMs: 42000, endMs: 44600, durationMs: 2600, position: 'internal' },
      { type: 'speech', startMs: 44600, endMs: 49000, durationMs: 4400 },
      { type: 'silence', startMs: 49000, endMs: 50500, durationMs: 1500, position: 'internal' },
      { type: 'speech', startMs: 50500, endMs: 55000, durationMs: 4500 },
      { type: 'silence', startMs: 55000, endMs: 57200, durationMs: 2200, position: 'internal' },
      { type: 'speech', startMs: 57200, endMs: 63000, durationMs: 5800 },
      { type: 'silence', startMs: 63000, endMs: 64800, durationMs: 1800, position: 'internal' },
      { type: 'speech', startMs: 64800, endMs: 93000, durationMs: 28200 },
    ],
    internalPauses: [
      { type: 'silence', startMs: 15000, endMs: 15600, durationMs: 600, position: 'internal' },
      { type: 'silence', startMs: 42000, endMs: 44600, durationMs: 2600, position: 'internal' },
      { type: 'silence', startMs: 49000, endMs: 50500, durationMs: 1500, position: 'internal' },
      { type: 'silence', startMs: 55000, endMs: 57200, durationMs: 2200, position: 'internal' },
      { type: 'silence', startMs: 63000, endMs: 64800, durationMs: 1800, position: 'internal' },
    ],
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('S1 Mock Examiner v2 (Zero-AI 4-step, Bẫy B3, Boss N1, Master Stories, Ngược-S, 300-cap)', () => {
  let testDb: LexiconV3DB;

  beforeEach(() => {
    testDb = new LexiconV3DB(`s1-v2-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  });

  afterEach(async () => {
    cleanup();
    await testDb.delete();
  });

  it('1. validates copied public/data/speaking/story_chaining_map_15.json has 15 stories & persists personalization in db.kv', async () => {
    const rawPath = path.resolve(process.cwd(), 'public/data/speaking/story_chaining_map_15.json');
    const rawJson = JSON.parse(fs.readFileSync(rawPath, 'utf8')) as unknown;
    const parsed = MasterStoriesMapSchema.parse(rawJson);

    expect(parsed.totalMasterStories).toBe(15);
    expect(parsed.stories).toHaveLength(15);
    expect(parsed.stories[0].id).toBe('MS-01');

    // Recommends exact matching Master Story + 4-step pivot for s2c:001
    const recommended = findRecommendedMasterStories(parsed.stories, SAMPLE_CUE_CARD);
    expect(recommended[0].isExactMatch).toBe(true);
    expect(recommended[0].story.id).toBe('MS-01');
    expect(recommended[0].matchedCueCard?.pivot4Steps.step1Hook).toContain('MS-01');

    // Persists Bang's real details in db.kv['s1_master_stories_user']
    const map = {
      'MS-01': {
        'Tên & vai trò người mentor': 'Anh Minh - Tech Lead',
        'Cảm xúc hiện tại khi nhớ lại': 'Biết ơn sự kiên nhẫn của anh',
      },
    };
    await saveMasterStoryPersonalization(map, testDb);
    const rawRow = await testDb.kv.get(MASTER_STORIES_KV_KEY);
    expect(rawRow?.key).toBe('s1_master_stories_user');
    const loaded = await loadMasterStoryPersonalization(testDb);
    expect(loaded['MS-01']['Tên & vai trò người mentor']).toBe('Anh Minh - Tech Lead');

    // Renders MasterStoriesDrawer with 4-step pivot & personalization inputs
    const onChange = vi.fn();
    render(
      <MasterStoriesDrawer
        open
        onClose={vi.fn()}
        stories={parsed.stories}
        activeCueCard={SAMPLE_CUE_CARD}
        personalization={loaded}
        onPersonalizationChange={onChange}
      />,
    );
    expect(screen.getByTestId('s1-story-pivot-4steps')).toBeTruthy();
    const slot0 = screen.getByTestId('s1-story-slot-0') as HTMLInputElement;
    expect(slot0.value).toBe('Anh Minh - Tech Lead');
    fireEvent.change(slot0, { target: { value: 'Thầy Hùng - Vật lý' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('2. extracts 25-35s worst hesitation window, renders VerbatimGate with skip & >= 60% rote memorization warning', () => {
    let state = createMockExamState({
      attemptId: 'att-s1-verbatim',
      mode: 'part2',
      cueCard: { ...SAMPLE_CUE_CARD, roundingOffQs: [] },
    });
    state = startPart2SpeakingEarly(
      finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state))),
    );
    const res = submitCurrentTurn(state, {
      transcript: 'Last summer my bicycle broke down near the river.',
      durationSec: 95,
      vadSummary: makeVadWithStumbles(),
    });

    const overview = extractSessionPauseMarkers(res.state);
    expect(overview.worstWindow).not.toBeNull();
    expect(overview.worstWindow!.durationSec).toBeGreaterThanOrEqual(25);
    expect(overview.worstWindow!.durationSec).toBeLessThanOrEqual(35);
    expect(overview.midClauseTimestampsSec.length).toBeGreaterThanOrEqual(4);

    // Build s-2.0 packet injecting mid-clause timestamps, Top 3 Bosses & verbatim text
    const packetInput = buildSpeakingPacketInput(res.state, {
      audioAttached: true,
      activeErrorBosses: [
        { code: 'TENSE-PAST-NARRATIVE', titleVi: 'Quên lùi thì quá khứ', hp: 100, status: 'active' },
      ],
      verbatimSelfTranscript: 'Um last year I go to... I went to Da Lat.',
      verbatimWindowLabel: '00:40–01:10',
    });
    const built = buildGradingPacket(packetInput);
    expect(built.promptVersion).toBe('s-2.0');
    expect(built.markdown).toContain('TENSE-PAST-NARRATIVE');
    expect(built.markdown).toContain('Mốc giây khựng giữa cụm');
    expect(built.markdown).toContain('Bản tự chép nguyên văn đoạn vấp 30s');
    expect(built.markdown).toContain('Có đính kèm file âm thanh thật');

    // UI VerbatimGate: detects >= 60% memorization overlap and fires complete/skip cleanly
    const onComplete = vi.fn();
    const onSkip = vi.fn();
    render(
      <VerbatimGate
        audioUrl={null}
        durationSec={95}
        markers={overview.markers}
        worstWindow={overview.worstWindow}
        referenceTexts={[SAMPLE_CUE_CARD.band8Sample.text]}
        onComplete={onComplete}
        onSkip={onSkip}
      />,
    );

    const textarea = screen.getByTestId('s1-verbatim-input');
    fireEvent.change(textarea, {
      target: { value: SAMPLE_CUE_CARD.band8Sample.text },
    });
    expect(screen.getByTestId('s1-memorization-warning')).toBeTruthy();

    fireEvent.click(screen.getByTestId('s1-verbatim-submit-btn'));
    expect(onComplete).toHaveBeenCalledWith(SAMPLE_CUE_CARD.band8Sample.text);

    fireEvent.click(screen.getByTestId('s1-verbatim-skip-btn'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('3. enforces Bẫy B3: true .m4a vs .webm MIME pairing + 2 separate synchronous user-gesture Copy & Share buttons', async () => {
    // 3a. Format detection
    expect(selectExportAudioFormat((m) => m === 'audio/mp4').extension).toBe('m4a');
    expect(selectExportAudioFormat((m) => m === 'audio/webm;codecs=opus').extension).toBe('webm');
    const mp4File = buildExportAudioFile(new Blob(['aac'], { type: 'audio/mp4' }), 'speaking-s1');
    const webmFile = buildExportAudioFile(new Blob(['opus'], { type: 'audio/webm;codecs=opus' }), 'speaking-s1');
    expect(mp4File.name).toBe('speaking-s1.m4a');
    expect(webmFile.name).toBe('speaking-s1.webm');

    // 3b. Synchronous user-gesture verification: clipboard.writeText & navigator.share called SYNCHRONOUSLY before click returns!
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: shareMock,
    });
    Object.defineProperty(navigator, 'canShare', {
      configurable: true,
      value: canShareMock,
    });

    const onCopied = vi.fn();
    const onShared = vi.fn();

    render(
      <MultimodalExportCard
        fullPromptMarkdown="PROMPT s-2.0 FULL BODY"
        shortShareText="Short share caption"
        audioBlob={new Blob(['aac-data'], { type: 'audio/mp4' })}
        fileBaseName="speaking-s1"
        midClauseTimestampsSec={[12.4, 44.2]}
        activeBosses={[{ code: 'TENSE-PAST-NARRATIVE', titleVi: 'Quên thì quá khứ' }]}
        onCopied={onCopied}
        onShared={onShared}
      />,
    );

    expect(screen.getByTestId('s1-export-file-badge').textContent).toContain('speaking-s1.m4a');

    // Click button 1 -> writeText MUST be invoked synchronously (0 awaits before it!)
    fireEvent.click(screen.getByTestId('s1-copy-prompt-btn'));
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith('PROMPT s-2.0 FULL BODY');
    expect(shareMock).not.toHaveBeenCalled();

    // Click button 2 -> navigator.share MUST be invoked synchronously with ready .m4a File!
    fireEvent.click(screen.getByTestId('s1-share-audio-btn'));
    expect(canShareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);
    const shareArg = shareMock.mock.calls[0][0] as { files: File[]; text: string };
    expect(shareArg.files[0].name).toBe('speaking-s1.m4a');
    expect(shareArg.files[0].type).toBe('audio/mp4');

    await waitFor(() => {
      expect(onCopied).toHaveBeenCalledTimes(1);
      expect(onShared).toHaveBeenCalledWith('share', 'speaking-s1.m4a');
    });

    // Direct helper check for PC fallback when canShare returns false
    canShareMock.mockReturnValue(false);
    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-webm');
    URL.revokeObjectURL = vi.fn();
    try {
      const pcRes = triggerSyncShareOrDownloadAudio(webmFile, 'caption');
      expect(pcRes.method).toBe('download');
      await expect(triggerSyncCopyPrompt('hello')).resolves.toBe(true);
    } finally {
      URL.createObjectURL = origCreateUrl;
      URL.revokeObjectURL = origRevokeUrl;
    }
  });

  it('4. parses s-2.0 JSON, shows calibrated band range + >=3 quotes + disclaimer, renders Take 2 HUD, and drives Boss N1 lifecycle + Mastery XP', async () => {
    const raw = `Part A nhận xét.\n\n\`\`\`json\n${JSON.stringify(SPEAKING_V2_RESPONSE)}\n\`\`\``;
    const parsed = parseGradingResponse(raw, {
      expectedKind: 'speaking',
      expectedAttemptId: 'att-s1-v2-test',
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(isSpeakingResultV2(parsed.data)).toBe(true);

    const sourceText = [
      'He calmly walked me through every single step without rushing.',
      'What really stuck with me was his calm patience.',
      'Last year my bike break down near the bridge.',
    ].join(' ');
    const postcheck = postcheckGradingResult(parsed.data, {
      sourceText,
      expectedAttemptId: 'att-s1-v2-test',
    });
    expect(postcheck.allowBandEvidence).toBe(true);

    // Calibrated band interval (INV-PED-02)
    const calibrated = buildSpeakingCalibratedEvaluation(
      postcheck.cleanedResult as SpeakingResultV2,
      postcheck.computedOverallBand ?? 7.5,
      postcheck.rawAverageBand ?? undefined,
    );
    expect(calibrated.range.displayVi).toContain('ước lượng');
    expect(calibrated.meetsMinEvidence).toBe(true);
    expect(calibrated.evidenceQuotes.length).toBeGreaterThanOrEqual(3);

    // Low-confidence pronunciation includes PRONUNCIATION_PROXY_DISCLAIMER_VI
    const lowConfEval = buildSpeakingCalibratedEvaluation(
      { ...(postcheck.cleanedResult as SpeakingResultV2), pronunciationConfidence: 'low' },
      7.0,
    );
    expect(lowConfEval.pronunciationNoteVi).toContain(PRONUNCIATION_PROXY_DISCLAIMER_VI);

    // Boss N1 integration: seed Boss -> recur heals -> 3 consecutive clean real outputs defeat Boss (+150 Mastery XP bypassing daily cap!)
    await seedDiagnosticBossesInDb(
      [{ errorCode: 'TENSE-PAST-NARRATIVE', correct: false, quote: 'Yesterday I go home' }],
      testDb,
    );
    const detected = extractBossErrorsFromSpeakingResult(postcheck.cleanedResult as SpeakingResultV2);
    expect(detected.some((d) => d.code === 'TENSE-PAST-NARRATIVE')).toBe(true);

    const healed = await recordRealOutputInDb(
      { attemptId: 'att-s1-recur-1', kind: 'speaking', detectedErrors: detected },
      testDb,
    );
    expect(healed.healedCodes).toContain('TENSE-PAST-NARRATIVE');

    // 3 consecutive clean Speaking outputs officially defeat the Boss (INV-PED-05)
    await recordRealOutputInDb({ attemptId: 'att-s1-clean-1', kind: 'speaking', detectedErrors: [] }, testDb);
    await recordRealOutputInDb({ attemptId: 'att-s1-clean-2', kind: 'speaking', detectedErrors: [] }, testDb);
    const defeated = await recordRealOutputInDb(
      { attemptId: 'att-s1-clean-3', kind: 'speaking', detectedErrors: [] },
      testDb,
    );
    expect(defeated.defeatedCodes).toContain('TENSE-PAST-NARRATIVE');
    expect(defeated.masteryXpEarned).toBe(150);

    const topAfter = await getTopActiveBossesFromDb(3, testDb);
    expect(topAfter.some((b) => b.code === 'TENSE-PAST-NARRATIVE')).toBe(false);

    // Mastery XP via awardMasteryXp (boss_defeated = +150 bypassing daily cap)
    const xpRes = await awardS1MasteryXp('boss_defeated', { database: testDb });
    expect(xpRes.awardedXp).toBe(150);
    expect(xpRes.bypassedDailyCap).toBe(true);

    // Take 2 HUD rendering & delta comparison
    const mockState = createMockExamState({
      attemptId: 'att-s1-v2-test',
      mode: 'part2',
      cueCard: SAMPLE_CUE_CARD,
    });
    const hud = buildTake2CueCardHud(mockState, {
      gradedResult: postcheck.cleanedResult as SpeakingResultV2,
    });
    expect(hud.keywords).toHaveLength(5);
    expect(hud.c1Chunks).toHaveLength(3);
    expect(hud.grammarReminders).toHaveLength(2);

    const take1Metrics = computeSpeechMetrics({
      transcript: 'Um I had a flat tyre and uh it was hard.',
      durationSec: 30,
      pauseDurationsSec: [2.4, 1.5, 2.2],
    });
    const take2Metrics = computeSpeechMetrics({
      transcript:
        'Last summer my bicycle broke down near the riverbank bridge, and a calm mechanic talked me through every step which stuck with me ever since.',
      durationSec: 20,
      pauseDurationsSec: [0.7],
    });
    const delta = compareTake2Metrics(take1Metrics, take2Metrics);
    expect(delta.improved).toBe(true);
    expect(delta.deltaPausesOver1s).toBeLessThan(0);

    render(<Take2Hud hud={hud} take1Metrics={take1Metrics} />);
    expect(screen.getByTestId('s1-take2-keywords').textContent).toContain('flat bicycle tyre');
    expect(screen.getByTestId('s1-take2-chunks').textContent).toContain('talked me through it');
    expect(screen.getByTestId('s1-take2-reminders').textContent).toContain('Quá khứ đơn');
  });

  it('5. runs Ngược-S (Reverse Speaking) 4 steps + checks 3 chunks & >= 60% memorization + Phrase Harvest', () => {
    const lessons = buildReverseSpeakingLessons([SAMPLE_CUE_CARD], SAMPLE_PHRASES, [SAMPLE_PART3_SET]);
    expect(lessons).toHaveLength(1);

    let rev = createReverseSpeakingState(lessons[0]);
    expect(rev.step).toBe('listen_model');

    rev = advanceReverseSpeakingStep(rev);
    expect(rev.step).toBe('harvest_3_chunks');

    // Cannot advance with fewer than 3 chunks
    rev = toggleReverseChunkSelection(rev, 'sph:001', 3);
    rev = toggleReverseChunkSelection(rev, 'sph:002', 3);
    expect(advanceReverseSpeakingStep(rev).step).toBe('harvest_3_chunks');

    rev = toggleReverseChunkSelection(rev, 'sph:003', 3);
    rev = advanceReverseSpeakingStep(rev);
    expect(rev.step).toBe('speak_personal');

    const chosen = rev.lesson.chunkOptions.filter((c) => rev.selectedChunkIds.includes(c.id));
    const goodEval = evaluateReverseSpeakingAnswer(
      'What really stuck with me was debugging with my mentor; looking back on it now, that project was far more rewarding than expected.',
      chosen,
      rev.lesson.modelAnswerEn,
    );
    expect(goodEval.usedCount).toBe(3);
    expect(goodEval.memorization.isMemorizedWarning).toBe(false);

    const copiedEval = evaluateReverseSpeakingAnswer(
      rev.lesson.modelAnswerEn,
      chosen,
      rev.lesson.modelAnswerEn,
    );
    expect(copiedEval.memorization.isMemorizedWarning).toBe(true);

    // Component smoke flow across all 4 steps
    const bundle: SpeakingContentBundle = {
      part1Topics: [],
      part2Cards: [SAMPLE_CUE_CARD],
      part3Sets: [SAMPLE_PART3_SET],
      phrases: SAMPLE_PHRASES,
      masterStories: [],
    };
    render(<ReverseSpeakingFlow content={bundle} onExitReverse={vi.fn()} />);
    expect(screen.getByTestId('s1-reverse-step-1')).toBeTruthy();
    fireEvent.click(screen.getByTestId('s1-reverse-next-btn'));
    expect(screen.getByTestId('s1-reverse-step-2')).toBeTruthy();

    fireEvent.click(screen.getByTestId('s1-reverse-chunk-sph:001'));
    fireEvent.click(screen.getByTestId('s1-reverse-chunk-sph:002'));
    fireEvent.click(screen.getByTestId('s1-reverse-chunk-sph:003'));
    fireEvent.click(screen.getByTestId('s1-reverse-next-btn'));
    expect(screen.getByTestId('s1-reverse-step-3')).toBeTruthy();

    fireEvent.click(screen.getByTestId('s1-reverse-next-btn'));
    expect(screen.getByTestId('s1-reverse-step-4')).toBeTruthy();
    fireEvent.click(screen.getByTestId('s1-reverse-finish-btn'));
    expect(screen.getByTestId('s1-reverse-complete')).toBeTruthy();
  });

  it('6. enforces 300-recording audioBlob retention cap while preserving transcripts & scores + checks memorization helper', async () => {
    const mockBlob = new Blob(['audio'], { type: 'audio/mp4' });
    // Insert 6 recordings and prune with cap = 3 (same logic as 300 cap, fast in unit test)
    for (let i = 1; i <= 6; i++) {
      await testDb.recordings.add({
        part: 2,
        promptId: `s2c:00${i}`,
        durationSec: 90,
        transcript: `Transcript #${i}`,
        audioBlob: mockBlob,
        audioBytes: 500,
        metrics: { wpm: 140, pausesOver1s: 1, pausesOver2s: 0, avgRunLength: 10, fillerCount: 1 },
        createdAt: 1000 * i,
      });
    }

    const pruned = await pruneExcessRecordingBlobs(testDb, 3);
    expect(pruned.prunedCount).toBe(3);
    expect(pruned.freedBytes).toBe(1500);

    const all = await testDb.recordings.orderBy('createdAt').toArray();
    expect(all).toHaveLength(6);
    // Oldest 3 lost audioBlob but kept transcript & metrics
    for (let i = 0; i < 3; i++) {
      expect(all[i].audioBlob).toBeNull();
      expect(all[i].audioBytes).toBe(0);
      expect(all[i].transcript).toBe(`Transcript #${i + 1}`);
      expect(all[i].metrics?.wpm).toBe(140);
    }
    // Newest 3 kept audioBlob
    for (let i = 3; i < 6; i++) {
      expect(all[i].audioBlob).not.toBeNull();
      expect(all[i].audioBytes).toBe(500);
    }

    // Check checkTranscriptMemorization helper
    const state = createMockExamState({
      attemptId: 'att-mem',
      mode: 'part2',
      cueCard: SAMPLE_CUE_CARD,
    });
    const memHit = checkTranscriptMemorization(SAMPLE_CUE_CARD.band8Sample.text, state, SAMPLE_PHRASES);
    expect(memHit.isMemorizedWarning).toBe(true);
  });

  it('7. guarantees 0 AudioContext leaks across 10 enter/exit MicVadMonitor lifecycles', () => {
    let openCount = 0;
    let totalCreated = 0;
    class TrackingAudioContext {
      public state: AudioContextState = 'running';
      constructor() {
        openCount += 1;
        totalCreated += 1;
      }
      public createMediaStreamSource() {
        return { connect: vi.fn(), disconnect: vi.fn() };
      }
      public createAnalyser() {
        return { fftSize: 1024, getFloatTimeDomainData: (arr: Float32Array) => arr.fill(0) };
      }
      public close() {
        if (this.state !== 'closed') {
          this.state = 'closed';
          openCount -= 1;
        }
        return Promise.resolve();
      }
    }

    const origAudioCtx = window.AudioContext;
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: TrackingAudioContext,
    });

    try {
      for (let i = 0; i < 10; i++) {
        const monitor = new MicVadMonitor({ calibrationDurationMs: 0, pollIntervalMs: 40 });
        monitor.start({} as MediaStream);
        monitor.stop();
      }
      expect(totalCreated).toBe(10);
      expect(openCount).toBe(0);
    } finally {
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        value: origAudioCtx,
      });
    }
  });

  it('8. gates calibration_accurate (+20 XP) on <= 0.5 self-prediction and enforces shared 400 XP/day cap', async () => {
    // Self-prediction gate (INV-PED-04 / D-MAX-06)
    expect(isCalibrationPredictionAccurate(null, 7.0)).toBe(false);
    expect(isCalibrationPredictionAccurate(undefined, 7.0)).toBe(false);
    expect(isCalibrationPredictionAccurate(6.0, 7.0)).toBe(false);
    expect(isCalibrationPredictionAccurate(6.5, 7.0)).toBe(true);
    expect(isCalibrationPredictionAccurate(7.5, 7.0)).toBe(true);
    expect(isCalibrationPredictionAccurate(7.0, 7.0)).toBe(true);

    // Shared 400 XP/day cap synchronized with S2 KV keys
    const fixedNow = new Date(2026, 10, 27, 10, 0, 0);
    const todayKey = '2026-11-27';
    await testDb.kv.put({ key: 's2_daily_mastery_xp_date', value: todayKey });
    await testDb.kv.put({ key: 's2_daily_mastery_xp_amount', value: 390 });

    const calAward = await awardS1MasteryXp('calibration_accurate', {
      database: testDb,
      now: fixedNow,
    });
    expect(calAward.awardedXp).toBe(10);
    expect(calAward.cappedByDailyLimit).toBe(true);
    expect(calAward.nextDailyCappedXp).toBe(400);

    // Subsequent capped event on same day gets 0 XP
    const zeroAfterCap = await awardS1MasteryXp('calibration_accurate', {
      database: testDb,
      now: fixedNow,
    });
    expect(zeroAfterCap.awardedXp).toBe(0);
    expect(zeroAfterCap.reason).toBe('daily_cap_reached');

    // Verify S2 daily KV amount was synced to 400
    const s2Synced = await testDb.kv.get('s2_daily_mastery_xp_amount');
    expect(s2Synced?.value).toBe(400);

    // Verify MultimodalExportCard wraps long MIME badges cleanly without overflow classes
    render(
      <MultimodalExportCard
        fullPromptMarkdown="PROMPT s-2.0"
        audioBlob={new Blob(['opus-audio'], { type: 'audio/webm;codecs=opus' })}
        fileBaseName="speaking-att-s1-full-longfilename12345"
      />,
    );
    const badge = screen.getByTestId('s1-export-file-badge');
    expect(badge.className).toContain('max-w-full');
    expect(badge.className).toContain('break-all');
    const shareBtn = screen.getByTestId('s1-share-audio-btn');
    expect(shareBtn.className).toContain('max-w-full');
    expect(shareBtn.className).toContain('break-all');
  });
});
