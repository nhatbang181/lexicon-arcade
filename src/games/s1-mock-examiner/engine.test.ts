import { describe, expect, it } from 'vitest';
import type {
  SpeakingCueCard,
  SpeakingPart1Topic,
  SpeakingPart3Set,
} from '../../core/content/schemas';
import { buildGradingPacket } from '../../core/grading/packet';
import type { VadSummary } from '../../core/speech';
import { SPEAKING_CLAUDE_RESPONSE } from '../../test/fixtures/grading';
import {
  adaptSpeakingSampleResponse,
  advanceFromPartTransition,
  beginMockExam,
  buildSpeakingPacketInput,
  CLAUDE_GRADE_BONUS_XP,
  compareRetryMetrics,
  computeMockXp,
  createMockExamState,
  enterMicCheck,
  finishExaminerPrompt,
  formatClockMMSS,
  getCurrentRotation,
  getCurrentTurn,
  getPartTransitionCopy,
  PART1_MAX_SEC,
  PART2_PREP_SEC,
  PART2_TALK_MAX_SEC,
  PART3_MAX_SEC,
  pickWeightedByRotation,
  replaceTurnTranscript,
  requestRepeatQuestion,
  retryTurnWithResult,
  selectDynamicFollowUp,
  startPart2SpeakingEarly,
  submitCurrentTurn,
  summarizeMockSession,
  tickMockTimer,
  toggleRevealQuestionText,
  updatePart2Notes,
  XP_BY_MODE,
} from './engine';

// ---------------------------------------------------------------------------
// Test Fixtures
// ---------------------------------------------------------------------------

const SAMPLE_PART1_TOPICS: SpeakingPart1Topic[] = [
  {
    id: 's1t:work_study',
    topic: 'Work and Study',
    rotation: '2026-Q3',
    evergreen: true,
    questions: [
      {
        qid: 's1_ws_q1',
        text: 'Do you work or are you a student?',
        audio: 'audio/speaking/s1_ws_q1.mp3',
        ideaHintsEn: ['job role', 'why chosen'],
        areSample: {
          answer: 'I work as a software engineer.',
          reason: 'I enjoy solving practical problems.',
          example: 'Last week I optimised our checkout flow.',
        },
      },
      {
        qid: 's1_ws_q2',
        text: 'What do you find most rewarding about your job?',
        audio: 'audio/speaking/s1_ws_q2.mp3',
        ideaHintsEn: ['impact', 'learning'],
      },
      {
        qid: 's1_ws_q3',
        text: 'Do you prefer working alone or in a team?',
        audio: 'audio/speaking/s1_ws_q3.mp3',
        ideaHintsEn: ['focus', 'collaboration'],
      },
    ],
  },
  {
    id: 's1t:hometown',
    topic: 'Hometown',
    rotation: '2026-Q3',
    evergreen: true,
    questions: [
      {
        qid: 's1_ht_q1',
        text: 'Where is your hometown?',
        audio: 'audio/speaking/s1_ht_q1.mp3',
        ideaHintsEn: ['coast', 'atmosphere'],
      },
      {
        qid: 's1_ht_q2',
        text: 'Has your hometown changed much recently?',
        audio: 'audio/speaking/s1_ht_q2.mp3',
        ideaHintsEn: ['new bridges', 'tourism'],
      },
    ],
  },
];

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
    text: 'I would like to talk about Mr Minh, my Year Eleven physics teacher who completely transformed how I think about unfamiliar problems.',
    estSeconds: 112,
  },
  roundingOffQs: ['Do you still keep in touch with this teacher?'],
};

