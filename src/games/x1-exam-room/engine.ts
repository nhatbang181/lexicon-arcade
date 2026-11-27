import type {
  ListeningEpisode,
  ListeningQType,
  ListeningQuestionGroup,
  ReadingPassage,
  ReadingQType,
  ReadingQuestion,
  ReadingQuestionGroup,
} from '../../core/content/schemas';
import {
  scoreListeningAnswer,
  type WordLimitInput,
} from '../../core/scoring/listeningAnswer';
import {
  scoreMCQ,
  scoreReadingAnswer,
  type ReadingQuestionScoringInput,
} from '../../core/scoring/readingAnswer';
import { rawScoreToBand, roundIeltsBand } from '../../core/band/tables';
import {
  buildCalibratedBounds,
  estimateAllBands,
  type BandEvidence,
  type BandEstimateReport,
  type IeltsSkill,
  type SourceProvenanceTier,
} from '../../core/band/estimator';
import {
  syncBandGatesInDb,
  type BandGateLevel,
  type FullBandGateEvaluation,
  type ObjectiveGateAttempt,
} from '../../core/band/bandGate';
import {
  awardMasteryXp,
  claimDailyMasteryXpInDb,
  readDailyMasteryXpEarnedInDb,
} from '../../core/gamification/xp';
import { formatDateKey } from '../../core/gamification/streak';
import { db as defaultDb, type AttemptItem, type LexiconV3DB } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { bandRepo } from '../../core/storage/repos/bandRepo';
import type { GameId } from '../../core/planner/today';
import type { TextSpan } from '../../design/components';
import type { PostMortemItem, PostMortemReason } from '../_shared/PostMortem';

// ---------------------------------------------------------------------------
// KV Keys & Durations
// ---------------------------------------------------------------------------

export const X1_ACTIVE_SESSION_KV_KEY = 'x1_active_session';
export const X1_WEEKLY_FOCUS_KV_KEY = 'x1_weekly_focus_recommendation';
export const X1_ATTEMPTED_SETS_KV_KEY = 'x1_attempted_sets_v1';
export const X1_OBJECTIVE_GATE_ATTEMPTS_KV_KEY = 'x1_objective_gate_attempts_v1';
export const X1_DAILY_MASTERY_XP_KV_KEY = 'x1_daily_mastery_xp_v1';

export const LISTENING_DURATION_SEC = 30 * 60;
export const LISTENING_REVIEW_DURATION_SEC = 2 * 60;
export const READING_DURATION_SEC = 60 * 60;
export const WRITING_DURATION_SEC = 60 * 60;
export const PRE_EXAM_UNLOAD_SEC = 3 * 60;
export const ERROR_BUDGET_GEMS_TOTAL = 5; // 5 ngọc = ngưỡng 35/40 (<= 5 lỗi)

export const TARGET_BAND_OPTIONS = [5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0] as const;

export type X1ExamScope =
  | 'full_lr'
  | 'full_lrw'
  | 'listening_only'
  | 'reading_only'
  | 'writing_only';

export type X1ActiveStage = 'listening' | 'listening_review' | 'reading' | 'writing';

export interface X1ScopeOption {
  id: X1ExamScope;
  labelVi: string;
  durationLabelVi: string;
  includesListening: boolean;
  includesReading: boolean;
  includesWriting: boolean;
}

export const X1_SCOPE_OPTIONS: readonly X1ScopeOption[] = [
  {
    id: 'full_lr',
    labelVi: 'Đủ Listening + Reading',
    durationLabelVi: '30’ + 2’ soát · 60’ Reading',
    includesListening: true,
    includesReading: true,
    includesWriting: false,
  },
  {
    id: 'full_lrw',
    labelVi: 'Đủ Listening + Reading + Writing',
    durationLabelVi: '30’ + 2’ · 60’ R · 60’ W',
    includesListening: true,
    includesReading: true,
    includesWriting: true,
  },
  {
    id: 'listening_only',
    labelVi: 'Thi riêng Listening',
    durationLabelVi: '30’ nghe + 2’ soát cuối',
    includesListening: true,
    includesReading: false,
    includesWriting: false,
  },
  {
    id: 'reading_only',
    labelVi: 'Thi riêng Reading',
    durationLabelVi: '60’ · 3 bài đọc',
    includesListening: false,
    includesReading: true,
    includesWriting: false,
  },
  {
    id: 'writing_only',
    labelVi: 'Thi riêng Writing',
    durationLabelVi: '60’ · Task 1 + Task 2',
    includesListening: false,
    includesReading: false,
    includesWriting: true,
  },
];

export function getScopeMeta(scope: X1ExamScope): X1ScopeOption {
  return X1_SCOPE_OPTIONS.find((s) => s.id === scope) ?? X1_SCOPE_OPTIONS[0];
}

export function getOrderedStages(scope: X1ExamScope): X1ActiveStage[] {
  const meta = getScopeMeta(scope);
  const stages: X1ActiveStage[] = [];
  if (meta.includesListening) {
    stages.push('listening', 'listening_review');
  }
  if (meta.includesReading) {
    stages.push('reading');
  }
  if (meta.includesWriting) {
    stages.push('writing');
  }
  return stages;
}

// ---------------------------------------------------------------------------
// Active Session Persistence (`db.kv['x1_active_session']`)
// ---------------------------------------------------------------------------

