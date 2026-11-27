import {
  checkWordLimit,
  countIeltsTokens,
  normalizeWordLimit,
  type WordLimitSpec,
} from '../../core/scoring/listeningAnswer';
import { scoreReadingAnswer } from '../../core/scoring/readingAnswer';
import { levenshteinDistance } from '../../core/text/answerMatch';
import type { LrSubskill, SubskillEloUpdateInput } from '../../core/adaptive/subskillElo';
import { levelToItemElo } from '../../core/adaptive/subskillElo';
import { awardMasteryXp, type MasteryXpAwardResult } from '../../core/gamification/xp';
import type { SessionSavePayload } from '../../core/storage/repos/attemptRepo';
import type {
  R3GroupV2,
  R3PassageV2,
  R3PosHint,
  R3QuestionType,
  R3QuestionV2,
  R3WordLimit,
} from './types';

export const R3_ERROR_BUDGET_MAX = 5;
export const R3_POS_BONUS_POINTS = 15;
export const R3_CORRECT_BASE_POINTS = 100;
export const R3_EXAM_DURATION_SEC = 15 * 60;
export const R3_TIER3_CLEAN_KV_KEY = 'r3_tier3_clean_passages_v1';

export function getR3DailyMasteryXpKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `mastery_xp_daily_${y}-${m}-${day}`;
}

export const R3_QTYPE_LABELS_VI: Record<R3QuestionType, string> = {
  summary_completion: 'Điền tóm tắt',
  summary_wordlist: 'Tóm tắt (Kho từ A–J)',
  note_completion: 'Điền ghi chú',
  table_completion: 'Điền bảng biểu',
  sentence_completion: 'Hoàn thành câu',
  flowchart_completion: 'Điền lưu đồ',
  diagram_labelling: 'Ghi nhãn sơ đồ',
  short_answer: 'Trả lời ngắn',
};

export const R3_POS_CHIPS: ReadonlyArray<{ id: R3PosHint; labelVi: string; shortVi: string }> = [
  { id: 'noun', labelVi: 'Danh từ', shortVi: 'N' },
  { id: 'verb', labelVi: 'Động từ', shortVi: 'V' },
  { id: 'adj', labelVi: 'Tính từ', shortVi: 'Adj' },
  { id: 'number', labelVi: 'Số liệu / Tên riêng', shortVi: '#' },
];

export type R3DiagnosticKind =
  | 'exact'
  | 'word_limit_exceeded'
  | 'word_form'
  | 'minor_spelling'
  | 'wrong_answer'
  | 'empty';

export interface R3LiveWordCount {
  wordCount: number;
  numberCount: number;
  maxWords: number;
  maxNumbers: number;
  exceeded: boolean;
  badgeText: string;
}

export interface R3QuestionEntry {
  group: R3GroupV2;
  question: R3QuestionV2;
}

export interface R3GradeResult {
  qid: string;
  number: number;
  groupType: R3QuestionType;
  inputMode: R3QuestionV2['r3InputMode'];
  userAnswer: string;
  expectedAnswer: string;
  correct: boolean;
  diagnostic: R3DiagnosticKind;
  feedbackVi: string;
  posPredicted?: R3PosHint;
  posMatched: boolean;
  pointsEarned: number;
}

export interface R3SessionState {
  passage: R3PassageV2;
  mode: 'training' | 'exam';
  level: number;
  entries: readonly R3QuestionEntry[];
  currentIndex: number;
  /** Pre-scan POS prediction per qid */
  posPredictions: Readonly<Record<string, R3PosHint>>;
  /** Live draft answer per qid */
  draftAnswers: Readonly<Record<string, string>>;
  /** Graded results per qid */
  results: Readonly<Record<string, R3GradeResult>>;
  /** 5-gem error budget (Band 8 threshold <= 5 mistakes) */
  errorBudgetMax: number;
  errorBudgetLeft: number;
  /** Session points (NOT XP — D-MAX-06!) */
  sessionScore: number;
  streak: number;
  posCorrectCount: number;
  startedAt: number;
  endedAt: number | null;
  completed: boolean;
  submitReason?: 'manual' | 'timeout';
}