const SAMPLE_PART3_SET: SpeakingPart3Set = {
  id: 's3s:001',
  linkedCueCardId: 's2c:001',
  questions: [
    {
      qid: 's3_001_q1',
      text: 'How has the relationship between teachers and students changed?',
      type: 'compare',
      audio: 'audio/speaking/s3_001_q1.mp3',
      followUps: [
        { text: 'Do you see that shift as mostly positive?', audio: 'audio/speaking/s3_001_q1_f1.mp3' },
        { text: 'Could too much informality undermine discipline?', audio: 'audio/speaking/s3_001_q1_f2.mp3' },
      ],
    },
    {
      qid: 's3_001_q2',
      text: 'What qualities separate an inspiring teacher from a merely competent one?',
      type: 'evaluate',
      audio: 'audio/speaking/s3_001_q2.mp3',
      followUps: [
        { text: 'Can those qualities be trained or are they personality?', audio: 'audio/speaking/s3_001_q2_f1.mp3' },
        { text: 'Does subject knowledge matter less than communication skill?', audio: 'audio/speaking/s3_001_q2_f2.mp3' },
      ],
    },
    {
      qid: 's3_001_q3',
      text: 'Why do some countries struggle to attract talented graduates into teaching?',
      type: 'cause',
      audio: 'audio/speaking/s3_001_q3.mp3',
      followUps: [
        { text: 'Is salary the main barrier or workload as well?', audio: 'audio/speaking/s3_001_q3_f1.mp3' },
      ],
    },
    {
      qid: 's3_001_q4',
      text: 'If schools placed less emphasis on standardised exams, how might teaching change?',
      type: 'hypothetical',
      audio: 'audio/speaking/s3_001_q4.mp3',
      followUps: [
        { text: 'How would universities assess applicants fairly then?', audio: 'audio/speaking/s3_001_q4_f1.mp3' },
        { text: 'Would all parents welcome that kind of reform?', audio: 'audio/speaking/s3_001_q4_f2.mp3' },
      ],
    },
  ],
};