export interface X1ActiveSession {
  sessionId: string;
  setId: string;
  setTitle: string;
  provenanceTier: SourceProvenanceTier;
  scope: X1ExamScope;
  predictedBand: number;
  stage: X1ActiveStage;
  currentPartIndex: number;
  currentPassageIndex: number;
  currentWritingTask: 'task1' | 'task2';
  currentQid: string;
  listeningAnswers: Record<string, string>;
  readingAnswers: Record<string, string>;
  writingTask1Text: string;
  writingTask2Text: string;
  flaggedQids: string[];
  /** passageId -> paragraphLabel -> exam highlights & notes */
  readingHighlights: Record<string, Record<string, TextSpan[]>>;
  playedListeningParts: number[];
  remainingSec: Record<X1ActiveStage, number>;
  startedAt: number;
  updatedAt: number;
}

export function createInitialActiveSession(params: {
  setId: string;
  setTitle: string;
  provenanceTier: SourceProvenanceTier;
  scope: X1ExamScope;
  predictedBand: number;
  firstQid?: string;
  now?: number;
}): X1ActiveSession {
  const now = params.now ?? Date.now();
  const stages = getOrderedStages(params.scope);
  return {
    sessionId: `x1_${now}_${Math.random().toString(36).slice(2, 8)}`,
    setId: params.setId,
    setTitle: params.setTitle,
    provenanceTier: params.provenanceTier,
    scope: params.scope,
    predictedBand: params.predictedBand,
    stage: stages[0] ?? 'listening',
    currentPartIndex: 0,
    currentPassageIndex: 0,
    currentWritingTask: 'task1',
    currentQid: params.firstQid ?? '',
    listeningAnswers: {},
    readingAnswers: {},
    writingTask1Text: '',
    writingTask2Text: '',
    flaggedQids: [],
    readingHighlights: {},
    playedListeningParts: [],
    remainingSec: {
      listening: LISTENING_DURATION_SEC,
      listening_review: LISTENING_REVIEW_DURATION_SEC,
      reading: READING_DURATION_SEC,
      writing: WRITING_DURATION_SEC,
    },
    startedAt: now,
    updatedAt: now,
  };
}

export async function saveActiveExamSession(
  session: X1ActiveSession,
  database: LexiconV3DB = defaultDb,
): Promise<void> {
  try {
    await database.kv.put({
      key: X1_ACTIVE_SESSION_KV_KEY,
      value: { ...session, updatedAt: Date.now() },
    });
  } catch {
    // Ignore storage quota errors during autosave
  }
}

export async function loadActiveExamSession(
  database: LexiconV3DB = defaultDb,
): Promise<X1ActiveSession | null> {
  try {
    const row = await database.kv.get(X1_ACTIVE_SESSION_KV_KEY);
    if (!row?.value || typeof row.value !== 'object') return null;
    const val = row.value as Partial<X1ActiveSession>;
    if (typeof val.sessionId !== 'string' || typeof val.setId !== 'string') return null;
    return val as X1ActiveSession;
  } catch {
    return null;
  }
}

export async function clearActiveExamSession(
  database: LexiconV3DB = defaultDb,
): Promise<void> {
  try {
    await database.kv.delete(X1_ACTIVE_SESSION_KV_KEY);
  } catch {
    // Ignore delete errors
  }
}

// ---------------------------------------------------------------------------
// Set Attempt History (`INV-PED-01` first-attempt enforcement)
// ---------------------------------------------------------------------------

export interface X1SetAttemptHistoryEntry {
  setId: string;
  attemptsCount: number;
  firstCompletedAt: number;
  lastCompletedAt: number;
  answersViewed: boolean;
}

export type X1AttemptedSetsMap = Record<string, X1SetAttemptHistoryEntry>;

export async function readAttemptedSetsMap(
  database: LexiconV3DB = defaultDb,
): Promise<X1AttemptedSetsMap> {
  try {
    const row = await database.kv.get(X1_ATTEMPTED_SETS_KV_KEY);
    if (!row?.value || typeof row.value !== 'object') return {};
    return row.value as X1AttemptedSetsMap;
  } catch {
    return {};
  }
}

export async function markSetAttempted(
  setId: string,
  now: number = Date.now(),
  database: LexiconV3DB = defaultDb,
): Promise<X1SetAttemptHistoryEntry> {
  const prevMap = await readAttemptedSetsMap(database);
  const existing = prevMap[setId];
  const nextEntry: X1SetAttemptHistoryEntry = existing
    ? {
        ...existing,
        attemptsCount: existing.attemptsCount + 1,
        lastCompletedAt: now,
        answersViewed: true,
      }
    : {
        setId,
        attemptsCount: 1,
        firstCompletedAt: now,
        lastCompletedAt: now,
        answersViewed: true,
      };
  await database.kv.put({
    key: X1_ATTEMPTED_SETS_KV_KEY,
    value: { ...prevMap, [setId]: nextEntry },
  });
  return nextEntry;
}

// ---------------------------------------------------------------------------
// Question Grading (`INV-DATA-01`)
// ---------------------------------------------------------------------------

export interface X1GradedQuestion {
  qid: string;
  skill: 'L' | 'R';
  sectionLabel: string;
  globalNumber: number;
  qType: ListeningQType | ReadingQType;
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
  correct: boolean;
  blank: boolean;
  explanationVi?: string;
  feedbackVi?: string;
}

export interface X1SkillScoreReport {
  skill: 'L' | 'R';
  correct: number;
  total: number;
  rawOutOf40: number;
  errorsOutOf40: number;
  gemsRemaining: number;
  passedErrorBudget: boolean;
  band: number;
  lowerBound: number;
  upperBound: number;
  rangeDisplayVi: string;
  items: X1GradedQuestion[];
}

