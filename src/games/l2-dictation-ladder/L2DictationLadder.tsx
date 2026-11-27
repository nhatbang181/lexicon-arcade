import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Headphones,
  Info,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  TrendingUp,
  Volume2,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  createIdleTrackState,
  createTrackPlayer,
  type TrackPlayerController,
  type TrackPlayerState,
} from '../../core/audio/trackPlayer';
import { filterByAudioFile } from '../../core/audio/audioAvailability';
import { warmAudio } from '../../core/audio/warmAudio';
import { computeComboRate, playSfx, sfxEngine } from '../../core/audio/sfx';
import { formatBandLabel } from '../../core/adaptive/sessionLevel';
import { registerProgressSaver } from '../../core/adaptive/progressSaver';
import { resolveAssetUrl } from '../../core/content/loaders';
import { formatDateKey } from '../../core/gamification/streak';
import type { DictationItem } from '../../core/content/schemas';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import { db } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import {
  Button,
  Card,
  LiveCard,
  Mascot,
  Pill,
  RecapScreen,
  Skeleton,
  type RecapMistakeItem,
} from '../../design/components';
import { emit, haptic, numberPop, screenPunch, useFxTier } from '../../design/fx';
import {
  dur,
  ease,
  feedbackSlideVariants,
  pickVariants,
  questionSlideVariants,
  spring,
} from '../../design/motion';
import { emitProfileUpdated, useCharms } from '../_shared/charms';
import { ShadowPlayer } from '../_shared/shadow';
import type { GameProps } from '../registry';
import { loadDictationPool } from './dictationLoader';
import {
  ALL_DICTATION_ERROR_TYPES,
  DICTATION_ERROR_LABELS_VI,
  L2_MIN_LEVEL,
  L2_RETRY_MAX_ITEMS,
  L2_SPELLING_CARD_THRESHOLD,
  L2_SPEED_TIERS,
  L2_TIER_UP_STREAK,
  advanceToNextSentence,
  buildL2ProgressPayload,
  buildL2SessionSavePayload,
  buildL2UserItems,
  canPlayNormal,
  canPlaySlow,
  clampL2Level,
  computeL2ComboMultiplier,
  computeLiveWordSlots,
  createL2RetrySession,
  createL2Session,
  declineSpeedTierUp,
  evaluateDictogloss,
  evaluateRetypeFix,
  getMaxPlaysForLevel,
  recordNormalPlay,
  recordSlowPlay,
  selectL2SessionItems,
  setDictationInput,
  setL2MaskPercent,
  setL2SpeedTier,
  setL2WagerMode,
  setL2WrongRemedyChoice,
  startL2Session,
  submitCurrentSentence,
  summarizeL2Session,
  type DictationErrorType,
  type DictoglossResult,
  type L2DiffToken,
  type L2MaskPercent,
  type L2SessionState,
} from './engine';

const KV_SPELLING_MISS_KEY = 'l2.spellingMiss';

const ACCENT_LABELS: Record<'uk' | 'us' | 'au', string> = {
  uk: 'Giọng Anh (UK)',
  us: 'Giọng Mỹ (US)',
  au: 'Giọng Úc (AU)',
};

const LEVEL_WPM_HINTS: Record<number, string> = {
  1: '110–120 WPM · Câu ngắn',
  2: '120–130 WPM · Số & đuôi -s',
  3: '130–145 WPM · Dạng rút gọn',
  4: '145–155 WPM · Nối âm & âm yếu',
  5: '155–165 WPM · Học thuật',
  6: '165–175 WPM · Đa giọng',
  7: '175–185 WPM · 1 lượt phát',
  8: '185–195 WPM · Câu phức dài',
  9: '195–205 WPM · Tốc độ thi thật',
  10: '205+ WPM · Tự sửa & tốc độ cao',
};

function estimateDurationSec(item: DictationItem): number {
  const words = item.text.trim().split(/\s+/).filter(Boolean).length;
  const wpm = Math.max(90, item.wpm || 140);
  return Math.max(2.5, Math.round(((words / wpm) * 60 + 0.8) * 10) / 10);
}

interface LadderRailProps {
  currentLevel: number;
  recommendedLevel?: number;
  interactive?: boolean;
  onSelectLevel?: (level: number) => void;
  /** Tăng mỗi khi người học bấm nhận lên bậc ở Recap để bật nhịp nảy spring.bouncy trên bậc mới (REVIEW-A #5). */
  promotedPulseKey?: number;
  reducedMotion?: boolean;
}

const LadderRail: React.FC<LadderRailProps> = ({
  currentLevel,
  recommendedLevel,
  interactive = false,
  onSelectLevel,
  promotedPulseKey = 0,
  reducedMotion = false,
}) => {
  const levels = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  return (
    <Card padding="md" className="space-y-3" data-testid="l2-ladder-rail">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img
            src={resolveAssetUrl('assets/icons/fluent/ui/chart.webp')}
            alt=""
            aria-hidden="true"
            width={32}
            height={32}
            loading="eager"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <span
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--color-listening)' }}
          >
            Thang tốc độ
          </span>
        </div>
        <span
          className="text-xs font-semibold tabular-nums"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
        >
          {formatBandLabel(currentLevel)}
        </span>
      </div>

      <div className="relative space-y-1.5">
        {levels.map((lvl) => {
          const isCurrent = lvl === currentLevel;
          const isPassed = lvl < currentLevel;
          const isRecommended = recommendedLevel !== undefined && lvl === recommendedLevel && lvl !== currentLevel;
          const maxK = getMaxPlaysForLevel(lvl);

          const rowContent = (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0 border-2 transition-transform"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--color-listening)'
                      : isRecommended
                        ? 'var(--color-correct)'
                        : isPassed
                          ? 'color-mix(in srgb, var(--color-listening) 45%, var(--color-surface))'
                          : 'var(--color-surface)',
                    borderColor: isCurrent
                      ? 'var(--color-listening)'
                      : isRecommended
                        ? 'var(--color-correct)'
                        : 'var(--color-border)',
                    transform: isCurrent ? 'scale(1.15)' : undefined,
                  }}
                />
                <span
                  className="text-xs font-bold tabular-nums shrink-0"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: isCurrent
                      ? 'var(--color-listening)'
                      : isRecommended
                        ? 'var(--color-correct)'
                        : 'var(--color-text)',
                  }}
                >
                  {formatBandLabel(lvl)}
                </span>
                <span
                  className="text-xs leading-snug"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  {LEVEL_WPM_HINTS[lvl]}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isCurrent && (
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))',
                      color: 'var(--color-listening)',
                    }}
                  >
                    Hiện tại
                  </span>
                )}
                {isRecommended && (
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-correct) 18%, var(--color-surface))',
                      color: 'var(--color-correct)',
                    }}
                  >
                    Lên bậc!
                  </span>
                )}
                <span
                  className="text-xs tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                >
                  {maxK}×
                </span>
              </div>
            </>
          );

          const baseStyle: React.CSSProperties = {
            backgroundColor: isCurrent
              ? 'color-mix(in srgb, var(--color-listening) 12%, var(--color-surface-2))'
              : isRecommended
                ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                : 'var(--color-surface-2)',
            borderColor: isCurrent
              ? 'var(--color-listening)'
              : isRecommended
                ? 'var(--color-correct)'
                : 'var(--color-border)',
          };

          if (interactive && onSelectLevel) {
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onSelectLevel(lvl)}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 px-2.5 py-2 rounded-[var(--radius-sm)] border text-left transition-colors cursor-pointer"
                style={baseStyle}
                data-testid={`l2-level-rung-${lvl}`}
                aria-pressed={isCurrent}
              >
                {rowContent}
              </button>
            );
          }

          if (isCurrent && promotedPulseKey > 0 && !reducedMotion) {
            return (
              <motion.div
                key={`${lvl}-promoted-${promotedPulseKey}`}
                initial={{ scale: 0.94 }}
                animate={{ scale: [1, 1.05, 1] }}
                transition={spring.bouncy}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-sm)] border"
                style={baseStyle}
                data-testid={`l2-level-rung-${lvl}`}
              >
                {rowContent}
              </motion.div>
            );
          }

          return (
            <div
              key={lvl}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-sm)] border"
              style={baseStyle}
              data-testid={`l2-level-rung-${lvl}`}
            >
              {rowContent}
            </div>
          );
        })}
      </div>
    </Card>
  );
};

interface DiffTokenViewProps {
  token: L2DiffToken;
  index: number;
  reducedMotion: boolean;
  highlightPartial?: boolean;
}

const DiffTokenView: React.FC<DiffTokenViewProps> = ({
  token,
  index,
  reducedMotion,
  highlightPartial = false,
}) => {
  const isErrorToken =
    token.status === 'missing' ||
    token.status === 'substitution' ||
    token.status === 'ending_error';
  const delay = reducedMotion ? 0 : Math.min(index * (highlightPartial ? 0.03 : 0.025), 0.6);

  return (
    <motion.span
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={
        !reducedMotion && highlightPartial && token.status === 'correct'
          ? { opacity: 1, y: 0, scale: [1, 1.05, 1] }
          : !reducedMotion && highlightPartial && isErrorToken
            ? { opacity: [1, 0.3, 1, 0.3, 1], y: 0 }
            : { opacity: 1, y: 0 }
      }
      transition={
        !reducedMotion && highlightPartial && isErrorToken
          ? { duration: 0.4, ease: ease.out, times: [0, 0.25, 0.5, 0.75, 1] }
          : { duration: dur.fast, ease: ease.out, delay }
      }
      className="inline-flex items-baseline gap-1 mr-1.5 mb-1.5"
      data-testid={`l2-diff-token-${token.status}`}
    >
      {token.status === 'correct' && (
        <span
          className="px-1.5 py-0.5 rounded-[var(--radius-sm)] font-medium"
          style={{
            color: 'var(--color-correct)',
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 12%, transparent)',
          }}
        >
          {token.expected}
        </span>
      )}

      {(token.status === 'substitution' || token.status === 'ending_error') && (
        <span
          className="inline-flex items-baseline gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] border"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-wrong) 10%, transparent)',
            borderColor: 'color-mix(in srgb, var(--color-wrong) 35%, var(--color-border))',
          }}
        >
          <span
            className="line-through underline decoration-2 underline-offset-2"
            style={{ color: 'var(--color-wrong)' }}
          >
            {token.actual}
          </span>
          <strong style={{ color: 'var(--color-correct)' }}>{token.expected}</strong>
        </span>
      )}

      {token.status === 'missing' && (
        <span
          className="inline-flex items-baseline gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] border-b-2"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-wrong) 10%, transparent)',
            borderColor: 'var(--color-wrong)',
          }}
        >
          <span aria-hidden="true" style={{ color: 'var(--color-wrong)' }}>
            ▢
          </span>
          <strong className="underline decoration-2 underline-offset-2" style={{ color: 'var(--color-wrong)' }}>
            {token.expected}
          </strong>
        </span>
      )}

      {token.status === 'extra' && (
        <span
          className="px-1.5 py-0.5 rounded-[var(--radius-sm)] line-through underline decoration-1"
          style={{
            color: 'var(--color-text-dim)',
            backgroundColor: 'var(--color-surface-2)',
          }}
        >
          {token.actual}
        </span>
      )}
    </motion.span>
  );
};

