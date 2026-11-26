import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { L1_FIXTURE_P1 } from '../../test/fixtures/l1_fixtures';
import { DAILY_MASTERY_XP_CAP } from '../../core/gamification/xp';
import {
  ALL_LISTENING_TRAPS,
  LISTENING_TRAP_LABELS_VI,
  buildL1HarvestCandidates,
  buildL1PostMortemItems,
  buildL1SafeRedoItems,
  computeL1MasteryXpAward,
  createL1Session,
  getL1DifficultyConfig,
  getQuestionParaphraseChoices,
  setAnswer,
  setParaphrasePrediction,
  startListeningPhase,
  submitAndGrade,
  submitTrapLabel,
} from './engine';
import type { L1EpisodeV2Ext } from './listeningLoader';
import {
  REVERSE_LISTENING_MAX_VOCAB,
  REVERSE_LISTENING_MIN_SPOTS,
  buildReverseListeningExports,
  confirmReverseBlindChunks,
  createReverseListeningState,
  recordReverseBlindListen,
  recordReverseTranscriptListen,
  setReverseAnswer,
  setReverseListeningStep,
  submitReverseListeningQuestions,
  toggleReverseConnectedSpot,
  toggleReverseUnknownWord,
} from './reverseListeningEngine';

const SAMPLE_V2_EXT: L1EpisodeV2Ext = {
  id: L1_FIXTURE_P1.id,
  part: 1,
  connectedSpeechSpots: [
    {
      id: 'l1_0',
      lineId: L1_FIXTURE_P1.script[0].lineId,
      phrase: 'sign up',
      phenomenon: 'linking',
      hintVi: 'Nối phụ âm cuối sang nguyên âm đầu.',
    },
    {
      id: 'l2_1',
      lineId: L1_FIXTURE_P1.script[1].lineId,
      phrase: 'next week',
      phenomenon: 'elision',
      hintVi: 'Nuốt nhẹ âm /t/.',
    },
    {
      id: 'l3_2',
      lineId: L1_FIXTURE_P1.script[2].lineId,
      phrase: 'a lot of',
      phenomenon: 'weak_form',
      hintVi: 'Lướt âm yếu /ə/.',
    },
  ],
  questions: {
    fp1_q04: {
      trapType: 'time_marker',
      clip: { t0: 50, t1: 60 },
      optionParaphrases: [
        {
          optionKey: 'KEY',
          optionPhrase: '30 March',
          scriptPhrase: 'We moved it to the end of March.',
          noteVi: 'Mốc thời gian chốt sau khi dời lịch.',
        },
        {
          optionKey: 'TRAP_A',
          optionPhrase: '13 March',
          scriptPhrase: 'Originally scheduled for 13 March.',
          noteVi: 'Mốc thời gian cũ (originally).',
        },
        {
          optionKey: 'TRAP_B',
          optionPhrase: 'next month',
          scriptPhrase: 'Some members asked for April.',
          noteVi: 'Đề xuất chưa được duyệt.',
        },
      ],
      explanationV2: {
        preScanHintVi: 'Để ý mốc thời gian cũ vs mốc chốt.',
        evidenceSpan: {
          paragraphId: 'l4',
          start: 0,
          end: 25,
          quote: 'Let us confirm 30 March.',
        },
        paraphrasePair: {
          questionPhrase: 'Agreed start date',
          passagePhrase: 'confirm 30 March',
          noteVi: 'Cụm xác nhận ngày bắt đầu.',
        },
        distractorNotes: [
          {
            optionKey: '13 March',
            trapCode: 'time_marker',
            whyWrongVi: 'Ngày cũ bị thay đổi.',
          },
        ],
      },
    },
    fp1_q08: {
      trapType: 'agreement_two_speakers',
      clip: { t0: 90, t1: 110 },
      optionParaphrases: [
        {
          optionKey: 'KEY',
          optionPhrase: 'B',
          scriptPhrase: 'Both speakers agree the evening timetable works best.',
          noteVi: 'Cả hai người cùng chốt đồng thuận.',
        },
        {
          optionKey: 'TRAP_A',
          optionPhrase: 'A',
          scriptPhrase: 'Only the first speaker suggests the morning slot.',
          noteVi: 'Ý kiến đơn phương chưa đồng thuận.',
        },
        {
          optionKey: 'TRAP_B',
          optionPhrase: 'C',
          scriptPhrase: 'Used to run on weekends last year.',
          noteVi: 'Mốc quá khứ không còn áp dụng.',
        },
      ],
      explanationV2: {
        preScanHintVi: 'Nghe phần đồng thuận cuối cùng của cả 2 người nói.',
        evidenceSpan: {
          paragraphId: 'l8',
          start: 0,
          end: 30,
          quote: 'Yes, let us go with option B.',
        },
        paraphrasePair: {
          questionPhrase: 'both speakers agree',
          passagePhrase: 'go with option B',
          noteVi: 'Cụm đồng thuận 2 người nói.',
        },
        distractorNotes: [],
      },
    },
  },
};