export const QUESTION_TYPE_LABELS_VI: Record<string, string> = {
  form_completion: 'Điền biểu mẫu (Listening)',
  note_completion: 'Điền ghi chú (Listening)',
  table_completion: 'Điền bảng',
  flowchart_completion: 'Điền lưu đồ',
  sentence_completion: 'Hoàn thành câu',
  summary_completion: 'Hoàn thành tóm tắt',
  summary_wordlist: 'Tóm tắt chọn bảng từ',
  short_answer: 'Trả lời ngắn',
  mcq_single: 'Trắc nghiệm 1 đáp án',
  mcq_multi: 'Trắc nghiệm nhiều đáp án',
  matching: 'Nối thông tin (Listening)',
  map_labelling: 'Gắn nhãn bản đồ',
  diagram_labelling: 'Gắn nhãn sơ đồ',
  tfng: 'True / False / Not Given',
  ynng: 'Yes / No / Not Given',
  headings: 'Matching Headings',
  matching_info: 'Matching Information',
  matching_features: 'Matching Features',
  sentence_endings: 'Matching Sentence Endings',
};

export function getQuestionTypeLabelVi(qType: string): string {
  return QUESTION_TYPE_LABELS_VI[qType] ?? qType;
}

function normalizeMultiChoices(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length > 0),
    ),
  ).sort();
}

function isMultiSlotSharedGroup(
  questions: ReadonlyArray<{ answer: { keys?: string[]; accepted?: string[] } }>,
): boolean {
  if (questions.length < 2) return false;
  const firstKeys = questions[0].answer.keys ?? questions[0].answer.accepted ?? [];
  if (firstKeys.length !== questions.length) return false;
  const sig = [...firstKeys].map((k) => k.toUpperCase()).sort().join(',');
  return questions.every((q) => {
    const ks = q.answer.keys ?? q.answer.accepted ?? [];
    return [...ks].map((k) => k.toUpperCase()).sort().join(',') === sig;
  });
}

function gradeListeningGroup(
  episode: ListeningEpisode,
  partIdx: number,
  group: ListeningQuestionGroup,
  answers: Readonly<Record<string, string>>,
  startGlobalNum: number,
): { graded: X1GradedQuestion[]; nextGlobalNum: number } {
  const graded: X1GradedQuestion[] = [];
  const sectionLabel = `Listening Part ${episode.part || partIdx + 1}`;

  // IELTS multi-choice shared slot group (e.g. Q5-6 Choose TWO letters A-E)
  if (group.type === 'mcq_multi' && isMultiSlotSharedGroup(group.questions)) {
    const expectedList = (group.questions[0].answer.keys ?? group.questions[0].answer.accepted ?? [])
      .map((k) => k.toUpperCase())
      .sort();
    const expectedSet = new Set(expectedList);
    // Collect distinct user selections across all slots in this group (capped to slot count)
    const combinedRaw = group.questions.map((q) => answers[q.qid] ?? '').join(',');
    const userChosen = normalizeMultiChoices(combinedRaw).slice(0, group.questions.length);
    const matchedLetters = userChosen.filter((l) => expectedSet.has(l));
    const wrongLetters = userChosen.filter((l) => !expectedSet.has(l));

    let num = startGlobalNum;
    group.questions.forEach((q, idx) => {
      const slotCorrect = idx < matchedLetters.length;
      const displayUser = slotCorrect
        ? matchedLetters[idx]
        : wrongLetters[idx - matchedLetters.length] ?? '';
      const trapNote = q.traps[0]?.explanationVi;
      graded.push({
        qid: q.qid,
        skill: 'L',
        sectionLabel,
        globalNumber: num++,
        qType: group.type,
        prompt: q.prompt,
        userAnswer: displayUser,
        expectedAnswer: expectedList.join(', '),
        correct: slotCorrect,
        blank: displayUser.length === 0,
        explanationVi: trapNote,
      });
    });
    return { graded, nextGlobalNum: num };
  }

  let num = startGlobalNum;
  for (const q of group.questions) {
    const rawUser = (answers[q.qid] ?? '').trim();
    const expectedKeys = q.answer.keys && q.answer.keys.length > 0 ? q.answer.keys : q.answer.accepted;
    const isChoiceType =
      group.type === 'mcq_single' ||
      group.type === 'mcq_multi' ||
      group.type === 'matching' ||
      group.type === 'map_labelling' ||
      group.type === 'diagram_labelling';

    let correct = false;
    let feedbackVi: string | undefined;

    if (isChoiceType) {
      const res = scoreMCQ(rawUser, expectedKeys);
      correct = res.correct;
      feedbackVi = res.feedbackVi;
    } else {
      const wordLimit: WordLimitInput | undefined = group.wordLimit ?? group.instructions;
      const res = scoreListeningAnswer(rawUser, q.answer.accepted, { wordLimit });
      correct = res.correct;
      feedbackVi = res.feedbackVi;
    }

    graded.push({
      qid: q.qid,
      skill: 'L',
      sectionLabel,
      globalNumber: num++,
      qType: group.type,
      prompt: q.prompt,
      userAnswer: rawUser,
      expectedAnswer: expectedKeys[0] ?? q.answer.accepted[0] ?? '',
      correct,
      blank: rawUser.length === 0,
      explanationVi: q.traps[0]?.explanationVi,
      feedbackVi,
    });
  }

  return { graded, nextGlobalNum: num };
}

