import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DAILY_MASTERY_XP_CAP } from '../../core/gamification/xp';
import {
  R3_ERROR_BUDGET_MAX,
  R3_POS_BONUS_POINTS,
  buildR3AttemptPayload,
  buildR3SubskillEloUpdates,
  computeR3MasteryXpAward,
  countLiveWords,
  createR3Session,
  detectWordFormMismatch,
  formatWordLimitBanner,
  getCurrentR3Entry,
  getR3SessionStats,
  mapR3TypeToSubskill,
  nextR3Question,
  scoreR3Question,
  selectPreScanPos,
  setR3DraftAnswer,
  submitR3CurrentQuestion,
  submitR3ExamSession,
} from './engine';
import type { R3GroupV2, R3PassageV2, R3QuestionV2 } from './types';

function makeSamplePassage(): R3PassageV2 {
  const q1: R3QuestionV2 = {
    qid: 'r3_q1',
    number: 1,
    prompt: 'Plants pump excess ______ into surface sacs.',
    r3InputMode: 'free_text',
    preScanPosHint: 'noun',
    answer: { key: 'fertiliser', acceptedAnswers: ['fertiliser', '(the) fertiliser'] },
    evidenceSpan: { paragraphId: 'A', start: 0, end: 40, quote: 'Plants pump excess fertiliser.' },
    explanationV2: {
      preScanHintVi: 'Cần 1 danh từ.',
      evidenceSpan: { paragraphId: 'A', start: 0, end: 40, quote: 'Plants pump excess fertiliser.' },
      distractorNotes: [],
    },
  };
  const q2: R3QuestionV2 = {
    qid: 'r3_q2',
    number: 2,
    prompt: 'Yields rose sharply in [2].',
    r3InputMode: 'free_text',
    preScanPosHint: 'number',
    answer: { key: '1985', acceptedAnswers: ['1985'] },
    evidenceSpan: { paragraphId: 'A', start: 41, end: 70, quote: 'Yields rose sharply in 1985.' },
    explanationV2: {
      preScanHintVi: 'Cần năm/số.',
      evidenceSpan: { paragraphId: 'A', start: 41, end: 70, quote: 'Yields rose sharply in 1985.' },
      distractorNotes: [],
    },
  };
  const q3: R3QuestionV2 = {
    qid: 'r3_q3',
    number: 3,
    prompt: 'Researchers observed a rapid [3] in winter.',
    r3InputMode: 'word_bank_letter',
    preScanPosHint: 'noun',
    answer: { key: 'B', acceptedAnswers: ['B'] },
    evidenceSpan: { paragraphId: 'B', start: 0, end: 45, quote: 'Researchers observed a rapid decline.' },
    explanationV2: {
      preScanHintVi: 'Chọn chữ cái phù hợp.',
      evidenceSpan: { paragraphId: 'B', start: 0, end: 45, quote: 'Researchers observed a rapid decline.' },
      distractorNotes: [{ optionKey: 'A', trapCode: 'opposite', whyWrongVi: 'Ngược nghĩa.' }],
    },
  };
  return {
    id: 'rp:unit_r3',
    level: 'P2',
    title: 'Sample R3 Passage',
    topic: 'science',
    wordCount: 300,
    paragraphs: [
      { label: 'A', text: 'Plants pump excess fertiliser. Yields rose sharply in 1985.' },
      { label: 'B', text: 'Researchers observed a rapid decline in winter.' },
    ],
    questionGroups: [
      {
        groupId: 'g1',
        type: 'summary_completion',
        instructions: 'Write NO MORE THAN TWO WORDS AND/OR A NUMBER.',
        wordLimit: { words: 2, allowNumber: true },
        questions: [q1, q2],
      },
      {
        groupId: 'g2',
        type: 'summary_wordlist',
        instructions: 'Complete using letters A–D.',
        options: [
          { key: 'A', text: 'growth' },
          { key: 'B', text: 'decline' },
          { key: 'C', text: 'delay' },
          { key: 'D', text: 'shift' },
        ],
        questions: [q3],
      },
    ],
    syntacticCards: [],
  };
}

