import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  RotateCcw,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { WritingTask1Prompt, WritingTask2Prompt } from '../../core/content/schemas';
import { resolveAssetUrl } from '../../core/content/loaders';
import { isSprintResult } from '../../core/grading';
import { playSfx } from '../../core/audio/sfx';
import { registerProgressSaver } from '../../core/adaptive/progressSaver';
import { formatBandLabel } from '../../core/adaptive/sessionLevel';
import { formatDateKey } from '../../core/gamification/streak';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import {
  Button,
  Card,
  EmptyState,
  LiveCard,
  Pill,
  RecapScreen,
  Skeleton,
  type RecapMistakeItem,
} from '../../design/components';
import { clearFxCanvas, emit, haptic, numberPop, screenPunch, useFxTier } from '../../design/fx';
import { dur, ease, questionSlideVariants, spring } from '../../design/motion';
import {
  ChartRenderer,
  GradingPanel,
  emitProfileUpdated,
  useCharms,
  type GradingPanelGradedPayload,
} from '../_shared';
import type { GameProps } from '../registry';
import {
  CLICHE_CATEGORY_LABELS_VI,
  ESSAY_TYPE_LABELS_VI,
  formatTopicVi,
  IDEA_SIDE_LABELS_VI,
} from '../w1-essay-lab/engine';
import {
  applyClaudeSprintResult,
  buildClicheDrillItems,
  buildNextTimeTipVi,
  buildW2SprintPacketInput,
  buildWinSentence,
  CLAUDE_SPRINT_BONUS_XP,
  computeRoundXp,
  computeSessionSummary,
  EMPTY_IDEA_CHECKLIST,
  EMPTY_IDEA_OUTLINE,
  EMPTY_OVERVIEW_CHECKLIST,
  formatIdeaOutlineText,
  formatSprintClock,
  getComboAudioRate,
  getComboMultiplier,
  getRoundDurationSec,
  getSprintMeta,
  getStreakMilestoneRate,
  getTimerTone,
  IDEA_CHECKLIST_META,
  OVERVIEW_CHECKLIST_META,
  rankIdeaBankBySimilarity,
  resolveLockedCompletionBonusXp,
  scoreClicheDrill,
  scoreIdeaSelfCheck,
  scoreOverviewSelfCheck,
  scoreThesisResponse,
  scoreUpgradeDrill,
  selectAcademicUpgradeItems,
  selectIdeaPrompts,
  selectOverviewPrompts,
  SESSION_COMPLETION_BONUS_XP,
  sliceRetryMistakes,
  splitByKeyPhrases,
  SPRINT_CATALOG,
  updateSprintStreak,
  type AcademicUpgradeItem,
  type ClicheDrillItem,
  type CompletedSprintRound,
  type IdeaChecklist,
  type IdeaOutlineInput,
  type OverviewChecklist,
  type SprintClicheEntry,
  type SprintType,
} from './engine';
import {
  loadSprintCliches,
  loadSprintTask1Index,
  loadSprintTask1Prompt,
  loadSprintTask2Prompts,
  type SprintTask1IndexEntry,
} from './sprintLoader';
import { isV2SprintType } from './v2Sprints';
import { V2SprintRunner } from './V2SprintRunner';

// ---------------------------------------------------------------------------
// Helpers & Distinct Fluent 3D Icon Mapping (M2 / M7: 0 duplicate icons)
// ---------------------------------------------------------------------------

type Phase = 'select' | 'playing' | 'recap';
type RoundStage = 'input' | 'review';

const SPRINT_FLUENT_ICONS: Record<SprintType, string> = {
  overview: 'assets/icons/fluent/ui/chart.webp',
  idea: 'assets/icons/fluent/ui/lightbulb.webp',
  thesis: 'assets/icons/fluent/ui/goal.webp',
  cliche: 'assets/icons/fluent/ui/shield.webp',
  upgrade: 'assets/icons/fluent/ui/brain.webp',
  upgrade5: 'assets/icons/fluent/ui/rocket.webp',
  specificity: 'assets/icons/fluent/ui/compass.webp',
  no_linker: 'assets/icons/fluent/ui/bookmark.webp',
  examiner: 'assets/icons/fluent/ui/check.webp',
  freewrite: 'assets/icons/fluent/ui/clock.webp',
};

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function buildSampleClaudeSprintResponse(
  attemptId: string,
  sprintType: 'overview' | 'idea',
  rounds: readonly CompletedSprintRound[],
): string {
  const kind = sprintType === 'overview' ? 'w2_overview' : 'w2_idea';
  const items = rounds.map((r, idx) => ({
    ref: r.ref,
    stars: r.responseText.trim().length > 20 ? 3 : 1,
    checks:
      sprintType === 'overview'
        ? {
            overallTrend: true,
            keyComparison: idx % 2 === 0,
            noDetail: true,
            accurate: true,
          }
        : {
            clearStance: true,
            allParts: true,
            relevantIdeas: true,
            developed: true,
            specificExample: idx % 2 === 0,
          },
    tipVi:
      sprintType === 'overview'
        ? 'Cấu trúc tổng quan rõ ràng; thử thêm mệnh đề đối lập với "whereas" để đẩy lên Band 8.'
        : 'Quan điểm rõ và bám đề; bổ sung số liệu hoặc bối cảnh cụ thể hơn cho ví dụ.',
    betterChunk:
      idx === 0
        ? {
            original: r.responseText.trim().slice(0, 48) || 'went up a lot',
            better:
              sprintType === 'overview'
                ? 'experienced a pronounced upward trajectory throughout the period'
                : 'yields measurable long-term gains for lower-income households',
          }
        : null,
  }));

  return `**Part A – Nhận xét nhanh**\nPhiên luyện hoàn thành tốt! Dưới đây là điểm sao chi tiết cho từng lượt.\n\n\`\`\`json\n${JSON.stringify(
    {
      attemptId,
      promptVersion: 'sp-1.0',
      kind,
      items,
    },
    null,
    2,
  )}\n\`\`\``;
}

// ---------------------------------------------------------------------------
// Staggered 3-Star Reveal (120ms stagger, respects useFxTier)
// ---------------------------------------------------------------------------