export function gradeListeningEpisodes(
  episodes: readonly ListeningEpisode[],
  answers: Readonly<Record<string, string>>,
): X1SkillScoreReport {
  const items: X1GradedQuestion[] = [];
  let nextNum = 1;
  episodes.forEach((ep, partIdx) => {
    for (const group of ep.questionGroups) {
      const res = gradeListeningGroup(ep, partIdx, group, answers, nextNum);
      items.push(...res.graded);
      nextNum = res.nextGlobalNum;
    }
  });
  return buildSkillScoreReport('L', items);
}

function toReadingScoringInput(
  group: ReadingQuestionGroup,
  q: ReadingQuestion,
): ReadingQuestionScoringInput {
  const expectedKey = q.answer.key ?? q.answer.keys?.[0] ?? q.answer.accepted?.[0] ?? '';
  const expectedKeys =
    q.answer.keys && q.answer.keys.length > 0
      ? q.answer.keys
      : q.answer.key
        ? [q.answer.key]
        : q.answer.accepted ?? [];
  const accepted =
    q.answer.accepted && q.answer.accepted.length > 0
      ? q.answer.accepted
      : expectedKey
        ? [expectedKey]
        : [];

  switch (group.type) {
    case 'tfng':
      return { type: 'tfng', expectedKey };
    case 'ynng':
      return { type: 'ynng', expectedKey };
    case 'headings':
      return { type: 'headings', expectedKey };
    case 'mcq_single':
    case 'mcq_multi':
    case 'matching_info':
    case 'matching_features':
    case 'sentence_endings':
      return { type: group.type, expectedKeys };
    case 'summary_wordlist':
      return {
        type: 'word_bank_letter',
        expectedKey,
        validLetters: group.options?.map((o) => o.key),
      };
    case 'sentence_completion':
    case 'summary_completion':
    case 'table_completion':
    case 'flowchart_completion':
    case 'diagram_labelling':
    case 'short_answer':
    default:
      return {
        type: 'gap_fill',
        accepted,
        wordLimit: group.wordLimit ?? group.instructions,
      };
  }
}

export function gradeReadingPassages(
  passages: readonly ReadingPassage[],
  answers: Readonly<Record<string, string>>,
): X1SkillScoreReport {
  const items: X1GradedQuestion[] = [];
  let nextNum = 1;

  passages.forEach((passage, pIdx) => {
    const sectionLabel = `Reading Passage ${pIdx + 1}`;
    for (const group of passage.questionGroups) {
      if (group.type === 'mcq_multi' && isMultiSlotSharedGroup(group.questions)) {
        const expectedList = (group.questions[0].answer.keys ?? group.questions[0].answer.accepted ?? [])
          .map((k) => k.toUpperCase())
          .sort();
        const expectedSet = new Set(expectedList);
        const combinedRaw = group.questions.map((q) => answers[q.qid] ?? '').join(',');
        const userChosen = normalizeMultiChoices(combinedRaw).slice(0, group.questions.length);
        const matchedLetters = userChosen.filter((l) => expectedSet.has(l));
        const wrongLetters = userChosen.filter((l) => !expectedSet.has(l));

        group.questions.forEach((q, idx) => {
          const slotCorrect = idx < matchedLetters.length;
          const displayUser = slotCorrect
            ? matchedLetters[idx]
            : wrongLetters[idx - matchedLetters.length] ?? '';
          items.push({
            qid: q.qid,
            skill: 'R',
            sectionLabel,
            globalNumber: nextNum++,
            qType: group.type,
            prompt: q.prompt,
            userAnswer: displayUser,
            expectedAnswer: expectedList.join(', '),
            correct: slotCorrect,
            blank: displayUser.length === 0,
            explanationVi: q.explanationVi,
          });
        });
        continue;
      }

      for (const q of group.questions) {
        const rawUser = (answers[q.qid] ?? '').trim();
        const scoringInput = toReadingScoringInput(group, q);
        const res = scoreReadingAnswer(scoringInput, rawUser);
        const expectedDisplay =
          q.answer.key ?? q.answer.keys?.join(', ') ?? q.answer.accepted?.[0] ?? '';

        items.push({
          qid: q.qid,
          skill: 'R',
          sectionLabel,
          globalNumber: nextNum++,
          qType: group.type,
          prompt: q.prompt,
          userAnswer: rawUser,
          expectedAnswer: expectedDisplay,
          correct: res.correct,
          blank: rawUser.length === 0,
          explanationVi: q.explanationVi,
          feedbackVi: res.feedbackVi,
        });
      }
    }
  });

  return buildSkillScoreReport('R', items);
}

function buildSkillScoreReport(
  skill: 'L' | 'R',
  items: X1GradedQuestion[],
): X1SkillScoreReport {
  const total = items.length;
  const correct = items.filter((i) => i.correct).length;
  const rawOutOf40 = total > 0 ? Math.round((correct / total) * 40) : 0;
  const errorsOutOf40 = Math.max(0, 40 - rawOutOf40);
  const gemsRemaining = Math.max(0, ERROR_BUDGET_GEMS_TOTAL - errorsOutOf40);
  const band = rawScoreToBand(skill, rawOutOf40);
  const bounds = buildCalibratedBounds(band, 0.5);

  return {
    skill,
    correct,
    total,
    rawOutOf40,
    errorsOutOf40,
    gemsRemaining,
    passedErrorBudget: rawOutOf40 >= 35,
    band,
    lowerBound: bounds.lowerBound ?? band,
    upperBound: bounds.upperBound ?? band,
    rangeDisplayVi: bounds.rangeDisplayVi ?? `${band.toFixed(1)}`,
    items,
  };
}

