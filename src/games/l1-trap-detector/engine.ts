import type {
  ListeningEpisode,
  ListeningQType,
  ListeningQuestion,
  ListeningQuestionGroup,
  ListeningTrap,
} from '../../core/content/schemas';
import {
  scoreListeningAnswer,
  type ListeningScoreResult,
} from '../../core/scoring/listeningAnswer';
import { scoreMCQ } from '../../core/scoring/readingAnswer';
import {
  awardMasteryXp,
  type MasteryXpAwardResult,
} from '../../core/gamification/xp';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import { accuracyToBand } from '../../core/band/tables';
import type { AttemptItem, BandSnapshotRecord } from '../../core/storage/db';
import type { ProgressPayload, SessionSavePayload } from '../../core/storage/repos/attemptRepo';
import type { UserItemInput } from '../../core/storage/repos/userItemRepo';
import type { PlaybackRate } from '../../core/audio/trackPlayer';
import type { RichAnswerExplanation } from '../_shared/ExplanationV2Card';
import type { HarvestCandidate } from '../_shared/HarvestSheet';
import type { PostMortemItem } from '../_shared/PostMortem';
import type { SafeRedoItem } from '../_shared/SafeRedo';
import type {
  L1EpisodeV2Ext,
  L1OptionParaphraseChoice,
} from './listeningLoader';

export type L1Mode = 'training' | 'exam';
export type L1Phase = 'preview' | 'listening' | 'review' | 'debrief' | 'recap';

/**
 * Mở rộng nhãn bẫy Listening chuẩn Level-Max (20-DANH-MUC-GAME.md §3.7):
 * thêm `agreement_two_speakers` và `time_marker` (originally / now / future).
 */
export type ExtendedListeningTrap =
  | ListeningTrap
  | 'agreement_two_speakers'
  | 'time_marker';

export type PredictionType =
  | 'number'
  | 'date'
  | 'name'
  | 'noun'
  | 'plural'
  | 'adjective';

export interface PredictionOption {
  id: PredictionType;
  labelVi: string;
}

export const PREDICTION_OPTIONS: readonly PredictionOption[] = [
  { id: 'number', labelVi: 'Số' },
  { id: 'date', labelVi: 'Ngày/Giờ' },
  { id: 'name', labelVi: 'Tên riêng' },
  { id: 'noun', labelVi: 'Danh từ' },
  { id: 'plural', labelVi: 'Số nhiều' },
  { id: 'adjective', labelVi: 'Tính từ' },
] as const;

export const LISTENING_TRAP_LABELS_VI: Record<ExtendedListeningTrap, string> = {
  self_correction: 'Tự sửa lời',
  changed_plan: 'Đổi kế hoạch / lịch trình',
  distractor_number: 'Số gây nhiễu',
  spelling_out: 'Đánh vần tên / mã',
  double_letter: 'Chữ cái lặp',
  negation_shift: 'Phủ định / đổi chiều',
  option_mentioned_rejected: 'Nhắc rồi loại bỏ',
  synonym_paraphrase: 'Diễn đạt đồng nghĩa',
  plural_singular: 'Số nhiều / số ít (-s)',
  word_limit: 'Vượt giới hạn từ',
  homophone_minimal_pair: 'Từ đồng âm / dễ nhầm âm',
  signpost_skip: 'Lỡ tín hiệu chuyển ý',
  map_direction: 'Bẫy phương hướng bản đồ',
  agreement_two_speakers: 'Đồng thuận 2 người nói',
  time_marker: 'Mốc thời gian (cũ / nay / sau)',
};

export const ALL_LISTENING_TRAPS: readonly ExtendedListeningTrap[] = [
  'self_correction',
  'changed_plan',
  'distractor_number',
  'spelling_out',
  'double_letter',
  'negation_shift',
  'option_mentioned_rejected',
  'synonym_paraphrase',
  'plural_singular',
  'word_limit',
  'homophone_minimal_pair',
  'signpost_skip',
  'map_direction',
  'agreement_two_speakers',
  'time_marker',
] as const;

const ALL_TRAP_SET = new Set<string>(ALL_LISTENING_TRAPS);

export function isExtendedListeningTrap(value: unknown): value is ExtendedListeningTrap {
  return typeof value === 'string' && ALL_TRAP_SET.has(value);
}

export type L1ErrorCategory =
  | 'none'
  | 'no_answer'
  | 'word_limit'
  | 'spelling'
  | 'plural'
  | `trap:${ExtendedListeningTrap}`
  | 'wrong_content';

export interface L1DifficultyConfig {
  level: number;
  mode: L1Mode;
  defaultRate: PlaybackRate;
  showSignposts: boolean;
  allowPause: boolean;
  allowRewind: boolean;
  /** Cho phép tua trên TrackPlayer/Waveform (false ở Exam và Training lv >= 7 — L1-13). */
  allowSeek: boolean;
  allowRateChange: boolean;
  allowPredictions: boolean;
  examLocked: boolean;
  previewSec: number;
  reviewSec: number;
  countsForBand: boolean;
  /** Thang giọng × tốc độ (20-DANH-MUC-GAME.md §3.7). */
  accentTierVi: string;
  targetWpmLabel: string;
}

export interface FlattenedListeningQuestion {
  group: ListeningQuestionGroup;
  question: ListeningQuestion;
  groupIndex: number;
  questionIndexInGroup: number;
}

export interface ResolvedTimestampRange {
  start: number;
  end: number;
  lineId: string;
}

export interface L1ParaphrasePredictionChoice {
  optionKey: string;
  spokenPhrase: string;
  noteVi: string;
  isCorrect: boolean;
}

export interface ParaphrasePredictionGradeRecord {
  chosenKey: string;
  expectedKey: string;
  matched: boolean;
  xpAwarded: number;
}

export interface GradedListeningQuestion {
  qid: string;
  number: number;
  groupId: string;
  qType: ListeningQType;
  prompt: string;
  userAnswer: string;
  acceptedAnswers: string[];
  correct: boolean;
  errorCategory: L1ErrorCategory;
  primaryTrap: ExtendedListeningTrap | null;
  trapTypes: ExtendedListeningTrap[];
  explanationVi: string;
  feedbackVi: string;
  evidence: ResolvedTimestampRange;
  primaryTrapClip: ResolvedTimestampRange | null;
  explanationV2?: RichAnswerExplanation;
}

export const L1_PREDICTION_XP = 2;

export interface PredictionGradeRecord {
  predicted: PredictionType;
  expectedTypes: PredictionType[];
  matched: boolean;
  xpAwarded: number;
}

export interface SelfTrapLabelRecord {
  chosen: ExtendedListeningTrap;
  expected: ExtendedListeningTrap[];
  matched: boolean;
  xpAwarded: number;
}

export interface L1SessionState {
  episode: ListeningEpisode;
  /** Dữ liệu mở rộng Level-Max từ `l1_v2_ext.json` (optionParaphrases, explanationV2, trapType mới). */
  v2Ext: L1EpisodeV2Ext | null;
  mode: L1Mode;
  level: number;
  config: L1DifficultyConfig;
  phase: L1Phase;
  startedAt: number;
  gradedAt: number | null;
  endedAt: number | null;
  /** User predictions during preview (Training only): qid -> PredictionType */
  predictions: Record<string, PredictionType>;
  /** MCQ paraphrase predictions during preview (R6 D3): qid -> optionKey */
  paraphrasePredictions: Record<string, string>;
  /** Graded completion predictions populated when entering debrief (L1-07) */
  predictionResults: Record<string, PredictionGradeRecord>;
  /** Graded MCQ paraphrase predictions populated when entering debrief */
  paraphrasePredictionResults: Record<string, ParaphrasePredictionGradeRecord>;
  predictionMatchedCount: number;
  predictionTotalCount: number;
  predictionXp: number;
  /** Raw text or choice letter answers keyed by qid */
  answers: Record<string, string>;
  /** Flagged question IDs */
  flaggedQids: string[];
  /** Currently focused question ID */
  currentQid: string;
  /** Graded results populated when entering debrief */
  results: GradedListeningQuestion[];
  /** Learner self-assigned trap labels in debrief */
  selfTrapLabels: Record<string, SelfTrapLabelRecord>;
  /** Score & XP summary */
  correctCount: number;
  totalQuestions: number;
  baseXp: number;
  bonusXp: number;
  debriefXp: number;
  totalXp: number;
  /** Phiên ôn lại câu sai (L1-08): chỉ câu sai, 0 XP, 0 band. */
  isRetry: boolean;
  /** Episode đã làm Exam trước đó (L1-09): lần 2 không tính band. */
  alreadyDoneExam: boolean;
  /** Khoảng audio [start, end] (primaryTrapClip ∪ evidence) cho từng câu khi retry (L1-08). */
  retryClipMap: Record<string, { start: number; end: number }>;
}

export interface CreateL1SessionOptions {
  mode?: L1Mode;
  level?: number;
  nowMs?: number;
  isRetry?: boolean;
  alreadyDoneExam?: boolean;
  retryClipMap?: Record<string, { start: number; end: number }>;
  initialPhase?: L1Phase;
  v2Ext?: L1EpisodeV2Ext | null;
}