describe('Phase 4C · L1 Trap Detector Level-Max', () => {
  it('supports new traps agreement_two_speakers & time_marker in labels, v2Ext merge, and debrief self-labeling', () => {
    expect(ALL_LISTENING_TRAPS).toContain('agreement_two_speakers');
    expect(ALL_LISTENING_TRAPS).toContain('time_marker');
    expect(LISTENING_TRAP_LABELS_VI.agreement_two_speakers).toContain('Đồng thuận');
    expect(LISTENING_TRAP_LABELS_VI.time_marker).toContain('Mốc thời gian');

    let s = startListeningPhase(
      createL1Session(L1_FIXTURE_P1, { mode: 'training', level: 4, v2Ext: SAMPLE_V2_EXT }),
    ).state;
    s = setAnswer(s, 'fp1_q04', '13 March'); // wrong
    s = setAnswer(s, 'fp1_q08', 'A'); // wrong
    s = submitAndGrade(s).state;

    const q4 = s.results.find((r) => r.qid === 'fp1_q04')!;
    const q8 = s.results.find((r) => r.qid === 'fp1_q08')!;
    expect(q4.trapTypes).toContain('time_marker');
    expect(q8.trapTypes).toContain('agreement_two_speakers');
    expect(q4.explanationV2?.paraphrasePair?.questionPhrase).toBe('Agreed start date');

    const labeledTime = submitTrapLabel(s, 'fp1_q04', 'time_marker');
    expect(labeledTime.events[0]?.matched).toBe(true);
    expect(labeledTime.events[0]?.xpDelta).toBe(5);

    const labeledAgree = submitTrapLabel(labeledTime.state, 'fp1_q08', 'agreement_two_speakers');
    expect(labeledAgree.events[0]?.matched).toBe(true);
    expect(labeledAgree.events[0]?.xpDelta).toBe(5);
  });

  it('supports MCQ paraphrase prediction (optionParaphrases[3]) with +2 XP in Training and 0 XP in Exam', () => {
    const mcqGroup = L1_FIXTURE_P1.questionGroups[1];
    const q8 = mcqGroup.questions[0];
    const choices = getQuestionParaphraseChoices(q8, mcqGroup, SAMPLE_V2_EXT);
    expect(choices).toHaveLength(3);
    expect(choices.filter((c) => c.isCorrect)).toHaveLength(1);

    let s = createL1Session(L1_FIXTURE_P1, { mode: 'training', level: 3, v2Ext: SAMPLE_V2_EXT });
    s = setParaphrasePrediction(s, 'fp1_q08', 'KEY');
    s = startListeningPhase(s).state;
    const graded = submitAndGrade(s).state;

    expect(graded.paraphrasePredictionResults['fp1_q08']?.matched).toBe(true);
    expect(graded.paraphrasePredictionResults['fp1_q08']?.xpAwarded).toBe(2);
    expect(graded.predictionMatchedCount).toBe(1);
    expect(graded.predictionXp).toBe(2);

    // Exam mode blocks paraphrase predictions
    let exam = createL1Session(L1_FIXTURE_P1, { mode: 'exam', level: 5, v2Ext: SAMPLE_V2_EXT });
    exam = setParaphrasePrediction(exam, 'fp1_q08', 'KEY');
    expect(exam.paraphrasePredictions).toEqual({});
  });

  it('builds PostMortem, SafeRedo (0 XP + scoreListeningAnswer), HarvestSheet candidates, and accent/speed ladder metadata', () => {
    const lv2 = getL1DifficultyConfig('training', 2);
    const lv8 = getL1DifficultyConfig('training', 8);
    expect(lv2.accentTierVi).toContain('RP');
    expect(lv8.accentTierVi).toContain('Scotland');

    let s = startListeningPhase(
      createL1Session(L1_FIXTURE_P1, { mode: 'training', level: 7, v2Ext: SAMPLE_V2_EXT }),
    ).state;
    s = setAnswer(s, 'fp1_q01', 'Bramwell');
    s = setAnswer(s, 'fp1_q04', '13 March'); // wrong
    s = setAnswer(s, 'fp1_q08', 'A'); // wrong
    const graded = submitAndGrade(s).state;

    const pmItems = buildL1PostMortemItems(graded);
    expect(pmItems.some((it) => it.id === 'fp1_q04')).toBe(true);

    const safeRedoItems = buildL1SafeRedoItems(graded);
    const redoQ4 = safeRedoItems.find((it) => it.id === 'fp1_q04');
    expect(redoQ4).toBeDefined();
    expect(redoQ4!.checkAnswer('March 30th').correct).toBe(true);
    expect(redoQ4!.checkAnswer('13 March').correct).toBe(false);

    const harvest = buildL1HarvestCandidates(graded);
    expect(harvest.length).toBeGreaterThanOrEqual(2);
    expect(harvest[0].kind).toBe('paraphrase');

    // Mastery XP obeys daily cap 400 & Safe Redo = 0 XP
    const capRes = computeL1MasteryXpAward(graded, DAILY_MASTERY_XP_CAP);
    expect(capRes.awardedXp).toBe(0);
    const retryRes = computeL1MasteryXpAward({ ...graded, isRetry: true }, 0);
    expect(retryRes.awardedXp).toBe(0);
  });

  it('runs the full 5-step Reverse Listening flow with 0 XP, 0 Band/Elo mutation, and exports ltrap/V3/L2 shadow', () => {
    let rev = createReverseListeningState(L1_FIXTURE_P1, SAMPLE_V2_EXT);
    expect(rev.step).toBe(1);
    expect(rev.xpAwarded).toBe(0);
    expect(rev.mutatesBandOrElo).toBe(false);

    // Step 1: cap at 8 unknown words
    const words = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india'];
    for (const w of words) {
      rev = toggleReverseUnknownWord(rev, w, 'l1', `Sample sentence with ${w}`);
    }
    expect(rev.unknownWords).toHaveLength(REVERSE_LISTENING_MAX_VOCAB);

    // Step 2: mark >= 3 connected speech spots
    rev = setReverseListeningStep(rev, 2);
    expect(rev.suggestedSpots.length).toBeGreaterThanOrEqual(REVERSE_LISTENING_MIN_SPOTS);
    for (const sp of rev.suggestedSpots.slice(0, 3)) {
      rev = toggleReverseConnectedSpot(rev, sp.id);
    }
    expect(rev.markedSpotIds).toHaveLength(3);

    // Step 3 & 4: listen with transcript & blind listen count
    rev = setReverseListeningStep(rev, 3);
    rev = recordReverseTranscriptListen(rev);
    expect(rev.listenedWithTranscriptCount).toBe(1);

    rev = setReverseListeningStep(rev, 4);
    rev = recordReverseBlindListen(rev);
    rev = recordReverseBlindListen(rev);
    rev = confirmReverseBlindChunks(rev);
    expect(rev.blindListenCount).toBe(2);
    expect(rev.blindChunksConfirmed).toBe(true);

    // Step 5: answer & export
    rev = setReverseListeningStep(rev, 5);
    rev = setReverseAnswer(rev, 'fp1_q01', 'Bramwell');
    rev = setReverseAnswer(rev, 'fp1_q02', '84'); // wrong -> ltrap_replay export
    rev = submitReverseListeningQuestions(rev, 123_456);

    expect(rev.completed).toBe(true);
    expect(rev.xpAwarded).toBe(0);
    expect(rev.mutatesBandOrElo).toBe(false);
    expect(rev.correctCount).toBe(1);

    const exports = buildReverseListeningExports(rev, 123_456);
    expect(exports.ltrapItems.some((d) => d.cardFace === 'ltrap_replay')).toBe(true);
    expect(exports.paraphraseItems.length).toBeGreaterThanOrEqual(2);
    expect(exports.paraphraseItems[0].kind).toBe('paraphrase');
    expect(exports.shadowItem).not.toBeNull();
    expect(exports.shadowItem!.audioPath).toBe(L1_FIXTURE_P1.audio.path);
  });

  it('verifies generated public/data/listening/l1_v2_ext.json covers all 32 audio episodes with v2 fields', () => {
    const extPath = path.resolve(process.cwd(), 'public/data/listening/l1_v2_ext.json');
    const data = JSON.parse(fs.readFileSync(extPath, 'utf8')) as {
      episodeCount: number;
      questionCount: number;
      episodes: Record<string, L1EpisodeV2Ext>;
    };
    expect(data.episodeCount).toBe(32);
    expect(data.questionCount).toBe(320);

    const traps = new Set<string>();
    for (const ep of Object.values(data.episodes)) {
      expect(ep.connectedSpeechSpots.length).toBeGreaterThanOrEqual(3);
      for (const q of Object.values(ep.questions)) {
        if (q.trapType) traps.add(q.trapType);
        expect(q.explanationV2).toBeTruthy();
        expect(q.optionParaphrases?.length).toBe(3);
      }
    }
    expect(traps.has('agreement_two_speakers')).toBe(true);
    expect(traps.has('time_marker')).toBe(true);
  });
});
