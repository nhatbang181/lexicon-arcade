/**
 * Pure state machine, timers, dynamic Part 3 follow-up selector, metrics aggregator,
 * XP/self-practice scorer, and 0-cost Claude grading packet builder for S1 · Mock Examiner.
 *
 * ZERO React imports, ZERO DOM access, ZERO speechSynthesis, ZERO AI API calls.
 */

import type {
  SpeakingCueCard,
  SpeakingPart1Topic,
  SpeakingPart3Question,
  SpeakingPart3Set,
  SpeakingPhrase,
} from '../../core/content/schemas';
import {
  isValidErrorBossCode,
  type DetectedOutputError,
} from '../../core/boss';
import {
  awardMasteryXp,
  type MasteryXpAwardResult,
  type MasteryXpEventType,
} from '../../core/gamification/xp';
import {
  computeCalibratedBandRange,
  isSpeakingResultV2,
  type ActiveErrorBossInput,
  type CalibratedBandInterval,
  type CueCardUpgradeHud,
  type LearnerContext,
  type SpeakingAttemptInput,
  type SpeakingLocalMetricsInput,
  type SpeakingMetricsInput,
  type SpeakingResult,
  type SpeakingTurnInput,
} from '../../core/grading';
import {
  PRONUNCIATION_PROXY_DISCLAIMER_VI,
  aggregateTurnMetrics,
  classifyPauseMarkers,
  computeNgramOverlap,
  computeSpeechMetrics,
  evaluateMetricsAgainstBand8,
  findHighestHesitationWindow,
  type AsrTranscriptSegment,
  type Band8Comparison,
  type HesitationPauseMarker,
  type HesitationWindow,
  type LowConfidenceWord,
  type NgramOverlapResult,
  type SpeechMetrics,
  type VadSummary,
} from '../../core/speech';
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import { countIeltsWords } from '../../core/text/tokenize';
import type {
  MasterStory,
  MasterStoryMappedCueCard,
} from './speakingLoader';

// ---------------------------------------------------------------------------
// Constants (docs/games/S1-MOCK-EXAMINER.md §3, §4, §4.1)
// ---------------------------------------------------------------------------

export const PART1_MAX_SEC = 45;
export const PART1_SILENCE_TIMEOUT_MS = 2500;

export const PART2_PREP_SEC = 60;
export const PART2_TALK_MAX_SEC = 120;
export const PART2_MIN_WARN_SEC = 60;
export const PART2_ROUNDING_MAX_SEC = 30;

export const PART3_MAX_SEC = 75;
export const PART3_SILENCE_TIMEOUT_MS = 3000;

export const PART_TRANSITION_MS = 1500;
export const MAX_PART3_FOLLOWUPS_PER_SESSION = 2;

export const CLAUDE_GRADE_BONUS_XP = 0;

/**
 * INV-PED-04 / D-MAX-06: Completing a regular speaking mock session always yields 0 persistent XP.
 * Mastery XP is earned strictly via `awardS1MasteryXp` (accurate band self-prediction, Boss defeat, >= 7d chunk reuse).
 */
export const XP_BY_MODE: Record<MockMode, number> = {
  part1: 0,
  part2: 0,
  part3: 0,
  full: 0,
};

export const PART_EST_MINUTES: Record<MockMode, string> = {
  part1: '~4 phút',
  part2: '~3–4 phút (1p chuẩn bị + 2p nói)',
  part3: '~4–5 phút',
  full: '~12–14 phút (P1 → P2 → P3)',
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type MockMode = 'part1' | 'part2' | 'part3' | 'full';
export type MockSessionStyle = 'training' | 'exam';
export type MockPart = '1' | '2' | '3';

export type MockPhase =
  | 'setup'
  | 'mic_check'
  | 'part_transition'
  | 'examiner_asking'
  | 'part2_prep'
  | 'candidate_speaking'
  | 'recap';

export type MockTurnKind =
  | 'part1_q'
  | 'part2_long'
  | 'part2_rounding'
  | 'part3_q'
  | 'part3_followup';

export interface MockTurn {
  id: string;
  part: MockPart;
  turnKind: MockTurnKind;
  topicTitle?: string;
  questionText: string;
  audioPath?: string;
  maxDurationSec: number;
  silenceTimeoutMs: number | null;
  minSilenceTimeoutElapsedMs: number;
  isFollowUp: boolean;
  questionType?: SpeakingPart3Question['type'];
  ideaHintsEn?: string[];
  areSample?: {
    answer: string;
    reason: string;
    example: string;
  };
  followUps?: Array<{
    text: string;
    audio: string;
  }>;
  parentQid?: string;
}

export interface CompletedMockTurn {
  turnId: string;
  part: MockPart;
  turnKind: MockTurnKind;
  questionText: string;
  transcript: string;
  durationSec: number;
  startLatencySec: number | null;
  vadSummary: VadSummary | null;
  asrSegments: AsrTranscriptSegment[];
  metrics: SpeechMetrics;
  repeatedCount: number;
  revealedText: boolean;
  isFollowUp: boolean;
  hasAudio: boolean;
  audioBytes: number;
}

export interface MockExamState {
  attemptId: string;
  mode: MockMode;
  style: MockSessionStyle;
  level: number;
  phase: MockPhase;
  activePart: MockPart;
  turns: MockTurn[];
  currentTurnIndex: number;
  completedTurns: CompletedMockTurn[];
  part1Topics: SpeakingPart1Topic[];
  cueCard: SpeakingCueCard | null;
  part2Notes: string;
  part3Set: SpeakingPart3Set | null;
  prepRemainingSec: number;
  turnElapsedSec: number;
  turnRemainingSec: number;
  autoStopDue: boolean;
  part2ShortWarningShown: boolean;
  followUpsInserted: number;
  usedFollowUpTexts: string[];
  currentTurnRepeatCount: number;
  currentTurnTextRevealed: boolean;
  startedAtMs: number;
  endedAtMs: number | null;
}

export interface CreateMockExamConfig {
  attemptId: string;
  mode: MockMode;
  style?: MockSessionStyle;
  level?: number;
  part1Topics?: readonly SpeakingPart1Topic[];
  cueCard?: SpeakingCueCard | null;
  part3Set?: SpeakingPart3Set | null;
  allPart1Topics?: readonly SpeakingPart1Topic[];
  allCueCards?: readonly SpeakingCueCard[];
  allPart3Sets?: readonly SpeakingPart3Set[];
  nowMs?: number;
  seed?: number;
  referenceDate?: Date;
}

export interface TurnSubmissionInput {
  transcript: string;
  durationSec: number;
  vadSummary?: VadSummary | null;
  asrSegments?: AsrTranscriptSegment[];
  startLatencySec?: number | null;
  hasAudio?: boolean;
  audioBytes?: number;
  /** Must be true to confirm ending Part 2 long turn before 60s. */
  forceFinish?: boolean;
  nowMs?: number;
}

export interface TurnSubmissionOutcome {
  state: MockExamState;
  accepted: boolean;
  part2TooShortWarning: boolean;
  insertedFollowUp: MockTurn | null;
  completedTurn: CompletedMockTurn | null;
}

export interface RetryComparison {
  turnId: string;
  before: SpeechMetrics;
  after: SpeechMetrics;
  deltaWpm: number;
  deltaLongPausesPerMin: number;
  deltaMeanRunLength: number;
  deltaWordCount: number;
  summaryVi: string;
}

export interface SpeakingChecklistItem {
  id: string;
  labelVi: string;
  autoChecked: boolean;
  hintVi: string;
}

export interface HistoricalSpeakingBaseline {
  avgWpm?: number;
  avgLongPausesPerMin?: number;
  avgPart2DurationSec?: number;
  sessionCount: number;
}

export interface MockSessionSummary {
  attemptId: string;
  mode: MockMode;
  style: MockSessionStyle;
  completedTurnCount: number;
  totalPlannedTurns: number;
  totalDurationSec: number;
  totalWords: number;
  combined: SpeechMetrics;
  benchmarks: Band8Comparison;
  gradingMetrics: SpeakingMetricsInput;
  medianStartLatencySec: number | null;
  part2DurationSec: number | undefined;
  lowConfidenceWords: LowConfidenceWord[];
  selfPracticeScore: number;
  selfPracticeLabelVi: string;
  xpEarned: number;
  checklist: SpeakingChecklistItem[];
  winStatement: string;
}

// ---------------------------------------------------------------------------
// Deterministic RNG & Rotation Selection
// ---------------------------------------------------------------------------

function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) || 1) >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * IELTS Speaking rotates cue cards & Part 1 topics 3 times per year:
 * Jan–Apr -> Q1, May–Aug -> Q2, Sep–Dec -> Q3.
 */
export function getCurrentRotation(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const quarter = month <= 4 ? 'Q1' : month <= 8 ? 'Q2' : 'Q3';
  return `${year}-${quarter}`;
}

/**
 * Pick items with 70% preference for current rotation and 30% evergreen (docs/games/S1 §5).
 */
export function pickWeightedByRotation<T extends { id: string; rotation: string; evergreen: boolean }>(
  items: readonly T[],
  count: number,
  options: { currentRotation?: string; seed?: number; excludeIds?: ReadonlySet<string> } = {},
): T[] {
  if (items.length === 0 || count <= 0) return [];
  const excluded = options.excludeIds ?? new Set<string>();
  const pool = items.filter((item) => !excluded.has(item.id));
  if (pool.length === 0) return [];

  const targetRotation = options.currentRotation ?? getCurrentRotation();
  const rng = createSeededRng(options.seed ?? 20261121);

  const rotationPool = pool.filter((i) => i.rotation === targetRotation);
  const evergreenPool = pool.filter((i) => i.evergreen);
  const picked: T[] = [];
  const pickedIds = new Set<string>();

  const takeFrom = (candidates: readonly T[]): T | null => {
    const remaining = candidates.filter((c) => !pickedIds.has(c.id));
    if (remaining.length === 0) return null;
    const idx = Math.floor(rng() * remaining.length);
    return remaining[idx] ?? null;
  };

  while (picked.length < count && pickedIds.size < pool.length) {
    const preferRotation = rng() < 0.7;
    const primary = preferRotation ? rotationPool : evergreenPool;
    const secondary = preferRotation ? evergreenPool : rotationPool;
    const chosen = takeFrom(primary) ?? takeFrom(secondary) ?? takeFrom(pool);
    if (!chosen) break;
    picked.push(chosen);
    pickedIds.add(chosen.id);
  }

  return picked;
}

