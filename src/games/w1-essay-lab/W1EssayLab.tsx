import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileEdit,
  Filter,
  FolderKanban,
  Lightbulb,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  ChartKind,
  EssayType,
  Topic,
  WritingTask1Prompt,
  WritingTask2Prompt,
} from '../../core/content/schemas';
import { resolveAssetUrl } from '../../core/content/loaders';
import {
  computeCalibratedBandRange,
  isWritingResult,
  isWritingResultV2,
  type PreviousIssueRef,
  type SrsFeedbackItem,
  type TwoStageUnlockState,
  type WritingCapOptions,
  type WritingCriteriaBands,
  type WritingResult,
} from '../../core/grading';
import {
  awardMasteryXp,
  claimDailyMasteryXpInDb,
  readDailyMasteryXpEarnedInDb,
} from '../../core/gamification/xp';
import { playSfx, sfxEngine } from '../../core/audio/sfx';
import { registerProgressSaver } from '../../core/adaptive/progressSaver';
import { formatBandLabel } from '../../core/adaptive/sessionLevel';
import { db, type AttemptRecord, type EssayRecord } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { bandRepo } from '../../core/storage/repos/bandRepo';
import { essayRepo, type EssayDraftRecord } from '../../core/storage/repos/essayRepo';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import {
  computeW1PersonalVocabTransfer,
  incrementVocabOutputUsage,
  pickW1VocabChips,
  textContainsVocabLemma,
} from '../../core/vocab/gymEngines';
import type { PersonalVocabRecord } from '../../core/vocab/types';
import {
  Button,
  Card,
  EmptyState,
  LiveCard,
  Mascot,
  Modal,
  Pill,
  RecapScreen,
  Sheet,
  Skeleton,
  Timer,
} from '../../design/components';
import { clearFxCanvas, emit, haptic, numberPop, useFxTier } from '../../design/fx';
import { dur, spring } from '../../design/motion';
import {
  getTopActiveBossesFromDb,
  recordRealOutputInDb,
} from '../../core/boss/bossRepo';
import type { ActiveBossSummary } from '../../core/boss/engine';
import { lintSurfaceText } from '../../core/text/surfaceLint';
import { ConnectorDiet, analyzeConnectorDiet } from '../_shared/ConnectorDiet';
import {
  EMPTY_PLAN_GATE,
  PlanGate,
  type IdeaBankEntry,
  type PlanGateDraft,
} from '../_shared/PlanGate';
import {
  ChartRenderer,
  GradingPanel,
  emitProfileUpdated,
  syncCharmUnlocks,
  useCharms,
  type CharmEvaluationResult,
  type GradingPanelGradedPayload,
} from '../_shared';
import type { GameProps } from '../registry';
import {
  advanceLifecycle,
  buildTask1Checklist,
  buildTask2Checklist,
  canReviseEssay,
  CHART_KIND_LABELS_VI,
  CLICHE_CATEGORY_LABELS_VI,
  compareRevisionBands,
  createInitialLifecycle,
  createWritingPacketInput,
  detectPasteEvent,
  ESSAY_TYPE_LABELS_VI,
  evaluateTimerWarning,
  evaluateWordCount,
  evaluateWritingMiniGoals,
  extractAcademicTargetPhrases,
  extractBossErrorsFromGradingResult,
  extractPreviousIssues,
  filterTask1Entries,
  filterTask2Prompts,
  formatClock,
  formatPromptCodeVi,
  formatTopicVi,
  getMinWords,
  IDEA_SIDE_LABELS_VI,
  KEY_FEATURE_KIND_LABELS_VI,
  MAX_REVISIONS_PER_ESSAY,
  pickSuggestedTask2,
  scanCliches,
  type EssayLifecycleState,
  type EssayMode,
  type RevisionComparison,
  type WritingMiniGoalsSummary,
  type WritingTaskType,
} from './engine';
import {
  loadCliches,
  loadIdeaBank120,
  loadTask1Index,
  loadTask1Prompt,
  loadTask2Prompts,
  type ClicheEntry,
  type Task1IndexEntry,
} from './writingLoader';

// ---------------------------------------------------------------------------
// Constants & Helpers
// ---------------------------------------------------------------------------

const NOTE_CRITERION_COLOR: Record<'TR' | 'CC' | 'LR' | 'GRA', string> = {
  TR: 'var(--color-writing)',
  CC: 'var(--color-info)',
  LR: 'var(--color-vocab)',
  GRA: 'var(--color-correct)',
};

function makeSimpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36).slice(0, 8);
}

// ---------------------------------------------------------------------------
// Sub-component: 3-Star Mini-Goals Award Strip (01-GAME.md §6.3)
// ---------------------------------------------------------------------------