function capitalizeSentenceStart(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const StarReveal: React.FC<{ stars: number; label?: string }> = ({ stars, label }) => {
  const fx = useFxTier();
  return (
    <div
      className="inline-flex items-center gap-1.5"
      role="img"
      aria-label={`${stars} trên 3 sao`}
    >
      {[1, 2, 3].map((idx) => {
        const filled = idx <= stars;
        return (
          <motion.span
            key={idx}
            initial={fx.allowE1Slide ? { opacity: 0, scale: 0.65 } : { opacity: 0 }}
            animate={fx.allowE1Slide ? { opacity: 1, scale: 1 } : { opacity: 1 }}
            transition={{
              delay: fx.allowE1Slide ? (idx - 1) * 0.12 : 0,
              ...(fx.allowE1Slide ? spring.bouncy : { duration: dur.instant }),
            }}
            className="inline-flex"
          >
            <Star
              className="w-5 h-5"
              style={{
                color: filled ? 'var(--color-partial)' : 'var(--color-border-strong)',
                fill: filled ? 'var(--color-partial)' : 'transparent',
              }}
            />
          </motion.span>
        );
      })}
      {label && (
        <span className="text-xs font-mono font-bold ml-1" style={{ color: 'var(--color-text-dim)' }}>
          {label}
        </span>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export const W2WritingSprints: React.FC<GameProps> = ({
  level,
  onExit,
  nextTask,
  onNextTask,
}) => {
  const fx = useFxTier();
  const allowLobbyMotion = fx.allowE2Living;

  // Content loading state
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [task1Index, setTask1Index] = useState<SprintTask1IndexEntry[]>([]);
  const [task2Prompts, setTask2Prompts] = useState<WritingTask2Prompt[]>([]);
  const [cliches, setCliches] = useState<SprintClicheEntry[]>([]);
  const [completedTodayW2, setCompletedTodayW2] = useState(false);

  // Lobby selection (D6: 1 nút primary trên Hero)
  const [selectedSprint, setSelectedSprint] = useState<SprintType>('overview');

  // Active Session state
  const [phase, setPhase] = useState<Phase>('select');
  const [sprintType, setSprintType] = useState<SprintType>('overview');
  const [roundIdx, setRoundIdx] = useState(0);
  const [roundStage, setRoundStage] = useState<RoundStage>('input');
  const [remainingSec, setRemainingSec] = useState(90);
  const [totalSec, setTotalSec] = useState(90);
  const [streakState, setStreakState] = useState({ streak: 0, bestStreak: 0 });
  const [comboBurstKey, setComboBurstKey] = useState(0);
  const [brokenCombo, setBrokenCombo] = useState<{ count: number; key: number } | null>(null);
  const [roundOutcomeTone, setRoundOutcomeTone] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [currentRoundXp, setCurrentRoundXp] = useState(0);
  const [liveSessionXp, setLiveSessionXp] = useState(0);
  const [completedRounds, setCompletedRounds] = useState<CompletedSprintRound[]>([]);
  const [sessionAttemptId, setSessionAttemptId] = useState('');
  const [sessionStartedAt, setSessionStartedAt] = useState(0);
  const [claudeGraded, setClaudeGraded] = useState(false);
  const [claudeMissingRefs, setClaudeMissingRefs] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [savedPhrases, setSavedPhrases] = useState<Set<string>>(() => new Set());
  const [isRetryMode, setIsRetryMode] = useState(false);
  const [lockedCompletionBonusXp, setLockedCompletionBonusXp] = useState<number>(
    SESSION_COMPLETION_BONUS_XP,
  );
  const charms = useCharms({ gameId: 'w2', examMode: false });
  const charmsRef = useRef(charms);
  charmsRef.current = charms;

  // Round-specific queues
  const [overviewQueue, setOverviewQueue] = useState<SprintTask1IndexEntry[]>([]);
  const [activeTask1, setActiveTask1] = useState<WritingTask1Prompt | null>(null);
  const [task1Loading, setTask1Loading] = useState(false);
  const [ideaQueue, setIdeaQueue] = useState<WritingTask2Prompt[]>([]);
  const [thesisQueue, setThesisQueue] = useState<WritingTask2Prompt[]>([]);
  const [clicheQueue, setClicheQueue] = useState<ClicheDrillItem[]>([]);
  const [upgradeQueue, setUpgradeQueue] = useState<AcademicUpgradeItem[]>([]);

  // Round-specific learner input state
  const [overviewInput, setOverviewInput] = useState('');
  const [overviewChecks, setOverviewChecks] = useState<OverviewChecklist>(EMPTY_OVERVIEW_CHECKLIST);
  const [activeModelIdx, setActiveModelIdx] = useState(0);

  const [ideaOutline, setIdeaOutline] = useState<IdeaOutlineInput>(EMPTY_IDEA_OUTLINE);
  const [ideaChecks, setIdeaChecks] = useState<IdeaChecklist>(EMPTY_IDEA_CHECKLIST);

  const [thesisInput, setThesisInput] = useState('');
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [selfCheckConfirmed, setSelfCheckConfirmed] = useState(false);

  // Refs for FX anchoring & persistence
  const savedSessionRef = useRef(false);
  const savedAttemptIdRef = useRef<number | null>(null);
  const progressAttemptIdRef = useRef<number | null>(null);
  const isRetrySessionRef = useRef(false);
  const sessionCompletionBonusRef = useRef<number>(SESSION_COMPLETION_BONUS_XP);
  const roundScoredRef = useRef(false);
  const streakRef = useRef({ streak: 0, bestStreak: 0 });
  const sessionCounterRef = useRef(0);
  const recentCompletedIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const fxTimersRef = useRef<number[]>([]);
  const hudRef = useRef<HTMLDivElement | null>(null);
  const xpBadgeRef = useRef<HTMLSpanElement | null>(null);
  const comboBadgeRef = useRef<HTMLSpanElement | null>(null);
  const questionCardRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const clearFxTimers = useCallback(() => {
    for (const id of fxTimersRef.current) window.clearTimeout(id);
    fxTimersRef.current = [];
  }, []);

  const clearAllSprintFx = useCallback(() => {
    clearFxTimers();
    clearFxCanvas();
    void import('canvas-confetti')
      .then((mod) => {
        const fn = mod.default ?? mod;
        if (typeof fn?.reset === 'function') fn.reset();
      })
      .catch(() => {});
  }, [clearFxTimers]);

  useEffect(() => clearAllSprintFx, [clearAllSprintFx]);

  useEffect(() => {
    if (phase === 'select') {
      clearAllSprintFx();
    }
  }, [phase, clearAllSprintFx]);

  // Load initial content indices + recent 14-day W2 refs + today's completion status
  useEffect(() => {
    let active = true;
    setLoading(true);
    const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const todayKey = formatDateKey(new Date());
    Promise.all([
      loadSprintTask1Index(),
      loadSprintTask2Prompts(),
      loadSprintCliches(),
      attemptRepo.getRecent({ gameId: 'w2', limit: 30 }),
    ])
      .then(([t1, t2, cl, recentAttempts]) => {
        if (!active) return;
        setTask1Index(t1);
        setTask2Prompts(t2);
        setCliches(cl);
        const recentSet = new Set<string>();
        let doneToday = false;
        for (const att of recentAttempts) {
          if (formatDateKey(new Date(att.endedAt)) === todayKey && att.xp > 0) {
            doneToday = true;
          }
          if (att.startedAt >= fourteenDaysAgo) {
            for (const it of att.items) {
              recentSet.add(it.itemId);
            }
          }
        }
        setCompletedTodayW2(doneToday);
        recentCompletedIdsRef.current = recentSet;
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu luyện viết tốc độ.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load full Task 1 visual JSON when overview round changes
  useEffect(() => {
    if (phase !== 'playing' || sprintType !== 'overview') return;
    const entry = overviewQueue[roundIdx];
    if (!entry) return;
    let active = true;
    setTask1Loading(true);
    loadSprintTask1Prompt(entry.file)
      .then((prompt) => {
        if (active) setActiveTask1(prompt);
      })
      .catch(() => {
        if (active) setActiveTask1(null);
      })
      .finally(() => {
        if (active) setTask1Loading(false);
      });
    return () => {
      active = false;
    };
  }, [phase, sprintType, overviewQueue, roundIdx]);

  // Countdown timer during input stage (W2-03: wait until Task 1 chart is loaded)
  useEffect(() => {
    if (phase !== 'playing' || roundStage !== 'input' || isV2SprintType(sprintType)) return;
    if (sprintType === 'overview' && (task1Loading || !activeTask1)) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        const next = prev - 1;
        if (next <= 10 && next > 0) {
          playSfx('tick', { rate: 1.0 });
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, roundStage, roundIdx, sprintType, task1Loading, activeTask1]);

  // Scroll to top on phase / round transition so iPhone fold stays ≤ 80px (SR-42)
  useEffect(() => {
    if (phase === 'playing' && typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, [phase, roundIdx]);

  // Helper: Anchor FX coordinates in top HUD band (J3: never cover question text)
  const getHudAnchor = useCallback((preferCombo = false) => {
    const target = (preferCombo ? comboBadgeRef.current : xpBadgeRef.current) ?? hudRef.current;
    const rect = target?.getBoundingClientRect();
    if (rect && rect.width > 0) {
      return {
        x: Math.max(40, Math.min(window.innerWidth - 48, rect.left + rect.width / 2)),
        y: Math.max(58, Math.min(130, rect.top + rect.height / 2)),
      };
    }
    return { x: Math.round(window.innerWidth * 0.72), y: 68 };
  }, []);

  /**
   * Đánh giá tức thì kết quả lượt & kích hoạt đủ ≥ 3 kênh Juice (03 §3, W2-09, L-7, PP-C2):
   * - Đạt (stars >= 2): hit-stop + pop + correct SFX (rate theo combo) + 14 spark + +XP pop + haptic;
   *   mốc x3 / x5 / x10: combo pop + HUD punch + streak SFX + ember + haptic.
   * - Chưa đạt (stars < 2): lắc thẻ câu ±6 px 300 ms + viền wrong + wrong SFX + 0 hạt thưởng;
   *   nếu đang có chuỗi > 0: vỡ combo rơi mờ y:+12 + 6 smoke (0 SFX phạt thêm).
   */
  const triggerRoundFeedbackFx = useCallback(
    (stars: number) => {
      if (roundScoredRef.current) return;
      roundScoredRef.current = true;

      const prevStreak = streakRef.current.streak;
      const nextStreakState = updateSprintStreak(streakRef.current, stars);
      streakRef.current = nextStreakState;
      setStreakState(nextStreakState);

      const roundXp = isRetrySessionRef.current ? 0 : computeRoundXp(stars, nextStreakState.streak);
      setCurrentRoundXp(roundXp);
      if (roundXp > 0) {
        setLiveSessionXp((prev) => prev + roundXp);
      }

      const scheduleFx = (delayMs: number, fn: () => void) => {
        const id = window.setTimeout(() => {
          fxTimersRef.current = fxTimersRef.current.filter((t) => t !== id);
          fn();
        }, delayMs);
        fxTimersRef.current.push(id);
      };

      if (stars >= 2) {
        setRoundOutcomeTone('correct');
        setBrokenCombo(null);
        const xpPos = getHudAnchor(false);
        const comboRate = getComboAudioRate(nextStreakState.streak);
        playSfx('correct', { rate: comboRate });
        haptic('correct');

        const hitStopDelay = fx.tier === 'full' ? 50 : 0;
        scheduleFx(hitStopDelay, () => {
          emit('spark', { x: xpPos.x, y: xpPos.y, count: 14 });
          if (roundXp > 0) {
            numberPop(`+${roundXp} XP`, {
              x: Math.max(24, xpPos.x - 36),
              y: xpPos.y,
              colorVar: 'var(--color-correct)',
            });
          }
        });

        // W2-09: Mốc chuỗi x3 / x5 / x10
        const milestoneRate = getStreakMilestoneRate(nextStreakState.streak);
        if (milestoneRate !== null) {
          setComboBurstKey((k) => k + 1);
          screenPunch(hudRef.current, { mode: 'levelup', amplitudePx: 4, durationMs: 140 });
          scheduleFx(95, () => {
            const comboPos = getHudAnchor(true);
            playSfx('streak', { rate: milestoneRate });
            haptic('streak');
            emit('ember', {
              x: comboPos.x,
              y: comboPos.y,
              count: nextStreakState.streak >= 10 ? 24 : 14,
            });
            numberPop(`Chuỗi ×${nextStreakState.streak}!`, {
              x: Math.max(24, comboPos.x - 42),
              y: comboPos.y + 12,
              colorVar: 'var(--color-writing)',
            });
          });
        }
      } else {
        setRoundOutcomeTone('wrong');
        // L-7: Lắc chỉ thẻ câu hỏi ±6 px × 3 trong 300 ms, tuyệt đối không rung body
        screenPunch(questionCardRef.current, {
          mode: 'wrong-card',
          amplitudePx: 6,
          durationMs: 300,
        });
        playSfx('wrong');
        haptic('wrong');

        // 03 §3 dòng 7: Vỡ combo (chỉ khi trước đó đang có chuỗi > 0) -> rơi mờ + 6 khói, 0 SFX phạt thêm
        if (prevStreak > 0) {
          setBrokenCombo({ count: prevStreak, key: Date.now() });
          const comboPos = getHudAnchor(true);
          emit('smoke', { x: comboPos.x, y: comboPos.y, count: 6 });
        }
      }
    },
    [fx.tier, getHudAnchor],
  );

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (phase === 'playing' && roundStage === 'input' && remainingSec === 0) {
      playSfx('countdownEnd');
      setRoundStage('review');
      if (sprintType === 'cliche' || sprintType === 'upgrade') {
        triggerRoundFeedbackFx(0);
      }
    }
  }, [phase, roundStage, remainingSec, sprintType, triggerRoundFeedbackFx]);

  // Add clicked key phrase / betterChunk to SRS with userItem content (W2-06, PP-11)
  const handleAddPhraseToSrs = useCallback(
    async (phrase: string, original?: string) => {
      const cleaned = phrase.trim();
      if (!cleaned) return;
      try {
        const itemId = `err:w2_${slugifyId(cleaned)}`;
        await userItemRepo.upsertWithCard(
          {
            id: itemId,
            kind: 'error',
            front: original?.trim() ? original.trim() : `Cụm viết học thuật: ${cleaned}`,
            back: cleaned,
            noteVi: original?.trim()
              ? `Thay "${original.trim()}" bằng "${cleaned}" (W2 Luyện Viết Tốc Độ)`
              : 'Cụm mẫu Band 8 từ W2 Luyện Viết Tốc Độ',
            source: 'w2',
          },
          'err_fix',
          {
            unlocked: true,
            cardSource: 'essay_feedback',
          },
        );
        setSavedPhrases((prev) => new Set(prev).add(cleaned));
        playSfx('highlight');
        showToast(`Đã lưu "${cleaned}" vào sổ ôn tập`);
      } catch {
        showToast('Không thể lưu vào sổ ôn lúc này.');
      }
    },
    [showToast],
  );

  // Start a fresh or retry sprint session (W2-02 seeded; G4 retry max 5 mistakes, 0 XP, 0 FSRS)
  const startSprint = useCallback(
    (
      type: SprintType,
      options?: {
        isRetry?: boolean;
        retryRefs?: readonly string[];
      },
    ) => {
      const meta = getSprintMeta(type);
      const duration = getRoundDurationSec(type, level);
      const now = Date.now();
      sessionCounterRef.current += 1;
      const seed = (now ^ Math.imul(sessionCounterRef.current, 2654435761)) >>> 0;
      const offset = seed % 12;
      const isRetry = Boolean(options?.isRetry);
      const retryRefSet =
        options?.retryRefs && options.retryRefs.length > 0
          ? new Set(sliceRetryMistakes(options.retryRefs))
          : null;

      const lockedBonus = resolveLockedCompletionBonusXp(isRetry, completedTodayW2);
      sessionCompletionBonusRef.current = lockedBonus;
      setLockedCompletionBonusXp(lockedBonus);

      clearAllSprintFx();
      setSprintType(type);
      if (isV2SprintType(type)) {
        playSfx('tap');
        setPhase('playing');
        return;
      }
      setSelectedSprint(type);
      setRoundIdx(0);
      setRoundStage('input');
      setSelfCheckConfirmed(false);
      setTotalSec(duration);
      setRemainingSec(duration);
      streakRef.current = { streak: 0, bestStreak: 0 };
      setStreakState({ streak: 0, bestStreak: 0 });
      setBrokenCombo(null);
      setRoundOutcomeTone('idle');
      setCurrentRoundXp(0);
      setLiveSessionXp(0);
      setCompletedRounds([]);
      setSessionAttemptId(`att-w2-${type}-${now.toString(36)}`);
      setSessionStartedAt(now);
      setClaudeGraded(false);
      setClaudeMissingRefs([]);
      savedSessionRef.current = false;
      savedAttemptIdRef.current = null;
      progressAttemptIdRef.current = null;
      isRetrySessionRef.current = isRetry;
      setIsRetryMode(isRetry);
      roundScoredRef.current = false;

      // Reset inputs
      setOverviewInput('');
      setOverviewChecks(EMPTY_OVERVIEW_CHECKLIST);
      setActiveModelIdx(0);
      setIdeaOutline(EMPTY_IDEA_OUTLINE);
      setIdeaChecks(EMPTY_IDEA_CHECKLIST);
      setThesisInput('');
      setSelectedChoiceIdx(null);

      if (type === 'overview') {
        const picked = retryRefSet
          ? sliceRetryMistakes(task1Index.filter((it) => retryRefSet.has(it.id)))
          : selectOverviewPrompts(task1Index, level, meta.roundsPerSession, {
              seed,
              excludeIds: recentCompletedIdsRef.current,
            });
        setOverviewQueue(picked.length > 0 ? picked : task1Index.slice(0, meta.roundsPerSession));
      } else if (type === 'idea') {
        const picked = retryRefSet
          ? sliceRetryMistakes(task2Prompts.filter((p) => retryRefSet.has(p.id)))
          : selectIdeaPrompts(task2Prompts, level, meta.roundsPerSession, {
              seed,
              excludeIds: recentCompletedIdsRef.current,
            });
        setIdeaQueue(picked.length > 0 ? picked : task2Prompts.slice(0, meta.roundsPerSession));
      } else if (type === 'thesis') {
        if (retryRefSet) {
          const picked = sliceRetryMistakes(task2Prompts.filter((p) => retryRefSet.has(p.id)));
          setThesisQueue(picked.length > 0 ? picked : task2Prompts.slice(0, meta.roundsPerSession));
        } else {
          const rotated = [
            ...task2Prompts.slice(offset % Math.max(1, task2Prompts.length)),
            ...task2Prompts.slice(0, offset % Math.max(1, task2Prompts.length)),
          ];
          setThesisQueue(rotated.slice(0, meta.roundsPerSession));
        }
      } else if (type === 'cliche') {
        if (retryRefSet) {
          const full = buildClicheDrillItems(cliches, cliches.length, 0);
          const picked = sliceRetryMistakes(full.filter((d) => retryRefSet.has(d.id)));
          setClicheQueue(picked.length > 0 ? picked : buildClicheDrillItems(cliches, 5, offset));
        } else {
          setClicheQueue(buildClicheDrillItems(cliches, meta.roundsPerSession, offset));
        }
      } else {
        if (retryRefSet) {
          const full = selectAcademicUpgradeItems(8, 0);
          const picked = sliceRetryMistakes(full.filter((u) => retryRefSet.has(u.id)));
          setUpgradeQueue(picked.length > 0 ? picked : selectAcademicUpgradeItems(5, offset));
        } else {
          setUpgradeQueue(selectAcademicUpgradeItems(meta.roundsPerSession, offset));
        }
      }

      playSfx('tap');
      setPhase('playing');
    },
    [clearAllSprintFx, cliches, completedTodayW2, level, task1Index, task2Prompts],
  );

  // Total rounds in active sprint
  const totalRounds = useMemo(() => {
    switch (sprintType) {
      case 'overview':
        return overviewQueue.length;
      case 'idea':
        return ideaQueue.length;
      case 'thesis':
        return thesisQueue.length;
      case 'cliche':
        return clicheQueue.length;
      case 'upgrade':
        return upgradeQueue.length;
      default:
        return getSprintMeta(sprintType).roundsPerSession;
    }
  }, [
    sprintType,
    overviewQueue.length,
    ideaQueue.length,
    thesisQueue.length,
    clicheQueue.length,
    upgradeQueue.length,
  ]);

  // Live computed scores for current review stage
  const currentOverviewScore = useMemo(
    () => scoreOverviewSelfCheck(overviewInput, overviewChecks),
    [overviewInput, overviewChecks],
  );

  const currentIdeaScore = useMemo(
    () => scoreIdeaSelfCheck(ideaOutline, ideaChecks),
    [ideaOutline, ideaChecks],
  );

  const currentIdeaPrompt = ideaQueue[roundIdx] ?? null;
  const rankedIdeaBank = useMemo(() => {
    if (!currentIdeaPrompt) return [];
    return rankIdeaBankBySimilarity(ideaOutline, currentIdeaPrompt.ideaBank);
  }, [currentIdeaPrompt, ideaOutline]);

  const currentThesisPrompt = thesisQueue[roundIdx] ?? null;
  const currentThesisScore = useMemo(() => {
    if (!currentThesisPrompt) return null;
    return scoreThesisResponse(thesisInput, currentThesisPrompt, cliches);
  }, [currentThesisPrompt, thesisInput, cliches]);

  const currentClicheDrill = clicheQueue[roundIdx] ?? null;
  const currentClicheScore = useMemo(() => {
    if (!currentClicheDrill || selectedChoiceIdx === null) return null;
    return scoreClicheDrill(currentClicheDrill, selectedChoiceIdx);
  }, [currentClicheDrill, selectedChoiceIdx]);

  const currentUpgradeDrill = upgradeQueue[roundIdx] ?? null;
  const currentUpgradeScore = useMemo(() => {
    if (!currentUpgradeDrill || selectedChoiceIdx === null) return null;
    return scoreUpgradeDrill(currentUpgradeDrill, selectedChoiceIdx);
  }, [currentUpgradeDrill, selectedChoiceIdx]);

  // Submit current round (writing-based drills: overview, idea, thesis)
  const handleSubmitWritten = useCallback(() => {
    if (roundStage !== 'input') return;
    setRoundStage('review');
    if (sprintType === 'thesis' && currentThesisScore) {
      triggerRoundFeedbackFx(currentThesisScore.stars);
    } else {
      playSfx('flip');
    }
  }, [roundStage, sprintType, currentThesisScore, triggerRoundFeedbackFx]);

  // Confirm self-check (W2-04: unlock Band 8 model + score combo & juice immediately)
  const handleConfirmSelfCheck = useCallback(() => {
    if (selfCheckConfirmed) return;
    setSelfCheckConfirmed(true);
    const stars = sprintType === 'overview' ? currentOverviewScore.stars : currentIdeaScore.stars;
    triggerRoundFeedbackFx(stars);
  }, [selfCheckConfirmed, sprintType, currentOverviewScore.stars, currentIdeaScore.stars, triggerRoundFeedbackFx]);

  // Select choice (for cliche & upgrade drills)
  const handleSelectChoice = useCallback(
    (idx: number) => {
      if (roundStage !== 'input') return;
      setSelectedChoiceIdx(idx);
      setRoundStage('review');
      const isRight =
        sprintType === 'cliche'
          ? currentClicheDrill?.correctIndex === idx
          : currentUpgradeDrill?.correctIndex === idx;
      triggerRoundFeedbackFx(isRight ? 3 : 0);
    },
    [roundStage, sprintType, currentClicheDrill, currentUpgradeDrill, triggerRoundFeedbackFx],
  );

  const evaluateW2Charms = useCallback(
    (rounds: readonly CompletedSprintRound[], baseTotalXp: number, isRetry: boolean) => {
      const isProduction =
        sprintType === 'overview' || sprintType === 'idea' || sprintType === 'thesis';
      const correctCount = rounds.filter((r) => r.stars >= 2).length;
      const firstAttemptProductionXp = isProduction
        ? rounds
            .filter((r) => r.stars >= 2)
            .reduce((sum, r) => sum + (r.xpEarned ?? computeRoundXp(r.stars)), 0)
        : 0;
      const noHintsOrSkips =
        rounds.length > 0 && rounds.every((r) => Boolean(r.responseText && r.responseText.trim()));
      return charmsRef.current.evaluateSession(
        {
          baseSessionXp: baseTotalXp,
          hasValidCorrectWork: correctCount > 0 && baseTotalXp > 0,
          noHintsOrSkips,
          firstAttemptProductionXp,
        },
        { isRetry },
      );
    },
    [sprintType],
  );

  const buildAttemptPayload = useCallback(
    (rounds: readonly CompletedSprintRound[], isClaude: boolean, includeCompletionBonus: boolean) => {
      const summary = computeSessionSummary(rounds, isClaude, {
        isRetry: isRetrySessionRef.current,
        completionBonusXp: includeCompletionBonus ? sessionCompletionBonusRef.current : 0,
      });
      const charmEval = includeCompletionBonus
        ? evaluateW2Charms(rounds, summary.totalXp, isRetrySessionRef.current)
        : { bonusXp: 0, triggered: [] };
      const endedAt = Date.now();
      const turnKind: 'recognition' | 'production' =
        sprintType === 'cliche' || sprintType === 'upgrade' ? 'recognition' : 'production';
      return {
        gameId: 'w2' as const,
        mode: 'sprint' as const,
        turnKind,
        startedAt: sessionStartedAt || endedAt - 60_000,
        endedAt,
        score: summary.totalStars,
        total: summary.maxStars,
        xp: isRetrySessionRef.current ? 0 : summary.totalXp + charmEval.bonusXp,
        items: rounds.map((r) => ({
          itemId: r.ref,
          correct: r.stars >= 2,
          durationMs: r.durationSec * 1000,
          rating: r.stars === 3 ? 4 : r.stars === 2 ? 3 : r.stars === 1 ? 2 : 1,
        })),
      };
    },
    [sessionStartedAt, sprintType, evaluateW2Charms],
  );

  // Save in-progress attempt after each round / on Esc exit / pagehide (skip in retry G4)
  const persistProgress = useCallback(
    async (rounds: readonly CompletedSprintRound[]) => {
      if (rounds.length === 0 || savedSessionRef.current || isRetrySessionRef.current) return;
      try {
        const res = await attemptRepo.saveProgress({
          attemptId: progressAttemptIdRef.current ?? undefined,
          attempt: buildAttemptPayload(rounds, false, false),
        });
        progressAttemptIdRef.current = res.attemptId;
      } catch {
        // Bỏ qua lỗi lưu tạm nếu IndexedDB bị hạn chế
      }
    },
    [buildAttemptPayload],
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const unregister = registerProgressSaver(() => persistProgress(completedRounds));
    const onPageHide = () => {
      void persistProgress(completedRounds);
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      unregister();
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [phase, completedRounds, persistProgress]);

  // Persist finished session (G4: retry -> 0 XP, 0 FSRS)
  const persistSession = useCallback(
    async (rounds: readonly CompletedSprintRound[], isClaude: boolean) => {
      if (savedSessionRef.current || rounds.length === 0) return;
      savedSessionRef.current = true;
      if (isRetrySessionRef.current) return;
      const attempt = buildAttemptPayload(rounds, isClaude, true);
      try {
        let finalizedId: number;
        if (progressAttemptIdRef.current !== null) {
          const res = await attemptRepo.finalize(progressAttemptIdRef.current, { attempt });
          finalizedId = res.attemptId;
        } else {
          const prog = await attemptRepo.saveProgress({ attempt: { ...attempt, xp: 0 } });
          const res = await attemptRepo.finalize(prog.attemptId, { attempt });
          finalizedId = res.attemptId;
        }
        savedAttemptIdRef.current = finalizedId;
        progressAttemptIdRef.current = null;
        setCompletedTodayW2(true);
        emitProfileUpdated();
        for (const r of rounds) {
          recentCompletedIdsRef.current.add(r.ref);
        }
      } catch {
        // Non-blocking storage fallback
      }
    },
    [buildAttemptPayload],
  );

  // Advance to next round or recap
  const handleNextRound = useCallback(() => {
    const spentSec = Math.max(1, totalSec - remainingSec);
    let record: CompletedSprintRound | null = null;

    if (sprintType === 'overview' && activeTask1) {
      if (!roundScoredRef.current) triggerRoundFeedbackFx(currentOverviewScore.stars);
      record = {
        ref: activeTask1.id,
        title:
          activeTask1.chart?.title ??
          activeTask1.table?.title ??
          activeTask1.process?.title ??
          'Biểu đồ Task 1',
        promptText: activeTask1.prompt,
        responseText: overviewInput.trim(),
        durationSec: spentSec,
        stars: currentOverviewScore.stars,
        xpEarned: currentRoundXp,
        checks: { ...overviewChecks },
        gradedBy: 'self',
        nextTimeTipVi: buildNextTimeTipVi('overview', {
          hasSpecificNumbers: currentOverviewScore.specificNumbers.length > 0,
        }),
        keyFeatures: activeTask1.keyFeatures.map((k) => k.textEn),
      };
    } else if (sprintType === 'idea' && currentIdeaPrompt) {
      if (!roundScoredRef.current) triggerRoundFeedbackFx(currentIdeaScore.stars);
      record = {
        ref: currentIdeaPrompt.id,
        title: currentIdeaPrompt.prompt.slice(0, 72) + '…',
        promptText: currentIdeaPrompt.prompt,
        responseText: formatIdeaOutlineText(ideaOutline),
        durationSec: spentSec,
        stars: currentIdeaScore.stars,
        xpEarned: currentRoundXp,
        checks: { ...ideaChecks },
        gradedBy: 'self',
        nextTimeTipVi: buildNextTimeTipVi('idea'),
        partsToAddress: currentIdeaPrompt.partsToAddress,
      };
    } else if (sprintType === 'thesis' && currentThesisPrompt && currentThesisScore) {
      if (!roundScoredRef.current) triggerRoundFeedbackFx(currentThesisScore.stars);
      record = {
        ref: currentThesisPrompt.id,
        title: currentThesisPrompt.prompt.slice(0, 72) + '…',
        promptText: currentThesisPrompt.prompt,
        responseText: thesisInput.trim(),
        durationSec: spentSec,
        stars: currentThesisScore.stars,
        xpEarned: currentRoundXp,
        checks: { ...currentThesisScore.checks },
        gradedBy: 'auto',
        tipVi: currentThesisScore.tipVi,
        nextTimeTipVi: buildNextTimeTipVi('thesis', {
          thesisChecks: currentThesisScore.checks,
        }),
      };
    } else if (sprintType === 'cliche' && currentClicheDrill) {
      const stars = currentClicheScore?.stars ?? 0;
      const correct = currentClicheScore?.correct ?? false;
      record = {
        ref: currentClicheDrill.id,
        title: `Cụm sáo: "${currentClicheDrill.entry.phrase}"`,
        promptText: `${currentClicheDrill.sentenceBefore}[${currentClicheDrill.entry.phrase}]${currentClicheDrill.sentenceAfter}`,
        responseText:
          selectedChoiceIdx !== null ? currentClicheDrill.options[selectedChoiceIdx] : '(hết giờ)',
        durationSec: spentSec,
        stars,
        xpEarned: currentRoundXp,
        checks: { correct },
        gradedBy: 'auto',
        tipVi: currentClicheScore?.explanationVi ?? currentClicheDrill.entry.whyAvoidVi,
        nextTimeTipVi: buildNextTimeTipVi('cliche', {
          clichePhrase: currentClicheDrill.entry.phrase,
        }),
        betterChunk: {
          original: currentClicheDrill.entry.phrase,
          better: currentClicheDrill.correctReplacement,
        },
      };
    } else if (sprintType === 'upgrade' && currentUpgradeDrill) {
      const stars = currentUpgradeScore?.stars ?? 0;
      const correct = currentUpgradeScore?.correct ?? false;
      record = {
        ref: currentUpgradeDrill.id,
        title:
          currentUpgradeDrill.subKind === 'hedging' ? 'Diễn đạt thận trọng' : 'Liên kết mạch lạc',
        promptText: currentUpgradeDrill.band6Sentence,
        responseText:
          selectedChoiceIdx !== null ? currentUpgradeDrill.options[selectedChoiceIdx] : '(hết giờ)',
        durationSec: spentSec,
        stars,
        xpEarned: currentRoundXp,
        checks: { correct },
        gradedBy: 'auto',
        tipVi: currentUpgradeScore?.explanationVi ?? currentUpgradeDrill.explanationVi,
        nextTimeTipVi: buildNextTimeTipVi('upgrade', {
          upgradeSubKind: currentUpgradeDrill.subKind,
        }),
        betterChunk: {
          original: currentUpgradeDrill.flawHighlight,
          better: currentUpgradeDrill.keyPhrase,
        },
      };
    }

    const nextCompleted = record ? [...completedRounds, record] : completedRounds;
    if (record) {
      setCompletedRounds(nextCompleted);
    }

    if (roundIdx + 1 >= totalRounds) {
      setPhase('recap');
      void persistSession(nextCompleted, false);
      return;
    }

    void persistProgress(nextCompleted);

    // Chuyển lượt tiếp theo
    const nextDuration = getRoundDurationSec(sprintType, level);
    roundScoredRef.current = false;
    setRoundIdx((i) => i + 1);
    setRoundStage('input');
    setSelfCheckConfirmed(false);
    setRoundOutcomeTone('idle');
    setCurrentRoundXp(0);
    setTotalSec(nextDuration);
    setRemainingSec(nextDuration);
    setOverviewInput('');
    setOverviewChecks(EMPTY_OVERVIEW_CHECKLIST);
    setActiveModelIdx(0);
    setIdeaOutline(EMPTY_IDEA_OUTLINE);
    setIdeaChecks(EMPTY_IDEA_CHECKLIST);
    setThesisInput('');
    setSelectedChoiceIdx(null);
    playSfx('flip');
  }, [
    totalSec,
    remainingSec,
    sprintType,
    activeTask1,
    overviewInput,
    currentOverviewScore,
    overviewChecks,
    currentIdeaPrompt,
    ideaOutline,
    currentIdeaScore.stars,
    ideaChecks,
    currentThesisPrompt,
    currentThesisScore,
    thesisInput,
    currentClicheDrill,
    currentClicheScore,
    selectedChoiceIdx,
    currentUpgradeDrill,
    currentUpgradeScore,
    currentRoundXp,
    completedRounds,
    roundIdx,
    totalRounds,
    level,
    triggerRoundFeedbackFx,
    persistProgress,
    persistSession,
  ]);

  // Handle Claude SprintResult paste at recap
  const handleClaudeGraded = useCallback(
    async (payload: GradingPanelGradedPayload) => {
      if (!isSprintResult(payload.parsed.data)) return;
      const outcome = applyClaudeSprintResult(completedRounds, payload.parsed.data);
      setCompletedRounds(outcome.rounds);
      setClaudeGraded(true);
      setClaudeMissingRefs(outcome.missingRefs);

      if (!isRetrySessionRef.current) {
        const updatedAttempt = buildAttemptPayload(outcome.rounds, true, true);
        try {
          if (savedAttemptIdRef.current !== null) {
            await attemptRepo.finalize(savedAttemptIdRef.current, { attempt: updatedAttempt });
          } else {
            const res = await attemptRepo.saveSession({ attempt: updatedAttempt });
            savedAttemptIdRef.current = res.attemptId;
          }
        } catch {
          // Non-blocking storage fallback
        }
      }

      playSfx('levelUp');
      const xpNote = isRetrySessionRef.current ? '0 XP (ôn lại)' : `+${CLAUDE_SPRINT_BONUS_XP} XP`;
      showToast(
        outcome.missingRefs.length > 0
          ? `Claude đã chấm ${outcome.matchedRefs.length} lượt (thiếu ${outcome.missingRefs.length} lượt) · ${xpNote}`
          : `Claude đã cập nhật ${outcome.matchedRefs.length} lượt · ${xpNote}`,
      );
    },
    [completedRounds, buildAttemptPayload, showToast],
  );

  // Derived timer bar color
  const timerTone = getTimerTone(remainingSec, totalSec);
  const timerColor =
    timerTone === 'critical'
      ? 'var(--color-wrong)'
      : timerTone === 'warn'
        ? 'var(--color-partial)'
        : 'var(--color-writing)';
  const timerRatio = totalSec > 0 ? Math.max(0, Math.min(1, remainingSec / totalSec)) : 0;

  const recapSummary = useMemo(
    () =>
      computeSessionSummary(completedRounds, claudeGraded, {
        isRetry: isRetryMode,
        completionBonusXp: lockedCompletionBonusXp,
      }),
    [completedRounds, claudeGraded, isRetryMode, lockedCompletionBonusXp],
  );

  // Phím tắt nhanh W2-08 (A #6): 1–4 chọn đáp án MCQ, Ctrl/Cmd+Enter nộp bài viết, Enter sang câu ở review
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable = tag === 'input' || tag === 'textarea' || Boolean(target?.isContentEditable);

      if (roundStage === 'input') {
        if ((sprintType === 'cliche' || sprintType === 'upgrade') && !isEditable) {
          if (e.key >= '1' && e.key <= '4' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            handleSelectChoice(Number(e.key) - 1);
            return;
          }
        }
        if (
          (sprintType === 'overview' || sprintType === 'idea' || sprintType === 'thesis') &&
          (e.ctrlKey || e.metaKey) &&
          e.key === 'Enter'
        ) {
          const canSubmit =
            sprintType === 'overview'
              ? overviewInput.trim().length > 0
              : sprintType === 'thesis'
                ? thesisInput.trim().length > 0
                : Boolean(
                    ideaOutline.stance.trim() ||
                      ideaOutline.main1.trim() ||
                      ideaOutline.main2.trim() ||
                      ideaOutline.example.trim(),
                  );
          if (canSubmit) {
            e.preventDefault();
            handleSubmitWritten();
          }
        }
        return;
      }

      if (roundStage === 'review' && e.key === 'Enter' && !e.shiftKey && !isEditable) {
        const needsSelfCheck = sprintType === 'overview' || sprintType === 'idea';
        if (!needsSelfCheck || selfCheckConfirmed) {
          if (tag === 'button') return;
          e.preventDefault();
          handleNextRound();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    roundStage,
    sprintType,
    overviewInput,
    thesisInput,
    ideaOutline,
    selfCheckConfirmed,
    handleSelectChoice,
    handleSubmitWritten,
    handleNextRound,
  ]);

  const scrollMobileToHero = useCallback(() => {
    if (typeof window !== 'undefined' && window.scrollY > 240) {
      window.scrollTo({ top: 0, behavior: fx.allowE1Slide ? 'smooth' : 'auto' });
    }
  }, [fx.allowE1Slide]);

  // -------------------------------------------------------------------------
  // Render: Loading / Error
  // -------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4" data-testid="w2-writing-sprints">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto p-4 sm:p-6" data-testid="w2-writing-sprints">
        <EmptyState
          icon={<AlertTriangle className="w-8 h-8" />}
          title="Không tải được dữ liệu luyện viết tốc độ"
          description={loadError}
          action={
            <Button variant="secondary" onClick={() => onExit()}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render 1: W2 Launch Lobby (LiveCard Hero + 1 Primary CTA + 5 Selectable Sprints)
  // -------------------------------------------------------------------------

  if (phase === 'select') {
    const featuredMeta = getSprintMeta(selectedSprint);
    const featuredRoundSec = getRoundDurationSec(featuredMeta.type, level);
    const lobbyHighlights = [
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/rocket.webp'),
        title: 'Chuỗi nhân ×2 XP',
        sub: '15 XP gốc × chuỗi đúng liền',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/xp.webp'),
        title: 'Phản hồi tức thì',
        sub: 'Bài mẫu Band 8 + lưu sổ ôn',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/clock.webp'),
        title: 'Phiên ngắn 5–10 phút',
        sub: `${task1Index.length} biểu đồ · ${task2Prompts.length} đề luận`,
      },
    ];

    return (
      <div
        className="max-w-5xl mx-auto px-3 sm:px-6 py-2 sm:py-6 space-y-2.5 sm:space-y-6"
        data-testid="w2-writing-sprints"
      >
        <style>{`
          @keyframes w2-lobby-float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-4px); }
          }
          .w2-lobby-emblem {
            animation: w2-lobby-float 2.6s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .w2-lobby-emblem { animation: none !important; }
          }
          [data-reduced-motion="true"] .w2-lobby-emblem {
            animation: none !important;
          }
        `}</style>

        {/* Hero LiveCard Sảnh W2 với ĐÚNG 1 nút primary (D6) */}
        <LiveCard
          skill="writing"
          breathing={false}
          tilt={allowLobbyMotion}
          className="p-3 sm:p-5 space-y-2.5 sm:space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
            <div className="space-y-2 sm:space-y-3 min-w-0 flex-1">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <div
                  className={`w-12 h-12 sm:w-16 sm:h-16 rounded-[var(--radius-lg)] border-2 flex items-center justify-center shrink-0 ${
                    allowLobbyMotion ? 'w2-lobby-emblem' : ''
                  }`}
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-writing) 22%, var(--color-surface-2))',
                    borderColor:
                      'color-mix(in srgb, var(--color-writing) 56%, var(--color-border))',
                  }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/games/w2.webp')}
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
                      W2 · Luyện Viết Tốc Độ
                    </Pill>
                    <Pill tone="info" size="sm">
                      Mức luyện: {formatBandLabel(level)}
                    </Pill>
                  </div>
                  <h1
                    className="font-display text-lg sm:text-2xl font-extrabold leading-tight"
                    style={{ color: 'var(--color-text)' }}
                  >
                    Rèn kỹ năng viết Band 8 trong 5 phút
                  </h1>
                </div>
              </div>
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
                src={resolveAssetUrl('assets/illustrations/placement.svg')}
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

          {/* Bài tập tốc độ đang chọn trên Hero + 1 nút primary duy nhất (D6) */}
          <div
            data-testid="w2-hero-selected"
            className="p-3 sm:p-4 rounded-[var(--radius-md)] border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3.5"
            style={{
              backgroundColor:
                'color-mix(in srgb, var(--color-writing) 8%, var(--color-surface-2))',
              borderColor: 'color-mix(in srgb, var(--color-writing) 42%, var(--color-border))',
            }}
          >
            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
              <img
                src={resolveAssetUrl('assets/icons/fluent/badges/streak-7.webp')}
                alt=""
                aria-hidden="true"
                width={32}
                height={32}
                loading="eager"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0 mt-0.5"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone="writing" size="sm">
                    {featuredMeta.titleVi}
                  </Pill>
                  <Pill tone="neutral" size="sm">
                    {featuredMeta.roundsPerSession} lượt · {formatSprintClock(featuredRoundSec)}
                  </Pill>
                  {featuredMeta.supportsClaudeBatch && (
                    <Pill tone="info" size="sm">
                      Hỗ trợ chấm gộp Claude
                    </Pill>
                  )}
                </div>
                <div className="text-base sm:text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                  {featuredMeta.title}
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {featuredMeta.subtitleVi}
                </p>
              </div>
            </div>

            <Button
              variant="primary"
              skill="writing"
              size="lg"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => startSprint(featuredMeta.type)}
              data-testid="w2-start-selected-btn"
              className="w-full sm:w-auto min-h-[48px] shrink-0 whitespace-nowrap"
            >
              Bắt đầu ngay
            </Button>
          </div>

          {/* 3 điểm nổi bật với icon màu Fluent 3D */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2.5">
            {lobbyHighlights.map((item) => (
              <div
                key={item.title}
                className="rounded-[var(--radius-md)] border px-2.5 py-1.5 sm:px-3 sm:py-2.5 flex items-center gap-2.5"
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

        {/* 5 thẻ chọn bài luyện tốc độ — role="button" aria-pressed, KHÔNG lặp nút primary (D6) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              Chọn 1 trong {SPRINT_CATALOG.length} kỹ năng viết tốc độ
            </h2>
            <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Chạm thẻ để đổi bài trên khung đầu trang
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SPRINT_CATALOG.map((meta) => {
              const roundSec = getRoundDurationSec(meta.type, level);
              const isSelected = selectedSprint === meta.type;
              return (
                <div
                  key={meta.type}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  data-testid={`w2-select-${meta.type}`}
                  onClick={() => {
                    setSelectedSprint(meta.type);
                    playSfx('tap');
                    scrollMobileToHero();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSprint(meta.type);
                      playSfx('tap');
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
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <img
                        src={resolveAssetUrl(SPRINT_FLUENT_ICONS[meta.type])}
                        alt=""
                        aria-hidden="true"
                        width={40}
                        height={40}
                        loading="eager"
                        decoding="async"
                        className="w-10 h-10 object-contain shrink-0"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <Pill tone="neutral" size="sm">
                          {meta.roundsPerSession} lượt · {formatSprintClock(roundSec)}
                        </Pill>
                        {isSelected && (
                          <Pill tone="writing" size="sm">
                            Đang chọn
                          </Pill>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                        {meta.title}
                      </h3>
                      <div className="text-xs font-medium" style={{ color: 'var(--color-writing)' }}>
                        {meta.titleVi}
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {meta.subtitleVi}
                    </p>
                  </div>

                  <div
                    className="flex items-center justify-between pt-2 border-t text-xs"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <span style={{ color: 'var(--color-text-dim)' }}>
                      {meta.supportsClaudeBatch ? 'Có chấm gộp Claude' : 'Chấm tức thì tại máy'}
                    </span>
                    <span
                      className="font-semibold"
                      style={{ color: isSelected ? 'var(--color-writing)' : 'var(--color-text-dim)' }}
                    >
                      {isSelected ? '✓ Đang chọn' : 'Chọn bài này'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render 3: Balatro Session Recap + Retry Mistakes (<=5, 0 XP) + Claude Batch
  // -------------------------------------------------------------------------

  if (phase === 'recap') {
    const meta = getSprintMeta(sprintType);
    const winSentence = buildWinSentence(sprintType, completedRounds);
    const canUseClaude =
      (sprintType === 'overview' || sprintType === 'idea') && completedRounds.length > 0;
    const packetInput = canUseClaude
      ? buildW2SprintPacketInput(
          sessionAttemptId,
          sprintType as 'overview' | 'idea',
          completedRounds,
        )
      : null;
    const sampleClaude = canUseClaude
      ? buildSampleClaudeSprintResponse(
          sessionAttemptId,
          sprintType as 'overview' | 'idea',
          completedRounds,
        )
      : undefined;

    const wrongRounds = sliceRetryMistakes(completedRounds.filter((r) => r.stars < 2));
    const recapMistakes: RecapMistakeItem[] = wrongRounds.map((r, i) => ({
      id: `${r.ref}-${i}`,
      prompt: r.title,
      userAnswer: r.responseText || '(chưa trả lời)',
      correctAnswer: r.betterChunk?.better ?? 'Xem gợi ý mẫu ở danh sách dưới',
      note: r.nextTimeTipVi ?? r.tipVi,
    }));

    const correctRoundsCount = completedRounds.filter((r) => r.stars >= 2).length;
    const totalDurationSec = completedRounds.reduce((acc, r) => acc + r.durationSec, 0);
    const bonusParts: string[] = [];
    if (!isRetryMode && recapSummary.comboBonusXp > 0) {
      bonusParts.push(`${recapSummary.comboBonusXp} thưởng chuỗi`);
    }
    if (!isRetryMode && recapSummary.completionBonusXp > 0) {
      bonusParts.push(`${recapSummary.completionBonusXp} hoàn thành`);
    }
    if (!isRetryMode && claudeGraded) {
      bonusParts.push(`${CLAUDE_SPRINT_BONUS_XP} chấm gộp`);
    }
    const recapCharmEval = evaluateW2Charms(completedRounds, recapSummary.totalXp, isRetryMode);
    const totalRecapXp = isRetryMode ? 0 : recapSummary.totalXp + recapCharmEval.bonusXp;
    const mascotSay = isRetryMode
      ? `Ôn lại xong ${completedRounds.length} câu — nhớ chắc lỗi cũ nhé!`
      : `${recapSummary.totalStars}/${recapSummary.maxStars} sao · chuỗi ${streakState.bestStreak} — giữ nhịp nào!`;

    return (
      <div
        className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5"
        data-testid="w2-recap-screen"
      >
        <RecapScreen
          scoreLabel={`${recapSummary.totalStars}/${recapSummary.maxStars} ★`}
          xpEarned={totalRecapXp}
          correctCount={correctRoundsCount}
          baseXp={isRetryMode ? 0 : recapSummary.rawBaseXp}
          bonusLabel={bonusParts.length > 0 ? bonusParts.join(' + ') : undefined}
          charmBonuses={isRetryMode ? [] : recapCharmEval.triggered}
          winStatement={winSentence}
          accuracyPercent={recapSummary.accuracyPercent}
          durationSec={totalDurationSec}
          mascotSay={mascotSay}
          mistakes={recapMistakes}
          onRetryMistakes={
            wrongRounds.length > 0
              ? () =>
                  startSprint(sprintType, {
                    isRetry: true,
                    retryRefs: wrongRounds.map((w) => w.ref),
                  })
              : undefined
          }
          nextTask={nextTask}
          onNextTask={onNextTask}
          onGoToday={() => onExit()}
        />

        {/* Chi tiết từng lượt + Lưu cụm hay vào sổ ôn tập */}
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              Chi tiết từng lượt · {meta.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={() => startSprint(sprintType)}
                data-testid="w2-play-new-session-btn"
              >
                Chơi phiên mới
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPhase('select')}>
                Chọn kỹ năng khác
              </Button>
            </div>
          </div>

          {claudeMissingRefs.length > 0 && (
            <div
              className="rounded-[var(--radius-sm)] border p-3 text-xs flex items-start gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, transparent)',
                borderColor: 'var(--color-partial)',
                color: 'var(--color-text)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
              <span>
                Kết quả Claude thiếu {claudeMissingRefs.length} lượt. Các lượt thiếu vẫn giữ nguyên điểm tự chấm.
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            {completedRounds.map((round, idx) => (
              <div
                key={`${round.ref}-${idx}`}
                className="rounded-[var(--radius-md)] border p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-xs font-mono font-bold"
                      style={{ color: 'var(--color-writing)' }}
                    >
                      Lượt {idx + 1}
                    </span>
                    <Pill tone={round.gradedBy === 'claude' ? 'info' : 'neutral'} size="sm">
                      {round.gradedBy === 'claude'
                        ? 'Claude'
                        : round.gradedBy === 'auto'
                          ? 'Chấm tự động'
                          : 'Tự chấm'}
                    </Pill>
                  </div>
                  <StarReveal
                    stars={round.stars}
                    label={isRetryMode ? 'Ôn lại (0 XP)' : `+${round.xpEarned ?? computeRoundXp(round.stars)} XP`}
                  />
                </div>

                {round.tipVi && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {round.tipVi}
                  </p>
                )}

                {round.betterChunk && (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] p-2.5 text-xs"
                    style={{ backgroundColor: 'var(--color-surface)' }}
                  >
                    <div className="min-w-0">
                      <span className="line-through mr-2" style={{ color: 'var(--color-text-faint)' }}>
                        {round.betterChunk.original}
                      </span>
                      <span className="font-semibold" style={{ color: 'var(--color-correct)' }}>
                        → {round.betterChunk.better}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="whitespace-nowrap"
                      leftIcon={
                        savedPhrases.has(round.betterChunk.better) ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )
                      }
                      disabled={savedPhrases.has(round.betterChunk.better)}
                      onClick={() =>
                        void handleAddPhraseToSrs(
                          round.betterChunk!.better,
                          round.betterChunk!.original,
                        )
                      }
                    >
                      {savedPhrases.has(round.betterChunk.better) ? 'Đã lưu sổ ôn' : 'Lưu sổ ôn'}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Chấm gộp Claude tuỳ chọn cho Overview & Idea */}
        {packetInput && (
          <Card padding="md" className="space-y-3">
            <div className="space-y-1">
              <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                Chấm gộp cả phiên với Claude (tuỳ chọn · {isRetryMode ? '0 XP' : '+20 XP'})
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Sao chép 1 gói chấm cho toàn bộ phiên, gửi Claude rồi dán kết quả lại để cập nhật sao và gợi ý diễn đạt Band 8.
              </p>
            </div>
            <GradingPanel
              packetInput={packetInput}
              sampleResponse={import.meta.env.DEV ? sampleClaude : undefined}
              skill="writing"
              hidePrimaryVariant={true}
              onGraded={(payload) => void handleClaudeGraded(payload)}
            />
          </Card>
        )}

        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            data-testid="w2-status-banner"
            className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface))',
              borderColor: 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))',
              color: 'var(--color-text)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--color-correct)' }}
                aria-hidden="true"
              />
              <span className="leading-snug">{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              aria-label="Đóng thông báo"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 -my-1 rounded-[var(--radius-sm)] cursor-pointer shrink-0"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render 2: Active Playing Screen (Fold <= 80px on 375x667 & 390x844, 0 Mascot)
  // -------------------------------------------------------------------------

  if (isV2SprintType(sprintType)) {
    return (
      <V2SprintRunner
        sprintType={sprintType}
        onBackToSelect={() => setPhase('select')}
        onExit={() => onExit()}
      />
    );
  }

  const meta = getSprintMeta(sprintType);
  const currentComboMult = getComboMultiplier(streakState.streak);

  return (
    <div
      className="max-w-4xl mx-auto px-3 pt-0 pb-4 sm:px-6 sm:py-3 space-y-0.5 sm:space-y-3 overflow-x-clip"
      data-testid="w2-writing-sprints"
    >
      {/* Thanh HUD thu gọn ≤ 22 px trên mobile để thẻ câu hỏi bắt đầu top ≤ 80 px (SR-42 / B5) */}
      <div ref={hudRef} className="space-y-0.5 sm:space-y-1" data-testid="w2-hud">
        <div className="flex items-center justify-between gap-2 h-4 sm:h-11 leading-none">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="hidden sm:inline-flex shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="min-w-[44px] min-h-[44px]"
                onClick={() => setPhase('select')}
                aria-label="Đổi bài luyện tốc độ"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </span>
            <span
              className="font-bold text-xs sm:text-sm truncate"
              style={{ color: 'var(--color-text)' }}
            >
              {meta.title}
            </span>
            <span
              className="text-xs font-mono font-bold tabular-nums shrink-0"
              style={{ color: 'var(--color-text-dim)' }}
              data-testid="w2-progress"
            >
              {roundIdx + 1}/{Math.max(1, totalRounds)}
            </span>
            {isRetryMode && (
              <span
                className="text-xs font-semibold shrink-0"
                style={{ color: 'var(--color-info)' }}
                data-testid="w2-retry-indicator"
              >
                · Ôn lại (0 XP)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono tabular-nums shrink-0">
            <motion.span
              animate={
                timerTone === 'critical' && fx.allowE1Slide
                  ? { scale: [1, 1.04, 1] }
                  : { scale: 1 }
              }
              transition={
                timerTone === 'critical' && fx.allowE1Slide
                  ? { duration: 1, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: dur.instant }
              }
              className="inline-flex items-center gap-1 font-bold"
              style={{ color: timerColor }}
              data-testid="w2-timer"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {formatSprintClock(remainingSec)}
            </motion.span>

            {/* W2-09: Combo badge động (pop khi tăng, rơi mờ khi vỡ) */}
            <div className="relative inline-flex items-center">
              {streakState.streak > 0 && (
                <motion.span
                  ref={comboBadgeRef}
                  key={`combo-${streakState.streak}-${comboBurstKey}`}
                  initial={fx.allowE1Slide ? { scale: 1.3, opacity: 0.9 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={fx.allowE1Slide ? spring.bouncy : { duration: dur.instant }}
                  className="inline-flex items-center gap-0.5 font-extrabold"
                  style={{
                    color:
                      streakState.streak >= 5
                        ? 'var(--color-wrong)'
                        : streakState.streak >= 3
                          ? 'var(--color-writing)'
                          : 'var(--color-partial)',
                  }}
                  data-testid="w2-combo-badge"
                >
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>×{streakState.streak}</span>
                  {streakState.streak >= 3 && (
                    <span className="hidden sm:inline text-xs">
                      (×{currentComboMult.toFixed(1)})
                    </span>
                  )}
                </motion.span>
              )}

              {brokenCombo && streakState.streak === 0 && (
                <motion.span
                  key={brokenCombo.key}
                  initial={fx.allowE1Slide ? { y: 0, opacity: 0.95 } : { opacity: 0 }}
                  animate={{ y: 12, opacity: 0 }}
                  transition={{ duration: 0.3, ease: ease.out }}
                  onAnimationComplete={() => setBrokenCombo(null)}
                  className="inline-flex items-center gap-0.5 font-bold pointer-events-none"
                  style={{ color: 'var(--color-text-faint)' }}
                  data-testid="w2-combo-broken"
                >
                  ×{brokenCombo.count}
                </motion.span>
              )}
            </div>

            <span
              ref={xpBadgeRef}
              className="font-bold"
              style={{ color: 'var(--color-writing)' }}
              data-testid="w2-xp-counter"
            >
              +{liveSessionXp} XP
            </span>
          </div>
        </div>

        {/* Thanh tiến độ thời gian mỏng (scaleX transform-only) */}
        <div
          className="w-full h-0.5 sm:h-1 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--color-surface-2)' }}
          role="progressbar"
          aria-valuenow={remainingSec}
          aria-valuemin={0}
          aria-valuemax={totalSec}
          aria-label="Thời gian còn lại"
        >
          <div
            className="h-full origin-left transition-transform duration-300"
            style={{
              transform: `scaleX(${timerRatio})`,
              backgroundColor: timerColor,
            }}
          />
        </div>
      </div>

      {/* Thẻ câu hỏi chính (top <= 80px trên iPhone 375×667 & 390×844) */}
      <div ref={questionCardRef} data-testid="w2-question-card">
        <motion.div
          key={`${sprintType}-${roundIdx}`}
          variants={fx.allowE1Slide ? questionSlideVariants : undefined}
          initial={fx.allowE1Slide ? 'initial' : { opacity: 0 }}
          animate={
            roundOutcomeTone === 'correct' && fx.allowE1Slide
              ? { opacity: 1, x: 0, scale: [1, 1.03, 1] }
              : fx.allowE1Slide
                ? 'animate'
                : { opacity: 1 }
          }
          transition={{ duration: dur.fast, ease: ease.out }}
          className="space-y-2.5 sm:space-y-4"
        >
          {/* ================= 1. TỔNG QUAN BIỂU ĐỒ (OVERVIEW SPRINT) ================= */}
          {sprintType === 'overview' && (
            <>
              {task1Loading || !activeTask1 ? (
                <Skeleton className="h-56 w-full" />
              ) : (
                <div
                  className="rounded-[var(--radius-lg)] border p-3.5 sm:p-5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor:
                      roundOutcomeTone === 'wrong'
                        ? 'var(--color-wrong)'
                        : roundOutcomeTone === 'correct'
                          ? 'var(--color-correct)'
                          : 'var(--color-border)',
                  }}
                >
                    <p
                      className="text-sm sm:text-base leading-snug font-semibold"
                      style={{ color: 'var(--color-text)' }}
                    >
                      {activeTask1.prompt}
                    </p>
                    <ChartRenderer visual={activeTask1} kind={activeTask1.kind} compact />

                    <div className="space-y-2 pt-1">
                      <label
                        htmlFor="w2-overview-input"
                        className="text-xs font-bold block"
                        style={{ color: 'var(--color-writing)' }}
                      >
                        Viết 1–2 câu tổng quan (xu hướng chung + điểm nổi bật, không số liệu chi tiết)
                      </label>
                      <textarea
                        id="w2-overview-input"
                        data-testid="w2-overview-input"
                        value={overviewInput}
                        onChange={(e) => setOverviewInput(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && roundStage === 'input') {
                            e.preventDefault();
                            handleSubmitWritten();
                          }
                        }}
                        disabled={roundStage === 'review'}
                        rows={2}
                        placeholder="Overall, ..."
                        className="w-full rounded-[var(--radius-sm)] border p-2.5 text-base sm:text-sm leading-snug resize-y"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      />

                      {roundStage === 'input' ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                            Gợi ý mở câu: &ldquo;Overall,&rdquo; hoặc &ldquo;In general,&rdquo;
                          </span>
                          <Button
                            variant="primary"
                            skill="writing"
                            data-testid="w2-submit-btn"
                            onClick={handleSubmitWritten}
                          >
                            Nộp & tự chấm
                          </Button>
                        </div>
                      ) : (
                        <div
                          className="space-y-3.5 pt-2.5 border-t"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          {/* Danh mục tự chấm bằng role="switch" ≥ 44×44 (D3, D10) */}
                          <div className="space-y-2" data-testid="w2-selfcheck">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                                Tự chấm 4 tiêu chí tổng quan
                              </span>
                              <StarReveal
                                stars={currentOverviewScore.stars}
                                label={
                                  isRetryMode
                                    ? '0 XP (ôn lại)'
                                    : `+${computeRoundXp(currentOverviewScore.stars, streakState.streak)} XP`
                                }
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {OVERVIEW_CHECKLIST_META.map((item) => {
                                const checked = overviewChecks[item.key];
                                const disabled =
                                  !currentOverviewScore.canSelfCheck || selfCheckConfirmed;
                                return (
                                  <button
                                    key={item.key}
                                    type="button"
                                    role="switch"
                                    aria-checked={checked}
                                    disabled={disabled}
                                    data-testid={`w2-check-${item.key}`}
                                    onClick={() => {
                                      const next = { ...overviewChecks, [item.key]: !checked };
                                      setOverviewChecks(next);
                                      if (!checked) playSfx('tap');
                                    }}
                                    className="min-h-[44px] w-full flex items-center gap-2.5 rounded-[var(--radius-sm)] border p-2.5 text-left text-xs sm:text-sm cursor-pointer disabled:opacity-55 disabled:cursor-default"
                                    style={{
                                      backgroundColor: checked
                                        ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                                        : 'var(--color-surface-2)',
                                      borderColor: checked
                                        ? 'var(--color-correct)'
                                        : 'var(--color-border)',
                                      color: 'var(--color-text)',
                                    }}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="w-5 h-5 rounded-[var(--radius-sm)] border inline-flex items-center justify-center shrink-0"
                                      style={{
                                        backgroundColor: checked
                                          ? 'var(--color-correct)'
                                          : 'var(--color-surface)',
                                        borderColor: checked
                                          ? 'var(--color-correct)'
                                          : 'var(--color-border-strong)',
                                        color: 'var(--color-on-accent)',
                                      }}
                                    >
                                      {checked && <Check className="w-3.5 h-3.5" />}
                                    </span>
                                    <span>{item.labelVi}</span>
                                  </button>
                                );
                              })}
                            </div>

                            {currentOverviewScore.warningVi && (
                              <div
                                className="rounded-[var(--radius-sm)] border p-2.5 text-xs flex items-start gap-2"
                                style={{
                                  backgroundColor:
                                    'color-mix(in srgb, var(--color-partial) 12%, transparent)',
                                  borderColor: 'var(--color-partial)',
                                  color: 'var(--color-text)',
                                }}
                              >
                                <AlertTriangle
                                  className="w-4 h-4 shrink-0 mt-0.5"
                                  style={{ color: 'var(--color-partial)' }}
                                />
                                <span>{currentOverviewScore.warningVi}</span>
                              </div>
                            )}
                          </div>

                          {/* W2-04: Khoá tự chấm trước khi mở mẫu Band 8 */}
                          {!selfCheckConfirmed ? (
                            <div
                              className="rounded-[var(--radius-md)] border p-3.5 flex flex-wrap items-center justify-between gap-3"
                              style={{
                                backgroundColor: 'var(--color-surface-2)',
                                borderColor: 'var(--color-border)',
                              }}
                            >
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                                Tự đánh dấu checklist trước rồi xác nhận để khoá điểm và mở câu tổng quan mẫu Band 8.
                              </p>
                              <Button
                                variant="primary"
                                skill="writing"
                                data-testid="w2-confirm-selfcheck-btn"
                                onClick={handleConfirmSelfCheck}
                              >
                                Xác nhận tự chấm & xem mẫu
                              </Button>
                            </div>
                          ) : (
                            <>
                              <div
                                data-testid="w2-overview-model"
                                className="rounded-[var(--radius-md)] border p-3.5 space-y-2.5"
                                style={{
                                  backgroundColor: 'var(--color-surface-2)',
                                  borderColor: 'var(--color-border)',
                                }}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span
                                    className="text-xs font-bold uppercase tracking-wide"
                                    style={{ color: 'var(--color-writing)' }}
                                  >
                                    Câu tổng quan mẫu Band 8 (bấm cụm tô màu để lưu sổ ôn)
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {activeTask1.overviewModels.map((_, idx) => (
                                      <button
                                        key={idx}
                                        type="button"
                                        onClick={() => setActiveModelIdx(idx)}
                                        className="min-h-[44px] px-3 py-1 rounded text-xs font-mono border cursor-pointer"
                                        style={{
                                          backgroundColor:
                                            activeModelIdx === idx
                                              ? 'var(--color-writing)'
                                              : 'var(--color-surface)',
                                          borderColor: 'var(--color-border)',
                                          color:
                                            activeModelIdx === idx
                                              ? 'var(--color-on-accent)'
                                              : 'var(--color-text-dim)',
                                        }}
                                      >
                                        Mẫu {idx + 1}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                                  {splitByKeyPhrases(
                                    activeTask1.overviewModels[activeModelIdx] ??
                                      activeTask1.overviewModels[0] ??
                                      '',
                                    activeTask1.overviewKeyPhrases ?? [
                                      'Overall,',
                                      'In general,',
                                      'while',
                                      'whereas',
                                    ],
                                  ).map((seg, sIdx) =>
                                    seg.isKeyPhrase && seg.phrase ? (
                                      <button
                                        key={sIdx}
                                        type="button"
                                        onClick={() => void handleAddPhraseToSrs(seg.phrase!)}
                                        title="Bấm để thêm cụm này vào sổ ôn"
                                        className="inline px-1.5 py-0.5 mx-0.5 rounded font-semibold underline decoration-dotted cursor-pointer"
                                        style={{
                                          backgroundColor: savedPhrases.has(seg.phrase)
                                            ? 'color-mix(in srgb, var(--color-correct) 22%, transparent)'
                                            : 'color-mix(in srgb, var(--color-writing) 18%, transparent)',
                                          color: 'var(--color-text)',
                                        }}
                                      >
                                        {seg.text}
                                      </button>
                                    ) : (
                                      <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                                    ),
                                  )}
                                </p>

                                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                                  <strong style={{ color: 'var(--color-text)' }}>Lần sau để ý:</strong>{' '}
                                  {buildNextTimeTipVi('overview', {
                                    hasSpecificNumbers:
                                      currentOverviewScore.specificNumbers.length > 0,
                                  })}
                                </p>
                              </div>

                              <div className="flex justify-end">
                                <Button
                                  variant="primary"
                                  skill="writing"
                                  className="whitespace-nowrap"
                                  rightIcon={<ArrowRight className="w-4 h-4" />}
                                  data-testid="w2-next-btn"
                                  onClick={handleNextRound}
                                >
                                  {roundIdx + 1 >= totalRounds ? 'Xem tổng kết' : 'Biểu đồ tiếp theo'}
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ================= 2. LẬP DÀN Ý NHANH (IDEA SPRINT) ================= */}
            {sprintType === 'idea' && currentIdeaPrompt && (
              <div
                className="rounded-[var(--radius-lg)] border p-3 sm:p-5 space-y-2 sm:space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor:
                    roundOutcomeTone === 'wrong'
                      ? 'var(--color-wrong)'
                      : roundOutcomeTone === 'correct'
                        ? 'var(--color-correct)'
                        : 'var(--color-border)',
                }}
              >
                <div className="space-y-1 sm:space-y-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Pill tone="writing" size="sm">
                      {ESSAY_TYPE_LABELS_VI[currentIdeaPrompt.essayType]}
                    </Pill>
                    <Pill tone="neutral" size="sm">
                      {formatTopicVi(currentIdeaPrompt.topic)}
                    </Pill>
                  </div>
                  <p
                    className="text-xs sm:text-base font-semibold leading-snug"
                    style={{ color: 'var(--color-text)' }}
                  >
                    {currentIdeaPrompt.prompt}
                  </p>
                </div>

                {/* Khung 4 ô lập ý gọn 1 màn hình trên iPhone 375×667 (SR-42) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2.5">
                  {[
                    {
                      key: 'stance' as const,
                      label: '1. Quan điểm rõ (1 câu)',
                      placeholder: 'While I agree that..., I believe...',
                      testId: 'w2-idea-stance',
                    },
                    {
                      key: 'main1' as const,
                      label: '2. Ý chính 1 + giải thích',
                      placeholder: 'Main point 1 -> reason / consequence...',
                      testId: 'w2-idea-main1',
                    },
                    {
                      key: 'main2' as const,
                      label: '3. Ý chính 2 + giải thích',
                      placeholder: 'Main point 2 -> reason / consequence...',
                      testId: 'w2-idea-main2',
                    },
                    {
                      key: 'example' as const,
                      label: '4. Ví dụ cụ thể',
                      placeholder: 'For instance, in urban state schools...',
                      testId: 'w2-idea-example',
                    },
                  ].map((field) => (
                    <div key={field.key} className="space-y-0.5 sm:space-y-1">
                      <label
                        htmlFor={field.testId}
                        className="text-xs font-bold block leading-tight"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        {field.label}
                      </label>
                      <textarea
                        id={field.testId}
                        data-testid={field.testId}
                        value={ideaOutline[field.key]}
                        disabled={roundStage === 'review'}
                        onChange={(e) =>
                          setIdeaOutline((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        rows={1}
                        placeholder={field.placeholder}
                        className="w-full rounded-[var(--radius-sm)] border px-2.5 py-1.5 sm:p-2 sm:min-h-[54px] text-base sm:text-sm leading-snug resize-y"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      />
                    </div>
                  ))}
                </div>

                {roundStage === 'input' ? (
                  <div className="flex justify-end">
                    <Button
                      variant="primary"
                      skill="writing"
                      data-testid="w2-submit-btn"
                      onClick={handleSubmitWritten}
                    >
                      Nộp khung lập ý
                    </Button>
                  </div>
                ) : (
                  <div
                    className="space-y-3.5 pt-2.5 border-t"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <div
                      className="rounded-[var(--radius-sm)] border p-3 space-y-1"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                      }}
                    >
                      <div className="text-xs font-bold" style={{ color: 'var(--color-info)' }}>
                        Các vế bắt buộc phải trả lời:
                      </div>
                      <ul className="text-xs space-y-1 list-disc pl-4" style={{ color: 'var(--color-text-dim)' }}>
                        {currentIdeaPrompt.partsToAddress.map((part, idx) => (
                          <li key={idx}>{part}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Tự chấm 5 tiêu chí bằng role="switch" ≥ 44×44 (D3, D10) */}
                    <div className="space-y-2" data-testid="w2-selfcheck">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                          Tự chấm 5 tiêu chí lập ý
                        </span>
                        <StarReveal
                          stars={currentIdeaScore.stars}
                          label={
                            isRetryMode
                              ? '0 XP (ôn lại)'
                              : `+${computeRoundXp(currentIdeaScore.stars, streakState.streak)} XP`
                          }
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {IDEA_CHECKLIST_META.map((item) => {
                          const checked = ideaChecks[item.key];
                          const disabled = !currentIdeaScore.canSelfCheck || selfCheckConfirmed;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              role="switch"
                              aria-checked={checked}
                              disabled={disabled}
                              data-testid={`w2-check-${item.key}`}
                              onClick={() => {
                                const next = { ...ideaChecks, [item.key]: !checked };
                                setIdeaChecks(next);
                                if (!checked) playSfx('tap');
                              }}
                              className="min-h-[44px] w-full flex items-center gap-2.5 rounded-[var(--radius-sm)] border p-2.5 text-left text-xs sm:text-sm cursor-pointer disabled:opacity-55 disabled:cursor-default"
                              style={{
                                backgroundColor: checked
                                  ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                                  : 'var(--color-surface-2)',
                                borderColor: checked
                                  ? 'var(--color-correct)'
                                  : 'var(--color-border)',
                                color: 'var(--color-text)',
                              }}
                            >
                              <span
                                aria-hidden="true"
                                className="w-5 h-5 rounded-[var(--radius-sm)] border inline-flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: checked
                                    ? 'var(--color-correct)'
                                    : 'var(--color-surface)',
                                  borderColor: checked
                                    ? 'var(--color-correct)'
                                    : 'var(--color-border-strong)',
                                  color: 'var(--color-on-accent)',
                                }}
                              >
                                {checked && <Check className="w-3.5 h-3.5" />}
                              </span>
                              <span>{item.labelVi}</span>
                            </button>
                          );
                        })}
                      </div>
                      {currentIdeaScore.warningVi && (
                        <div
                          className="rounded-[var(--radius-sm)] border p-2.5 text-xs"
                          style={{
                            backgroundColor:
                              'color-mix(in srgb, var(--color-partial) 12%, transparent)',
                            borderColor: 'var(--color-partial)',
                            color: 'var(--color-text)',
                          }}
                        >
                          {currentIdeaScore.warningVi}
                        </div>
                      )}
                    </div>

                    {!selfCheckConfirmed ? (
                      <div
                        className="rounded-[var(--radius-md)] border p-3.5 flex flex-wrap items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                        }}
                      >
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                          Tự đánh dấu checklist 5 tiêu chí trước rồi xác nhận để khoá điểm và xem Kho ý mẫu Band 8.
                        </p>
                        <Button
                          variant="primary"
                          skill="writing"
                          data-testid="w2-confirm-selfcheck-btn"
                          onClick={handleConfirmSelfCheck}
                        >
                          Xác nhận tự chấm & xem kho ý mẫu
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2" data-testid="w2-idea-model">
                          <div className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-writing)' }}>
                            Kho ý mẫu Band 8 (xếp ý gần với bạn lên đầu)
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {rankedIdeaBank.slice(0, 6).map(({ item, matchedKeywords }, i) => (
                              <div
                                key={i}
                                className="rounded-[var(--radius-sm)] border p-3 space-y-1.5"
                                style={{
                                  backgroundColor: 'var(--color-surface-2)',
                                  borderColor:
                                    matchedKeywords.length > 0
                                      ? 'var(--color-writing)'
                                      : 'var(--color-border)',
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <Pill tone={item.side === 'for' ? 'correct' : 'info'} size="sm">
                                    {IDEA_SIDE_LABELS_VI[item.side] ?? item.side}
                                  </Pill>
                                  {matchedKeywords.length > 0 && (
                                    <span
                                      className="text-xs font-mono"
                                      style={{ color: 'var(--color-writing)' }}
                                    >
                                      Khớp: {matchedKeywords.slice(0, 3).join(', ')}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                                  {item.idea}
                                </p>
                                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                                  {item.develop}
                                </p>
                              </div>
                            ))}
                          </div>
                          <p className="text-xs leading-relaxed pt-1" style={{ color: 'var(--color-text-dim)' }}>
                            <strong style={{ color: 'var(--color-text)' }}>Lần sau để ý:</strong>{' '}
                            {buildNextTimeTipVi('idea')}
                          </p>
                        </div>

                        <div className="flex justify-end">
                          <Button
                            variant="primary"
                            skill="writing"
                            className="whitespace-nowrap"
                            rightIcon={<ArrowRight className="w-4 h-4" />}
                            data-testid="w2-next-btn"
                            onClick={handleNextRound}
                          >
                            {roundIdx + 1 >= totalRounds ? 'Xem tổng kết' : 'Đề tiếp theo'}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================= 3. CÂU LUẬN ĐIỂM 60S (THESIS SPRINT) ================= */}
            {sprintType === 'thesis' && currentThesisPrompt && (
              <div
                className="rounded-[var(--radius-lg)] border p-3.5 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor:
                    roundOutcomeTone === 'wrong'
                      ? 'var(--color-wrong)'
                      : roundOutcomeTone === 'correct'
                        ? 'var(--color-correct)'
                        : 'var(--color-border)',
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="writing" size="sm">
                      {ESSAY_TYPE_LABELS_VI[currentThesisPrompt.essayType]}
                    </Pill>
                    <Pill tone="neutral" size="sm">
                      {formatTopicVi(currentThesisPrompt.topic)}
                    </Pill>
                  </div>
                  <p
                    className="text-sm sm:text-base font-semibold leading-snug"
                    style={{ color: 'var(--color-text)' }}
                  >
                    {currentThesisPrompt.prompt}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="w2-thesis-input"
                    className="text-xs font-bold block"
                    style={{ color: 'var(--color-text-dim)' }}
                  >
                    Viết câu luận điểm (15–45 từ, rõ lập trường, không sáo rỗng)
                  </label>
                  <textarea
                    id="w2-thesis-input"
                    data-testid="w2-thesis-input"
                    value={thesisInput}
                    disabled={roundStage === 'review'}
                    onChange={(e) => setThesisInput(e.target.value)}
                    rows={3}
                    placeholder="While I acknowledge that..., I contend that..."
                    className="w-full rounded-[var(--radius-sm)] border p-3 text-base sm:text-sm resize-y"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  />
                </div>

                {roundStage === 'input' ? (
                  <div className="flex justify-end">
                    <Button
                      variant="primary"
                      skill="writing"
                      data-testid="w2-submit-btn"
                      onClick={handleSubmitWritten}
                    >
                      Chấm tức thì
                    </Button>
                  </div>
                ) : (
                  currentThesisScore && (
                    <div
                      className="space-y-3 pt-2.5 border-t"
                      style={{ borderColor: 'var(--color-border)' }}
                      data-testid="w2-feedback-panel"
                    >
                      <StarReveal
                        stars={currentThesisScore.stars}
                        label={`${currentThesisScore.wordCount} từ · ${
                          isRetryMode ? '0 XP' : `+${currentRoundXp} XP`
                        }`}
                      />

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        {[
                          { ok: currentThesisScore.checks.goodLength, label: 'Độ dài 12–55 từ' },
                          { ok: currentThesisScore.checks.clearStance, label: 'Lập trường rõ' },
                          { ok: currentThesisScore.checks.onTopic, label: 'Bám đề bài' },
                          { ok: currentThesisScore.checks.noCliche, label: 'Không sáo rỗng' },
                        ].map((chk) => (
                          <div
                            key={chk.label}
                            className="rounded-[var(--radius-sm)] border p-2 flex items-center gap-1.5"
                            style={{
                              borderColor: chk.ok ? 'var(--color-correct)' : 'var(--color-wrong)',
                              backgroundColor: chk.ok
                                ? 'color-mix(in srgb, var(--color-correct) 10%, transparent)'
                                : 'color-mix(in srgb, var(--color-wrong) 10%, transparent)',
                              color: 'var(--color-text)',
                            }}
                          >
                            {chk.ok ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: 'var(--color-correct)' }}
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: 'var(--color-wrong)' }}
                                aria-hidden="true"
                              />
                            )}
                            <span>{chk.label}</span>
                          </div>
                        ))}
                      </div>

                      <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                        {currentThesisScore.tipVi}
                      </p>

                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        <strong style={{ color: 'var(--color-text)' }}>Lần sau để ý:</strong>{' '}
                        {buildNextTimeTipVi('thesis', { thesisChecks: currentThesisScore.checks })}
                      </p>

                      <div
                        className="rounded-[var(--radius-sm)] border p-3 space-y-1"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                        }}
                      >
                        <div className="text-xs font-bold" style={{ color: 'var(--color-writing)' }}>
                          Câu luận điểm mẫu Band 8:
                        </div>
                        <p className="text-sm italic" style={{ color: 'var(--color-text)' }}>
                          &ldquo;{currentThesisScore.modelThesis}&rdquo;
                        </p>
                      </div>

                      <div className="flex justify-end">
                        <Button
                          variant="primary"
                          skill="writing"
                          className="whitespace-nowrap"
                          rightIcon={<ArrowRight className="w-4 h-4" />}
                          data-testid="w2-next-btn"
                          onClick={handleNextRound}
                        >
                          {roundIdx + 1 >= totalRounds ? 'Xem tổng kết' : 'Đề tiếp theo'}
                        </Button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {/* ================= 4. SỬA CỤM SÁO RỖNG (CLICHÉ SURGERY) ================= */}
            {sprintType === 'cliche' && currentClicheDrill && (() => {
              const isSentenceStart =
                currentClicheDrill.sentenceBefore.trim().length === 0 ||
                currentClicheDrill.sentenceBefore.trimEnd().endsWith('"');
              const displayPhrase = isSentenceStart
                ? capitalizeSentenceStart(currentClicheDrill.entry.phrase)
                : currentClicheDrill.entry.phrase;
              const followedByPunctuation = /^[,.;:!?]/.test(currentClicheDrill.sentenceAfter);

              return (
              <div
                className="rounded-[var(--radius-lg)] border p-3.5 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor:
                    roundOutcomeTone === 'wrong'
                      ? 'var(--color-wrong)'
                      : roundOutcomeTone === 'correct'
                        ? 'var(--color-correct)'
                        : 'var(--color-border)',
                }}
              >
                <div className="space-y-1.5">
                  <Pill tone="wrong" size="sm">
                    Cụm sáo rỗng ·{' '}
                    {CLICHE_CATEGORY_LABELS_VI[currentClicheDrill.entry.category] ??
                      currentClicheDrill.entry.category}
                  </Pill>
                  <p
                    className="text-[17px] sm:text-base leading-snug font-medium"
                    style={{ color: 'var(--color-text)' }}
                  >
                    {currentClicheDrill.sentenceBefore}
                    <mark
                      className={`${followedByPunctuation ? 'pl-1 pr-0' : 'px-1'} py-0.5 rounded font-semibold`}
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--color-wrong) 18%, transparent)',
                        color: 'var(--color-wrong)',
                      }}
                    >
                      {displayPhrase}
                    </mark>
                    {currentClicheDrill.sentenceAfter}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    Chọn cụm học thuật chuẩn Band 8 thay thế phần tô đỏ:
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {currentClicheDrill.options.map((opt, idx) => {
                    const isSelected = selectedChoiceIdx === idx;
                    const isCorrect = idx === currentClicheDrill.correctIndex;
                    const showResult = roundStage === 'review';
                    const displayOpt = isSentenceStart ? capitalizeSentenceStart(opt) : opt;
                    let borderColor = 'var(--color-border)';
                    let bg = 'var(--color-surface-2)';
                    if (showResult && isCorrect) {
                      borderColor = 'var(--color-correct)';
                      bg = 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))';
                    } else if (showResult && isSelected && !isCorrect) {
                      borderColor = 'var(--color-wrong)';
                      bg = 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`w2-choice-${idx}`}
                        data-result={
                          showResult
                            ? isCorrect
                              ? 'correct'
                              : isSelected
                                ? 'wrong'
                                : undefined
                            : undefined
                        }
                        disabled={showResult}
                        onClick={() => handleSelectChoice(idx)}
                        className="design-choice min-h-[48px] text-left rounded-[var(--radius-md)] border px-3.5 py-2.5 text-sm leading-snug cursor-pointer disabled:cursor-default flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: bg,
                          borderColor,
                          borderStyle: showResult && isCorrect && !isSelected ? 'dashed' : 'solid',
                          borderWidth: showResult && (isCorrect || isSelected) ? '2px' : '1px',
                          color: 'var(--color-text)',
                        }}
                      >
                        <span className="min-w-0">
                          <span className="font-mono font-bold mr-2" style={{ color: 'var(--color-writing)' }}>
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {displayOpt}
                        </span>
                        {showResult && isCorrect && (
                          <span className="inline-flex items-center shrink-0" aria-label="Đáp án đúng">
                            <Check className="w-4 h-4" style={{ color: 'var(--color-correct)' }} aria-hidden="true" />
                          </span>
                        )}
                        {showResult && isSelected && !isCorrect && (
                          <span className="inline-flex items-center shrink-0" aria-label="Đáp án chọn sai">
                            <X className="w-4 h-4" style={{ color: 'var(--color-wrong)' }} aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {roundStage === 'review' && (
                  <div
                    className="space-y-2.5 pt-2.5 border-t"
                    style={{ borderColor: 'var(--color-border)' }}
                    data-testid="w2-feedback-panel"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StarReveal
                        stars={currentClicheScore?.stars ?? 0}
                        label={isRetryMode ? '0 XP (ôn lại)' : `+${currentRoundXp} XP`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="whitespace-nowrap"
                        leftIcon={
                          savedPhrases.has(currentClicheDrill.correctReplacement) ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )
                        }
                        disabled={savedPhrases.has(currentClicheDrill.correctReplacement)}
                        onClick={() =>
                          void handleAddPhraseToSrs(
                            currentClicheDrill.correctReplacement,
                            currentClicheDrill.entry.phrase,
                          )
                        }
                      >
                        {savedPhrases.has(currentClicheDrill.correctReplacement)
                          ? 'Đã lưu sổ ôn'
                          : 'Lưu cụm vào sổ ôn'}
                      </Button>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {currentClicheScore?.explanationVi ??
                        `Hết giờ. Nên thay bằng "${currentClicheDrill.correctReplacement}".`}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      <strong style={{ color: 'var(--color-text)' }}>Lần sau để ý:</strong>{' '}
                      {buildNextTimeTipVi('cliche', {
                        clichePhrase: currentClicheDrill.entry.phrase,
                      })}
                    </p>
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        skill="writing"
                        className="whitespace-nowrap"
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                        data-testid="w2-next-btn"
                        onClick={handleNextRound}
                      >
                        {roundIdx + 1 >= totalRounds ? 'Xem tổng kết' : 'Câu tiếp theo'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              );
            })()}

            {/* ================= 5. NÂNG CẤP CÂU BAND 8 (HEDGING & COHESION) ================= */}
            {sprintType === 'upgrade' && currentUpgradeDrill && (
              <div
                className="rounded-[var(--radius-lg)] border p-3.5 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor:
                    roundOutcomeTone === 'wrong'
                      ? 'var(--color-wrong)'
                      : roundOutcomeTone === 'correct'
                        ? 'var(--color-correct)'
                        : 'var(--color-border)',
                }}
              >
                <div className="space-y-1.5">
                  <Pill tone={currentUpgradeDrill.subKind === 'hedging' ? 'writing' : 'info'} size="sm">
                    {currentUpgradeDrill.subKind === 'hedging'
                      ? 'Diễn đạt thận trọng'
                      : 'Sửa liên kết câu'}
                  </Pill>
                  <div
                    className="rounded-[var(--radius-sm)] border p-2.5 text-sm"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <div className="text-xs font-mono mb-0.5" style={{ color: 'var(--color-wrong)' }}>
                      Band 6 · chỗ cần sửa: {currentUpgradeDrill.flawHighlight}
                    </div>
                    <p className="font-medium leading-snug">{currentUpgradeDrill.band6Sentence}</p>
                  </div>
                  <p className="text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
                    {currentUpgradeDrill.promptVi}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {currentUpgradeDrill.options.map((opt, idx) => {
                    const isSelected = selectedChoiceIdx === idx;
                    const isCorrect = idx === currentUpgradeDrill.correctIndex;
                    const showResult = roundStage === 'review';
                    let borderColor = 'var(--color-border)';
                    let bg = 'var(--color-surface-2)';
                    if (showResult && isCorrect) {
                      borderColor = 'var(--color-correct)';
                      bg = 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))';
                    } else if (showResult && isSelected && !isCorrect) {
                      borderColor = 'var(--color-wrong)';
                      bg = 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`w2-choice-${idx}`}
                        data-result={
                          showResult
                            ? isCorrect
                              ? 'correct'
                              : isSelected
                                ? 'wrong'
                                : undefined
                            : undefined
                        }
                        disabled={showResult}
                        onClick={() => handleSelectChoice(idx)}
                        className="design-choice min-h-[48px] text-left rounded-[var(--radius-md)] border px-3.5 py-2.5 text-sm leading-snug cursor-pointer disabled:cursor-default flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: bg,
                          borderColor,
                          borderStyle: showResult && isCorrect && !isSelected ? 'dashed' : 'solid',
                          borderWidth: showResult && (isCorrect || isSelected) ? '2px' : '1px',
                          color: 'var(--color-text)',
                        }}
                      >
                        <span className="min-w-0">
                          <span className="font-mono font-bold mr-2" style={{ color: 'var(--color-writing)' }}>
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {opt}
                        </span>
                        {showResult && isCorrect && (
                          <span className="inline-flex items-center shrink-0" aria-label="Đáp án đúng">
                            <Check className="w-4 h-4" style={{ color: 'var(--color-correct)' }} aria-hidden="true" />
                          </span>
                        )}
                        {showResult && isSelected && !isCorrect && (
                          <span className="inline-flex items-center shrink-0" aria-label="Đáp án chọn sai">
                            <X className="w-4 h-4" style={{ color: 'var(--color-wrong)' }} aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {roundStage === 'review' && (
                  <div
                    className="space-y-2.5 pt-2.5 border-t"
                    style={{ borderColor: 'var(--color-border)' }}
                    data-testid="w2-feedback-panel"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StarReveal
                        stars={currentUpgradeScore?.stars ?? 0}
                        label={isRetryMode ? '0 XP (ôn lại)' : `+${currentRoundXp} XP`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="whitespace-nowrap"
                        leftIcon={
                          savedPhrases.has(currentUpgradeDrill.keyPhrase) ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )
                        }
                        disabled={savedPhrases.has(currentUpgradeDrill.keyPhrase)}
                        onClick={() =>
                          void handleAddPhraseToSrs(
                            currentUpgradeDrill.keyPhrase,
                            currentUpgradeDrill.flawHighlight,
                          )
                        }
                      >
                        {savedPhrases.has(currentUpgradeDrill.keyPhrase)
                          ? 'Đã lưu sổ ôn'
                          : 'Lưu cấu trúc vào sổ ôn'}
                      </Button>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {currentUpgradeScore?.explanationVi ?? currentUpgradeDrill.explanationVi}
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      <strong style={{ color: 'var(--color-text)' }}>Lần sau để ý:</strong>{' '}
                      {buildNextTimeTipVi('upgrade', {
                        upgradeSubKind: currentUpgradeDrill.subKind,
                      })}
                    </p>
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        skill="writing"
                        className="whitespace-nowrap"
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                        data-testid="w2-next-btn"
                        onClick={handleNextRound}
                      >
                        {roundIdx + 1 >= totalRounds ? 'Xem tổng kết' : 'Câu tiếp theo'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
      </div>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          data-testid="w2-status-banner"
          className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2 text-xs font-medium mt-2"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface))',
            borderColor: 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))',
            color: 'var(--color-text)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--color-correct)' }}
              aria-hidden="true"
            />
            <span className="leading-snug">{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Đóng thông báo"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 -my-1 rounded-[var(--radius-sm)] cursor-pointer shrink-0"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default W2WritingSprints;