// ---------------------------------------------------------------------------
// Plan & Turn Builder
// ---------------------------------------------------------------------------

const ADVANCED_PART3_TYPES = new Set<SpeakingPart3Question['type']>([
  'hypothetical',
  'evaluate',
  'predict',
]);

function orderPart3QuestionsByLevel(
  questions: readonly SpeakingPart3Question[],
  level: number,
): SpeakingPart3Question[] {
  const list = [...questions];
  if (level >= 4) {
    // Higher level puts hypothetical / evaluate / predict earlier (S1 §5)
    list.sort((a, b) => {
      const aAdv = ADVANCED_PART3_TYPES.has(a.type) ? 0 : 1;
      const bAdv = ADVANCED_PART3_TYPES.has(b.type) ? 0 : 1;
      return aAdv - bAdv;
    });
  }
  return list;
}

export function buildMockPlan(config: CreateMockExamConfig): {
  part1Topics: SpeakingPart1Topic[];
  cueCard: SpeakingCueCard | null;
  part3Set: SpeakingPart3Set | null;
  turns: MockTurn[];
} {
  const level = Math.max(1, Math.min(10, Math.round(config.level ?? 3)));
  const currentRotation = getCurrentRotation(config.referenceDate);
  const seed = config.seed ?? 20261121;
  const turns: MockTurn[] = [];

  // Part 1: 2 topics, 4-5 questions total (~4 min)
  let part1Topics: SpeakingPart1Topic[] = [];
  if (config.mode === 'part1' || config.mode === 'full') {
    if (config.part1Topics && config.part1Topics.length > 0) {
      part1Topics = [...config.part1Topics].slice(0, 2);
    } else if (config.allPart1Topics && config.allPart1Topics.length > 0) {
      part1Topics = pickWeightedByRotation(config.allPart1Topics, 2, {
        currentRotation,
        seed,
      });
    }

    const perTopicLimits = part1Topics.length >= 2 ? [3, 2] : [5];
    part1Topics.forEach((topic, tIdx) => {
      const limit = perTopicLimits[tIdx] ?? 2;
      topic.questions.slice(0, limit).forEach((q) => {
        turns.push({
          id: q.qid,
          part: '1',
          turnKind: 'part1_q',
          topicTitle: topic.topic,
          questionText: q.text,
          audioPath: q.audio,
          maxDurationSec: PART1_MAX_SEC,
          silenceTimeoutMs: PART1_SILENCE_TIMEOUT_MS,
          minSilenceTimeoutElapsedMs: 0,
          isFollowUp: false,
          ideaHintsEn: q.ideaHintsEn,
          areSample: q.areSample,
        });
      });
    });
  }

  // Part 2: 1 cue card (60s prep + 120s talk) + 1 rounding-off question
  let cueCard: SpeakingCueCard | null = null;
  if (config.mode === 'part2' || config.mode === 'full') {
    if (config.cueCard) {
      cueCard = config.cueCard;
    } else if (config.allCueCards && config.allCueCards.length > 0) {
      cueCard =
        pickWeightedByRotation(config.allCueCards, 1, {
          currentRotation,
          seed: seed + 17,
        })[0] ?? null;
    }

    if (cueCard) {
      turns.push({
        id: `${cueCard.id}#long`,
        part: '2',
        turnKind: 'part2_long',
        topicTitle: `Cue Card · ${cueCard.category}`,
        questionText: cueCard.prompt,
        audioPath: cueCard.audio,
        maxDurationSec: PART2_TALK_MAX_SEC,
        silenceTimeoutMs: null, // Never auto-stop Part 2 early via silence before 1:00
        minSilenceTimeoutElapsedMs: PART2_MIN_WARN_SEC * 1000,
        isFollowUp: false,
      });

      const roundingQ = cueCard.roundingOffQs[0];
      if (roundingQ) {
        turns.push({
          id: `${cueCard.id}#rounding`,
          part: '2',
          turnKind: 'part2_rounding',
          topicTitle: 'Part 2 · Rounding-off question',
          questionText: roundingQ,
          maxDurationSec: PART2_ROUNDING_MAX_SEC,
          silenceTimeoutMs: PART1_SILENCE_TIMEOUT_MS,
          minSilenceTimeoutElapsedMs: 0,
          isFollowUp: false,
        });
      }
    }
  }

  // Part 3: 4-5 questions (linked to Part 2 cue card in full mode)
  let part3Set: SpeakingPart3Set | null = null;
  if (config.mode === 'part3' || config.mode === 'full') {
    if (config.part3Set) {
      part3Set = config.part3Set;
    } else if (config.allPart3Sets && config.allPart3Sets.length > 0) {
      if (cueCard) {
        part3Set =
          config.allPart3Sets.find((s) => s.id === cueCard.linkedPart3Id) ??
          config.allPart3Sets.find((s) => s.linkedCueCardId === cueCard.id) ??
          config.allPart3Sets[0] ??
          null;
      } else {
        const rng = createSeededRng(seed + 31);
        const idx = Math.floor(rng() * config.allPart3Sets.length);
        part3Set = config.allPart3Sets[idx] ?? config.allPart3Sets[0] ?? null;
      }
    }

    if (part3Set) {
      const ordered = orderPart3QuestionsByLevel(part3Set.questions, level).slice(0, 4);
      ordered.forEach((q) => {
        turns.push({
          id: q.qid,
          part: '3',
          turnKind: 'part3_q',
          topicTitle: `Part 3 · ${q.type}`,
          questionText: q.text,
          audioPath: q.audio,
          maxDurationSec: PART3_MAX_SEC,
          silenceTimeoutMs: PART3_SILENCE_TIMEOUT_MS,
          minSilenceTimeoutElapsedMs: 0,
          isFollowUp: false,
          questionType: q.type,
          followUps: q.followUps,
        });
      });
    }
  }

  return { part1Topics, cueCard, part3Set, turns };
}

export function createMockExamState(config: CreateMockExamConfig): MockExamState {
  const plan = buildMockPlan(config);
  const firstPart: MockPart =
    plan.turns[0]?.part ?? (config.mode === 'part2' ? '2' : config.mode === 'part3' ? '3' : '1');

  return {
    attemptId: config.attemptId,
    mode: config.mode,
    style: config.style ?? 'training',
    level: Math.max(1, Math.min(10, Math.round(config.level ?? 3))),
    phase: 'setup',
    activePart: firstPart,
    turns: plan.turns,
    currentTurnIndex: 0,
    completedTurns: [],
    part1Topics: plan.part1Topics,
    cueCard: plan.cueCard,
    part2Notes: '',
    part3Set: plan.part3Set,
    prepRemainingSec: PART2_PREP_SEC,
    turnElapsedSec: 0,
    turnRemainingSec: plan.turns[0]?.maxDurationSec ?? PART1_MAX_SEC,
    autoStopDue: false,
    part2ShortWarningShown: false,
    followUpsInserted: 0,
    usedFollowUpTexts: [],
    currentTurnRepeatCount: 0,
    currentTurnTextRevealed: (config.style ?? 'training') === 'training',
    startedAtMs: config.nowMs ?? Date.now(),
    endedAtMs: null,
  };
}

// ---------------------------------------------------------------------------
// State Transitions
// ---------------------------------------------------------------------------

export function getCurrentTurn(state: MockExamState): MockTurn | null {
  return state.turns[state.currentTurnIndex] ?? null;
}

export function enterMicCheck(state: MockExamState): MockExamState {
  return {
    ...state,
    phase: 'mic_check',
  };
}

export function beginMockExam(state: MockExamState, nowMs = Date.now()): MockExamState {
  const first = state.turns[0];
  if (!first) {
    return {
      ...state,
      phase: 'recap',
      startedAtMs: nowMs,
      endedAtMs: nowMs,
    };
  }
  return {
    ...state,
    phase: 'part_transition',
    activePart: first.part,
    currentTurnIndex: 0,
    prepRemainingSec: PART2_PREP_SEC,
    turnElapsedSec: 0,
    turnRemainingSec: first.maxDurationSec,
    autoStopDue: false,
    part2ShortWarningShown: false,
    currentTurnRepeatCount: 0,
    currentTurnTextRevealed: state.style === 'training' || first.part === '2',
    startedAtMs: nowMs,
    endedAtMs: null,
  };
}

export function advanceFromPartTransition(state: MockExamState): MockExamState {
  if (state.phase !== 'part_transition') return state;
  const turn = getCurrentTurn(state);
  if (!turn) {
    return { ...state, phase: 'recap', endedAtMs: Date.now() };
  }
  return {
    ...state,
    phase: 'examiner_asking',
    activePart: turn.part,
    turnElapsedSec: 0,
    turnRemainingSec: turn.maxDurationSec,
    autoStopDue: false,
    part2ShortWarningShown: false,
    currentTurnRepeatCount: 0,
    currentTurnTextRevealed: state.style === 'training' || turn.part === '2',
  };
}

export function finishExaminerPrompt(state: MockExamState): MockExamState {
  if (state.phase !== 'examiner_asking') return state;
  const turn = getCurrentTurn(state);
  if (!turn) {
    return { ...state, phase: 'recap', endedAtMs: Date.now() };
  }

  if (turn.turnKind === 'part2_long') {
    return {
      ...state,
      phase: 'part2_prep',
      prepRemainingSec: PART2_PREP_SEC,
      turnElapsedSec: 0,
      turnRemainingSec: PART2_TALK_MAX_SEC,
      autoStopDue: false,
      part2ShortWarningShown: false,
    };
  }

  return {
    ...state,
    phase: 'candidate_speaking',
    turnElapsedSec: 0,
    turnRemainingSec: turn.maxDurationSec,
    autoStopDue: false,
    part2ShortWarningShown: false,
  };
}

export function updatePart2Notes(state: MockExamState, notes: string): MockExamState {
  return {
    ...state,
    part2Notes: notes,
  };
}