export function formatWordLimitBanner(group: Pick<R3GroupV2, 'type' | 'wordLimit' | 'options'>): string {
  if (group.type === 'summary_wordlist' || (group.options && group.options.length > 0)) {
    const first = group.options?.[0]?.key ?? 'A';
    const last = group.options?.[group.options.length - 1]?.key ?? 'J';
    return `CHOOSE ONE LETTER (${first}–${last})`;
  }
  const wl = group.wordLimit;
  if (!wl) return 'NO MORE THAN TWO WORDS AND/OR A NUMBER';
  const wordNum = wl.words === 1 ? 'ONE WORD' : wl.words === 2 ? 'TWO WORDS' : 'THREE WORDS';
  if (wl.words === 1) {
    return wl.allowNumber ? 'ONE WORD AND/OR A NUMBER' : 'ONE WORD ONLY';
  }
  return wl.allowNumber
    ? `NO MORE THAN ${wordNum} AND/OR A NUMBER`
    : `NO MORE THAN ${wordNum}`;
}

export function countLiveWords(rawInput: string, wordLimit?: R3WordLimit): R3LiveWordCount {
  const spec: WordLimitSpec | null = wordLimit ? normalizeWordLimit(wordLimit) : null;
  const trimmed = rawInput.trim();
  const maxWords = spec?.maxWords ?? 3;
  const maxNumbers = spec?.maxNumbers ?? 1;

  if (!trimmed) {
    return {
      wordCount: 0,
      numberCount: 0,
      maxWords,
      maxNumbers,
      exceeded: false,
      badgeText: `0/${maxWords} từ`,
    };
  }

  const counts = countIeltsTokens(trimmed, {
    numberWordsAsWords: spec?.mode === 'words_only',
  });
  const within = checkWordLimit(counts.wordCount, counts.numberCount, spec);
  const totalTokens = counts.wordCount + (spec?.mode === 'words_only' ? counts.numberCount : 0);

  let badgeText = `${totalTokens}/${maxWords} từ`;
  if (spec?.mode === 'and_or' && counts.numberCount > 0) {
    badgeText = `${counts.wordCount}/${maxWords} từ · ${counts.numberCount}/${maxNumbers} số`;
  }
  if (!within) {
    badgeText = `Lố giới hạn (${badgeText})`;
  }

  return {
    wordCount: counts.wordCount,
    numberCount: counts.numberCount,
    maxWords,
    maxNumbers,
    exceeded: !within,
    badgeText,
  };
}

function stripCommonSuffix(word: string): string {
  const w = word.toLowerCase().trim();
  const suffixes = [
    'ations', 'ation', 'ating', 'ated', 'ates', 'ate',
    'tions', 'tion', 'ments', 'ment', 'ities', 'ity', 'ness',
    'ings', 'ing', 'ives', 'ive', 'able', 'ible', 'ical', 'ally',
    'ous', 'ful', 'less', 'ers', 'er', 'ies', 'ied', 'es', 'ed', 'ly', 'al', 's',
  ];
  for (const suf of suffixes) {
    if (w.length > suf.length + 3 && w.endsWith(suf)) {
      return w.slice(0, -suf.length);
    }
  }
  return w;
}

/**
 * Distinguish word_form error (e.g. "migration" vs "migrate"/"migrating", "plural/singular")
 * from minor spelling typos (e.g. "migraton") and unrelated wrong answers.
 */