const WritingStarsStrip: React.FC<{
  summary: WritingMiniGoalsSummary;
  examMode: boolean;
}> = ({ summary, examMode }) => {
  const fx = useFxTier({ examMode });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [litCount, setLitCount] = useState(examMode || !fx.allowE1Slide ? summary.starsEarned : 0);
  const animatedRef = useRef(false);

  useEffect(() => {
    if (examMode) return;
    if (!fx.allowE1Slide) {
      setLitCount(summary.starsEarned);
      return;
    }
    if (animatedRef.current) {
      setLitCount(summary.starsEarned);
      return;
    }
    animatedRef.current = true;
    setLitCount(0);
    const timers: number[] = [];
    for (let i = 1; i <= summary.starsEarned; i++) {
      const idx = i;
      const t = window.setTimeout(() => {
        setLitCount(idx);
        playSfx('tick', { rate: 1 + idx * 0.12, examMode: false });
        if (fx.allowParticles && containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          emit('star', {
            x: rect.left + Math.min(rect.width - 32, 48 + idx * 36),
            y: Math.max(72, rect.top + 28),
            count: 8,
            examMode: false,
          });
        }
      }, idx * 180);
      timers.push(t);
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [summary.starsEarned, examMode, fx.allowE1Slide, fx.allowParticles]);

  if (examMode) return null;

  return (
    <Card padding="md" className="space-y-3" data-testid="w1-stars-award">
      <div ref={containerRef} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img
            src={resolveAssetUrl('assets/icons/fluent/ui/xp.webp')}
            alt=""
            aria-hidden="true"
            width={32}
            height={32}
            loading="eager"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              3 mục tiêu nhỏ trong bài viết
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Đạt {summary.starsEarned}/3 ngôi sao kỹ thuật viết học thuật
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1.5"
          role="img"
          aria-label={`Đạt ${summary.starsEarned} trên 3 ngôi sao`}
          data-testid="w1-stars-count"
        >
          {[1, 2, 3].map((n) => {
            const lit = n <= litCount;
            return (
              <motion.span
                key={n}
                initial={false}
                animate={
                  lit && fx.allowE1Slide
                    ? { scale: [0.85, 1.06, 1], opacity: 1 }
                    : { scale: 1, opacity: lit ? 1 : 0.45 }
                }
                transition={fx.allowE1Slide ? spring.bouncy : { duration: dur.instant }}
                className="inline-flex"
              >
                <Star
                  className="w-6 h-6"
                  style={{
                    color: lit ? 'var(--color-writing)' : 'var(--color-text-faint)',
                    fill: lit ? 'var(--color-writing)' : 'transparent',
                  }}
                />
              </motion.span>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {summary.goals.map((goal) => (
          <div
            key={goal.id}
            data-testid={`w1-goal-${goal.id}`}
            className="rounded-[var(--radius-sm)] border p-3 space-y-1"
            style={{
              backgroundColor: goal.achieved
                ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                : 'var(--color-surface-2)',
              borderColor: goal.achieved ? 'var(--color-correct)' : 'var(--color-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                {goal.achieved ? '✓ ' : '○ '}
                {goal.labelVi}
              </span>
              <span
                className="text-xs font-mono font-semibold shrink-0"
                style={{ color: goal.achieved ? 'var(--color-correct)' : 'var(--color-text-dim)' }}
              >
                {goal.progressText}
              </span>
            </div>
            <p className="text-xs leading-snug" style={{ color: 'var(--color-text-dim)' }}>
              {goal.detailVi}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Band 8.0 Model Viewer with Highlighted Notes
// ---------------------------------------------------------------------------

const Band8ModelViewer: React.FC<{
  taskType: WritingTaskType;
  task1Prompt: WritingTask1Prompt | null;
  task2Prompt: WritingTask2Prompt | null;
}> = ({ taskType, task1Prompt, task2Prompt }) => {
  const [activeNoteIdx, setActiveNoteIdx] = useState<number | null>(null);

  if (taskType === 'task1' && task1Prompt) {
    return (
      <Card padding="md" className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
            <Award className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
            Bài mẫu Band 8.0 · Biểu đồ ({task1Prompt.band8Model.wordCount} từ)
          </h3>
        </div>

        <div
          className="rounded-[var(--radius-sm)] p-3 space-y-1.5 border"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-writing)' }}>
            Gợi ý câu tổng quan mẫu
          </p>
          {task1Prompt.overviewModels.map((ov, i) => (
            <p key={i} className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              {i + 1}. {ov}
            </p>
          ))}
        </div>

        <div
          className="reading-prose leading-relaxed whitespace-pre-line"
          style={{ color: 'var(--color-text)' }}
        >
          {task1Prompt.band8Model.text}
        </div>
      </Card>
    );
  }

  if (taskType === 'task2' && task2Prompt) {
    const { text, notes, wordCount } = task2Prompt.band8Model;
    const sortedNotes = [...notes].sort((a, b) => a.start - b.start);

    const segments: Array<{ text: string; noteIdx: number | null }> = [];
    let cursor = 0;
    sortedNotes.forEach((n, idx) => {
      const start = Math.max(cursor, Math.min(n.start, text.length));
      const end = Math.max(start, Math.min(n.end, text.length));
      if (start > cursor) {
        segments.push({ text: text.slice(cursor, start), noteIdx: null });
      }
      if (end > start) {
        segments.push({ text: text.slice(start, end), noteIdx: idx });
        cursor = end;
      }
    });
    if (cursor < text.length) {
      segments.push({ text: text.slice(cursor), noteIdx: null });
    }

    return (
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
            <Award className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
            Bài mẫu Band 8.0 · Bài luận ({wordCount} từ)
          </h3>
          <div className="flex items-center gap-2 text-xs">
            {(['TR', 'CC', 'LR', 'GRA'] as const).map((c) => (
              <span
                key={c}
                className="font-mono font-bold px-1.5 py-0.5 rounded"
                style={{
                  color: NOTE_CRITERION_COLOR[c],
                  backgroundColor: 'var(--color-surface-2)',
                }}
              >
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            className="lg:col-span-8 reading-prose leading-relaxed whitespace-pre-line"
            style={{ color: 'var(--color-text)' }}
          >
            {segments.map((seg, i) => {
              if (seg.noteIdx === null) {
                return <React.Fragment key={i}>{seg.text}</React.Fragment>;
              }
              const note = sortedNotes[seg.noteIdx];
              const isSelected = activeNoteIdx === seg.noteIdx;
              const color = NOTE_CRITERION_COLOR[note.criterion];
              return (
                <mark
                  key={i}
                  onClick={() => setActiveNoteIdx(isSelected ? null : seg.noteIdx)}
                  className="cursor-pointer rounded px-0.5 transition-opacity"
                  style={{
                    backgroundColor: isSelected ? color : 'var(--color-surface-2)',
                    color: isSelected ? 'var(--color-on-accent)' : 'var(--color-text)',
                    borderBottom: `2px solid ${color}`,
                  }}
                  title={`[${note.criterion}] ${note.noteVi}`}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>

          <div className="lg:col-span-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-text-dim)' }}>
              Chú thích 4 tiêu chí ({sortedNotes.length})
            </p>
            {sortedNotes.map((note, idx) => {
              const isSelected = activeNoteIdx === idx;
              const color = NOTE_CRITERION_COLOR[note.criterion];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveNoteIdx(isSelected ? null : idx)}
                  className="w-full min-h-[44px] text-left p-2.5 rounded-[var(--radius-sm)] border text-xs space-y-1 cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? 'var(--color-surface-2)' : 'var(--color-surface)',
                    borderTopColor: isSelected ? color : 'var(--color-border)',
                    borderRightColor: isSelected ? color : 'var(--color-border)',
                    borderBottomColor: isSelected ? color : 'var(--color-border)',
                    borderLeftWidth: '3px',
                    borderLeftColor: color,
                  }}
                >
                  <span className="font-mono font-bold" style={{ color }}>
                    {note.criterion}
                  </span>
                  <p style={{ color: 'var(--color-text-dim)' }}>{note.noteVi}</p>
                </button>
              );
            })}
          </div>
        </div>
      </Card>
    );
  }

  return null;
};

// ---------------------------------------------------------------------------
// Inline Status Banner (normal document flow — never overlaps buttons/panels)
// ---------------------------------------------------------------------------

const InlineStatusBanner: React.FC<{
  message: string | null;
  onDismiss: () => void;
}> = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="w1-status-banner"
      className="rounded-[var(--radius-sm)] border px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-medium"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface))',
        borderColor: 'var(--color-info)',
        color: 'var(--color-text)',
      }}
    >
      <span className="leading-snug">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="min-h-[44px] min-w-[44px] -my-1.5 -mr-2 inline-flex items-center justify-center rounded-[var(--radius-sm)] cursor-pointer shrink-0"
        style={{ color: 'var(--color-text-dim)' }}
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main Component: W1 Essay Lab
// ---------------------------------------------------------------------------

export const W1EssayLab: React.FC<GameProps> = ({
  mode: initialMode,
  level,
  onExit,
  nextTask,
  onNextTask,
  onExamModeChange,
}) => {
  // Content state
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [task2Prompts, setTask2Prompts] = useState<WritingTask2Prompt[]>([]);
  const [task1Entries, setTask1Entries] = useState<Task1IndexEntry[]>([]);
  const [cliches, setCliches] = useState<ClicheEntry[]>([]);
  const [ideaBank120, setIdeaBank120] = useState<IdeaBankEntry[]>([]);
  const [activeErrorBosses, setActiveErrorBosses] = useState<ActiveBossSummary[]>([]);
  const [planGateDraft, setPlanGateDraft] = useState<PlanGateDraft>(EMPTY_PLAN_GATE);
  const [completedPromptIds, setCompletedPromptIds] = useState<Set<string>>(new Set());
  const [practicedPhrases, setPracticedPhrases] = useState<string[]>([]);
  const [personalVocabChips, setPersonalVocabChips] = useState<PersonalVocabRecord[]>([]);
  const [initialBaselineBand, setInitialBaselineBand] = useState<number>(6.0);
  const [priorGradedCount, setPriorGradedCount] = useState<number>(0);

  // Selection & Filter state (D6: chọn đề vào Hero, 1 nút primary duy nhất)
  const [taskType, setTaskType] = useState<WritingTaskType>('task2');
  const [essayMode, setEssayMode] = useState<EssayMode>(
    initialMode === 'exam' ? 'exam' : 'training',
  );
  const [essayTypeFilter, setEssayTypeFilter] = useState<EssayType | 'all'>('all');
  const [chartKindFilter, setChartKindFilter] = useState<ChartKind | 'all'>('all');
  const [topicFilter, setTopicFilter] = useState<Topic | 'all'>('all');
  const [topicSheetOpen, setTopicSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTask2Id, setSelectedTask2Id] = useState<string | null>(null);
  const [selectedTask1Id, setSelectedTask1Id] = useState<string | null>(null);

  // Active writing session state
  const [lifecycle, setLifecycle] = useState<EssayLifecycleState>(() => createInitialLifecycle());
  const [activeTask1, setActiveTask1] = useState<WritingTask1Prompt | null>(null);
  const [activeTask2, setActiveTask2] = useState<WritingTask2Prompt | null>(null);
  const [loadingTask1Detail, setLoadingTask1Detail] = useState(false);

  const [essayText, setEssayText] = useState('');
  const [planNotes, setPlanNotes] = useState('');
  const [showPlan, setShowPlan] = useState(false);
  const [showHelperBank, setShowHelperBank] = useState(false);
  const [showModel, setShowModel] = useState(false);
  const [stage2Unlocked, setStage2Unlocked] = useState(false);
  const [showRecap, setShowRecap] = useState(false);

  // Timer & autosave
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submittedElapsedSec, setSubmittedElapsedSec] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<EssayDraftRecord | null>(null);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [pastedFlag, setPastedFlag] = useState(false);
  const [pasteWarning, setPasteWarning] = useState<string | null>(null);

  // Grading, Band Delta (W1-10) & XP tracking
  const [attemptId, setAttemptId] = useState('');
  const [savedEssayId, setSavedEssayId] = useState<number | null>(null);
  const [v1EssayId, setV1EssayId] = useState<number | null>(null);
  const [v1Criteria, setV1Criteria] = useState<WritingCriteriaBands | null>(null);
  const [v1OverallBand, setV1OverallBand] = useState<number | null>(null);
  const [latestResult, setLatestResult] = useState<WritingResult | null>(null);
  const [latestOverallBand, setLatestOverallBand] = useState<number | null>(null);
  const [previousIssues, setPreviousIssues] = useState<PreviousIssueRef[]>([]);
  const [revisionComparison, setRevisionComparison] = useState<RevisionComparison | null>(null);
  const [v1BaselineDelta, setV1BaselineDelta] = useState<{
    from: number;
    to: number;
    delta: number;
  } | null>(null);
  const [forcedShortSubmit, setForcedShortSubmit] = useState(false);
  const [devSampleResponse, setDevSampleResponse] = useState<string | undefined>(undefined);
  const [submitXpEarned, setSubmitXpEarned] = useState(0);
  const [bonusXpParts, setBonusXpParts] = useState<string[]>([]);
  const [sessionXpEarned, setSessionXpEarned] = useState(0);
  const [sessionCharmResult, setSessionCharmResult] = useState<CharmEvaluationResult>({
    bonusXp: 0,
    triggered: [],
  });
  const usedHelperBankRef = useRef<boolean>(false);

  // Checklist & Toast
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [checklistAwarded, setChecklistAwarded] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sessionStartRef = useRef<number>(Date.now());
  const elapsedSecRef = useRef<number>(0);
  const progressAttemptIdRef = useRef<number | null>(null);
  const savedAttemptIdRef = useRef<number | null>(null);
  const savedAttemptBaseRef = useRef<Omit<
    AttemptRecord,
    'id' | 'status' | 'reviewsSaved' | 'xpApplied'
  > | null>(null);
  const syncedAttemptXpRef = useRef<number>(0);
  const confettiResetTimerRef = useRef<number | null>(null);
  const firstGradeRecordedRef = useRef(false);
  const rewriteXpAwardedRef = useRef(false);
  const isRetryPromptRef = useRef(false);
  const examAutoSubmittedRef = useRef(false);
  const v1CapOptionsRef = useRef<WritingCapOptions | undefined>(undefined);
  const activeTask1FileRef = useRef<string | undefined>(undefined);
  const bandCardRef = useRef<HTMLDivElement | null>(null);

  const isExam = essayMode === 'exam';
  const fx = useFxTier({ examMode: isExam });
  const allowLobbyMotion = fx.allowE2Living && !isExam;
  const charms = useCharms({ gameId: 'w1', examMode: isExam });
  const charmsRef = useRef(charms);
  charmsRef.current = charms;

  // B #3 & A #5: Xoá sạch hạt fxCanvas & canvas-confetti khi rời màn / bật Exam / quay về pha viết
  const clearAllWritingFx = useCallback(() => {
    if (confettiResetTimerRef.current !== null) {
      window.clearTimeout(confettiResetTimerRef.current);
      confettiResetTimerRef.current = null;
    }
    clearFxCanvas();
    void import('canvas-confetti')
      .then((mod) => {
        const fn = mod.default ?? mod;
        if (typeof fn?.reset === 'function') fn.reset();
      })
      .catch(() => {
        // Bỏ qua nếu module confetti chưa nạp
      });
  }, []);

  // Sync mode when PlayScreen passes mode prop
  useEffect(() => {
    setEssayMode(initialMode === 'exam' ? 'exam' : 'training');
  }, [initialMode]);

  // Đồng bộ chế độ Thi thử nội bộ lên header PlayScreen (B7)
  useEffect(() => {
    onExamModeChange?.(isExam);
    return () => onExamModeChange?.(false);
  }, [isExam, onExamModeChange]);

  // SR-24 / B7: Khóa SFX khi đang ở Exam mode trong phiên làm bài & dọn hạt cũ
  useEffect(() => {
    const activeExam = isExam && lifecycle.stage !== 'select';
    sfxEngine.setExamMode(activeExam);
    if (
      isExam ||
      lifecycle.stage === 'select' ||
      lifecycle.stage === 'write' ||
      lifecycle.stage === 'revise'
    ) {
      clearAllWritingFx();
    }
    return () => {
      sfxEngine.setExamMode(false);
    };
  }, [isExam, lifecycle.stage, clearAllWritingFx]);

  useEffect(() => {
    if (showHelperBank) {
      usedHelperBankRef.current = true;
    }
  }, [showHelperBank]);

  useEffect(() => {
    if (!showRecap) {
      clearAllWritingFx();
    }
  }, [showRecap, clearAllWritingFx]);

  useEffect(() => {
    return () => {
      clearAllWritingFx();
    };
  }, [clearAllWritingFx]);

  const addSessionBonusXp = useCallback(
    async (delta: number, opts?: { bypassDailyCap?: boolean }) => {
      if (delta <= 0) return;
      syncedAttemptXpRef.current += delta;
      setSessionXpEarned((x) => x + delta);
      if (savedAttemptIdRef.current !== null && savedAttemptBaseRef.current !== null) {
        try {
          await attemptRepo.finalize(savedAttemptIdRef.current, {
            attempt: {
              ...savedAttemptBaseRef.current,
              endedAt: Date.now(),
              xp: syncedAttemptXpRef.current,
            },
            xpOptions: opts?.bypassDailyCap ? { bypassDailyCap: true } : undefined,
          });
          return;
        } catch {
          // Fallback nếu attempt chưa sẵn sàng
        }
      }
      const claimed = await claimDailyMasteryXpInDb(db, delta, Date.now(), {
        bypassDailyCap: opts?.bypassDailyCap,
      });
      if (claimed.awardedXp > 0) {
        const p = await profileRepo.getOrCreate();
        await profileRepo.update({ xp: p.xp + claimed.awardedXp });
      }
    },
    [],
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Load initial data + recoverable draft + practiced collocations + baseline band
  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoading(true);
      setLoadError(null);
      try {
        const [
          t2,
          t1Idx,
          clicheList,
          existingEssays,
          savedDraft,
          profile,
          userCols,
          ideas120,
          topBosses,
          activePersonalVocab,
        ] = await Promise.all([
          loadTask2Prompts(),
          loadTask1Index(),
          loadCliches(),
          essayRepo.list(),
          essayRepo.loadDraft(),
          profileRepo.getOrCreate(),
          userItemRepo.listByKind('collocation').catch(() => []),
          loadIdeaBank120().catch(() => []),
          getTopActiveBossesFromDb(3).catch(() => []),
          personalVocabRepo.listByStatus('active').catch(() => [] as PersonalVocabRecord[]),
        ]);
        if (cancelled) return;
        setTask2Prompts(t2);
        setTask1Entries(t1Idx);
        setCliches(clicheList);
        setIdeaBank120(ideas120);
        setActiveErrorBosses(topBosses);
        setPersonalVocabChips(pickW1VocabChips(activePersonalVocab, 5));
        const doneIds = new Set(existingEssays.map((e) => e.promptId));
        setCompletedPromptIds(doneIds);
        setPendingDraft(savedDraft);
        setPracticedPhrases(userCols.map((u) => u.back).filter(Boolean));

        const gradedPrior = existingEssays.filter((e) => e.claudeResult !== undefined);
        setPriorGradedCount(gradedPrior.length);
        if (gradedPrior.length > 0) {
          const avg =
            gradedPrior.reduce((sum, e) => sum + (e.claudeResult?.overallBand ?? 6.0), 0) /
            gradedPrior.length;
          setInitialBaselineBand(Number((Math.round(avg * 2) / 2).toFixed(1)));
        } else {
          setInitialBaselineBand(profile.estimatedBands.W ?? 6.0);
        }

        const suggestedT2 = pickSuggestedTask2(t2, doneIds, level) ?? t2[0];
        if (suggestedT2) setSelectedTask2Id(suggestedT2.id);
        const suggestedT1 = t1Idx.find((e) => !doneIds.has(e.id)) ?? t1Idx[0];
        if (suggestedT1) setSelectedTask1Id(suggestedT1.id);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu luyện viết.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [level]);

  // Timer tick during writing / revising
  useEffect(() => {
    if (lifecycle.stage !== 'write' && lifecycle.stage !== 'revise') return;
    if (timerPaused && essayMode === 'training') return;

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lifecycle.stage, timerPaused, essayMode]);

  // Derived evaluations
  const wordEval = useMemo(() => evaluateWordCount(taskType, essayText), [taskType, essayText]);
  const timerEval = useMemo(
    () => evaluateTimerWarning(taskType, elapsedSec, essayMode),
    [taskType, elapsedSec, essayMode],
  );
  const clicheMatches = useMemo(() => scanCliches(essayText, cliches), [essayText, cliches]);
  const surfaceLint = useMemo(() => lintSurfaceText(essayText), [essayText]);
  const connectorReport = useMemo(() => analyzeConnectorDiet(essayText), [essayText]);

  const targetAcademicPhrases = useMemo(
    () =>
      extractAcademicTargetPhrases({
        taskType,
        task1Prompt: activeTask1,
        task2Prompt: activeTask2,
        practicedPhrases,
      }),
    [taskType, activeTask1, activeTask2, practicedPhrases],
  );

  const effectiveGoalElapsed =
    lifecycle.stage === 'write' || lifecycle.stage === 'revise' ? elapsedSec : submittedElapsedSec;

  const miniGoals = useMemo(
    () =>
      evaluateWritingMiniGoals({
        taskType,
        essayText,
        elapsedSec: effectiveGoalElapsed,
        clicheMatches,
        targetAcademicPhrases,
      }),
    [taskType, essayText, effectiveGoalElapsed, clicheMatches, targetAcademicPhrases],
  );

  useEffect(() => {
    elapsedSecRef.current = elapsedSec;
  }, [elapsedSec]);

  // Persist draft + in-progress attempt (W1-01, TU-02, F1)
  const persistDraftNow = useCallback(async () => {
    if (lifecycle.stage !== 'write' && lifecycle.stage !== 'revise') return;
    const promptId = taskType === 'task1' ? activeTask1?.id : activeTask2?.id;
    if (!promptId || !essayText.trim()) return;
    try {
      const res = await attemptRepo.saveProgress({
        attemptId: progressAttemptIdRef.current ?? undefined,
        attempt: {
          gameId: 'w1',
          mode: essayMode,
          startedAt: sessionStartRef.current,
          endedAt: Date.now(),
          score: 0,
          total: 1,
          xp: 0,
          items: [{ itemId: promptId, correct: false }],
        },
      });
      progressAttemptIdRef.current = res.attemptId;
    } catch {
      // Bỏ qua nếu môi trường giới hạn bộ nhớ
    }
    await essayRepo.saveDraft({
      taskType,
      promptId,
      task1File: activeTask1FileRef.current,
      mode: essayMode,
      text: essayText,
      planNotes,
      elapsedSec: elapsedSecRef.current,
      revisionNumber: lifecycle.revisionNumber,
      v1EssayId,
      progressAttemptId: progressAttemptIdRef.current,
    });
    const now = new Date();
    setLastSavedTime(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`,
    );
  }, [
    lifecycle.stage,
    lifecycle.revisionNumber,
    taskType,
    activeTask1,
    activeTask2,
    essayMode,
    essayText,
    planNotes,
    v1EssayId,
  ]);

  useEffect(() => {
    if ((lifecycle.stage !== 'write' && lifecycle.stage !== 'revise') || !essayText.trim()) return;
    const handle = window.setTimeout(() => {
      void persistDraftNow();
    }, 1200);
    return () => window.clearTimeout(handle);
  }, [essayText, planNotes, lifecycle.stage, persistDraftNow]);

  useEffect(() => {
    if (lifecycle.stage !== 'write' && lifecycle.stage !== 'revise') return;
    const unregister = registerProgressSaver(() => persistDraftNow());
    const onPageHide = () => {
      void persistDraftNow();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      unregister();
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [lifecycle.stage, persistDraftNow]);

  const checklistItems = useMemo(() => {
    if (taskType === 'task1' && activeTask1) {
      return buildTask1Checklist(activeTask1, essayText, clicheMatches);
    }
    if (taskType === 'task2' && activeTask2) {
      return buildTask2Checklist(activeTask2, essayText, clicheMatches);
    }
    return [];
  }, [taskType, activeTask1, activeTask2, essayText, clicheMatches]);

  const manualChecklistDone = useMemo(() => {
    const manual = checklistItems.filter((item) => !item.autoChecked);
    return manual.length > 0 && manual.every((item) => Boolean(checkedIds[item.id]));
  }, [checklistItems, checkedIds]);

  const availableTopics = useMemo(() => {
    const set = new Set<Topic>();
    if (taskType === 'task2') {
      task2Prompts.forEach((p) => set.add(p.topic));
    } else {
      task1Entries.forEach((e) => set.add(e.topic));
    }
    return Array.from(set).sort((a, b) => formatTopicVi(a).localeCompare(formatTopicVi(b), 'vi'));
  }, [taskType, task2Prompts, task1Entries]);

  const filteredTask2 = useMemo(
    () =>
      filterTask2Prompts(task2Prompts, {
        essayType: essayTypeFilter,
        topic: topicFilter,
        search: searchQuery,
      }),
    [task2Prompts, essayTypeFilter, topicFilter, searchQuery],
  );

  const filteredTask1 = useMemo(
    () =>
      filterTask1Entries(task1Entries, {
        kind: chartKindFilter,
        topic: topicFilter,
        search: searchQuery,
      }),
    [task1Entries, chartKindFilter, topicFilter, searchQuery],
  );

  // Featured prompt shown on Hero card (always stays valid with active filters)
  const featuredTask2 = useMemo(() => {
    if (selectedTask2Id) {
      const found = filteredTask2.find((p) => p.id === selectedTask2Id);
      if (found) return found;
    }
    return (
      pickSuggestedTask2(filteredTask2, completedPromptIds, level) ??
      filteredTask2[0] ??
      task2Prompts[0] ??
      null
    );
  }, [selectedTask2Id, filteredTask2, completedPromptIds, level, task2Prompts]);

  const featuredTask1 = useMemo(() => {
    if (selectedTask1Id) {
      const found = filteredTask1.find((e) => e.id === selectedTask1Id);
      if (found) return found;
    }
    return (
      filteredTask1.find((e) => !completedPromptIds.has(e.id)) ??
      filteredTask1[0] ??
      task1Entries[0] ??
      null
    );
  }, [selectedTask1Id, filteredTask1, completedPromptIds, task1Entries]);

  const scrollMobileToHero = useCallback(() => {
    if (typeof window !== 'undefined' && window.scrollY > 240) {
      window.scrollTo({ top: 0, behavior: fx.allowE1Slide ? 'smooth' : 'auto' });
    }
  }, [fx.allowE1Slide]);

  const resetSessionStates = useCallback((promptId: string) => {
    setEssayText('');
    setPlanNotes('');
    setElapsedSec(0);
    setSubmittedElapsedSec(0);
    setTimerPaused(false);
    setLastSavedTime(null);
    setPastedFlag(false);
    setPasteWarning(null);
    setSavedEssayId(null);
    setV1EssayId(null);
    setV1Criteria(null);
    setV1OverallBand(null);
    setLatestResult(null);
    setLatestOverallBand(null);
    setPreviousIssues([]);
    setRevisionComparison(null);
    setV1BaselineDelta(null);
    setForcedShortSubmit(false);
    setCheckedIds({});
    setChecklistAwarded(false);
    setShowModel(false);
    setStage2Unlocked(false);
    setShowHelperBank(false);
    setShowPlan(false);
    setShowRecap(false);
    setSubmitXpEarned(0);
    setBonusXpParts([]);
    setSessionXpEarned(0);
    setSessionCharmResult({ bonusXp: 0, triggered: [] });
    usedHelperBankRef.current = false;
    setAttemptId(`att-${promptId.replace(':', '-')}-${Date.now().toString(36)}`);
    sessionStartRef.current = Date.now();
    progressAttemptIdRef.current = null;
    savedAttemptIdRef.current = null;
    savedAttemptBaseRef.current = null;
    syncedAttemptXpRef.current = 0;
    firstGradeRecordedRef.current = false;
    rewriteXpAwardedRef.current = false;
    examAutoSubmittedRef.current = false;
    v1CapOptionsRef.current = undefined;
  }, []);

  const startTask2 = useCallback(
    (prompt: WritingTask2Prompt) => {
      setTaskType('task2');
      setActiveTask2(prompt);
      setActiveTask1(null);
      activeTask1FileRef.current = undefined;
      resetSessionStates(prompt.id);
      isRetryPromptRef.current = completedPromptIds.has(prompt.id);
      setLifecycle(advanceLifecycle(createInitialLifecycle(), 'start_writing'));
      if (typeof window !== 'undefined') window.scrollTo(0, 0);
    },
    [completedPromptIds, resetSessionStates],
  );

  const startTask1 = useCallback(
    async (entry: Task1IndexEntry) => {
      setLoadingTask1Detail(true);
      try {
        const fullPrompt = await loadTask1Prompt(entry.file);
        setTaskType('task1');
        setActiveTask1(fullPrompt);
        setActiveTask2(null);
        activeTask1FileRef.current = entry.file;
        resetSessionStates(fullPrompt.id);
        isRetryPromptRef.current = completedPromptIds.has(fullPrompt.id);
        setLifecycle(advanceLifecycle(createInitialLifecycle(), 'start_writing'));
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Không tải được đề biểu đồ Task 1.');
      } finally {
        setLoadingTask1Detail(false);
      }
    },
    [completedPromptIds, resetSessionStates, showToast],
  );

  const handleStartSelected = useCallback(() => {
    if (!isExam) playSfx('tap', { examMode: false });
    if (taskType === 'task2' && featuredTask2) {
      startTask2(featuredTask2);
    } else if (taskType === 'task1' && featuredTask1) {
      void startTask1(featuredTask1);
    }
  }, [isExam, taskType, featuredTask2, featuredTask1, startTask2, startTask1]);

  const handlePickSuggested = useCallback(() => {
    if (!isExam) playSfx('tap', { examMode: false });
    if (taskType === 'task2') {
      const picked = pickSuggestedTask2(task2Prompts, completedPromptIds, level);
      if (picked) {
        setEssayTypeFilter('all');
        setTopicFilter('all');
        setSearchQuery('');
        setSelectedTask2Id(picked.id);
        showToast(`Đã chọn đề gợi ý: ${formatPromptCodeVi('task2', picked.id)} (${formatTopicVi(picked.topic)}).`);
      }
    } else if (task1Entries.length > 0) {
      const picked = task1Entries.find((e) => !completedPromptIds.has(e.id)) ?? task1Entries[0];
      setChartKindFilter('all');
      setTopicFilter('all');
      setSearchQuery('');
      setSelectedTask1Id(picked.id);
      showToast(`Đã chọn biểu đồ gợi ý: ${formatPromptCodeVi('task1', picked.id)} (${formatTopicVi(picked.topic)}).`);
    }
  }, [isExam, taskType, task2Prompts, task1Entries, completedPromptIds, level, showToast]);

  const handleResumeDraft = useCallback(async () => {
    if (!pendingDraft) return;
    try {
      if (pendingDraft.taskType === 'task2') {
        const prompt = task2Prompts.find((p) => p.id === pendingDraft.promptId);
        if (!prompt) {
          showToast('Không tìm thấy đề Task 2 của bản nháp.');
          return;
        }
        setTaskType('task2');
        setActiveTask2(prompt);
        setActiveTask1(null);
        activeTask1FileRef.current = undefined;
      } else {
        const entry =
          task1Entries.find((e) => e.id === pendingDraft.promptId) ??
          (pendingDraft.task1File
            ? task1Entries.find((e) => e.file === pendingDraft.task1File)
            : undefined);
        const fileToLoad = pendingDraft.task1File ?? entry?.file;
        if (!fileToLoad) {
          showToast('Không tìm thấy đề Task 1 của bản nháp.');
          return;
        }
        setLoadingTask1Detail(true);
        const fullPrompt = await loadTask1Prompt(fileToLoad);
        setTaskType('task1');
        setActiveTask1(fullPrompt);
        setActiveTask2(null);
        activeTask1FileRef.current = fileToLoad;
      }

      setEssayMode(pendingDraft.mode);
      setEssayText(pendingDraft.text);
      setPlanNotes(pendingDraft.planNotes);
      setShowPlan(Boolean(pendingDraft.planNotes.trim()));
      setElapsedSec(pendingDraft.elapsedSec);
      setTimerPaused(false);
      setPastedFlag(false);
      setPasteWarning(null);
      setV1EssayId(pendingDraft.v1EssayId ?? null);
      setForcedShortSubmit(false);
      setShowRecap(false);
      setAttemptId(`att-${pendingDraft.promptId.replace(':', '-')}-${Date.now().toString(36)}`);
      sessionStartRef.current = Date.now();
      progressAttemptIdRef.current = pendingDraft.progressAttemptId ?? null;
      savedAttemptIdRef.current = null;
      savedAttemptBaseRef.current = null;
      syncedAttemptXpRef.current = 0;
      firstGradeRecordedRef.current = false;
      rewriteXpAwardedRef.current = false;
      setStage2Unlocked(false);
      isRetryPromptRef.current = completedPromptIds.has(pendingDraft.promptId);
      examAutoSubmittedRef.current = false;
      setLifecycle({
        stage: pendingDraft.revisionNumber > 0 ? 'revise' : 'write',
        status: 'draft',
        revisionNumber: pendingDraft.revisionNumber,
        canReviseAgain: canReviseEssay(pendingDraft.revisionNumber),
      });
      setPendingDraft(null);
      showToast('Đã khôi phục bài nháp đang viết.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không khôi phục được bản nháp.');
    } finally {
      setLoadingTask1Detail(false);
    }
  }, [pendingDraft, task2Prompts, task1Entries, completedPromptIds, showToast]);

  const handleDiscardDraft = useCallback(async () => {
    await essayRepo.clearDraft();
    setPendingDraft(null);
    showToast('Đã xoá bản nháp cũ.');
  }, [showToast]);

  const handleRequestBackToSelect = useCallback(() => {
    if (wordEval.wordCount > 20) {
      setShowLeaveModal(true);
      return;
    }
    setShowRecap(false);
    setLifecycle(createInitialLifecycle());
  }, [wordEval.wordCount]);

  const handleEditorPaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    const result = detectPasteEvent(pasted);
    if (result.isSuspiciousPaste) {
      setPastedFlag(true);
      setPasteWarning(result.warningVi);
    }
  }, []);

  const handleSubmitEssay = useCallback(
    async (options?: { forced?: boolean }) => {
      const promptId = taskType === 'task1' ? activeTask1?.id : activeTask2?.id;
      if (!promptId) return;
      if (!options?.forced && !wordEval.canGrade) return;

      const now = Date.now();
      const isRevision = lifecycle.revisionNumber > 0;
      const isForcedShort = Boolean(options?.forced && !wordEval.canGrade);
      setForcedShortSubmit(isForcedShort);
      setSubmittedElapsedSec(elapsedSec);

      const activeAttemptId = isRevision
        ? `att-${promptId.replace(':', '-')}-r${lifecycle.revisionNumber}-${now.toString(36)}`
        : attemptId || `att-${promptId.replace(':', '-')}-${now.toString(36)}`;
      if (isRevision) {
        setAttemptId(activeAttemptId);
      }

      const record: Omit<EssayRecord, 'id'> = {
        taskType,
        promptId,
        text: essayText.trim(),
        wordCount: wordEval.wordCount,
        revisionOfId: isRevision && v1EssayId ? v1EssayId : undefined,
        createdAt: now,
        updatedAt: now,
      };

      try {
        const newId = await essayRepo.save(record);
        await essayRepo.saveMeta({
          essayId: newId,
          attemptId: activeAttemptId,
          pasted: pastedFlag,
          mode: essayMode,
          durationSec: elapsedSec,
          gradedFirstTime: false,
        });
        await essayRepo.clearDraft();
        setPendingDraft(null);
        setSavedEssayId(newId);
        if (!isRevision) {
          setV1EssayId(newId);
        }
        setCompletedPromptIds((prev) => new Set([...prev, promptId]));

        if (!isRevision) {
          // V3: Nhận diện từ sổ cá nhân vận dụng trong bài; XP CHỈ gộp vào `attempt.xp` đi qua `claimDailyMasteryXpInDb` (không trừ đúp trần 400 XP/ngày).
          const canEarnTransferXp =
            essayMode !== 'exam' && !pastedFlag && !isRetryPromptRef.current;
          const vocabTransfer = computeW1PersonalVocabTransfer(essayText, personalVocabChips);
          if (vocabTransfer.matchedRecords.length > 0) {
            void incrementVocabOutputUsage(
              vocabTransfer.matchedRecords.map((r) => r.id),
              db,
              now,
            ).catch(() => undefined);
          }
          const transferBonusXp = canEarnTransferXp ? vocabTransfer.bonusXpForAttempt : 0;

          setSubmitXpEarned(transferBonusXp);
          setSessionCharmResult({ bonusXp: 0, triggered: [] });
          setSessionXpEarned(transferBonusXp);
          setBonusXpParts(
            transferBonusXp > 0
              ? [`Vận dụng ${vocabTransfer.matchedRecords.length} từ sổ cá nhân (+${transferBonusXp} XP)`]
              : [],
          );

          const sessionAttempt = {
            gameId: 'w1' as const,
            mode: essayMode,
            startedAt: sessionStartRef.current,
            endedAt: now,
            score: wordEval.meetsMinimum ? 1 : 0,
            total: 1,
            xp: transferBonusXp,
            items: [{ itemId: promptId, correct: wordEval.meetsMinimum }],
          };
          if (progressAttemptIdRef.current !== null) {
            const res = await attemptRepo.finalize(progressAttemptIdRef.current, {
              attempt: sessionAttempt,
              xpOptions: { isRetry: isRetryPromptRef.current },
            });
            savedAttemptIdRef.current = res.attemptId;
          } else {
            const prog = await attemptRepo.saveProgress({
              attempt: { ...sessionAttempt, xp: 0 },
              xpOptions: { isRetry: isRetryPromptRef.current },
            });
            const res = await attemptRepo.finalize(prog.attemptId, {
              attempt: sessionAttempt,
              xpOptions: { isRetry: isRetryPromptRef.current },
            });
            savedAttemptIdRef.current = res.attemptId;
          }
          savedAttemptBaseRef.current = sessionAttempt;
          syncedAttemptXpRef.current = transferBonusXp;
          progressAttemptIdRef.current = null;
          void syncCharmUnlocks({ essaysCount: 1 });
          emitProfileUpdated();

          if (essayMode === 'exam') {
            showToast(
              isForcedShort
                ? 'Đã hết giờ thi. Bài viết dưới 50 từ đã được lưu.'
                : 'Đã nộp bài thi. Tiếp tục tự chấm & chấm với Claude.',
            );
          } else if (wordEval.meetsMinimum && !pastedFlag && !isRetryPromptRef.current) {
            playSfx('correct', { examMode: false });
            haptic('correct', { examMode: false });
            showToast(
              'Đã lưu bài viết. Chấm bài & tự sửa Draft 2 để mở khóa bài mẫu (+60 Mastery XP)!',
            );
          } else {
            showToast(
              pastedFlag
                ? 'Đã lưu bài viết (0 XP do dán đoạn dài). Tiếp tục tự chấm & nhờ Claude chấm.'
                : 'Đã lưu bài viết (0 XP phiên). Tiếp tục tự chấm & nhờ Claude chấm.',
            );
          }
        } else {
          if (essayMode !== 'exam') {
            playSfx('correct', { examMode: false });
          }
          showToast(`Đã lưu bản sửa v${lifecycle.revisionNumber + 1}. Sao chép gói chấm lại cho Claude!`);
        }

        setLifecycle((prev) =>
          advanceLifecycle(prev, isRevision ? 'submit_revision' : 'submit_draft'),
        );
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Lỗi khi lưu bài vào bộ nhớ máy.');
      }
    },
    [
      taskType,
      activeTask1,
      activeTask2,
      lifecycle.revisionNumber,
      attemptId,
      essayText,
      wordEval,
      v1EssayId,
      essayMode,
      elapsedSec,
      timerEval.isOvertime,
      pastedFlag,
      personalVocabChips,
      showToast,
    ],
  );

  // Exam mode auto-submit on timeout (W1-03, SR-24)
  useEffect(() => {
    if (essayMode !== 'exam') return;
    if (lifecycle.stage !== 'write' && lifecycle.stage !== 'revise') return;
    if (timerEval.remainingSec > 0 || examAutoSubmittedRef.current) return;
    examAutoSubmittedRef.current = true;
    playSfx('countdownEnd', { examMode: true });
    void handleSubmitEssay({ forced: true });
  }, [essayMode, lifecycle.stage, timerEval.remainingSec, handleSubmitEssay]);

  // Checklist completion feedback (INV-PED-04: tự tick checklist không cộng XP thô)
  useEffect(() => {
    if (manualChecklistDone && !checklistAwarded && lifecycle.stage === 'review') {
      setChecklistAwarded(true);
      if (essayMode !== 'exam') {
        playSfx('correct', { examMode: false });
      }
      showToast('Đã hoàn thành danh mục tự chấm.');
    }
  }, [manualChecklistDone, checklistAwarded, lifecycle.stage, essayMode, showToast]);

  const packetInput = useMemo(() => {
    return createWritingPacketInput({
      attemptId: attemptId || `att-w1-${Date.now()}`,
      taskType,
      mode: essayMode,
      essayText,
      durationSec: elapsedSec,
      task1Prompt: activeTask1,
      task2Prompt: activeTask2,
      previousIssues,
      revisionNumber: lifecycle.revisionNumber,
      activeErrorBosses: activeErrorBosses.map((b) => ({
        code: b.code,
        titleVi: b.titleVi,
        ruleVi: b.ruleVi,
        hp: b.hp,
        status: b.status,
      })),
      localMetrics: {
        wordCount: wordEval.wordCount,
        connectorsPer100Words: connectorReport.connectorsPer100Words,
        connectorDietWarning: connectorReport.warning,
        clichesFound: clicheMatches.map((m) => m.matchedText),
        surfaceErrorCount: surfaceLint.issues.length,
        surfaceErrorSamples: surfaceLint.issues.slice(0, 5).map((i) => `${i.found} → ${i.suggestion}`),
      },
    });
  }, [
    attemptId,
    taskType,
    essayMode,
    essayText,
    elapsedSec,
    activeTask1,
    activeTask2,
    previousIssues,
    lifecycle.revisionNumber,
    activeErrorBosses,
    wordEval.wordCount,
    connectorReport.connectorsPer100Words,
    connectorReport.warning,
    clicheMatches,
    surfaceLint.issues,
  ]);

  // DEV-only sample Claude response (tree-shaken out of production bundle: SR-73)
  useEffect(() => {
    if (!import.meta.env.DEV) {
      setDevSampleResponse(undefined);
      return;
    }
    let cancelled = false;
    void import('../../test/fixtures/grading').then((mod) => {
      if (cancelled) return;
      const base = taskType === 'task1' ? mod.TASK1_CLAUDE_RESPONSE : mod.TASK2_CLAUDE_RESPONSE;
      setDevSampleResponse(
        base.replace(/"attemptId"\s*:\s*"[^"]+"/, `"attemptId": "${packetInput.attemptId}"`),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [taskType, packetInput.attemptId]);

  const upsertWritingSrsItem = useCallback(async (item: SrsFeedbackItem) => {
    const isError = item.kind === 'error';
    const prefix = isError ? 'err' : 'col';
    const face = isError ? 'err_fix' : 'col_gap';
    const itemId = `${prefix}:user_${makeSimpleHash(item.front + item.back)}`;
    await userItemRepo.upsertWithCard(
      {
        id: itemId,
        kind: isError ? 'error' : 'collocation',
        front: item.front,
        back: item.back,
        noteVi: item.noteVi ?? (isError ? 'Lỗi Writing từ nhận xét bài viết' : 'Cụm từ học thuật từ bài viết'),
        source: 'w1',
      },
      face,
      {
        unlocked: true,
        cardSource: 'essay_feedback',
      },
    );
  }, []);

  const handleAddSrsItem = useCallback(
    async (item: SrsFeedbackItem) => {
      await upsertWritingSrsItem(item);
      if (!isExam) playSfx('highlight', { examMode: false });
      showToast(`Đã lưu "${item.back}" vào sổ ôn tập!`);
    },
    [upsertWritingSrsItem, isExam, showToast],
  );

  const handleTwoStageUnlocked = useCallback(
    async (unlockState: TwoStageUnlockState) => {
      setStage2Unlocked(true);
      if (unlockState.emergencyUnlocked) {
        showToast('Đã mở khóa Giai đoạn 2 nhanh (0 XP sửa bài).');
        return;
      }
      if (
        !unlockState.draft2Submitted ||
        essayMode === 'exam' ||
        isRetryPromptRef.current ||
        pastedFlag ||
        rewriteXpAwardedRef.current
      ) {
        return;
      }
      rewriteXpAwardedRef.current = true;
      try {
        const ledger = await readDailyMasteryXpEarnedInDb(db, new Date());
        const award = awardMasteryXp({
          event: 'writing_rewrite_delta',
          dailyXpEarnedSoFar: ledger.earned,
          emergencyUnlocked: unlockState.emergencyUnlocked,
          isRetry: isRetryPromptRef.current,
        });
        if (award.awardedXp > 0) {
          const claimed = await claimDailyMasteryXpInDb(db, award.awardedXp, new Date(), {
            examMode: false,
            isRetry: isRetryPromptRef.current,
          });
          if (claimed.awardedXp > 0) {
            const p = await profileRepo.getOrCreate();
            await profileRepo.update({ xp: p.xp + claimed.awardedXp });
            setSessionXpEarned((x) => x + claimed.awardedXp);
            setBonusXpParts((prev) => [...prev, `+${claimed.awardedXp} sửa bài Draft 2`]);
            emitProfileUpdated();
            playSfx('correct', { examMode: false });
            showToast(`Hoàn thành Draft 2 — mở khóa Giai đoạn 2 (+${claimed.awardedXp} Mastery XP)!`);
          }
        }
      } catch {
        // Non-blocking storage fallback
      }
    },
    [essayMode, pastedFlag, showToast],
  );

  // Handle Claude result pasted & validated (W1-05, W1-10, 01 §5, SR-89)
  const handleGraded = useCallback(
    async (payload: GradingPanelGradedPayload) => {
      const result = payload.postcheck.cleanedResult;
      if (!isWritingResult(result)) return;

      const criteriaBands: WritingCriteriaBands = {
        TR_TA: result.criteria.TR_TA.band,
        CC: result.criteria.CC.band,
        LR: result.criteria.LR.band,
        GRA: result.criteria.GRA.band,
      };
      const overallBand = payload.postcheck.computedOverallBand ?? 6.0;
      const currentCapOptions: WritingCapOptions = {
        kind: taskType,
        wordCount: payload.postcheck.appWordCount,
        relevance: result.relevance,
        overviewPresent: result.task1?.overviewPresent ?? true,
      };

      setLatestResult(result);
      setLatestOverallBand(overallBand);

      if (savedEssayId) {
        await essayRepo.update(savedEssayId, {
          claudeResult: {
            overallBand,
            criteria: criteriaBands,
            promptVersion: result.promptVersion,
            rawJson: JSON.stringify(result),
          },
        });
      }

      const canRecordBand =
        !pastedFlag &&
        payload.postcheck.allowBandEvidence &&
        lifecycle.revisionNumber === 0 &&
        !firstGradeRecordedRef.current &&
        !isRetryPromptRef.current;

      if (canRecordBand) {
        firstGradeRecordedRef.current = true;
        const critValues = [criteriaBands.TR_TA, criteriaBands.CC, criteriaBands.LR, criteriaBands.GRA];
        const criterionSpread = Math.max(...critValues) - Math.min(...critValues);
        const rawScore = payload.postcheck.rawAverageBand ?? overallBand;
        const calibratedRange = computeCalibratedBandRange(rawScore, {
          confidence: result.confidence,
          criterionSpread,
        });
        const sentences = essayText
          .split(/[.!?]+/)
          .map((s) => s.trim())
          .filter((s) => s.split(/\s+/).filter(Boolean).length >= 3);
        const sentenceCount = Math.max(1, sentences.length);
        const criteriaIssuesCount =
          result.criteria.TR_TA.issues.length +
          result.criteria.CC.issues.length +
          result.criteria.LR.issues.length +
          result.criteria.GRA.issues.length;
        const errorCount = Math.min(
          sentenceCount,
          Math.max(surfaceLint.issues.length, criteriaIssuesCount),
        );
        const errorFreeSentenceRate = Math.max(0, Math.min(1, (sentenceCount - errorCount) / sentenceCount));

        const { gateEvaluation } = await bandRepo.addProductiveWithGate(
          {
            skill: 'W',
            mode: essayMode === 'exam' ? 'exam' : 'training',
            ts: Date.now(),
            band: calibratedRange.lowerBound,
            taskType,
            sourceGameId: 'w1',
          },
          {
            attemptId: packetInput.attemptId,
            lowerBound: calibratedRange.lowerBound,
            upperBound: calibratedRange.upperBound,
            errorFreeSentenceRate,
          },
        );
        if (gateEvaluation.newlyUnlocked.length > 0) {
          setSessionXpEarned((x) => x + gateEvaluation.masteryXpEarned);
          setBonusXpParts((prev) => [
            ...prev,
            `+${gateEvaluation.masteryXpEarned} Cổng Band`,
          ]);
          emitProfileUpdated();
          const unlockedLabels = gateEvaluation.newlyUnlocked.map((g) => g.level.toFixed(1)).join(', ');
          showToast(
            `Mở khóa Cổng Band Writing ${unlockedLabels} (+${gateEvaluation.masteryXpEarned} Mastery XP)!`,
          );
        }
        if (savedEssayId) {
          await essayRepo.saveMeta({
            essayId: savedEssayId,
            attemptId: packetInput.attemptId,
            pasted: pastedFlag,
            mode: essayMode,
            durationSec: elapsedSec,
            gradedFirstTime: true,
          });
        }
      }

      // Tự động đưa thẻ lỗi vào sổ ôn tập (PP-11)
      const errorItems = result.srsItems.filter((item) => item.kind === 'error');
      for (const errItem of errorItems) {
        await upsertWritingSrsItem(errItem);
      }

      // Nối trực tiếp N1 Error Boss (INV-PED-05): sinh Boss mới, hồi máu khi tái phát, hoặc cộng chuỗi sạch để hạ Boss!
      try {
        const bossErrors = extractBossErrorsFromGradingResult(result);
        const bossTransition = await recordRealOutputInDb({
          attemptId: packetInput.attemptId,
          kind: 'writing',
          detectedErrors: bossErrors,
        });
        const refreshedBosses = await getTopActiveBossesFromDb(3);
        setActiveErrorBosses(refreshedBosses);
        if (!bossTransition.skippedDuplicateAttempt) {
          if (bossTransition.defeatedCodes.length > 0) {
            const claimedBoss = await claimDailyMasteryXpInDb(
              db,
              bossTransition.masteryXpEarned,
              new Date(),
              { bypassDailyCap: true },
            );
            if (claimedBoss.awardedXp > 0) {
              const p = await profileRepo.getOrCreate();
              await profileRepo.update({ xp: p.xp + claimedBoss.awardedXp });
              setSessionXpEarned((x) => x + claimedBoss.awardedXp);
              setBonusXpParts((prev) => [...prev, `+${claimedBoss.awardedXp} hạ Boss N1`]);
              emitProfileUpdated();
            }
            showToast(
              `Hạ gục Boss ${bossTransition.defeatedCodes.join(', ')} (+${bossTransition.masteryXpEarned} XP Mastery)!`,
            );
          } else if (bossTransition.spawnedCodes.length > 0) {
            showToast(`Triệu hồi Boss mới ở N1: ${bossTransition.spawnedCodes.join(', ')}`);
          }
        }
      } catch {
        // Không làm gián đoạn luồng chấm bài nếu IndexedDB bị hạn chế
      }

      // INV-PED-04: Chỉ trao Mastery XP khi nộp Draft 2 (onTwoStageUnlocked) hoặc hạ Boss / vượt Cổng Band;
      // không cộng XP thô chỉ vì dán kết quả Draft 1.
      let effectiveDelta = 0;
      if (lifecycle.revisionNumber === 0) {
        setV1Criteria(criteriaBands);
        setV1OverallBand(overallBand);
        v1CapOptionsRef.current = currentCapOptions;
        effectiveDelta = Number((overallBand - initialBaselineBand).toFixed(1));
        setV1BaselineDelta({
          from: initialBaselineBand,
          to: overallBand,
          delta: effectiveDelta,
        });
      } else if (v1Criteria) {
        const comp = compareRevisionBands(
          v1Criteria,
          criteriaBands,
          taskType,
          v1CapOptionsRef.current,
          currentCapOptions,
        );
        setRevisionComparison(comp);
        effectiveDelta = comp.overallDelta;
      }

      // W1-10: Tăng band động + confetti gọn 2 mép góc trên (tránh vùng chữ card delta, ≤ 1.0 s) + levelUp + pop khi overallDelta >= +0.5
      if (essayMode !== 'exam') {
        if (bandCardRef.current && typeof bandCardRef.current.scrollIntoView === 'function') {
          bandCardRef.current.scrollIntoView({
            behavior: fx.allowE1Slide ? 'smooth' : 'auto',
            block: 'start',
          });
        }
        const leftFxX = 24;
        const rightFxX = Math.max(64, window.innerWidth - 24);
        const topFxY = 36;
        const popX = Math.max(24, window.innerWidth - 132);

        if (effectiveDelta >= 0.5) {
          playSfx('levelUp', { examMode: false });
          haptic('celebrate', { examMode: false });
          emit('confetti', { x: leftFxX, y: topFxY, count: 18, examMode: false });
          emit('confetti', { x: rightFxX, y: topFxY, count: 18, examMode: false });
          if (fx.allowE3 && fx.maxConfetti > 0) {
            const perSide = Math.max(12, Math.floor(Math.min(80, fx.maxConfetti) / 2));
            void import('canvas-confetti')
              .then((mod) => {
                const fn = mod.default ?? mod;
                if (typeof fn === 'function') {
                  void fn({
                    particleCount: perSide,
                    angle: 55,
                    spread: 34,
                    startVelocity: 16,
                    gravity: 1.4,
                    scalar: 0.78,
                    ticks: 42,
                    origin: { x: 0.04, y: 0.07 },
                    disableForReducedMotion: true,
                  });
                  void fn({
                    particleCount: perSide,
                    angle: 125,
                    spread: 34,
                    startVelocity: 16,
                    gravity: 1.4,
                    scalar: 0.78,
                    ticks: 42,
                    origin: { x: 0.96, y: 0.07 },
                    disableForReducedMotion: true,
                  });
                }
              })
              .catch(() => {
                // Bỏ qua nếu module confetti chưa nạp
              });
            if (confettiResetTimerRef.current !== null) {
              window.clearTimeout(confettiResetTimerRef.current);
            }
            confettiResetTimerRef.current = window.setTimeout(() => {
              confettiResetTimerRef.current = null;
              void import('canvas-confetti')
                .then((mod) => {
                  const fn = mod.default ?? mod;
                  if (typeof fn?.reset === 'function') fn.reset();
                })
                .catch(() => {});
            }, 850);
          }
          numberPop(`+${effectiveDelta.toFixed(1)} Band!`, {
            x: popX,
            y: 34,
            colorVar: 'var(--color-correct)',
            examMode: false,
          });
        } else {
          playSfx('correct', { examMode: false });
          haptic('correct', { examMode: false });
          emit('spark', { x: rightFxX - 24, y: topFxY, count: 14, examMode: false });
        }
      }

      setLifecycle((prev) => advanceLifecycle(prev, 'grade_received'));
      showToast(`Đã lưu kết quả Band ước lượng ${overallBand.toFixed(1)}.`);
    },
    [
      savedEssayId,
      pastedFlag,
      essayMode,
      taskType,
      lifecycle.revisionNumber,
      v1Criteria,
      initialBaselineBand,
      packetInput.attemptId,
      addSessionBonusXp,
      fx.allowE1Slide,
      fx.allowE3,
      fx.maxConfetti,
      elapsedSec,
      upsertWritingSrsItem,
      showToast,
    ],
  );

  const handleStartRevision = useCallback(() => {
    if (!canReviseEssay(lifecycle.revisionNumber)) return;
    if (latestResult) {
      setPreviousIssues(extractPreviousIssues(latestResult));
    }
    setElapsedSec(0);
    setTimerPaused(false);
    setShowRecap(false);
    setLifecycle((prev) => advanceLifecycle(prev, 'start_revision'));
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  }, [lifecycle.revisionNumber, latestResult]);

  // -------------------------------------------------------------------------
  // Render: Loading / Error
  // -------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6 space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <EmptyState
          title="Không tải được kho đề Essay Lab"
          description={loadError}
          action={
            <Button variant="primary" skill="writing" onClick={() => onExit()}>
              Quay lại danh sách chế độ
            </Button>
          }
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Stage 1: W1 Launch Lobby (LiveCard Hero + 1 Primary CTA + D7 + D10)
  // -------------------------------------------------------------------------

  if (lifecycle.stage === 'select') {
    const lobbyMascotSay =
      completedPromptIds.size > 0
        ? `Đã viết ${completedPromptIds.size} bài — săn 3 sao nhé!`
        : `${task2Prompts.length + task1Entries.length} đề chuẩn — săn đủ 3 ngôi sao!`;

    const lobbyHighlights = [
      {
        icon: resolveAssetUrl('assets/icons/fluent/badges/first-essay.webp'),
        title: 'Săn 3 ngôi sao',
        sub: 'Sạch sáo · Cụm hay · Kịp giờ',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/shield.webp'),
        title: 'Quét sáo rỗng',
        sub: `${cliches.length} cụm gợi ý Band 8`,
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/xp.webp'),
        title: 'Chấm 4 tiêu chí',
        sub: '+60 Mastery XP sửa Draft 2 · +150 XP hạ Boss',
      },
    ];

    return (
      <div
        className="max-w-6xl mx-auto px-3 sm:px-6 py-2 sm:py-6 space-y-2.5 sm:space-y-6"
        data-testid="w1-lobby"
        data-mascot-ok="true"
      >
        <style>{`
          @keyframes w1-lobby-float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-4px); }
          }
          .w1-lobby-emblem {
            animation: w1-lobby-float 2.6s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .w1-lobby-emblem { animation: none !important; }
          }
          [data-reduced-motion="true"] .w1-lobby-emblem {
            animation: none !important;
          }
        `}</style>

        {/* Thanh chế độ + lối tắt Kho bài viết (gọn 1 hàng trên 375px) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center rounded-[var(--radius-md)] border p-1 gap-1"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
            role="group"
            aria-label="Chế độ luyện viết"
          >
            <button
              type="button"
              onClick={() => setEssayMode('training')}
              aria-pressed={essayMode === 'training'}
              data-testid="w1-mode-training"
              className="min-h-[44px] px-2 sm:px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
              style={{
                backgroundColor:
                  essayMode === 'training'
                    ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                    : 'transparent',
                border:
                  essayMode === 'training'
                    ? '2px solid var(--color-writing)'
                    : '1px solid transparent',
                color: essayMode === 'training' ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              <img
                src={resolveAssetUrl('assets/icons/fluent/ui/goal.webp')}
                alt=""
                aria-hidden="true"
                width={32}
                height={32}
                loading="eager"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <span>Luyện tập</span>
            </button>
            <button
              type="button"
              onClick={() => setEssayMode('exam')}
              aria-pressed={essayMode === 'exam'}
              data-testid="w1-mode-exam"
              className="min-h-[44px] px-2 sm:px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
              style={{
                backgroundColor:
                  essayMode === 'exam'
                    ? 'color-mix(in srgb, var(--color-text) 14%, var(--color-surface))'
                    : 'transparent',
                border:
                  essayMode === 'exam'
                    ? '2px solid var(--color-text)'
                    : '1px solid transparent',
                color: essayMode === 'exam' ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              <img
                src={resolveAssetUrl('assets/icons/fluent/ui/brain.webp')}
                alt=""
                aria-hidden="true"
                width={32}
                height={32}
                loading="eager"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <span>Thi thử</span>
            </button>
          </div>

          <Link
            href="/portfolio"
            data-testid="w1-open-portfolio-btn"
            className="design-btn min-h-[44px] px-2.5 sm:px-3 rounded-[var(--radius-md)] border inline-flex flex-row items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            <img
              src={resolveAssetUrl('assets/icons/fluent/ui/bookmark.webp')}
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              loading="eager"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span>
              Kho bài<span className="hidden sm:inline"> viết</span>
            </span>
          </Link>
        </div>

        <InlineStatusBanner message={toastMsg} onDismiss={() => setToastMsg(null)} />

        {/* Bản nháp đang dở (W1-01) — dùng variant="secondary" để giữ đúng 1 nút primary trên Hero (D6) */}
        {pendingDraft && (
          <Card padding="md" skillAccent="writing" className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="writing" size="sm">
                  Nháp chưa nộp
                </Pill>
                <span className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
                  {formatPromptCodeVi(pendingDraft.taskType, pendingDraft.promptId)} ·{' '}
                  {evaluateWordCount(pendingDraft.taskType, pendingDraft.text).wordCount} từ ·{' '}
                  {formatClock(pendingDraft.elapsedSec)}
                </span>
              </div>
              <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Tiếp tục bài đang viết?
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                skill="writing"
                size="sm"
                onClick={() => void handleResumeDraft()}
                data-testid="w1-resume-draft-btn"
              >
                Tiếp tục viết
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleDiscardDraft()}
                data-testid="w1-discard-draft-btn"
              >
                Xoá nháp
              </Button>
            </div>
          </Card>
        )}

        {/* Hero LiveCard Sảnh W1 với 1 nút primary duy nhất (D6) */}
        <LiveCard
          skill={isExam ? 'exam' : 'writing'}
          breathing={false}
          tilt={allowLobbyMotion}
          examMode={isExam}
          className="p-3 sm:p-5 space-y-2.5 sm:space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
            <div className="space-y-2 sm:space-y-3 min-w-0 flex-1">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <div
                  className={`w-12 h-12 sm:w-16 sm:h-16 rounded-[var(--radius-lg)] border-2 flex items-center justify-center shrink-0 ${
                    allowLobbyMotion ? 'w1-lobby-emblem' : ''
                  }`}
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-writing) 22%, var(--color-surface-2))',
                    borderColor:
                      'color-mix(in srgb, var(--color-writing) 56%, var(--color-border))',
                  }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/games/w1.webp')}
                    alt=""
                    aria-hidden="true"
                    width={48}
                    height={48}
                    loading="eager"
                    decoding="async"
                    className="w-10 h-10 sm:w-12 sm:h-12 object-contain"
                  />
                </div>

                <div className="min-w-0 space-y-0.5 sm:space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="writing" size="sm">
                      W1 · Phòng Luyện Viết
                    </Pill>
                    <Pill tone={isExam ? 'exam' : 'info'} size="sm">
                      {isExam ? 'Thi thử (0 XP)' : `Mức luyện: ${formatBandLabel(level)}`}
                    </Pill>
                    <Pill tone="neutral" size="sm" className="hidden sm:inline-flex">
                      {task2Prompts.length} bài luận · {task1Entries.length} biểu đồ
                    </Pill>
                  </div>
                  <h1
                    className="font-display text-lg sm:text-2xl font-extrabold leading-tight"
                    style={{ color: 'var(--color-text)' }}
                  >
                    Phòng luyện viết học thuật IELTS
                  </h1>
                </div>
              </div>

              {!isExam && (
                <Mascot
                  state="co-vu"
                  showBubble={true}
                  size={72}
                  examMode={false}
                  say={lobbyMascotSay}
                />
              )}
            </div>

            <div
              className="hidden lg:flex items-center justify-center p-3 rounded-[var(--radius-lg)] border shrink-0"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--color-writing) 8%, var(--color-surface-2))',
                borderColor: 'var(--color-border)',
              }}
            >
              <img
                src={resolveAssetUrl('assets/illustrations/goals.svg')}
                alt=""
                aria-hidden="true"
                width={176}
                height={124}
                loading="eager"
                decoding="async"
                className="w-44 h-28 object-contain"
              />
            </div>
          </div>

          {/* Đề bài đang chọn trên Hero + 1 nút Primary duy nhất (D6) */}
          {(taskType === 'task2' ? featuredTask2 : featuredTask1) && (
            <div
              data-testid="w1-hero-selected-prompt"
              className="p-3 sm:p-4 rounded-[var(--radius-md)] border flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3.5"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--color-writing) 8%, var(--color-surface-2))',
                borderColor: 'color-mix(in srgb, var(--color-writing) 42%, var(--color-border))',
              }}
            >
              <div className="min-w-0 space-y-1.5 flex-1">
                {taskType === 'task2' && featuredTask2 ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <img
                        src={resolveAssetUrl('assets/icons/fluent/badges/band-80.webp')}
                        alt=""
                        aria-hidden="true"
                        width={32}
                        height={32}
                        loading="eager"
                        decoding="async"
                        className="w-8 h-8 object-contain shrink-0"
                      />
                      <Pill tone="writing" size="sm">
                        {ESSAY_TYPE_LABELS_VI[featuredTask2.essayType]}
                      </Pill>
                      <Pill tone="neutral" size="sm">
                        {formatTopicVi(featuredTask2.topic)}
                      </Pill>
                      <Pill tone="neutral" size="sm">
                        {formatBandLabel(featuredTask2.difficulty)}
                      </Pill>
                      <span
                        className="text-xs font-mono"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        ≥ 250 từ · 40 phút
                      </span>
                    </div>
                    <p
                      className="text-sm sm:text-base font-semibold leading-snug"
                      style={{ color: 'var(--color-text)' }}
                    >
                      {featuredTask2.prompt}
                    </p>
                  </>
                ) : featuredTask1 ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone="writing" size="sm">
                        {CHART_KIND_LABELS_VI[featuredTask1.kind]}
                      </Pill>
                      <Pill tone="neutral" size="sm">
                        {formatTopicVi(featuredTask1.topic)}
                      </Pill>
                      <Pill tone="neutral" size="sm">
                        {formatBandLabel(featuredTask1.difficulty)}
                      </Pill>
                      <span
                        className="text-xs font-mono"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        ≥ 150 từ · 20 phút · {featuredTask1.keyFeatureCount} điểm chính
                      </span>
                    </div>
                    <p
                      className="text-sm sm:text-base font-bold leading-snug"
                      style={{ color: 'var(--color-text)' }}
                    >
                      {featuredTask1.title}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {featuredTask1.promptPreview}...
                    </p>
                  </>
                ) : null}
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch gap-2 shrink-0">
                <Button
                  variant="primary"
                  skill={isExam ? 'exam' : 'writing'}
                  size="lg"
                  loading={loadingTask1Detail}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={handleStartSelected}
                  data-testid="w1-start-selected-btn"
                  className="min-h-[48px] whitespace-nowrap"
                >
                  Bắt đầu viết ngay
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<Sparkles className="w-4 h-4" />}
                  onClick={handlePickSuggested}
                  data-testid="w1-suggest-btn"
                >
                  Đề gợi ý hôm nay
                </Button>
              </div>
            </div>
          )}

          {/* 3 điểm nổi bật với icon màu Fluent 3D */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {lobbyHighlights.map((item) => (
              <div
                key={item.title}
                className="rounded-[var(--radius-md)] border px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-center gap-2.5"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <img
                  src={item.icon}
                  alt=""
                  aria-hidden="true"
                  width={32}
                  height={32}
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                    {item.title}
                  </div>
                  <div className="text-xs leading-tight" style={{ color: 'var(--color-text-dim)' }}>
                    {item.sub}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </LiveCard>

        {/* Thanh chọn Task 2 / Task 1 & Bộ lọc thuần Việt (không dùng <select> gốc: D10) */}
        <Card padding="md" className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex flex-wrap rounded-[var(--radius-md)] p-1 border"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setTaskType('task2');
                  setTopicFilter('all');
                }}
                aria-pressed={taskType === 'task2'}
                data-testid="w1-tab-task2"
                className="min-h-[44px] px-4 py-2 rounded-[var(--radius-sm)] text-sm font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    taskType === 'task2'
                      ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                      : 'transparent',
                  border:
                    taskType === 'task2'
                      ? '2px solid var(--color-writing)'
                      : '1px solid transparent',
                  color: taskType === 'task2' ? 'var(--color-text)' : 'var(--color-text-dim)',
                }}
              >
                Bài luận · Task 2 ({task2Prompts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTaskType('task1');
                  setTopicFilter('all');
                }}
                aria-pressed={taskType === 'task1'}
                data-testid="w1-tab-task1"
                className="min-h-[44px] px-4 py-2 rounded-[var(--radius-sm)] text-sm font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    taskType === 'task1'
                      ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                      : 'transparent',
                  border:
                    taskType === 'task1'
                      ? '2px solid var(--color-writing)'
                      : '1px solid transparent',
                  color: taskType === 'task1' ? 'var(--color-text)' : 'var(--color-text-dim)',
                }}
              >
                Biểu đồ · Task 1 ({task1Entries.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Filter className="w-4 h-4" />}
                onClick={() => setTopicSheetOpen(true)}
                data-testid="w1-topic-filter-btn"
              >
                Chủ đề: {topicFilter === 'all' ? 'Tất cả' : formatTopicVi(topicFilter)}
              </Button>

              <div className="relative flex-1 sm:flex-initial">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--color-text-faint)' }}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm từ khóa đề..."
                  aria-label="Tìm kiếm đề bài"
                  className="min-h-[44px] text-base sm:text-sm pl-9 pr-3 py-2 rounded-[var(--radius-sm)] border w-full sm:w-52"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bộ lọc dạng bài / biểu đồ */}
          <div className="flex flex-wrap items-center gap-2">
            {taskType === 'task2' ? (
              <>
                <button
                  type="button"
                  onClick={() => setEssayTypeFilter('all')}
                  aria-pressed={essayTypeFilter === 'all'}
                  className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      essayTypeFilter === 'all'
                        ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                    border:
                      essayTypeFilter === 'all'
                        ? '2px solid var(--color-writing)'
                        : '1px solid var(--color-border)',
                    color:
                      essayTypeFilter === 'all' ? 'var(--color-text)' : 'var(--color-text-dim)',
                  }}
                >
                  Tất cả dạng
                </button>
                {(Object.keys(ESSAY_TYPE_LABELS_VI) as EssayType[]).map((et) => (
                  <button
                    key={et}
                    type="button"
                    onClick={() => setEssayTypeFilter(et)}
                    aria-pressed={essayTypeFilter === et}
                    className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor:
                        essayTypeFilter === et
                          ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                          : 'var(--color-surface-2)',
                      border:
                        essayTypeFilter === et
                          ? '2px solid var(--color-writing)'
                          : '1px solid var(--color-border)',
                      color:
                        essayTypeFilter === et ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    {ESSAY_TYPE_LABELS_VI[et]}
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setChartKindFilter('all')}
                  aria-pressed={chartKindFilter === 'all'}
                  className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      chartKindFilter === 'all'
                        ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                    border:
                      chartKindFilter === 'all'
                        ? '2px solid var(--color-writing)'
                        : '1px solid var(--color-border)',
                    color:
                      chartKindFilter === 'all' ? 'var(--color-text)' : 'var(--color-text-dim)',
                  }}
                >
                  Tất cả biểu đồ
                </button>
                {(Object.keys(CHART_KIND_LABELS_VI) as ChartKind[]).map((ck) => (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => setChartKindFilter(ck)}
                    aria-pressed={chartKindFilter === ck}
                    className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor:
                        chartKindFilter === ck
                          ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                          : 'var(--color-surface-2)',
                      border:
                        chartKindFilter === ck
                          ? '2px solid var(--color-writing)'
                          : '1px solid var(--color-border)',
                      color:
                        chartKindFilter === ck ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    {CHART_KIND_LABELS_VI[ck]}
                  </button>
                ))}
              </>
            )}
          </div>
        </Card>

        {/* Kho đề phụ: chọn để đưa lên Hero, KHÔNG lặp nút primary (D6) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              {taskType === 'task2'
                ? `Kho đề Bài luận (${filteredTask2.length} đề)`
                : `Kho đề Biểu đồ (${filteredTask1.length} đề)`}
            </h2>
            <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Chạm thẻ bất kỳ để chọn lên khung đầu trang
            </span>
          </div>

          {taskType === 'task2' ? (
            filteredTask2.length === 0 ? (
              <EmptyState
                title="Không có đề Task 2 khớp bộ lọc"
                description="Thử xoá từ khoá tìm kiếm hoặc chọn lại chủ đề khác."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredTask2.map((p) => {
                  const done = completedPromptIds.has(p.id);
                  const isSelected = featuredTask2?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      data-testid={`w1-prompt-${p.id}`}
                      onClick={() => {
                        setSelectedTask2Id(p.id);
                        if (!isExam) playSfx('tap', { examMode: false });
                        scrollMobileToHero();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedTask2Id(p.id);
                          scrollMobileToHero();
                        }
                      }}
                      className="rounded-[var(--radius-lg)] border p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors focus-visible:outline-2"
                      style={{
                        backgroundColor: isSelected
                          ? 'color-mix(in srgb, var(--color-writing) 10%, var(--color-surface))'
                          : 'var(--color-surface)',
                        borderColor: isSelected ? 'var(--color-writing)' : 'var(--color-border)',
                        borderWidth: isSelected ? '2px' : '1px',
                      }}
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold" style={{ color: 'var(--color-text-dim)' }}>
                            {formatPromptCodeVi('task2', p.id)}
                          </span>
                          <Pill tone="writing" size="sm">
                            {ESSAY_TYPE_LABELS_VI[p.essayType]}
                          </Pill>
                          <Pill tone="neutral" size="sm">
                            {formatTopicVi(p.topic)}
                          </Pill>
                          <Pill tone="neutral" size="sm">
                            {formatBandLabel(p.difficulty)}
                          </Pill>
                          {done && (
                            <Pill tone="correct" size="sm">
                              Đã viết
                            </Pill>
                          )}
                          {isSelected && (
                            <Pill tone="info" size="sm">
                              Đang chọn
                            </Pill>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                          {p.prompt}
                        </p>
                      </div>
                      <div
                        className="flex items-center justify-between pt-2 border-t text-xs"
                        style={{ borderColor: 'var(--color-border)' }}
                      >
                        <span className="font-mono" style={{ color: 'var(--color-text-dim)' }}>
                          ≥ 250 từ · 40 phút
                        </span>
                        <span
                          className="font-semibold"
                          style={{ color: isSelected ? 'var(--color-writing)' : 'var(--color-text-dim)' }}
                        >
                          {isSelected ? '✓ Sẵn sàng ở khung trên' : 'Chạm để chọn'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredTask1.length === 0 ? (
            <EmptyState
              title="Không có đề biểu đồ khớp bộ lọc"
              description="Thử xoá từ khoá tìm kiếm hoặc chọn lại loại biểu đồ."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredTask1.map((entry) => {
                const done = completedPromptIds.has(entry.id);
                const isSelected = featuredTask1?.id === entry.id;
                return (
                  <div
                    key={entry.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    data-testid={`w1-prompt-${entry.id}`}
                    onClick={() => {
                      setSelectedTask1Id(entry.id);
                      if (!isExam) playSfx('tap', { examMode: false });
                      scrollMobileToHero();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTask1Id(entry.id);
                        scrollMobileToHero();
                      }
                    }}
                    className="rounded-[var(--radius-lg)] border p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors focus-visible:outline-2"
                    style={{
                      backgroundColor: isSelected
                        ? 'color-mix(in srgb, var(--color-writing) 10%, var(--color-surface))'
                        : 'var(--color-surface)',
                      borderColor: isSelected ? 'var(--color-writing)' : 'var(--color-border)',
                      borderWidth: isSelected ? '2px' : '1px',
                    }}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold" style={{ color: 'var(--color-text-dim)' }}>
                          {formatPromptCodeVi('task1', entry.id)}
                        </span>
                        <Pill tone="writing" size="sm">
                          {CHART_KIND_LABELS_VI[entry.kind]}
                        </Pill>
                        <Pill tone="neutral" size="sm">
                          {formatTopicVi(entry.topic)}
                        </Pill>
                        <Pill tone="neutral" size="sm">
                          {formatBandLabel(entry.difficulty)}
                        </Pill>
                        {done && (
                          <Pill tone="correct" size="sm">
                            Đã viết
                          </Pill>
                        )}
                        {isSelected && (
                          <Pill tone="info" size="sm">
                            Đang chọn
                          </Pill>
                        )}
                      </div>
                      <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                        {entry.title}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        {entry.promptPreview}...
                      </p>
                    </div>
                    <div
                      className="flex items-center justify-between pt-2 border-t text-xs"
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      <span className="font-mono" style={{ color: 'var(--color-text-dim)' }}>
                        ≥ 150 từ · 20 phút · {entry.keyFeatureCount} điểm chính
                      </span>
                      <span
                        className="font-semibold"
                        style={{ color: isSelected ? 'var(--color-writing)' : 'var(--color-text-dim)' }}
                      >
                        {isSelected ? '✓ Sẵn sàng ở khung trên' : 'Chạm để chọn'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sheet chọn chủ đề thuần Việt thay cho <select> gốc (D10) */}
        <Sheet
          open={topicSheetOpen}
          onClose={() => setTopicSheetOpen(false)}
          title="Chọn chủ đề luyện viết"
          subtitle="Lọc kho đề theo chủ đề quen thuộc của IELTS Academic"
          side="bottom"
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setTopicFilter('all');
                setTopicSheetOpen(false);
              }}
              aria-pressed={topicFilter === 'all'}
              className="min-h-[44px] px-4 py-2 rounded-full text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor:
                  topicFilter === 'all'
                    ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                border:
                  topicFilter === 'all'
                    ? '2px solid var(--color-writing)'
                    : '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              Tất cả chủ đề
            </button>
            {availableTopics.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTopicFilter(t);
                  setTopicSheetOpen(false);
                }}
                aria-pressed={topicFilter === t}
                className="min-h-[44px] px-4 py-2 rounded-full text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    topicFilter === t
                      ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                  border:
                    topicFilter === t
                      ? '2px solid var(--color-writing)'
                      : '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {formatTopicVi(t)}
              </button>
            ))}
          </div>
        </Sheet>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Stage 2: Clean Writing / Revise Workspace (0 Mascot, 0 Motion: J3/J7/J10)
  // -------------------------------------------------------------------------

  const currentPromptText =
    taskType === 'task1' ? (activeTask1?.prompt ?? '') : (activeTask2?.prompt ?? '');
  const currentPromptId = taskType === 'task1' ? (activeTask1?.id ?? '') : (activeTask2?.id ?? '');
  const minWords = getMinWords(taskType);

  const wordColor =
    wordEval.status === 'ok'
      ? 'var(--color-correct)'
      : wordEval.status === 'under_min'
        ? 'var(--color-partial)'
        : 'var(--color-text-dim)';

  const timerColor =
    timerEval.warningLevel === 'overtime' || timerEval.warningLevel === 'one_min'
      ? 'var(--color-wrong)'
      : timerEval.warningLevel === 'five_min'
        ? 'var(--color-partial)'
        : 'var(--color-text)';

  if (lifecycle.stage === 'write' || lifecycle.stage === 'revise') {
    const isRevising = lifecycle.stage === 'revise';
    const isTask1Map = taskType === 'task1' && activeTask1?.kind === 'map';
    return (
      <div
        className={`${isTask1Map ? 'max-w-7xl' : 'max-w-6xl'} mx-auto px-3 sm:px-6 py-2 sm:py-5 space-y-2 sm:space-y-3.5`}
        data-theme={isExam ? 'exam' : undefined}
        data-mode={isExam ? 'exam' : undefined}
        data-testid="w1-writing-workspace"
        style={
          isExam
            ? { backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }
            : undefined
        }
      >
        {/* Thanh công cụ viết bài gọn 1 hàng trên iPhone 375×667 (trung tính tuyệt đối ở Exam) */}
        <div
          className="rounded-[var(--radius-md)] border px-2 sm:px-4 py-1.5 sm:py-2.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5"
          style={{
            backgroundColor: isExam ? 'var(--color-surface-2)' : 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={handleRequestBackToSelect}
              data-testid="w1-back-select-btn"
              className="px-2 sm:px-3 whitespace-nowrap"
            >
              <span className="sm:hidden">Đổi đề</span>
              <span className="hidden sm:inline">Chọn đề khác</span>
            </Button>
            {isExam ? (
              <span
                className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider rounded border whitespace-nowrap"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                THI · {taskType === 'task1' ? 'T1' : 'T2'}
              </span>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5">
                <Pill tone="writing" size="sm">
                  {taskType === 'task1' ? 'Biểu đồ · Task 1' : 'Bài luận · Task 2'}
                </Pill>
                <Pill tone="info" size="sm">
                  Luyện tập
                </Pill>
              </div>
            )}
            {isRevising && (
              <Pill tone="vocab" size="sm">
                Bản sửa v{lifecycle.revisionNumber + 1}/{MAX_REVISIONS_PER_ESSAY + 1}
              </Pill>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {isExam ? (
              <Timer
                remainingSec={Math.max(0, timerEval.remainingSec)}
                totalSec={timerEval.recommendedSec}
                examMode={true}
                size="md"
              />
            ) : (
              <div className="flex items-center gap-1 sm:gap-2">
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: timerColor }} />
                <span
                  className="font-mono text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap"
                  style={{ color: timerColor }}
                  title={timerEval.messageVi ?? undefined}
                >
                  {formatClock(elapsedSec)}
                  <span className="hidden sm:inline"> / {formatClock(timerEval.recommendedSec)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setTimerPaused((p) => !p)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                  aria-label={timerPaused ? 'Tiếp tục đồng hồ' : 'Tạm dừng đồng hồ'}
                >
                  {timerPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
              </div>
            )}

            <div
              className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-[var(--radius-sm)] border font-mono text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: wordEval.meetsMinimum ? 'var(--color-correct)' : 'var(--color-border)',
                color: wordColor,
              }}
              data-testid="w1-word-counter"
            >
              {wordEval.wordCount}/{minWords} từ
            </div>
          </div>
        </div>

        <InlineStatusBanner message={toastMsg} onDismiss={() => setToastMsg(null)} />

        {/* Thanh 3 mục tiêu nhỏ tĩnh 1 hàng gọn ngoài vùng gõ (01 §6.3, ẩn ở Exam) */}
        {!isExam && (
          <div
            data-testid="w1-mini-goals-bar"
            role="group"
            className="grid grid-cols-3 gap-1 sm:gap-2"
            aria-label="3 mục tiêu nhỏ trong bài viết"
          >
            {miniGoals.goals.map((g) => {
              const mobileText =
                g.id === 'no_cliche'
                  ? g.achieved
                    ? '0 sáo'
                    : g.progressText === 'Chờ gõ'
                      ? '0 sáo'
                      : g.progressText
                  : g.progressText;
              return (
                <div
                  key={g.id}
                  data-testid={`w1-live-goal-${g.id}`}
                  className="rounded-[var(--radius-sm)] border px-2 sm:px-3 py-1 sm:py-2 flex items-center justify-center sm:justify-between gap-1 sm:gap-2 text-xs min-w-0"
                  style={{
                    backgroundColor: g.achieved
                      ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                      : 'var(--color-surface)',
                    borderColor: g.achieved ? 'var(--color-correct)' : 'var(--color-border)',
                  }}
                >
                  <span className="sm:hidden font-mono font-bold truncate" style={{ color: g.achieved ? 'var(--color-correct)' : 'var(--color-text)' }}>
                    {g.achieved ? '✓ ' : '○ '}
                    {mobileText}
                  </span>
                  <span className="hidden sm:inline font-semibold truncate" style={{ color: 'var(--color-text)' }}>
                    {g.achieved ? '★ ' : '☆ '}
                    {g.labelVi}
                  </span>
                  <span
                    className="hidden sm:inline font-mono font-bold shrink-0"
                    style={{ color: g.achieved ? 'var(--color-correct)' : 'var(--color-text-dim)' }}
                  >
                    {g.progressText}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Cảnh báo thời gian / dán văn bản */}
        {timerEval.messageVi && (
          <div
            className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs flex items-center gap-2"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: timerColor,
              color: timerColor,
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{timerEval.messageVi}</span>
          </div>
        )}

        {pasteWarning && (
          <div
            className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs flex items-center gap-2"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-wrong)',
              color: 'var(--color-wrong)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{pasteWarning}</span>
          </div>
        )}

        {/* Gợi ý lỗi từ bản trước khi đang sửa bài */}
        {isRevising && previousIssues.length > 0 && (
          <Card padding="sm" className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-writing)' }}>
              Các lỗi từ bản trước cần khắc phục ({previousIssues.length})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {previousIssues.slice(0, 6).map((iss, idx) => (
                <div
                  key={idx}
                  className="text-xs p-2.5 rounded-[var(--radius-sm)] border space-y-1"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="font-mono font-semibold" style={{ color: 'var(--color-wrong)' }}>
                    [{iss.criterion}] &ldquo;{iss.quote}&rdquo;
                  </div>
                  <div style={{ color: 'var(--color-text-dim)' }}>{iss.problemVi}</div>
                  <div className="font-mono" style={{ color: 'var(--color-correct)' }}>
                    → {iss.fix}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Không gian viết chính (sạch tuyệt đối: 0 chuyển động, chữ ≥ 17px mobile / 18px desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div
            className={
              isTask1Map
                ? 'lg:col-span-6 space-y-4'
                : taskType === 'task1'
                  ? 'lg:col-span-5 space-y-4'
                  : isExam
                    ? 'lg:col-span-12 space-y-4'
                    : 'lg:col-span-8 space-y-4'
            }
          >
            <Card padding="sm" className="sm:p-4 space-y-1.5 sm:space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-writing)' }}>
                  Đề bài · {formatPromptCodeVi(taskType, currentPromptId)}
                </span>
                <span
                  className="text-xs font-mono"
                  style={{ color: lastSavedTime ? 'var(--color-correct)' : 'var(--color-text-dim)' }}
                >
                  {lastSavedTime
                    ? `Đã lưu nháp lúc ${lastSavedTime}`
                    : `Viết tối thiểu ${minWords} từ`}
                </span>
              </div>
              <p
                className="text-[17px] sm:text-[18px] leading-snug sm:leading-relaxed font-medium"
                style={{ color: 'var(--color-text)' }}
              >
                {currentPromptText}
              </p>
            </Card>

            {taskType === 'task1' && activeTask1 && (
              <ChartRenderer visual={activeTask1} kind={activeTask1.kind} compact />
            )}

            {/* Ô viết Task 2 */}
            {taskType === 'task2' && (
              <div className="space-y-3">
                {!isExam && showPlan && (
                  <PlanGate
                    value={planGateDraft}
                    onChange={(next) => {
                      setPlanGateDraft(next);
                      setPlanNotes(
                        [next.stance, next.point1, next.example1, next.point2, next.example2]
                          .filter(Boolean)
                          .join('\n'),
                      );
                    }}
                    ideaBank={ideaBank120}
                    topic={activeTask2?.topic}
                    promptText={activeTask2?.prompt}
                    onComplete={() => setShowPlan(false)}
                  />
                )}

                <textarea
                  value={essayText}
                  onChange={(e) => setEssayText(e.target.value)}
                  onPaste={handleEditorPaste}
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  rows={12}
                  data-testid="w1-essay-textarea"
                  aria-label="Khung viết bài luận Task 2"
                  placeholder="Bắt đầu viết bài luận Task 2 tại đây (tối thiểu 250 từ)..."
                  className="w-full rounded-[var(--radius-md)] border p-4 sm:p-5 text-[17px] sm:text-[18px] leading-relaxed resize-y"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                    fontFamily: 'var(--font-ui)',
                  }}
                />
              </div>
            )}
          </div>

          {/* Cột phải: Ô viết Task 1 HOẶC Trợ lý luyện tập (ẩn hoàn toàn trong Exam Task 2) */}
          {(taskType === 'task1' || !isExam) && (
            <div
              className={
                isTask1Map
                  ? 'lg:col-span-6 space-y-4'
                  : taskType === 'task1'
                    ? 'lg:col-span-7 space-y-4'
                    : 'lg:col-span-4 space-y-4'
              }
            >
              {taskType === 'task1' && (
                <div className="space-y-3">
                  <textarea
                    value={essayText}
                    onChange={(e) => setEssayText(e.target.value)}
                    onPaste={handleEditorPaste}
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    rows={12}
                    data-testid="w1-essay-textarea"
                    aria-label="Khung viết báo cáo biểu đồ Task 1"
                    placeholder="Bắt đầu viết báo cáo Task 1 tại đây (Mở bài → Tổng quan → Thân bài 1 & 2, tối thiểu 150 từ)..."
                    className="w-full rounded-[var(--radius-md)] border p-4 sm:p-5 text-[17px] sm:text-[18px] leading-relaxed resize-y"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                      fontFamily: 'var(--font-ui)',
                    }}
                  />
                </div>
              )}

              {/* Trợ lý Luyện tập (tắt sạch trong Exam để giống thi thật: B7/SR-24) */}
              {!isExam && (
                <>
                  {/* Chip gợi ý 3–5 từ từ Sổ từ cá nhân (V3) */}
                  {personalVocabChips.length > 0 && (
                    <Card padding="md" className="space-y-2.5" data-testid="w1-personal-vocab-chips">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--color-text)' }}>
                          <BookOpen className="w-4 h-4" style={{ color: 'var(--color-vocab)' }} />
                          Từ sổ của bạn
                        </h3>
                        <Pill tone="vocab" size="sm">
                          {personalVocabChips.filter((c) => textContainsVocabLemma(essayText, c)).length}/
                          {personalVocabChips.length} đã dùng
                        </Pill>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {personalVocabChips.map((chip) => {
                          const used = textContainsVocabLemma(essayText, chip);
                          return (
                            <span
                              key={chip.id}
                              title={chip.meaningVi}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-pill)] border text-xs font-semibold"
                              style={{
                                backgroundColor: used
                                  ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface-2))'
                                  : 'var(--color-surface-2)',
                                borderColor: used ? 'var(--color-correct)' : 'var(--color-border)',
                                color: 'var(--color-text)',
                              }}
                            >
                              {used && <Check className="w-3 h-3" style={{ color: 'var(--color-correct)' }} />}
                              <span>{chip.term}</span>
                            </span>
                          );
                        })}
                      </div>
                    </Card>
                  )}

                  {/* Connector Diet live (từ nối / 100 từ) */}
                  <ConnectorDiet text={essayText} />

                  {/* Kiểm lỗi bề mặt tức thì (lintSurfaceText · Zero-WASM) */}
                  <Card padding="md" className="space-y-2.5" data-testid="w1-surface-lint-card">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                        Soi lỗi bề mặt tức thì
                      </h3>
                      <Pill tone={surfaceLint.issues.length > 0 ? 'partial' : 'correct'} size="sm">
                        {surfaceLint.issues.length === 0 ? 'Sạch lỗi' : `${surfaceLint.issues.length} lỗi`}
                      </Pill>
                    </div>
                    {surfaceLint.issues.length === 0 ? (
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        Tự động bắt lỗi a/an, lặp từ, viết hoa đầu câu & chính tả IELTS ngay khi gõ.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs">
                        {surfaceLint.issues.slice(0, 6).map((iss, idx) => (
                          <li
                            key={`${iss.kind}-${iss.start}-${idx}`}
                            className="flex items-start justify-between gap-2 rounded-[var(--radius-sm)] border p-2"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderColor: 'var(--color-border)',
                            }}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="font-mono">
                                <span className="line-through" style={{ color: 'var(--color-wrong)' }}>
                                  {iss.found}
                                </span>{' '}
                                →{' '}
                                <span className="font-semibold" style={{ color: 'var(--color-correct)' }}>
                                  {iss.suggestion}
                                </span>
                              </p>
                              <p style={{ color: 'var(--color-text-dim)' }}>{iss.messageVi}</p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEssayText(
                                  (prev) =>
                                    prev.slice(0, iss.start) + iss.suggestion + prev.slice(iss.end),
                                );
                              }}
                            >
                              Sửa
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>

                  {/* Quét cụm sáo rỗng theo thời gian thực */}
                  <Card padding="md" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                        <AlertTriangle
                          className="w-4 h-4"
                          style={{
                            color:
                              clicheMatches.length > 0
                                ? 'var(--color-partial)'
                                : 'var(--color-correct)',
                          }}
                        />
                        Quét cụm sáo rỗng
                      </h3>
                      <Pill tone={clicheMatches.length > 0 ? 'partial' : 'correct'} size="sm">
                        {clicheMatches.length === 0 ? 'Sạch' : `${clicheMatches.length} cụm`}
                      </Pill>
                    </div>

                    {clicheMatches.length === 0 ? (
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        Chưa phát hiện cụm sáo rỗng nào. Bộ quét kiểm tra tự động {cliches.length} cụm hay bị trừ điểm.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1" tabIndex={0}>
                        {clicheMatches.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-[var(--radius-sm)] border p-2.5 space-y-1.5"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderColor:
                                m.severity === 'high' ? 'var(--color-wrong)' : 'var(--color-partial)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold" style={{ color: 'var(--color-wrong)' }}>
                                &ldquo;{m.matchedText}&rdquo;
                              </span>
                              <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                                {CLICHE_CATEGORY_LABELS_VI[m.category] ?? m.category}
                                {m.count > 1 ? ` · ×${m.count}` : ''}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                              {m.whyAvoidVi}
                            </p>
                            <div className="space-y-1 pt-1">
                              <span className="text-xs font-semibold" style={{ color: 'var(--color-correct)' }}>
                                Gợi ý Band 8.0:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {m.betterAlternatives.map((alt) => (
                                  <span
                                    key={alt}
                                    className="text-xs font-mono px-1.5 py-0.5 rounded border"
                                    style={{
                                      backgroundColor: 'var(--color-surface)',
                                      borderColor: 'var(--color-border)',
                                      color: 'var(--color-text)',
                                    }}
                                  >
                                    {alt}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  {/* Gợi ý cụm từ học thuật cho mục tiêu sao thứ 2 */}
                  {targetAcademicPhrases.length > 0 && (
                    <Card padding="md" className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                          Cụm học thuật gợi ý
                        </h3>
                        <Pill tone={miniGoals.goals[1].achieved ? 'correct' : 'neutral'} size="sm">
                          {miniGoals.goals[1].progressText}
                        </Pill>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {targetAcademicPhrases.slice(0, 8).map((phrase) => {
                          const used = miniGoals.matchedAcademicPhrases.some(
                            (m) => m.toLowerCase() === phrase.toLowerCase(),
                          );
                          return (
                            <span
                              key={phrase}
                              className="text-xs font-mono px-2 py-1 rounded-[var(--radius-sm)] border"
                              style={{
                                backgroundColor: used
                                  ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))'
                                  : 'var(--color-surface-2)',
                                borderColor: used ? 'var(--color-correct)' : 'var(--color-border)',
                                color: used ? 'var(--color-correct)' : 'var(--color-text-dim)',
                              }}
                            >
                              {used ? '✓ ' : ''}
                              {phrase}
                            </span>
                          );
                        })}
                      </div>
                    </Card>
                  )}

                  {/* Ngân hàng ý (Task 2) / Điểm chính (Task 1) */}
                  {showHelperBank && (
                    <Card padding="md" className="space-y-3">
                      <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                        <Lightbulb className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
                        {taskType === 'task2' ? 'Ngân hàng ý gợi ý' : 'Điểm chính cần nêu'}
                      </h3>

                      {taskType === 'task2' && activeTask2 && (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1" tabIndex={0}>
                          {activeTask2.ideaBank.map((item, idx) => (
                            <div
                              key={idx}
                              className="rounded-[var(--radius-sm)] border p-2.5 space-y-1 text-xs"
                              style={{
                                backgroundColor: 'var(--color-surface-2)',
                                borderColor: 'var(--color-border)',
                              }}
                            >
                              <Pill tone={item.side === 'against' ? 'partial' : 'info'} size="sm">
                                {IDEA_SIDE_LABELS_VI[item.side] ?? item.side}
                              </Pill>
                              <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                                {item.idea}
                              </p>
                              <p style={{ color: 'var(--color-text-dim)' }}>{item.develop}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {taskType === 'task1' && activeTask1 && (
                        <div className="space-y-2">
                          {activeTask1.keyFeatures.map((kf) => (
                            <div
                              key={kf.id}
                              className="rounded-[var(--radius-sm)] border p-2.5 space-y-1 text-xs"
                              style={{
                                backgroundColor: 'var(--color-surface-2)',
                                borderColor: 'var(--color-border)',
                              }}
                            >
                              <div className="flex items-center gap-1.5">
                                <Pill tone={kf.mustMention ? 'writing' : 'neutral'} size="sm">
                                  {KEY_FEATURE_KIND_LABELS_VI[kf.kind] ?? kf.kind}
                                </Pill>
                                {kf.mustMention && (
                                  <span className="text-xs font-semibold" style={{ color: 'var(--color-writing)' }}>
                                    Bắt buộc
                                  </span>
                                )}
                              </div>
                              <p style={{ color: 'var(--color-text)' }}>{kf.textEn}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Thanh hành động bám đáy 1 hàng gọn ≤ 56px trên iPhone 375×667 (SR-42) */}
        <div
          data-testid="w1-sticky-action-bar"
          className="sticky bottom-0 z-10 rounded-[var(--radius-md)] border px-2 sm:px-3 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 shadow-sm"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))',
          }}
        >
          <span className="hidden sm:inline text-xs font-mono truncate" style={{ color: 'var(--color-text-dim)' }}>
            {!wordEval.canGrade
              ? `Cần tối thiểu ${wordEval.minGradingWords} từ để nộp`
              : lastSavedTime
                ? 'Đã sao lưu tự động'
                : 'Tự động lưu nháp khi gõ'}
          </span>
          <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto flex-nowrap">
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {!isExam && taskType === 'task2' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPlan((v) => !v)}
                  className="px-2 sm:px-3 whitespace-nowrap"
                >
                  <span className="sm:hidden">{showPlan ? 'Ẩn dàn ý' : 'Dàn ý'}</span>
                  <span className="hidden sm:inline">{showPlan ? 'Ẩn dàn ý' : 'Khung dàn ý'}</span>
                </Button>
              )}
              {!isExam && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Lightbulb className="w-4 h-4 hidden sm:inline" />}
                  onClick={() => setShowHelperBank((v) => !v)}
                  className="px-2 sm:px-3 whitespace-nowrap"
                >
                  <span className="sm:hidden">
                    {taskType === 'task1'
                      ? showHelperBank
                        ? 'Ẩn gợi ý'
                        : 'Điểm chính'
                      : showHelperBank
                        ? 'Ẩn ý'
                        : 'Ý tưởng'}
                  </span>
                  <span className="hidden sm:inline">
                    {taskType === 'task1'
                      ? showHelperBank
                        ? 'Ẩn điểm chính'
                        : 'Điểm chính cần nêu'
                      : showHelperBank
                        ? 'Ẩn ngân hàng ý'
                        : 'Ngân hàng ý'}
                  </span>
                </Button>
              )}
            </div>
            <Button
              variant="primary"
              skill={isExam ? 'exam' : 'writing'}
              size="sm"
              disabled={!wordEval.canGrade}
              onClick={() => void handleSubmitEssay()}
              data-testid="w1-submit-essay-btn"
              className="px-3 sm:px-4 whitespace-nowrap shrink-0"
            >
              {isRevising
                ? `Nộp v${lifecycle.revisionNumber + 1}`
                : (
                  <>
                    <span className="sm:hidden">Nộp bài</span>
                    <span className="hidden sm:inline">Nộp bài & Chấm</span>
                  </>
                )}
            </Button>
          </div>
        </div>

        <Modal
          open={showLeaveModal}
          onClose={() => setShowLeaveModal(false)}
          title="Rời khỏi bài đang viết?"
        >
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Bạn đã viết {wordEval.wordCount} từ. Bạn có thể lưu nháp để viết tiếp sau hoặc bỏ bài này.
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => setShowLeaveModal(false)}>
                Tiếp tục viết
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await persistDraftNow();
                  const latest = await essayRepo.loadDraft();
                  setPendingDraft(latest);
                  setShowLeaveModal(false);
                  setLifecycle(createInitialLifecycle());
                }}
              >
                Lưu nháp & chọn đề khác
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  await essayRepo.clearDraft();
                  setPendingDraft(null);
                  setShowLeaveModal(false);
                  setLifecycle(createInitialLifecycle());
                }}
              >
                Bỏ bài
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Stage 4: Balatro Recap View (optional overlay view from Review/Graded)
  // -------------------------------------------------------------------------

  if (showRecap) {
    const scoreLabel =
      latestOverallBand !== null
        ? `Band ≈ ${latestOverallBand.toFixed(1)}`
        : `${wordEval.wordCount} từ`;
    const winStatement =
      latestOverallBand !== null
        ? `Hoàn thành bài viết ${wordEval.wordCount} từ · Band ước lượng ${latestOverallBand.toFixed(1)} · đạt ${miniGoals.starsEarned}/3 sao.`
        : `Hoàn thành bài viết ${wordEval.wordCount} từ trong ${formatClock(submittedElapsedSec)} · đạt ${miniGoals.starsEarned}/3 sao.`;
    const mascotSay = isExam
      ? ''
      : latestOverallBand !== null
        ? `${wordEval.wordCount} từ, Band ước lượng ${latestOverallBand.toFixed(1)} · ${miniGoals.starsEarned}/3 sao!`
        : `${wordEval.wordCount} từ hoàn thành, đạt ${miniGoals.starsEarned}/3 sao viết!`;
    const formattedBonusLabel =
      bonusXpParts.length > 0
        ? bonusXpParts.map((part) => part.replace(/^\+\s*/, '')).join(' + ')
        : undefined;

    return (
      <div
        className="max-w-3xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5"
        data-testid="w1-recap-screen"
      >
        <RecapScreen
          scoreLabel={scoreLabel}
          xpEarned={isExam ? 0 : sessionXpEarned}
          correctCount={1}
          baseXp={isExam ? 0 : submitXpEarned}
          baseSummaryLabel={
            isExam ? undefined : `Hoàn thành bài viết (${submitXpEarned} XP)`
          }
          bonusLabel={formattedBonusLabel}
          charmBonuses={isExam ? [] : sessionCharmResult.triggered}
          winStatement={winStatement}
          durationSec={submittedElapsedSec}
          mascotSay={mascotSay}
          examMode={isExam}
          nextTask={nextTask}
          onNextTask={onNextTask}
          onGoToday={() => onExit()}
        />

        <WritingStarsStrip summary={miniGoals} examMode={isExam} />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="secondary"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => setShowRecap(false)}
            data-testid="w1-back-to-review-btn"
          >
            Quay lại xem nhận xét & sửa bài
          </Button>
          <Link
            href="/portfolio"
            className="design-btn min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mở Kho bài viết</span>
          </Link>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Stage 3: Review, 3 Stars, W1-10 Delta, Checklist, GradingPanel & Model
  // -------------------------------------------------------------------------

  const effectiveBaselineBand =
    lifecycle.revisionNumber > 0 ? v1OverallBand : initialBaselineBand;
  const effectiveBaselineLabel =
    lifecycle.revisionNumber > 0
      ? 'Bản 1'
      : priorGradedCount > 0
        ? 'Trung bình trước'
        : 'Mốc khởi đầu';

  const showRevisionPrimary =
    lifecycle.stage === 'graded' && canReviseEssay(lifecycle.revisionNumber);

  return (
    <div
      className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5"
      data-testid="w1-review-screen"
      data-mode={isExam ? 'exam' : undefined}
    >
      {/* Tiêu đề tổng quan sau khi nộp */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="writing" size="sm">
              {taskType === 'task1' ? 'Biểu đồ · Task 1' : 'Bài luận · Task 2'}
            </Pill>
            <Pill tone={wordEval.meetsMinimum ? 'correct' : 'partial'} size="sm">
              {wordEval.wordCount} từ
            </Pill>
            <Pill tone="neutral" size="sm">
              {formatClock(submittedElapsedSec)}
            </Pill>
            {isExam && (
              <Pill tone="exam" size="sm">
                Thi thử (0 XP)
              </Pill>
            )}
            {lifecycle.revisionNumber > 0 && (
              <Pill tone="vocab" size="sm">
                Bản sửa v{lifecycle.revisionNumber + 1}
              </Pill>
            )}
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            {lifecycle.stage === 'graded'
              ? 'Báo cáo chấm bài & Nâng cấp'
              : 'Đã nộp bài · Tự chấm & Chấm với Claude'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(() => {
            const canViewStaticModel =
              stage2Unlocked ||
              lifecycle.revisionNumber > 0 ||
              (latestResult !== null && !isWritingResultV2(latestResult));
            return (
              <Button
                variant="secondary"
                size="sm"
                disabled={!canViewStaticModel}
                title={
                  canViewStaticModel
                    ? undefined
                    : 'Nộp Draft 2 hoặc bấm mở nhanh trong khung chấm để xem bài mẫu Band 8.0'
                }
                leftIcon={showModel ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                onClick={() => {
                  if (!canViewStaticModel) return;
                  setShowModel((v) => !v);
                }}
                data-testid="w1-toggle-model-btn"
              >
                {!canViewStaticModel
                  ? 'Mở bài mẫu sau Draft 2'
                  : showModel
                    ? 'Ẩn bài mẫu Band 8.0'
                    : 'Xem bài mẫu Band 8.0'}
              </Button>
            );
          })()}
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Trophy className="w-4 h-4" />}
            onClick={() => setShowRecap(true)}
            data-testid="w1-open-recap-btn"
          >
            Xem tổng kết phiên
          </Button>
          {showRevisionPrimary && (
            <Button
              variant="primary"
              skill={isExam ? 'exam' : 'writing'}
              size="sm"
              leftIcon={<FileEdit className="w-4 h-4" />}
              onClick={handleStartRevision}
              data-testid="w1-revise-btn"
            >
              Sửa bài (v{lifecycle.revisionNumber + 2}) & Chấm lại
            </Button>
          )}
          <Link
            href="/portfolio"
            className="design-btn min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kho bài viết</span>
          </Link>
        </div>
      </div>

      <InlineStatusBanner message={toastMsg} onDismiss={() => setToastMsg(null)} />

      {/* 3 ngôi sao mục tiêu nhỏ (01 §6.3, tắt ở Exam) */}
      <WritingStarsStrip summary={miniGoals} examMode={isExam} />

      {/* W1-10: Khung tăng Band động (Bản 1 vs mốc nền, hoặc Bản 1 vs Bản sửa) */}
      <div ref={bandCardRef} className="scroll-mt-16">
        {revisionComparison ? (
          <div
            className="rounded-[var(--radius-lg)] border p-5 space-y-3"
            data-testid="w1-band-delta-card"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor:
                revisionComparison.overallDelta >= 0.5 && !isExam
                  ? 'var(--color-correct)'
                  : 'var(--color-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                <RefreshCw className="w-4 h-4" style={{ color: 'var(--color-correct)' }} />
                So sánh Bản 1 vs Bản {lifecycle.revisionNumber + 1}
              </h3>
              <div className="inline-flex items-center gap-2 font-mono text-sm font-bold tabular-nums">
                <span style={{ color: 'var(--color-text-dim)' }}>
                  {revisionComparison.overallV1.toFixed(1)}
                </span>
                <span aria-hidden="true" style={{ color: 'var(--color-correct)' }}>
                  →
                </span>
                <motion.span
                  key={`rev-${revisionComparison.overallV2}`}
                  initial={fx.allowE1Slide && !isExam ? { opacity: 0, x: -12 } : false}
                  animate={{ opacity: 1, x: 0 }}
                  transition={fx.allowE1Slide && !isExam ? spring.bouncy : { duration: dur.instant }}
                  className="text-lg font-extrabold inline-flex items-center gap-1"
                  style={{
                    color:
                      revisionComparison.overallDelta > 0
                        ? 'var(--color-correct)'
                        : revisionComparison.overallDelta < 0
                          ? 'var(--color-wrong)'
                          : 'var(--color-text)',
                  }}
                >
                  {revisionComparison.overallV2.toFixed(1)}
                  {revisionComparison.overallDelta > 0 && <ArrowUpRight className="w-4 h-4" />}
                  {revisionComparison.overallDelta < 0 && <ArrowDownRight className="w-4 h-4" />}
                  <span>
                    ({revisionComparison.overallDelta >= 0 ? '+' : ''}
                    {revisionComparison.overallDelta.toFixed(1)})
                  </span>
                </motion.span>
              </div>
            </div>
            <p className="text-sm font-medium" style={{ color: 'var(--color-correct)' }}>
              {revisionComparison.winMessageVi}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['TR_TA', 'CC', 'LR', 'GRA'] as const).map((key) => {
                const d = revisionComparison.criteriaDeltas[key];
                const deltaColor =
                  d.delta > 0
                    ? 'var(--color-correct)'
                    : d.delta < 0
                      ? 'var(--color-wrong)'
                      : 'var(--color-text-dim)';
                return (
                  <div
                    key={key}
                    className="rounded-[var(--radius-sm)] border p-3 text-center space-y-1"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: d.delta > 0 ? 'var(--color-correct)' : 'var(--color-border)',
                    }}
                  >
                    <div className="text-xs font-mono font-bold" style={{ color: 'var(--color-text-dim)' }}>
                      {key === 'TR_TA' ? (taskType === 'task1' ? 'TA' : 'TR') : key}
                    </div>
                    <div className="font-mono text-sm font-bold flex items-center justify-center gap-1" style={{ color: 'var(--color-text)' }}>
                      <span>{d.v1.toFixed(1)}</span>
                      <span>→</span>
                      <motion.span
                        initial={fx.allowE1Slide && !isExam ? { opacity: 0, x: -12 } : false}
                        animate={{ opacity: 1, x: 0 }}
                        transition={fx.allowE1Slide && !isExam ? spring.snappy : { duration: dur.instant }}
                      >
                        {d.v2.toFixed(1)}
                      </motion.span>
                    </div>
                    <div className="font-mono text-xs font-bold" style={{ color: deltaColor }}>
                      {d.delta > 0 ? `+${d.delta.toFixed(1)}` : d.delta.toFixed(1)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : v1BaselineDelta ? (
          <div
            className="rounded-[var(--radius-lg)] border p-5 flex flex-wrap items-center justify-between gap-3"
            data-testid="w1-band-delta-card"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor:
                v1BaselineDelta.delta >= 0.5 && !isExam
                  ? 'var(--color-correct)'
                  : 'var(--color-border)',
            }}
          >
            <div className="space-y-0.5">
              <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Tiến bộ Band ước lượng so với {effectiveBaselineLabel.toLowerCase()}
              </div>
              <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                {v1BaselineDelta.delta >= 0.5
                  ? `Tăng +${v1BaselineDelta.delta.toFixed(1)} band — dấu mốc rõ rệt!`
                  : v1BaselineDelta.delta > 0
                    ? `Nhích +${v1BaselineDelta.delta.toFixed(1)} band so với mốc trước.`
                    : 'Xem 3 ưu tiên bên dưới và sửa bản 2 để đẩy band lên cao hơn.'}
              </div>
            </div>
            <div className="inline-flex items-center gap-2 font-mono font-bold tabular-nums">
              <span className="text-base" style={{ color: 'var(--color-text-dim)' }}>
                {v1BaselineDelta.from.toFixed(1)}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--color-correct)' }}>
                →
              </span>
              <motion.span
                key={`v1-${v1BaselineDelta.to}`}
                initial={fx.allowE1Slide && !isExam ? { opacity: 0, x: -12 } : false}
                animate={{ opacity: 1, x: 0 }}
                transition={fx.allowE1Slide && !isExam ? spring.bouncy : { duration: dur.instant }}
                className="font-display text-2xl font-extrabold inline-flex items-center gap-1"
                style={{
                  color:
                    v1BaselineDelta.delta > 0
                      ? 'var(--color-correct)'
                      : v1BaselineDelta.delta < 0
                        ? 'var(--color-wrong)'
                        : 'var(--color-text)',
                }}
              >
                {v1BaselineDelta.to.toFixed(1)}
                {v1BaselineDelta.delta > 0 && <ArrowUpRight className="w-5 h-5" />}
              </motion.span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Bước 1: Danh mục tự chấm nhanh (dùng role="switch" 44×44 thay checkbox gốc: D3, D10) */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
            <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
            ① Tự chấm nhanh (không cần chờ chấm ngoài)
          </h3>
          {manualChecklistDone && (
            <Pill tone="correct" size="sm">
              Đã hoàn thành
            </Pill>
          )}
        </div>

        <div className="space-y-2">
          {checklistItems.map((item) => {
            const isChecked = item.autoChecked ? Boolean(item.autoPassed) : Boolean(checkedIds[item.id]);
            if (item.autoChecked) {
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-2.5 p-3 rounded-[var(--radius-sm)] border text-xs"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: isChecked ? 'var(--color-correct)' : 'var(--color-border)',
                  }}
                >
                  <span
                    className="mt-0.5 shrink-0 font-bold"
                    style={{
                      color: item.autoPassed ? 'var(--color-correct)' : 'var(--color-partial)',
                    }}
                  >
                    {item.autoPassed ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  </span>
                  <div className="space-y-0.5">
                    <div style={{ color: 'var(--color-text)' }}>{item.labelVi}</div>
                    {item.detailEn && (
                      <div className="font-mono text-xs" style={{ color: 'var(--color-text)' }}>
                        {item.detailEn}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                role="switch"
                aria-checked={isChecked}
                onClick={() =>
                  setCheckedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                }
                className="w-full min-h-[44px] flex items-start gap-3 p-3 rounded-[var(--radius-sm)] border text-left text-xs cursor-pointer transition-colors"
                style={{
                  backgroundColor: isChecked
                    ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: isChecked ? 'var(--color-correct)' : 'var(--color-border)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 w-5 h-5 rounded-[var(--radius-sm)] border inline-flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isChecked ? 'var(--color-correct)' : 'var(--color-surface)',
                    borderColor: isChecked ? 'var(--color-correct)' : 'var(--color-border-strong)',
                    color: 'var(--color-on-accent)',
                  }}
                >
                  {isChecked && <Check className="w-3.5 h-3.5" />}
                </span>
                <div className="space-y-0.5 min-w-0">
                  <div className="font-medium" style={{ color: 'var(--color-text)' }}>
                    {item.labelVi}
                  </div>
                  {item.detailEn && (
                    <div className="font-mono text-xs" style={{ color: 'var(--color-text)' }}>
                      {item.detailEn}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Bước 2: Khung chấm bài cùng Claude */}
      {forcedShortSubmit ? (
        <Card padding="md" className="space-y-2">
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--color-partial)' }}>
            <AlertTriangle className="w-4 h-4" />
            Đã hết giờ thi · Bài viết dưới 50 từ
          </h3>
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            Hệ thống đã tự lưu bài viết ({wordEval.wordCount} từ) vào Kho bài viết nhưng không tạo gói chấm vì chưa đủ 50 từ tối thiểu.
          </p>
        </Card>
      ) : (
        <GradingPanel
          key={packetInput.attemptId}
          packetInput={packetInput}
          sourceText={essayText}
          sampleResponse={import.meta.env.DEV ? devSampleResponse : undefined}
          skill="writing"
          examMode={isExam}
          baselineBand={effectiveBaselineBand}
          baselineLabelVi={effectiveBaselineLabel}
          hidePrimaryVariant={showRevisionPrimary}
          onGraded={(payload) => void handleGraded(payload)}
          onTwoStageUnlocked={(unlockState) => void handleTwoStageUnlocked(unlockState)}
          onAddSrsItem={(item) => void handleAddSrsItem(item)}
        />
      )}

      {/* Bước 3: Bài mẫu Band 8.0 (mở sau khi nộp) */}
      {showModel && (
        <Band8ModelViewer
          taskType={taskType}
          task1Prompt={activeTask1}
          task2Prompt={activeTask2}
        />
      )}

      {/* Điều hướng cuối trang */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<BookOpen className="w-4 h-4" />}
          onClick={() => {
            setShowRecap(false);
            setLifecycle(createInitialLifecycle());
          }}
        >
          Viết đề mới
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onExit()}>
          Lưu & thoát về danh sách
        </Button>
      </div>
    </div>
  );
};

export default W1EssayLab;