export function startPart2SpeakingEarly(state: MockExamState): MockExamState {
  if (state.phase !== 'part2_prep') return state;
  return {
    ...state,
    phase: 'candidate_speaking',
    prepRemainingSec: 0,
    turnElapsedSec: 0,
    turnRemainingSec: PART2_TALK_MAX_SEC,
    autoStopDue: false,
    part2ShortWarningShown: false,
  };
}

/**
 * Pure deterministic timer step (1s ticks or arbitrary deltaSec).
 * - In `part2_prep`: counts down 60s -> 0s, then automatically enters `candidate_speaking` (120s).
 * - In `candidate_speaking`: increments elapsed & decrements remaining; flags `autoStopDue` at 0.
 */
export function tickMockTimer(state: MockExamState, deltaSec = 1): MockExamState {
  const safeDelta = Math.max(0, deltaSec);
  if (safeDelta === 0) return state;

  if (state.phase === 'part2_prep') {
    const nextPrep = Math.max(0, state.prepRemainingSec - safeDelta);
    if (nextPrep <= 0) {
      return {
        ...state,
        phase: 'candidate_speaking',
        prepRemainingSec: 0,
        turnElapsedSec: 0,
        turnRemainingSec: PART2_TALK_MAX_SEC,
        autoStopDue: false,
      };
    }
    return {
      ...state,
      prepRemainingSec: nextPrep,
    };
  }

  if (state.phase === 'candidate_speaking') {
    const turn = getCurrentTurn(state);
    const maxSec = turn?.maxDurationSec ?? PART1_MAX_SEC;
    const nextElapsed = Math.min(maxSec, state.turnElapsedSec + safeDelta);
    const nextRemaining = Math.max(0, maxSec - nextElapsed);
    return {
      ...state,
      turnElapsedSec: nextElapsed,
      turnRemainingSec: nextRemaining,
      autoStopDue: nextRemaining <= 0,
    };
  }

  return state;
}

/**
 * In Training mode, candidate may ask "Could you repeat the question?" once per turn (S1 §4).
 * In Exam mode, repeat is disabled to mirror real IELTS conditions.
 */
export function requestRepeatQuestion(state: MockExamState): {
  state: MockExamState;
  allowed: boolean;
} {
  if (state.style === 'exam') {
    return { state, allowed: false };
  }
  if (state.currentTurnRepeatCount >= 1) {
    return { state, allowed: false };
  }
  return {
    allowed: true,
    state: {
      ...state,
      currentTurnRepeatCount: state.currentTurnRepeatCount + 1,
    },
  };
}

export function toggleRevealQuestionText(
  state: MockExamState,
  options?: { forceFallback?: boolean },
): MockExamState {
  if (options?.forceFallback) {
    return { ...state, currentTurnTextRevealed: true };
  }
  if (state.style === 'exam') {
    return state;
  }
  return {
    ...state,
    currentTurnTextRevealed: !state.currentTurnTextRevealed,
  };
}

// ---------------------------------------------------------------------------
// Dynamic Part 3 Follow-Up Selector
// ---------------------------------------------------------------------------

/**
 * Dynamically decide whether to ask a Part 3 follow-up after a main Part 3 turn
 * based on turn ordinal (after Q2 and Q4 per S1 §3), answer length/depth, and level.
 */
export function selectDynamicFollowUp(params: {
  turn: MockTurn;
  part3MainTurnNumber: number; // 1-based index among main Part 3 questions
  answerTranscript: string;
  level: number;
  followUpsInserted: number;
  usedFollowUpTexts: readonly string[];
}): MockTurn | null {
  const {
    turn,
    part3MainTurnNumber,
    answerTranscript,
    level,
    followUpsInserted,
    usedFollowUpTexts,
  } = params;

  if (turn.turnKind !== 'part3_q' || turn.isFollowUp) return null;
  if (!turn.followUps || turn.followUps.length === 0) return null;
  if (followUpsInserted >= MAX_PART3_FOLLOWUPS_PER_SESSION) return null;

  const usedSet = new Set(usedFollowUpTexts);
  const available = turn.followUps.filter((f) => !usedSet.has(f.text));
  if (available.length === 0) return null;

  const words = countIeltsWords(answerTranscript);
  const isScheduledSlot = part3MainTurnNumber === 2 || part3MainTurnNumber === 4;
  const isShortAnswerProbe = words > 0 && words < 22 && part3MainTurnNumber >= 1;

  if (!isScheduledSlot && !isShortAnswerProbe) {
    return null;
  }

  // Dynamic choice between available follow-ups:
  // - If answer is short (< 25 words) or level <= 3, pick the first clarifying/scaffolding follow-up.
  // - If level >= 4 and answer is already developed (>= 25 words), pick the deeper/counter-angle second follow-up when present.
  let chosen = available[0];
  if (available.length > 1) {
    const mentionsBalancedView = /\b(however|although|on the other hand|whereas|depends)\b/i.test(
      answerTranscript,
    );
    if (level >= 4 && (words >= 25 || mentionsBalancedView)) {
      chosen = available[1];
    }
  }

  return {
    id: `${turn.id}_fu${followUpsInserted + 1}`,
    part: '3',
    turnKind: 'part3_followup',
    topicTitle: 'Part 3 · Follow-up',
    questionText: chosen.text,
    audioPath: chosen.audio,
    maxDurationSec: PART3_MAX_SEC,
    silenceTimeoutMs: PART3_SILENCE_TIMEOUT_MS,
    minSilenceTimeoutElapsedMs: 0,
    isFollowUp: true,
    questionType: turn.questionType,
    parentQid: turn.id,
  };
}

// ---------------------------------------------------------------------------
// Turn Submission & Completion
// ---------------------------------------------------------------------------

export function submitCurrentTurn(
  state: MockExamState,
  submission: TurnSubmissionInput,
): TurnSubmissionOutcome {
  const turn = getCurrentTurn(state);
  if (!turn) {
    return {
      state: { ...state, phase: 'recap', endedAtMs: submission.nowMs ?? Date.now() },
      accepted: false,
      part2TooShortWarning: false,
      insertedFollowUp: null,
      completedTurn: null,
    };
  }

  const cleanDuration = Math.max(0, Number(submission.durationSec.toFixed(1)));

  // Part 2 rule (S1 §3): warn if stopping before 1:00 unless confirmed via forceFinish
  if (
    turn.turnKind === 'part2_long' &&
    cleanDuration < PART2_MIN_WARN_SEC &&
    !submission.forceFinish
  ) {
    return {
      state: {
        ...state,
        part2ShortWarningShown: true,
      },
      accepted: false,
      part2TooShortWarning: true,
      insertedFollowUp: null,
      completedTurn: null,
    };
  }

  const metrics = computeSpeechMetrics({
    transcript: submission.transcript,
    durationSec: cleanDuration,
    vadSummary: submission.vadSummary ?? null,
    startLatencySec: submission.startLatencySec,
    asrSegments: submission.asrSegments,
  });

  const completedTurn: CompletedMockTurn = {
    turnId: turn.id,
    part: turn.part,
    turnKind: turn.turnKind,
    questionText: turn.questionText,
    transcript: submission.transcript.trim(),
    durationSec: cleanDuration,
    startLatencySec: metrics.pauseMetrics.startLatencySec,
    vadSummary: submission.vadSummary ?? null,
    asrSegments: submission.asrSegments ?? [],
    metrics,
    repeatedCount: state.currentTurnRepeatCount,
    revealedText: state.currentTurnTextRevealed,
    isFollowUp: turn.isFollowUp,
    hasAudio: Boolean(submission.hasAudio),
    audioBytes: Math.max(0, submission.audioBytes ?? 0),
  };

  // Count how many main Part 3 turns have now been completed (including this one if part3_q)
  const completedMainPart3Count =
    state.completedTurns.filter((t) => t.turnKind === 'part3_q').length +
    (turn.turnKind === 'part3_q' ? 1 : 0);

  const dynamicFollowUp = selectDynamicFollowUp({
    turn,
    part3MainTurnNumber: completedMainPart3Count,
    answerTranscript: completedTurn.transcript,
    level: state.level,
    followUpsInserted: state.followUpsInserted,
    usedFollowUpTexts: state.usedFollowUpTexts,
  });

  const nextTurns = [...state.turns];
  let nextFollowUpsInserted = state.followUpsInserted;
  let nextUsedFollowUpTexts = state.usedFollowUpTexts;

  if (dynamicFollowUp) {
    nextTurns.splice(state.currentTurnIndex + 1, 0, dynamicFollowUp);
    nextFollowUpsInserted += 1;
    nextUsedFollowUpTexts = [...state.usedFollowUpTexts, dynamicFollowUp.questionText];
  }

  const nextCompleted = [...state.completedTurns, completedTurn];
  const nextIndex = state.currentTurnIndex + 1;
  const nextTurn = nextTurns[nextIndex];

  if (!nextTurn) {
    return {
      accepted: true,
      part2TooShortWarning: false,
      insertedFollowUp: dynamicFollowUp,
      completedTurn,
      state: {
        ...state,
        turns: nextTurns,
        completedTurns: nextCompleted,
        followUpsInserted: nextFollowUpsInserted,
        usedFollowUpTexts: nextUsedFollowUpTexts,
        phase: 'recap',
        turnElapsedSec: 0,
        turnRemainingSec: 0,
        autoStopDue: false,
        part2ShortWarningShown: false,
        endedAtMs: submission.nowMs ?? Date.now(),
      },
    };
  }

  const crossedPartBoundary = nextTurn.part !== turn.part;

  return {
    accepted: true,
    part2TooShortWarning: false,
    insertedFollowUp: dynamicFollowUp,
    completedTurn,
    state: {
      ...state,
      turns: nextTurns,
      currentTurnIndex: nextIndex,
      completedTurns: nextCompleted,
      followUpsInserted: nextFollowUpsInserted,
      usedFollowUpTexts: nextUsedFollowUpTexts,
      activePart: nextTurn.part,
      phase: crossedPartBoundary ? 'part_transition' : 'examiner_asking',
      prepRemainingSec: PART2_PREP_SEC,
      turnElapsedSec: 0,
      turnRemainingSec: nextTurn.maxDurationSec,
      autoStopDue: false,
      part2ShortWarningShown: false,
      currentTurnRepeatCount: 0,
      currentTurnTextRevealed: state.style === 'training' || nextTurn.part === '2',
    },
  };
}