export interface L1EngineEvent {
  type:
    | 'phase_changed'
    | 'graded'
    | 'trap_labeled'
    | 'session_completed';
  phase?: L1Phase;
  correctCount?: number;
  totalQuestions?: number;
  xpDelta?: number;
  matched?: boolean;
}

export interface L1TransitionResult {
  state: L1SessionState;
  events: L1EngineEvent[];
}

export const CHOICE_QUESTION_TYPES: ReadonlySet<ListeningQType> = new Set<ListeningQType>([
  'mcq_single',
  'mcq_multi',
  'matching',
  'map_labelling',
  'diagram_labelling',
]);

export const COMPLETION_QUESTION_TYPES: ReadonlySet<ListeningQType> = new Set<ListeningQType>([
  'form_completion',
  'note_completion',
  'table_completion',
  'flowchart_completion',
  'sentence_completion',
  'summary_completion',
  'short_answer',
]);

/**
 * Derive difficulty & audio rules from mode and level (docs/games/L1-TRAP-DETECTOR.md §4.1 & §5).
 */
export function getL1DifficultyConfig(mode: L1Mode, level = 3): L1DifficultyConfig {
  const clampedLevel = Math.max(1, Math.min(10, Math.round(level)));

  if (mode === 'exam') {
    return {
      level: clampedLevel,
      mode: 'exam',
      defaultRate: 1,
      showSignposts: false,
      allowPause: false,
      allowRewind: false,
      allowSeek: false,
      allowRateChange: false,
      allowPredictions: false,
      examLocked: true,
      previewSec: 30,
      reviewSec: 30,
      countsForBand: true,
      accentTierVi: 'Thi chuẩn đa giọng (UK/US/AU/NZ)',
      targetWpmLabel: '160–185 wpm · 1 lượt phát',
    };
  }

  // Training levels (20-DANH-MUC-GAME.md §3.7 Ladder giọng × tốc độ)
  if (clampedLevel <= 2) {
    return {
      level: clampedLevel,
      mode: 'training',
      defaultRate: 0.9,
      showSignposts: true,
      allowPause: true,
      allowRewind: true,
      allowSeek: true,
      allowRateChange: true,
      allowPredictions: true,
      examLocked: false,
      previewSec: 30,
      reviewSec: 0,
      countsForBand: false,
      accentTierVi: 'L1–3 · Giọng Anh chuẩn (RP)',
      targetWpmLabel: '140 wpm · có tín hiệu',
    };
  }
  if (clampedLevel <= 4) {
    return {
      level: clampedLevel,
      mode: 'training',
      defaultRate: 1,
      showSignposts: true,
      allowPause: true,
      allowRewind: true,
      allowSeek: true,
      allowRateChange: true,
      allowPredictions: true,
      examLocked: false,
      previewSec: 30,
      reviewSec: 0,
      countsForBand: false,
      accentTierVi: clampedLevel === 3 ? 'L1–3 · Giọng Anh chuẩn (RP)' : 'L4–6 · +Bắc Anh / Úc',
      targetWpmLabel: clampedLevel === 3 ? '140 wpm · có tín hiệu' : '150–160 wpm · tua giới hạn',
    };
  }
  if (clampedLevel <= 6) {
    return {
      level: clampedLevel,
      mode: 'training',
      defaultRate: 1,
      showSignposts: false,
      allowPause: true,
      allowRewind: true,
      allowSeek: true,
      allowRateChange: true,
      allowPredictions: true,
      examLocked: false,
      previewSec: 30,
      reviewSec: 0,
      countsForBand: false,
      accentTierVi: 'L4–6 · +Bắc Anh / Úc',
      targetWpmLabel: '150–160 wpm · tua giới hạn',
    };
  }
  if (clampedLevel <= 8) {
    return {
      level: clampedLevel,
      mode: 'training',
      defaultRate: 1,
      showSignposts: false,
      allowPause: false,
      allowRewind: false,
      allowSeek: false,
      allowRateChange: true,
      allowPredictions: true,
      examLocked: false,
      previewSec: 30,
      reviewSec: 0,
      countsForBand: false,
      accentTierVi: 'L7–8 · Scotland / New Zealand',
      targetWpmLabel: '170 wpm · không tín hiệu, không tua',
    };
  }
  // Level 9-10: exam-like training (no pause/seek, still no band)
  return {
    level: clampedLevel,
    mode: 'training',
    defaultRate: 1,
    showSignposts: false,
    allowPause: false,
    allowRewind: false,
    allowSeek: false,
    allowRateChange: false,
    allowPredictions: false,
    examLocked: true,
    previewSec: 30,
    reviewSec: 0,
    countsForBand: false,
    accentTierVi: 'L9–10 · 2 người nói chồng · Part 3 MCQ nhiều đáp án',
    targetWpmLabel: '180–190 wpm · khóa tua/dừng',
  };
}

export function flattenEpisodeQuestions(
  episode: ListeningEpisode,
): FlattenedListeningQuestion[] {
  const out: FlattenedListeningQuestion[] = [];
  episode.questionGroups.forEach((group, groupIndex) => {
    group.questions.forEach((question, questionIndexInGroup) => {
      out.push({ group, question, groupIndex, questionIndexInGroup });
    });
  });
  return out;
}

/**
 * Resolve script line timestamps. If an episode's audio has not been rendered yet
 * (all script `end === 0`), deterministically estimate proportional line timings
 * across `episode.audio.durationSec` so Waveform, Debrief clips, and simulated mode work cleanly.
 */
export function resolveScriptTimings(
  episode: ListeningEpisode,
): Record<string, { start: number; end: number }> {
  const hasRealTimings = episode.script.some((line) => line.end > line.start);
  const map: Record<string, { start: number; end: number }> = {};

  if (hasRealTimings) {
    for (const line of episode.script) {
      map[line.lineId] = { start: line.start, end: line.end };
    }
    return map;
  }

  const totalDur = episode.audio.durationSec > 0 ? episode.audio.durationSec : 180;
  const weights = episode.script.map((line) =>
    Math.max(4, line.text.trim().split(/\s+/).filter(Boolean).length),
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

  let cursor = 0;
  episode.script.forEach((line, idx) => {
    const span = (weights[idx] / totalWeight) * totalDur;
    const start = Number(cursor.toFixed(2));
    const end = Number(Math.min(totalDur, cursor + span).toFixed(2));
    map[line.lineId] = { start, end };
    cursor += span;
  });

  return map;
}

export function resolveClipRange(
  raw: { lineId: string; start: number; end: number },
  lineTimings: Readonly<Record<string, { start: number; end: number }>>,
): ResolvedTimestampRange {
  if (raw.end > raw.start) {
    return { lineId: raw.lineId, start: raw.start, end: raw.end };
  }
  const line = lineTimings[raw.lineId];
  if (line && line.end > line.start) {
    return { lineId: raw.lineId, start: line.start, end: line.end };
  }
  return { lineId: raw.lineId, start: Math.max(0, raw.start), end: Math.max(raw.start + 5, raw.end) };
}

/**
 * Parse inline MCQ options if a question prompt embeds "A. ... \n B. ..." lines,
 * otherwise fall back to `group.options`.
 */
export function extractQuestionOptions(
  question: ListeningQuestion,
  group: ListeningQuestionGroup,
): { stem: string; options: Array<{ key: string; text: string }> } {
  const lines = question.prompt.split('\n').map((l) => l.trim()).filter(Boolean);
  const inlineOptions: Array<{ key: string; text: string }> = [];
  const stemLines: string[] = [];

  for (const line of lines) {
    const match = line.match(/^([A-I])[.)]\s+(.+)$/);
    if (match) {
      inlineOptions.push({ key: match[1].toUpperCase(), text: match[2].trim() });
    } else {
      stemLines.push(line);
    }
  }

  if (inlineOptions.length >= 2) {
    return {
      stem: stemLines.join(' ') || question.prompt,
      options: inlineOptions,
    };
  }

  return {
    stem: question.prompt,
    options: (group.options ?? []).map((o) => ({
      key: o.key.toUpperCase(),
      text: o.text,
    })),
  };
}

/**
 * Check whether an `mcq_multi` group uses the paired-questions IELTS format
 * (e.g. Q9 and Q10 both sharing `answer.keys: ['B', 'E']`).
 */
export function isPairedMcqMultiGroup(group: ListeningQuestionGroup): boolean {
  if (group.type !== 'mcq_multi' || group.questions.length < 2) return false;
  const firstKeys = (group.questions[0].answer.keys ?? group.questions[0].answer.accepted)
    .map((k) => k.trim().toUpperCase())
    .sort()
    .join(',');
  if (!firstKeys) return false;
  return group.questions.every((q) => {
    const k = (q.answer.keys ?? q.answer.accepted)
      .map((x) => x.trim().toUpperCase())
      .sort()
      .join(',');
    return k === firstKeys;
  });
}