export function detectWordFormMismatch(
  userAnswer: string,
  acceptedAnswers: readonly string[],
): boolean {
  const u = userAnswer.trim().toLowerCase().replace(/[^a-z\s-]/g, '');
  if (!u || u.includes(' ')) return false;
  const uStem = stripCommonSuffix(u).replace(/e$/, '');
  if (uStem.length < 3) return false;

  for (const acc of acceptedAnswers) {
    const a = acc.trim().toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z\s-]/g, '').trim();
    if (!a || a.includes(' ')) continue;
    if (a === u) continue;
    const aStem = stripCommonSuffix(a).replace(/e$/, '');
    if (aStem.length >= 3 && uStem === aStem) {
      return true;
    }
  }
  return false;
}

export function scoreR3Question(
  question: R3QuestionV2,
  group: Pick<R3GroupV2, 'type' | 'wordLimit' | 'options'>,
  rawUserAnswer: string,
): {
  correct: boolean;
  diagnostic: R3DiagnosticKind;
  feedbackVi: string;
  expectedAnswer: string;
} {
  const trimmed = rawUserAnswer.trim();
  const expected = question.answer.key || question.answer.acceptedAnswers[0] || '';

  if (!trimmed) {
    return {
      correct: false,
      diagnostic: 'empty',
      feedbackVi: 'Bạn chưa điền đáp án cho ô trống này.',
      expectedAnswer: expected,
    };
  }

  if (question.r3InputMode === 'word_bank_letter') {
    const validLetters = group.options?.map((o) => o.key);
    const res = scoreReadingAnswer(
      {
        type: 'word_bank_letter',
        expectedKey: expected,
        validLetters,
      },
      trimmed,
    );
    const chosenOpt = group.options?.find((o) => o.key.toUpperCase() === trimmed.toUpperCase());
    const expectedOpt = group.options?.find((o) => o.key.toUpperCase() === expected.toUpperCase());
    return {
      correct: res.correct,
      diagnostic: res.correct ? 'exact' : 'wrong_answer',
      feedbackVi: res.correct
        ? `Chính xác! ${expected}${expectedOpt ? ` (${expectedOpt.text})` : ''}.`
        : res.feedbackVi ??
          `Chưa khớp — bạn chọn ${trimmed.toUpperCase()}${chosenOpt ? ` (${chosenOpt.text})` : ''}, đáp án chuẩn là ${expected}${expectedOpt ? ` (${expectedOpt.text})` : ''}.`,
      expectedAnswer: expectedOpt ? `${expected} · ${expectedOpt.text}` : expected,
    };
  }

  // Free text: score with official Cambridge rules (UK/US, optional parentheses, word limit)
  const accepted =
    question.answer.acceptedAnswers.length > 0 ? question.answer.acceptedAnswers : [expected];
  const res = scoreReadingAnswer(
    {
      type: 'gap_fill',
      accepted,
      wordLimit: group.wordLimit,
    },
    trimmed,
  );

  if (res.correct) {
    return {
      correct: true,
      diagnostic: 'exact',
      feedbackVi:
        res.reason === 'spelling_variant'
          ? `Chính xác (chấp nhận biến thể chính tả Anh–Mỹ): ${expected}.`
          : res.reason === 'optional_word'
            ? `Chính xác (khớp phần tùy chọn trong ngoặc): ${expected}.`
            : `Chính xác tuyệt đối: ${expected}.`,
      expectedAnswer: expected,
    };
  }

  if (res.reason === 'word_limit_exceeded') {
    return {
      correct: false,
      diagnostic: 'word_limit_exceeded',
      feedbackVi:
        res.feedbackVi ??
        `Vượt giới hạn số từ của đề (${formatWordLimitBanner(group)}). Đáp án chuẩn: ${expected}.`,
      expectedAnswer: expected,
    };
  }

  if (
    res.reason === 'missing_plural_s' ||
    res.reason === 'extra_plural_s' ||
    detectWordFormMismatch(trimmed, accepted)
  ) {
    return {
      correct: false,
      diagnostic: 'word_form',
      feedbackVi: `Lỗi dạng từ (word_form): bạn gõ "${trimmed}", cần đúng dạng ngữ pháp "${expected}" trong bài.`,
      expectedAnswer: expected,
    };
  }

  const minDist = Math.min(
    ...accepted.map((a) =>
      levenshteinDistance(trimmed.toLowerCase(), a.replace(/\([^)]*\)/g, '').trim().toLowerCase()),
    ),
  );
  if (res.reason === 'minor_spelling_error' || (minDist > 0 && minDist <= 2 && trimmed.length >= 4)) {
    return {
      correct: false,
      diagnostic: 'minor_spelling',
      feedbackVi: `Sai chính tả nhẹ: bạn gõ "${trimmed}", chữ chuẩn trong bài là "${expected}".`,
      expectedAnswer: expected,
    };
  }

  return {
    correct: false,
    diagnostic: 'wrong_answer',
    feedbackVi: `Chưa đúng — đáp án chuẩn trong bài là "${expected}".`,
    expectedAnswer: expected,
  };
}

