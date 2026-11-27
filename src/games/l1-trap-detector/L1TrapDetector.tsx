import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  Headphones,
  Map as MapIcon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import {
  createIdleTrackState,
  createTrackPlayer,
  formatTrackTime,
  type PlaybackRate,
  type TrackPlayerController,
  type TrackPlayerState,
} from '../../core/audio/trackPlayer';
import { playSfx, sfxEngine } from '../../core/audio/sfx';
import { emit, haptic, numberPop, screenPunch, useFxTier } from '../../design/fx';
import { appNavigate } from '../../app/hashRouter';
import { formatBandLabel } from '../../core/adaptive/sessionLevel';
import { registerProgressSaver } from '../../core/adaptive/progressSaver';
import { resolveAssetUrl } from '../../core/content/loaders';
import type {
  ListeningEpisode,
  ListeningQuestionGroup,
} from '../../core/content/schemas';
import { DAILY_MASTERY_XP_CAP, readDailyMasteryXpEarnedInDb } from '../../core/gamification/xp';
import { db } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import {
  AnswerInput,
  Button,
  Card,
  ChoiceButton,
  LiveCard,
  MapView,
  Mascot,
  Modal,
  Pill,
  QuestionNav,
  RecapScreen,
  Timer,
  TrackPlayer,
  Waveform,
  type AssignedMapSlotInfo,
  type QuestionNavItem,
  type RecapMistakeItem,
  type WaveformMarker,
} from '../../design/components';
import { emitProfileUpdated, useCharms } from '../_shared/charms';
import { ExplanationV2Card } from '../_shared/ExplanationV2Card';
import { HarvestSheet } from '../_shared/HarvestSheet';
import { PostMortem } from '../_shared/PostMortem';
import { SafeRedo } from '../_shared/SafeRedo';
import type { GameProps } from '../registry';
import {
  ALL_LISTENING_TRAPS,
  L1_RETRY_MAX_QUESTIONS,
  LISTENING_TRAP_LABELS_VI,
  PREDICTION_OPTIONS,
  buildL1BonusLabel,
  buildL1HarvestCandidates,
  buildL1MascotSay,
  buildL1PostMortemItems,
  buildL1ProgressPayload,
  buildL1SafeRedoItems,
  buildL1SessionSavePayload,
  buildL1UserItems,
  buildL1WinStatement,
  canSubmitNow,
  computeL1MasteryXpAward,
  createL1RetrySession,
  createL1Session,
  extractQuestionOptions,
  finishAudioListening,
  finishDebrief,
  flattenEpisodeQuestions,
  getActiveSignpostQid,
  getL1DifficultyConfig,
  getQuestionParaphraseChoices,
  getSelectedMultiKeys,
  isPairedMcqMultiGroup,
  resolveScriptTimings,
  setAnswer,
  setCurrentQid,
  setParaphrasePrediction,
  setPrediction,
  startListeningPhase,
  submitAndGrade,
  submitTrapLabel,
  toggleFlag,
  toggleMcqMultiChoice,
  type ExtendedListeningTrap,
  type GradedListeningQuestion,
  type L1Mode,
  type L1SessionState,
} from './engine';
import {
  hasRealScriptTimings,
  loadL1V2ExtMap,
  loadListeningCatalog,
  loadListeningEpisode,
  type EpisodeCatalogItem,
  type L1EpisodeV2Ext,
} from './listeningLoader';
import { ReverseListeningFlow } from './ReverseListeningFlow';

const KV_EXAM_DONE_KEY = 'l1.examDoneEpisodeIds';

const PART_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Part 1 · Hội thoại đời sống',
  2: 'Part 2 · Độc thoại hướng dẫn',
  3: 'Part 3 · Thảo luận học thuật',
  4: 'Part 4 · Bài giảng học thuật',
};

const ERROR_CATEGORY_LABELS: Record<string, string> = {
  no_answer: 'Bỏ trống',
  word_limit: 'Vượt giới hạn từ',
  spelling: 'Sai chính tả',
  plural: 'Lỗi số nhiều (-s)',
  wrong_content: 'Sai nội dung',
};

function formatErrorBadge(cat: string): string {
  if (cat.startsWith('trap:')) {
    const key = cat.slice(5) as ExtendedListeningTrap;
    return `Bẫy: ${LISTENING_TRAP_LABELS_VI[key] ?? key}`;
  }
  return ERROR_CATEGORY_LABELS[cat] ?? cat;
}