// ---------------------------------------------------------------------------
// Post-Session Transcript Editing & Single-Turn Retry ("Nói lại câu này")
// ---------------------------------------------------------------------------

export function replaceTurnTranscript(
  state: MockExamState,
  turnId: string,
  nextTranscript: string,
): MockExamState {
  const nextCompleted = state.completedTurns.map((turn) => {
    if (turn.turnId !== turnId) return turn;
    const metrics = computeSpeechMetrics({
      transcript: nextTranscript,
      durationSec: turn.durationSec,
      vadSummary: turn.vadSummary,
      startLatencySec: turn.startLatencySec,
      asrSegments: turn.asrSegments,
    });
    return {
      ...turn,
      transcript: nextTranscript.trim(),
      metrics,
    };
  });

  return {
    ...state,
    completedTurns: nextCompleted,
  };
}

export function compareRetryMetrics(
  turnId: string,
  before: SpeechMetrics,
  after: SpeechMetrics,
): RetryComparison {
  const deltaWpm = Number((after.wpm - before.wpm).toFixed(1));
  const deltaLongPausesPerMin = Number(
    (after.pauseMetrics.longPausesPerMin - before.pauseMetrics.longPausesPerMin).toFixed(2),
  );
  const deltaMeanRunLength = Number(
    (after.pauseMetrics.meanRunLength - before.pauseMetrics.meanRunLength).toFixed(1),
  );
  const deltaWordCount = after.wordCount - before.wordCount;

  const improvements: string[] = [];
  if (deltaLongPausesPerMin < 0) {
    improvements.push(`giảm ngừng dài ${Math.abs(deltaLongPausesPerMin).toFixed(1)} lần/phút`);
  }
  if (deltaMeanRunLength > 0.5) {
    improvements.push(`mạch nói dài thêm +${deltaMeanRunLength.toFixed(1)} từ/nhịp`);
  }
  if (after.wpm >= 130 && after.wpm <= 170 && (before.wpm < 130 || before.wpm > 170)) {
    improvements.push(`tốc độ ${after.wpm.toFixed(0)} WPM vào đúng vùng Band 8`);
  } else if (deltaWpm > 5 && before.wpm < 130) {
    improvements.push(`tăng tốc độ thêm +${deltaWpm.toFixed(0)} WPM`);
  }
  if (deltaWordCount > 5) {
    improvements.push(`phát triển thêm +${deltaWordCount} từ`);
  }

  const summaryVi =
    improvements.length > 0
      ? `Lần nói lại tiến bộ rõ: ${improvements.join(', ')}.`
      : 'Đã cập nhật bản nói lại và tính lại toàn bộ chỉ số fluency.';

  return {
    turnId,
    before,
    after,
    deltaWpm,
    deltaLongPausesPerMin,
    deltaMeanRunLength,
    deltaWordCount,
    summaryVi,
  };
}

export function retryTurnWithResult(
  state: MockExamState,
  turnId: string,
  submission: TurnSubmissionInput,
): { state: MockExamState; comparison: RetryComparison | null } {
  const existing = state.completedTurns.find((t) => t.turnId === turnId);
  if (!existing) {
    return { state, comparison: null };
  }

  const cleanDuration = Math.max(0, Number(submission.durationSec.toFixed(1)));
  const newMetrics = computeSpeechMetrics({
    transcript: submission.transcript,
    durationSec: cleanDuration,
    vadSummary: submission.vadSummary ?? null,
    startLatencySec: submission.startLatencySec,
    asrSegments: submission.asrSegments,
  });

  const comparison = compareRetryMetrics(turnId, existing.metrics, newMetrics);
  const nextCompleted = state.completedTurns.map((t) =>
    t.turnId === turnId
      ? {
          ...t,
          transcript: submission.transcript.trim(),
          durationSec: cleanDuration,
          startLatencySec: newMetrics.pauseMetrics.startLatencySec,
          vadSummary: submission.vadSummary ?? null,
          asrSegments: submission.asrSegments ?? [],
          metrics: newMetrics,
          hasAudio: Boolean(submission.hasAudio),
          audioBytes: Math.max(0, submission.audioBytes ?? 0),
        }
      : t,
  );

  return {
    state: {
      ...state,
      completedTurns: nextCompleted,
    },
    comparison,
  };
}

// ---------------------------------------------------------------------------
// Self-Practice Score, XP, Checklist, Win Statement, Summary
// ---------------------------------------------------------------------------

/**
 * INV-PED-04 / D-MAX-06: Regular mock session completion grants 0 persistent XP.
 * Persistent Mastery XP is awarded strictly via `awardS1MasteryXp` under the shared 400 XP/day cap.
 */
export function computeMockXp(
  _mode: MockMode,
  _options?: { hasClaudeGrade?: boolean; completedTurnCount?: number },
): number {
  return 0;
}

/**
 * Check whether learner's pre-grading band self-prediction is within ±0.5 of the actual/calibrated band
 * (`calibration_accurate` = +20 Mastery XP, max 1x per attempt).
 */
export function isCalibrationPredictionAccurate(
  predictedBand: number | null | undefined,
  actualOrCalibratedMid: number,
): boolean {
  if (typeof predictedBand !== 'number' || !Number.isFinite(predictedBand)) return false;
  if (!Number.isFinite(actualOrCalibratedMid)) return false;
  return Math.abs(predictedBand - actualOrCalibratedMid) <= 0.5 + 1e-9;
}

/**
 * Self-practice fluency readiness score (0..100) — purely a practice indicator,
 * NEVER an official IELTS band.
 */
export function computeSelfPracticeScore(
  combined: SpeechMetrics,
  benchmarks: Band8Comparison,
  completedTurns: number,
  totalTurns: number,
  part2DurationSec?: number,
): { score: number; labelVi: string } {
  if (completedTurns === 0 || combined.wordCount === 0) {
    return { score: 0, labelVi: 'Chưa đủ dữ liệu lời nói' };
  }

  const completionRatio = totalTurns > 0 ? Math.min(1, completedTurns / totalTurns) : 1;
  let score = completionRatio * 30;

  const statusPoints = (status: Band8Comparison[keyof Band8Comparison], weight: number): number => {
    if (status === 'target') return weight;
    if (status === 'near') return weight * 0.65;
    if (status === 'unavailable') return weight * 0.5;
    return weight * 0.2;
  };

  score += statusPoints(benchmarks.wpm, 18);
  score += statusPoints(benchmarks.longPausesPerMin, 14);
  score += statusPoints(benchmarks.meanRunLength, 12);
  score += statusPoints(benchmarks.fillersPerMin, 8);
  score += statusPoints(benchmarks.mattr, 10);
  score += statusPoints(benchmarks.startLatencySec, 8);

  if (part2DurationSec !== undefined) {
    if (part2DurationSec >= 100) {
      score = Math.min(100, score + 4);
    } else if (part2DurationSec < 60) {
      score = Math.max(20, score - 10);
    }
  }

  const rounded = Math.round(Math.max(0, Math.min(100, score)));
  const labelVi =
    rounded >= 85
      ? 'Nhịp nói tiệm cận mục tiêu Band 8.0'
      : rounded >= 68
        ? 'Trôi chảy khá tốt — sẵn sàng gửi Claude chấm chi tiết'
        : rounded >= 50
          ? 'Đạt nền tảng — cần giảm ngừng dài và mở rộng ý'
          : 'Cần luyện thêm độ dài câu trả lời và tốc độ khởi động';

  return { score: rounded, labelVi };
}

export function buildSpeakingSelfChecklist(
  mode: MockMode,
  combined: SpeechMetrics,
  part2DurationSec?: number,
): SpeakingChecklistItem[] {
  const items: SpeakingChecklistItem[] = [
    {
      id: 'length',
      labelVi: 'Trả lời đủ dài và phát triển ý (tránh đáp 1 câu ngắn)',
      autoChecked: combined.wordCount >= (mode === 'full' ? 280 : mode === 'part2' ? 140 : 100),
      hintVi: `Tổng bài nói hiện tại: ${combined.wordCount} từ.`,
    },
    {
      id: 'are_structure',
      labelVi: 'Áp dụng khung Answer → Reason → Example cho Part 1 & Part 3',
      autoChecked: combined.pauseMetrics.meanRunLength >= 8,
      hintVi: `Độ dài mạch nói trung bình: ${combined.pauseMetrics.meanRunLength.toFixed(1)} từ/nhịp.`,
    },
    {
      id: 'fluency_pauses',
      labelVi: 'Kiểm soát ngừng dài (> 2 giây) dưới 1 lần/phút',
      autoChecked:
        combined.effectiveDurationSec > 0 && combined.pauseMetrics.longPausesPerMin <= 1,
      hintVi: `Hiện tại: ${combined.pauseMetrics.longPausesPerMin.toFixed(1)} lần ngừng >2s/phút.`,
    },
  ];

  if (mode === 'part2' || mode === 'full') {
    const p2 = part2DurationSec ?? 0;
    items.push({
      id: 'part2_cues',
      labelVi: 'Part 2 nói đủ 4 ý trên Cue Card và duy trì ≥ 1:40',
      autoChecked: p2 >= 100,
      hintVi: p2 > 0 ? `Thời lượng Part 2: ${formatClockMMSS(p2)} / 02:00.` : 'Chưa ghi nhận Part 2.',
    });
  }

  items.push({
    id: 'lexical',
    labelVi: 'Đa dạng từ vựng, tránh lặp lại các từ phổ thông',
    autoChecked: combined.wordCount >= 20 && combined.lexicalDiversity.mattr >= 0.55,
    hintVi: `Độ đa dạng từ vựng hiện tại: ${combined.lexicalDiversity.mattr.toFixed(2)} (tham chiếu Band 8 ≥ 0.55).`,
  });

  return items;
}