export function mapR3TypeToSubskill(type: R3QuestionType): LrSubskill {
  if (type === 'diagram_labelling') return 'R_DIAGRAM';
  if (type === 'short_answer') return 'R_SHORT_ANSWER';
  return 'R_COMPLETION';
}

export function extractR3Entries(passage: R3PassageV2): R3QuestionEntry[] {
  const out: R3QuestionEntry[] = [];
  for (const group of passage.questionGroups) {
    for (const question of group.questions) {
      out.push({ group, question });
    }
  }
  return out;
}

export function createR3Session(
  passage: R3PassageV2,
  options: { mode?: 'training' | 'exam'; level?: number; nowMs?: number } = {},
): R3SessionState {
  const entries = extractR3Entries(passage);
  const now = options.nowMs ?? Date.now();
  return {
    passage,
    mode: options.mode ?? 'training',
    level: Math.max(1, Math.min(10, Math.round(options.level ?? 5))),
    entries,
    currentIndex: 0,
    posPredictions: {},
    draftAnswers: {},
    results: {},
    errorBudgetMax: R3_ERROR_BUDGET_MAX,
    errorBudgetLeft: R3_ERROR_BUDGET_MAX,
    sessionScore: 0,
    streak: 0,
    posCorrectCount: 0,
    startedAt: now,
    endedAt: entries.length === 0 ? now : null,
    completed: entries.length === 0,
  };
}

export function getCurrentR3Entry(state: R3SessionState): R3QuestionEntry | null {
  if (state.completed) return null;
  return state.entries[state.currentIndex] ?? null;
}

export function selectPreScanPos(
  state: R3SessionState,
  qid: string,
  pos: R3PosHint,
): R3SessionState {
  if (state.completed || state.results[qid]) return state;
  return {
    ...state,
    posPredictions: {
      ...state.posPredictions,
      [qid]: pos,
    },
  };
}

export function setR3DraftAnswer(
  state: R3SessionState,
  qid: string,
  value: string,
): R3SessionState {
  if (state.completed) return state;
  if (state.mode === 'training' && state.results[qid]) return state;
  return {
    ...state,
    draftAnswers: {
      ...state.draftAnswers,
      [qid]: value,
    },
  };
}