describe('R3 Gap Filler engine', () => {
  it('formats word limit banners cleanly for free_text and word_bank_letter', () => {
    expect(formatWordLimitBanner({ type: 'sentence_completion', wordLimit: { words: 1, allowNumber: false } })).toBe(
      'ONE WORD ONLY',
    );
    expect(formatWordLimitBanner({ type: 'note_completion', wordLimit: { words: 2, allowNumber: true } })).toBe(
      'NO MORE THAN TWO WORDS AND/OR A NUMBER',
    );
    expect(
      formatWordLimitBanner({
        type: 'summary_wordlist',
        options: [
          { key: 'A', text: 'one' },
          { key: 'J', text: 'ten' },
        ],
      }),
    ).toBe('CHOOSE ONE LETTER (A–J)');
  });

  it('counts live words and triggers exceeded warning when over word limit', () => {
    const ok = countLiveWords('coastal marsh', { words: 2, allowNumber: false });
    expect(ok.exceeded).toBe(false);
    expect(ok.wordCount).toBe(2);
    expect(ok.badgeText).toBe('2/2 từ');

    const over = countLiveWords('reclaimed coastal marsh', { words: 2, allowNumber: false });
    expect(over.exceeded).toBe(true);
    expect(over.wordCount).toBe(3);
    expect(over.badgeText).toContain('Lố giới hạn');
  });

  it('accepts UK/US spelling variants and optional parenthetical words per Cambridge rules', () => {
    const p = makeSamplePassage();
    const g = p.questionGroups[0];
    const q = g.questions[0]; // fertiliser / (the) fertiliser

    const usRes = scoreR3Question(q, g, 'fertilizer');
    expect(usRes.correct).toBe(true);
    expect(usRes.diagnostic).toBe('exact');

    const optRes = scoreR3Question(q, g, 'the fertiliser');
    expect(optRes.correct).toBe(true);
  });

  it('distinguishes word_limit_exceeded, word_form, and minor_spelling errors', () => {
    const g: Pick<R3GroupV2, 'type' | 'wordLimit' | 'options'> = {
      type: 'sentence_completion',
      wordLimit: { words: 1, allowNumber: false },
    };
    const q: R3QuestionV2 = {
      qid: 'q_diag',
      number: 1,
      prompt: 'The ______ lasted three weeks.',
      r3InputMode: 'free_text',
      preScanPosHint: 'noun',
      answer: { key: 'migration', acceptedAnswers: ['migration'] },
      evidenceSpan: { paragraphId: 'A', start: 0, end: 20, quote: 'migration' },
      explanationV2: {
        preScanHintVi: 'Danh từ.',
        evidenceSpan: { paragraphId: 'A', start: 0, end: 20, quote: 'migration' },
        distractorNotes: [],
      },
    };

    expect(scoreR3Question(q, g, 'annual bird migration').diagnostic).toBe('word_limit_exceeded');
    expect(scoreR3Question(q, g, 'migrating').diagnostic).toBe('word_form');
    expect(scoreR3Question(q, g, 'migraton').diagnostic).toBe('minor_spelling');
    expect(scoreR3Question(q, g, 'volcano').diagnostic).toBe('wrong_answer');
    expect(detectWordFormMismatch('migrations', ['migration'])).toBe(true);
  });

  it('scores word_bank_letter strictly and rejects full words', () => {
    const p = makeSamplePassage();
    const g = p.questionGroups[1];
    const q = g.questions[0];

    expect(scoreR3Question(q, g, 'B').correct).toBe(true);
    expect(scoreR3Question(q, g, 'b').correct).toBe(true);
    expect(scoreR3Question(q, g, 'A').correct).toBe(false);
    expect(scoreR3Question(q, g, 'decline').correct).toBe(false);
  });

  it('awards Pre-Scan POS bonus points, updates 5-gem error budget, and maps subskills', () => {
    const p = makeSamplePassage();
    let s = createR3Session(p, { mode: 'training', level: 6, nowMs: 1000 });
    expect(s.errorBudgetLeft).toBe(R3_ERROR_BUDGET_MAX);
    expect(getCurrentR3Entry(s)?.question.qid).toBe('r3_q1');

    // Step 1: predict correct POS ('noun') -> +15 sessionScore bonus
    s = selectPreScanPos(s, 'r3_q1', 'noun');
    s = setR3DraftAnswer(s, 'r3_q1', 'fertilizer');
    s = submitR3CurrentQuestion(s, 2000);
    expect(s.results.r3_q1.correct).toBe(true);
    expect(s.results.r3_q1.posMatched).toBe(true);
    expect(s.sessionScore).toBe(100 + R3_POS_BONUS_POINTS);
    expect(s.errorBudgetLeft).toBe(5);

    // Move to Q2 and answer wrong -> drops 1 gem
    s = nextR3Question(s, 2500);
    s = setR3DraftAnswer(s, 'r3_q2', '1999');
    s = submitR3CurrentQuestion(s, 3000);
    expect(s.results.r3_q2.correct).toBe(false);
    expect(s.errorBudgetLeft).toBe(4);

    // Move to Q3 (word bank) and answer correctly
    s = nextR3Question(s, 3500);
    s = setR3DraftAnswer(s, 'r3_q3', 'B');
    s = submitR3CurrentQuestion(s, 4000);
    s = nextR3Question(s, 4500);
    expect(s.completed).toBe(true);

    const eloUpdates = buildR3SubskillEloUpdates(s, 4500);
    expect(eloUpdates).toHaveLength(3);
    expect(eloUpdates.every((u) => u.subskill === 'R_COMPLETION' && u.isRetry === false)).toBe(true);
    expect(mapR3TypeToSubskill('diagram_labelling')).toBe('R_DIAGRAM');
    expect(mapR3TypeToSubskill('short_answer')).toBe('R_SHORT_ANSWER');

    const payload = buildR3AttemptPayload(s, 4500);
    expect(payload.attempt.gameId).toBe('r3');
    expect(payload.attempt.score).toBe(2);
    expect(payload.attempt.total).toBe(3);
  });

  it('grades all questions at once in exam mode with 0 XP', () => {
    const p = makeSamplePassage();
    let s = createR3Session(p, { mode: 'exam', level: 7, nowMs: 1000 });
    s = setR3DraftAnswer(s, 'r3_q1', 'fertiliser');
    s = setR3DraftAnswer(s, 'r3_q2', '1985');
    s = setR3DraftAnswer(s, 'r3_q3', 'B');
    s = submitR3ExamSession(s, 'manual', 5000);

    expect(s.completed).toBe(true);
    const stats = getR3SessionStats(s);
    expect(stats.correctCount).toBe(3);
    expect(stats.masteryXp).toBe(0);
  });

  it('curated public/data/reading/r3_passages_v2.json covers all 7 R3 types + explanationV2 + syntacticCards', () => {
    const jsonPath = path.resolve(process.cwd(), 'public/data/reading/r3_passages_v2.json');
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as R3PassageV2[];
    expect(data.length).toBeGreaterThanOrEqual(25);
    expect(data.length).toBeLessThanOrEqual(32);

    const types = new Set<string>();
    const modes = new Set<string>();
    for (const p of data) {
      expect(p.syntacticCards.length).toBeGreaterThan(0);
      for (const g of p.questionGroups) {
        types.add(g.type);
        for (const q of g.questions) {
          modes.add(q.r3InputMode);
          expect(q.explanationV2.preScanHintVi.length).toBeGreaterThan(0);
          expect(q.explanationV2.evidenceSpan.paragraphId.length).toBeGreaterThan(0);
        }
      }
    }

    for (const reqType of [
      'summary_completion',
      'summary_wordlist',
      'note_completion',
      'table_completion',
      'sentence_completion',
      'flowchart_completion',
      'diagram_labelling',
      'short_answer',
    ]) {
      expect(types.has(reqType)).toBe(true);
    }
    expect(modes.has('free_text')).toBe(true);
    expect(modes.has('word_bank_letter')).toBe(true);
  });

  it('handles empty answers with diagnostic="empty" without crashing', () => {
    const p = makeSamplePassage();
    const res = scoreR3Question(p.questionGroups[0].questions[0], p.questionGroups[0], '   ');
    expect(res.correct).toBe(false);
    expect(res.diagnostic).toBe('empty');
  });

  it('awards 0 XP in training when error budget or 80% mastery threshold is not met (D-MAX-06)', () => {
    const p = makeSamplePassage();
    let s = createR3Session(p, { mode: 'training', level: 5 });
    s = setR3DraftAnswer(s, 'r3_q1', 'wrong');
    s = submitR3CurrentQuestion(s);
    s = nextR3Question(s);
    s = setR3DraftAnswer(s, 'r3_q2', 'wrong');
    s = submitR3CurrentQuestion(s);
    s = nextR3Question(s);
    s = setR3DraftAnswer(s, 'r3_q3', 'B');
    s = submitR3CurrentQuestion(s);
    s = nextR3Question(s);
    const stats = getR3SessionStats(s);
    expect(stats.accuracyPercent).toBe(33);
    expect(stats.masteryXp).toBe(0);
  });

  it('awards 0 Mastery XP for regular training session completion and gates milestones by daily 400 XP cap (INV-PED-04)', () => {
    const p = makeSamplePassage();
    let s = createR3Session(p, { mode: 'training', level: 7 });
    s = setR3DraftAnswer(s, 'r3_q1', 'fertiliser');
    s = submitR3CurrentQuestion(s);
    s = nextR3Question(s);
    s = setR3DraftAnswer(s, 'r3_q2', '1985');
    s = submitR3CurrentQuestion(s);
    s = nextR3Question(s);
    s = setR3DraftAnswer(s, 'r3_q3', 'B');
    s = submitR3CurrentQuestion(s);
    s = nextR3Question(s);

    // Regular session completion = 0 Mastery XP
    const stats = getR3SessionStats(s);
    expect(stats.accuracyPercent).toBe(100);
    expect(stats.masteryXp).toBe(0);

    // First-time Tier-3 clean awards lr_section_tier3_budget (+50 XP)
    const tier3Award = computeR3MasteryXpAward(s, {
      dailyXpEarnedSoFar: 0,
      isFirstTier3Clean: true,
    });
    expect(tier3Award.awardedXp).toBe(50);

    // Unlocking a new time tier awards lr_time_tier_unlock (+40 XP)
    const unlockAward = computeR3MasteryXpAward(s, {
      dailyXpEarnedSoFar: 100,
      unlockedNewTimeTier: true,
    });
    expect(unlockAward.awardedXp).toBe(40);

    // Daily cap 400 XP strictly enforced
    const cappedAward = computeR3MasteryXpAward(s, {
      dailyXpEarnedSoFar: DAILY_MASTERY_XP_CAP,
      isFirstTier3Clean: true,
    });
    expect(cappedAward.awardedXp).toBe(0);
    expect(cappedAward.cappedByDailyLimit).toBe(true);
  });

  it('counts numbers separately under AND/OR A NUMBER limit', () => {
    const c = countLiveWords('2024 harvest', { words: 1, allowNumber: true });
    expect(c.exceeded).toBe(false);
    expect(c.wordCount).toBe(1);
    expect(c.numberCount).toBe(1);
    expect(c.badgeText).toContain('1/1 số');
  });

  it('does not allow changing draft answer after a training question is graded', () => {
    const p = makeSamplePassage();
    let s = createR3Session(p, { mode: 'training' });
    s = setR3DraftAnswer(s, 'r3_q1', 'fertiliser');
    s = submitR3CurrentQuestion(s);
    const afterLock = setR3DraftAnswer(s, 'r3_q1', 'tampered');
    expect(afterLock.draftAnswers.r3_q1).toBe('fertiliser');
  });
});