export function buildWinStatement(
  combined: SpeechMetrics,
  benchmarks: Band8Comparison,
  part2DurationSec?: number,
  baseline?: HistoricalSpeakingBaseline,
): string {
  if (
    baseline &&
    baseline.sessionCount > 0 &&
    part2DurationSec !== undefined &&
    baseline.avgPart2DurationSec !== undefined &&
    part2DurationSec > baseline.avgPart2DurationSec + 8
  ) {
    return `Part 2 nói được ${formatClockMMSS(part2DurationSec)} (trung bình trước đó ${formatClockMMSS(baseline.avgPart2DurationSec)}).`;
  }

  if (
    baseline &&
    baseline.sessionCount > 0 &&
    baseline.avgLongPausesPerMin !== undefined &&
    combined.pauseMetrics.longPausesPerMin + 0.3 < baseline.avgLongPausesPerMin
  ) {
    return `Ngừng dài giảm từ ${baseline.avgLongPausesPerMin.toFixed(1)} xuống ${combined.pauseMetrics.longPausesPerMin.toFixed(1)} lần/phút.`;
  }

  if (part2DurationSec !== undefined && part2DurationSec >= 100) {
    return `Part 2 giữ mạch nói vững ${formatClockMMSS(part2DurationSec)} (đạt mốc ≥ 1:40 tham chiếu Band 8).`;
  }

  if (benchmarks.wpm === 'target') {
    return `Tốc độ nói ${combined.wpm.toFixed(0)} WPM nằm gọn trong vùng tự nhiên Band 8 (130–170 WPM).`;
  }

  if (benchmarks.longPausesPerMin === 'target' && combined.effectiveDurationSec > 0) {
    return `Kiểm soát tốt độ trôi chảy: chỉ ${combined.pauseMetrics.longPausesPerMin.toFixed(1)} lần ngừng dài/phút.`;
  }

  if (benchmarks.mattr === 'target') {
    return `Độ đa dạng từ vựng đạt ${combined.lexicalDiversity.mattr.toFixed(2)} — vốn từ phong phú.`;
  }

  if (combined.wordCount > 0) {
    return `Hoàn thành trọn vẹn ${combined.wordCount} từ bài nói — bước quan trọng nhất để giảm lo âu phòng thi.`;
  }

  return 'Hoàn thành buổi thi thử — hãy copy gói chấm sang Claude để nhận nhận xét chi tiết 4 tiêu chí.';
}

export function summarizeMockSession(
  state: MockExamState,
  options?: { hasClaudeGrade?: boolean; baseline?: HistoricalSpeakingBaseline },
): MockSessionSummary {
  const agg = aggregateTurnMetrics(
    state.completedTurns.map((t) => ({
      part: t.part,
      transcript: t.transcript,
      durationSec: t.durationSec,
      vadSummary: t.vadSummary,
      asrSegments: t.asrSegments,
    })),
  );

  // Part 2 long turn duration specifically (exclude rounding-off Q from Part 2 long-turn check)
  const part2LongTurn = state.completedTurns.find((t) => t.turnKind === 'part2_long');
  const part2DurationSec = part2LongTurn
    ? Number(
        (part2LongTurn.vadSummary && part2LongTurn.vadSummary.activeDurationSec > 0
          ? part2LongTurn.vadSummary.activeDurationSec
          : part2LongTurn.durationSec
        ).toFixed(1),
      )
    : agg.part2DurationSec;

  const gradingMetrics: SpeakingMetricsInput = {
    ...agg.gradingMetrics,
    part2DurationSec,
  };

  const benchmarks = evaluateMetricsAgainstBand8(agg.combined);
  const totalDurationSec = Math.round(
    state.completedTurns.reduce((sum, t) => sum + t.durationSec, 0),
  );
  const totalWords = agg.combined.wordCount;

  const selfPractice = computeSelfPracticeScore(
    agg.combined,
    benchmarks,
    state.completedTurns.length,
    state.turns.length,
    part2DurationSec,
  );

  const xpEarned = computeMockXp(state.mode, {
    hasClaudeGrade: options?.hasClaudeGrade,
    completedTurnCount: state.completedTurns.length,
  });

  const checklist = buildSpeakingSelfChecklist(state.mode, agg.combined, part2DurationSec);
  const winStatement = buildWinStatement(
    agg.combined,
    benchmarks,
    part2DurationSec,
    options?.baseline,
  );

  return {
    attemptId: state.attemptId,
    mode: state.mode,
    style: state.style,
    completedTurnCount: state.completedTurns.length,
    totalPlannedTurns: state.turns.length,
    totalDurationSec,
    totalWords,
    combined: agg.combined,
    benchmarks,
    gradingMetrics,
    medianStartLatencySec: agg.medianStartLatencySec,
    part2DurationSec,
    lowConfidenceWords: agg.combined.pronunciationProxy.lowConfidenceWords,
    selfPracticeScore: selfPractice.score,
    selfPracticeLabelVi: selfPractice.labelVi,
    xpEarned,
    checklist,
    winStatement,
  };
}

// ---------------------------------------------------------------------------
// 0-Cost Claude Grading Packet Builder (`docs/grading/SPEAKING.md`)
// ---------------------------------------------------------------------------

export interface BuildSpeakingPacketOptions {
  learnerContext?: LearnerContext;
  activeErrorBosses?: ActiveErrorBossInput[];
  audioAttached?: boolean;
  verbatimSelfTranscript?: string;
  verbatimWindowLabel?: string;
}

function isBuildPacketOptions(
  arg: LearnerContext | BuildSpeakingPacketOptions | undefined,
): arg is BuildSpeakingPacketOptions {
  if (!arg || typeof arg !== 'object') return false;
  return (
    'learnerContext' in arg ||
    'activeErrorBosses' in arg ||
    'audioAttached' in arg ||
    'verbatimSelfTranscript' in arg ||
    'verbatimWindowLabel' in arg
  );
}

export function buildSpeakingPacketInput(
  state: MockExamState,
  learnerContextOrOpts?: LearnerContext | BuildSpeakingPacketOptions,
): SpeakingAttemptInput {
  const opts: BuildSpeakingPacketOptions = isBuildPacketOptions(learnerContextOrOpts)
    ? learnerContextOrOpts
    : { learnerContext: learnerContextOrOpts };

  const summary = summarizeMockSession(state);
  const pauseOverview = extractSessionPauseMarkers(state);

  const turns: SpeakingTurnInput[] = state.completedTurns.map((t) => ({
    part: t.part,
    question: t.isFollowUp ? `[Follow-up] ${t.questionText}` : t.questionText,
    transcript: t.transcript,
    durationSec: Math.round(t.durationSec),
    startLatencySec: t.startLatencySec ?? undefined,
  }));

  const trimmedVerbatim = opts.verbatimSelfTranscript?.trim();
  const baseLearnerCtx: LearnerContext = opts.learnerContext ?? {
    currentBand: 6.0,
    targetBand: 7.5,
  };
  const learnerNoteParts: string[] = [];
  if (baseLearnerCtx.note) learnerNoteParts.push(baseLearnerCtx.note);
  if (trimmedVerbatim) {
    const label = opts.verbatimWindowLabel ? ` (${opts.verbatimWindowLabel})` : '';
    learnerNoteParts.push(`Bản tự chép nguyên văn đoạn vấp 30s${label}: "${trimmedVerbatim}"`);
  }

  const minutes = Math.max(0.1, summary.totalDurationSec / 60);
  const localMetrics: SpeakingLocalMetricsInput = {
    pausesOver1s: summary.combined.pauseMetrics.pausesOver1s,
    midClausePauseTimestampsSec: pauseOverview.midClauseTimestampsSec,
    wpm: summary.combined.wpm,
    hesitationRatePerMin: Number(
      (pauseOverview.midClauseTimestampsSec.length / minutes).toFixed(1),
    ),
  };

  return {
    attemptId: state.attemptId,
    kind: 'speaking',
    mode: state.style,
    durationSec: Math.max(1, summary.totalDurationSec),
    learnerContext: {
      ...baseLearnerCtx,
      note: learnerNoteParts.length > 0 ? learnerNoteParts.join(' | ') : undefined,
    },
    cueCard: state.cueCard
      ? {
          prompt: state.cueCard.prompt,
          bullets: [...state.cueCard.bullets],
          finalBullet: state.cueCard.finalBullet,
          notes: state.part2Notes.trim() || undefined,
        }
      : undefined,
    turns,
    metrics: summary.gradingMetrics,
    localMetrics,
    activeErrorBosses: opts.activeErrorBosses?.slice(0, 3),
    audioAttached: Boolean(opts.audioAttached),
    lowConfidenceWords: summary.lowConfidenceWords,
  };
}

/**
 * Adapt a fixture Claude response string to the active `attemptId` so 1-click fixture testing
 * passes GradingPanel's attemptId check cleanly.
 */
export function adaptSpeakingSampleResponse(baseResponse: string, attemptId: string): string {
  return baseResponse.replace(/"attemptId"\s*:\s*"[^"]+"/, `"attemptId": "${attemptId}"`);
}

// ---------------------------------------------------------------------------
// Display / Copy Helpers
// ---------------------------------------------------------------------------

export function getPartTransitionCopy(part: MockPart): {
  badge: string;
  titleVi: string;
  subtitleVi: string;
  examinerIntroEn: string;
} {
  switch (part) {
    case '1':
      return {
        badge: 'PART 1 · ~4 PHÚT',
        titleVi: 'Giới thiệu & Chủ đề quen thuộc',
        subtitleVi: 'Trả lời tự nhiên 2–3 câu theo khung Answer → Reason → Example (tối đa 45s/câu).',
        examinerIntroEn:
          'Good morning. In this first part, I would like to ask you some questions about yourself and familiar everyday topics.',
      };
    case '2':
      return {
        badge: 'PART 2 · 1P CHUẨN BỊ + 2P NÓI',
        titleVi: 'Individual Long Turn (Cue Card)',
        subtitleVi: 'Bạn có 60 giây ghi chú ý chính, sau đó nói liên tục từ 1:40 đến 2:00 phút.',
        examinerIntroEn:
          'Now I am going to give you a topic and I would like you to talk about it for one to two minutes. You have one minute to think and make some notes.',
      };
    case '3':
      return {
        badge: 'PART 3 · ~4–5 PHÚT',
        titleVi: 'Thảo luận trừu tượng & Follow-up',
        subtitleVi: 'Phân tích sâu hai chiều, so sánh và giả định; giám khảo sẽ hỏi xoáy thêm dựa trên câu trả lời.',
        examinerIntroEn:
          'We have been talking about that topic, and now I would like to discuss with you some more general questions related to it.',
      };
  }
}