export function submitR3CurrentQuestion(
  state: R3SessionState,
  nowMs: number = Date.now(),
): R3SessionState {
  if (state.completed || state.mode !== 'training') return state;
  const entry = getCurrentR3Entry(state);
  if (!entry) return state;
  const { question, group } = entry;
  if (state.results[question.qid]) return state;

  const rawAnswer = state.draftAnswers[question.qid] ?? '';
  const scored = scoreR3Question(question, group, rawAnswer);
  const posPredicted = state.posPredictions[question.qid];
  const posMatched = Boolean(posPredicted && posPredicted === question.preScanPosHint);

  const nextStreak = scored.correct ? state.streak + 1 : 0;
  const comboMult = nextStreak >= 10 ? 2 : nextStreak >= 5 ? 1.5 : 1;
  const answerPts = scored.correct ? Math.round(R3_CORRECT_BASE_POINTS * comboMult) : 0;
  const posPts = posMatched ? R3_POS_BONUS_POINTS : 0;
  const pointsEarned = answerPts + posPts;

  const grade: R3GradeResult = {
    qid: question.qid,
    number: question.number,
    groupType: group.type,
    inputMode: question.r3InputMode,
    userAnswer: rawAnswer.trim(),
    expectedAnswer: scored.expectedAnswer,
    correct: scored.correct,
    diagnostic: scored.diagnostic,
    feedbackVi: scored.feedbackVi,
    posPredicted,
    posMatched,
    pointsEarned,
  };

  return {
    ...state,
    results: {
      ...state.results,
      [question.qid]: grade,
    },
    errorBudgetLeft: scored.correct
      ? state.errorBudgetLeft
      : Math.max(0, state.errorBudgetLeft - 1),
    sessionScore: state.sessionScore + pointsEarned,
    streak: nextStreak,
    posCorrectCount: state.posCorrectCount + (posMatched ? 1 : 0),
    endedAt: state.currentIndex + 1 >= state.entries.length ? nowMs : state.endedAt,
  };
}

export function nextR3Question(
  state: R3SessionState,
  nowMs: number = Date.now(),
): R3SessionState {
  if (state.completed) return state;
  if (state.currentIndex + 1 >= state.entries.length) {
    return {
      ...state,
      completed: true,
      endedAt: state.endedAt ?? nowMs,
    };
  }
  return {
    ...state,
    currentIndex: state.currentIndex + 1,
  };
}

export function selectR3QuestionIndex(state: R3SessionState, index: number): R3SessionState {
  if (index < 0 || index >= state.entries.length) return state;
  return {
    ...state,
    currentIndex: index,
  };
}

export function submitR3ExamSession(
  state: R3SessionState,
  reason: 'manual' | 'timeout' = 'manual',
  nowMs: number = Date.now(),
): R3SessionState {
  if (state.completed) return state;
  const nextResults: Record<string, R3GradeResult> = {};
  let wrongCount = 0;

  for (const { group, question } of state.entries) {
    const raw = state.draftAnswers[question.qid] ?? '';
    const scored = scoreR3Question(question, group, raw);
    if (!scored.correct) wrongCount += 1;
    nextResults[question.qid] = {
      qid: question.qid,
      number: question.number,
      groupType: group.type,
      inputMode: question.r3InputMode,
      userAnswer: raw.trim(),
      expectedAnswer: scored.expectedAnswer,
      correct: scored.correct,
      diagnostic: scored.diagnostic,
      feedbackVi: scored.feedbackVi,
      posMatched: false,
      pointsEarned: 0,
    };
  }

  return {
    ...state,
    results: nextResults,
    errorBudgetLeft: Math.max(0, state.errorBudgetMax - wrongCount),
    completed: true,
    endedAt: nowMs,
    submitReason: reason,
  };
}

export interface R3MasteryXpOptions {
  /** Mastery XP already earned today (counted toward the 400 XP/day cap). */
  dailyXpEarnedSoFar?: number;
  /** True only on first-time Tier-3 clean completion (level >= 7, <= 5 mistakes, >= 80%). */
  isFirstTier3Clean?: boolean;
  /** True only when unlocking a new time tier for an R3 question type. */
  unlockedNewTimeTier?: boolean;
  /** Retry / Safe Redo always awards 0 Mastery XP. */
  isRetry?: boolean;
}

/**
 * Compute Mastery XP strictly via `awardMasteryXp` (`D-MAX-06` / `INV-PED-04`):
 * - Regular training session completion = `0 XP` (`session_complete`).
 * - Exam mode or retry = `0 XP`.
 * - Only real mastery milestones (`lr_section_tier3_budget` or `lr_time_tier_unlock`) earn XP,
 *   capped at `400 XP/day`.
 */