// ---------------------------------------------------------------------------
// Objective Band Gate Recording (`INV-PED-01` + `bandGate.ts`)
// ---------------------------------------------------------------------------

export async function readRecordedObjectiveGateAttempts(
  database: LexiconV3DB = defaultDb,
): Promise<ObjectiveGateAttempt[]> {
  try {
    const row = await database.kv.get(X1_OBJECTIVE_GATE_ATTEMPTS_KV_KEY);
    return Array.isArray(row?.value) ? (row.value as ObjectiveGateAttempt[]) : [];
  } catch {
    return [];
  }
}

/**
 * Persist an objective L/R BandGate attempt and run `syncBandGatesInDb` (`src/core/band/bandGate.ts`).
 * Strictly enforces `INV-PED-01`: non-GOLD_CAMBRIDGE or retry attempts are rejected by `evaluateBandGates`
 * and never unlock a gate.
 */
export async function recordObjectiveGateAttemptInDb(
  attempt: ObjectiveGateAttempt,
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<FullBandGateEvaluation> {
  const prev = await readRecordedObjectiveGateAttempts(database);
  const next = [...prev, attempt];
  await database.kv.put({
    key: X1_OBJECTIVE_GATE_ATTEMPTS_KV_KEY,
    value: next,
  });
  return syncBandGatesInDb(next, database, now);
}

// ---------------------------------------------------------------------------
// Daily Mastery XP Tracker for X1
// ---------------------------------------------------------------------------

async function readDailyCappedXp(
  dateKey: string,
  database: LexiconV3DB,
): Promise<number> {
  try {
    const row = await database.kv.get(X1_DAILY_MASTERY_XP_KV_KEY);
    if (
      row?.value &&
      typeof row.value === 'object' &&
      (row.value as { dateKey?: string }).dateKey === dateKey
    ) {
      return Number((row.value as { cappedXp?: number }).cappedXp ?? 0);
    }
  } catch {
    // Ignore
  }
  return 0;
}

async function writeDailyCappedXp(
  dateKey: string,
  cappedXp: number,
  database: LexiconV3DB,
): Promise<void> {
  try {
    await database.kv.put({
      key: X1_DAILY_MASTERY_XP_KV_KEY,
      value: { dateKey, cappedXp },
    });
  } catch {
    // Ignore
  }
}

// ---------------------------------------------------------------------------
// Finalize X1 Exam Session (INV-PED-01, INV-PED-04, BandGate, Calibration XP)
// ---------------------------------------------------------------------------

export interface X1FinalizeParams {
  session: X1ActiveSession;
  listeningEpisodes: readonly ListeningEpisode[];
  readingPassages: readonly ReadingPassage[];
  writingTask1Id?: string;
  writingTask2Id?: string;
  database?: LexiconV3DB;
  now?: number;
}

export interface X1ExamReport {
  sessionId: string;
  setId: string;
  setTitle: string;
  provenanceTier: SourceProvenanceTier;
  isFirstAttempt: boolean;
  isOfficialGoldRecorded: boolean;
  officialStatusMessageVi: string;
  predictedBand: number;
  achievedBand: number | null;
  calibrationDelta: number | null;
  calibrationAccurate: boolean;
  calibrationXpEarned: number;
  bandGateXpEarned: number;
  totalMasteryXpEarned: number;
  newlyUnlockedGates: Array<{ skill: IeltsSkill; level: BandGateLevel }>;
  officialBandEstimate: BandEstimateReport | null;
  listeningReport: X1SkillScoreReport | null;
  readingReport: X1SkillScoreReport | null;
  writingWordCounts: { task1: number; task2: number } | null;
  allGradedItems: X1GradedQuestion[];
  postMortemItems: PostMortemItem[];
  completedAt: number;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Build concise, high-signal PostMortem items (max 8 individual attempted mistakes +
 * optional grouped unanswered summary) so PostMortem remains actionable within ~90s.
 */
export function buildX1PostMortemItems(gradedItems: readonly X1GradedQuestion[]): PostMortemItem[] {
  const wrong = gradedItems.filter((i) => !i.correct);
  if (wrong.length === 0) return [];

  const attemptedWrong = wrong.filter((i) => !i.blank);
  const blankWrong = wrong.filter((i) => i.blank);

  const items: PostMortemItem[] = attemptedWrong.slice(0, 8).map((item) => ({
    id: item.qid,
    label: `${item.sectionLabel} · Câu ${item.globalNumber} (${getQuestionTypeLabelVi(item.qType)})`,
    status: 'wrong',
    userAnswer: item.userAnswer,
    correctAnswer: item.expectedAnswer,
  }));

  if (blankWrong.length > 0) {
    if (blankWrong.length <= 3 && items.length + blankWrong.length <= 8) {
      for (const item of blankWrong) {
        items.push({
          id: item.qid,
          label: `${item.sectionLabel} · Câu ${item.globalNumber} (${getQuestionTypeLabelVi(item.qType)})`,
          status: 'wrong',
          userAnswer: '(bỏ trống)',
          correctAnswer: item.expectedAnswer,
        });
      }
    } else {
      const sample = blankWrong
        .slice(0, 3)
        .map((b) => `#${b.globalNumber}`)
        .join(', ');
      items.push({
        id: 'x1_unanswered_group',
        label: `Câu bỏ trống (${blankWrong.length} câu, vd ${sample})`,
        status: 'wrong',
        userAnswer: '(chưa điền)',
        correctAnswer: 'Cần quản lý nhịp giờ',
      });
    }
  }

  return items;
}

export async function finalizeX1ExamSession(params: X1FinalizeParams): Promise<X1ExamReport> {
  const database = params.database ?? defaultDb;
  const now = params.now ?? Date.now();
  const { session, listeningEpisodes, readingPassages } = params;
  const scopeMeta = getScopeMeta(session.scope);

  const listeningReport =
    scopeMeta.includesListening && listeningEpisodes.length > 0
      ? gradeListeningEpisodes(listeningEpisodes, session.listeningAnswers)
      : null;

  const readingReport =
    scopeMeta.includesReading && readingPassages.length > 0
      ? gradeReadingPassages(readingPassages, session.readingAnswers)
      : null;

  const writingWordCounts = scopeMeta.includesWriting
    ? {
        task1: countWords(session.writingTask1Text),
        task2: countWords(session.writingTask2Text),
      }
    : null;

  // Save essays if Writing was included and non-empty
  if (scopeMeta.includesWriting) {
    if (session.writingTask1Text.trim().length > 0) {
      await database.essays.add({
        taskType: 'task1',
        promptId: params.writingTask1Id ?? `${session.setId}:w1`,
        text: session.writingTask1Text.trim(),
        wordCount: countWords(session.writingTask1Text),
        createdAt: now,
        updatedAt: now,
      });
    }
    if (session.writingTask2Text.trim().length > 0) {
      await database.essays.add({
        taskType: 'task2',
        promptId: params.writingTask2Id ?? `${session.setId}:w2`,
        text: session.writingTask2Text.trim(),
        wordCount: countWords(session.writingTask2Text),
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Strictly check first-attempt status before marking set attempted (INV-PED-01)
  const historyMap = await readAttemptedSetsMap(database);
  const prior = historyMap[session.setId];
  const isFirstAttempt = !prior;
  const answersPreviouslyViewed = Boolean(prior?.answersViewed);
  await markSetAttempted(session.setId, now, database);

  const isOfficialGoldRecorded =
    session.provenanceTier === 'GOLD_CAMBRIDGE' &&
    isFirstAttempt &&
    !answersPreviouslyViewed &&
    (listeningReport !== null || readingReport !== null);

  let newlyUnlockedGates: Array<{ skill: IeltsSkill; level: BandGateLevel }> = [];
  let officialBandEstimate: BandEstimateReport | null = null;

  if (isOfficialGoldRecorded) {
    const reportsToRecord = [listeningReport, readingReport].filter(
      (r): r is X1SkillScoreReport => r !== null && r.total > 0,
    );

    let lastGateEval: FullBandGateEvaluation | null = null;
    for (const rep of reportsToRecord) {
      await bandRepo.add(
        {
          skill: rep.skill,
          mode: 'exam',
          ts: now,
          correct: rep.correct,
          total: rep.total,
          band: rep.band,
          sourceGameId: 'x1',
          provenanceTier: 'GOLD_CAMBRIDGE',
          isFirstAttempt: true,
        },
        database,
      );

      lastGateEval = await recordObjectiveGateAttemptInDb(
        {
          attemptId: `${session.sessionId}:${rep.skill}`,
          skill: rep.skill,
          ts: now,
          sourceGameId: 'x1',
          provenanceTier: 'GOLD_CAMBRIDGE',
          isFirstAttempt: true,
          answersPreviouslyViewed: false,
          correct: rep.correct,
          total: rep.total,
        },
        database,
        now,
      );
      if (lastGateEval.newlyUnlocked.length > 0) {
        newlyUnlockedGates = [...newlyUnlockedGates, ...lastGateEval.newlyUnlocked];
      }
    }

    // Compute strict official trajectory using only recorded GOLD_CAMBRIDGE first-attempt X1 mocks
    const recordedGateAttempts = await readRecordedObjectiveGateAttempts(database);
    const goldEvidence: BandEvidence[] = recordedGateAttempts.map((a) => ({
      skill: a.skill,
      ts: a.ts,
      mode: 'exam',
      correct: a.correct,
      total: a.total,
      provenanceTier: a.provenanceTier,
      sourceGameId: a.sourceGameId,
      isFirstAttempt: a.isFirstAttempt,
    }));
    officialBandEstimate = estimateAllBands(goldEvidence, {
      now: new Date(now),
      strictGoldFirstAttempt: true,
      allowPlacementFallback: false,
    });

    const existingProf = await database.profile.get('me');
    if (existingProf) {
      const nextL = officialBandEstimate.L.band ?? existingProf.estimatedBands.L;
      const nextR = officialBandEstimate.R.band ?? existingProf.estimatedBands.R;
      const nextW = existingProf.estimatedBands.W;
      const nextS = existingProf.estimatedBands.S;
      const known = [nextL, nextR, nextW, nextS].filter((v): v is number => typeof v === 'number');
      const nextOverall =
        known.length === 4
          ? Math.round((known.reduce((a, b) => a + b, 0) / 4) * 2) / 2
          : existingProf.estimatedBands.overall;
      await database.profile.put({
        ...existingProf,
        estimatedBands: {
          ...existingProf.estimatedBands,
          L: nextL,
          R: nextR,
          overall: nextOverall,
          confidence: {
            ...existingProf.estimatedBands.confidence,
            L: officialBandEstimate.L.confidenceLevel ?? existingProf.estimatedBands.confidence.L,
            R: officialBandEstimate.R.confidenceLevel ?? existingProf.estimatedBands.confidence.R,
          },
        },
      });
    }
  }

  // Calibration accuracy check
  const objectiveBands: number[] = [];
  if (listeningReport) objectiveBands.push(listeningReport.band);
  if (readingReport) objectiveBands.push(readingReport.band);
  const achievedBand =
    objectiveBands.length > 0
      ? roundIeltsBand(objectiveBands.reduce((a, b) => a + b, 0) / objectiveBands.length)
      : null;

  const calibrationDelta =
    achievedBand !== null
      ? Math.round(Math.abs(session.predictedBand - achievedBand) * 10) / 10
      : null;
  const calibrationAccurate = calibrationDelta !== null && calibrationDelta <= 0.5;

  // Mastery XP calculation (INV-PED-04: 0 XP for session completion; only calibration & BandGate earn XP)
  const dateKey = formatDateKey(new Date(now));
  const sharedLedger = await readDailyMasteryXpEarnedInDb(database, now);
  let dailyCappedSoFar = Math.max(sharedLedger.earned, await readDailyCappedXp(dateKey, database));

  // Regular completion always gives 0 XP
  const sessionXpRes = awardMasteryXp({
    event: 'session_complete',
    dailyXpEarnedSoFar: dailyCappedSoFar,
  });

  let calibrationXpEarned = 0;
  if (calibrationAccurate && isFirstAttempt) {
    const calRes = awardMasteryXp({
      event: 'calibration_accurate',
      dailyXpEarnedSoFar: dailyCappedSoFar,
    });
    if (calRes.awardedXp > 0) {
      const claimedCal = await claimDailyMasteryXpInDb(database, calRes.awardedXp, now, {
        examMode: true,
        allowExamMasteryXp: true,
      });
      calibrationXpEarned = claimedCal.awardedXp;
      dailyCappedSoFar = claimedCal.nextDailyCappedXp;
    }
  }

  let bandGateXpEarned = 0;
  for (let i = 0; i < newlyUnlockedGates.length; i++) {
    const gateRes = awardMasteryXp({
      event: 'band_gate_passed',
      dailyXpEarnedSoFar: dailyCappedSoFar,
    });
    bandGateXpEarned += gateRes.awardedXp;
  }

  await writeDailyCappedXp(dateKey, dailyCappedSoFar, database);
  const totalMasteryXpEarned = sessionXpRes.awardedXp + calibrationXpEarned + bandGateXpEarned;

  const allGradedItems: X1GradedQuestion[] = [
    ...(listeningReport?.items ?? []),
    ...(readingReport?.items ?? []),
  ];
  const attemptItems: AttemptItem[] = allGradedItems.map((it) => ({
    itemId: it.qid,
    correct: it.correct,
    trapType: it.qType,
  }));

  await attemptRepo.saveSession(
    {
      attempt: {
        gameId: 'x1',
        mode: 'exam',
        startedAt: session.startedAt,
        endedAt: now,
        score: allGradedItems.filter((i) => i.correct).length,
        total: Math.max(allGradedItems.length, 1),
        xp: totalMasteryXpEarned,
        items: attemptItems,
      },
      // Official bandSnapshots are written explicitly above ONLY for GOLD_CAMBRIDGE first attempt
      bandEvidence: [],
      // calibrationXpEarned was already capped/recorded via claimDailyMasteryXpInDb above;
      // bandGateXpEarned (+500/gate) explicitly bypasses the daily cap per INV-PED-04.
      xpOptions: { allowExamMasteryXp: true, bypassDailyCap: true },
    },
    database,
  );

  await clearActiveExamSession(database);

  let officialStatusMessageVi: string;
  if (isOfficialGoldRecorded) {
    officialStatusMessageVi =
      'Đã ghi vào đường Band chính thức & xét Cổng Band (gói Chuẩn Vàng · lần đầu chưa xem đáp án).';
  } else if (session.provenanceTier === 'GOLD_CAMBRIDGE' && !isFirstAttempt) {
    officialStatusMessageVi =
      'Lần làm lại trên bộ đề Chuẩn Vàng — chỉ lần thi đầu tiên chưa xem đáp án mới ghi vào đường Band chính thức.';
  } else {
    officialStatusMessageVi =
      'Đề mô phỏng phòng thi · Nhập gói .lexpack Chuẩn Vàng để ghi vào đường Band chính thức & mở Cổng Band.';
  }

  return {
    sessionId: session.sessionId,
    setId: session.setId,
    setTitle: session.setTitle,
    provenanceTier: session.provenanceTier,
    isFirstAttempt,
    isOfficialGoldRecorded,
    officialStatusMessageVi,
    predictedBand: session.predictedBand,
    achievedBand,
    calibrationDelta,
    calibrationAccurate,
    calibrationXpEarned,
    bandGateXpEarned,
    totalMasteryXpEarned,
    newlyUnlockedGates,
    officialBandEstimate,
    listeningReport,
    readingReport,
    writingWordCounts,
    allGradedItems,
    postMortemItems: buildX1PostMortemItems(allGradedItems),
    completedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Weekly Focus Recommendation (`db.kv['x1_weekly_focus_recommendation']`)
// ---------------------------------------------------------------------------

export interface X1WeakTypeEntry {
  qType: string;
  labelVi: string;
  wrongCount: number;
  skill: 'L' | 'R';
}

export interface X1WeeklyFocusRecommendation {
  createdAt: number;
  expiresAt?: number;
  setId: string;
  skill: 'L' | 'R' | 'LR';
  gameId?: GameId;
  qtype?: string;
  labelVi?: string;
  reasonVi?: string;
  topWeakTypes: X1WeakTypeEntry[];
  topReasons: Array<{ reason: PostMortemReason; count: number }>;
  recommendedModes: GameId[];
  summaryVi: string;
}

function mapWeakTypeToMode(skill: 'L' | 'R', qType: string): GameId {
  if (skill === 'L') {
    if (
      qType === 'form_completion' ||
      qType === 'note_completion' ||
      qType === 'table_completion' ||
      qType === 'sentence_completion' ||
      qType === 'summary_completion'
    ) {
      return 'l2';
    }
    return 'l1';
  }
  if (qType === 'tfng' || qType === 'ynng') return 'r1';
  if (qType === 'headings') return 'r2';
  return 'r3';
}

export function buildWeeklyFocusRecommendation(params: {
  report: X1ExamReport;
  postMortemTags: Readonly<Record<string, PostMortemReason>>;
  now?: number;
}): X1WeeklyFocusRecommendation {
  const { report, postMortemTags } = params;
  const now = params.now ?? Date.now();

  const wrongCounts = new Map<string, X1WeakTypeEntry>();
  for (const item of report.allGradedItems) {
    if (item.correct) continue;
    const key = `${item.skill}:${item.qType}`;
    const prev = wrongCounts.get(key);
    if (prev) {
      prev.wrongCount += 1;
    } else {
      wrongCounts.set(key, {
        qType: item.qType,
        labelVi: getQuestionTypeLabelVi(item.qType),
        wrongCount: 1,
        skill: item.skill,
      });
    }
  }

  const topWeakTypes = Array.from(wrongCounts.values())
    .sort((a, b) => b.wrongCount - a.wrongCount)
    .slice(0, 3);

  const reasonMap = new Map<PostMortemReason, number>();
  for (const reason of Object.values(postMortemTags)) {
    reasonMap.set(reason, (reasonMap.get(reason) ?? 0) + 1);
  }
  const topReasons = Array.from(reasonMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const modeSet = new Set<GameId>();
  for (const wt of topWeakTypes) {
    modeSet.add(mapWeakTypeToMode(wt.skill, wt.qType));
  }
  if (topReasons[0]?.reason === 'vocab_gap') {
    modeSet.add('v3');
  }
  if (topReasons[0]?.reason === 'trapped' && report.listeningReport) {
    modeSet.add('l1');
  }
  if (modeSet.size === 0) {
    if (report.listeningReport) modeSet.add('l1');
    if (report.readingReport) modeSet.add('r1');
    if (modeSet.size === 0) modeSet.add('w1');
  }

  const skill: 'L' | 'R' | 'LR' =
    report.listeningReport && report.readingReport
      ? 'LR'
      : report.listeningReport
        ? 'L'
        : 'R';

  const summaryVi =
    topWeakTypes.length > 0
      ? `Ưu tiên tuần tới: khắc phục ${topWeakTypes
          .map((t) => `${t.labelVi} (${t.wrongCount} lỗi)`)
          .join(', ')}.`
      : 'Hoàn thành phòng thi không lỗi — duy trì nhịp độ giữ phong độ tuần tới.';

  const recommendedModes = Array.from(modeSet);
  const primaryWeak = topWeakTypes[0];

  return {
    createdAt: now,
    expiresAt: now + 7 * 86_400_000,
    setId: report.setId,
    skill,
    gameId: recommendedModes[0],
    qtype: primaryWeak?.qType,
    labelVi: primaryWeak?.labelVi,
    reasonVi: summaryVi,
    topWeakTypes,
    topReasons,
    recommendedModes,
    summaryVi,
  };
}

export async function saveWeeklyFocusRecommendation(
  recommendation: X1WeeklyFocusRecommendation,
  database: LexiconV3DB = defaultDb,
): Promise<X1WeeklyFocusRecommendation> {
  await database.kv.put({
    key: X1_WEEKLY_FOCUS_KV_KEY,
    value: recommendation,
  });
  return recommendation;
}

export async function readWeeklyFocusRecommendation(
  database: LexiconV3DB = defaultDb,
): Promise<X1WeeklyFocusRecommendation | null> {
  try {
    const row = await database.kv.get(X1_WEEKLY_FOCUS_KV_KEY);
    if (!row?.value || typeof row.value !== 'object') return null;
    return row.value as X1WeeklyFocusRecommendation;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Parsing Helpers for UI Rendering
// ---------------------------------------------------------------------------

/**
 * Extract embedded A./B./C./D. options from a Reading MCQ prompt when `group.options`
 * only carries bare letter keys (`{ key: 'A', text: 'A' }`).
 */
export function parseEmbeddedMcqPrompt(
  prompt: string,
  fallbackOptions?: ReadonlyArray<{ key: string; text: string }>,
): { stem: string; options: Array<{ key: string; text: string }> } {
  const lines = prompt.split('\n').map((l) => l.trim()).filter(Boolean);
  const embedded: Array<{ key: string; text: string }> = [];
  const stemLines: string[] = [];

  for (const line of lines) {
    const m = /^([A-H])[.)]\s+(.+)$/.exec(line);
    if (m) {
      embedded.push({ key: m[1].toUpperCase(), text: m[2].trim() });
    } else {
      stemLines.push(line);
    }
  }

  if (embedded.length >= 2) {
    return { stem: stemLines.join(' '), options: embedded };
  }

  return {
    stem: prompt,
    options: (fallbackOptions ?? []).map((o) => ({ key: o.key, text: o.text })),
  };
}