export function formatClockMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Zero-AI v2 Helpers: Pause Markers, Verbatim 30s Window, Memorization, Boss,
// Calibrated Band Interval, Take 2 HUD, 300-Recording Cap, Mastery XP, Master Stories, Reverse-S
// ---------------------------------------------------------------------------

export const MASTER_STORIES_KV_KEY = 's1_master_stories_user';
export const MAX_RETAINED_AUDIO_RECORDINGS = 300;
/** Shared daily Mastery XP cap key (400 XP/day across Speaking & core mastery economy). */
export const S1_DAILY_MASTERY_XP_KV_KEY = 'daily_mastery_xp_v1';
const LEGACY_S1_DAILY_XP_KV_KEY = 's1_daily_mastery_xp';
const S2_DAILY_XP_DATE_KV_KEY = 's2_daily_mastery_xp_date';
const S2_DAILY_XP_AMOUNT_KV_KEY = 's2_daily_mastery_xp_amount';

export type MasterStoryPersonalizationMap = Record<string, Record<string, string>>;

export interface SessionPauseOverview {
  primaryTurnId: string | null;
  primaryTurnDurationSec: number;
  markers: HesitationPauseMarker[];
  midClauseTimestampsSec: number[];
  worstWindow: HesitationWindow | null;
}

/**
 * Pick the primary turn (prefer Part 2 long turn, otherwise longest completed turn with VAD)
 * and extract mid-clause pause markers + worst 25–35s hesitation window for the Verbatim Gate.
 */
export function extractSessionPauseMarkers(state: MockExamState): SessionPauseOverview {
  const turns = state.completedTurns;
  if (turns.length === 0) {
    return {
      primaryTurnId: null,
      primaryTurnDurationSec: 0,
      markers: [],
      midClauseTimestampsSec: [],
      worstWindow: null,
    };
  }

  const primaryTurn =
    turns.find((t) => t.turnKind === 'part2_long') ??
    [...turns].sort((a, b) => b.durationSec - a.durationSec)[0] ??
    turns[0];

  const allMidClauseTimestamps: number[] = [];
  let runningOffsetSec = 0;
  for (const turn of turns) {
    const turnMarkers = classifyPauseMarkers(turn.vadSummary);
    for (const m of turnMarkers) {
      if (m.kind === 'mid_clause') {
        allMidClauseTimestamps.push(Number((runningOffsetSec + m.startSec).toFixed(1)));
      }
    }
    runningOffsetSec += Math.max(0, turn.durationSec);
  }

  const primaryMarkers = classifyPauseMarkers(primaryTurn.vadSummary);
  let worstWindow = findHighestHesitationWindow(primaryTurn.vadSummary, {
    minWindowSec: 25,
    maxWindowSec: 35,
    targetWindowSec: 30,
  });

  if (!worstWindow && primaryTurn.durationSec > 0) {
    const endSec = Math.min(30, primaryTurn.durationSec);
    worstWindow = {
      startSec: 0,
      endSec: Number(endSec.toFixed(1)),
      durationSec: Number(endSec.toFixed(1)),
      pauseCount: 0,
      midClausePauseCount: 0,
      totalHesitationSec: 0,
      densityScore: 0,
      pauseTimestampsSec: [],
    };
  }

  return {
    primaryTurnId: primaryTurn.turnId,
    primaryTurnDurationSec: primaryTurn.durationSec,
    markers: primaryMarkers,
    midClauseTimestampsSec: allMidClauseTimestamps,
    worstWindow,
  };
}

/**
 * Check candidate's transcript or self-transcription against all visible Band 8 model samples
 * & phrases for rote memorization (`>= 60%` 3-gram overlap).
 */
export function checkTranscriptMemorization(
  transcript: string,
  state: MockExamState | null,
  phrases: readonly SpeakingPhrase[] = [],
): NgramOverlapResult {
  const references: string[] = [];
  if (state?.cueCard?.band8Sample.text) {
    references.push(state.cueCard.band8Sample.text);
  }
  if (state) {
    for (const turn of state.turns) {
      if (turn.areSample) {
        references.push(
          `${turn.areSample.answer} ${turn.areSample.reason} ${turn.areSample.example}`,
        );
      }
    }
  }
  for (const p of phrases) {
    if (p.example) references.push(p.example);
    if (p.phrase) references.push(p.phrase);
  }
  return computeNgramOverlap(transcript, references, { n: 3, threshold: 0.6 });
}

// ---------------------------------------------------------------------------
// Boss Integration (`INV-PED-05`) & Calibrated Band Summary (`INV-PED-02`)
// ---------------------------------------------------------------------------

const SPEAKING_V1_TAG_TO_BOSS_CODE: Partial<Record<string, string>> = {
  article: 'ART-MISSING-SG',
  plural: 'MORPH-PLURAL-IRREG',
  sva: 'SVA-THERE-ARE',
  tense: 'TENSE-PAST-NARRATIVE',
  word_form: 'MORPH-NOUN-VERB-CONF',
  preposition: 'PREP-DEPEND-ON',
  run_on: 'SYN-COMMA-SPLICE',
  fragment: 'SYN-FRAGMENT-SUBORD',
  l1_collocation: 'COL-MAKE-DO',
};

/**
 * Extract canonical Error Boss detections from `SpeakingResult` (`s-2.0` or `s-1.0`)
 * for `recordRealOutputInDb` (`INV-PED-05`: 3 consecutive clean real outputs to defeat a Boss).
 */
export function extractBossErrorsFromSpeakingResult(
  result: SpeakingResult,
): DetectedOutputError[] {
  const detected: DetectedOutputError[] = [];
  const countedCodes = new Set<string>();

  if (isSpeakingResultV2(result)) {
    for (const rec of result.bossRecurrence ?? []) {
      if (!rec.recurred || !isValidErrorBossCode(rec.code)) continue;
      countedCodes.add(rec.code);
      const count = Math.max(1, rec.count);
      for (let i = 0; i < count; i++) {
        detected.push({ code: rec.code, quote: rec.quotes[i] ?? rec.quotes[0] });
      }
    }

    const criteriaList = [
      result.criteria.FC,
      result.criteria.LR,
      result.criteria.GRA,
      result.criteria.P,
    ];
    for (const crit of criteriaList) {
      for (const issue of crit.issues) {
        if (issue.errorCode && isValidErrorBossCode(issue.errorCode) && !countedCodes.has(issue.errorCode)) {
          detected.push({ code: issue.errorCode, quote: issue.quote });
        } else if (!issue.errorCode) {
          const fallback = SPEAKING_V1_TAG_TO_BOSS_CODE[issue.errorTag];
          if (fallback && isValidErrorBossCode(fallback) && !countedCodes.has(fallback)) {
            detected.push({ code: fallback, quote: issue.quote });
          }
        }
      }
    }
    return detected;
  }

  // Legacy s-1.0 fallback mapping
  const v1Criteria = [
    result.criteria.FC,
    result.criteria.LR,
    result.criteria.GRA,
    result.criteria.P,
  ];
  for (const crit of v1Criteria) {
    for (const issue of crit.issues) {
      const mapped = SPEAKING_V1_TAG_TO_BOSS_CODE[issue.errorTag];
      if (mapped && isValidErrorBossCode(mapped)) {
        detected.push({ code: mapped, quote: issue.quote });
      }
    }
  }
  return detected;
}

export interface SpeakingCalibratedEvaluation {
  range: CalibratedBandInterval;
  evidenceQuotes: string[];
  meetsMinEvidence: boolean;
  pronunciationConfidence: 'low' | 'medium' | 'high';
  pronunciationNoteVi: string;
}

/**
 * Build calibrated Speaking band range (`INV-PED-02`: e.g. "7.0 – 7.5 · ước lượng")
 * with >= 3 verbatim evidence quotes and pronunciation proxy/multimodal disclaimer.
 */
export function buildSpeakingCalibratedEvaluation(
  result: SpeakingResult,
  overallBand: number,
  rawAverage?: number,
): SpeakingCalibratedEvaluation {
  const bands = [
    result.criteria.FC.band,
    result.criteria.LR.band,
    result.criteria.GRA.band,
    result.criteria.P.band,
  ];
  const spread = Math.max(...bands) - Math.min(...bands);
  const rawScore = rawAverage ?? bands.reduce((a, b) => a + b, 0) / 4;
  const effectiveConfidence =
    result.pronunciationConfidence === 'low' ? 'low' : result.confidence;

  const range = computeCalibratedBandRange(rawScore || overallBand, {
    confidence: effectiveConfidence,
    criterionSpread: spread,
  });

  const quoteSet = new Set<string>();
  const evidenceQuotes: string[] = [];
  const pushQuote = (q: string | undefined) => {
    const clean = q?.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (quoteSet.has(key)) return;
    quoteSet.add(key);
    evidenceQuotes.push(clean);
  };

  const criteriaList = [
    result.criteria.FC,
    result.criteria.LR,
    result.criteria.GRA,
    result.criteria.P,
  ];
  for (const crit of criteriaList) {
    if ('evidenceSentences' in crit && Array.isArray(crit.evidenceSentences)) {
      for (const s of crit.evidenceSentences) pushQuote(s);
    }
    for (const s of crit.strengths) pushQuote(s.quote);
    for (const iss of crit.issues) pushQuote(iss.quote);
  }

  const pronunciationNoteVi =
    result.pronunciationConfidence === 'high'
      ? 'Phát âm được chấm trực tiếp từ file âm thanh (.m4a/.webm) với độ tin cậy cao.'
      : result.pronunciationConfidence === 'medium'
        ? 'Phát âm được chấm từ file âm thanh (.m4a/.webm) ở mức độ tin cậy trung bình. ' +
          PRONUNCIATION_PROXY_DISCLAIMER_VI
        : PRONUNCIATION_PROXY_DISCLAIMER_VI;

  return {
    range,
    evidenceQuotes,
    meetsMinEvidence: evidenceQuotes.length >= 3,
    pronunciationConfidence: result.pronunciationConfidence,
    pronunciationNoteVi,
  };
}