export function createL1Session(
  episode: ListeningEpisode,
  options: CreateL1SessionOptions = {},
): L1SessionState {
  const isRetry = options.isRetry === true;
  const alreadyDoneExam = options.alreadyDoneExam === true;
  const mode: L1Mode = isRetry ? 'training' : (options.mode ?? 'training');
  const level = options.level ?? episode.difficulty;
  const baseConfig = getL1DifficultyConfig(mode, level);
  const config: L1DifficultyConfig = {
    ...baseConfig,
    countsForBand: baseConfig.countsForBand && !isRetry && !alreadyDoneExam,
    ...(isRetry
      ? {
          allowPause: true,
          allowRewind: true,
          allowSeek: true,
          allowRateChange: true,
          examLocked: false,
          reviewSec: 0,
        }
      : {}),
  };
  const flat = flattenEpisodeQuestions(episode);
  const startedAt = options.nowMs ?? Date.now();

  return {
    episode,
    v2Ext: options.v2Ext ?? null,
    mode,
    level: config.level,
    config,
    phase: options.initialPhase ?? 'preview',
    startedAt,
    gradedAt: null,
    endedAt: null,
    predictions: {},
    paraphrasePredictions: {},
    predictionResults: {},
    paraphrasePredictionResults: {},
    predictionMatchedCount: 0,
    predictionTotalCount: 0,
    predictionXp: 0,
    answers: {},
    flaggedQids: [],
    currentQid: flat[0]?.question.qid ?? '',
    results: [],
    selfTrapLabels: {},
    correctCount: 0,
    totalQuestions: flat.length,
    baseXp: 0,
    bonusXp: 0,
    debriefXp: 0,
    totalXp: 0,
    isRetry,
    alreadyDoneExam,
    retryClipMap: options.retryClipMap ?? {},
  };
}

/**
 * Tạo phiên ôn lại CHỈ gồm các câu sai của phiên trước (L1-08):
 * - Chỉ giữ câu sai và nhóm chứa chúng (kèm khoảng audio primaryTrapClip ∪ evidence).
 * - Chế độ luyện, 0 XP, 0 bandEvidence, vào thẳng pha `listening` để nghe từng đoạn.
 */
/** G4 (01-GAME.md): phiên ôn câu sai tối đa 5 câu, 0 XP, 0 FSRS. */
export const L1_RETRY_MAX_QUESTIONS = 5;

export function createL1RetrySession(
  previous: L1SessionState,
  nowMs = Date.now(),
): L1SessionState {
  const wrongResults = previous.results.filter((r) => !r.correct).slice(0, L1_RETRY_MAX_QUESTIONS);
  if (wrongResults.length === 0) {
    return createL1Session(previous.episode, {
      mode: 'training',
      level: previous.level,
      nowMs,
      isRetry: true,
      initialPhase: 'listening',
    });
  }
  const wrongQids = new Set(wrongResults.map((r) => r.qid));
  const retryClipMap: Record<string, { start: number; end: number }> = {};
  for (const r of wrongResults) {
    const start = r.primaryTrapClip
      ? Math.min(r.primaryTrapClip.start, r.evidence.start)
      : r.evidence.start;
    const end = r.primaryTrapClip
      ? Math.max(r.primaryTrapClip.end, r.evidence.end)
      : r.evidence.end;
    retryClipMap[r.qid] = { start, end };
  }

  const filteredGroups: ListeningQuestionGroup[] = [];
  for (const group of previous.episode.questionGroups) {
    // Paired mcq_multi cần giữ nguyên cả nhóm nếu có bất kỳ câu nào trong cặp bị sai
    if (isPairedMcqMultiGroup(group)) {
      if (group.questions.some((q) => wrongQids.has(q.qid))) {
        filteredGroups.push(group);
      }
      continue;
    }
    const keptQuestions = group.questions.filter((q) => wrongQids.has(q.qid));
    if (keptQuestions.length === 0) continue;
    const keptQidSet = new Set(keptQuestions.map((q) => q.qid));
    filteredGroups.push({
      ...group,
      questions: keptQuestions,
      template: group.template
        ? {
            ...group.template,
            rows: group.template.rows.filter(
              (row) => !row.blankQid || keptQidSet.has(row.blankQid),
            ),
          }
        : undefined,
    });
  }

  const filteredEpisode: ListeningEpisode = {
    ...previous.episode,
    questionGroups: filteredGroups.length > 0 ? filteredGroups : previous.episode.questionGroups,
  };

  return createL1Session(filteredEpisode, {
    mode: 'training',
    level: previous.level,
    nowMs,
    isRetry: true,
    retryClipMap,
    initialPhase: 'listening',
  });
}

export function setPrediction(
  state: L1SessionState,
  qid: string,
  prediction: PredictionType | null,
): L1SessionState {
  if (state.phase !== 'preview' || !state.config.allowPredictions) {
    return state;
  }
  const next = { ...state.predictions };
  if (prediction === null) {
    delete next[qid];
  } else {
    next[qid] = prediction;
  }
  return { ...state, predictions: next };
}

/**
 * R6 D3: Dự đoán câu nói paraphrase (1 trong 3 câu) cho câu hỏi MCQ ở pha Preview.
 */
export function setParaphrasePrediction(
  state: L1SessionState,
  qid: string,
  optionKey: string | null,
): L1SessionState {
  if (state.phase !== 'preview' || !state.config.allowPredictions) {
    return state;
  }
  const next = { ...state.paraphrasePredictions };
  if (optionKey === null) {
    delete next[qid];
  } else {
    next[qid] = optionKey;
  }
  return { ...state, paraphrasePredictions: next };
}