export function computeR3MasteryXpAward(
  state: R3SessionState,
  options: R3MasteryXpOptions = {},
): MasteryXpAwardResult {
  const dailyXpEarnedSoFar = options.dailyXpEarnedSoFar ?? 0;
  if (options.isRetry) {
    return awardMasteryXp({ event: 'safe_redo', dailyXpEarnedSoFar, isRetry: true });
  }
  const list = Object.values(state.results);
  const total = state.entries.length;
  const correctCount = list.filter((r) => r.correct).length;
  const wrongCount = total - correctCount;
  const accuracyPercent = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  if (state.mode === 'exam' || !state.completed || total === 0) {
    return awardMasteryXp({ event: 'session_complete', dailyXpEarnedSoFar });
  }

  const cleanWithinBudget = wrongCount <= state.errorBudgetMax && accuracyPercent >= 80;
  if (options.isFirstTier3Clean && cleanWithinBudget) {
    return awardMasteryXp({
      event: 'lr_section_tier3_budget',
      dailyXpEarnedSoFar,
    });
  }
  if (options.unlockedNewTimeTier && cleanWithinBudget) {
    return awardMasteryXp({
      event: 'lr_time_tier_unlock',
      dailyXpEarnedSoFar,
    });
  }

  return awardMasteryXp({
    event: 'session_complete',
    dailyXpEarnedSoFar,
  });
}

export function getR3SessionStats(
  state: R3SessionState,
  xpOptions?: R3MasteryXpOptions,
): {
  total: number;
  correctCount: number;
  wrongCount: number;
  accuracyPercent: number;
  masteryXp: number;
  byDiagnostic: Record<R3DiagnosticKind, number>;
} {
  const list = Object.values(state.results);
  const total = state.entries.length;
  const correctCount = list.filter((r) => r.correct).length;
  const wrongCount = total - correctCount;
  const accuracyPercent = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const byDiagnostic: Record<R3DiagnosticKind, number> = {
    exact: 0,
    word_limit_exceeded: 0,
    word_form: 0,
    minor_spelling: 0,
    wrong_answer: 0,
    empty: 0,
  };
  for (const r of list) {
    byDiagnostic[r.diagnostic] = (byDiagnostic[r.diagnostic] ?? 0) + 1;
  }

  const masteryXp = computeR3MasteryXpAward(state, xpOptions).awardedXp;

  return {
    total,
    correctCount,
    wrongCount,
    accuracyPercent,
    masteryXp,
    byDiagnostic,
  };
}

export function buildR3SubskillEloUpdates(
  state: R3SessionState,
  nowMs: number = Date.now(),
): SubskillEloUpdateInput[] {
  const itemElo = levelToItemElo(state.level);
  return Object.values(state.results).map((r) => ({
    subskill: mapR3TypeToSubskill(r.groupType),
    correct: r.correct,
    itemElo,
    isRetry: false,
    now: nowMs,
  }));
}

export function buildR3AttemptPayload(
  state: R3SessionState,
  nowMs: number = Date.now(),
  masteryXpOverride?: number,
): SessionSavePayload {
  const stats = getR3SessionStats(state);
  const list = Object.values(state.results);
  return {
    attempt: {
      gameId: 'r3',
      mode: state.mode,
      startedAt: state.startedAt,
      endedAt: state.endedAt ?? nowMs,
      score: stats.correctCount,
      total: stats.total,
      xp: masteryXpOverride ?? stats.masteryXp,
      turnKind: 'retrieval',
      items: list.map((r) => ({
        itemId: r.qid,
        correct: r.correct,
        trapType: r.diagnostic !== 'exact' ? r.diagnostic : undefined,
      })),
    },
  };
}