// ---------------------------------------------------------------------------
// Take 2 Cue Card Upgrade HUD & Delta Comparison
// ---------------------------------------------------------------------------

function shortenTrigger(raw: string, maxWords = 5): string {
  const clean = raw.replace(/^[-•*\d.)\s]+/, '').replace(/\s+/g, ' ').trim();
  const words = clean.split(' ').filter(Boolean);
  if (words.length <= maxWords) return clean;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

/**
 * Construct Take 2 Cue Card Upgrade HUD:
 * ALWAYS enforces concise triggers (5 keywords + 3 C1 chunks + 2 grammar/ending reminders)
 * and strips full scripts to prevent rote reading.
 */
export function buildTake2CueCardHud(
  state: MockExamState,
  options: {
    gradedResult?: SpeakingResult | null;
    phrases?: readonly SpeakingPhrase[];
    masterStories?: readonly MasterStory[];
    personalization?: MasterStoryPersonalizationMap;
  } = {},
): CueCardUpgradeHud {
  if (options.gradedResult && isSpeakingResultV2(options.gradedResult)) {
    const hud = options.gradedResult.cueCardUpgradeHud;
    return {
      keywords: hud.keywords.slice(0, 5).map((k) => shortenTrigger(k, 5)),
      c1Chunks: hud.c1Chunks.slice(0, 3),
      grammarReminders: hud.grammarReminders.slice(0, 3),
    };
  }

  const keywords: string[] = [];
  const pushKw = (raw: string) => {
    const short = shortenTrigger(raw, 4);
    if (short && !keywords.includes(short) && keywords.length < 5) {
      keywords.push(short);
    }
  };

  // 1. User's own Part 2 prep notes first
  if (state.part2Notes.trim()) {
    for (const line of state.part2Notes.split(/[\n,;•-]+/)) {
      pushKw(line);
    }
  }

  // 2. Recommended Master Story personalized slots
  const recStories = findRecommendedMasterStories(
    options.masterStories ?? [],
    state.cueCard,
  );
  const topStory = recStories[0]?.story;
  if (topStory && options.personalization?.[topStory.id]) {
    for (const val of Object.values(options.personalization[topStory.id])) {
      pushKw(val);
    }
  }

  // 3. Cue card sample notes / bullets fallback
  if (state.cueCard) {
    for (const note of state.cueCard.sampleNotes) pushKw(note);
    for (const bullet of state.cueCard.bullets) pushKw(bullet);
  }
  if (keywords.length < 5) {
    for (const turn of state.completedTurns) {
      pushKw(turn.questionText);
    }
  }
  while (keywords.length < 5) {
    const defaults = [
      'Bối cảnh thật',
      'Chi tiết cụ thể',
      'Khoảnh khắc đáng nhớ',
      'Cảm xúc cá nhân',
      'Bài học đọng lại',
    ];
    pushKw(defaults[keywords.length] ?? 'Ý chính');
  }

  const c1Chunks: string[] = [];
  if (topStory) {
    for (const ch of topStory.universalC1Chunks) {
      if (c1Chunks.length < 3) c1Chunks.push(ch);
    }
  }
  for (const ph of options.phrases ?? []) {
    if (c1Chunks.length >= 3) break;
    if (!c1Chunks.includes(ph.phrase)) c1Chunks.push(ph.phrase);
  }
  const fallbackChunks = [
    'what really stuck with me was...',
    'looking back on it now...',
    'far more rewarding than I expected',
  ];
  for (const ch of fallbackChunks) {
    if (c1Chunks.length < 3) c1Chunks.push(ch);
  }

  const grammarReminders: string[] = [
    'Giữ nhất quán thì Quá khứ đơn khi kể trải nghiệm đã qua',
    'Bật rõ âm cuối /t/, /d/, /s/ và giữ mạch nói tránh khựng > 1 giây',
  ];

  return {
    keywords: keywords.slice(0, 5),
    c1Chunks: c1Chunks.slice(0, 3),
    grammarReminders,
  };
}

export interface Take2Comparison {
  take1: SpeechMetrics;
  take2: SpeechMetrics;
  deltaWpm: number;
  deltaPausesOver1s: number;
  deltaLongPausesPerMin: number;
  deltaMeanRunLength: number;
  improved: boolean;
  summaryVi: string;
}

export function compareTake2Metrics(
  take1: SpeechMetrics,
  take2: SpeechMetrics,
): Take2Comparison {
  const deltaWpm = Number((take2.wpm - take1.wpm).toFixed(1));
  const deltaPausesOver1s =
    take2.pauseMetrics.pausesOver1s - take1.pauseMetrics.pausesOver1s;
  const deltaLongPausesPerMin = Number(
    (take2.pauseMetrics.longPausesPerMin - take1.pauseMetrics.longPausesPerMin).toFixed(2),
  );
  const deltaMeanRunLength = Number(
    (take2.pauseMetrics.meanRunLength - take1.pauseMetrics.meanRunLength).toFixed(1),
  );

  const highlights: string[] = [];
  if (deltaPausesOver1s < 0) {
    highlights.push(`giảm ${Math.abs(deltaPausesOver1s)} khoảng khựng > 1s`);
  }
  if (deltaLongPausesPerMin < 0) {
    highlights.push(`giảm ngừng dài ${Math.abs(deltaLongPausesPerMin).toFixed(1)} lần/phút`);
  }
  if (deltaMeanRunLength > 0.5) {
    highlights.push(`mạch nói dài thêm +${deltaMeanRunLength.toFixed(1)} từ/nhịp`);
  }
  if (deltaWpm > 5 && take1.wpm < 130) {
    highlights.push(`tốc độ tăng +${deltaWpm.toFixed(0)} WPM`);
  }

  const improved = highlights.length > 0;
  const summaryVi = improved
    ? `Take 2 mượt rõ so với Lần 1: ${highlights.join(', ')}.`
    : 'Đã hoàn tất Take 2 — nghe đối chiếu Lần 1 và Lần 2 để cảm nhận độ chắc giọng.';

  return {
    take1,
    take2,
    deltaWpm,
    deltaPausesOver1s,
    deltaLongPausesPerMin,
    deltaMeanRunLength,
    improved,
    summaryVi,
  };
}

// ---------------------------------------------------------------------------
// Master Stories Personalization & Recommendation (`story_chaining_map_15.json`)
// ---------------------------------------------------------------------------

export function parseMasterStoryPersonalization(raw: unknown): MasterStoryPersonalizationMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: MasterStoryPersonalizationMap = {};
  for (const [storyId, slots] of Object.entries(raw as Record<string, unknown>)) {
    if (!slots || typeof slots !== 'object' || Array.isArray(slots)) continue;
    const cleanSlots: Record<string, string> = {};
    for (const [k, v] of Object.entries(slots as Record<string, unknown>)) {
      if (typeof v === 'string') {
        cleanSlots[k] = v;
      }
    }
    out[storyId] = cleanSlots;
  }
  return out;
}

export async function loadMasterStoryPersonalization(
  database: LexiconV3DB = defaultDb,
): Promise<MasterStoryPersonalizationMap> {
  try {
    const row = await database.kv.get(MASTER_STORIES_KV_KEY);
    return parseMasterStoryPersonalization(row?.value);
  } catch {
    return {};
  }
}

export async function saveMasterStoryPersonalization(
  map: MasterStoryPersonalizationMap,
  database: LexiconV3DB = defaultDb,
): Promise<void> {
  await database.kv.put({ key: MASTER_STORIES_KV_KEY, value: map });
}

export interface RecommendedMasterStory {
  story: MasterStory;
  matchedCueCard: MasterStoryMappedCueCard | null;
  isExactMatch: boolean;
}

/**
 * Match the active Part 2 Cue Card against the 15 Master Stories:
 * 1) Exact `cueCardId` match (includes tailored 4-step pivot instructions),
 * 2) Category match (`primaryCategories` includes `cueCard.category`).
 */
export function findRecommendedMasterStories(
  stories: readonly MasterStory[],
  cueCard: SpeakingCueCard | null | undefined,
): RecommendedMasterStory[] {
  if (stories.length === 0) return [];
  if (!cueCard) {
    return stories.map((story) => ({
      story,
      matchedCueCard: null,
      isExactMatch: false,
    }));
  }

  const exact: RecommendedMasterStory[] = [];
  const byCategory: RecommendedMasterStory[] = [];
  const rest: RecommendedMasterStory[] = [];

  for (const story of stories) {
    const mapped = story.mappedCueCards.find((m) => m.cueCardId === cueCard.id) ?? null;
    if (mapped) {
      exact.push({ story, matchedCueCard: mapped, isExactMatch: true });
    } else if (story.primaryCategories.includes(cueCard.category)) {
      byCategory.push({
        story,
        matchedCueCard: story.mappedCueCards[0] ?? null,
        isExactMatch: false,
      });
    } else {
      rest.push({ story, matchedCueCard: null, isExactMatch: false });
    }
  }

  return [...exact, ...byCategory, ...rest];
}

// ---------------------------------------------------------------------------
// 300-Recording Retention Cap (`00-SPEC` §7 & `G5`)
// Keeps at most 300 most recent recordings with `audioBlob`; strips oldest
// blobs while preserving transcripts, metrics, and grading results.
// ---------------------------------------------------------------------------

export async function pruneExcessRecordingBlobs(
  database: LexiconV3DB = defaultDb,
  maxAudioRecordings = MAX_RETAINED_AUDIO_RECORDINGS,
): Promise<{ prunedCount: number; freedBytes: number }> {
  const safeCap = Math.max(1, Math.floor(maxAudioRecordings));
  let prunedCount = 0;
  let freedBytes = 0;

  await database.transaction('rw', database.recordings, async () => {
    const all = await database.recordings.toArray();
    const withAudio = all
      .filter((r) => r.id !== undefined && r.audioBlob != null)
      .sort((a, b) => b.createdAt - a.createdAt || (b.id ?? 0) - (a.id ?? 0));

    if (withAudio.length <= safeCap) return;

    const toPrune = withAudio.slice(safeCap);
    for (const rec of toPrune) {
      if (rec.id === undefined) continue;
      freedBytes += rec.audioBytes;
      prunedCount += 1;
      await database.recordings.update(rec.id, {
        audioBlob: null,
        audioBytes: 0,
      });
    }
  });

  return { prunedCount, freedBytes };
}