function deterministicHash(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Trả về đúng 3 phương án dự đoán câu nói tương ứng (`optionParaphrases[3]`) cho câu MCQ ở pha Preview.
 * Xáo trộn xác định theo `qid` để đáp án đúng không bao giờ luôn đứng vị trí đầu tiên và không lộ chữ cái đáp án.
 */
export function getQuestionParaphraseChoices(
  question: ListeningQuestion,
  group: ListeningQuestionGroup,
  v2Ext: L1EpisodeV2Ext | null | undefined,
): L1ParaphrasePredictionChoice[] {
  const rawList: L1OptionParaphraseChoice[] =
    v2Ext?.questions?.[question.qid]?.optionParaphrases ?? [];

  let choices: L1ParaphrasePredictionChoice[];
  if (rawList.length >= 3) {
    choices = rawList.slice(0, 3).map((item, idx) => ({
      optionKey: item.optionKey || `OPT_${idx}`,
      spokenPhrase: item.scriptPhrase || item.optionPhrase,
      noteVi: item.noteVi,
      isCorrect: item.optionKey === 'KEY',
    }));
  } else {
    // Fallback tạo 3 câu dự đoán paraphrase sạch cho fixture/bài chưa có ext
    const { stem } = extractQuestionOptions(question, group);
    const shortStem = stem.split(/\s+/).slice(0, 7).join(' ');
    choices = [
      {
        optionKey: 'KEY',
        spokenPhrase: `Diễn đạt đồng nghĩa chốt ý cuối cùng cho "${shortStem}..."`,
        noteVi: 'Người nói thường chốt đáp án bằng từ đồng nghĩa sau tín hiệu nhấn mạnh.',
        isCorrect: true,
      },
      {
        optionKey: 'TRAP_A',
        spokenPhrase: 'Lặp nguyên từ khóa ở câu hỏi rồi tự sửa bằng "actually / instead"',
        noteVi: 'Bẫy từ khóa mồi xuất hiện trước rồi bị phủ định ngay sau đó.',
        isCorrect: false,
      },
      {
        optionKey: 'TRAP_B',
        spokenPhrase: 'Ý kiến cũ (previously / used to) hoặc chỉ 1 người đề xuất rồi bị gạt bỏ',
        noteVi: 'Bẫy mốc thời gian cũ hoặc chưa đạt đồng thuận 2 người nói.',
        isCorrect: false,
      },
    ];
  }

  // Xáo trộn xác định theo qid (không đổi vị trí giữa các lần render)
  const h = deterministicHash(question.qid);
  const offset = h % choices.length;
  return [...choices.slice(offset), ...choices.slice(0, offset)];
}

export function startListeningPhase(state: L1SessionState): L1TransitionResult {
  if (state.phase !== 'preview') {
    return { state, events: [] };
  }
  const next: L1SessionState = { ...state, phase: 'listening' };
  return {
    state: next,
    events: [{ type: 'phase_changed', phase: 'listening' }],
  };
}

export function setAnswer(
  state: L1SessionState,
  qid: string,
  value: string,
): L1SessionState {
  if (state.phase !== 'listening' && state.phase !== 'review') {
    return state;
  }
  return {
    ...state,
    answers: {
      ...state.answers,
      [qid]: value,
    },
  };
}

/**
 * Toggle an option key for either a paired `mcq_multi` group (distributing selected letters across
 * the group's questions) or a standalone `mcq_multi` question (comma-separated keys).
 */
export function toggleMcqMultiChoice(
  state: L1SessionState,
  groupId: string,
  qid: string,
  optionKey: string,
): L1SessionState {
  if (state.phase !== 'listening' && state.phase !== 'review') {
    return state;
  }
  const group = state.episode.questionGroups.find((g) => g.groupId === groupId);
  if (!group) return state;

  const keyUpper = optionKey.trim().toUpperCase();
  if (!keyUpper) return state;

  if (isPairedMcqMultiGroup(group)) {
    const maxSelect = group.questions.length;
    const currentKeys = Array.from(
      new Set(
        group.questions
          .map((q) => (state.answers[q.qid] ?? '').trim().toUpperCase())
          .filter(Boolean),
      ),
    );

    let nextKeys: string[];
    if (currentKeys.includes(keyUpper)) {
      nextKeys = currentKeys.filter((k) => k !== keyUpper);
    } else if (currentKeys.length < maxSelect) {
      nextKeys = [...currentKeys, keyUpper].sort();
    } else {
      // Cap reached: replace oldest selection or keep capped (strict IELTS max 2)
      return state;
    }

    const nextAnswers = { ...state.answers };
    group.questions.forEach((q, idx) => {
      nextAnswers[q.qid] = nextKeys[idx] ?? '';
    });
    return { ...state, answers: nextAnswers };
  }

  // Standalone single mcq_multi question
  const q = group.questions.find((item) => item.qid === qid);
  const maxSelect = Math.max(1, q?.answer.keys?.length ?? q?.answer.accepted.length ?? 2);
  const existing = (state.answers[qid] ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  let nextKeys: string[];
  if (existing.includes(keyUpper)) {
    nextKeys = existing.filter((k) => k !== keyUpper);
  } else if (existing.length < maxSelect) {
    nextKeys = [...existing, keyUpper].sort();
  } else {
    return state;
  }

  return {
    ...state,
    answers: {
      ...state.answers,
      [qid]: nextKeys.join(','),
    },
  };
}

export function getSelectedMultiKeys(
  state: L1SessionState,
  group: ListeningQuestionGroup,
  qid: string,
): string[] {
  if (isPairedMcqMultiGroup(group)) {
    return Array.from(
      new Set(
        group.questions
          .map((q) => (state.answers[q.qid] ?? '').trim().toUpperCase())
          .filter(Boolean),
      ),
    );
  }
  return (state.answers[qid] ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

export function toggleFlag(state: L1SessionState, qid: string): L1SessionState {
  const exists = state.flaggedQids.includes(qid);
  const flaggedQids = exists
    ? state.flaggedQids.filter((id) => id !== qid)
    : [...state.flaggedQids, qid];
  return { ...state, flaggedQids };
}

export function setCurrentQid(state: L1SessionState, qid: string): L1SessionState {
  return { ...state, currentQid: qid };
}

/**
 * Transition after audio finishes playing:
 * - Exam mode -> `review` phase (30 seconds check window)
 * - Training mode -> directly stays ready to submit or enters `debrief` if `autoGrade` is true
 */
export function finishAudioListening(
  state: L1SessionState,
  options: { autoGradeTraining?: boolean; nowMs?: number } = {},
): L1TransitionResult {
  if (state.phase !== 'listening') {
    return { state, events: [] };
  }
  if (state.config.reviewSec > 0) {
    return {
      state: { ...state, phase: 'review' },
      events: [{ type: 'phase_changed', phase: 'review' }],
    };
  }
  if (options.autoGradeTraining) {
    return submitAndGrade(state, options.nowMs);
  }
  return { state, events: [] };
}

/**
 * Guard early submission per L1-TRAP-DETECTOR.md §11:
 * - Exam: cannot submit before audio ends + 30s review finishes.
 * - Training: can submit early (UI shows confirmation when audio has not ended).
 */
export function canSubmitNow(
  state: L1SessionState,
  audioEnded: boolean,
  reviewRemainingSec = 0,
): { allowed: boolean; needsConfirmation: boolean; reasonVi?: string } {
  if (state.phase !== 'listening' && state.phase !== 'review') {
    return { allowed: false, needsConfirmation: false };
  }
  if (state.mode === 'exam') {
    if (!audioEnded) {
      return {
        allowed: false,
        needsConfirmation: false,
        reasonVi: 'Ở Exam mode, bạn không thể nộp trước khi audio phát xong và hết 30 giây soát bài.',
      };
    }
    if (state.phase === 'review' && reviewRemainingSec > 0) {
      return {
        allowed: false,
        needsConfirmation: false,
        reasonVi: `Còn ${Math.ceil(reviewRemainingSec)} giây soát bài trước khi nộp Exam.`,
      };
    }
    return { allowed: true, needsConfirmation: false };
  }
  return {
    allowed: true,
    needsConfirmation: !audioEnded,
  };
}

/**
 * Active signpost helper (L1-TRAP-DETECTOR.md §5 & §10):
 * Highlights the upcoming/current question within ±10s of evidence.start ONLY in Training Lv 1–4.
 * ALWAYS returns null in Exam mode or Lv ≥ 5 (never leaks answers).
 */
export function getActiveSignpostQid(
  state: L1SessionState,
  currentTimeSec: number,
): string | null {
  if (!state.config.showSignposts || state.phase !== 'listening') {
    return null;
  }
  const lineTimings = resolveScriptTimings(state.episode);
  const flat = flattenEpisodeQuestions(state.episode);
  let bestQid: string | null = null;
  let bestDist = Infinity;

  for (const { question } of flat) {
    const ev = resolveClipRange(question.evidence, lineTimings);
    const dist = Math.abs(currentTimeSec - ev.start);
    if (dist <= 10 && dist < bestDist) {
      bestDist = dist;
      bestQid = question.qid;
    }
  }
  return bestQid;
}

function matchesTrapDecoy(userAnswer: string, decoy: string, isChoice: boolean): boolean {
  const cleanUser = userAnswer.trim();
  const cleanDecoy = decoy.trim();
  if (!cleanUser || !cleanDecoy) return false;
  if (isChoice) {
    return scoreMCQ(cleanUser, cleanDecoy).correct;
  }
  return scoreListeningAnswer(cleanUser, [cleanDecoy]).correct;
}

function extractPromptUnit(
  group: ListeningQuestionGroup,
  question: ListeningQuestion,
): string | undefined {
  const row = group.template?.rows.find((r) => r.blankQid === question.qid);
  const sources = [row?.value, row?.suffix, row?.label, question.prompt].filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0,
  );
  for (const s of sources) {
    const cur = s.match(/[£$€¥]/);
    if (cur) return cur[0];
    const paren = s.match(/\((£|\$|€|%|km|kg|cm|mm|m|miles?|pounds?|dollars?|hours?|mins?|minutes?|am|pm|a\.m\.|p\.m\.)\)/i);
    if (paren) return paren[1];
  }
  return undefined;
}

function normalizeForSubstring(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Classify a graded answer into one of the spec's error categories:
 * `none | no_answer | word_limit | spelling | plural | trap:<type> | wrong_content`
 */
export function classifyListeningError(
  userAnswer: string,
  question: ListeningQuestion,
  group: ListeningQuestionGroup,
  scoreResult: { correct: boolean; reason: string },
  scriptByLineId?: ReadonlyMap<string, string>,
): L1ErrorCategory {
  if (scoreResult.correct) return 'none';
  if (!userAnswer.trim() || scoreResult.reason === 'empty') return 'no_answer';

  if (scoreResult.reason === 'word_limit_exceeded') return 'word_limit';
  if (
    scoreResult.reason === 'missing_plural_s' ||
    scoreResult.reason === 'extra_plural_s'
  ) {
    return 'plural';
  }

  const isChoice = CHOICE_QUESTION_TYPES.has(group.type);

  // 1. Check explicit decoy match on any annotated trap BEFORE minor_spelling_error
  // (e.g. "13 March" vs "30 March" or "Bramhall" vs "Bramwell" is a trap decoy, not a random typo)
  for (const trap of question.traps) {
    if (trap.decoy && matchesTrapDecoy(userAnswer, trap.decoy, isChoice)) {
      return `trap:${trap.type}`;
    }
  }

  if (scoreResult.reason === 'minor_spelling_error') return 'spelling';

  // 2. L1-12: Chỉ gán trap:<type> khi bẫy không có decoy nhưng đáp án người học xuất hiện trong dòng bẫy
  const normUser = normalizeForSubstring(userAnswer);
  if (normUser.length >= 2 && scriptByLineId) {
    for (const trap of question.traps) {
      if (trap.decoy) continue;
      const lineText = scriptByLineId.get(trap.lineId);
      if (lineText && normalizeForSubstring(lineText).includes(normUser)) {
        return `trap:${trap.type}`;
      }
    }
  }

  return 'wrong_content';
}

function defaultFeedbackForError(
  errorCategory: L1ErrorCategory,
  accepted: string[],
  scoreFeedbackVi?: string,
): string {
  if (errorCategory === 'none') return 'Chính xác!';
  if (errorCategory === 'no_answer') {
    return `Bạn chưa điền đáp án. Đáp án đúng: "${accepted[0] ?? ''}".`;
  }
  if (scoreFeedbackVi) return scoreFeedbackVi;
  if (errorCategory === 'word_limit') {
    return `Vượt giới hạn từ cho phép. Đáp án đúng: "${accepted[0] ?? ''}".`;
  }
  if (errorCategory === 'plural') {
    return `Lỗi số ít / số nhiều (-s). Đáp án đúng: "${accepted[0] ?? ''}".`;
  }
  if (errorCategory === 'spelling') {
    return `Sai chính tả nhẹ — IELTS chấm sai khi sai chính tả. Đáp án: "${accepted[0] ?? ''}".`;
  }
  if (errorCategory.startsWith('trap:')) {
    const trapKey = errorCategory.slice(5) as ExtendedListeningTrap;
    return `Bạn đã sập bẫy ${LISTENING_TRAP_LABELS_VI[trapKey] ?? trapKey}. Đáp án đúng: "${accepted[0] ?? ''}".`;
  }
  return `Chưa đúng nội dung. Đáp án đúng: "${accepted[0] ?? ''}".`;
}

const NON_PLURAL_S_WORDS = new Set([
  'bus', 'class', 'glass', 'grass', 'pass', 'address', 'yes', 'this', 'his', 'is', 'was', 'us',
  'plus', 'less', 'news', 'physics', 'mathematics', 'economics', 'series', 'species', 'campus',
  'status', 'focus', 'bonus', 'access', 'process', 'progress', 'success', 'business', 'fitness',
  'illness', 'witness', 'tennis', 'paris', 'charles', 'thomas', 'james', 'jones', 'williams',
  'across', 'always', 'sometimes', 'outdoors', 'indoors', 'upstairs', 'downstairs',
]);

const COMMON_ADJECTIVES = new Set([
  'free', 'local', 'main', 'new', 'old', 'large', 'small', 'big', 'cheap', 'expensive', 'quiet',
  'modern', 'annual', 'weekly', 'monthly', 'daily', 'outdoor', 'indoor', 'private', 'public',
  'senior', 'junior', 'off-peak', 'peak', 'full-time', 'part-time', 'extra', 'open', 'closed',
  'safe', 'fast', 'slow', 'high', 'low', 'hot', 'cold', 'warm', 'cool', 'dry', 'wet', 'green',
  'blue', 'red', 'white', 'black', 'dark', 'light', 'heavy', 'clean', 'fresh', 'special',
  'normal', 'regular', 'general', 'central', 'northern', 'southern', 'eastern', 'western',
  'wooden', 'metal', 'plastic', 'digital', 'online', 'flexible', 'mobile', 'direct', 'single',
  'double', 'shared', 'mixed', 'basic', 'standard', 'premium', 'advanced', 'beginner', 'short',
  'long', 'wide', 'narrow', 'deep', 'shallow', 'early', 'late', 'young', 'tall', 'strong',
]);

const NUMBER_WORD_RE = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|percent|pound|pounds|dollar|dollars|euro|euros)\b/i;
const DATE_TIME_RE = /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|am|pm|a\.m\.|p\.m\.|o'clock|morning|afternoon|evening|noon|midnight|weekend|weekday)\b|\b\d{1,2}[:.]\d{2}\b|\b\d{1,2}(?:st|nd|rd|th)\b|\b(?:19|20)\d{2}\b/i;
const PLACE_NAME_RE = /\b(street|st\.?|road|rd\.?|avenue|ave\.?|lane|hall|centre|center|park|hotel|university|college|station|library|museum|hospital|building|square|bridge|river|lake|bay|island|mr|mrs|ms|dr|professor)\b/i;
const ADJ_SUFFIX_RE = /(?:ful|less|ous|ive|able|ible|ern|ary|ory|ic|al)$/i;

/**
 * L1-07: Suy luận các loại đáp án hợp lệ (`PredictionType[]`) từ đáp án thật, bẫy và ngữ cảnh câu hỏi.
 * Một đáp án có thể thuộc nhiều loại tự nhiên (vd "14 March" -> date + number; "students" -> plural + noun).
 */
export function inferExpectedPredictionTypes(
  question: ListeningQuestion,
  group: ListeningQuestionGroup,
): PredictionType[] {
  const types = new Set<PredictionType>();
  const isChoice = CHOICE_QUESTION_TYPES.has(group.type);
  const trapTypes = new Set(question.traps.map((t) => t.type));

  const samples: string[] = [];
  if (isChoice) {
    const { options: opts } = extractQuestionOptions(question, group);
    const keys = new Set(
      (question.answer.keys && question.answer.keys.length > 0
        ? question.answer.keys
        : question.answer.accepted
      ).map((k) => k.trim().toUpperCase()),
    );
    for (const opt of opts) {
      if (keys.has(opt.key.toUpperCase())) {
        samples.push(opt.text);
      }
    }
  }
  for (const acc of question.answer.accepted) {
    if (acc && acc.trim()) samples.push(acc.trim());
  }

  const promptLower = `${group.instructions ?? ''} ${question.prompt}`.toLowerCase();

  if (trapTypes.has('distractor_number')) types.add('number');
  if (trapTypes.has('plural_singular')) types.add('plural');
  if (trapTypes.has('spelling_out') || trapTypes.has('double_letter')) types.add('name');

  for (const raw of samples) {
    const text = raw.trim();
    if (!text) continue;
    const lower = text.toLowerCase();
    const words = text.split(/[\s/]+/).filter(Boolean);

    if (/\d/.test(text) || NUMBER_WORD_RE.test(lower) || /[£$€¥%]/.test(text)) {
      types.add('number');
    }

    if (DATE_TIME_RE.test(lower)) {
      types.add('date');
    }

    // Tên riêng / địa danh: viết hoa chữ cái đầu (không phải câu MCQ toàn chữ cái đơn) hoặc từ chỉ địa điểm
    const hasProperCase =
      words.length > 0 &&
      words.some((w) => /^[A-Z][a-z]{1,}$/.test(w)) &&
      !/^[A-Z]$/.test(text);
    if (
      hasProperCase ||
      PLACE_NAME_RE.test(lower) ||
      /\b(name|surname|address|street|road|city|town|country|location|venue|building|hotel|street)\b/.test(promptLower)
    ) {
      types.add('name');
    }

    // Số nhiều (-s)
    const lastWord = words[words.length - 1]?.replace(/[^a-z]/gi, '').toLowerCase() ?? '';
    if (
      lastWord.length >= 3 &&
      lastWord.endsWith('s') &&
      !lastWord.endsWith('ss') &&
      !NON_PLURAL_S_WORDS.has(lastWord)
    ) {
      types.add('plural');
    }

    // Tính từ
    const cleanedSingle = lower.replace(/[^a-z-]/g, '');
    if (
      COMMON_ADJECTIVES.has(cleanedSingle) ||
      (words.length <= 2 &&
        words.some((w) => {
          const cw = w.replace(/[^a-z-]/gi, '').toLowerCase();
          return COMMON_ADJECTIVES.has(cw) || (cw.length >= 5 && ADJ_SUFFIX_RE.test(cw));
        }))
    ) {
      types.add('adjective');
    }

    // Danh từ: chỉ cộng thêm khi đáp án không thuần số, ngày/giờ, tính từ đơn hay tên riêng thuần
    const hasAlphaWord = /[a-z]{2,}/i.test(text);
    const isPureNumber = /^[\d.,:\s£$€¥%-]+$/.test(text);
    const isAlreadyTypedNonNoun =
      (words.length <= 1 &&
        (types.has('number') || types.has('date') || types.has('adjective') || hasProperCase)) ||
      (types.has('date') && !types.has('plural')) ||
      (words.length <= 2 && hasProperCase && !types.has('plural'));
    if (hasAlphaWord && !isPureNumber && !isAlreadyTypedNonNoun) {
      types.add('noun');
    }
  }

  if (/\b(date|day|time|month|year|when|schedule|deadline)\b/.test(promptLower) && types.has('number')) {
    types.add('date');
  }

  if (types.size === 0) {
    types.add('noun');
  }

  return Array.from(types);
}

/**
 * L1-07 + R6 D3: Chấm toàn bộ dự đoán loại đáp án (completion) và dự đoán paraphrase (MCQ)
 * người học đã chọn ở pha Preview. Mỗi dự đoán khớp cộng +2 XP (0 XP ở chế độ Exam hoặc phiên Retry).
 */
export function gradePredictions(state: L1SessionState): {
  predictionResults: Record<string, PredictionGradeRecord>;
  paraphrasePredictionResults: Record<string, ParaphrasePredictionGradeRecord>;
  predictionMatchedCount: number;
  predictionTotalCount: number;
  predictionXp: number;
} {
  const predictionResults: Record<string, PredictionGradeRecord> = {};
  const paraphrasePredictionResults: Record<string, ParaphrasePredictionGradeRecord> = {};
  let predictionMatchedCount = 0;
  let predictionTotalCount = 0;
  let predictionXp = 0;

  const canAwardXp = state.mode === 'training' && !state.isRetry;
  const flat = flattenEpisodeQuestions(state.episode);
  const byQid = new Map(flat.map((f) => [f.question.qid, f]));

  for (const [qid, predicted] of Object.entries(state.predictions)) {
    const entry = byQid.get(qid);
    if (!entry) continue;
    const expectedTypes = inferExpectedPredictionTypes(entry.question, entry.group);
    const matched = expectedTypes.includes(predicted);
    const xpAwarded = canAwardXp && matched ? L1_PREDICTION_XP : 0;

    predictionResults[qid] = {
      predicted,
      expectedTypes,
      matched,
      xpAwarded,
    };
    predictionTotalCount += 1;
    if (matched) predictionMatchedCount += 1;
    predictionXp += xpAwarded;
  }

  for (const [qid, chosenKey] of Object.entries(state.paraphrasePredictions)) {
    const entry = byQid.get(qid);
    if (!entry) continue;
    const choices = getQuestionParaphraseChoices(entry.question, entry.group, state.v2Ext);
    const expectedChoice = choices.find((c) => c.isCorrect);
    const expectedKey = expectedChoice?.optionKey ?? 'KEY';
    const matched = chosenKey === expectedKey;
    const xpAwarded = canAwardXp && matched ? L1_PREDICTION_XP : 0;

    paraphrasePredictionResults[qid] = {
      chosenKey,
      expectedKey,
      matched,
      xpAwarded,
    };
    predictionTotalCount += 1;
    if (matched) predictionMatchedCount += 1;
    predictionXp += xpAwarded;
  }

  return {
    predictionResults,
    paraphrasePredictionResults,
    predictionMatchedCount,
    predictionTotalCount,
    predictionXp,
  };
}

function computeBaseAndBonusXp(
  mode: L1Mode,
  correctCount: number,
  _totalQuestions: number,
  isRetry = false,
): { baseXp: number; bonusXp: number } {
  // SR-24 / B7 / 01 §5: Exam và phiên ôn câu sai (retry) luôn thưởng 0 XP (chỉ tính Band cho Exam)
  if (isRetry || mode === 'exam') {
    return { baseXp: 0, bonusXp: 0 };
  }
  return { baseXp: correctCount * 10, bonusXp: 0 };
}

function resolveMergedTrapTypes(
  question: ListeningQuestion,
  v2Ext: L1EpisodeV2Ext | null,
): ExtendedListeningTrap[] {
  const set = new Set<ExtendedListeningTrap>(question.traps.map((t) => t.type));
  const v2Trap = v2Ext?.questions?.[question.qid]?.trapType;
  if (isExtendedListeningTrap(v2Trap)) {
    set.add(v2Trap);
  }
  return Array.from(set);
}

/**
 * Dựng dữ liệu Giải thích 4 phần (`RichAnswerExplanation`) cho `ExplanationV2Card` trong Debrief L1.
 */
export function buildListeningExplanationV2(
  question: ListeningQuestion,
  evidence: ResolvedTimestampRange,
  episode: ListeningEpisode,
  v2Ext: L1EpisodeV2Ext | null,
  mergedTraps: readonly ExtendedListeningTrap[],
): RichAnswerExplanation {
  const qExt = v2Ext?.questions?.[question.qid];
  if (qExt?.explanationV2) {
    return qExt.explanationV2;
  }

  const evLine = episode.script.find((l) => l.lineId === evidence.lineId);
  const firstTrap = question.traps[0];
  const primaryTrapType = mergedTraps[0];

  return {
    preScanHintVi: primaryTrapType
      ? `Chú ý tín hiệu bẫy ${LISTENING_TRAP_LABELS_VI[primaryTrapType]} trước khi chốt đáp án câu ${question.number}.`
      : `Bám từ khóa neo của câu ${question.number} và kiểm tra đúng giới hạn từ.`,
    evidenceSpan: {
      paragraphId: evidence.lineId,
      start: Math.round(evidence.start),
      end: Math.round(evidence.end),
      quote: evLine?.text ?? '',
    },
    paraphrasePair:
      evLine && question.answer.accepted[0]
        ? {
            questionPhrase: question.prompt.split('\n')[0].slice(0, 72),
            passagePhrase: question.answer.accepted[0],
            noteVi: firstTrap?.explanationVi ?? `Câu bằng chứng tại dòng ${evidence.lineId}.`,
          }
        : undefined,
    distractorNotes: question.traps.map((t) => ({
      optionKey: t.decoy || 'Bẫy nghe',
      trapCode: LISTENING_TRAP_LABELS_VI[t.type] ?? t.type,
      whyWrongVi: t.explanationVi,
    })),
  };
}

/**
 * Grade all questions in the episode using `scoreListeningAnswer` (completions) and
 * `scoreMCQ` (choice / matching / map labelling), classify errors, compute XP,
 * and transition to `debrief`.
 */
export function submitAndGrade(
  state: L1SessionState,
  nowMs = Date.now(),
): L1TransitionResult {
  if (state.phase === 'debrief' || state.phase === 'recap') {
    return { state, events: [] };
  }

  const lineTimings = resolveScriptTimings(state.episode);
  const scriptByLineId = new Map(state.episode.script.map((l) => [l.lineId, l.text]));
  const results: GradedListeningQuestion[] = [];

  for (const group of state.episode.questionGroups) {
    if (isPairedMcqMultiGroup(group)) {
      // Paired IELTS Choose TWO/THREE: order does not matter; each distinct matching key = 1 point
      const expectedKeys = Array.from(
        new Set(
          (group.questions[0].answer.keys ?? group.questions[0].answer.accepted).map((k) =>
            k.trim().toUpperCase(),
          ),
        ),
      );
      const selectedKeys = Array.from(
        new Set(
          group.questions
            .map((q) => (state.answers[q.qid] ?? '').trim().toUpperCase())
            .filter(Boolean),
        ),
      );
      const matchedKeys = selectedKeys.filter((k) => expectedKeys.includes(k));
      const wrongKeys = selectedKeys.filter((k) => !expectedKeys.includes(k));
      const missingExpected = expectedKeys.filter((k) => !matchedKeys.includes(k));

      group.questions.forEach((question, idx) => {
        const isHit = idx < matchedKeys.length;
        const assignedUserKey = isHit
          ? matchedKeys[idx]
          : wrongKeys[idx - matchedKeys.length] ?? '';
        const expectedDisplay = isHit
          ? matchedKeys[idx]
          : missingExpected[idx - matchedKeys.length] ?? expectedKeys.join(', ');

        const scoreLike = {
          correct: isHit,
          reason: isHit ? 'exact' : assignedUserKey ? 'wrong_answer' : 'empty',
        };
        const errorCategory = classifyListeningError(
          assignedUserKey,
          question,
          group,
          scoreLike,
          scriptByLineId,
        );
        const primaryTrap = question.traps[0] ?? null;
        const mergedTraps = resolveMergedTrapTypes(question, state.v2Ext);
        const resolvedEvidence = resolveClipRange(question.evidence, lineTimings);

        results.push({
          qid: question.qid,
          number: question.number,
          groupId: group.groupId,
          qType: group.type,
          prompt: question.prompt,
          userAnswer: assignedUserKey,
          acceptedAnswers: [expectedDisplay],
          correct: isHit,
          errorCategory,
          primaryTrap: mergedTraps[0] ?? null,
          trapTypes: mergedTraps,
          explanationVi: primaryTrap?.explanationVi ?? '',
          feedbackVi: defaultFeedbackForError(errorCategory, expectedKeys),
          evidence: resolvedEvidence,
          primaryTrapClip: primaryTrap ? resolveClipRange(primaryTrap, lineTimings) : null,
          explanationV2: buildListeningExplanationV2(
            question,
            resolvedEvidence,
            state.episode,
            state.v2Ext,
            mergedTraps,
          ),
        });
      });
      continue;
    }

    for (const question of group.questions) {
      const userAnswer = state.answers[question.qid] ?? '';
      const isChoice = CHOICE_QUESTION_TYPES.has(group.type);
      const acceptedAnswers =
        isChoice && question.answer.keys && question.answer.keys.length > 0
          ? question.answer.keys
          : question.answer.accepted;

      let scoreResult: { correct: boolean; reason: string; feedbackVi?: string };

      if (isChoice) {
        const expected =
          question.answer.keys && question.answer.keys.length > 0
            ? question.answer.keys
            : question.answer.accepted;
        const mcqRes = scoreMCQ(userAnswer, expected);
        scoreResult = mcqRes;
      } else {
        const promptUnit = extractPromptUnit(group, question);
        const listeningRes: ListeningScoreResult = scoreListeningAnswer(
          userAnswer,
          question.answer.accepted,
          { wordLimit: group.wordLimit ?? group.instructions, promptUnit },
        );
        scoreResult = listeningRes;
      }

      const errorCategory = classifyListeningError(
        userAnswer,
        question,
        group,
        scoreResult,
        scriptByLineId,
      );
      const primaryTrap = question.traps[0] ?? null;
      const mergedTraps = resolveMergedTrapTypes(question, state.v2Ext);
      const resolvedEvidence = resolveClipRange(question.evidence, lineTimings);

      results.push({
        qid: question.qid,
        number: question.number,
        groupId: group.groupId,
        qType: group.type,
        prompt: question.prompt,
        userAnswer: userAnswer.trim(),
        acceptedAnswers: [...acceptedAnswers],
        correct: scoreResult.correct,
        errorCategory,
        primaryTrap: mergedTraps[0] ?? null,
        trapTypes: mergedTraps,
        explanationVi: primaryTrap?.explanationVi ?? '',
        feedbackVi: defaultFeedbackForError(
          errorCategory,
          acceptedAnswers,
          scoreResult.feedbackVi,
        ),
        evidence: resolvedEvidence,
        primaryTrapClip: primaryTrap ? resolveClipRange(primaryTrap, lineTimings) : null,
        explanationV2: buildListeningExplanationV2(
          question,
          resolvedEvidence,
          state.episode,
          state.v2Ext,
          mergedTraps,
        ),
      });
    }
  }

  const correctCount = results.filter((r) => r.correct).length;
  const totalQuestions = results.length;
  const { baseXp, bonusXp } = computeBaseAndBonusXp(
    state.mode,
    correctCount,
    totalQuestions,
    state.isRetry,
  );
  const {
    predictionResults,
    paraphrasePredictionResults,
    predictionMatchedCount,
    predictionTotalCount,
    predictionXp,
  } = gradePredictions(state);
  const totalXp = state.isRetry ? 0 : baseXp + bonusXp + predictionXp + state.debriefXp;

  const nextState: L1SessionState = {
    ...state,
    phase: 'debrief',
    gradedAt: nowMs,
    results,
    predictionResults,
    paraphrasePredictionResults,
    predictionMatchedCount,
    predictionTotalCount,
    predictionXp,
    correctCount,
    totalQuestions,
    baseXp,
    bonusXp,
    totalXp,
  };

  return {
    state: nextState,
    events: [
      {
        type: 'graded',
        phase: 'debrief',
        correctCount,
        totalQuestions,
        xpDelta: state.isRetry ? 0 : baseXp + bonusXp + predictionXp,
      },
    ],
  };
}

/**
 * Metacognition step in Debrief: learner selects which trap caught them.
 * Awards +5 XP once per question when matched (no penalty for mismatch).
 */
export function submitTrapLabel(
  state: L1SessionState,
  qid: string,
  chosenTrap: ExtendedListeningTrap,
): L1TransitionResult {
  if (state.phase !== 'debrief') {
    return { state, events: [] };
  }

  const graded = state.results.find((r) => r.qid === qid);
  if (!graded || graded.correct) {
    return { state, events: [] };
  }

  // Already labeled once -> keep immutable so XP cannot be farmed by re-clicking
  if (state.selfTrapLabels[qid]) {
    return { state, events: [] };
  }

  const expected = graded.trapTypes;
  const matched = expected.includes(chosenTrap);
  // SR-24 / B7 / L1-08: Exam và phiên retry luôn 0 XP kể cả khi gắn nhãn bẫy đúng ở Debrief
  const xpAwarded = !state.isRetry && state.mode !== 'exam' && matched ? 5 : 0;

  const nextLabels: Record<string, SelfTrapLabelRecord> = {
    ...state.selfTrapLabels,
    [qid]: {
      chosen: chosenTrap,
      expected: [...expected],
      matched,
      xpAwarded,
    },
  };

  const nextDebriefXp = state.debriefXp + xpAwarded;
  const nextState: L1SessionState = {
    ...state,
    selfTrapLabels: nextLabels,
    debriefXp: nextDebriefXp,
    totalXp:
      state.isRetry || state.mode === 'exam'
        ? 0
        : state.baseXp + state.bonusXp + state.predictionXp + nextDebriefXp,
  };

  return {
    state: nextState,
    events: [
      {
        type: 'trap_labeled',
        matched,
        xpDelta: xpAwarded,
      },
    ],
  };
}

export function finishDebrief(
  state: L1SessionState,
  nowMs = Date.now(),
): L1TransitionResult {
  if (state.phase !== 'debrief') {
    return { state, events: [] };
  }
  const nextState: L1SessionState = {
    ...state,
    phase: 'recap',
    endedAt: nowMs,
  };
  return {
    state: nextState,
    events: [
      {
        type: 'session_completed',
        phase: 'recap',
        correctCount: nextState.correctCount,
        totalQuestions: nextState.totalQuestions,
        xpDelta: 0,
      },
    ],
  };
}

/**
 * Build a concrete Vietnamese win statement per L1-TRAP-DETECTOR.md §7.
 */
export function buildL1WinStatement(state: L1SessionState): string {
  const { correctCount, totalQuestions, results, episode } = state;
  const trappedQs = results.filter((r) => r.trapTypes.length > 0);
  const trapsDodged = trappedQs.filter((r) => r.correct).length;

  if (totalQuestions > 0 && correctCount === totalQuestions) {
    return `Hoàn hảo ${correctCount}/${totalQuestions} ở Part ${episode.part} — vượt qua toàn bộ ${trappedQs.length} bẫy!`;
  }

  if (trappedQs.length > 0) {
    const byType = new Map<ExtendedListeningTrap, { dodged: number; total: number }>();
    for (const r of trappedQs) {
      const t = r.trapTypes[0];
      const entry = byType.get(t) ?? { dodged: 0, total: 0 };
      entry.total += 1;
      if (r.correct) entry.dodged += 1;
      byType.set(t, entry);
    }
    const breakdown = Array.from(byType.entries())
      .slice(0, 3)
      .map(([t, v]) => `${LISTENING_TRAP_LABELS_VI[t] ?? t} ${v.dodged}/${v.total}`)
      .join(', ');
    return `Bắt được ${trapsDodged}/${trappedQs.length} bẫy (${breakdown}).`;
  }

  return `Hoàn thành Part ${episode.part} với ${correctCount}/${totalQuestions} câu đúng.`;
}

/**
 * Tách minh bạch nhãn thưởng ngoài baseXp cho RecapScreen chuẩn T3-A (03-ANIMATION §3 dòng 16).
 */
export function buildL1BonusLabel(state: L1SessionState): string | undefined {
  if (state.isRetry || state.mode === 'exam') return undefined;
  const parts: string[] = [];
  if (state.predictionXp > 0) {
    parts.push(
      `${state.predictionXp} XP dự đoán (${state.predictionMatchedCount}/${state.predictionTotalCount})`,
    );
  }
  if (state.debriefXp > 0) {
    parts.push(`${state.debriefXp} XP gắn nhãn bẫy`);
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/**
 * Câu thoại thật của Lexi trên màn Recap L1 (≤ 12 từ, giọng khích lệ — J10, 08 §7).
 */
export function buildL1MascotSay(state: L1SessionState): string {
  const trappedQs = state.results.filter((r) => r.trapTypes.length > 0);
  const trapsDodged = trappedQs.filter((r) => r.correct).length;
  const acc = state.totalQuestions > 0 ? state.correctCount / state.totalQuestions : 0;

  if (state.totalQuestions > 0 && state.correctCount === state.totalQuestions) {
    if (state.predictionTotalCount > 0) {
      return `Né trọn ${trapsDodged}/${trappedQs.length} bẫy, đoán đúng ${state.predictionMatchedCount}/${state.predictionTotalCount} câu!`;
    }
    return `Né trọn ${trapsDodged}/${trappedQs.length} bẫy Part ${state.episode.part}!`;
  }
  if (acc < 0.5) {
    if (state.predictionMatchedCount > 0) {
      return `Đoán chuẩn ${state.predictionMatchedCount}/${state.predictionTotalCount} — nghe lại đoạn bẫy nhé!`;
    }
    return `Nhận diện xong bẫy — nghe lại đoạn bẫy nhé!`;
  }
  if (trappedQs.length > 0) {
    if (state.predictionTotalCount > 0) {
      return `Bắt ${trapsDodged}/${trappedQs.length} bẫy, đoán đúng ${state.predictionMatchedCount}/${state.predictionTotalCount} câu.`;
    }
    return `Bắt được ${trapsDodged}/${trappedQs.length} bẫy Part ${state.episode.part}.`;
  }
  return `Xong ${state.correctCount}/${state.totalQuestions} câu Part ${state.episode.part}.`;
}

function slugifyAnswer(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'word';
}

function stripEpisodePrefix(id: string): string {
  return id.replace(/^(?:lep|le):/, '');
}

export interface BuildL1SaveOptions {
  /** Nếu true: phiên thiếu audio hoặc mô phỏng → 0 bandEvidence và 0 thẻ FSRS (L1-01, SR-22, SR-89). */
  simulatedMode?: boolean;
  audioMissing?: boolean;
}

export interface L1UserItemDraft {
  item: UserItemInput;
  cardFace: 'ltrap_replay' | 'listen_spell';
}

/**
 * Dựng danh sách `userItems` để producer ghi qua `userItemRepo.upsertWithCard` (B6 / PP-11).
 * `ltrap:*` chứa đầy đủ `audioClip { src, start, end }` và `|` giữa các đáp án chấp nhận.
 */
export function buildL1UserItems(
  state: L1SessionState,
  options: BuildL1SaveOptions = {},
): L1UserItemDraft[] {
  // G4 / SR-22 / [INV-X1]: không tạo thẻ SRS cho phiên ôn câu sai (retry), bài thi dự phòng hoặc thiếu audio
  if (state.isRetry || state.episode.reserved === true || options.simulatedMode || options.audioMissing) {
    return [];
  }
  const epSlug = stripEpisodePrefix(state.episode.id);
  const out: L1UserItemDraft[] = [];
  const seenIds = new Set<string>();

  for (const r of state.results) {
    if (r.correct) continue;
    if (r.errorCategory === 'spelling' || r.errorCategory === 'plural') {
      const primaryWord = r.acceptedAnswers[0] ?? '';
      if (!primaryWord) continue;
      const id = `vocab:${slugifyAnswer(primaryWord)}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      out.push({
        item: {
          id,
          kind: 'ltrap',
          front: `Q${r.number}. ${r.prompt.split('\n')[0]}`,
          back: r.acceptedAnswers.join(' | '),
          noteVi: r.explanationVi || r.feedbackVi,
          audioClip: {
            src: state.episode.audio.path,
            start: r.evidence.start,
            end: r.evidence.end,
          },
          source: 'l1',
        },
        cardFace: 'listen_spell',
      });
    } else if (r.errorCategory.startsWith('trap:')) {
      const id = `ltrap:${epSlug}_${r.qid}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const clip = r.primaryTrapClip ?? r.evidence;
      out.push({
        item: {
          id,
          kind: 'ltrap',
          front: r.prompt.split('\n')[0],
          back: r.acceptedAnswers.join(' | '),
          noteVi:
            r.explanationVi ||
            r.feedbackVi ||
            'Nghe lại đoạn bẫy này và chú ý chỗ người nói đổi ý.',
          audioClip: {
            src: state.episode.audio.path,
            start: clip.start,
            end: clip.end,
          },
          source: 'l1',
        },
        cardFace: 'ltrap_replay',
      });
    }
  }
  return out;
}

/**
 * Dựng payload lưu giữa phiên cho `attemptRepo.saveProgress` (TU-02 / F1).
 */
export function buildL1ProgressPayload(
  state: L1SessionState,
  nowMs = Date.now(),
): ProgressPayload {
  const flat = flattenEpisodeQuestions(state.episode);
  const items: AttemptItem[] =
    state.results.length > 0
      ? state.results.map((r) => ({
          itemId: `${state.episode.id}:${r.qid}`,
          correct: r.correct,
          trapType: r.errorCategory.startsWith('trap:')
            ? r.errorCategory.slice(5)
            : r.primaryTrap ?? undefined,
        }))
      : flat
          .filter(({ question }) => (state.answers[question.qid] ?? '').trim().length > 0)
          .map(({ question }) => ({
            itemId: `${state.episode.id}:${question.qid}`,
            correct: false,
          }));

  return {
    attempt: {
      gameId: 'l1',
      mode: state.mode,
      startedAt: state.startedAt,
      endedAt: nowMs,
      score: state.correctCount,
      total: state.totalQuestions,
      xp: state.isRetry || state.mode === 'exam' ? 0 : state.totalXp,
      items,
    },
  };
}

/**
 * Build an atomic `SessionSavePayload` for `attemptRepo.saveSession(...)` / `attemptRepo.finalize(...)`:
 * - Records `AttemptRecord` (`gameId: 'l1'`)
 * - Emits `bandEvidence` ONLY in first-pass Exam mode with real audio (L1-01, L1-08, L1-09, SR-89)
 * - Generates FSRS cards for spelling/plural errors (`vocab:<slug>#listen_spell`) and
 *   trap misses (`ltrap:<episodeId>_<qid>#ltrap_replay`), EXCLUDING `reserved` episodes (§8) and
 *   missing/simulated audio (SR-22).
 */
export function buildL1SessionSavePayload(
  state: L1SessionState,
  endedAtMs = Date.now(),
  options: BuildL1SaveOptions = {},
): SessionSavePayload {
  const noAudioOrSim = Boolean(options.simulatedMode || options.audioMissing);

  const items: AttemptItem[] = state.results.map((r) => ({
    itemId: `${state.episode.id}:${r.qid}`,
    correct: r.correct,
    trapType: r.errorCategory.startsWith('trap:')
      ? r.errorCategory.slice(5)
      : r.primaryTrap ?? undefined,
  }));

  // SR-22 / B3 / G4: KHÔNG đẩy createNewCard() vào updatedCards của attemptRepo.saveSession (vì bulkPut sẽ
  // ghi đè & xoá lịch FSRS cũ của thẻ đã học). Việc tạo thẻ mới (khi chưa tồn tại) và bảo toàn lịch ôn cũ
  // do `userItemRepo.upsertWithCard` xử lý qua `buildL1UserItems(state)` (trả rỗng ở retry/reserved/audioMissing).
  const updatedCards: SRSCard[] = [];

  const bandEvidence: Array<Omit<BandSnapshotRecord, 'id'>> = [];
  if (
    state.config.countsForBand &&
    !state.isRetry &&
    !state.alreadyDoneExam &&
    !noAudioOrSim &&
    state.totalQuestions > 0
  ) {
    const acc = state.correctCount / state.totalQuestions;
    bandEvidence.push({
      skill: 'L',
      mode: 'exam',
      ts: endedAtMs,
      correct: state.correctCount,
      total: state.totalQuestions,
      band: accuracyToBand('L', acc),
      sourceGameId: 'l1',
    });
  }

  return {
    attempt: {
      gameId: 'l1',
      mode: state.mode,
      startedAt: state.startedAt,
      endedAt: endedAtMs,
      score: state.correctCount,
      total: state.totalQuestions,
      xp: state.isRetry || state.mode === 'exam' ? 0 : state.totalXp,
      items,
    },
    updatedCards,
    reviews: [],
    bandEvidence: bandEvidence.length > 0 ? bandEvidence : undefined,
  };
}

/**
 * Dựng danh sách câu sai cho `PostMortem` (Mổ đề 90 giây ≤ 2') trong Debrief L1.
 */
export function buildL1PostMortemItems(state: L1SessionState): PostMortemItem[] {
  return state.results
    .filter((r) => !r.correct)
    .slice(0, 6)
    .map((r) => ({
      id: r.qid,
      label: `Q${r.number}. ${r.prompt.split('\n')[0]}`,
      status: 'wrong',
      userAnswer: r.userAnswer || '(bỏ trống)',
      correctAnswer: r.acceptedAnswers[0] ?? '',
    }));
}

/**
 * Dựng danh sách câu sai cho `SafeRedo` (0 XP, không ghi đè điểm lần đầu hay Elo — INV-PED-01/04).
 */
export function buildL1SafeRedoItems(state: L1SessionState): SafeRedoItem[] {
  const flat = flattenEpisodeQuestions(state.episode);
  const byQid = new Map(flat.map((f) => [f.question.qid, f]));

  return state.results
    .filter((r) => !r.correct)
    .slice(0, L1_RETRY_MAX_QUESTIONS)
    .map((r) => {
      const entry = byQid.get(r.qid);
      const isChoice = entry ? CHOICE_QUESTION_TYPES.has(entry.group.type) : false;
      const extracted =
        entry && isChoice ? extractQuestionOptions(entry.question, entry.group) : null;

      return {
        id: r.qid,
        number: r.number,
        prompt: extracted?.stem ?? r.prompt.split('\n')[0],
        inputKind: isChoice && extracted && extracted.options.length > 0 ? 'choice' : 'text',
        choices: extracted?.options.map((o) => ({ key: o.key, label: o.text })),
        expectedDisplay: r.acceptedAnswers.join(' / '),
        wordLimit: entry?.group.wordLimit?.words,
        hintVi: r.primaryTrap
          ? `Để ý bẫy: ${LISTENING_TRAP_LABELS_VI[r.primaryTrap]}`
          : undefined,
        explanationVi: r.explanationVi || r.feedbackVi,
        checkAnswer: (rawAnswer: string) => {
          if (isChoice && entry) {
            const expected =
              entry.question.answer.keys && entry.question.answer.keys.length > 0
                ? entry.question.answer.keys
                : entry.question.answer.accepted;
            const res = scoreMCQ(rawAnswer, expected);
            return { correct: res.correct, feedbackVi: res.correct ? 'Chính xác!' : r.feedbackVi };
          }
          const promptUnit = entry ? extractPromptUnit(entry.group, entry.question) : undefined;
          const res = scoreListeningAnswer(rawAnswer, r.acceptedAnswers, {
            wordLimit: entry?.group.wordLimit ?? entry?.group.instructions,
            promptUnit,
          });
          return { correct: res.correct, feedbackVi: res.feedbackVi };
        },
      };
    });
}

/**
 * Dựng danh sách cụm paraphrase / cụm bẫy đáng thu hoạch cho `HarvestSheet` (tối đa 5 cụm → V3 Ao cặp).
 */
export function buildL1HarvestCandidates(state: L1SessionState): HarvestCandidate[] {
  const out: HarvestCandidate[] = [];
  const seen = new Set<string>();
  const epSlug = stripEpisodePrefix(state.episode.id);

  for (const r of state.results) {
    const pair = r.explanationV2?.paraphrasePair;
    if (pair && pair.questionPhrase.trim() && pair.passagePhrase.trim()) {
      const key = `${pair.questionPhrase.toLowerCase()}|${pair.passagePhrase.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({
          id: `para:l1_${epSlug}_${r.qid}`,
          front: pair.questionPhrase.trim(),
          back: pair.passagePhrase.trim(),
          noteVi: pair.noteVi || r.explanationVi || 'Cụm paraphrase rút từ bài nghe L1.',
          kind: 'paraphrase',
          cardFace: 'para_match',
          contextHint: r.explanationV2?.evidenceSpan.quote,
          source: 'listening_l1',
        });
      }
    }
    if (out.length >= 5) break;
  }

  return out;
}

/**
 * Tính Mastery XP bền vững cho phiên L1 qua `awardMasteryXp` (INV-PED-04: trần 400/ngày,
 * combo không nhân XP; retry / safe redo / exam luôn 0 Mastery XP).
 */
export function computeL1MasteryXpAward(
  state: L1SessionState,
  dailyXpEarnedSoFar: number,
): MasteryXpAwardResult {
  if (state.isRetry) {
    return awardMasteryXp({ event: 'safe_redo', dailyXpEarnedSoFar, isRetry: true });
  }
  const wrongCount = state.results.filter((r) => !r.correct).length;
  if (state.mode === 'training' && state.level >= 7 && state.totalQuestions >= 10 && wrongCount <= 5) {
    return awardMasteryXp({
      event: 'lr_section_tier3_budget',
      dailyXpEarnedSoFar,
    });
  }
  return awardMasteryXp({
    event: 'session_complete',
    dailyXpEarnedSoFar,
  });
}