function makeVadSummary(overrides: Partial<VadSummary> = {}): VadSummary {
  return {
    totalDurationSec: 32,
    activeDurationSec: 30,
    speechDurationSec: 27,
    silenceDurationSec: 5,
    internalSilenceDurationSec: 3,
    silenceRatio: 0.156,
    startLatencySec: 1.2,
    pauseCount: 2,
    midPauseCount: 1,
    longPauseCount: 0,
    pausesOver1s: 1,
    longestPauseSec: 1.4,
    noiseFloorRms: 0.005,
    noiseFloorDbfs: -46,
    thresholdRms: 0.02,
    calibrated: true,
    noisyEnvironment: false,
    segments: [],
    internalPauses: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('S1 Mock Examiner pure engine', () => {
  it('1. builds Part 1 mode with 2 topics (5 questions, 45s max each)', () => {
    const state = createMockExamState({
      attemptId: 'att-p1',
      mode: 'part1',
      allPart1Topics: SAMPLE_PART1_TOPICS,
    });

    expect(state.phase).toBe('setup');
    expect(state.activePart).toBe('1');
    expect(state.turns).toHaveLength(5);
    expect(state.turns.every((t) => t.part === '1' && t.maxDurationSec === PART1_MAX_SEC)).toBe(true);
    expect(state.cueCard).toBeNull();
    expect(state.part3Set).toBeNull();
  });

  it('2. builds Part 2 mode with cue card long turn (120s) + rounding-off question', () => {
    const state = createMockExamState({
      attemptId: 'att-p2',
      mode: 'part2',
      cueCard: SAMPLE_CUE_CARD,
    });

    expect(state.activePart).toBe('2');
    expect(state.turns).toHaveLength(2);
    expect(state.turns[0].turnKind).toBe('part2_long');
    expect(state.turns[0].maxDurationSec).toBe(PART2_TALK_MAX_SEC);
    expect(state.turns[1].turnKind).toBe('part2_rounding');
  });

  it('3. builds Part 3 mode and prioritizes hypothetical/evaluate questions at higher level', () => {
    const low = createMockExamState({
      attemptId: 'att-p3-low',
      mode: 'part3',
      level: 2,
      part3Set: SAMPLE_PART3_SET,
    });
    const high = createMockExamState({
      attemptId: 'att-p3-high',
      mode: 'part3',
      level: 5,
      part3Set: SAMPLE_PART3_SET,
    });

    expect(low.turns).toHaveLength(4);
    expect(low.turns[0].questionType).toBe('compare');
    expect(low.turns.every((t) => t.maxDurationSec === PART3_MAX_SEC)).toBe(true);

    // High level promotes evaluate & hypothetical to the front
    expect(['evaluate', 'hypothetical']).toContain(high.turns[0].questionType);
    expect(['evaluate', 'hypothetical']).toContain(high.turns[1].questionType);
  });

  it('4. builds Full Test mode linking Part 1 -> Part 2 cue card -> linked Part 3 set', () => {
    const state = createMockExamState({
      attemptId: 'att-full',
      mode: 'full',
      allPart1Topics: SAMPLE_PART1_TOPICS,
      allCueCards: [SAMPLE_CUE_CARD],
      allPart3Sets: [SAMPLE_PART3_SET],
    });

    const parts = state.turns.map((t) => t.part);
    expect(parts.filter((p) => p === '1')).toHaveLength(5);
    expect(parts.filter((p) => p === '2')).toHaveLength(2);
    expect(parts.filter((p) => p === '3')).toHaveLength(4);
    expect(state.cueCard?.id).toBe('s2c:001');
    expect(state.part3Set?.id).toBe('s3s:001');
  });

  it('5. transitions cleanly from setup -> mic_check -> part_transition -> examiner_asking -> candidate_speaking', () => {
    let state = createMockExamState({
      attemptId: 'att-flow',
      mode: 'part1',
      part1Topics: [SAMPLE_PART1_TOPICS[0]],
    });

    state = enterMicCheck(state);
    expect(state.phase).toBe('mic_check');

    state = beginMockExam(state, 1000);
    expect(state.phase).toBe('part_transition');
    expect(state.activePart).toBe('1');

    state = advanceFromPartTransition(state);
    expect(state.phase).toBe('examiner_asking');

    state = finishExaminerPrompt(state);
    expect(state.phase).toBe('candidate_speaking');
    expect(state.turnRemainingSec).toBe(PART1_MAX_SEC);
  });

  it('6. runs Part 2 60-second prep timer and auto-transitions to 120-second talk phase', () => {
    let state = createMockExamState({
      attemptId: 'att-p2-timer',
      mode: 'part2',
      cueCard: SAMPLE_CUE_CARD,
    });
    state = beginMockExam(state);
    state = advanceFromPartTransition(state);
    state = finishExaminerPrompt(state);

    expect(state.phase).toBe('part2_prep');
    expect(state.prepRemainingSec).toBe(PART2_PREP_SEC);

    state = updatePart2Notes(state, 'Mr Minh - bicycle wheel demo');
    expect(state.part2Notes).toBe('Mr Minh - bicycle wheel demo');

    state = tickMockTimer(state, 25);
    expect(state.phase).toBe('part2_prep');
    expect(state.prepRemainingSec).toBe(35);

    state = tickMockTimer(state, 35);
    expect(state.phase).toBe('candidate_speaking');
    expect(state.prepRemainingSec).toBe(0);
    expect(state.turnRemainingSec).toBe(PART2_TALK_MAX_SEC);
  });

  it('7. supports starting Part 2 talk early and auto-stops at 120s limit', () => {
    let state = createMockExamState({
      attemptId: 'att-p2-talk',
      mode: 'part2',
      cueCard: SAMPLE_CUE_CARD,
    });
    state = finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state)));
    state = startPart2SpeakingEarly(state);

    expect(state.phase).toBe('candidate_speaking');
    expect(state.turnRemainingSec).toBe(120);
    expect(state.autoStopDue).toBe(false);

    state = tickMockTimer(state, 90);
    expect(state.turnElapsedSec).toBe(90);
    expect(state.turnRemainingSec).toBe(30);
    expect(state.autoStopDue).toBe(false);

    state = tickMockTimer(state, 30);
    expect(state.turnElapsedSec).toBe(120);
    expect(state.turnRemainingSec).toBe(0);
    expect(state.autoStopDue).toBe(true);
  });

  it('8. warns if candidate stops Part 2 before 60s and accepts on forceFinish confirmation', () => {
    let state = createMockExamState({
      attemptId: 'att-p2-short',
      mode: 'part2',
      cueCard: SAMPLE_CUE_CARD,
    });
    state = startPart2SpeakingEarly(
      finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state))),
    );

    const firstAttempt = submitCurrentTurn(state, {
      transcript: 'Mr Minh was a great physics teacher who inspired me.',
      durationSec: 42,
    });
    expect(firstAttempt.accepted).toBe(false);
    expect(firstAttempt.part2TooShortWarning).toBe(true);
    expect(firstAttempt.state.part2ShortWarningShown).toBe(true);
    expect(firstAttempt.state.completedTurns).toHaveLength(0);

    const forced = submitCurrentTurn(firstAttempt.state, {
      transcript: 'Mr Minh was a great physics teacher who inspired me.',
      durationSec: 42,
      forceFinish: true,
    });
    expect(forced.accepted).toBe(true);
    expect(forced.state.completedTurns).toHaveLength(1);
    expect(getCurrentTurn(forced.state)?.turnKind).toBe('part2_rounding');
  });

  it('9. dynamically inserts Part 3 follow-up after short answer and scheduled turns without duplicates', () => {
    const q1Turn = createMockExamState({
      attemptId: 'att-fu',
      mode: 'part3',
      level: 5,
      part3Set: SAMPLE_PART3_SET,
    }).turns[0];

    // Short answer (< 22 words) triggers dynamic follow-up immediately
    const shortFu = selectDynamicFollowUp({
      turn: q1Turn,
      part3MainTurnNumber: 1,
      answerTranscript: 'I think teachers are nicer now.',
      level: 3,
      followUpsInserted: 0,
      usedFollowUpTexts: [],
    });
    expect(shortFu).not.toBeNull();
    expect(shortFu?.isFollowUp).toBe(true);
    expect(shortFu?.questionText).toBe(q1Turn.followUps?.[0].text);

    // High level + developed answer on scheduled Q2 selects the deeper second follow-up
    const deepFu = selectDynamicFollowUp({
      turn: q1Turn,
      part3MainTurnNumber: 2,
      answerTranscript:
        'Historically teachers held strict authority in classrooms; however, nowadays education emphasises dialogue, mutual respect, and collaborative inquiry, although boundaries still matter greatly.',
      level: 5,
      followUpsInserted: 0,
      usedFollowUpTexts: [],
    });
    expect(deepFu?.questionText).toBe(q1Turn.followUps?.[1].text);

    // Respects max follow-ups per session (2)
    const capped = selectDynamicFollowUp({
      turn: q1Turn,
      part3MainTurnNumber: 4,
      answerTranscript: 'Yes.',
      level: 5,
      followUpsInserted: 2,
      usedFollowUpTexts: [],
    });
    expect(capped).toBeNull();
  });

  it('10. inserts dynamic follow-up into live Part 3 turn queue and transitions through to recap', () => {
    let state = createMockExamState({
      attemptId: 'att-p3-live',
      mode: 'part3',
      level: 2,
      part3Set: {
        ...SAMPLE_PART3_SET,
        questions: SAMPLE_PART3_SET.questions.slice(0, 2),
      },
    });
    state = finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state)));

    // Turn 1: long answer -> no follow-up on Q1
    const r1 = submitCurrentTurn(state, {
      transcript:
        'Teachers and students interact far more openly today because classrooms encourage discussion, project work, and critical questions instead of one-way lectures from thirty years ago.',
      durationSec: 25,
    });
    expect(r1.insertedFollowUp).toBeNull();
    expect(r1.state.phase).toBe('examiner_asking');

    // Turn 2 (scheduled follow-up slot): inserts follow-up right after Q2
    state = finishExaminerPrompt(r1.state);
    const r2 = submitCurrentTurn(state, {
      transcript:
        'An inspiring teacher sparks genuine curiosity, listens carefully to students, and connects abstract concepts to real-world situations rather than merely reading slides.',
      durationSec: 28,
    });
    expect(r2.insertedFollowUp).not.toBeNull();
    expect(getCurrentTurn(r2.state)?.isFollowUp).toBe(true);

    // Answer the follow-up -> finishes into recap
    state = finishExaminerPrompt(r2.state);
    const r3 = submitCurrentTurn(state, {
      transcript:
        'I believe core communication habits can be trained through mentorship and classroom feedback, even though natural empathy certainly gives some educators a head start.',
      durationSec: 24,
      nowMs: 99999,
    });
    expect(r3.state.phase).toBe('recap');
    expect(r3.state.completedTurns).toHaveLength(3);
    expect(r3.state.endedAtMs).toBe(99999);
  });

  it('11. triggers part_transition screens across P1 -> P2 -> P3 boundaries in Full Test', () => {
    let state = createMockExamState({
      attemptId: 'att-full-boundaries',
      mode: 'full',
      part1Topics: [
        { ...SAMPLE_PART1_TOPICS[0], questions: [SAMPLE_PART1_TOPICS[0].questions[0]] },
      ],
      cueCard: SAMPLE_CUE_CARD,
      part3Set: {
        ...SAMPLE_PART3_SET,
        questions: [SAMPLE_PART3_SET.questions[0]],
      },
    });

    state = beginMockExam(state);
    expect(state.phase).toBe('part_transition');
    expect(state.activePart).toBe('1');

    state = finishExaminerPrompt(advanceFromPartTransition(state));
    const afterP1 = submitCurrentTurn(state, {
      transcript: 'I work full-time as a software engineer and really enjoy building useful tools.',
      durationSec: 18,
    });
    expect(afterP1.state.phase).toBe('part_transition');
    expect(afterP1.state.activePart).toBe('2');

    // Part 2 long turn
    state = startPart2SpeakingEarly(finishExaminerPrompt(advanceFromPartTransition(afterP1.state)));
    const afterP2Long = submitCurrentTurn(state, {
      transcript: SAMPLE_CUE_CARD.band8Sample.text,
      durationSec: 108,
    });
    expect(afterP2Long.state.phase).toBe('examiner_asking');
    expect(afterP2Long.state.activePart).toBe('2');

    // Part 2 rounding-off -> crosses into Part 3 transition
    state = finishExaminerPrompt(afterP2Long.state);
    const afterP2Round = submitCurrentTurn(state, {
      transcript: 'Yes, we still exchange messages on Teachers Day every year.',
      durationSec: 12,
    });
    expect(afterP2Round.state.phase).toBe('part_transition');
    expect(afterP2Round.state.activePart).toBe('3');
  });

  it('12. enforces Training vs Exam rules for repeat question and text reveal', () => {
    const training = createMockExamState({
      attemptId: 'att-train',
      mode: 'part1',
      style: 'training',
      part1Topics: [SAMPLE_PART1_TOPICS[0]],
    });
    const firstRepeat = requestRepeatQuestion(training);
    expect(firstRepeat.allowed).toBe(true);
    expect(firstRepeat.state.currentTurnRepeatCount).toBe(1);

    const secondRepeat = requestRepeatQuestion(firstRepeat.state);
    expect(secondRepeat.allowed).toBe(false);

    const exam = createMockExamState({
      attemptId: 'att-exam',
      mode: 'part1',
      style: 'exam',
      part1Topics: [SAMPLE_PART1_TOPICS[0]],
    });
    expect(requestRepeatQuestion(exam).allowed).toBe(false);
    expect(toggleRevealQuestionText(exam).currentTurnTextRevealed).toBe(false);
    // Audio fallback can force reveal even in exam mode
    expect(toggleRevealQuestionText(exam, { forceFallback: true }).currentTurnTextRevealed).toBe(
      true,
    );
  });

  it('13. aggregates SpeakingMetrics across turns including WPM, pauses, fillers, MATTR, and low-confidence words', () => {
    let state = createMockExamState({
      attemptId: 'att-metrics',
      mode: 'full',
      part1Topics: [
        { ...SAMPLE_PART1_TOPICS[0], questions: [SAMPLE_PART1_TOPICS[0].questions[0]] },
      ],
      cueCard: { ...SAMPLE_CUE_CARD, roundingOffQs: [] },
      part3Set: { ...SAMPLE_PART3_SET, questions: [] },
    });

    state = finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state)));
    const p1 = submitCurrentTurn(state, {
      transcript:
        'Honestly I work as a software engineer because I enjoy solving complex technical challenges every single day at work.',
      durationSec: 12,
      vadSummary: makeVadSummary({ activeDurationSec: 10, startLatencySec: 1.0, longPauseCount: 0 }),
      asrSegments: [{ text: 'technical challenges', confidence: 0.92, timestampMs: 1000, isLowConfidence: false }],
    });

    state = startPart2SpeakingEarly(finishExaminerPrompt(advanceFromPartTransition(p1.state)));
    const p2 = submitCurrentTurn(state, {
      transcript:
        'Um I would like to describe Mr Minh who taught physics with remarkable patience, like whenever we struggled with laboratory experiments he calmly guided our reasoning until every student genuinely understood the underlying principles behind motion and electricity.',
      durationSec: 105,
      vadSummary: makeVadSummary({
        activeDurationSec: 102,
        startLatencySec: 1.6,
        pauseCount: 3,
        midPauseCount: 2,
        longPauseCount: 1,
      }),
      asrSegments: [
        { text: 'laboratory experiments', confidence: 0.61, timestampMs: 5000, isLowConfidence: true },
      ],
    });

    const summary = summarizeMockSession(p2.state);
    expect(summary.completedTurnCount).toBe(2);
    expect(summary.part2DurationSec).toBe(102);
    expect(summary.medianStartLatencySec).toBe(1.3);
    expect(summary.combined.fillerCount).toBeGreaterThanOrEqual(2); // um + like
    expect(summary.combined.wpm).toBeGreaterThan(0);
    expect(summary.combined.lexicalDiversity.mattr).toBeGreaterThan(0.5);
    expect(summary.lowConfidenceWords.some((w) => w.word === 'laboratory')).toBe(true);
    expect(summary.selfPracticeScore).toBeGreaterThan(0);
    expect(summary.xpEarned).toBe(0);
  });

  it('14. enforces INV-PED-04: regular mock session completion always grants 0 persistent XP across all 4 modes', () => {
    expect(XP_BY_MODE.part1).toBe(0);
    expect(XP_BY_MODE.part2).toBe(0);
    expect(XP_BY_MODE.part3).toBe(0);
    expect(XP_BY_MODE.full).toBe(0);
    expect(CLAUDE_GRADE_BONUS_XP).toBe(0);
    expect(computeMockXp('part1')).toBe(0);
    expect(computeMockXp('part2')).toBe(0);
    expect(computeMockXp('part3')).toBe(0);
    expect(computeMockXp('full')).toBe(0);
    expect(computeMockXp('full', { hasClaudeGrade: true })).toBe(0);
    expect(computeMockXp('part1', { completedTurnCount: 0 })).toBe(0);
  });

  it('15. generates 0-cost Claude Speaking grading packet matching SPEAKING.md rubric', () => {
    let state = createMockExamState({
      attemptId: 'att-s1-packet-42',
      mode: 'part2',
      style: 'exam',
      cueCard: { ...SAMPLE_CUE_CARD, roundingOffQs: [] },
    });
    state = updatePart2Notes(state, 'Mr Minh, bicycle wheel, calm guidance');
    state = startPart2SpeakingEarly(finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state))));
    const res = submitCurrentTurn(state, {
      transcript: SAMPLE_CUE_CARD.band8Sample.text,
      durationSec: 108,
      vadSummary: makeVadSummary({ activeDurationSec: 108, startLatencySec: 1.4 }),
      asrSegments: [{ text: 'transformed unfamiliar', confidence: 0.64, timestampMs: 2000, isLowConfidence: true }],
    });

    const packetInput = buildSpeakingPacketInput(res.state);
    expect(packetInput.kind).toBe('speaking');
    expect(packetInput.attemptId).toBe('att-s1-packet-42');
    expect(packetInput.cueCard?.notes).toBe('Mr Minh, bicycle wheel, calm guidance');
    expect(packetInput.metrics?.part2DurationSec).toBe(108);

    const built = buildGradingPacket(packetInput);
    expect(built.promptVersion).toBe('s-2.0');
    expect(built.filename).toBe('cham_att-s1-packet-42.md');
    expect(built.markdown).toContain('IELTS SPEAKING');
    expect(built.markdown).toContain('att-s1-packet-42');
    expect(built.markdown).toContain('Part 2 Cue Card');
    expect(built.markdown).toContain('Mr Minh, bicycle wheel, calm guidance');
    expect(built.markdown).toContain('Chỉ số Fluency');
    expect(built.markdown).toContain('transformed');
  });

  it('16. recalculates metrics when user edits a transcript or retries a single turn', () => {
    let state = createMockExamState({
      attemptId: 'att-retry',
      mode: 'part1',
      part1Topics: [
        { ...SAMPLE_PART1_TOPICS[0], questions: [SAMPLE_PART1_TOPICS[0].questions[0]] },
      ],
    });
    state = finishExaminerPrompt(advanceFromPartTransition(beginMockExam(state)));
    const done = submitCurrentTurn(state, {
      transcript: 'Um I work as engineer.',
      durationSec: 15,
      vadSummary: makeVadSummary({ activeDurationSec: 15, longPauseCount: 2, pauseCount: 4 }),
    });

    const edited = replaceTurnTranscript(
      done.state,
      's1_ws_q1',
      'I currently work full-time as a software engineer focusing on web applications.',
    );
    expect(edited.completedTurns[0].metrics.wordCount).toBe(12);

    const retried = retryTurnWithResult(done.state, 's1_ws_q1', {
      transcript:
        'I currently work full-time as a software engineer at a product company because I love turning tricky technical challenges into fast tools people use every day.',
      durationSec: 12,
      vadSummary: makeVadSummary({ activeDurationSec: 12, longPauseCount: 0, pauseCount: 1 }),
    });
    expect(retried.comparison).not.toBeNull();
    expect(retried.comparison!.deltaLongPausesPerMin).toBeLessThan(0);
    expect(retried.comparison!.deltaWordCount).toBeGreaterThan(10);
    expect(retried.comparison!.summaryVi).toContain('tiến bộ');

    // Direct compareRetryMetrics smoke check
    const direct = compareRetryMetrics(
      's1_ws_q1',
      done.state.completedTurns[0].metrics,
      retried.state.completedTurns[0].metrics,
    );
    expect(direct.deltaMeanRunLength).toBeGreaterThan(0);
  });

  it('17. handles rotation computation, weighted selection, sample response adaptation, and formatters', () => {
    expect(getCurrentRotation(new Date('2026-02-15T00:00:00Z'))).toBe('2026-Q1');
    expect(getCurrentRotation(new Date('2026-06-10T00:00:00Z'))).toBe('2026-Q2');
    expect(getCurrentRotation(new Date('2026-11-21T00:00:00Z'))).toBe('2026-Q3');

    const picked = pickWeightedByRotation(SAMPLE_PART1_TOPICS, 2, {
      currentRotation: '2026-Q3',
      seed: 42,
    });
    expect(picked).toHaveLength(2);
    expect(new Set(picked.map((p) => p.id)).size).toBe(2);

    const adapted = adaptSpeakingSampleResponse(SPEAKING_CLAUDE_RESPONSE, 'att-custom-999');
    expect(adapted).toContain('"attemptId": "att-custom-999"');

    expect(formatClockMMSS(125)).toBe('02:05');
    expect(getPartTransitionCopy('2').badge).toContain('PART 2');
  });
});