// ---------------------------------------------------------------------------
// Mastery XP Persistence via `awardMasteryXp` (`D-MAX-06` / `INV-PED-04`)
// ---------------------------------------------------------------------------

interface DailyMasteryXpRecord {
  date: string;
  earned: number;
}

function getLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function awardS1MasteryXp(
  event: MasteryXpEventType,
  options: {
    isRepeat?: boolean;
    isRetry?: boolean;
    database?: LexiconV3DB;
    now?: Date;
  } = {},
): Promise<MasteryXpAwardResult> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? new Date();
  const todayKey = getLocalDateKey(now);

  let dailyEarned = 0;
  try {
    const [sharedRow, legacyS1Row, s2DateRow, s2AmtRow] = await Promise.all([
      database.kv.get(S1_DAILY_MASTERY_XP_KV_KEY),
      database.kv.get(LEGACY_S1_DAILY_XP_KV_KEY),
      database.kv.get(S2_DAILY_XP_DATE_KV_KEY),
      database.kv.get(S2_DAILY_XP_AMOUNT_KV_KEY),
    ]);
    const sharedVal = sharedRow?.value as DailyMasteryXpRecord | undefined;
    const legacyVal = legacyS1Row?.value as DailyMasteryXpRecord | undefined;
    const sharedEarned =
      sharedVal && sharedVal.date === todayKey && typeof sharedVal.earned === 'number'
        ? Math.max(0, sharedVal.earned)
        : 0;
    const legacyEarned =
      legacyVal && legacyVal.date === todayKey && typeof legacyVal.earned === 'number'
        ? Math.max(0, legacyVal.earned)
        : 0;
    const s2Earned =
      s2DateRow?.value === todayKey && typeof s2AmtRow?.value === 'number'
        ? Math.max(0, s2AmtRow.value)
        : 0;
    dailyEarned = Math.max(sharedEarned, legacyEarned, s2Earned);
  } catch {
    dailyEarned = 0;
  }

  const result = awardMasteryXp({
    event,
    dailyXpEarnedSoFar: dailyEarned,
    isRepeat: options.isRepeat,
    isRetry: options.isRetry,
  });

  if (result.awardedXp > 0) {
    try {
      if (!result.bypassedDailyCap) {
        await Promise.all([
          database.kv.put({
            key: S1_DAILY_MASTERY_XP_KV_KEY,
            value: { date: todayKey, earned: result.nextDailyCappedXp },
          }),
          database.kv.put({ key: S2_DAILY_XP_DATE_KV_KEY, value: todayKey }),
          database.kv.put({ key: S2_DAILY_XP_AMOUNT_KV_KEY, value: result.nextDailyCappedXp }),
        ]);
      }
      const profile = await profileRepo.getOrCreate(database);
      await profileRepo.update({ xp: profile.xp + result.awardedXp }, database);
    } catch {
      // Keep UI resilient in restricted storage
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Reverse Speaking (`Ngược-S · Học từ mẫu` & Phrase Harvest · §3.19)
// 4 Steps:
//   1. listen_model: Nghe/đọc câu trả lời mẫu Band 8 (văn nói)
//   2. harvest_3_chunks: Lọc 3 cụm + đánh dấu khung triển khai ý
//   3. speak_personal: Ẩn mẫu → trả lời bằng trải nghiệm thật dùng 3 cụm + ghi âm/nghe lại
//   4. transfer_new_question: Câu hỏi khác dùng lại 3 cụm → Phrase Harvest vào V1
// ---------------------------------------------------------------------------

export type ReverseSpeakingStep =
  | 'listen_model'
  | 'harvest_3_chunks'
  | 'speak_personal'
  | 'transfer_new_question'
  | 'completed';

export interface ReverseSpeakingChunkOption {
  id: string;
  phrase: string;
  band6Equivalent?: string;
  usageVi: string;
  example?: string;
  audio?: string;
}

export interface ReverseSpeakingLesson {
  id: string;
  sourcePrompt: string;
  sourceBullets: string[];
  modelAnswerEn: string;
  modelAudioPath?: string;
  structureNotesVi: string[];
  chunkOptions: ReverseSpeakingChunkOption[];
  transferQuestion: string;
  transferHintVi: string;
}

export interface ReverseSpeakingState {
  lesson: ReverseSpeakingLesson;
  step: ReverseSpeakingStep;
  selectedChunkIds: string[];
  selectedStructureNote: string;
  personalTranscript: string;
  transferTranscript: string;
  hasPersonalRecording: boolean;
  hasTransferRecording: boolean;
  harvestedIds: string[];
}

export function buildReverseSpeakingLessons(
  part2Cards: readonly SpeakingCueCard[],
  phrases: readonly SpeakingPhrase[],
  part3Sets: readonly SpeakingPart3Set[],
): ReverseSpeakingLesson[] {
  return part2Cards.slice(0, 12).map((card, idx) => {
    const linkedP3 =
      part3Sets.find((s) => s.id === card.linkedPart3Id || s.linkedCueCardId === card.id) ??
      part3Sets[idx % Math.max(1, part3Sets.length)];
    const transferQ =
      linkedP3?.questions[0]?.text ??
      card.roundingOffQs[0] ??
      'How do experiences like this shape people in the long run?';

    // Pick 6 natural phrases as harvest candidates (prefer phrases appearing in model or varied functions)
    const lowerModel = card.band8Sample.text.toLowerCase();
    const sortedPhrases = [...phrases].sort((a, b) => {
      const aIn = lowerModel.includes(a.phrase.toLowerCase()) ? 0 : 1;
      const bIn = lowerModel.includes(b.phrase.toLowerCase()) ? 0 : 1;
      return aIn - bIn;
    });

    const chunkOptions: ReverseSpeakingChunkOption[] = sortedPhrases
      .slice(0, 6)
      .map((p) => ({
        id: p.id,
        phrase: p.phrase,
        band6Equivalent: p.band6Equivalent,
        usageVi: p.usageVi,
        example: p.example,
        audio: p.audio,
      }));

    return {
      id: `rev-s:${card.id}`,
      sourcePrompt: card.prompt,
      sourceBullets: [...card.bullets, card.finalBullet],
      modelAnswerEn: card.band8Sample.text,
      modelAudioPath: card.audio,
      structureNotesVi: [
        'Mở thẳng chủ đề + bối cảnh thật (15 giây)',
        'Kể 1 chi tiết cụ thể sống động thay vì nói chung chung (45 giây)',
        'Chốt cảm nhận & góc nhìn hiện tại bằng 1 cụm C1 (20 giây)',
      ],
      chunkOptions,
      transferQuestion: transferQ,
      transferHintVi:
        'Chuyển 3 cụm vừa lọc sang góc nhìn tổng quát hơn (không lặp lại câu chuyện cũ).',
    };
  });
}

export function createReverseSpeakingState(lesson: ReverseSpeakingLesson): ReverseSpeakingState {
  return {
    lesson,
    step: 'listen_model',
    selectedChunkIds: [],
    selectedStructureNote: lesson.structureNotesVi[0] ?? '',
    personalTranscript: '',
    transferTranscript: '',
    hasPersonalRecording: false,
    hasTransferRecording: false,
    harvestedIds: [],
  };
}

export function toggleReverseChunkSelection(
  state: ReverseSpeakingState,
  chunkId: string,
  maxChunks = 3,
): ReverseSpeakingState {
  const exists = state.selectedChunkIds.includes(chunkId);
  if (exists) {
    return {
      ...state,
      selectedChunkIds: state.selectedChunkIds.filter((id) => id !== chunkId),
    };
  }
  if (state.selectedChunkIds.length >= maxChunks) {
    return state;
  }
  return {
    ...state,
    selectedChunkIds: [...state.selectedChunkIds, chunkId],
  };
}

export function advanceReverseSpeakingStep(state: ReverseSpeakingState): ReverseSpeakingState {
  switch (state.step) {
    case 'listen_model':
      return { ...state, step: 'harvest_3_chunks' };
    case 'harvest_3_chunks':
      if (state.selectedChunkIds.length < 3) return state;
      return { ...state, step: 'speak_personal' };
    case 'speak_personal':
      return { ...state, step: 'transfer_new_question' };
    case 'transfer_new_question':
      return { ...state, step: 'completed' };
    case 'completed':
      return state;
  }
}

export interface ReverseChunkUsageCheck {
  usedChunks: string[];
  missingChunks: string[];
  usedCount: number;
  totalTarget: number;
  memorization: NgramOverlapResult;
}

/**
 * Evaluate how many of the 3 chosen C1 chunks were actively used in the learner's own answer,
 * AND check for `>= 60%` 3-gram memorization overlap against the model answer.
 */
export function evaluateReverseSpeakingAnswer(
  transcript: string,
  chosenChunks: readonly ReverseSpeakingChunkOption[],
  modelAnswerEn: string,
): ReverseChunkUsageCheck {
  const normAnswer = transcript.toLowerCase();
  const usedChunks: string[] = [];
  const missingChunks: string[] = [];

  for (const ch of chosenChunks) {
    const cleanPhrase = ch.phrase
      .toLowerCase()
      .replace(/\.{2,}/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const coreWords = cleanPhrase.split(' ').filter((w) => w.length >= 3);
    const exactMatch = cleanPhrase.length > 0 && normAnswer.includes(cleanPhrase);
    const fuzzyCoreMatch =
      coreWords.length >= 2 &&
      coreWords.filter((w) => normAnswer.includes(w)).length >= Math.ceil(coreWords.length * 0.75);

    if (exactMatch || fuzzyCoreMatch) {
      usedChunks.push(ch.phrase);
    } else {
      missingChunks.push(ch.phrase);
    }
  }

  const memorization = computeNgramOverlap(transcript, [modelAnswerEn], {
    n: 3,
    threshold: 0.6,
  });

  return {
    usedChunks,
    missingChunks,
    usedCount: usedChunks.length,
    totalTarget: chosenChunks.length,
    memorization,
  };
}