export const L2DictationLadder: React.FC<GameProps> = ({
  mode,
  level: initialLevel,
  onExit,
  nextTask,
  onNextTask,
}) => {
  const examMode = mode === 'exam';
  const fx = useFxTier({ examMode });
  const prefersReduced = Boolean(useReducedMotion()) || !fx.allowE1Slide;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pool, setPool] = useState<DictationItem[]>([]);
  const rawPoolRef = useRef<DictationItem[]>([]);
  const verifiedMapRef = useRef<Map<string, DictationItem>>(new Map());
  const [loadingLevelItems, setLoadingLevelItems] = useState(false);
  const [totalInDataset, setTotalInDataset] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const dueDictIdsRef = useRef<string[]>([]);
  const [savedSpellingMisses, setSavedSpellingMisses] = useState<Record<string, number>>({});
  const [selectedLevel, setSelectedLevel] = useState<number>(() =>
    clampL2Level(initialLevel || L2_MIN_LEVEL),
  );
  const [session, setSession] = useState<L2SessionState | null>(null);
  const sessionRef = useRef<L2SessionState | null>(null);
  sessionRef.current = session;
  const charms = useCharms({ gameId: 'l2', examMode });
  const charmsRef = useRef(charms);
  charmsRef.current = charms;

  const evaluateL2Charms = useCallback(
    (target: L2SessionState, baseTotalXp: number, highScoreCount: number) => {
      const baseXp = examMode || target.isRetry ? 0 : baseTotalXp;
      const sharpEarHits = target.results.filter(
        (r) => r.effectiveScore >= 0.9 && r.playsUsed <= 1 && !r.slowPlayUsed,
      ).length;
      const noHintsOrSkips =
        target.results.length > 0 &&
        !target.results.some((r) => r.slowPlayUsed || !r.userInput.trim());
      return charmsRef.current.evaluateSession(
        {
          baseSessionXp: baseXp,
          hasValidCorrectWork: highScoreCount > 0 && baseXp > 0,
          noHintsOrSkips,
          sharpEarHits,
        },
        { isRetry: target.isRetry },
      );
    },
    [examMode],
  );

  const [promotedToLevel, setPromotedToLevel] = useState<number | null>(null);
  const [promotionPulseKey, setPromotionPulseKey] = useState(0);
  const [savingSession, setSavingSession] = useState(false);
  const savedOnceRef = useRef(false);
  const attemptIdRef = useRef<number | null>(null);
  const sessionNonceRef = useRef(1);
  /** SR-22/B3: Snapshot bất biến của `cardRepo.getAll()` chụp 1 lần duy nhất đầu phiên để saveProgress & finalize idempotent (reps = prev + 1). */
  const sessionInitialCardsRef = useRef<Map<string, SRSCard> | null>(null);
  const sessionInitialCardsPromiseRef = useRef<Promise<Map<string, SRSCard>> | null>(null);
  /** Hàng đợi tuần tự hoá các lệnh ghi DB (saveProgress / flushProgress / finalize) tránh ghi đua attemptId. */
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const playCardRef = useRef<HTMLDivElement | null>(null);
  const xpBadgeRef = useRef<HTMLSpanElement | null>(null);
  const promotionBannerRef = useRef<HTMLDivElement | null>(null);
  const fxTimersRef = useRef<number[]>([]);
  const fallbackPopNodesRef = useRef<HTMLElement[]>([]);
  const [correctPulseKey, setCorrectPulseKey] = useState(0);
  const [hudPunchKey, setHudPunchKey] = useState(0);
  const [progressShimmerKey, setProgressShimmerKey] = useState(0);
  const [retypeInput, setRetypeInput] = useState('');
  const [retypeFeedback, setRetypeFeedback] = useState<{ passed: boolean; accuracyPct: number } | null>(null);
  const [dictoglossPlays, setDictoglossPlays] = useState(0);
  const [dictoglossInput, setDictoglossInput] = useState('');
  const [dictoglossResult, setDictoglossResult] = useState<DictoglossResult | null>(null);
  const playerRef = useRef<TrackPlayerController | null>(null);
  const [trackState, setTrackState] = useState<TrackPlayerState>(createIdleTrackState);
  const trackStateRef = useRef<TrackPlayerState>(trackState);
  trackStateRef.current = trackState;

  const clearFallbackPops = useCallback(() => {
    for (const node of fallbackPopNodesRef.current) {
      node.remove();
    }
    fallbackPopNodesRef.current = [];
  }, []);

  // Initialize TrackPlayerController (0 speechSynthesis)
  useEffect(() => {
    const controller = createTrackPlayer({ initialRate: 1, initialVolume: 1 });
    playerRef.current = controller;
    const unsubState = controller.onStateChange((st) => setTrackState(st));
    const unsubTime = controller.onTime((currentTime, duration) => {
      setTrackState((prev) => ({ ...prev, currentTime, duration }));
    });
    return () => {
      for (const id of fxTimersRef.current) window.clearTimeout(id);
      fxTimersRef.current = [];
      clearFallbackPops();
      unsubState();
      unsubTime();
      controller.destroy();
      playerRef.current = null;
      sfxEngine.setBlocked(false);
    };
  }, [clearFallbackPops]);

  // Block SFX while audio is playing (L2-DICTATION-LADDER.md §10)
  useEffect(() => {
    sfxEngine.setBlocked(trackState.status === 'playing');
    return () => {
      sfxEngine.setBlocked(false);
    };
  }, [trackState.status]);

  const buildSeed = useCallback((nonce: number) => `${formatDateKey(new Date())}|${nonce}`, []);

  // L2-01 / L2-02 / SR-90: luôn chọn 10 câu ứng viên mới đúng bậc từ rawPoolRef (700 câu gốc, loại trừ recentIds)
  // và kiểm HEAD thật chỉ những câu chưa được xác nhận trong phiên (không lặp 10 câu Level 1 cũ khi lên bậc/chơi tiếp).
  const pickVerifiedItemsForLevel = useCallback(
    async (
      sourceItems: readonly DictationItem[],
      targetLevel: number,
      opts: { seed: string; recentItemIds: readonly string[]; dueItemIds: readonly string[] },
    ): Promise<DictationItem[]> => {
      const clamped = clampL2Level(targetLevel);
      const primaryPick = selectL2SessionItems(sourceItems, clamped, undefined, {
        seed: opts.seed,
        recentItemIds: opts.recentItemIds,
        dueItemIds: opts.dueItemIds,
      });

      const verifyBatch = async (batch: readonly DictationItem[]): Promise<DictationItem[]> => {
        const unverified = batch.filter((it) => !verifiedMapRef.current.has(it.id));
        if (unverified.length > 0) {
          const ok = await filterByAudioFile(unverified, (item) => item.audio);
          for (const it of ok) verifiedMapRef.current.set(it.id, it);
        }
        return batch.filter((it) => verifiedMapRef.current.has(it.id));
      };

      let verified = await verifyBatch(primaryPick);
      if (verified.length < primaryPick.length) {
        const pickedSet = new Set(primaryPick.map((it) => it.id));
        const sameLevelRest = sourceItems.filter(
          (it) => !pickedSet.has(it.id) && Math.abs(it.level - clamped) <= 1,
        );
        const verifiedRest = await verifyBatch(sameLevelRest);
        verified = selectL2SessionItems([...verified, ...verifiedRest], clamped, undefined, {
          seed: opts.seed,
          recentItemIds: opts.recentItemIds,
          dueItemIds: opts.dueItemIds,
        });
      }
      if (verified.length === 0) {
        const fallbackAll = await verifyBatch(sourceItems);
        verified = selectL2SessionItems(fallbackAll, clamped, undefined, {
          seed: opts.seed,
          recentItemIds: opts.recentItemIds,
          dueItemIds: opts.dueItemIds,
        });
      }
      return verified;
    },
    [],
  );

  // Load dictation pool (chỉ giữ câu có MP3 thật — L2-01), lịch sử 7 ngày & thẻ đến hạn (L2-02), spelling misses (L2-08)
  useEffect(() => {
    let alive = true;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    void (async () => {
      try {
        const [loaded, profile, recentAttempts, allCards, spellingRow] = await Promise.all([
          loadDictationPool({ checkAudioExists: false }),
          profileRepo.getOrCreate().catch(() => null),
          attemptRepo.getSince(sevenDaysAgo, 'l2').catch(() => []),
          cardRepo.getAll().catch(() => []),
          db.kv.get(KV_SPELLING_MISS_KEY).catch(() => undefined),
        ]);
        if (!alive) return;

        rawPoolRef.current = loaded.items;
        const recent = Array.from(
          new Set(recentAttempts.flatMap((a) => a.items.map((it) => it.itemId))),
        );
        const nowMs = Date.now();
        const due = allCards
          .filter((c) => c.face === 'dict_full' && c.unlocked && c.due <= nowMs)
          .map((c) => c.itemId);
        const spellingMap =
          spellingRow && typeof spellingRow.value === 'object' && spellingRow.value !== null
            ? (spellingRow.value as Record<string, number>)
            : {};

        const startLvl = clampL2Level(
          initialLevel || profile?.skillLevels?.l2 || L2_MIN_LEVEL,
        );

        const seed = buildSeed(sessionNonceRef.current);
        const items = await pickVerifiedItemsForLevel(loaded.items, startLvl, {
          seed,
          recentItemIds: recent,
          dueItemIds: due,
        });
        if (!alive) return;

        setPool(Array.from(verifiedMapRef.current.values()));
        setTotalInDataset(loaded.totalInDataset);
        setRecentIds(recent);
        dueDictIdsRef.current = due;
        setSavedSpellingMisses(spellingMap);
        setLoadError(null);

        setSelectedLevel(startLvl);
        setSession(
          createL2Session(items, startLvl, Date.now(), {
            examMode,
            initialSpellingCounts: spellingMap,
          }),
        );
        setLoading(false);
      } catch {
        if (alive) {
          setLoadError('Không tải được dữ liệu bài nghe chép chính tả. Vui lòng thử lại.');
          setLoading(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [initialLevel, buildSeed, pickVerifiedItemsForLevel, examMode]);

  const currentItem: DictationItem | null = useMemo(() => {
    if (!session) return null;
    return session.items[session.currentIndex] ?? null;
  }, [session]);

  // Load current sentence audio whenever currentItem or phase changes to playing (chỉ phát MP3 thật — L2-01)
  useEffect(() => {
    const controller = playerRef.current;
    if (!controller || !session || !currentItem) return;
    if (session.phase !== 'playing' && session.phase !== 'graded') {
      controller.pause();
      return;
    }

    const durationHintSec = estimateDurationSec(currentItem);
    controller.load(currentItem.audio, { durationHintSec });
    const nextItem = session.items[session.currentIndex + 1];
    const warmTargets = [currentItem.audio];
    if (nextItem) {
      controller.preload(nextItem.audio);
      warmTargets.push(nextItem.audio);
    }
    void warmAudio(warmTargets);
  }, [currentItem, session?.currentIndex, session?.phase === 'intro' || session?.phase === 'recap']);

  // SR-42 / REVIEW-B #5: Cuộn về đầu trang mỗi khi chuyển pha (intro -> playing -> graded -> recap)
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [session?.phase]);

  // SR-22/B3: Chụp snapshot thẻ SRS 1 lần duy nhất cho mỗi phiên L2 (trước khi nộp câu 1)
  const resetSessionSnapshot = useCallback(() => {
    savedOnceRef.current = false;
    attemptIdRef.current = null;
    sessionInitialCardsRef.current = null;
    sessionInitialCardsPromiseRef.current = null;
  }, []);

  const captureInitialCardsOnce = useCallback((): Promise<Map<string, SRSCard>> => {
    if (sessionInitialCardsRef.current) {
      return Promise.resolve(sessionInitialCardsRef.current);
    }
    if (!sessionInitialCardsPromiseRef.current) {
      sessionInitialCardsPromiseRef.current = cardRepo
        .getAll()
        .then((allCards) => {
          const snap = new Map<string, SRSCard>(
            allCards.map((c) => [c.id, structuredClone(c)]),
          );
          sessionInitialCardsRef.current = snap;
          return snap;
        })
        .catch(() => {
          const empty = new Map<string, SRSCard>();
          sessionInitialCardsRef.current = empty;
          return empty;
        });
    }
    return sessionInitialCardsPromiseRef.current;
  }, []);

  const enqueueSave = useCallback((task: () => Promise<void>): Promise<void> => {
    const next = saveQueueRef.current.then(task, task);
    saveQueueRef.current = next;
    return next;
  }, []);

  // L2-02 / PP-01 / REVIEW-A #4: đọc lại thẻ `dict_full` thực sự đến hạn từ IndexedDB
  // để sau khi finalize cập nhật lịch FSRS, phiên mới / lên bậc không kéo lại câu vừa ôn xong.
  const refreshDueDictIds = useCallback(async (): Promise<string[]> => {
    try {
      const allCards = await cardRepo.getAll();
      const nowMs = Date.now();
      const fresh = allCards
        .filter((c) => c.face === 'dict_full' && c.unlocked && c.due <= nowMs)
        .map((c) => c.itemId);
      dueDictIdsRef.current = fresh;
      return fresh;
    } catch {
      return dueDictIdsRef.current;
    }
  }, []);

  // Lưu tiến độ từng lượt (TU-02) và đăng ký progressSaver cho hộp thoát của PlayScreen (F1)
  const flushProgress = useCallback(async () => {
    const cur = sessionRef.current;
    if (!cur || cur.phase === 'intro' || cur.phase === 'recap' || cur.results.length === 0) return;
    await enqueueSave(async () => {
      try {
        const initialSnap = await captureInitialCardsOnce();
        const audioMissing = trackStateRef.current.status === 'audio_missing';
        const payload = buildL2ProgressPayload(cur, initialSnap, new Date(), { audioMissing });
        const res = await attemptRepo.saveProgress({
          attemptId: attemptIdRef.current ?? undefined,
          ...payload,
        });
        attemptIdRef.current = res.attemptId;
      } catch {
        // Best-effort persistence
      }
    });
  }, [captureInitialCardsOnce, enqueueSave]);

  useEffect(() => {
    if (!session || session.phase === 'intro' || session.phase === 'recap') return;
    return registerProgressSaver(() => flushProgress());
  }, [session?.phase, flushProgress]);

  const handleSelectLevel = useCallback(
    async (lvl: number) => {
      const clamped = clampL2Level(lvl);
      setSelectedLevel(clamped);
      setLoadingLevelItems(true);
      try {
        await saveQueueRef.current;
        const freshDue = await refreshDueDictIds();
        sessionNonceRef.current += 1;
        const seed = buildSeed(sessionNonceRef.current);
        const source = rawPoolRef.current.length > 0 ? rawPoolRef.current : pool;
        const items = await pickVerifiedItemsForLevel(source, clamped, {
          seed,
          recentItemIds: recentIds,
          dueItemIds: freshDue,
        });
        setPool(Array.from(verifiedMapRef.current.values()));
        setSession(
          createL2Session(items, clamped, Date.now(), {
            examMode,
            initialSpellingCounts: savedSpellingMisses,
          }),
        );
        setPromotedToLevel(null);
        resetSessionSnapshot();
      } finally {
        setLoadingLevelItems(false);
      }
    },
    [
      pool,
      recentIds,
      savedSpellingMisses,
      buildSeed,
      examMode,
      pickVerifiedItemsForLevel,
      refreshDueDictIds,
      resetSessionSnapshot,
    ],
  );

  const handlePlayPromotedLevel = useCallback(
    async (targetLevel: number) => {
      const clamped = clampL2Level(targetLevel);
      setLoadingLevelItems(true);
      try {
        await saveQueueRef.current;
        const completedIds = sessionRef.current?.results.map((r) => r.itemId) ?? [];
        const completedSet = new Set(completedIds);
        const nextRecent = Array.from(new Set([...recentIds, ...completedIds]));
        setRecentIds(nextRecent);
        const freshDue = (await refreshDueDictIds()).filter((id) => !completedSet.has(id));
        sessionNonceRef.current += 1;
        const seed = buildSeed(sessionNonceRef.current);
        const source = rawPoolRef.current.length > 0 ? rawPoolRef.current : pool;
        const items = await pickVerifiedItemsForLevel(source, clamped, {
          seed,
          recentItemIds: nextRecent,
          dueItemIds: freshDue,
        });
        setPool(Array.from(verifiedMapRef.current.values()));
        setSelectedLevel(clamped);
        resetSessionSnapshot();
        void captureInitialCardsOnce();
        setSession(
          startL2Session(
            createL2Session(items, clamped, Date.now(), {
              examMode,
              initialSpellingCounts: savedSpellingMisses,
            }),
          ),
        );
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo(0, 0);
        }
      } finally {
        setLoadingLevelItems(false);
      }
    },
    [
      pool,
      recentIds,
      savedSpellingMisses,
      buildSeed,
      examMode,
      pickVerifiedItemsForLevel,
      refreshDueDictIds,
      resetSessionSnapshot,
      captureInitialCardsOnce,
    ],
  );

  const handleStartSession = useCallback(() => {
    if (!session || session.items.length === 0) return;
    // Mở khoá audio theo thao tác chạm (TU-03 Safari iOS)
    playerRef.current?.unlock();
    sfxEngine.unlock();
    resetSessionSnapshot();
    void captureInitialCardsOnce();
    setPromotedToLevel(null);
    setSession((prev) => (prev ? startL2Session(prev) : prev));
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  }, [session, resetSessionSnapshot, captureInitialCardsOnce]);

  const handlePlayNormal = useCallback(() => {
    const controller = playerRef.current;
    if (!controller || !session) return;
    playerRef.current?.unlock();
    sfxEngine.unlock();
    if (trackState.status === 'playing') {
      controller.pause();
      return;
    }
    if (!canPlayNormal(session)) return;
    const rate = session.examMode ? 1 : (L2_SPEED_TIERS[session.speedTierIndex] ?? 1);
    setSession((prev) => (prev ? recordNormalPlay(prev) : prev));
    controller.setRate(rate);
    controller.seek(0);
    void controller.play();
  }, [session, trackState.status]);

  const handlePlaySlowBeforeGrade = useCallback(() => {
    const controller = playerRef.current;
    if (!controller || !session) return;
    playerRef.current?.unlock();
    sfxEngine.unlock();
    if (!canPlaySlow(session)) return;
    setSession((prev) => (prev ? recordSlowPlay(prev) : prev));
    controller.setRate(0.75);
    controller.seek(0);
    void controller.play();
  }, [session]);

  const handleReplaySlowAfterGrade = useCallback(() => {
    const controller = playerRef.current;
    if (!controller) return;
    playerRef.current?.unlock();
    sfxEngine.unlock();
    if (trackState.status === 'playing') {
      controller.pause();
      return;
    }
    controller.setRate(0.75);
    controller.seek(0);
    void controller.play();
  }, [trackState.status]);

  const handleSubmit = useCallback(() => {
    const controller = playerRef.current;
    if (controller && trackStateRef.current.status === 'playing') {
      controller.pause();
    }
    // L2-09: mở chặn SFX ngay sau pause() và tính state ngoài updater để không gọi SFX 2 lần ở StrictMode
    sfxEngine.setBlocked(false);

    const cur = sessionRef.current;
    if (!cur || cur.phase !== 'playing') return;
    const next = submitCurrentSentence(cur);
    setSession(next);

    const scheduleFx = (delayMs: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        fxTimersRef.current = fxTimersRef.current.filter((t) => t !== id);
        if (trackStateRef.current.status === 'playing') return;
        fn();
      }, delayMs);
      fxTimersRef.current.push(id);
    };

    if (next.lastGraded && !examMode) {
      const g = next.lastGraded;
      // J3 / SR-40: Neo tâm hạt & chữ nổi vào pill +XP ở dải HUD mép trên (y ≈ 64px),
      // TUYỆT ĐỐI không đè lên ô gõ/diff và không bao giờ trôi ngoài viewport trên iPhone.
      const xpRect = xpBadgeRef.current?.getBoundingClientRect();
      const isXpInTopBand = Boolean(xpRect && xpRect.top >= 44 && xpRect.bottom <= 140);
      const anchorX = xpRect
        ? Math.min(window.innerWidth - 64, Math.max(64, xpRect.left + xpRect.width / 2))
        : window.innerWidth / 2;
      const anchorY = isXpInTopBand && xpRect
        ? Math.max(58, Math.min(92, xpRect.top + xpRect.height / 2))
        : 66;

      if (g.effectiveScore >= 0.9) {
        // Đúng (03 §3 dòng 3): hit-stop 55ms (Full) + scale 1->1.06->1 + SFX combo + spark 14 + numberPop + haptic
        const hitStopMs = fx.tier === 'full' ? 55 : 0;
        const triggerCorrect = () => {
          setCorrectPulseKey((k) => k + 1);
          playSfx('correct', { rate: computeComboRate(next.combo), examMode: false });
          emit('spark', { x: anchorX, y: anchorY, count: 14, examMode: false });
          if (g.xpEarned > 0) {
            // SR-85 / J3: Kẹp toạ độ X (left edge) trong [84, innerWidth - 110] và dịch lên trên HUD để không đè +XP ở góc phải
            const xpPopX = Math.max(84, Math.min(window.innerWidth - 110, Math.round(anchorX - 60)));
            const xpPopY = Math.max(46, Math.round(anchorY - 12));
            numberPop(`+${g.xpEarned} XP`, {
              x: xpPopX,
              y: xpPopY,
              examMode: false,
            });
          }
          haptic('correct', { examMode: false });
        };
        if (hitStopMs > 0) {
          scheduleFx(hitStopMs, triggerCorrect);
        } else {
          triggerCorrect();
        }

        // Mốc Combo x3 / x5 / x10 (03 §3 dòng 6): HUD punch 1.06 + streak tăng cao độ + 10/24 hạt ember
        if (next.combo === 3 || next.combo === 5 || next.combo === 10) {
          const streakRate = next.combo >= 10 ? 1.25 : next.combo >= 5 ? 1.12 : 1.0;
          const emberCount = next.combo >= 10 ? 24 : 10;
          scheduleFx(hitStopMs + 95, () => {
            setHudPunchKey((k) => k + 1);
            playSfx('streak', { rate: streakRate, examMode: false });
            if (!next.justLeveledUpTier) {
              emit('ember', { x: anchorX, y: anchorY, count: emberCount, examMode: false });
            }
            haptic('streak', { examMode: false });
          });
        }

        // Lên tầng tốc độ ngay trong phiên (01-GAME.md §6.3, SR-85/J3):
        // Tách vị trí sang giữa mép trên thẻ/banner tầng tốc độ để không bao giờ chồng lên +XP trên HUD hay tràn phải 390px
        if (next.justLeveledUpTier) {
          const playCardTop = playCardRef.current?.getBoundingClientRect().top ?? 86;
          const tierCenterX = Math.round(window.innerWidth / 2);
          const tierPopX = Math.max(84, Math.min(window.innerWidth - 140, tierCenterX - 58));
          const tierPopY = Math.max(70, Math.min(92, Math.round(playCardTop - 4)));
          // SR-47: phát numberPop ngay lập tức (không delay 275ms) để tránh race fxTier hạ bậc dưới tải CPU
          const popOk = numberPop('LÊN TẦNG!', {
            x: tierPopX,
            y: tierPopY,
            colorVar: 'var(--color-listening)',
            examMode: false,
          });
          // Fallback: nếu numberPop bị chặn bởi fxTier=low, tự gắn DOM nổi nhẹ bằng Web Animations API + tự dọn khi qua câu/unmount (REVIEW-A #5)
          if (!popOk) {
            const el = document.createElement('div');
            el.textContent = 'LÊN TẦNG!';
            el.setAttribute('aria-live', 'polite');
            el.style.cssText = `position:fixed;left:${tierPopX}px;top:${tierPopY}px;z-index:9999;font-weight:800;font-size:14px;color:var(--color-listening);pointer-events:none;`;
            const layer = document.getElementById('lexicon-fx-pop-layer') ?? document.body;
            layer.appendChild(el);
            fallbackPopNodesRef.current.push(el);
            const removeEl = () => {
              el.remove();
              fallbackPopNodesRef.current = fallbackPopNodesRef.current.filter((n) => n !== el);
            };
            if (typeof el.animate === 'function') {
              const anim = el.animate(
                [
                  { opacity: 1, transform: 'translateY(0px)' },
                  { opacity: 0, transform: 'translateY(-16px)' },
                ],
                { duration: 900, easing: 'ease-out', fill: 'forwards' },
              );
              anim.onfinish = removeEl;
              anim.oncancel = removeEl;
            }
            const tid = window.setTimeout(removeEl, 950);
            fxTimersRef.current.push(tid);
          }
          scheduleFx(hitStopMs + 220, () => {
            setHudPunchKey((k) => k + 1);
            playSfx('levelUp', { examMode: false });
            emit('star', {
              x: tierCenterX,
              y: tierPopY,
              count: 14,
              examMode: false,
            });
            haptic('streak', { examMode: false });
          });
        }
      } else if (g.effectiveScore >= 0.7) {
        // Gần đúng (03 §3 dòng 5): highlight 0.9x + 6 hạt spark nhẹ trên HUD + nhấp nháy từ sai + haptic
        playSfx('highlight', { rate: 0.9, examMode: false });
        emit('spark', { x: anchorX, y: anchorY, count: 6, examMode: false });
        haptic('tap', { examMode: false });
        // Vỡ chuỗi khi đang >= 3 (03 §3 dòng 7): khói xám 6 hạt (không phạt âm thanh)
        if (next.prevComboBeforeBreak >= 3) {
          emit('smoke', { x: anchorX, y: anchorY, count: 6, examMode: false });
        }
      } else {
        // Sai (L-7): screenPunch wrong-card ±6px/300ms chỉ trên thẻ câu + wrong SFX + haptic + 0 hạt thưởng
        screenPunch(playCardRef.current, {
          mode: 'wrong-card',
          amplitudePx: 6,
          durationMs: 300,
          examMode: false,
        });
        playSfx('wrong', { examMode: false });
        haptic('wrong', { examMode: false });
        // Chỉ phát khói xám khi vỡ chuỗi >= 3 (03 §3 dòng 7), giữ 0 hạt khi câu sai thường
        if (next.prevComboBeforeBreak >= 3) {
          emit('smoke', { x: anchorX, y: anchorY, count: 6, examMode: false });
        }
      }
    }

    // Lưu tiến độ từng câu tuần tự qua snapshot đầu phiên bất biến (SR-22/B3: idempotent, reps = prev + 1)
    void enqueueSave(async () => {
      try {
        const initialSnap = await captureInitialCardsOnce();
        const audioMissing = trackStateRef.current.status === 'audio_missing';
        const payload = buildL2ProgressPayload(next, initialSnap, new Date(), { audioMissing });
        const res = await attemptRepo.saveProgress({
          attemptId: attemptIdRef.current ?? undefined,
          ...payload,
        });
        attemptIdRef.current = res.attemptId;
      } catch {
        // Non-fatal
      }
    });
  }, [examMode, fx.tier, captureInitialCardsOnce, enqueueSave]);

  const handleAdvance = useCallback(() => {
    const controller = playerRef.current;
    if (controller) controller.pause();
    sfxEngine.setBlocked(false);
    clearFallbackPops();
    setRetypeInput('');
    setRetypeFeedback(null);
    // 03 §3 dòng 8: flip rate ngẫu nhiên 0.95–1.05 + vệt sáng thanh tiến độ khi sang câu mới
    if (!examMode) {
      playSfx('flip', { rate: 0.95 + Math.random() * 0.1, examMode: false });
      setProgressShimmerKey((k) => k + 1);
    }
    setSession((prev) => (prev ? advanceToNextSentence(prev) : prev));
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  }, [examMode, clearFallbackPops]);

  // Persist session once when entering recap (finalize + userItems dict:* + kv spellingMiss)
  useEffect(() => {
    if (!session || session.phase !== 'recap' || savedOnceRef.current) return;
    savedOnceRef.current = true;
    setSavingSession(true);

    void enqueueSave(async () => {
      try {
        const nowDate = new Date();
        // SR-22/B3: dùng đúng snapshot bất biến đầu phiên (không excludeCardIds) để
        // cards.bulkPut luôn ghi reps = prev + 1 và reviewsSaved khớp đủ 100% số review
        const initialSnap = await captureInitialCardsOnce();
        const audioMissing = trackStateRef.current.status === 'audio_missing';
        const payload = buildL2SessionSavePayload(session, initialSnap, nowDate, {
          audioMissing,
        });
        const l2SummaryForCharms = summarizeL2Session(session);
        const l2CharmEval = evaluateL2Charms(
          session,
          l2SummaryForCharms.totalXp,
          l2SummaryForCharms.highScoreCount,
        );
        if (l2CharmEval.bonusXp > 0 && !examMode && !session.isRetry) {
          payload.attempt.xp += l2CharmEval.bonusXp;
        }

        if (attemptIdRef.current !== null) {
          await attemptRepo.finalize(attemptIdRef.current, payload);
        } else {
          const saved = await attemptRepo.saveSession(payload);
          attemptIdRef.current = saved.attemptId;
        }
        if (!examMode && !session.isRetry) {
          emitProfileUpdated();
        }

        // B6 / PP-11 / G4: Producer ghi userItems cho dict:* kèm audioClip (bỏ qua ở phiên Retry)
        if (!audioMissing && !session.isRetry) {
          const userItemDrafts = buildL2UserItems(session, initialSnap);
          for (const draft of userItemDrafts) {
            await userItemRepo.upsertWithCard(draft.item, draft.cardFace, {
              now: nowDate,
              cardSource: 'dictation',
            });
          }

          // L2-08: lưu đếm lỗi chính tả qua nhiều phiên (reset từ đã tạo thẻ)
          const remainingMisses: Record<string, number> = {};
          for (const [w, cnt] of Object.entries(session.spellingErrorCounts)) {
            if (cnt > 0 && cnt < L2_SPELLING_CARD_THRESHOLD) {
              remainingMisses[w] = cnt;
            }
          }
          await db.kv.put({ key: KV_SPELLING_MISS_KEY, value: remainingMisses });
          setSavedSpellingMisses(remainingMisses);
        }

        // Cập nhật danh sách câu vừa làm trong phiên & nạp lại thẻ dict_full đến hạn thật từ IndexedDB (L2-02 / REVIEW-A #4)
        const justDone = session.items.map((it) => it.id);
        setRecentIds((prev) => Array.from(new Set([...prev, ...justDone])));
        await refreshDueDictIds();
        sessionNonceRef.current += 1;

        if (session.totalXp === 0) {
          playSfx('sessionDone', { examMode });
        }
      } catch {
        // Non-fatal in private browsing / mock storage
      } finally {
        setSavingSession(false);
      }
    });
  }, [session, examMode, captureInitialCardsOnce, enqueueSave, refreshDueDictIds]);

  const handleAcceptPromotion = useCallback(
    async (nextLevel: number) => {
      const clamped = clampL2Level(nextLevel);
      if (!examMode) {
        // REVIEW-A #5 / J1 / L2-10: Đủ ≥ 3 kênh ăn mừng (levelUp SFX + 24 hạt star + haptic + LadderRail nảy spring.bouncy)
        const rect = promotionBannerRef.current?.getBoundingClientRect();
        const burstX = Math.round(window.innerWidth / 2);
        const burstY = rect ? Math.max(88, Math.min(240, Math.round(rect.top + rect.height / 2))) : 120;
        playSfx('levelUp', { examMode: false });
        emit('star', { x: burstX, y: burstY, count: 24, examMode: false });
        haptic('streak', { examMode: false });
        setPromotionPulseKey((k) => k + 1);
      }
      try {
        const profile = await profileRepo.getOrCreate();
        await profileRepo.update({
          skillLevels: {
            ...profile.skillLevels,
            l2: clamped,
          },
        });
      } catch {
        // Ignore storage errors
      }
      setPromotedToLevel(clamped);
      setSelectedLevel(clamped);
    },
    [examMode],
  );

  const handleRetryMistakes = useCallback(() => {
    if (!session) return;
    const retrySession = createL2RetrySession(session, Date.now());
    if (retrySession.items.length === 0) return;
    resetSessionSnapshot();
    setPromotedToLevel(null);
    // G4 / L2-12: phiên ôn tối đa 5 câu sai, 0 XP, 0 FSRS
    setSession(retrySession);
  }, [session, resetSessionSnapshot]);

  // Global keyboard shortcuts: R to replay (when input not focused), Enter to advance on graded screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!session) return;
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';

      if (session.phase === 'playing' && !isTypingField && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        handlePlayNormal();
      } else if (session.phase === 'graded' && e.key === 'Enter' && !isTypingField) {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvance, handlePlayNormal, session]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 py-8" data-testid="l2-loading">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton lines={5} />
      </div>
    );
  }

  if (loadError || !session || pool.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-8 px-4 space-y-4" data-testid="l2-empty-audio">
        <Button
          variant="ghost"
          size="md"
          className="min-h-[44px]"
          leftIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => onExit()}
        >
          Thoát
        </Button>
        <Card padding="lg" className="text-center space-y-3">
          <h1 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            {loadError ?? 'Chưa có câu nghe nào có sẵn file MP3 thật.'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            L2 chỉ chọn các câu có file âm thanh thật để đảm bảo luyện nghe chính xác.
          </p>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // INTRO SCREEN (SẢNH KHỞI CHẠY L2)
  // -------------------------------------------------------------------------
  if (session.phase === 'intro') {
    const maxK = getMaxPlaysForLevel(selectedLevel);
    const bandLabel = formatBandLabel(selectedLevel);
    const allowLobbyMotion = !examMode && fx.tier !== 'reduced';

    const heroStats = [
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/goal.webp'),
        label: 'Mục tiêu',
        value: bandLabel,
        sub: LEVEL_WPM_HINTS[selectedLevel],
        color: 'var(--color-listening)',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/rocket.webp'),
        label: 'Tốc độ',
        value: '0.85–1.25×',
        sub: '3 câu liền lên tầng',
        color: 'var(--color-text)',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/xp.webp'),
        label: 'Thưởng',
        value: '15 XP ×2',
        sub: 'Chuỗi combo trần ×2',
        color: 'var(--color-correct)',
      },
    ];

    const lobbyPerks = [
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/clock.webp'),
        title: `${maxK} lượt nghe`,
        sub: '+1 lượt 0.75×',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/check.webp'),
        title: '≥ 8/10 lên bậc',
        sub: 'Mỗi câu ≥ 90%',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/brain.webp'),
        title: 'Tự lưu câu khó',
        sub: 'Lưu câu < 70%',
      },
    ];

    return (
      <div
        className="max-w-5xl mx-auto px-1 sm:px-0 space-y-4 sm:space-y-5 pb-10"
        data-testid="l2-dictation-ladder"
        data-mascot-ok="true"
      >
        <style>{`
          @keyframes l2-lobby-float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-4px); }
          }
          .l2-lobby-emblem {
            animation: l2-lobby-float 2.6s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .l2-lobby-emblem { animation: none !important; }
          }
          [data-reduced-motion="true"] .l2-lobby-emblem {
            animation: none !important;
          }
        `}</style>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {/* Ẩn nút Thoát trùng trên < sm vì AppShell đã có nút ✕ thoát (REVIEW-A #6) */}
            <div className="hidden sm:block shrink-0">
              <Button
                variant="ghost"
                size="md"
                className="min-h-[44px] whitespace-nowrap"
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => onExit()}
              >
                Thoát
              </Button>
            </div>
            <Pill tone="listening" icon={<Headphones className="w-3.5 h-3.5" />}>
              L2 · Dictation Ladder
            </Pill>
          </div>
          <Pill tone="neutral">
            {totalInDataset > 0
              ? `${totalInDataset} câu · ${session.items.length} câu sẵn sàng`
              : `${pool.length} câu sẵn sàng`}
          </Pill>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <LiveCard
            skill="listening"
            breathing={false}
            tilt={allowLobbyMotion}
            examMode={examMode}
            className="lg:col-span-7 p-4 sm:p-6 space-y-4 min-w-0"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-[var(--radius-lg)] border flex items-center justify-center shrink-0 ${
                    allowLobbyMotion ? 'l2-lobby-emblem' : ''
                  }`}
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-listening) 16%, var(--color-surface-2))',
                    borderColor:
                      'color-mix(in srgb, var(--color-listening) 40%, var(--color-border))',
                  }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/games/l2.webp')}
                    alt=""
                    aria-hidden="true"
                    width={48}
                    height={48}
                    loading="eager"
                    decoding="async"
                    className="w-11 h-11 sm:w-12 sm:h-12 object-contain"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="info">{bandLabel}</Pill>
                    <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      {LEVEL_WPM_HINTS[selectedLevel]}
                    </span>
                  </div>
                  <h1
                    className="font-display text-xl sm:text-2xl font-extrabold leading-tight"
                    style={{ color: 'var(--color-text)' }}
                  >
                    Chép chính tả leo thang tốc độ
                  </h1>
                </div>
              </div>

              <div
                className="hidden sm:flex items-center justify-center rounded-[var(--radius-lg)] border p-2 shrink-0"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--color-listening) 10%, var(--color-surface-2))',
                  borderColor: 'var(--color-border)',
                }}
              >
                <img
                  src={resolveAssetUrl('assets/illustrations/devices.svg')}
                  alt=""
                  aria-hidden="true"
                  width={136}
                  height={102}
                  loading="eager"
                  decoding="async"
                  className="w-32 h-24 object-contain"
                />
              </div>
            </div>

            {!examMode && (
              <Mascot
                state="co-vu"
                showBubble={true}
                size={72}
                examMode={false}
                say="3 câu liền sẽ mở tầng mới!"
              />
            )}

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {heroStats.map((st) => (
                <div
                  key={st.label}
                  className="px-2 py-2 sm:px-3 sm:py-2.5 rounded-[var(--radius-md)] border text-center sm:text-left space-y-1 min-w-0"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="flex flex-col items-center sm:items-start gap-1">
                    <img
                      src={st.icon}
                      alt=""
                      aria-hidden="true"
                      width={32}
                      height={32}
                      loading="eager"
                      decoding="async"
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <div className="min-w-0 w-full">
                      <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                        {st.label}
                      </div>
                      <div
                        className="text-xs sm:text-sm font-bold tabular-nums leading-tight tracking-tight whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-mono)', color: st.color }}
                      >
                        {st.value}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs hidden sm:block" style={{ color: 'var(--color-text-dim)' }}>
                    {st.sub}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
              <Button
                variant="primary"
                skill="listening"
                size="lg"
                loading={loadingLevelItems}
                className="w-full sm:w-auto min-h-[48px]"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleStartSession}
                data-testid="l2-start-btn"
              >
                Bắt đầu phiên {session.items.length} câu
              </Button>
              <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Phím tắt: <kbd className="font-mono">R</kbd> phát lại, <kbd className="font-mono">Enter</kbd> nộp
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {lobbyPerks.map((pk) => (
                <div
                  key={pk.title}
                  className="rounded-[var(--radius-md)] border px-2 py-2 sm:px-3 sm:py-2.5 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 text-center sm:text-left"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <img
                    src={pk.icon}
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
                      {pk.title}
                    </div>
                    <div className="text-xs leading-tight" style={{ color: 'var(--color-text-dim)' }}>
                      {pk.sub}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div
              className="p-3 rounded-[var(--radius-md)] border text-xs space-y-2"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                  Bậc che từ (4 cấp bậc thang):
                </span>
                <div className="inline-flex items-center gap-1" role="group" aria-label="Tỷ lệ che từ">
                  {([25, 50, 75, 100] as readonly L2MaskPercent[]).map((pct) => {
                    const active = session.maskPercent === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        aria-pressed={active}
                        data-testid={`l2-mask-pct-${pct}`}
                        onClick={() =>
                          setSession((prev) => (prev ? setL2MaskPercent(prev, pct) : prev))
                        }
                        className="min-h-[44px] min-w-[44px] px-2.5 rounded-full border text-xs font-bold tabular-nums cursor-pointer"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                            : 'var(--color-surface)',
                          borderColor: active ? 'var(--color-listening)' : 'var(--color-border)',
                          color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                        }}
                      >
                        Che {pct}%
                      </button>
                    );
                  })}
                </div>
              </div>
              <p>
                • Bỏ qua dấu câu &amp; viết hoa · Chấp nhận viết tắt (don&apos;t = do not), số chữ/số (fifteen = 15), từ ghép có/không gạch nối, chính tả Anh/Mỹ.
              </p>
            </div>
          </LiveCard>

          <div className="lg:col-span-5 min-w-0">
            <LadderRail
              currentLevel={selectedLevel}
              interactive
              onSelectLevel={handleSelectLevel}
            />
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // RECAP SCREEN
  // -------------------------------------------------------------------------
  if (session.phase === 'recap') {
    const summary = summarizeL2Session(session);
    const durationSec = Math.max(
      1,
      Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 1000),
    );
    const mistakes: RecapMistakeItem[] = session.results
      .filter((r) => r.effectiveScore < 0.9)
      .slice(0, L2_RETRY_MAX_ITEMS)
      .map((r, idx) => ({
        id: `${r.itemId}-${idx}`,
        prompt: `Đạt ${Math.round(r.effectiveScore * 100)}%${r.slowPlayUsed ? ' (đã dùng 0.75×)' : ''}`,
        userAnswer: r.userInput.trim() || '(bỏ trống)',
        correctAnswer: r.referenceText,
        note: r.focusTips[0]?.tipVi,
      }));

    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-10" data-testid="l2-recap">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pill tone="listening" icon={<Headphones className="w-3.5 h-3.5" />}>
            L2 · Dictation Ladder · Tổng kết {formatBandLabel(session.level)}
          </Pill>
          {savingSession && (
            <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Đang lưu tiến độ...
            </span>
          )}
        </div>

        {/* Promotion banner — nút secondary để giữ đúng 1 nút primary trên Recap (D6) */}
        {summary.shouldRecommendLevelUp && (
          <div ref={promotionBannerRef}>
          <Card
            padding="md"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 ring-2 ring-[var(--color-correct)]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))',
            }}
            data-testid="l2-promotion-banner"
          >
            <div className="flex items-start gap-3">
              <TrendingUp className="w-6 h-6 shrink-0 mt-0.5" style={{ color: 'var(--color-correct)' }} />
              <div className="space-y-0.5">
                <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Đủ điều kiện lên {formatBandLabel(summary.nextRecommendedLevel)}!
                </div>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Bạn đạt ≥ 90% ở {summary.highScoreCount}/{summary.completedCount} câu.
                  {promotedToLevel === summary.nextRecommendedLevel ? (
                    ` Đã cập nhật mục tiêu lên ${formatBandLabel(promotedToLevel)}.`
                  ) : (
                    <>
                      <span className="sm:hidden"> Nhấn nút bên dưới để lên bậc ngay.</span>
                      <span className="hidden sm:inline"> Nhấn nút bên phải để lên bậc ngay.</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {promotedToLevel === summary.nextRecommendedLevel ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={loadingLevelItems}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void handlePlayPromotedLevel(summary.nextRecommendedLevel)}
                  data-testid="l2-play-promoted-btn"
                >
                  Chơi ngay {formatBandLabel(summary.nextRecommendedLevel)}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  rightIcon={<ArrowUpRight className="w-4 h-4" />}
                  onClick={() => void handleAcceptPromotion(summary.nextRecommendedLevel)}
                  data-testid="l2-accept-promotion-btn"
                >
                  Lên {formatBandLabel(summary.nextRecommendedLevel)}
                </Button>
              )}
            </div>
          </Card>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {(() => {
              const l2CharmEval = evaluateL2Charms(
                session,
                summary.totalXp,
                summary.highScoreCount,
              );
              const totalL2Xp =
                (examMode || session.isRetry ? 0 : summary.totalXp) + l2CharmEval.bonusXp;
              return (
            <RecapScreen
              scoreLabel={`${summary.highScoreCount}/${summary.completedCount}`}
              xpEarned={totalL2Xp}
              winStatement={summary.winStatement}
              accuracyPercent={summary.averageScorePct}
              durationSec={durationSec}
              correctCount={summary.highScoreCount}
              baseXp={summary.correctBaseXpTotal}
              bonusLabel={summary.bonusLabel}
              charmBonuses={examMode ? [] : l2CharmEval.triggered}
              mascotSay={summary.mascotSay}
              examMode={examMode}
              autoCelebrate={true}
              nextTask={nextTask}
              onNextTask={onNextTask}
              mistakes={mistakes}
              onRetryMistakes={mistakes.length > 0 ? handleRetryMistakes : undefined}
              onGoToday={() => onExit({ gameId: 'l2', summary })}
              className="max-w-none"
            />
              );
            })()}

            {/* Đồ thị Độ đều (Consistency · CV kiểu Monkeytype) qua 10 câu */}
            {summary.consistency.series.length > 0 && (
              <Card padding="lg" className="space-y-3" data-testid="l2-consistency-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                      Độ đều chính xác (Consistency)
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      Hệ số biến thiên CV: {summary.consistency.cv} · {summary.consistency.labelVi}
                      {summary.consistency.meanWpm > 0
                        ? ` · Tốc độ gõ TB: ${summary.consistency.meanWpm} WPM`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Pill
                      tone={summary.consistency.consistencyPct >= 75 ? 'correct' : 'partial'}
                      data-testid="l2-consistency-pct"
                    >
                      Độ đều: {summary.consistency.consistencyPct}%
                    </Pill>
                    {summary.oneShotWins > 0 && (
                      <Pill tone="listening">Cược 1 lượt: {summary.oneShotWins} câu</Pill>
                    )}
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${Math.max(240, summary.consistency.series.length * 36)} 92`}
                  className="w-full h-24"
                  role="img"
                  aria-label="Biểu đồ độ đều chính xác qua từng câu"
                >
                  {/* Đường mốc 90% */}
                  <line
                    x1={0}
                    y1={14}
                    x2={Math.max(240, summary.consistency.series.length * 36)}
                    y2={14}
                    strokeDasharray="4 4"
                    style={{ stroke: 'var(--color-border)', strokeWidth: 1 }}
                  />
                  {summary.consistency.series.map((pt, idx) => {
                    const x = idx * 36 + 10;
                    const h = Math.max(4, Math.round((pt.accuracyPct / 100) * 64));
                    const y = 74 - h;
                    const fillVar =
                      pt.accuracyPct >= 90
                        ? 'var(--color-correct)'
                        : pt.accuracyPct >= 70
                          ? 'var(--color-partial)'
                          : 'var(--color-wrong)';
                    return (
                      <g key={pt.itemId + idx}>
                        <rect
                          x={x}
                          y={y}
                          width={18}
                          height={h}
                          rx={4}
                          style={{ fill: fillVar, opacity: 0.78 }}
                        />
                        <text
                          x={x + 9}
                          y={88}
                          textAnchor="middle"
                          fontSize="9"
                          style={{ fill: 'var(--color-text-dim)', fontFamily: 'var(--font-mono)' }}
                        >
                          #{pt.index}
                        </text>
                      </g>
                    );
                  })}
                  {summary.consistency.series.length >= 2 && (
                    <polyline
                      fill="none"
                      strokeWidth={2}
                      points={summary.consistency.series
                        .map((pt, idx) => `${idx * 36 + 19},${74 - Math.round((pt.accuracyPct / 100) * 64)}`)
                        .join(' ')}
                      style={{ stroke: 'var(--color-listening)' }}
                    />
                  )}
                </svg>
              </Card>
            )}

            {/* Dictogloss (từ L5+, 1 lần/phiên): nghe đoạn 2 lần -> viết lại ý -> so sánh */}
            {session.level >= 5 && session.items[0] && (
              <Card padding="lg" className="space-y-3" data-testid="l2-dictogloss-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                      Thử thách Dictogloss (L5+ · 1 lần/phiên)
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      Nghe tối đa 2 lần, sau đó viết lại trọn ý bằng từ của bạn rồi so sánh từ khóa chính.
                    </p>
                  </div>
                  <Pill tone="info">Lượt nghe: {dictoglossPlays}/2</Pill>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="min-h-[44px]"
                    disabled={dictoglossPlays >= 2}
                    leftIcon={<Play className="w-3.5 h-3.5" />}
                    onClick={() => {
                      const target = session.items[0];
                      if (!target || dictoglossPlays >= 2) return;
                      playerRef.current?.unlock();
                      playerRef.current?.load(target.audio, {
                        durationHintSec: estimateDurationSec(target),
                      });
                      setDictoglossPlays((n) => n + 1);
                      void playerRef.current?.play();
                    }}
                    data-testid="l2-dictogloss-play-btn"
                  >
                    {dictoglossPlays >= 2 ? 'Đã dùng 2/2 lượt' : `Nghe đoạn mẫu (${dictoglossPlays}/2)`}
                  </Button>
                </div>

                <textarea
                  rows={2}
                  value={dictoglossInput}
                  onChange={(e) => setDictoglossInput(e.target.value)}
                  placeholder="Viết lại ý chính bạn vừa nghe được..."
                  data-testid="l2-dictogloss-input"
                  className="w-full px-3 py-2 rounded-[var(--radius-md)] border text-sm resize-none"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />

                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="min-h-[44px]"
                    disabled={!dictoglossInput.trim()}
                    onClick={() => {
                      const target = session.items[0];
                      if (!target) return;
                      setDictoglossResult(evaluateDictogloss(target.text, dictoglossInput));
                    }}
                    data-testid="l2-dictogloss-check-btn"
                  >
                    So sánh ý chính
                  </Button>
                </div>

                {dictoglossResult && (
                  <div
                    className="p-3 rounded-[var(--radius-sm)] border text-xs space-y-1.5"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor:
                        dictoglossResult.coveragePct >= 75
                          ? 'var(--color-correct)'
                          : 'var(--color-partial)',
                      color: 'var(--color-text)',
                    }}
                    data-testid="l2-dictogloss-result"
                  >
                    <p className="font-semibold">{dictoglossResult.feedbackVi}</p>
                    <p style={{ color: 'var(--color-text-dim)' }}>
                      Câu gốc: <strong style={{ color: 'var(--color-text)' }}>{session.items[0].text}</strong>
                    </p>
                  </div>
                )}
              </Card>
            )}

            {/* 5-error-type + plural_s breakdown */}
            <Card padding="lg" className="space-y-4" data-testid="l2-error-stats">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  Thống kê loại lỗi chính tả &amp; nghe
                </h2>
                <div className="flex items-center gap-2">
                  {summary.pluralSCount > 0 && (
                    <Pill tone="wrong">Số nhiều (-s): {summary.pluralSCount}</Pill>
                  )}
                  <span
                    className="text-xs font-semibold tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                  >
                    Tổng: {summary.totalErrors} lỗi
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                {ALL_DICTATION_ERROR_TYPES.map((errType: DictationErrorType) => {
                  const count = summary.errorCounts[errType];
                  const pct = summary.errorPercents[errType];
                  return (
                    <div key={errType} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium" style={{ color: 'var(--color-text)' }}>
                          {DICTATION_ERROR_LABELS_VI[errType]}
                        </span>
                        <span
                          className="tabular-nums font-semibold"
                          style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                        >
                          {count} lỗi ({pct}%)
                        </span>
                      </div>
                      <div
                        className="h-2 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--color-surface-2)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              count > 0 ? 'var(--color-listening)' : 'transparent',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {(summary.dictFullCardCount > 0 || summary.listenSpellCandidates.length > 0) && (
                <div
                  className="p-3 rounded-[var(--radius-md)] border text-xs space-y-1"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                >
                  {summary.dictFullCardCount > 0 && (
                    <div>
                      • Đã đưa <strong>{summary.dictFullCardCount} câu</strong> (&lt; 70%) vào lịch ôn tập cách quãng để luyện lại.
                    </div>
                  )}
                  {summary.listenSpellCandidates.length > 0 && (
                    <div>
                      • Tạo thẻ chính tả cho bài ôn hằng ngày:{' '}
                      <strong>{summary.listenSpellCandidates.join(', ')}</strong>.
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-5 min-w-0">
            <LadderRail
              currentLevel={promotedToLevel ?? session.level}
              recommendedLevel={
                summary.shouldRecommendLevelUp ? summary.nextRecommendedLevel : undefined
              }
              promotedPulseKey={promotionPulseKey}
              reducedMotion={prefersReduced}
            />
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // PLAYING & GRADED SCREENS
  // -------------------------------------------------------------------------
  const playsRemaining = Math.max(0, session.maxPlays - session.playsUsed);
  const isPlaying = trackState.status === 'playing';
  const normalDisabled = !isPlaying && !canPlayNormal(session);
  const slowDisabled = !canPlaySlow(session);
  const graded = session.lastGraded;
  const feedbackMotion = pickVariants(feedbackSlideVariants, prefersReduced);

  return (
    <div
      className="max-w-3xl mx-auto flex flex-col gap-1 sm:gap-3.5 pb-6"
      data-testid="l2-dictation-ladder"
    >
      {/* Header bar — luôn ở order-1 (trên PlayCard) ở cả mobile & desktop; mobile siêu gọn min-h-[20px] (bỏ nút Thoát trùng vì shell đã có ✕) để l2-play-card đạt top <= 80px VÀ xpBadgeRef luôn cố định trên đỉnh màn hình (J3, SR-42) */}
      <div
        className="order-1 flex items-center justify-between gap-2 min-h-[20px] sm:min-h-0"
        data-testid="l2-hud"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="hidden sm:block shrink-0">
            <Button
              variant="ghost"
              size="md"
              className="min-h-[44px] px-3"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                playerRef.current?.pause();
                onExit();
              }}
            >
              Thoát
            </Button>
          </div>
          <span
            className="sm:hidden text-xs font-semibold leading-none truncate"
            style={{ color: 'var(--color-listening)' }}
          >
            {formatBandLabel(session.level)}
          </span>
          <div className="hidden sm:block">
            <Pill tone="listening" icon={<Headphones className="w-3.5 h-3.5" />}>
              Dictation · {formatBandLabel(session.level)}
            </Pill>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span
            className="text-xs font-bold leading-none tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
            data-testid="l2-progress-counter"
          >
            {session.currentIndex + 1}/{session.items.length}
          </span>

          {/* Remaining play dots ●●○ */}
          <div
            className="inline-flex items-center gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full border text-xs leading-none"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
            aria-label={`Còn ${playsRemaining} trên ${session.maxPlays} lượt phát`}
            data-testid="l2-play-dots"
          >
            <span className="hidden sm:inline" style={{ color: 'var(--color-text-dim)' }}>
              Lượt phát:
            </span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: session.maxPlays }).map((_, i) => (
                <span
                  key={i}
                  className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border"
                  style={{
                    backgroundColor:
                      i < playsRemaining ? 'var(--color-listening)' : 'transparent',
                    borderColor:
                      i < playsRemaining ? 'var(--color-listening)' : 'var(--color-border)',
                  }}
                />
              ))}
            </span>
          </div>

          <span
            ref={xpBadgeRef}
            className="inline-flex items-center text-xs font-bold leading-none tabular-nums"
            style={{
              fontFamily: 'var(--font-mono)',
              color: session.totalXp > 0 ? 'var(--color-correct)' : 'var(--color-text-dim)',
            }}
            data-testid="l2-xp-counter"
          >
            <motion.span
              key={`xp-punch-${hudPunchKey}`}
              initial={false}
              animate={
                !prefersReduced && !examMode && hudPunchKey > 0
                  ? { scale: [1, 1.06, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.22, ease: ease.out }}
              className="inline-block"
            >
              +{session.totalXp} XP
            </motion.span>
          </span>

          {!examMode && session.combo >= 2 && (
            <motion.div
              key={`combo-pop-${session.combo}`}
              initial={prefersReduced ? false : { scale: 1.4 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.22, ease: ease.out }}
            >
              <span
                className="inline-flex items-center px-1.5 sm:px-2.5 py-0.5 rounded-full border text-xs font-bold leading-none tabular-nums"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface-2))',
                  borderColor: 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))',
                  color: 'var(--color-correct)',
                  fontFamily: 'var(--font-mono)',
                }}
                data-testid="l2-combo-pill"
              >
                x{session.combo}
                <span className="hidden sm:inline"> (×{computeL2ComboMultiplier(session.combo)})</span>
              </span>
            </motion.div>
          )}
        </div>
      </div>

      {/* Progress bar với shimmer ngắn khi qua câu (#8) */}
      <div
        className="order-3 sm:order-2 relative h-1.5 w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--color-surface-2)' }}
        role="progressbar"
        aria-valuenow={session.currentIndex + 1}
        aria-valuemin={1}
        aria-valuemax={session.items.length}
      >
        <div
          className="h-full rounded-full transition-all duration-200"
          style={{
            width: `${Math.round(((session.currentIndex + 1) / session.items.length) * 100)}%`,
            backgroundColor: 'var(--color-listening)',
          }}
        />
        {!prefersReduced && !examMode && progressShimmerKey > 0 && (
          <motion.div
            key={`shimmer-${progressShimmerKey}`}
            initial={{ x: '-100%', opacity: 0.55 }}
            animate={{ x: '300%', opacity: 0 }}
            transition={{ duration: 0.42, ease: ease.out }}
            className="absolute inset-y-0 left-0 w-1/3 rounded-full pointer-events-none"
            style={{
              background: 'linear-gradient(90deg, transparent, var(--color-text), transparent)',
            }}
          />
        )}
      </div>

      {/* Thang leo tốc độ thật trong phiên — 4 cột đều text-xs (>= 12px, D4), nhãn mobile rút gọn 0.85×..1.25× */}
      {!examMode && (
        <div
          className="order-4 sm:order-3 px-2 sm:px-3.5 py-2 rounded-[var(--radius-md)] border flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="l2-speed-ladder"
        >
          <div className="grid grid-cols-4 sm:flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto">
            <span
              className="text-xs font-bold uppercase tracking-wider mr-0.5 hidden sm:inline"
              style={{ color: 'var(--color-listening)' }}
            >
              Tầng tốc độ:
            </span>
            {L2_SPEED_TIERS.map((rate, idx) => {
              const isCurrent = idx === session.speedTierIndex;
              const isUnlocked = idx <= session.speedTierIndex;
              const rateText = rate === 1 ? '1.0' : String(rate);
              return (
                <button
                  key={rate}
                  type="button"
                  disabled={isPlaying}
                  onClick={() =>
                    setSession((prev) => (prev ? setL2SpeedTier(prev, idx) : prev))
                  }
                  className="min-h-[44px] px-1.5 sm:px-2.5 py-1 rounded-full border text-xs font-bold tabular-nums whitespace-nowrap text-center cursor-pointer disabled:cursor-not-allowed transition-colors"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    backgroundColor: isCurrent
                      ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                      : isUnlocked
                        ? 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                    borderColor: isCurrent ? 'var(--color-listening)' : 'var(--color-border)',
                    borderWidth: isCurrent ? '2px' : '1px',
                    color: isCurrent ? 'var(--color-text)' : 'var(--color-text-dim)',
                  }}
                  aria-pressed={isCurrent}
                  data-testid={`l2-speed-tier-${idx + 1}`}
                >
                  <span className="hidden sm:inline">T{idx + 1} · </span>
                  {rateText}×
                </button>
              );
            })}
          </div>

          <span
            className="text-xs tabular-nums whitespace-nowrap shrink-0 text-right sm:text-left"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
            data-testid="l2-tier-streak"
          >
            {session.manualSpeedOverride
              ? 'Chỉnh tay'
              : session.speedTierIndex >= L2_SPEED_TIERS.length - 1
                ? 'Đỉnh 1.25×'
                : `${session.speedTierStreak}/${L2_TIER_UP_STREAK} lên tầng`}
          </span>
        </div>
      )}

      {/* Main Play Card — ngay dưới dải HUD 18px ở mobile (top <= 80px) để Play + Ô nhập + Nút Nộp vừa khít 375x667 (SR-42, B5) */}
      <div ref={playCardRef} className="order-2 sm:order-4" data-testid="l2-play-card">
      <Card
        skillAccent="listening"
        padding="sm"
        className={`sm:p-5 space-y-2.5 sm:space-y-4 ${
          session.phase === 'graded' && graded && graded.effectiveScore < 0.7
            ? 'ring-2 ring-[var(--color-wrong)]'
            : ''
        }`}
      >
        <motion.div
          key={currentItem?.id ?? 'none'}
          variants={pickVariants(questionSlideVariants, prefersReduced)}
          initial="initial"
          animate="animate"
          className={
            session.phase === 'graded'
              ? 'hidden sm:block space-y-2.5 sm:space-y-4'
              : 'space-y-2.5 sm:space-y-4'
          }
        >
        {currentItem && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone="neutral">{ACCENT_LABELS[currentItem.accent]}</Pill>
              <Pill tone="neutral">{Math.round(currentItem.wpm)} WPM</Pill>
              <Pill tone="listening">
                Tầng {session.speedTierIndex + 1} · {session.examMode ? '1' : L2_SPEED_TIERS[session.speedTierIndex]}×
              </Pill>
              {session.phase === 'playing' && !examMode && (
                <button
                  type="button"
                  onClick={() =>
                    setSession((prev) =>
                      prev
                        ? setL2WagerMode(prev, prev.wagerMode === 'one_shot' ? 'safe' : 'one_shot')
                        : prev,
                    )
                  }
                  disabled={session.playsUsed > 1 || session.slowPlayUsed}
                  data-testid="l2-wager-pill"
                  className="px-2 py-0.5 rounded-full border text-xs font-semibold cursor-pointer disabled:cursor-default transition-colors"
                  style={{
                    backgroundColor:
                      session.wagerMode === 'one_shot'
                        ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                    borderColor:
                      session.wagerMode === 'one_shot' ? 'var(--color-correct)' : 'var(--color-border)',
                    color:
                      session.wagerMode === 'one_shot'
                        ? 'var(--color-correct)'
                        : 'var(--color-text-dim)',
                  }}
                  title="Cược 1 lượt cho cơ hội Mastery cao, hoặc chuyển An toàn 2–3 lượt"
                >
                  {session.wagerMode === 'one_shot' ? 'Cược 1 lượt' : 'An toàn 2–3 lượt'}
                </button>
              )}
            </div>
            {trackState.status === 'audio_missing' && (
              <span style={{ color: 'var(--color-wrong)' }} data-testid="l2-audio-missing">
                Không tải được file MP3 của câu này.
              </span>
            )}
            {trackState.autoplayBlocked && (
              <span style={{ color: 'var(--color-partial)' }} data-testid="l2-autoplay-blocked">
                Trình duyệt chặn tự phát — bấm nút Phát để nghe.
              </span>
            )}
          </div>
        )}

        {/* Play Controls Row — nút Phát dùng viền phụ (secondary outline) để giữ đúng 1 nút primary Nộp bài (D6) */}
        <div className="flex flex-wrap items-center justify-center gap-2 py-0.5 sm:py-1">
          <button
            type="button"
            disabled={session.phase !== 'playing' || normalDisabled}
            onClick={handlePlayNormal}
            data-testid="l2-play-btn"
            className="relative z-10 inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[52px] px-4 sm:px-7 rounded-full border-2 font-bold text-sm sm:text-base transition-transform active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            style={{
              backgroundColor:
                session.phase === 'playing' && !normalDisabled
                  ? 'color-mix(in srgb, var(--color-listening) 14%, var(--color-surface-2))'
                  : 'var(--color-surface-2)',
              borderColor:
                session.phase === 'playing' && !normalDisabled
                  ? 'var(--color-listening)'
                  : 'var(--color-border)',
              color:
                session.phase === 'playing' && !normalDisabled
                  ? 'var(--color-text)'
                  : 'var(--color-text-dim)',
            }}
          >
            {isPlaying ? (
              <>
                <Square className="w-4 h-4 sm:w-5 sm:h-5 fill-current" style={{ color: 'var(--color-listening)' }} />
                <span>Đang phát...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" style={{ color: 'var(--color-listening)' }} />
                <span>
                  {playsRemaining > 0
                    ? `Phát ${session.examMode ? '1' : L2_SPEED_TIERS[session.speedTierIndex]}× (R)`
                    : 'Hết lượt phát'}
                </span>
              </>
            )}
          </button>

          {session.phase === 'playing' && (
            <Button
              variant="secondary"
              size="md"
              className="min-h-[46px] sm:min-h-[44px]"
              leftIcon={<Volume2 className="w-4 h-4" />}
              disabled={slowDisabled || isPlaying}
              onClick={handlePlaySlowBeforeGrade}
              data-testid="l2-slow-play-btn"
            >
              {session.slowPlayUsed ? 'Đã dùng 0.75×' : 'Chậm 0.75× (−30%)'}
            </Button>
          )}
        </div>

        {/* Dictation input box + E1 live word-snap strip (chỉ mở khi đang gõ hoặc che < 100% để giữ fold 375x667) */}
        <div className="space-y-2">
          {session.phase === 'playing' &&
            currentItem &&
            (session.currentInput.trim().length > 0 || session.maskPercent < 100) && (
              <div
                className="flex flex-wrap items-center gap-1 p-2 rounded-[var(--radius-sm)] border text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
                data-testid="l2-word-snap-strip"
              >
                {computeLiveWordSlots(
                  currentItem.text,
                  session.currentInput,
                  session.maskPercent,
                ).map((slot) => (
                  <motion.span
                    key={`${slot.index}-${slot.snapped ? 'hit' : 'wait'}`}
                    initial={false}
                    animate={
                      !prefersReduced && slot.snapped
                        ? { scale: [1, 1.09, 1] }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.18, ease: ease.out }}
                    className="px-1.5 py-0.5 rounded-[var(--radius-sm)] border font-medium transition-colors"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      backgroundColor: slot.snapped
                        ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface))'
                        : 'var(--color-surface)',
                      borderColor: slot.snapped
                        ? 'var(--color-correct)'
                        : 'var(--color-border)',
                      color: slot.snapped
                        ? 'var(--color-correct)'
                        : 'var(--color-text-dim)',
                    }}
                  >
                    {slot.snapped
                      ? slot.target
                      : slot.revealed
                        ? slot.target
                        : slot.typedSoFar || '___'}
                  </motion.span>
                ))}
              </div>
            )}

          <label
            htmlFor="l2-dictation-input"
            className="block text-xs font-semibold"
            style={{ color: 'var(--color-text-dim)' }}
          >
            Gõ lại nguyên văn câu bạn nghe được:
          </label>
          <textarea
            id="l2-dictation-input"
            ref={inputRef}
            rows={2}
            disabled={session.phase !== 'playing'}
            value={session.currentInput}
            onChange={(e) => setSession((prev) => (prev ? setDictationInput(prev, e.target.value) : prev))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && session.phase === 'playing') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Ví dụ: The library opens at nine every morning."
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            data-testid="l2-answer-input"
            className="w-full px-3.5 py-2 sm:px-4 sm:py-3 rounded-[var(--radius-md)] border text-base leading-relaxed resize-none focus:outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          {session.phase === 'playing' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
              <span className="text-xs hidden sm:inline" style={{ color: 'var(--color-text-dim)' }}>
                Nhấn <kbd className="font-mono">Enter</kbd> để nộp và xem phân tích lỗi.
              </span>
              <Button
                variant="primary"
                skill="listening"
                className="w-full sm:w-auto min-h-[48px]"
                onClick={handleSubmit}
                data-testid="l2-submit-btn"
              >
                Nộp bài (Enter)
              </Button>
            </div>
          )}
        </div>
        </motion.div>

        {/* Graded Diff & Unified Feedback (SR-40/42/B5: mobile <640px ẩn vùng nhập cũ & gộp 1 khối phản hồi để nút Tiếp nằm trọn trong 375x667) */}
        <AnimatePresence mode="wait">
          {session.phase === 'graded' && graded && (
            <motion.div
              key={`${graded.itemId}-graded`}
              variants={feedbackMotion}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="pt-0 sm:pt-5 border-t-0 sm:border-t space-y-2 sm:space-y-3.5"
              style={{ borderColor: 'var(--color-border)' }}
              data-testid="l2-graded-panel"
            >
              {/* Banner ăn mừng mở tầng tốc độ mới trong phiên (01-GAME.md §6.3 + có thể từ chối) */}
              {session.justLeveledUpTier && !examMode && (
                <div
                  className="px-2.5 py-2 sm:p-3.5 rounded-[var(--radius-md)] border flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-listening) 14%, var(--color-surface))',
                    borderColor: 'var(--color-listening)',
                  }}
                  data-testid="l2-tier-up-banner"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    <TrendingUp className="w-4 h-4 shrink-0" style={{ color: 'var(--color-listening)' }} />
                    <span>
                      Mở tầng tốc độ mới! Tầng {session.speedTierIndex + 1} · {L2_SPEED_TIERS[session.speedTierIndex]}×
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Pill tone="correct">3 câu đúng liền</Pill>
                    <button
                      type="button"
                      onClick={() =>
                        setSession((prev) => (prev ? declineSpeedTierUp(prev) : prev))
                      }
                      data-testid="l2-decline-tier-up-btn"
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text-dim)',
                      }}
                    >
                      Giữ tốc độ cũ
                    </button>
                  </div>
                </div>
              )}

              {/* Thông báo vỡ chuỗi combo >= 3 với hiệu ứng rơi nhẹ (#7) */}
              {session.prevComboBeforeBreak >= 3 && !examMode && (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, ease: ease.out }}
                  className="text-xs px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-[var(--radius-sm)] border"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                  data-testid="l2-combo-broken"
                >
                  Vỡ chuỗi x{session.prevComboBeforeBreak} — giữ nhịp và bắt đầu chuỗi mới ở câu kế tiếp nhé!
                </motion.div>
              )}

              {/* Score header */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <motion.span
                    key={`score-${correctPulseKey}-${graded.itemId}`}
                    initial={false}
                    animate={
                      !prefersReduced && graded.effectiveScore >= 0.9
                        ? { scale: [1, 1.06, 1] }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.24, ease: ease.out }}
                    className="inline-block text-xl sm:text-2xl font-extrabold tabular-nums"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      color:
                        graded.effectiveScore >= 0.9
                          ? 'var(--color-correct)'
                          : graded.effectiveScore >= 0.7
                            ? 'var(--color-partial)'
                            : 'var(--color-wrong)',
                    }}
                    data-testid="l2-score-pct"
                  >
                    {Math.round(graded.effectiveScore * 100)}%
                  </motion.span>
                  <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    ({graded.correctWords}/{graded.totalRefWords} từ đúng)
                  </span>
                  {graded.slowPlayUsed && (
                    <Pill tone="partial">Đã trừ 30% (0.75×)</Pill>
                  )}
                  {graded.isPerfect && (
                    <Pill tone="correct" icon={<Sparkles className="w-3.5 h-3.5" />}>
                      Hoàn hảo 100%
                    </Pill>
                  )}
                </div>

                <span
                  className="text-xs font-bold tabular-nums"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: graded.xpEarned > 0 ? 'var(--color-correct)' : 'var(--color-text-dim)',
                  }}
                >
                  +{graded.xpEarned} XP
                </span>
              </div>

              {/* Staggered word-level colored diff — giới hạn chiều cao gọn trên mobile để nút Tiếp luôn trong 667px */}
              <div
                className="p-2.5 sm:p-4 max-h-[144px] sm:max-h-none overflow-y-auto rounded-[var(--radius-md)] border text-sm sm:text-base leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
                data-testid="l2-diff-view"
              >
                {graded.tokens.map((tok, idx) => (
                  <DiffTokenView
                    key={`${idx}-${tok.status}-${tok.expected ?? tok.actual ?? ''}`}
                    token={tok}
                    index={idx}
                    reducedMotion={prefersReduced}
                    highlightPartial={graded.effectiveScore >= 0.7 && graded.effectiveScore < 0.9}
                  />
                ))}
              </div>

              {/* Active error type tags + plural_s + wager outcome */}
              <div className="flex flex-wrap items-center gap-1.5">
                {!examMode && (
                  <Pill tone={graded.wagerOutcome.won ? 'correct' : 'neutral'}>
                    {graded.wagerOutcome.labelVi}
                  </Pill>
                )}
                {graded.pluralSCount > 0 && (
                  <Pill tone="wrong">Số nhiều (-s): {graded.pluralSCount}</Pill>
                )}
                {ALL_DICTATION_ERROR_TYPES.filter((t) => graded.errorCounts[t] > 0).map((t) => (
                  <Pill key={t} tone="wrong">
                    {DICTATION_ERROR_LABELS_VI[t]}: {graded.errorCounts[t]}
                  </Pill>
                ))}
              </div>

              {/* Câu sai -> chọn: Shadow (nghe-nhại 2 lần, mic tuỳ chọn) hoặc Chép lại (20-DANH-MUC-GAME.md §3.8) */}
              {graded.effectiveScore < 0.9 && currentItem && !examMode && (
                <div
                  className="p-2.5 rounded-[var(--radius-md)] border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                  data-testid="l2-wrong-remedy-chooser"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                      Sửa câu chưa đạt chuẩn (tuỳ chọn · 0 XP):
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-pressed={session.wrongRemedyChoice === 'shadow'}
                        onClick={() =>
                          setSession((prev) =>
                            prev
                              ? setL2WrongRemedyChoice(
                                  prev,
                                  prev.wrongRemedyChoice === 'shadow' ? 'none' : 'shadow',
                                )
                              : prev,
                          )
                        }
                        data-testid="l2-choose-shadow-btn"
                        className="min-h-[44px] min-w-[44px] px-2.5 rounded-full border text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor:
                            session.wrongRemedyChoice === 'shadow'
                              ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                              : 'var(--color-surface)',
                          borderColor:
                            session.wrongRemedyChoice === 'shadow'
                              ? 'var(--color-listening)'
                              : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        Nhại theo (Shadow 2×)
                      </button>
                      <button
                        type="button"
                        aria-pressed={session.wrongRemedyChoice === 'retype'}
                        onClick={() =>
                          setSession((prev) =>
                            prev
                              ? setL2WrongRemedyChoice(
                                  prev,
                                  prev.wrongRemedyChoice === 'retype' ? 'none' : 'retype',
                                )
                              : prev,
                          )
                        }
                        data-testid="l2-choose-retype-btn"
                        className="min-h-[44px] min-w-[44px] px-2.5 rounded-full border text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor:
                            session.wrongRemedyChoice === 'retype'
                              ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                              : 'var(--color-surface)',
                          borderColor:
                            session.wrongRemedyChoice === 'retype'
                              ? 'var(--color-info)'
                              : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        Chép lại chuẩn
                      </button>
                    </div>
                  </div>

                  {session.wrongRemedyChoice === 'shadow' && (
                    <ShadowPlayer
                      preset="l2-bottom-up"
                      audioUrl={currentItem.audio}
                      referenceText={currentItem.text}
                      modelDurationSec={estimateDurationSec(currentItem)}
                      compact={true}
                    />
                  )}

                  {session.wrongRemedyChoice === 'retype' && (
                    <div className="space-y-2" data-testid="l2-retype-panel">
                      <input
                        type="text"
                        value={retypeInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRetypeInput(val);
                          setRetypeFeedback(
                            val.trim() ? evaluateRetypeFix(currentItem.text, val) : null,
                          );
                        }}
                        placeholder="Chép lại đúng nguyên văn câu chuẩn..."
                        data-testid="l2-retype-input"
                        className="w-full min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-sm"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderColor: retypeFeedback?.passed
                            ? 'var(--color-correct)'
                            : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      />
                      {retypeFeedback && (
                        <p
                          className="text-xs font-semibold"
                          style={{
                            color: retypeFeedback.passed
                              ? 'var(--color-correct)'
                              : 'var(--color-text-dim)',
                          }}
                          data-testid="l2-retype-feedback"
                        >
                          {retypeFeedback.passed
                            ? 'Chuẩn 100%! Đã khoá đúng chính tả câu này.'
                            : `Độ khớp hiện tại: ${retypeFeedback.accuracyPct}% — tiếp tục hoàn thiện câu chuẩn.`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Khối phản hồi & Điểm nghe khó hợp nhất (không lặp đáp án chuẩn đã có ở l2-diff-view, không hack ẩn nút) */}
              {(() => {
                const statusTone =
                  graded.effectiveScore >= 0.9
                    ? 'var(--color-correct)'
                    : graded.effectiveScore >= 0.7
                      ? 'var(--color-partial)'
                      : 'var(--color-wrong)';
                const StatusIcon =
                  graded.effectiveScore >= 0.9
                    ? CheckCircle2
                    : graded.effectiveScore >= 0.7
                      ? AlertTriangle
                      : XCircle;
                const statusTitle = graded.isPerfect
                  ? 'Chính xác tuyệt đối!'
                  : graded.effectiveScore >= 0.9
                    ? 'Rất tốt — vượt ngưỡng 90%!'
                    : graded.effectiveScore >= 0.7
                      ? 'Gần đúng — xem lại các từ gạch chân'
                      : 'Cần nghe kỹ lại đoạn này';
                const firstTip = graded.focusTips[0];
                return (
                  <div
                    role="region"
                    aria-live="polite"
                    aria-label="Phản hồi kết quả"
                    className="p-2.5 sm:p-4 rounded-[var(--radius-md)] border space-y-1.5 sm:space-y-2.5"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: statusTone,
                      borderTopWidth: '3px',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <StatusIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" style={{ color: statusTone }} />
                      <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                        {statusTitle}
                      </h3>
                    </div>

                    {firstTip ? (
                      <div
                        className="p-2 sm:p-3 rounded-[var(--radius-sm)] border space-y-0.5 sm:space-y-1"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface-2))',
                          borderColor: 'color-mix(in srgb, var(--color-listening) 35%, var(--color-border))',
                        }}
                        data-testid="l2-focus-tips"
                      >
                        <div
                          className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                          style={{ color: 'var(--color-listening)' }}
                        >
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          <span>Điểm nghe khó</span>
                          {firstTip.ipaConnected && (
                            <span
                              className="normal-case font-semibold ml-1 truncate"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {firstTip.ipaConnected}
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-snug sm:leading-relaxed" style={{ color: 'var(--color-text)' }}>
                          {firstTip.tipVi}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm leading-snug" style={{ color: 'var(--color-text-dim)' }}>
                        {graded.isPerfect
                          ? 'Bạn đã bắt trọn từng âm cuối, âm yếu và chính tả của câu này.'
                          : 'Lần sau để ý: Nghe lại 0.75× và chú ý âm cuối (-s/-ed) cùng các từ nối âm.'}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Post-grade actions — 1 hàng gọn nằm trọn trong 375×667 (bottom <= 667px, SR-40/42) */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px] sm:px-4 whitespace-nowrap"
                  leftIcon={isPlaying ? <Square className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  onClick={handleReplaySlowAfterGrade}
                  data-testid="l2-replay-slow-btn"
                >
                  {isPlaying ? 'Dừng phát' : '0.75× đoạn này'}
                </Button>

                <Button
                  variant="primary"
                  skill="listening"
                  size="sm"
                  className="min-h-[44px] sm:px-4 whitespace-nowrap"
                  rightIcon={
                    session.currentIndex + 1 >= session.items.length ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )
                  }
                  onClick={handleAdvance}
                  data-testid="l2-next-btn"
                >
                  {session.currentIndex + 1 >= session.items.length ? (
                    <>
                      <span className="sm:hidden">Tổng kết</span>
                      <span className="hidden sm:inline">Xem tổng kết (Enter)</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">Câu tiếp theo</span>
                      <span className="hidden sm:inline">Câu tiếp theo (Enter)</span>
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
      </div>
    </div>
  );
};

export default L2DictationLadder;