function getTrapChoiceChips(graded: GradedListeningQuestion): ExtendedListeningTrap[] {
  const set = new Set<ExtendedListeningTrap>();
  for (const t of graded.trapTypes) {
    set.add(t);
  }
  const common: ExtendedListeningTrap[] = [
    'self_correction',
    'distractor_number',
    'changed_plan',
    'time_marker',
    'agreement_two_speakers',
    'option_mentioned_rejected',
    'negation_shift',
    'map_direction',
    'plural_singular',
    'synonym_paraphrase',
    'double_letter',
  ];
  for (const c of common) {
    if (set.size >= 4) break;
    set.add(c);
  }
  return Array.from(set).sort((a, b) => ALL_LISTENING_TRAPS.indexOf(a) - ALL_LISTENING_TRAPS.indexOf(b));
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * L1-14 / REVIEW-A #7: Tô sáng trực tiếp (<mark>) từ khoá đáp án (xanh) và bẫy/decoy (đỏ gạch nhẹ)
 * ngay trong dòng lời thoại bài nghe thay vì chỉ tô nền cả câu.
 */
function renderHighlightedTranscriptLine(
  text: string,
  answerTerms: readonly string[],
  decoyTerms: readonly string[],
): React.ReactNode {
  const cleanTerms = (list: readonly string[]): string[] => {
    const out = new Set<string>();
    for (const raw of list) {
      const t = raw.trim();
      if (t.length < 2) continue;
      out.add(t);
      // L1-14: hỗ trợ tô sáng tên riêng đánh vần có gạch nối trong lời thoại (vd Bramwell -> B-R-A-M-W-E-L-L)
      if (/^[A-Za-z]{3,}$/.test(t)) {
        out.add(t.split('').join('-'));
      }
    }
    return Array.from(out);
  };

  const answers = cleanTerms(answerTerms);
  const decoys = cleanTerms(decoyTerms);
  if (answers.length === 0 && decoys.length === 0) return text;

  const entries: Array<{ term: string; kind: 'answer' | 'decoy' }> = [
    ...answers.map((term) => ({ term, kind: 'answer' as const })),
    ...decoys.map((term) => ({ term, kind: 'decoy' as const })),
  ].sort((a, b) => b.term.length - a.term.length);

  const pattern = entries.map((e) => escapeRegex(e.term)).join('|');
  if (!pattern) return text;

  const regex = new RegExp(`(${pattern})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;

  const answerLower = new Set(answers.map((a) => a.toLowerCase()));
  const decoyLower = new Set(decoys.map((d) => d.toLowerCase()));

  return parts.map((part, idx) => {
    const low = part.toLowerCase();
    if (answerLower.has(low)) {
      return (
        <mark
          key={`ans-${idx}`}
          className="px-1 rounded font-semibold"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 28%, transparent)',
            color: 'var(--color-text)',
          }}
        >
          {part}
        </mark>
      );
    }
    if (decoyLower.has(low)) {
      return (
        <mark
          key={`dec-${idx}`}
          className="px-1 rounded font-semibold line-through"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-wrong) 24%, transparent)',
            color: 'var(--color-text)',
          }}
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>;
  });
}

export const L1TrapDetector: React.FC<GameProps> = ({
  mode: initialMode,
  level: initialLevel,
  onExit,
  nextTask,
  onNextTask,
  onExamModeChange,
}) => {
  const [catalog, setCatalog] = useState<EpisodeCatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loadingEpisode, setLoadingEpisode] = useState(false);
  const [episodeError, setEpisodeError] = useState<string | null>(null);
  const [lastTriedItem, setLastTriedItem] = useState<EpisodeCatalogItem | null>(null);
  const [examDoneIds, setExamDoneIds] = useState<string[]>([]);

  const [partFilter, setPartFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<L1Mode>(
    initialMode === 'exam' ? 'exam' : 'training',
  );
  const [reverseToggle, setReverseToggle] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const qIdx = window.location.hash.indexOf('?');
    if (qIdx < 0) return false;
    return new URLSearchParams(window.location.hash.slice(qIdx + 1)).get('reverse') === '1';
  });
  const [reverseEpisode, setReverseEpisode] = useState<{
    episode: ListeningEpisode;
    v2Ext: L1EpisodeV2Ext | null;
  } | null>(null);
  const [safeRedoOpen, setSafeRedoOpen] = useState(false);
  const [harvestOpen, setHarvestOpen] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<number>(
    Math.max(1, Math.min(10, Math.round(initialLevel || 3))),
  );

  // Đồng bộ khi props mode / level thay đổi từ PlayScreen (B4)
  useEffect(() => {
    setSelectedMode(initialMode === 'exam' ? 'exam' : 'training');
  }, [initialMode]);
  useEffect(() => {
    if (typeof initialLevel === 'number' && Number.isFinite(initialLevel) && initialLevel >= 1) {
      setSelectedLevel(Math.max(1, Math.min(10, Math.round(initialLevel))));
    }
  }, [initialLevel]);

  const [session, setSession] = useState<L1SessionState | null>(null);
  const sessionRef = useRef<L1SessionState | null>(null);
  sessionRef.current = session;

  const [previewRemaining, setPreviewRemaining] = useState(30);
  const [reviewRemaining, setReviewRemaining] = useState(30);
  const [showConfirmEarlyModal, setShowConfirmEarlyModal] = useState(false);
  const [showConfirmExitExamModal, setShowConfirmExitExamModal] = useState(false);
  const [tabHiddenWarning, setTabHiddenWarning] = useState(false);
  const [debriefFilter, setDebriefFilter] = useState<'all' | 'wrong'>('wrong');
  const [activeDebriefQid, setActiveDebriefQid] = useState<string | null>(null);
  const [showMobileDebriefPlayer, setShowMobileDebriefPlayer] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const savedOnceRef = useRef(false);
  const attemptIdRef = useRef<number | null>(null);
  const debriefCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);

  const examModeActive = session ? session.mode === 'exam' : selectedMode === 'exam';
  useEffect(() => {
    onExamModeChange?.(examModeActive);
    return () => onExamModeChange?.(false);
  }, [examModeActive, onExamModeChange]);
  const fx = useFxTier({ examMode: examModeActive });
  const charms = useCharms({ gameId: 'l1', examMode: examModeActive });
  const charmsRef = useRef(charms);
  charmsRef.current = charms;

  const [persistedMasteryXp, setPersistedMasteryXp] = useState(0);
  const [persistedCharmTriggers, setPersistedCharmTriggers] = useState<
    ReturnType<typeof charms.evaluateSession>['triggered']
  >([]);

  const evaluateL1Charms = useCallback((target: L1SessionState, baseMasteryXp: number) => {
    const isL1Exam = target.mode === 'exam';
    const baseXp = isL1Exam || target.isRetry ? 0 : baseMasteryXp;
    const sharpEarHits = Object.values(target.selfTrapLabels).filter((r) => r.matched).length;
    const noHintsOrSkips =
      target.results.length > 0 &&
      target.results.every((r) => Boolean(r.userAnswer && r.userAnswer.trim()));
    return charmsRef.current.evaluateSession(
      {
        baseSessionXp: baseXp,
        hasValidCorrectWork: target.correctCount > 0 && baseXp > 0,
        noHintsOrSkips,
        sharpEarHits,
      },
      { isRetry: target.isRetry },
    );
  }, []);

  // TrackPlayer controller
  const playerRef = useRef<TrackPlayerController | null>(null);
  const [trackState, setTrackState] = useState<TrackPlayerState>(createIdleTrackState);
  const trackStateRef = useRef<TrackPlayerState>(trackState);
  trackStateRef.current = trackState;

  useEffect(() => {
    const controller = createTrackPlayer({ initialRate: 1, initialVolume: 1 });
    playerRef.current = controller;
    const unsubState = controller.onStateChange((st) => {
      setTrackState(st);
    });
    const unsubTime = controller.onTime((currentTime, duration) => {
      setTrackState((prev) => ({ ...prev, currentTime, duration }));
    });
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
      unsubState();
      unsubTime();
      controller.destroy();
      playerRef.current = null;
      sfxEngine.setBlocked(false);
      sfxEngine.setExamMode(false);
    };
  }, []);

  // Load episode catalog (chỉ bài có file MP3 thật — L1-01) và danh sách đã làm Exam (L1-09)
  const reloadCatalog = useCallback(() => {
    setLoadingCatalog(true);
    setCatalogError(null);
    loadListeningCatalog()
      .then((items) => {
        setCatalog(items);
        setLoadingCatalog(false);
      })
      .catch(() => {
        setCatalog([]);
        setCatalogError('Không tải được danh sách bài nghe. Kiểm tra kết nối và thử lại.');
        setLoadingCatalog(false);
      });
  }, []);

  useEffect(() => {
    reloadCatalog();
    db.kv
      .get(KV_EXAM_DONE_KEY)
      .then((row) => {
        if (row && Array.isArray(row.value)) {
          setExamDoneIds(row.value.filter((x): x is string => typeof x === 'string'));
        }
      })
      .catch(() => undefined);
  }, [reloadCatalog]);

  // Block SFX while audio is playing & set exam mode SFX rules
  useEffect(() => {
    const isExam = session?.mode === 'exam' && session.phase !== 'debrief' && session.phase !== 'recap';
    sfxEngine.setExamMode(isExam);
    sfxEngine.setBlocked(trackState.status === 'playing');
    return () => {
      sfxEngine.setBlocked(false);
    };
  }, [session?.mode, session?.phase, trackState.status]);

  // Exam mode tab visibility warning (L1-TRAP-DETECTOR.md §11)
  useEffect(() => {
    if (!session || session.mode !== 'exam' || session.phase !== 'listening') return;
    const onVisibility = () => {
      if (document.hidden) {
        setTabHiddenWarning(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [session]);

  // Lưu tiến độ từng lượt (TU-02) và đăng ký progressSaver cho nút Thoát của PlayScreen (F1)
  const flushProgress = useCallback(async () => {
    const cur = sessionRef.current;
    if (!cur || cur.phase === 'recap' || cur.phase === 'preview') return;
    const answeredCount = Object.values(cur.answers).filter((v) => v.trim().length > 0).length;
    if (answeredCount === 0 && cur.results.length === 0) return;
    try {
      const payload = buildL1ProgressPayload(cur);
      payload.attempt.xp = 0;
      const res = await attemptRepo.saveProgress({
        attemptId: attemptIdRef.current ?? undefined,
        ...payload,
      });
      attemptIdRef.current = res.attemptId;
    } catch {
      // Best-effort persistence
    }
  }, []);

  useEffect(() => {
    if (!session || session.phase === 'recap') return;
    return registerProgressSaver(() => flushProgress());
  }, [session?.episode.id, session?.phase, flushProgress]);

  useEffect(() => {
    if (!session || session.phase === 'preview' || session.phase === 'recap') return;
    const timer = window.setTimeout(() => {
      void flushProgress();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [session?.answers, session?.results, session?.selfTrapLabels, session?.phase, flushProgress]);

  // SR-42 / B5: đặt lại cuộn đầu trang khi chuyển bài hoặc chuyển pha (picker -> preview -> listening -> review -> debrief -> recap)
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [session?.episode.id, session?.phase]);

  const startEpisode = useCallback(
    async (item: EpisodeCatalogItem) => {
      // Mở khoá audio theo thao tác chạm (TU-03 Safari iOS)
      playerRef.current?.unlock();
      sfxEngine.unlock();

      setLoadingEpisode(true);
      setEpisodeError(null);
      setLastTriedItem(item);
      savedOnceRef.current = false;
      attemptIdRef.current = null;
      setTabHiddenWarning(false);
      try {
        const [ep, v2ExtMap] = await Promise.all([
          loadListeningEpisode(item),
          loadL1V2ExtMap().catch(() => ({} as Record<string, L1EpisodeV2Ext>)),
        ]);
        if (!hasRealScriptTimings(ep)) {
          setEpisodeError('Bài nghe này chưa có mốc thời gian âm thanh thật nên tạm khóa.');
          return;
        }
        const epV2Ext = v2ExtMap[ep.id] ?? null;

        if (reverseToggle && selectedMode !== 'exam') {
          setReverseEpisode({ episode: ep, v2Ext: epV2Ext });
          return;
        }

        const alreadyDoneExam = selectedMode === 'exam' && examDoneIds.includes(ep.id);
        const nextSession = createL1Session(ep, {
          mode: selectedMode,
          level: selectedLevel,
          alreadyDoneExam,
          v2Ext: epV2Ext,
        });
        setSafeRedoOpen(false);
        setHarvestOpen(false);
        setSession(nextSession);
        setPreviewRemaining(nextSession.config.previewSec);
        setReviewRemaining(nextSession.config.reviewSec);

        const player = playerRef.current;
        if (player) {
          player.load(ep.audio.path, {
            durationHintSec: ep.audio.durationSec,
            examLocked: nextSession.config.examLocked,
          });
          if (!nextSession.config.examLocked) {
            player.setRate(nextSession.config.defaultRate);
          }
        }
      } catch {
        setEpisodeError(`Không tải được bài "${item.title}". Hãy thử lại.`);
      } finally {
        setLoadingEpisode(false);
      }
    },
    [selectedLevel, selectedMode, examDoneIds, reverseToggle],
  );

  const handleBeginListening = useCallback(() => {
    const cur = sessionRef.current;
    const ts = trackStateRef.current;
    if (!cur || cur.phase !== 'preview') return;
    // L1-01 / L1-10: không bắt đầu khi thiếu MP3 hoặc Exam chưa tải xong audio (ready)
    if (ts.status === 'audio_missing' || ts.simulatedMode) return;
    if (cur.mode === 'exam' && ts.status !== 'ready') return;

    playerRef.current?.unlock();
    sfxEngine.unlock();

    const next = startListeningPhase(cur).state;
    setSession(next);
    void playerRef.current?.play();
  }, []);

  // Preview 30s countdown
  useEffect(() => {
    if (!session || session.phase !== 'preview') return;
    const id = window.setInterval(() => {
      setPreviewRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const ts = trackStateRef.current;
          const cur = sessionRef.current;
          // L1-10: chỉ tự chạy khi audio đã sẵn sàng; nếu Exam còn đang loading hoặc thiếu file thì giữ ở preview
          if (
            cur &&
            ts.status === 'ready' &&
            !ts.simulatedMode
          ) {
            handleBeginListening();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.phase, handleBeginListening]);

  // Detect audio end -> transition to Exam 30s review
  useEffect(() => {
    if (!session || session.phase !== 'listening') return;
    if (trackState.status === 'ended' && session.config.reviewSec > 0) {
      setReviewRemaining(session.config.reviewSec);
      setSession((prev) => (prev ? finishAudioListening(prev).state : prev));
    }
  }, [trackState.status, session?.phase, session?.config.reviewSec]);

  const handleGradeAndEnterDebrief = useCallback(() => {
    playerRef.current?.pause();
    playerRef.current?.setExamLocked(false);
    sfxEngine.setBlocked(false);
    setShowConfirmEarlyModal(false);

    // L1-17: tính trạng thái chấm điểm ngoài updater của setSession để không chạy lặp side-effect
    const cur = sessionRef.current;
    if (!cur) return;
    const { state: graded } = submitAndGrade(cur);
    const firstWrong = graded.results.find((r) => !r.correct);
    setSession(graded);
    setDebriefFilter(firstWrong ? 'wrong' : 'all');
    setActiveDebriefQid(firstWrong?.qid ?? graded.results[0]?.qid ?? null);
    if (graded.mode === 'training') {
      playSfx(graded.correctCount >= Math.ceil(graded.totalQuestions * 0.7) ? 'correct' : 'flip', {
        examMode: false,
      });
    }
  }, []);

  // Exam Review 30s countdown -> auto-grade when 0
  useEffect(() => {
    if (!session || session.phase !== 'review') return;
    const id = window.setInterval(() => {
      setReviewRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          playSfx('countdownEnd', { examMode: true });
          handleGradeAndEnterDebrief();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.phase, handleGradeAndEnterDebrief]);

  const handleRequestSubmit = useCallback(() => {
    if (!session) return;
    const audioEnded = trackState.status === 'ended';
    const check = canSubmitNow(session, audioEnded, reviewRemaining);
    if (!check.allowed) return;
    if (check.needsConfirmation) {
      setShowConfirmEarlyModal(true);
      return;
    }
    handleGradeAndEnterDebrief();
  }, [session, trackState.status, reviewRemaining, handleGradeAndEnterDebrief]);

  const handleFinishDebrief = useCallback(async () => {
    if (!session || session.phase !== 'debrief') return;
    playerRef.current?.pause();
    const endedAt = Date.now();
    const { state: recapState } = finishDebrief(session, endedAt);
    setSession(recapState);
    // RecapScreen đã phát 'sessionDone' ở cuối nhịp đếm Balatro khi xpEarned > 0; chỉ phát khi 0 XP và không ở Exam
    if (recapState.totalXp === 0 && recapState.mode !== 'exam') {
      playSfx('sessionDone', { examMode: false });
    }

    if (!savedOnceRef.current) {
      savedOnceRef.current = true;
      setSavingSession(true);
      try {
        const saveOpts = {
          simulatedMode: trackStateRef.current.simulatedMode,
          audioMissing: trackStateRef.current.status === 'audio_missing',
        };
        const payload = buildL1SessionSavePayload(recapState, endedAt, saveOpts);
        const clearedRow = await db.kv.get('l1_tier3_cleared_ids').catch(() => undefined);
        const clearedIds = Array.isArray(clearedRow?.value)
          ? (clearedRow.value as string[])
          : [];
        const episodeId = recapState.episode.id;
        const alreadyClearedEpisode = clearedIds.includes(episodeId);
        const { earned: dailyBefore } = await readDailyMasteryXpEarnedInDb(db, endedAt);
        const masteryAward = computeL1MasteryXpAward(recapState, dailyBefore, {
          alreadyClearedEpisode,
        });
        const baseMasteryXp =
          recapState.mode === 'exam' || recapState.isRetry ? 0 : masteryAward.awardedXp;
        const charmEval = evaluateL1Charms(recapState, baseMasteryXp);
        const remainingAfterBase = Math.max(
          0,
          DAILY_MASTERY_XP_CAP - dailyBefore - baseMasteryXp,
        );
        const cappedCharmBonus =
          baseMasteryXp > 0 && recapState.mode !== 'exam' && !recapState.isRetry
            ? Math.min(charmEval.bonusXp, remainingAfterBase)
            : 0;
        const finalMasteryXp = baseMasteryXp + cappedCharmBonus;
        payload.attempt.xp = finalMasteryXp;
        if (
          baseMasteryXp > 0 &&
          !alreadyClearedEpisode &&
          recapState.mode !== 'exam' &&
          !recapState.isRetry
        ) {
          await db.kv
            .put({
              key: 'l1_tier3_cleared_ids',
              value: Array.from(new Set([...clearedIds, episodeId])),
            })
            .catch(() => undefined);
        }
        setPersistedMasteryXp(finalMasteryXp);
        setPersistedCharmTriggers(baseMasteryXp > 0 ? charmEval.triggered : []);
        if (attemptIdRef.current !== null) {
          await attemptRepo.finalize(attemptIdRef.current, payload);
        } else {
          const saved = await attemptRepo.saveSession(payload);
          attemptIdRef.current = saved.attemptId;
        }
        if (recapState.mode !== 'exam' && !recapState.isRetry) {
          emitProfileUpdated();
        }

        // B6 / PP-11 / G4: Producer ghi userItems + thẻ SRS (bảo toàn lịch FSRS cũ; bỏ qua ở phiên Retry)
        if (!recapState.isRetry) {
          const userItemDrafts = buildL1UserItems(recapState, saveOpts);
          for (const draft of userItemDrafts) {
            await userItemRepo.upsertWithCard(draft.item, draft.cardFace, {
              now: new Date(endedAt),
              cardSource: 'listening_trap',
            });
          }
        }

        // L1-09: đánh dấu episode đã hoàn thành Exam để lần 2 không tính band nữa
        if (payload.bandEvidence && payload.bandEvidence.length > 0) {
          const nextDone = Array.from(new Set([...examDoneIds, recapState.episode.id]));
          await db.kv.put({ key: KV_EXAM_DONE_KEY, value: nextDone });
          setExamDoneIds(nextDone);
        }
      } catch {
        // Persist best-effort even if IndexedDB is unavailable in restricted browser mode
      } finally {
        setSavingSession(false);
      }
    }
  }, [session, examDoneIds]);

  const handleReplaySegment = useCallback(
    (startSec: number, endSec: number, label: string) => {
      const player = playerRef.current;
      if (!player) return;
      player.setExamLocked(false);
      void player.playSegment(startSec, endSec, label);
    },
    [],
  );

  // Derived data for active session
  const flatQuestions = useMemo(
    () => (session ? flattenEpisodeQuestions(session.episode) : []),
    [session],
  );

  const lineTimings = useMemo(
    () => (session ? resolveScriptTimings(session.episode) : {}),
    [session],
  );

  const activeSignpostQid = useMemo(
    () => (session ? getActiveSignpostQid(session, trackState.currentTime) : null),
    [session, trackState.currentTime],
  );

  const navItems: QuestionNavItem[] = useMemo(() => {
    if (!session) return [];
    const resultMap = new Map(session.results.map((r) => [r.qid, r]));
    return flatQuestions.map(({ question }) => {
      const ans = (session.answers[question.qid] ?? '').trim();
      const graded = resultMap.get(question.qid);
      return {
        qid: question.qid,
        number: question.number,
        answered: ans.length > 0,
        flagged: session.flaggedQids.includes(question.qid),
        result: graded ? (graded.correct ? 'correct' : 'wrong') : null,
      };
    });
  }, [session, flatQuestions]);

  const waveformMarkers: WaveformMarker[] = useMemo(() => {
    if (!session || session.phase !== 'debrief') return [];
    const out: WaveformMarker[] = [];
    for (const r of session.results) {
      out.push({
        id: `ev-${r.qid}`,
        kind: 'evidence',
        startSec: r.evidence.start,
        endSec: r.evidence.end,
        label: `Q${r.number} Đáp án (${r.acceptedAnswers[0] ?? ''})`,
        qid: r.qid,
      });
      if (r.primaryTrapClip) {
        out.push({
          id: `tr-${r.qid}`,
          kind: 'trap',
          startSec: r.primaryTrapClip.start,
          endSec: r.primaryTrapClip.end,
          label: `Q${r.number} Bẫy ${r.primaryTrap ?? ''}`,
          qid: r.qid,
        });
      }
    }
    return out;
  }, [session]);

  const filteredCatalog = useMemo(() => {
    if (partFilter === 'all') return catalog;
    return catalog.filter((ep) => ep.part === partFilter);
  }, [catalog, partFilter]);

  // ---------------------------------------------------------------------------
  // VIEW R: NGHE NGƯỢC 5 BƯỚC (20-DANH-MUC-GAME.md §3.19)
  // ---------------------------------------------------------------------------
  if (reverseEpisode) {
    return (
      <ReverseListeningFlow
        episode={reverseEpisode.episode}
        v2Ext={reverseEpisode.v2Ext}
        onExit={() => setReverseEpisode(null)}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 0: SẢNH KHỞI CHẠY & CHỌN BÀI NGHE (L1 LAUNCH LOBBY)
  // ---------------------------------------------------------------------------
  if (!session) {
    const featuredEpisode =
      filteredCatalog.find((ep) => ep.id === selectedEpisodeId) ??
      filteredCatalog[0] ??
      null;
    const allowLobbyMotion = !examModeActive && fx.tier !== 'reduced';
    const bandLabel = formatBandLabel(selectedLevel);

    const lobbyHighlights = [
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/compass.webp'),
        title: 'Đoán loại từ',
        sub: 'Điểm phán đoán phiên',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/shield.webp'),
        title: 'Gắn nhãn bẫy',
        sub: '+50 Mastery XP chuẩn nấc 3',
      },
      {
        icon: resolveAssetUrl('assets/icons/fluent/ui/clock.webp'),
        title: 'Tua đúng đoạn',
        sub: 'Sóng xanh / đỏ',
      },
    ];

    return (
      <div
        className="max-w-5xl mx-auto px-3 sm:px-4 py-2 sm:py-5 space-y-2.5 sm:space-y-5"
        data-testid="l1-episode-picker"
        data-mascot-ok="true"
      >
        <style>{`
          @keyframes l1-lobby-float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-4px); }
          }
          .l1-lobby-emblem {
            animation: l1-lobby-float 2.6s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .l1-lobby-emblem { animation: none !important; }
          }
          [data-reduced-motion="true"] .l1-lobby-emblem {
            animation: none !important;
          }
        `}</style>

        {/* Top bar: ẩn Quay lại trùng trên < sm vì AppShell đã có nút ✕ (REVIEW-A #6) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="hidden sm:block shrink-0">
            <Button
              variant="ghost"
              size="md"
              className="min-h-[44px] whitespace-nowrap"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => onExit()}
            >
              Quay lại
            </Button>
          </div>

          <div
            className="inline-flex items-center rounded-[var(--radius-md)] border p-1 gap-1"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
            role="group"
            aria-label="Chế độ luyện nghe"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedMode('training');
                if (typeof window !== 'undefined' && window.location.hash.includes('/play/l1')) {
                  const qIdx = window.location.hash.indexOf('?');
                  const params = new URLSearchParams(qIdx >= 0 ? window.location.hash.slice(qIdx + 1) : '');
                  params.delete('mode');
                  const qs = params.toString();
                  appNavigate(qs ? `/play/l1?${qs}` : '/play/l1', { replace: true });
                }
              }}
              aria-pressed={selectedMode === 'training'}
              data-testid="l1-mode-training"
              className="min-h-[44px] px-2.5 sm:px-3.5 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5"
              style={{
                backgroundColor:
                  selectedMode === 'training'
                    ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                    : 'transparent',
                border:
                  selectedMode === 'training'
                    ? '2px solid var(--color-listening)'
                    : '1px solid transparent',
                color: selectedMode === 'training' ? 'var(--color-text)' : 'var(--color-text-dim)',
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
              onClick={() => {
                setSelectedMode('exam');
                if (typeof window !== 'undefined' && window.location.hash.includes('/play/l1')) {
                  const qIdx = window.location.hash.indexOf('?');
                  const params = new URLSearchParams(qIdx >= 0 ? window.location.hash.slice(qIdx + 1) : '');
                  params.set('mode', 'exam');
                  appNavigate(`/play/l1?${params.toString()}`, { replace: true });
                }
              }}
              aria-pressed={selectedMode === 'exam'}
              data-testid="l1-mode-exam"
              className="min-h-[44px] px-2.5 sm:px-3.5 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5"
              style={{
                backgroundColor:
                  selectedMode === 'exam'
                    ? 'color-mix(in srgb, var(--color-text) 14%, var(--color-surface))'
                    : 'transparent',
                border:
                  selectedMode === 'exam'
                    ? '2px solid var(--color-text)'
                    : '1px solid transparent',
                color: selectedMode === 'exam' ? 'var(--color-text)' : 'var(--color-text-dim)',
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
              <span>Thi thử (Band)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !reverseToggle;
                setSelectedMode('training');
                setReverseToggle(next);
                if (typeof window !== 'undefined' && window.location.hash.includes('/play/l1')) {
                  const qIdx = window.location.hash.indexOf('?');
                  const params = new URLSearchParams(
                    qIdx >= 0 ? window.location.hash.slice(qIdx + 1) : '',
                  );
                  params.delete('mode');
                  if (next) params.set('reverse', '1');
                  else params.delete('reverse');
                  const qs = params.toString();
                  appNavigate(qs ? `/play/l1?${qs}` : '/play/l1', { replace: true });
                }
              }}
              aria-pressed={reverseToggle && selectedMode !== 'exam'}
              data-testid="l1-mode-reverse"
              className="min-h-[44px] px-2.5 sm:px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold cursor-pointer transition-colors inline-flex items-center gap-1"
              style={{
                backgroundColor:
                  reverseToggle && selectedMode !== 'exam'
                    ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface))'
                    : 'transparent',
                border:
                  reverseToggle && selectedMode !== 'exam'
                    ? '2px solid var(--color-info)'
                    : '1px solid transparent',
                color:
                  reverseToggle && selectedMode !== 'exam'
                    ? 'var(--color-text)'
                    : 'var(--color-text-dim)',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ngược</span>
            </button>
          </div>
        </div>

        {/* Hero LiveCard Sảnh Khởi Chạy L1 (tắt breathing trên khung chứa nút CTA để nút đứng yên khi bấm) */}
        <LiveCard
          skill={selectedMode === 'exam' ? 'exam' : 'listening'}
          breathing={false}
          tilt={allowLobbyMotion}
          examMode={examModeActive}
          className="p-3 sm:p-6 space-y-2.5 sm:space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
            <div className="space-y-2 sm:space-y-3 min-w-0 flex-1">
              <div className="flex items-start gap-3">
                <div
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-[var(--radius-lg)] border-2 flex items-center justify-center shrink-0 ${
                    allowLobbyMotion ? 'l1-lobby-emblem' : ''
                  }`}
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-listening) 24%, var(--color-surface-2))',
                    borderColor:
                      'color-mix(in srgb, var(--color-listening) 58%, var(--color-border))',
                  }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/games/l1.webp')}
                    alt=""
                    aria-hidden="true"
                    width={48}
                    height={48}
                    loading="eager"
                    decoding="async"
                    className="w-11 h-11 sm:w-12 sm:h-12 object-contain"
                    style={{
                      filter:
                        'drop-shadow(0 2px 4px color-mix(in srgb, var(--color-text) 28%, transparent))',
                    }}
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone="listening" icon={<Headphones className="w-3.5 h-3.5" />}>
                      L1 · Trap Detector
                    </Pill>
                    <Pill tone={selectedMode === 'exam' ? 'exam' : 'info'}>
                      {selectedMode === 'exam' ? 'Thi thử tính Band' : `Độ khó tập: ${bandLabel}`}
                    </Pill>
                  </div>
                  <h1
                    className="font-display text-xl sm:text-2xl font-extrabold leading-tight"
                    style={{ color: 'var(--color-text)' }}
                  >
                    Săn bẫy bài nghe IELTS Academic
                  </h1>
                </div>
              </div>

              {!examModeActive && (
                <Mascot
                  state="co-vu"
                  showBubble={true}
                  size={72}
                  examMode={false}
                  say="Đọc trước, đoán loại từ — bắt trọn bẫy nghe!"
                />
              )}
            </div>

            <div
              className="hidden lg:flex items-center justify-center p-2.5 rounded-[var(--radius-lg)] border shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface-2))',
                borderColor: 'var(--color-border)',
              }}
            >
              <img
                src={resolveAssetUrl('assets/illustrations/goals.svg')}
                alt=""
                aria-hidden="true"
                width={170}
                height={122}
                loading="eager"
                decoding="async"
                className="w-40 h-28 object-contain"
              />
            </div>
          </div>

          {/* Bài nghe đang chọn + 1 nút Primary duy nhất (D6) */}
          {featuredEpisode && (
            <div
              className="p-2.5 sm:p-3.5 rounded-[var(--radius-md)] border flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface-2))',
                borderColor: 'color-mix(in srgb, var(--color-listening) 38%, var(--color-border))',
              }}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone="listening">{PART_LABELS[featuredEpisode.part]}</Pill>
                  <Pill tone="neutral">Độ khó bài: {formatBandLabel(featuredEpisode.difficulty)}</Pill>
                  <span
                    className="text-xs tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                  >
                    {featuredEpisode.questionCount} câu · {formatTrackTime(featuredEpisode.durationSec)} ·{' '}
                    {featuredEpisode.accents.map((a) => a.toUpperCase()).join('/')}
                  </span>
                </div>
                <div className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                  {featuredEpisode.title}
                </div>
              </div>

              <Button
                variant="primary"
                skill={selectedMode === 'exam' ? 'exam' : 'listening'}
                size="lg"
                className="w-full sm:w-auto min-h-[48px] shrink-0"
                loading={loadingEpisode}
                leftIcon={<Play className="w-4 h-4" />}
                onClick={() => void startEpisode(featuredEpisode)}
                data-testid={`l1-start-${featuredEpisode.id}`}
              >
                {reverseToggle && selectedMode !== 'exam'
                  ? 'Bắt đầu Nghe ngược (5 bước)'
                  : 'Bắt đầu nghe ngay'}
              </Button>
            </div>
          )}

          {/* 3 thẻ nổi bật dùng icon màu Fluent 3D 32×32 */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {lobbyHighlights.map((item) => (
              <div
                key={item.title}
                className="rounded-[var(--radius-md)] border px-2 py-2 sm:px-3 sm:py-2.5 flex flex-col sm:flex-row items-center sm:items-center gap-1.5 sm:gap-2.5 text-center sm:text-left"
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

          {/* Thanh chọn độ khó theo Band (không dùng chữ Level/Training — D7, B6) */}
          <div
            className="pt-2 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
              <img
                src={resolveAssetUrl('assets/icons/fluent/ui/lightbulb.webp')}
                alt=""
                aria-hidden="true"
                width={32}
                height={32}
                loading="eager"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <span>
                {selectedMode === 'exam'
                  ? 'Thi thử: Nghe 1 lần duy nhất · Khóa tua/dừng · 30s soát bài · Tính Band Listening (0 XP).'
                  : (() => {
                      const diffCfg = getL1DifficultyConfig('training', selectedLevel);
                      return `${bandLabel} (${diffCfg.accentTierVi} · ${diffCfg.targetWpmLabel})`;
                    })()}
              </span>
            </div>

            {selectedMode === 'training' && (
              <div className="flex items-center gap-2 shrink-0">
                <label
                  htmlFor="l1-level-range"
                  className="text-xs font-medium whitespace-nowrap"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  Độ khó tập:
                </label>
                <input
                  id="l1-level-range"
                  type="range"
                  min={1}
                  max={10}
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(Number(e.target.value))}
                  className="w-28 min-h-[44px] appearance-none bg-transparent cursor-pointer [&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[color-mix(in_srgb,var(--color-text-dim)_45%,var(--color-surface))] [&::-webkit-slider-runnable-track]:border [&::-webkit-slider-runnable-track]:border-[var(--color-border-strong)] [&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[color-mix(in_srgb,var(--color-text-dim)_45%,var(--color-surface))] [&::-moz-range-track]:border [&::-moz-range-track]:border-[var(--color-border-strong)] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--color-listening)] [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[var(--color-listening)]"
                />
                <span
                  className="text-xs font-bold tabular-nums whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-listening)' }}
                >
                  {bandLabel}
                </span>
              </div>
            )}
          </div>
        </LiveCard>

        {episodeError && (
          <Card
            padding="md"
            className="flex flex-wrap items-center justify-between gap-3 ring-1 ring-[var(--color-wrong)]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface))',
            }}
            data-testid="l1-episode-error"
          >
            <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-text)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-wrong)' }} />
              <span>{episodeError}</span>
            </div>
            {lastTriedItem && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => void startEpisode(lastTriedItem)}
              >
                Thử lại
              </Button>
            )}
          </Card>
        )}

        {/* Part Filter pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 1, 2, 3, 4] as const).map((p) => {
              const active = partFilter === p;
              return (
                <button
                  key={String(p)}
                  type="button"
                  onClick={() => setPartFilter(p)}
                  className="min-h-[44px] min-w-[44px] px-3.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--color-listening) 16%, var(--color-surface))'
                      : 'var(--color-surface)',
                    borderColor: active ? 'var(--color-listening)' : 'var(--color-border)',
                    color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                  }}
                >
                  {p === 'all' ? `Tất cả (${catalog.length})` : `Part ${p}`}
                </button>
              );
            })}
          </div>
          <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
            Chọn bài khác bên dưới hoặc bấm nút phía trên để vào nghe
          </span>
        </div>

        {/* Episode grid — nút phụ dùng variant="secondary" để cả màn chỉ có đúng 1 nút primary (D6) */}
        {loadingCatalog ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-h-[70vh]">
            {[1, 2].map((i) => (
              <Card key={i} padding="md" className="h-40 animate-pulse">
                <div className="h-4 w-1/3 rounded" style={{ backgroundColor: 'var(--color-surface-2)' }} />
              </Card>
            ))}
          </div>
        ) : catalogError ? (
          <Card padding="md" className="text-center space-y-3" data-testid="l1-catalog-error">
            <p className="text-sm font-semibold" style={{ color: 'var(--color-wrong)' }}>
              {catalogError}
            </p>
            <Button variant="secondary" size="sm" onClick={reloadCatalog}>
              Tải lại danh sách
            </Button>
          </Card>
        ) : filteredCatalog.length === 0 ? (
          <Card padding="md" className="text-center space-y-2" data-testid="l1-catalog-empty">
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
              Chưa có bài nghe nào có sẵn file MP3 trong bộ lọc này.
            </p>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Các bài chưa có audio thật đã được ẩn để đảm bảo luyện nghe đúng chuẩn.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCatalog.map((item) => {
              const doneExam = examDoneIds.includes(item.id);
              const isFeatured = featuredEpisode?.id === item.id;
              return (
                <Card
                  key={item.id}
                  padding="md"
                  skillAccent="listening"
                  className={`flex flex-col justify-between gap-4 ${
                    isFeatured ? 'ring-2 ring-[var(--color-listening)]' : ''
                  }`}
                  onClick={() => setSelectedEpisodeId(item.id)}
                  data-testid={`l1-episode-card-${item.id}`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Pill tone="listening">{PART_LABELS[item.part]}</Pill>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isFeatured && <Pill tone="correct">Đang chọn</Pill>}
                        {selectedMode === 'exam' && doneExam && (
                          <Pill tone="partial" data-testid={`l1-exam-done-${item.id}`}>
                            Đã làm Exam
                          </Pill>
                        )}
                        {item.hasMap && (
                          <Pill tone="info" icon={<MapIcon className="w-3 h-3" />}>
                            Bản đồ SVG
                          </Pill>
                        )}
                        <Pill tone="neutral">Độ khó bài: {formatBandLabel(item.difficulty)}</Pill>
                      </div>
                    </div>

                    <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                      {item.title}
                    </h2>
                    {item.contextEn && (
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        {item.contextEn}
                      </p>
                    )}
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 pt-2 border-t"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <div
                      className="flex items-center gap-3 text-xs tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                    >
                      <span>{item.questionCount} câu</span>
                      <span>{formatTrackTime(item.durationSec)}</span>
                      <span>{item.accents.map((a) => a.toUpperCase()).join('/')}</span>
                    </div>

                    {/* D6 (REVIEW-A #1): Không lặp nút ở 23 thẻ phụ; bấm cả thẻ để đưa lên Hero CTA duy nhất */}
                    <span
                      className="text-xs font-semibold"
                      style={{
                        color: isFeatured ? 'var(--color-listening)' : 'var(--color-text-dim)',
                      }}
                    >
                      {isFeatured ? 'Đang chọn · Bấm phía trên để nghe' : 'Bấm thẻ để chọn'}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 5: RECAP SCREEN
  // ---------------------------------------------------------------------------
  if (session.phase === 'recap') {
    const durationSec = Math.max(
      1,
      Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 1000),
    );
    const accuracyPercent =
      session.totalQuestions > 0
        ? Math.round((session.correctCount / session.totalQuestions) * 100)
        : 0;
    // G4 (REVIEW-B #2): truyền tối đa 5 câu sai để nhãn nút "Ôn ngay X câu sai" khớp 100% phiên Retry <= 5 câu
    const mistakes: RecapMistakeItem[] = session.results
      .filter((r) => !r.correct)
      .slice(0, L1_RETRY_MAX_QUESTIONS)
      .map((r) => ({
        id: r.qid,
        prompt: `Q${r.number}. ${r.prompt.split('\n')[0]}`,
        userAnswer: r.userAnswer || '(bỏ trống)',
        correctAnswer: r.acceptedAnswers.join(' / '),
        note: `${formatErrorBadge(r.errorCategory)}${r.explanationVi ? ` — ${r.explanationVi}` : ''}`,
      }));

    const totalL1Xp =
      session.mode === 'exam' || session.isRetry ? 0 : persistedMasteryXp;

    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4" data-testid="l1-recap">
        <RecapScreen
          scoreLabel={`${session.correctCount}/${session.totalQuestions}`}
          xpEarned={totalL1Xp}
          winStatement={buildL1WinStatement(session)}
          accuracyPercent={accuracyPercent}
          durationSec={durationSec}
          correctCount={session.correctCount}
          baseXp={totalL1Xp}
          bonusLabel={totalL1Xp > 0 ? buildL1BonusLabel(session) : undefined}
          charmBonuses={session.mode === 'exam' || totalL1Xp === 0 ? [] : persistedCharmTriggers}
          mascotSay={buildL1MascotSay(session)}
          examMode={session.mode === 'exam'}
          autoCelebrate={true}
          nextTask={nextTask}
          onNextTask={onNextTask}
          mistakes={mistakes}
          onRetryMistakes={
            mistakes.length > 0
              ? () => {
                  savedOnceRef.current = false;
                  attemptIdRef.current = null;
                  // L1-08: chỉ ôn câu sai, nghe lại đúng đoạn bẫy/đáp án, 0 XP, 0 band
                  const restarted = createL1RetrySession(session);
                  setSession(restarted);
                  setPreviewRemaining(0);
                  setReviewRemaining(0);
                  playerRef.current?.load(session.episode.audio.path, {
                    durationHintSec: session.episode.audio.durationSec,
                    examLocked: false,
                  });
                }
              : undefined
          }
          onGoToday={() =>
            onExit({
              gameId: 'l1',
              mode: session.mode,
              score: session.correctCount,
              total: session.totalQuestions,
              xp: totalL1Xp,
            })
          }
        />
        {savingSession && (
          <p className="text-center text-xs" style={{ color: 'var(--color-text-dim)' }}>
            Đang lưu kết quả và thẻ ôn tập...
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button
            variant="secondary"
            size="md"
            className="min-h-[44px]"
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={() =>
              setReverseEpisode({
                episode: session.episode,
                v2Ext: session.v2Ext,
              })
            }
            data-testid="l1-recap-reverse-btn"
          >
            Học ngược đề này (5 bước · 0 XP)
          </Button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // HELPER: RENDER QUESTION GROUP (USED IN PREVIEW, LISTENING, REVIEW)
  // ---------------------------------------------------------------------------
  const isExamSurface = session.mode === 'exam' && session.phase !== 'debrief';
  const isEditable = session.phase === 'listening' || session.phase === 'review';

  const renderQuestionGroup = (group: ListeningQuestionGroup) => {
    // 1. MAP LABELLING
    if (group.type === 'map_labelling' && group.map) {
      const activeQuestion =
        group.questions.find((q) => q.qid === session.currentQid) ?? group.questions[0];
      const assignedSlots: Record<string, AssignedMapSlotInfo> = {};
      for (const q of group.questions) {
        const letter = (session.answers[q.qid] ?? '').trim().toUpperCase();
        if (letter) {
          assignedSlots[letter] = {
            questionNumber: q.number,
            label: q.prompt,
          };
        }
      }
      const selectedSlotKey = activeQuestion
        ? (session.answers[activeQuestion.qid] ?? '').trim().toUpperCase() || null
        : null;

      return (
        <Card key={group.groupId} padding="md" className="space-y-4">
          <div className="space-y-1">
            <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              {group.instructions}
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              <span className="lg:hidden">Chọn câu bên dưới</span>
              <span className="hidden lg:inline">Chọn câu bên phải</span>{' '}
              rồi bấm trực tiếp chữ cái trên bản đồ (hoặc chọn từ danh sách chữ cái).
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7">
              <MapView
                spec={group.map}
                selectedKey={selectedSlotKey}
                assignedSlots={assignedSlots}
                interactive={isEditable}
                onSelectSlot={(slotKey) => {
                  if (!isEditable || !activeQuestion) return;
                  if (trackStateRef.current.status !== 'playing' && !isExamSurface) {
                    playSfx('tap', { examMode: false });
                  }
                  setSession((prev) => (prev ? setAnswer(prev, activeQuestion.qid, slotKey) : prev));
                }}
              />
            </div>

            <div className="lg:col-span-5 space-y-2.5">
              {group.questions.map((q) => {
                const isActive = q.qid === activeQuestion?.qid;
                const isSignpost = activeSignpostQid === q.qid;
                const val = (session.answers[q.qid] ?? '').trim().toUpperCase();
                return (
                  <div
                    key={q.qid}
                    onClick={() => setSession((prev) => (prev ? setCurrentQid(prev, q.qid) : prev))}
                    className="p-3 rounded-[var(--radius-md)] border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isActive
                        ? 'color-mix(in srgb, var(--color-listening) 10%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: isSignpost
                        ? 'var(--color-listening)'
                        : isActive
                          ? 'var(--color-listening)'
                          : 'var(--color-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                        <span
                          className="mr-1.5 font-bold tabular-nums"
                          style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-listening)' }}
                        >
                          {q.number}.
                        </span>
                        {q.prompt}
                      </span>

                      <select
                        aria-label={`Chọn vị trí bản đồ cho câu ${q.number}`}
                        disabled={!isEditable}
                        value={val}
                        onChange={(e) => {
                          setSession((prev) =>
                            prev ? setAnswer(setCurrentQid(prev, q.qid), q.qid, e.target.value) : prev,
                          );
                        }}
                        className="min-w-[56px] min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-sm font-bold cursor-pointer appearance-none text-center"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: 'var(--color-surface)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        <option value="">—</option>
                        {group.map?.slots.map((slot) => (
                          <option key={slot.key} value={slot.key.toUpperCase()}>
                            {slot.key.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      );
    }

    // 2. FORM COMPLETION WITH TEMPLATE
    if (group.type === 'form_completion' && group.template) {
      const qById = new Map(group.questions.map((q) => [q.qid, q]));
      return (
        <Card key={group.groupId} padding="none" className="p-2.5 sm:p-5 space-y-1.5 sm:space-y-4">
          <div className="space-y-0.5">
            <div className="text-xs sm:text-sm font-bold leading-tight sm:leading-snug" style={{ color: 'var(--color-text)' }}>
              {group.instructions}
            </div>
          </div>

          <div
            className="rounded-[var(--radius-md)] border overflow-hidden"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div
              className="px-2.5 py-1 sm:px-4 sm:py-2.5 border-b text-xs sm:text-sm font-bold tracking-wide"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {group.template.title}
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
              {group.template.rows.map((row, idx) => {
                const q = row.blankQid ? qById.get(row.blankQid) : undefined;
                const isSignpost = q ? activeSignpostQid === q.qid : false;
                // SR-40 / REVIEW-A #2: chỉ đặt nhãn cùng dòng trên < sm khi nhãn ngắn <= 12 ký tự để ô nhập đủ rộng cho từ dài (vd "all-access")
                const compactInlineLabel = Boolean(q && row.label.length <= 12);

                return (
                  <div
                    key={`${group.groupId}-row-${idx}`}
                    data-testid={q ? `l1-question-row-${q.number}` : undefined}
                    className={
                      q
                        ? 'px-2.5 py-1.5 sm:px-4 sm:py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-2 sm:items-center'
                        : 'px-2.5 py-1 sm:px-4 sm:py-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 sm:grid sm:grid-cols-12 sm:gap-2'
                    }
                    style={{
                      backgroundColor: isSignpost
                        ? 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface))'
                        : 'var(--color-surface)',
                    }}
                  >
                    <div
                      className={`${
                        compactInlineLabel ? 'hidden sm:block' : ''
                      } sm:col-span-4 text-xs sm:text-sm font-medium`}
                      style={{ color: 'var(--color-text-dim)' }}
                    >
                      {row.label}
                    </div>
                    <div className="sm:col-span-8 min-w-0 space-y-1 sm:space-y-2">
                      {q ? (
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span
                            className="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-[var(--radius-sm)] text-xs font-bold tabular-nums shrink-0"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              backgroundColor: 'var(--color-surface-2)',
                              color: 'var(--color-listening)',
                            }}
                          >
                            {q.number}
                          </span>
                          {compactInlineLabel && (
                            <span
                              className="sm:hidden text-xs font-medium shrink-0"
                              style={{ color: 'var(--color-text-dim)' }}
                            >
                              {row.label}:
                            </span>
                          )}
                          {row.value && (
                            <span className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                              {row.value}
                            </span>
                          )}
                          <div className="flex-1 min-w-0">
                            <AnswerInput
                              value={session.answers[q.qid] ?? ''}
                              disabled={!isEditable}
                              wordLimit={group.wordLimit?.words}
                              hideWordCount={isExamSurface}
                              aria-label={`Câu ${q.number}: ${row.label}`}
                              placeholder={
                                session.phase === 'preview'
                                  ? 'Đọc trước...'
                                  : `Câu ${q.number}...`
                              }
                              onFocus={() =>
                                setSession((prev) => (prev ? setCurrentQid(prev, q.qid) : prev))
                              }
                              onChange={(val) =>
                                setSession((prev) => (prev ? setAnswer(prev, q.qid, val) : prev))
                              }
                              data-testid={`l1-input-${q.number}`}
                            />
                          </div>
                          {row.suffix && (
                            <span className="text-xs sm:text-sm shrink-0" style={{ color: 'var(--color-text-dim)' }}>
                              {row.suffix}
                            </span>
                          )}
                          {/* Nút Nghe đoạn Retry: xuống hàng riêng để không đè ô nhập (REVIEW-B #1 / SR-40) */}
                          {session.isRetry && session.retryClipMap[q.qid] && (
                            <div className="w-full">
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Play className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  const clip = session.retryClipMap[q.qid];
                                  handleReplaySegment(clip.start, clip.end, `Ôn câu ${q.number}`);
                                }}
                                data-testid={`l1-retry-play-clip-${q.number}`}
                              >
                                Nghe đoạn ({formatTrackTime(session.retryClipMap[q.qid].start)}–
                                {formatTrackTime(session.retryClipMap[q.qid].end)})
                              </Button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                          {row.value} {row.suffix}
                        </span>
                      )}

                      {/* Training Preview: Prediction chips — flex-wrap để không cắt chữ trên 375 (REVIEW-B #4) */}
                      {q && session.phase === 'preview' && session.config.allowPredictions && (
                        <div
                          className="flex flex-wrap items-center gap-1 pb-0.5"
                          data-testid={`l1-pred-row-${q.number}`}
                        >
                          <span
                            className="text-xs whitespace-nowrap shrink-0"
                            style={{ color: 'var(--color-text-faint)' }}
                          >
                            Đoán:
                          </span>
                          {PREDICTION_OPTIONS.map((opt) => {
                            const selected = session.predictions[q.qid] === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setSession((prev) =>
                                    prev
                                      ? setPrediction(prev, q.qid, selected ? null : opt.id)
                                      : prev,
                                  )
                                }
                                data-testid={`l1-pred-${q.number}-${opt.id}`}
                                className="min-h-[44px] min-w-[44px] px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: selected
                                    ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                                    : 'var(--color-surface-2)',
                                  borderColor: selected
                                    ? 'var(--color-listening)'
                                    : 'var(--color-border)',
                                  color: selected ? 'var(--color-text)' : 'var(--color-text-dim)',
                                }}
                              >
                                {opt.labelVi}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      );
    }

    // 3. PAIRED MCQ MULTI (e.g., Questions 9 & 10: Choose TWO letters A–E)
    if (isPairedMcqMultiGroup(group)) {
      const firstQ = group.questions[0];
      const maxSelect = group.questions.length;
      const selectedKeys = getSelectedMultiKeys(session, group, firstQ.qid);
      const options = group.options ?? [];

      return (
        <Card key={group.groupId} padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              {group.instructions}
            </div>
            <Pill tone="listening">
              Đã chọn {selectedKeys.length}/{maxSelect}
            </Pill>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {options.map((opt) => {
              const keyUpper = opt.key.toUpperCase();
              const isSelected = selectedKeys.includes(keyUpper);
              return (
                <ChoiceButton
                  key={keyUpper}
                  indexLabel={keyUpper}
                  label={opt.text}
                  disabled={!isEditable || (!isSelected && selectedKeys.length >= maxSelect)}
                  state={isSelected ? 'selected' : 'idle'}
                  onClick={() => {
                    if (!isEditable) return;
                    if (trackStateRef.current.status !== 'playing' && !isExamSurface) {
                      playSfx('tap', { examMode: false });
                    }
                    setSession((prev) =>
                      prev ? toggleMcqMultiChoice(prev, group.groupId, firstQ.qid, keyUpper) : prev,
                    );
                  }}
                />
              );
            })}
          </div>
        </Card>
      );
    }

    // 4. MCQ SINGLE / MATCHING / STANDALONE MCQ MULTI / COMPLETION FALLBACK
    const isChoiceGroup =
      group.type === 'mcq_single' ||
      group.type === 'mcq_multi' ||
      group.type === 'matching' ||
      group.type === 'map_labelling' ||
      group.type === 'diagram_labelling';

    return (
      <Card key={group.groupId} padding="none" className="p-2.5 sm:p-5 space-y-1.5 sm:space-y-4">
        <div className="text-xs sm:text-sm font-bold leading-tight sm:leading-snug" style={{ color: 'var(--color-text)' }}>
          {group.instructions}
        </div>

        <div className="space-y-1.5 sm:space-y-4">
          {group.questions.map((q) => {
            const isSignpost = activeSignpostQid === q.qid;

            if (isChoiceGroup) {
              const { stem, options } = extractQuestionOptions(q, group);
              const isMulti = group.type === 'mcq_multi';
              const selectedMulti = isMulti ? getSelectedMultiKeys(session, group, q.qid) : [];
              const selectedSingle = (session.answers[q.qid] ?? '').trim().toUpperCase();

              return (
                <div
                  key={q.qid}
                  className="p-2.5 sm:p-3.5 rounded-[var(--radius-md)] border space-y-1.5 sm:space-y-2.5"
                  style={{
                    backgroundColor: isSignpost
                      ? 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                    borderColor: isSignpost ? 'var(--color-listening)' : 'var(--color-border)',
                  }}
                >
                  <div className="text-sm sm:text-base font-medium" style={{ color: 'var(--color-text)' }}>
                    <span
                      className="mr-2 font-bold tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-listening)' }}
                    >
                      Q{q.number}.
                    </span>
                    {stem}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {options.map((opt) => {
                      const k = opt.key.toUpperCase();
                      const chosen = isMulti ? selectedMulti.includes(k) : selectedSingle === k;
                      return (
                        <ChoiceButton
                          key={k}
                          indexLabel={k}
                          label={opt.text}
                          disabled={!isEditable}
                          state={chosen ? 'selected' : 'idle'}
                          onClick={() => {
                            if (!isEditable) return;
                            // INV-PERF-01: cập nhật chọn cục bộ ngay lập tức (Frame-1 < 16ms), đẩy SFX sang rAF
                            setSession((prev) => {
                              if (!prev) return prev;
                              const focused = setCurrentQid(prev, q.qid);
                              return isMulti
                                ? toggleMcqMultiChoice(focused, group.groupId, q.qid, k)
                                : setAnswer(focused, q.qid, k);
                            });
                            if (trackStateRef.current.status !== 'playing' && !isExamSurface) {
                              window.requestAnimationFrame(() => {
                                playSfx('tap', { examMode: false });
                              });
                            }
                          }}
                        />
                      );
                    })}
                  </div>
                  {/* R6 D3: Dự đoán câu nói paraphrase (3 chọn 1, 8s/câu) cho câu MCQ ở pha Preview */}
                  {session.phase === 'preview' && session.config.allowPredictions && (() => {
                    const paraChoices = getQuestionParaphraseChoices(q, group, session.v2Ext);
                    const pickedKey = session.paraphrasePredictions[q.qid];
                    return (
                      <div
                        className="pt-2 border-t space-y-1.5"
                        style={{ borderColor: 'var(--color-border)' }}
                        data-testid={`l1-para-pred-row-${q.number}`}
                      >
                        <div className="text-xs font-semibold" style={{ color: 'var(--color-listening)' }}>
                          Dự đoán câu nói paraphrase (8s/câu · +2 XP):
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {paraChoices.map((pc, idx) => {
                            const selected = pickedKey === pc.optionKey;
                            return (
                              <button
                                key={pc.optionKey}
                                type="button"
                                onClick={() =>
                                  setSession((prev) =>
                                    prev
                                      ? setParaphrasePrediction(
                                          prev,
                                          q.qid,
                                          selected ? null : pc.optionKey,
                                        )
                                      : prev,
                                  )
                                }
                                data-testid={`l1-para-pred-${q.number}-${pc.optionKey}`}
                                aria-pressed={selected}
                                className="w-full text-left min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs leading-snug cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: selected
                                    ? 'color-mix(in srgb, var(--color-listening) 16%, var(--color-surface))'
                                    : 'var(--color-surface)',
                                  borderColor: selected
                                    ? 'var(--color-listening)'
                                    : 'var(--color-border)',
                                  color: selected ? 'var(--color-text)' : 'var(--color-text-dim)',
                                }}
                              >
                                <span
                                  className="font-bold mr-1.5"
                                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-listening)' }}
                                >
                                  {idx + 1}.
                                </span>
                                {pc.spokenPhrase}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            }

            // Completion types: note_completion, table_completion, summary_completion, sentence_completion, flowchart, short_answer
            return (
              <div
                key={q.qid}
                className="p-2 sm:p-3.5 rounded-[var(--radius-md)] border space-y-1 sm:space-y-2"
                data-testid={`l1-question-row-${q.number}`}
                style={{
                  backgroundColor: isSignpost
                    ? 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                  borderColor: isSignpost ? 'var(--color-listening)' : 'var(--color-border)',
                }}
              >
                <div className="text-xs sm:text-sm font-medium leading-tight sm:leading-snug" style={{ color: 'var(--color-text)' }}>
                  <span
                    className="mr-1.5 font-bold tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-listening)' }}
                  >
                    Q{q.number}.
                  </span>
                  {q.prompt}
                </div>
                <AnswerInput
                  value={session.answers[q.qid] ?? ''}
                  disabled={!isEditable}
                  wordLimit={group.wordLimit?.words}
                  hideWordCount={isExamSurface}
                  aria-label={`Câu ${q.number}: ${q.prompt}`}
                  placeholder={
                    session.phase === 'preview' ? 'Đọc trước...' : `Câu ${q.number}...`
                  }
                  onFocus={() => setSession((prev) => (prev ? setCurrentQid(prev, q.qid) : prev))}
                  onChange={(val) =>
                    setSession((prev) => (prev ? setAnswer(prev, q.qid, val) : prev))
                  }
                  data-testid={`l1-input-${q.number}`}
                />
                {session.isRetry && session.retryClipMap[q.qid] && (
                  <div className="pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Play className="w-3.5 h-3.5" />}
                      onClick={() => {
                        const clip = session.retryClipMap[q.qid];
                        handleReplaySegment(clip.start, clip.end, `Ôn câu ${q.number}`);
                      }}
                      data-testid={`l1-retry-play-clip-${q.number}`}
                    >
                      Nghe đoạn câu {q.number} ({formatTrackTime(session.retryClipMap[q.qid].start)}–
                      {formatTrackTime(session.retryClipMap[q.qid].end)})
                    </Button>
                  </div>
                )}
                {/* Đồng bộ flex-wrap với form_completion (REVIEW-A #4, REVIEW-B #2): 0 cắt chữ "Dan" trên 375x667 */}
                {session.phase === 'preview' && session.config.allowPredictions && (
                  <div
                    className="flex flex-wrap items-center gap-1 pb-0.5"
                    data-testid={`l1-pred-row-${q.number}`}
                  >
                    <span
                      className="text-xs whitespace-nowrap shrink-0"
                      style={{ color: 'var(--color-text-faint)' }}
                    >
                      Đoán:
                    </span>
                    {PREDICTION_OPTIONS.map((opt) => {
                      const selected = session.predictions[q.qid] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSession((prev) =>
                              prev ? setPrediction(prev, q.qid, selected ? null : opt.id) : prev,
                            )
                          }
                          data-testid={`l1-pred-${q.number}-${opt.id}`}
                          className="min-h-[44px] min-w-[44px] px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          style={{
                            backgroundColor: selected
                              ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                              : 'var(--color-surface)',
                            borderColor: selected ? 'var(--color-listening)' : 'var(--color-border)',
                            color: selected ? 'var(--color-text)' : 'var(--color-text-dim)',
                          }}
                        >
                          {opt.labelVi}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    );
  };

  // ---------------------------------------------------------------------------
  // VIEW 4: DEBRIEF PHASE
  // ---------------------------------------------------------------------------
  if (session.phase === 'debrief') {
    const displayedResults =
      debriefFilter === 'wrong'
        ? session.results.filter((r) => !r.correct)
        : session.results;
    const focusedResult =
      session.results.find((r) => r.qid === activeDebriefQid) ??
      displayedResults[0] ??
      session.results[0];

    const evidenceLineIds = new Set(
      focusedResult ? [focusedResult.evidence.lineId] : [],
    );
    const trapLineIds = new Set(
      focusedResult?.primaryTrapClip ? [focusedResult.primaryTrapClip.lineId] : [],
    );

    const focusedQuestion = focusedResult
      ? flatQuestions.find((f) => f.question.qid === focusedResult.qid)?.question
      : undefined;
    const focusedDecoyTerms = (focusedQuestion?.traps ?? [])
      .map((t) => t.decoy)
      .filter((d): d is string => Boolean(d && d.trim().length > 0));
    const focusedAnswerTerms = focusedResult?.acceptedAnswers ?? [];
    const debriefAudioDur = trackState.duration || session.episode.audio.durationSec || 1;
    const debriefProgressPct = Math.min(
      100,
      Math.max(0, (trackState.currentTime / debriefAudioDur) * 100),
    );

    const speakerMap = new Map(session.episode.speakers.map((s) => [s.id, s]));

    return (
      <div
        className="max-w-6xl mx-auto px-2.5 sm:px-4 py-2 sm:py-5 space-y-2.5 sm:space-y-5 overflow-x-hidden"
        data-testid="l1-debrief"
      >
        {/* Debrief Header — gọn trên <640px để thẻ câu 1 hiện ngay trong nửa trên màn hình (REVIEW-A #4) */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="hidden sm:inline-flex">
                <Pill tone="listening">Debrief · Phân tích bẫy</Pill>
              </span>
              <Pill
                tone={
                  session.totalQuestions > 0 && session.correctCount / session.totalQuestions >= 0.8
                    ? 'correct'
                    : 'partial'
                }
              >
                {session.correctCount}/{session.totalQuestions} đúng
              </Pill>
              <Pill tone="info" icon={<Sparkles className="w-3 h-3" />}>
                +{session.totalXp} XP
              </Pill>
              {session.predictionTotalCount > 0 && (
                <Pill
                  tone={session.predictionMatchedCount > 0 ? 'correct' : 'neutral'}
                  data-testid="l1-prediction-badge"
                >
                  Dự đoán chuẩn: {session.predictionMatchedCount}/{session.predictionTotalCount}
                  {session.predictionXp > 0 ? ` (+${session.predictionXp} XP)` : ' (+0 XP)'}
                </Pill>
              )}
              {session.isRetry && (
                <Pill tone="neutral">Ôn câu sai · 0 XP</Pill>
              )}
            </div>
            <h1 className="text-sm sm:text-xl font-bold mt-1 truncate" style={{ color: 'var(--color-text)' }}>
              {session.episode.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {session.results.some((r) => !r.correct) && (
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[44px]"
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => setSafeRedoOpen((v) => !v)}
                data-testid="l1-debrief-safe-redo-btn"
              >
                {safeRedoOpen ? 'Ẩn làm lại' : 'Làm lại an toàn'}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              leftIcon={<BookmarkPlus className="w-3.5 h-3.5" />}
              onClick={() => setHarvestOpen(true)}
              data-testid="l1-debrief-harvest-btn"
            >
              Thu hoạch
            </Button>
            <Button
              variant="primary"
              skill="listening"
              size="sm"
              className="min-h-[44px] sm:px-4 shrink-0"
              onClick={() => void handleFinishDebrief()}
              data-testid="l1-finish-debrief-btn"
            >
              <span className="sm:hidden">Xem Recap</span>
              <span className="hidden sm:inline">Hoàn tất &amp; xem Recap</span>
            </Button>
          </div>
        </div>

        {/* Safe Redo an toàn (0 XP, không ghi đè điểm đầu hay Elo — INV-PED-01/04) */}
        {safeRedoOpen && (
          <SafeRedo
            items={buildL1SafeRedoItems(session)}
            title="Làm lại câu nghe sai an toàn (0 XP)"
            onClose={() => setSafeRedoOpen(false)}
          />
        )}

        {/* Mobile 1-row compact Debrief audio bar — ẩn khi đã mở rộng "Sóng âm" để không lặp 2 thanh player (REVIEW-A #7) */}
        {!showMobileDebriefPlayer && (
          <Card padding="none" className="md:hidden p-2 space-y-2 min-w-0 overflow-hidden" data-testid="l1-debrief-mobile-player">
            <div className="flex items-center gap-2 min-h-[44px]">
              <button
                type="button"
                onClick={() => {
                  if (trackState.status === 'playing') {
                    playerRef.current?.pause();
                  } else {
                    playerRef.current?.unlock();
                    void playerRef.current?.play();
                  }
                }}
                aria-label={trackState.status === 'playing' ? 'Tạm dừng bài nghe' : 'Phát bài nghe'}
                className="min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface-2))',
                  border: '2px solid var(--color-listening)',
                  color: 'var(--color-text)',
                }}
              >
                {trackState.status === 'playing' ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <div
                  className="h-1.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-surface-2)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${debriefProgressPct}%`,
                      backgroundColor: 'var(--color-listening)',
                    }}
                  />
                </div>
                <div
                  className="flex items-center justify-between text-xs tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                >
                  <span>{formatTrackTime(trackState.currentTime)}</span>
                  <span className="truncate mx-1">
                    {trackState.activeSegment?.label ?? formatTrackTime(debriefAudioDur)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => playerRef.current?.rewind(5)}
                aria-label="Tua lùi 5 giây"
                className="min-w-[44px] min-h-[44px] px-2 rounded-[var(--radius-sm)] border text-xs font-semibold inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>5s</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMobileDebriefPlayer(true)}
                aria-expanded={false}
                className="min-w-[44px] min-h-[44px] px-2 rounded-[var(--radius-sm)] border text-xs font-semibold shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                Sóng âm
              </button>
            </div>
          </Card>
        )}

        {/* Unlocked TrackPlayer + Interactive Waveform (luôn hiện trên >= md; trên < md thay thế thanh gọn khi bấm "Sóng âm") */}
        <Card
          padding="md"
          className={`${showMobileDebriefPlayer ? 'block' : 'hidden md:block'} space-y-3 min-w-0 overflow-hidden`}
        >
          {showMobileDebriefPlayer && (
            <div className="flex md:hidden items-center justify-between gap-2 pb-1 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <span className="text-xs font-bold" style={{ color: 'var(--color-listening)' }}>
                Trình phát &amp; Sóng âm chi tiết
              </span>
              <button
                type="button"
                onClick={() => setShowMobileDebriefPlayer(false)}
                className="min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                Thu gọn
              </button>
            </div>
          )}
          <TrackPlayer
            status={trackState.status}
            currentTime={trackState.currentTime}
            duration={trackState.duration || session.episode.audio.durationSec}
            rate={trackState.rate}
            volume={trackState.volume}
            muted={trackState.muted}
            examMode={false}
            activeSegmentLabel={trackState.activeSegment?.label ?? null}
            simulatedMode={trackState.simulatedMode}
            autoplayBlocked={trackState.autoplayBlocked}
            onPlay={() => {
              playerRef.current?.unlock();
              void playerRef.current?.play();
            }}
            onPause={() => playerRef.current?.pause()}
            onSeek={(sec) => playerRef.current?.seek(sec)}
            onRewind={(s) => playerRef.current?.rewind(s)}
            onRateChange={(r: PlaybackRate) => playerRef.current?.setRate(r)}
            onVolumeChange={(v) => playerRef.current?.setVolume(v)}
            onToggleMute={() => playerRef.current?.setMuted(!trackState.muted)}
          />

          <Waveform
            seed={session.episode.id}
            durationSec={trackState.duration || session.episode.audio.durationSec}
            currentTimeSec={trackState.currentTime}
            markers={waveformMarkers}
            showMarkers={true}
            interactive={true}
            onSeek={(sec) => playerRef.current?.seek(sec)}
            onSelectMarker={(marker) => {
              if (marker.qid) setActiveDebriefQid(marker.qid);
              handleReplaySegment(marker.startSec, marker.endSec, marker.label ?? marker.kind);
            }}
          />
        </Card>

        {/* Main 2-column Debrief split: Questions on left, Highlighted Transcript on right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start min-w-0">
          {/* Left: Question cards + trap self-labeling */}
          <div className="lg:col-span-7 min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDebriefFilter('wrong')}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      debriefFilter === 'wrong'
                        ? 'color-mix(in srgb, var(--color-wrong) 16%, var(--color-surface))'
                        : 'var(--color-surface)',
                    borderColor:
                      debriefFilter === 'wrong' ? 'var(--color-wrong)' : 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  Chỉ câu sai ({session.results.filter((r) => !r.correct).length})
                </button>
                <button
                  type="button"
                  onClick={() => setDebriefFilter('all')}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      debriefFilter === 'all'
                        ? 'color-mix(in srgb, var(--color-listening) 16%, var(--color-surface))'
                        : 'var(--color-surface)',
                    borderColor:
                      debriefFilter === 'all' ? 'var(--color-listening)' : 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  Tất cả ({session.results.length})
                </button>
              </div>
              <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Gắn đúng nhãn bẫy: +5 XP / câu
              </span>
            </div>

            {displayedResults.length === 0 ? (
              <Card padding="md" className="text-center space-y-2">
                <CheckCircle2
                  className="w-8 h-8 mx-auto"
                  style={{ color: 'var(--color-correct)' }}
                />
                <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                  Không có câu sai nào! Bạn có thể chuyển sang tab "Tất cả" để nghe lại từng đoạn bẫy.
                </p>
              </Card>
            ) : (
              displayedResults.map((r) => {
                const isFocused = focusedResult?.qid === r.qid;
                const selfLabel = session.selfTrapLabels[r.qid];
                const predRecord = session.predictionResults[r.qid];
                const trapChips = getTrapChoiceChips(r);

                return (
                  <div
                    key={r.qid}
                    ref={(el) => {
                      debriefCardRefs.current[r.qid] = el;
                    }}
                  >
                  <Card
                    padding="md"
                    className={`space-y-3 cursor-pointer ${
                      selfLabel && !selfLabel.matched
                        ? 'ring-2 ring-[var(--color-wrong)]'
                        : isFocused
                          ? 'ring-2 ring-[var(--color-listening)]'
                          : r.correct
                            ? 'ring-1 ring-[var(--color-correct)]'
                            : 'ring-1 ring-[var(--color-wrong)]'
                    }`}
                    onClick={() => setActiveDebriefQid(r.qid)}
                    data-testid={`debrief-card-${r.number}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {r.correct ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-correct)' }} />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-wrong)' }} />
                        )}
                        <span className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                          Q{r.number}. {r.prompt.split('\n')[0]}
                        </span>
                      </div>
                      {!r.correct && (
                        <Pill tone="wrong">{formatErrorBadge(r.errorCategory)}</Pill>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-4 text-xs"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      <span style={{ color: r.correct ? 'var(--color-correct)' : 'var(--color-wrong)' }}>
                        Bạn ghi: <strong>{r.userAnswer || '(bỏ trống)'}</strong>
                      </span>
                      <span style={{ color: 'var(--color-correct)' }}>
                        Đáp án: <strong>{r.acceptedAnswers.join(' / ')}</strong>
                      </span>
                    </div>

                    {predRecord && (
                      <div
                        className="text-xs px-2.5 py-1.5 rounded-[var(--radius-sm)] border inline-flex flex-wrap items-center gap-1.5"
                        style={{
                          backgroundColor: predRecord.matched
                            ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                            : 'var(--color-surface-2)',
                          borderColor: predRecord.matched
                            ? 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))'
                            : 'var(--color-border)',
                          color: predRecord.matched ? 'var(--color-correct)' : 'var(--color-text-dim)',
                        }}
                        data-testid={`debrief-prediction-${r.number}`}
                      >
                        <span>
                          Dự đoán:{' '}
                          <strong>
                            {PREDICTION_OPTIONS.find((p) => p.id === predRecord.predicted)?.labelVi ??
                              predRecord.predicted}
                          </strong>
                        </span>
                        {predRecord.matched ? (
                          <span>
                            ✓ Khớp loại đáp án{predRecord.xpAwarded > 0 ? ` (+${predRecord.xpAwarded} XP)` : ''}
                          </span>
                        ) : (
                          <span>
                            ✗ Chưa khớp · Đáp án thuộc:{' '}
                            {predRecord.expectedTypes
                              .map((t) => PREDICTION_OPTIONS.find((p) => p.id === t)?.labelVi ?? t)
                              .join(' / ')}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Replay Evidence & Replay Trap buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Play className="w-3.5 h-3.5" />}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveDebriefQid(r.qid);
                          handleReplaySegment(
                            r.evidence.start,
                            r.evidence.end,
                            `Q${r.number} · Đoạn đáp án`,
                          );
                        }}
                        data-testid={`debrief-play-evidence-${r.number}`}
                      >
                        Nghe đoạn đáp án ({formatTrackTime(r.evidence.start)}–{formatTrackTime(r.evidence.end)})
                      </Button>

                      {r.primaryTrapClip && (
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<ShieldAlert className="w-3.5 h-3.5" />}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDebriefQid(r.qid);
                            handleReplaySegment(
                              r.primaryTrapClip!.start,
                              r.primaryTrapClip!.end,
                              `Q${r.number} · Đoạn bẫy`,
                            );
                          }}
                          data-testid={`debrief-play-trap-${r.number}`}
                        >
                          Nghe đoạn bẫy ({formatTrackTime(r.primaryTrapClip.start)}–
                          {formatTrackTime(r.primaryTrapClip.end)})
                        </Button>
                      )}
                    </div>

                    {/* Explanation 4 phần (ExplanationV2Card) + tóm tắt nhanh */}
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {r.explanationVi || r.feedbackVi}
                    </p>

                    {session.paraphrasePredictionResults[r.qid] && (
                      <div
                        className="text-xs px-2.5 py-1.5 rounded-[var(--radius-sm)] border inline-flex flex-wrap items-center gap-1.5"
                        style={{
                          backgroundColor: session.paraphrasePredictionResults[r.qid].matched
                            ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                            : 'var(--color-surface-2)',
                          borderColor: session.paraphrasePredictionResults[r.qid].matched
                            ? 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))'
                            : 'var(--color-border)',
                          color: session.paraphrasePredictionResults[r.qid].matched
                            ? 'var(--color-correct)'
                            : 'var(--color-text-dim)',
                        }}
                        data-testid={`debrief-para-prediction-${r.number}`}
                      >
                        <span>
                          Dự đoán paraphrase:{' '}
                          {session.paraphrasePredictionResults[r.qid].matched
                            ? `✓ Khớp (+${session.paraphrasePredictionResults[r.qid].xpAwarded} XP)`
                            : '✗ Chưa khớp'}
                        </span>
                      </div>
                    )}

                    {isFocused && r.explanationV2 && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <ExplanationV2Card
                          explanation={r.explanationV2}
                          questionId={r.qid}
                          sourceTag="l1_explanation_v2"
                          compact={true}
                          onJumpToEvidence={() =>
                            handleReplaySegment(
                              r.evidence.start,
                              r.evidence.end,
                              `Q${r.number} · Bằng chứng`,
                            )
                          }
                        />
                      </div>
                    )}

                    {/* Metacognition: self-label the trap on wrong answers */}
                    {!r.correct && r.trapTypes.length > 0 && (
                      <div
                        className="pt-2.5 border-t space-y-2"
                        style={{ borderColor: 'var(--color-border)' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                          {session.mode === 'exam'
                            ? 'Bạn đã sập loại bẫy nào? (Thi thử · 0 XP)'
                            : 'Bạn đã sập loại bẫy nào? (+5 XP khi nhận diện đúng)'}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {trapChips.map((trap) => {
                            const isChosen = selfLabel?.chosen === trap;
                            const isExpected = Boolean(selfLabel) && r.trapTypes.includes(trap);
                            let borderColor = 'var(--color-border)';
                            let bg = 'var(--color-surface-2)';

                            if (isExpected) {
                              borderColor = 'var(--color-correct)';
                              bg = 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface))';
                            } else if (isChosen && !selfLabel?.matched) {
                              borderColor = 'var(--color-wrong)';
                              bg = 'color-mix(in srgb, var(--color-wrong) 16%, var(--color-surface))';
                            }

                            return (
                              <button
                                key={trap}
                                type="button"
                                disabled={Boolean(selfLabel)}
                                onClick={(e) => {
                                  const cur = sessionRef.current;
                                  if (!cur) return;
                                  const res = submitTrapLabel(cur, r.qid, trap);
                                  setSession(res.state);
                                  const evt = res.events[0];
                                  if (!evt) return;

                                  // INV-PERF-01: cập nhật state ngay trong Frame-1 (< 16ms), đẩy SFX/FX sang rAF
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
                                  const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
                                  const matchedTrap = evt.matched;
                                  const xpDelta = evt.xpDelta ?? 0;

                                  window.requestAnimationFrame(() => {
                                    // Luật cứng J3/J7/B7: tuyệt đối không phát SFX/hạt khi audio đang chạy hoặc ở Exam
                                    if (trackStateRef.current.status === 'playing' || examModeActive) {
                                      return;
                                    }

                                    if (matchedTrap) {
                                      playSfx('correct', { examMode: false });
                                      if (highlightTimerRef.current !== null) {
                                        window.clearTimeout(highlightTimerRef.current);
                                      }
                                      highlightTimerRef.current = window.setTimeout(() => {
                                        highlightTimerRef.current = null;
                                        if (trackStateRef.current.status !== 'playing') {
                                          playSfx('highlight', { examMode: false });
                                        }
                                      }, 80);
                                      emit('spark', { x, y, count: 10, examMode: false });
                                      if (xpDelta > 0) {
                                        const clampedPopX = Math.max(
                                          24,
                                          Math.min(window.innerWidth - 96, Math.round(x - 24)),
                                        );
                                        numberPop(`+${xpDelta} XP`, {
                                          x: clampedPopX,
                                          y: Math.max(48, Math.round(y - 12)),
                                          examMode: false,
                                        });
                                      }
                                      haptic('correct', { examMode: false });
                                    } else {
                                      // L-7: rung nhẹ chỉ trên thẻ câu sai (±6px/300ms), 0 hạt
                                      screenPunch(debriefCardRefs.current[r.qid], {
                                        mode: 'wrong-card',
                                        amplitudePx: 6,
                                        durationMs: 300,
                                        examMode: false,
                                      });
                                      playSfx('wrong', { examMode: false });
                                      haptic('wrong', { examMode: false });
                                    }
                                  });
                                }}
                                data-testid={`debrief-trap-chip-${r.number}-${trap}`}
                                className="min-h-[44px] px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer disabled:cursor-default transition-colors"
                                style={{
                                  fontFamily: 'var(--font-body)',
                                  backgroundColor: bg,
                                  borderColor,
                                  color: 'var(--color-text)',
                                }}
                              >
                                {LISTENING_TRAP_LABELS_VI[trap]}
                              </button>
                            );
                          })}
                        </div>
                        {selfLabel && (
                          <div
                            className="relative overflow-hidden rounded-[var(--radius-sm)] px-2.5 py-1.5"
                            data-testid={`debrief-trap-result-${r.number}`}
                          >
                            {/* SR-45 / J3: chỉ scaleX lớp nền highlight riêng, không bóp méo chữ và tắt khi audio đang chạy */}
                            <motion.div
                              aria-hidden="true"
                              initial={
                                fx.allowE1Slide && trackState.status !== 'playing'
                                  ? { scaleX: 0, opacity: 0.4 }
                                  : false
                              }
                              animate={{ scaleX: 1, opacity: 1 }}
                              transition={{
                                duration:
                                  fx.allowE1Slide && trackState.status !== 'playing' ? 0.35 : 0,
                                ease: [0.2, 0.8, 0.2, 1],
                              }}
                              style={{
                                transformOrigin: 'center',
                                backgroundColor: selfLabel.matched
                                  ? 'color-mix(in srgb, var(--color-correct) 14%, transparent)'
                                  : 'color-mix(in srgb, var(--color-wrong) 10%, transparent)',
                              }}
                              className="absolute inset-0 pointer-events-none rounded-[var(--radius-sm)]"
                            />
                            <motion.p
                              initial={
                                fx.allowE1Slide && trackState.status !== 'playing'
                                  ? { opacity: 0, y: 4 }
                                  : false
                              }
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration:
                                  fx.allowE1Slide && trackState.status !== 'playing' ? 0.22 : 0,
                              }}
                              className="relative text-xs font-medium"
                              style={{
                                fontFamily: 'var(--font-body)',
                                color: selfLabel.matched
                                  ? 'var(--color-correct)'
                                  : 'var(--color-text-dim)',
                              }}
                            >
                              {selfLabel.matched
                                ? selfLabel.xpAwarded > 0
                                  ? `Nhận diện chính xác! +${selfLabel.xpAwarded} XP siêu nhận thức.`
                                  : 'Nhận diện chính xác loại bẫy!'
                                : `Nhãn bẫy chính của câu này là: ${selfLabel.expected
                                    .map((t) => LISTENING_TRAP_LABELS_VI[t])
                                    .join(', ')}.`}
                            </motion.p>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                  </div>
                );
              })
            )}

            {/* Mổ đề ≤ 2' (PostMortem 90 giây cho câu sai) */}
            {!session.isRetry && session.results.some((r) => !r.correct) && (
              <PostMortem
                gameId="l1"
                passageId={session.episode.id}
                items={buildL1PostMortemItems(session)}
              />
            )}
          </div>

          {/* Right: Highlighted Transcript Panel (L1-14 / REVIEW-A #7: tiếng Việt + <mark> từ khoá đáp án/bẫy) */}
          <Card padding="md" className="lg:col-span-5 min-w-0 space-y-3 lg:sticky lg:top-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                Lời thoại bài nghe (Câu {focusedResult?.number ?? 1})
              </h2>
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-correct)' }} />
                  Đáp án
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-wrong)' }} />
                  Bẫy
                </span>
              </div>
            </div>

            <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              {session.episode.script.map((line) => {
                const speaker = speakerMap.get(line.speakerId);
                const timing = lineTimings[line.lineId] ?? { start: line.start, end: line.end };
                const isEv = evidenceLineIds.has(line.lineId);
                const isTr = trapLineIds.has(line.lineId);
                const isPlayingNow =
                  trackState.currentTime >= timing.start && trackState.currentTime <= timing.end;

                let bg = 'transparent';
                let border = 'transparent';
                if (isEv) {
                  bg = 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))';
                  border = 'var(--color-correct)';
                } else if (isTr) {
                  bg = 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))';
                  border = 'var(--color-wrong)';
                } else if (isPlayingNow) {
                  bg = 'var(--color-surface-2)';
                }

                const lineContent =
                  isEv || isTr
                    ? renderHighlightedTranscriptLine(
                        line.text,
                        isEv ? focusedAnswerTerms : [],
                        isTr || isEv ? focusedDecoyTerms : [],
                      )
                    : line.text;

                return (
                  <button
                    key={line.lineId}
                    type="button"
                    onClick={() =>
                      handleReplaySegment(
                        timing.start,
                        timing.end,
                        `${speaker?.name ?? line.speakerId} (${formatTrackTime(timing.start)})`,
                      )
                    }
                    className="w-full text-left p-2.5 rounded-[var(--radius-sm)] border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: bg,
                      borderColor: border,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className="text-xs font-bold"
                        style={{ color: 'var(--color-listening)' }}
                      >
                        {speaker?.name ?? line.speakerId}
                      </span>
                      <span
                        className="text-xs tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-faint)' }}
                      >
                        {formatTrackTime(timing.start)}–{formatTrackTime(timing.end)}
                      </span>
                    </div>
                    <p
                      className="text-sm leading-relaxed"
                      style={{
                        fontFamily: 'var(--font-reading)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {lineContent}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <HarvestSheet
          open={harvestOpen}
          onClose={() => setHarvestOpen(false)}
          candidates={buildL1HarvestCandidates(session)}
          defaultSource="listening_l1"
          title="Thu hoạch cặp Paraphrase từ bài nghe"
          subtitle="Chọn tối đa 5 cụm đắt giá nhất để đẩy vào V3 Ao cặp và sổ ôn thông minh."
        />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEWS 1–3: PREVIEW / LISTENING / EXAM REVIEW
  // ---------------------------------------------------------------------------
  const submitCheck = canSubmitNow(session, trackState.status === 'ended', reviewRemaining);
  const predictionEntries = Object.entries(session.predictions);
  const audioDur = trackState.duration || session.episode.audio.durationSec || 1;
  const audioProgressPct = Math.min(100, Math.max(0, (trackState.currentTime / audioDur) * 100));

  return (
    <div
      data-mode={isExamSurface ? 'exam' : undefined}
      data-theme={isExamSurface ? 'exam' : undefined}
      className="min-h-[calc(100dvh-56px)] flex flex-col"
      style={{
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text)',
      }}
      data-testid="l1-active-session"
    >
      {/* Controls Bar: trên mobile (< 768px) neo gọn ở đáy (vùng ngón cái, SR-42/B5) để câu hỏi Q1 luôn mở ngay trên top <= 80px; trên desktop giữ sticky top */}
      <header
        data-testid="l1-mobile-controls"
        className="order-2 md:order-1 px-3 sm:px-4 py-2 md:py-3 border-t md:border-t-0 md:border-b sticky bottom-0 md:top-0 md:bottom-auto z-20"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="max-w-6xl mx-auto space-y-2">
          {/* Mobile ultra-compact audio bar (≤ 44px) khi đang ở pha listening/review */}
          {session.phase !== 'preview' && (
            <div
              className="flex md:hidden items-center gap-2 min-h-[44px]"
              data-testid="l1-mobile-audio-bar"
            >
              <button
                type="button"
                disabled={
                  trackState.status === 'audio_missing' ||
                  (trackState.status === 'playing' && !session.config.allowPause)
                }
                onClick={() => {
                  if (trackState.status === 'playing') {
                    if (session.config.allowPause) playerRef.current?.pause();
                  } else {
                    playerRef.current?.unlock();
                    void playerRef.current?.play();
                  }
                }}
                aria-label={trackState.status === 'playing' ? 'Tạm dừng bài nghe' : 'Phát bài nghe'}
                className="min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface-2))',
                  border: '2px solid var(--color-listening)',
                  color: 'var(--color-text)',
                }}
              >
                {trackState.status === 'playing' ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <div
                  className="h-1.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-surface-2)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${audioProgressPct}%`,
                      backgroundColor: 'var(--color-listening)',
                    }}
                  />
                </div>
                <div
                  className="flex items-center justify-between text-xs tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                >
                  <span>{formatTrackTime(trackState.currentTime)}</span>
                  <span>{formatTrackTime(audioDur)}</span>
                </div>
              </div>

              {session.config.allowRewind && (
                <button
                  type="button"
                  onClick={() => playerRef.current?.rewind(5)}
                  aria-label="Tua lùi 5 giây"
                  className="min-w-[44px] min-h-[44px] px-2 rounded-[var(--radius-sm)] border text-xs font-semibold inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>5s</span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Button
                variant="ghost"
                size="md"
                className="min-h-[44px] px-2.5 sm:px-3.5 whitespace-nowrap shrink-0"
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => {
                  if (session.mode === 'exam' && session.phase !== 'debrief') {
                    setShowConfirmExitExamModal(true);
                    return;
                  }
                  playerRef.current?.pause();
                  setSession(null);
                }}
                data-testid="l1-change-episode-btn"
              >
                Đổi bài
              </Button>
              <div className="hidden md:flex items-center gap-2 min-w-0">
                <Pill tone={isExamSurface ? 'exam' : 'listening'}>
                  Part {session.episode.part} ·{' '}
                  {session.isRetry
                    ? 'Ôn câu sai'
                    : session.mode === 'exam'
                      ? session.alreadyDoneExam
                        ? 'Thi thử (làm lại · 0 band)'
                        : 'Thi thử'
                      : formatBandLabel(session.level)}
                </Pill>
                <h1 className="text-sm sm:text-base font-bold truncate" style={{ color: 'var(--color-text)' }}>
                  {session.episode.title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {session.phase === 'preview' && (
                <>
                  <Timer
                    remainingSec={previewRemaining}
                    totalSec={session.config.previewSec}
                    examMode={isExamSurface}
                    size="sm"
                  />
                  <Button
                    variant="primary"
                    skill={isExamSurface ? 'exam' : 'listening'}
                    size="md"
                    className="min-h-[44px]"
                    disabled={
                      trackState.status === 'audio_missing' ||
                      trackState.simulatedMode ||
                      (session.mode === 'exam' && trackState.status !== 'ready')
                    }
                    leftIcon={<Volume2 className="w-4 h-4" />}
                    onClick={handleBeginListening}
                    data-testid="l1-start-listening-btn"
                  >
                    {session.mode === 'exam' && trackState.status === 'loading'
                      ? 'Đang tải...'
                      : 'Bắt đầu nghe'}
                  </Button>
                </>
              )}

              {session.phase === 'review' && (
                <Timer
                  remainingSec={reviewRemaining}
                  totalSec={session.config.reviewSec}
                  examMode={true}
                  size="sm"
                />
              )}

              {(session.phase === 'listening' || session.phase === 'review') && (
                <Button
                  variant="primary"
                  skill={isExamSurface ? 'exam' : 'listening'}
                  size="md"
                  className="min-h-[44px]"
                  disabled={!submitCheck.allowed}
                  title={submitCheck.reasonVi}
                  onClick={handleRequestSubmit}
                  data-testid="l1-submit-btn"
                >
                  Nộp bài
                </Button>
              )}
            </div>
          </div>

          {session.phase !== 'preview' && (
            <div className="hidden md:block">
              <TrackPlayer
                status={trackState.status}
                currentTime={trackState.currentTime}
                duration={trackState.duration || session.episode.audio.durationSec}
                rate={trackState.rate}
                volume={trackState.volume}
                muted={trackState.muted}
                examMode={session.config.examLocked}
                disablePause={!session.config.allowPause}
                simulatedMode={trackState.simulatedMode}
                autoplayBlocked={trackState.autoplayBlocked}
                onPlay={() => {
                  playerRef.current?.unlock();
                  void playerRef.current?.play();
                }}
                onPause={() => playerRef.current?.pause()}
                onSeek={
                  session.config.allowSeek ? (sec) => playerRef.current?.seek(sec) : undefined
                }
                onRewind={
                  session.config.allowRewind ? (s) => playerRef.current?.rewind(s) : undefined
                }
                onRateChange={
                  session.config.allowRateChange
                    ? (r: PlaybackRate) => playerRef.current?.setRate(r)
                    : undefined
                }
                onVolumeChange={(v) => playerRef.current?.setVolume(v)}
                onToggleMute={() => playerRef.current?.setMuted(!trackState.muted)}
                onRetryLoad={() => {
                  playerRef.current?.load(session.episode.audio.path, {
                    durationHintSec: session.episode.audio.durationSec,
                    examLocked: session.config.examLocked,
                  });
                }}
              />
            </div>
          )}
        </div>
      </header>

      {/* Main Content Split — trên mobile hiện câu hỏi ngay top <= 80px (SR-42, B5) */}
      <main className="order-1 md:order-2 flex-1 max-w-6xl w-full mx-auto px-2.5 sm:px-4 pt-1.5 pb-3 md:py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        <div className="lg:col-span-8 space-y-2.5 sm:space-y-4">
          {session.episode.questionGroups.map((group, gIdx) => (
            <div
              key={group.groupId}
              data-testid={gIdx === 0 ? 'l1-first-question-group' : undefined}
            >
              {renderQuestionGroup(group)}
            </div>
          ))}
        </div>

        {/* Right Sidebar: Banners, Dimmed Waveform & Prediction summary (CẤM kịch bản mô phỏng trong pha nghe/Exam — L1-01, SR-23) */}
        <aside className="lg:col-span-4 space-y-3 sm:space-y-4 lg:sticky lg:top-28">
          {session.phase === 'preview' && (() => {
            const hasCompletionQuestions = session.episode.questionGroups.some(
              (g) =>
                g.type === 'form_completion' ||
                g.type === 'note_completion' ||
                g.type === 'table_completion' ||
                g.type === 'summary_completion' ||
                g.type === 'sentence_completion' ||
                g.type === 'flowchart_completion' ||
                g.type === 'short_answer',
            );
            return (
              <div
                className="p-3 rounded-[var(--radius-md)] border text-xs sm:text-sm"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-listening) 10%, var(--color-surface))',
                  borderColor: 'color-mix(in srgb, var(--color-listening) 35%, var(--color-border))',
                }}
                data-testid="l1-preview-banner"
              >
                <strong>Pha 1 · Đọc trước câu hỏi (30s):</strong>{' '}
                {session.config.allowPredictions && hasCompletionQuestions
                  ? 'Đọc lướt câu hỏi và bấm chip đoán loại đáp án (+2 XP/đúng) trước khi audio chạy.'
                  : session.config.allowPredictions
                    ? 'Đọc lướt câu hỏi và vị trí trước khi audio chạy.'
                    : 'Đọc nhanh toàn bộ câu hỏi. Audio sẽ tự chạy khi hết 30 giây và chỉ phát 1 lần.'}
              </div>
            );
          })()}

          {session.phase === 'review' && (
            <div
              className="p-3 rounded-[var(--radius-md)] border text-xs sm:text-sm"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface))',
                borderColor: 'var(--color-partial)',
              }}
              data-testid="l1-review-banner"
            >
              <strong>Pha 3 · Soát lại đáp án (30s):</strong> Kiểm tra chính tả, số nhiều (-s) và giới hạn từ trước khi tự động nộp bài.
            </div>
          )}

          {trackState.status === 'audio_missing' && (
            <div
              className="p-3 rounded-[var(--radius-md)] border text-xs sm:text-sm space-y-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-wrong) 12%, var(--color-surface))',
                borderColor: 'var(--color-wrong)',
              }}
              data-testid="l1-audio-missing-banner"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-wrong)' }} />
                <span>Không tải được file MP3 của bài nghe này. Không thể bắt đầu phiên khi thiếu âm thanh.</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    playerRef.current?.load(session.episode.audio.path, {
                      durationHintSec: session.episode.audio.durationSec,
                      examLocked: session.config.examLocked,
                    });
                  }}
                >
                  Thử tải lại MP3
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    playerRef.current?.pause();
                    setSession(null);
                  }}
                >
                  Đổi bài khác
                </Button>
              </div>
            </div>
          )}

          {tabHiddenWarning && (
            <div
              className="p-3 rounded-[var(--radius-md)] border text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-wrong) 12%, var(--color-surface))',
                borderColor: 'var(--color-wrong)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-wrong)' }} />
              <span>Bạn vừa chuyển khỏi tab trong lúc Thi thử đang chạy — audio vẫn tiếp tục phát giống thi máy thật.</span>
            </div>
          )}

          <Card padding="md" className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              Tiến độ bài nghe
            </div>
            <Waveform
              seed={session.episode.id}
              durationSec={trackState.duration || session.episode.audio.durationSec}
              currentTimeSec={trackState.currentTime}
              showMarkers={false}
              dimmed={true}
              interactive={session.config.allowSeek && session.phase !== 'preview'}
              onSeek={session.config.allowSeek ? (sec) => playerRef.current?.seek(sec) : undefined}
              height={54}
            />
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              {session.episode.contextEn}
            </p>
          </Card>

          {predictionEntries.length > 0 && (
            <Card padding="md" className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                Dự đoán trước khi nghe
              </div>
              <div className="flex flex-wrap gap-1.5">
                {predictionEntries.map(([qid, pred]) => {
                  const q = flatQuestions.find((f) => f.question.qid === qid)?.question;
                  const label = PREDICTION_OPTIONS.find((p) => p.id === pred)?.labelVi ?? pred;
                  return (
                    <Pill key={qid} tone="listening">
                      Q{q?.number}: {label}
                    </Pill>
                  );
                })}
              </div>
            </Card>
          )}
        </aside>
      </main>

      {/* Bottom QuestionNav (chỉ sticky trên desktop để tránh chồng thanh audio đáy ở mobile) */}
      <footer
        className="order-3 px-3 sm:px-4 py-2.5 md:py-3 border-t md:sticky md:bottom-0 z-10"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="max-w-6xl mx-auto">
          {/* Wrapper ensures QuestionNav buttons ≥ 44×44 px tap target (REVIEW-A #2, REVIEW-B #8) */}
          <div className="[&_button]:min-h-[44px] [&_button]:min-w-[44px]">
          <QuestionNav
            items={navItems}
            currentQid={session.currentQid}
            onSelect={(qid) => setSession((prev) => (prev ? setCurrentQid(prev, qid) : prev))}
            onToggleFlag={(qid) => setSession((prev) => (prev ? toggleFlag(prev, qid) : prev))}
          />
          </div>
        </div>
      </footer>

      {/* Early submit confirmation modal (Training mode only) */}
      <Modal
        open={showConfirmEarlyModal}
        onClose={() => setShowConfirmEarlyModal(false)}
        title="Audio chưa phát xong — nộp bài sớm?"
      >
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            Bạn vẫn đang nghe dở bài. Nếu nộp ngay bây giờ, hệ thống sẽ chấm các câu bạn đã điền và chuyển sang màn hình Debrief phân tích bẫy.
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowConfirmEarlyModal(false)}>
              Nghe tiếp
            </Button>
            <Button variant="primary" skill="listening" onClick={handleGradeAndEnterDebrief}>
              Chấm bài ngay
            </Button>
          </div>
        </div>
      </Modal>
      {/* Exit Exam confirmation modal (L1-09) */}
      <Modal
        open={showConfirmExitExamModal}
        onClose={() => setShowConfirmExitExamModal(false)}
        title="Thoát giữa bài Exam?"
      >
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            Bạn đang làm chế độ Exam. Nếu đổi bài bây giờ, lượt nghe này sẽ dừng và không tính Band Listening.
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowConfirmExitExamModal(false)}>
              Tiếp tục làm bài
            </Button>
            <Button
              variant="primary"
              skill="exam"
              onClick={() => {
                setShowConfirmExitExamModal(false);
                playerRef.current?.pause();
                setSession(null);
              }}
              data-testid="l1-confirm-exit-exam-btn"
            >
              Thoát bài Exam
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default L1TrapDetector;
