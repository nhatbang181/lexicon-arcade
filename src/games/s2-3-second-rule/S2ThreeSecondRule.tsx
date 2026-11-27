import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Compass,
  Headphones,
  Mic,
  MicOff,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Timer as TimerIcon,
  Zap,
} from 'lucide-react';
import {
  createAudioRecorder,
  createMicVadMonitor,
  isAudioRecordingSupported,
  stopMediaStream,
  type AudioRecorder,
  type MediaStreamLike,
  type MicVadMonitor,
  type VadSummary,
} from '../../core/speech';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { Button, Card, Pill, RecapScreen, Skeleton } from '../../design/components';
import { emitProfileUpdated } from '../_shared/charms';
import type { GameProps } from '../registry';
import {
  S2_COMMUTE_DEFAULT_SEC,
  S2_CONTINUOUS_SESSION_SIZE,
  S2_PAUSE_BREAK_SEC,
  S2_PEEL_FRAMEWORK,
  S2_REPLAY_432_LIMITS_SEC,
  S2_START_RULE_SEC,
  S2_STEERING_AXES,
  buildReplay432RoundMetric,
  compareReplay432Rounds,
  evaluateContinuousTurn,
  formatMmSs,
  recordS2FluencyAndAwardXp,
  selectPromptCards,
  type ContinuousTurnResult,
  type Replay432RoundMetric,
  type S2FluencyRecordXpOutcome,
  type S2RoundMode,
  type S2TargetBetSec,
} from './engine';
import {
  loadS2ContentBundle,
  type S2ContentBundle,
  type S2PromptCard,
} from './s2Loader';

type S2Stage = 'setup' | 'playing' | 'summary';

const TARGET_BETS: readonly S2TargetBetSec[] = [30, 60, 90];

const MODE_META: ReadonlyArray<{
  id: S2RoundMode;
  titleVi: string;
  badgeVi: string;
  descVi: string;
  iconPath: string;
}> = [
  {
    id: 'continuous',
    titleVi: 'Liền mạch 30 / 60 / 90s',
    badgeVi: 'Quy tắc ≤ 3s ⚡',
    descVi: 'Cược mốc 30/60/90s trước mỗi câu, vào bài ≤ 3s và giữ mạch không ngập ngừng > 1s (6 câu).',
    iconPath: 'assets/icons/fluent/ui/rocket.webp',
  },
  {
    id: 'replay_432',
    titleVi: '4/3/2 Replay',
    badgeVi: "2' → 1'30\" → 1'",
    descVi: 'Nói cùng 1 chủ đề qua 3 vòng rút ngắn thời gian để tăng mật độ nói và giảm ngắt quãng.',
    iconPath: 'assets/icons/fluent/ui/clock.webp',
  },
  {
    id: 'commute',
    titleVi: 'Commute Monologue 60"',
    badgeVi: 'Rảnh tay · Không chấm',
    descVi: 'Màn tối 1 nút lớn để luyện nói khi đi đường, hỗ trợ khung PEEL và 4 trục lái mở ý.',
    iconPath: 'assets/icons/fluent/ui/compass.webp',
  },
];

export const S2ThreeSecondRule: React.FC<GameProps> = ({
  mode,
  level,
  onExit,
  nextTask,
  onNextTask,
}) => {
  const [bundle, setBundle] = useState<S2ContentBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [roundMode, setRoundMode] = useState<S2RoundMode>(() =>
    mode === 'sprint' ? 'continuous' : 'continuous',
  );
  const [stage, setStage] = useState<S2Stage>('setup');
  const [sessionSeed, setSessionSeed] = useState(0);

  // Continuous mode state
  const [promptIndex, setPromptIndex] = useState(0);
  const [betTargetSec, setBetTargetSec] = useState<S2TargetBetSec>(60);
  const [continuousResults, setContinuousResults] = useState<ContinuousTurnResult[]>([]);
  const [lastTurnResult, setLastTurnResult] = useState<ContinuousTurnResult | null>(null);

  // 4/3/2 Replay state
  const [replayRoundIdx, setReplayRoundIdx] = useState<0 | 1 | 2>(0);
  const [replayMetrics, setReplayMetrics] = useState<Replay432RoundMetric[]>([]);

  // Commute mode state
  const [commutePromptIdx, setCommutePromptIdx] = useState(0);
  const [showCommuteScaffolds, setShowCommuteScaffolds] = useState(() => level <= 3);
  const [commuteCompletedCount, setCommuteCompletedCount] = useState(0);

  // Live audio / VAD / timer state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveRms, setLiveRms] = useState(0);
  const [liveFastStart, setLiveFastStart] = useState<boolean | null>(null);
  const [livePauseWarning, setLivePauseWarning] = useState(false);
  const [liveBreaksCount, setLiveBreaksCount] = useState(0);
  const [micFallbackNote, setMicFallbackNote] = useState<string | null>(null);

  // Session completion
  const [xpOutcome, setXpOutcome] = useState<S2FluencyRecordXpOutcome | null>(null);
  const [sessionSaved, setSessionSaved] = useState(false);
  const sessionStartedAtRef = useRef<number>(Date.now());

  // Strict resource refs for 0 AudioContext / MediaStream leaks
  const recorderRef = useRef<AudioRecorder | null>(null);
  const vadMonitorRef = useRef<MicVadMonitor | null>(null);
  const streamRef = useRef<MediaStreamLike | null>(null);
  const tickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rmsTraceRef = useRef<number[]>([]);
  const turnStartPerfRef = useRef<number>(0);
  const lastSilenceBreakMarkRef = useRef<number>(0);
  const mountedRef = useRef(true);

  const micSupported = useMemo(() => isAudioRecordingSupported(), []);

  const cleanupAudioResources = useCallback(() => {
    if (tickTimerRef.current !== null) {
      clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (vadMonitorRef.current) {
      try {
        vadMonitorRef.current.stop();
      } catch {
        // Ignore stop errors during cleanup
      }
      vadMonitorRef.current = null;
    }
    if (recorderRef.current) {
      try {
        recorderRef.current.dispose();
      } catch {
        // Ignore dispose errors
      }
      recorderRef.current = null;
    }
    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    void loadS2ContentBundle()
      .then((data) => {
        if (active) setBundle(data);
      })
      .catch(() => {
        if (active) setLoadError('Không tải được kho chủ đề S2. Hãy thử tải lại.');
      });
    return () => {
      active = false;
      mountedRef.current = false;
      cleanupAudioResources();
    };
  }, [cleanupAudioResources]);

  const continuousPrompts = useMemo<S2PromptCard[]>(() => {
    if (!bundle) return [];
    return selectPromptCards(bundle.continuousPool, S2_CONTINUOUS_SESSION_SIZE, sessionSeed);
  }, [bundle, sessionSeed]);

  const replayPrompt = useMemo<S2PromptCard | null>(() => {
    if (!bundle || bundle.replay432Pool.length === 0) return null;
    return bundle.replay432Pool[sessionSeed % bundle.replay432Pool.length];
  }, [bundle, sessionSeed]);

  const commutePrompts = useMemo<S2PromptCard[]>(() => {
    if (!bundle) return [];
    return selectPromptCards(bundle.commutePool, 10, sessionSeed);
  }, [bundle, sessionSeed]);

  const activePrompt: S2PromptCard | null = useMemo(() => {
    if (roundMode === 'continuous') return continuousPrompts[promptIndex] ?? null;
    if (roundMode === 'replay_432') return replayPrompt;
    return commutePrompts[commutePromptIdx % Math.max(1, commutePrompts.length)] ?? null;
  }, [roundMode, continuousPrompts, promptIndex, replayPrompt, commutePrompts, commutePromptIdx]);

  const startSession = useCallback(
    (selectedMode: S2RoundMode) => {
      cleanupAudioResources();
      sessionStartedAtRef.current = Date.now();
      setRoundMode(selectedMode);
      setPromptIndex(0);
      setContinuousResults([]);
      setLastTurnResult(null);
      setReplayRoundIdx(0);
      setReplayMetrics([]);
      setCommutePromptIdx(0);
      setCommuteCompletedCount(0);
      setXpOutcome(null);
      setSessionSaved(false);
      setIsRecording(false);
      setElapsedSec(0);
      setLiveRms(0);
      setLiveFastStart(null);
      setLivePauseWarning(false);
      setLiveBreaksCount(0);
      setMicFallbackNote(null);
      setStage('playing');
    },
    [cleanupAudioResources],
  );

  const finalizeAndPersistSession = useCallback(
    async (
      finalMode: S2RoundMode,
      finalContinuous: readonly ContinuousTurnResult[],
      finalReplay: readonly Replay432RoundMetric[],
    ) => {
      if (sessionSaved) return;
      setSessionSaved(true);

      const now = Date.now();
      let xpToAward = 0;
      let outcome: S2FluencyRecordXpOutcome | null = null;

      if (finalMode === 'continuous') {
        const bestRun = finalContinuous.reduce(
          (max, r) => Math.max(max, r.longestContinuousRunSec),
          0,
        );
        outcome = await recordS2FluencyAndAwardXp(bestRun, now, undefined, {
          persistDailyLedger: false,
        });
        xpToAward = outcome.xpResult.awardedXp;
      } else if (finalMode === 'replay_432') {
        const bestSpeech = finalReplay.reduce(
          (max, r) => Math.max(max, r.speechDurationSec),
          0,
        );
        outcome = await recordS2FluencyAndAwardXp(bestSpeech, now, undefined, {
          persistDailyLedger: false,
        });
        xpToAward = outcome.xpResult.awardedXp;
      }

      if (mountedRef.current) {
        setXpOutcome(outcome);
      }

      // Commute is ungraded: save lightweight practice log with 0 XP and no band impact
      const items =
        finalMode === 'continuous'
          ? finalContinuous.map((r) => ({
              itemId: r.promptId,
              correct: r.achievedTier >= 30,
              responseTimeMs:
                r.startLatencySec !== null ? Math.round(r.startLatencySec * 1000) : undefined,
            }))
          : finalMode === 'replay_432'
            ? finalReplay.map((r) => ({
                itemId: `${replayPrompt?.id ?? 'replay'}_r${r.roundIndex + 1}`,
                correct: r.speechDensityPct >= 60,
              }))
            : [{ itemId: activePrompt?.id ?? 'commute', correct: true }];

      const score = items.filter((it) => it.correct).length;

      try {
        await attemptRepo.saveSession({
          attempt: {
            gameId: 's2',
            mode: mode === 'sprint' ? 'sprint' : 'training',
            startedAt: sessionStartedAtRef.current,
            endedAt: now,
            score: finalMode === 'commute' ? 0 : score,
            total: finalMode === 'commute' ? 0 : items.length,
            xp: finalMode === 'commute' ? 0 : xpToAward,
            items,
            turnKind: 'production',
          },
        });
        emitProfileUpdated();
      } catch {
        // Non-blocking storage fallback
      }
    },
    [sessionSaved, mode, replayPrompt?.id, activePrompt?.id],
  );

  const stopSpeakingTurn = useCallback(async () => {
    const measuredElapsed =
      turnStartPerfRef.current > 0
        ? Math.max(0.2, (performance.now() - turnStartPerfRef.current) / 1000)
        : elapsedSec;

    if (tickTimerRef.current !== null) {
      clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }

    let vadSummary: VadSummary | null = null;
    if (vadMonitorRef.current) {
      try {
        vadSummary = vadMonitorRef.current.stop();
      } catch {
        vadSummary = null;
      }
      vadMonitorRef.current = null;
    }

    if (recorderRef.current) {
      try {
        await recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      } finally {
        recorderRef.current.dispose();
        recorderRef.current = null;
      }
    }

    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }

    if (!mountedRef.current) return;

    setIsRecording(false);
    setLiveRms(0);
    setLivePauseWarning(false);

    const trace = [...rmsTraceRef.current];
    rmsTraceRef.current = [];

    if (roundMode === 'continuous' && activePrompt) {
      const turnRes = evaluateContinuousTurn({
        promptId: activePrompt.id,
        betTargetSec,
        elapsedSec: measuredElapsed,
        vadSummary,
        rmsTrace: trace,
        frameIntervalMs: 40,
        manualStartLatencySec: vadSummary ? undefined : Math.min(2.2, measuredElapsed),
      });
      setLastTurnResult(turnRes);
      setContinuousResults((prev) => [...prev, turnRes]);
    } else if (roundMode === 'replay_432') {
      const metric = buildReplay432RoundMetric({
        roundIndex: replayRoundIdx,
        elapsedSec: measuredElapsed,
        vadSummary,
        rmsTrace: trace,
        frameIntervalMs: 40,
        manualStartLatencySec: vadSummary ? undefined : 1.4,
      });
      const updated = [...replayMetrics.filter((r) => r.roundIndex !== replayRoundIdx), metric];
      setReplayMetrics(updated);
      if (replayRoundIdx === 2) {
        setStage('summary');
        void finalizeAndPersistSession('replay_432', continuousResults, updated);
      }
    } else if (roundMode === 'commute') {
      setCommuteCompletedCount((c) => c + 1);
    }
  }, [
    elapsedSec,
    roundMode,
    activePrompt,
    betTargetSec,
    replayRoundIdx,
    replayMetrics,
    continuousResults,
    finalizeAndPersistSession,
  ]);

  const startSpeakingTurn = useCallback(async () => {
    if (isRecording) return;
    cleanupAudioResources();
    setMicFallbackNote(null);
    setLastTurnResult(null);
    setElapsedSec(0);
    setLiveRms(0);
    setLiveFastStart(null);
    setLivePauseWarning(false);
    setLiveBreaksCount(0);
    rmsTraceRef.current = [];
    lastSilenceBreakMarkRef.current = 0;

    turnStartPerfRef.current = performance.now();

    if (micSupported) {
      try {
        const rec = createAudioRecorder({ timesliceMs: 250 });
        recorderRef.current = rec;
        const stream = await rec.start();
        if (!mountedRef.current) {
          stopMediaStream(stream);
          void rec.stop().catch(() => {});
          recorderRef.current = null;
          return;
        }
        streamRef.current = stream;

        const vad = createMicVadMonitor({
          calibrationDurationMs: 250,
          silenceTimeoutMs: null,
          minPauseMs: 500,
          onSpeechStart: (ev) => {
            if (!mountedRef.current) return;
            setLiveFastStart((prev) =>
              prev === null ? ev.startLatencyMs / 1000 <= S2_START_RULE_SEC : prev,
            );
          },
          onFrame: (snap) => {
            if (!mountedRef.current) return;
            rmsTraceRef.current.push(snap.rms);
            setLiveRms(Math.min(1, snap.rms * 6));
            const pausingLong = !snap.isSpeaking && snap.silenceDurationMs > S2_PAUSE_BREAK_SEC * 1000;
            setLivePauseWarning(pausingLong);
            if (pausingLong && snap.timestampMs - lastSilenceBreakMarkRef.current > 1500) {
              lastSilenceBreakMarkRef.current = snap.timestampMs;
              setLiveBreaksCount((c) => c + 1);
            }
          },
        });
        vadMonitorRef.current = vad;
        try {
          vad.start(stream as unknown as MediaStream);
        } catch {
          // AudioContext unavailable in headless env; keep timer running cleanly
        }
      } catch {
        cleanupAudioResources();
        setMicFallbackNote(
          'Không mở được micro — đang chuyển sang chế độ canh giờ tự nói (không cần mic).',
        );
        setLiveFastStart(true);
      }
    } else {
      setMicFallbackNote(
        'Thiết bị không hỗ trợ ghi âm trực tiếp — bạn vẫn luyện nói với đồng hồ đếm quy tắc 3 giây.',
      );
      setLiveFastStart(true);
    }

    setIsRecording(true);
    const limitForMode =
      roundMode === 'replay_432'
        ? S2_REPLAY_432_LIMITS_SEC[replayRoundIdx]
        : roundMode === 'commute'
          ? S2_COMMUTE_DEFAULT_SEC
          : null;

    tickTimerRef.current = setInterval(() => {
      const sec = Math.max(0, (performance.now() - turnStartPerfRef.current) / 1000);
      setElapsedSec(sec);
      if (limitForMode !== null && sec >= limitForMode) {
        void stopSpeakingTurn();
      }
    }, 100);
  }, [isRecording, cleanupAudioResources, micSupported, roundMode, replayRoundIdx, stopSpeakingTurn]);

  const handleNextContinuousQuestion = useCallback(() => {
    cleanupAudioResources();
    setLastTurnResult(null);
    setElapsedSec(0);
    setLiveFastStart(null);
    setLiveBreaksCount(0);
    if (promptIndex + 1 >= continuousPrompts.length) {
      setStage('summary');
      void finalizeAndPersistSession('continuous', continuousResults, replayMetrics);
    } else {
      setPromptIndex((idx) => idx + 1);
    }
  }, [
    cleanupAudioResources,
    promptIndex,
    continuousPrompts.length,
    finalizeAndPersistSession,
    continuousResults,
    replayMetrics,
  ]);

  const handleAdvanceReplayRound = useCallback(() => {
    cleanupAudioResources();
    setElapsedSec(0);
    setLiveFastStart(null);
    setLiveBreaksCount(0);
    if (replayRoundIdx < 2) {
      setReplayRoundIdx((idx) => (idx + 1) as 0 | 1 | 2);
    }
  }, [cleanupAudioResources, replayRoundIdx]);

  const handleSwitchMode = useCallback(
    (nextMode: S2RoundMode) => {
      cleanupAudioResources();
      setIsRecording(false);
      setRoundMode(nextMode);
      setStage('setup');
    },
    [cleanupAudioResources],
  );

  const replayComparison = useMemo(
    () => compareReplay432Rounds(replayMetrics),
    [replayMetrics],
  );

  if (loadError) {
    return (
      <Card padding="lg" className="max-w-2xl mx-auto text-center space-y-4">
        <p className="text-sm font-medium" style={{ color: 'var(--color-wrong)' }}>
          {loadError}
        </p>
        <Button variant="secondary" onClick={() => onExit()}>
          Quay lại
        </Button>
      </Card>
    );
  }

  if (!bundle) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // SETUP SCREEN
  // -------------------------------------------------------------------------
  if (stage === 'setup') {
    return (
      <div
        className="max-w-3xl mx-auto space-y-3 sm:space-y-4 overflow-x-hidden"
        data-testid="s2-setup"
      >
        <Card skillAccent="speaking" padding="md" className="space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/games/s2.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={36}
                height={36}
                className={`w-9 h-9 shrink-0 object-contain ${mode !== 'exam' ? 'lexi-idle-breathe' : ''}`}
              />
              <Pill tone="speaking" icon={<Zap className="w-3.5 h-3.5" />}>
                S2 · 3-Second Rule
              </Pill>
              <Pill tone="neutral">Speaking Fluency · 0 AI nặng</Pill>
            </div>
            <span className="text-xs shrink-0" style={{ color: 'var(--color-text-dim)' }}>
              Cấp độ {level} · 5–8 phút
            </span>
          </div>

          <div className="space-y-1">
            <h2
              className="font-display text-xl sm:text-2xl font-extrabold"
              style={{ color: 'var(--color-text)' }}
            >
              Phá thói quen dịch — Bắt đầu nói trong ≤ 3 giây
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              Chỉ dùng cảm biến âm lượng VAD cục bộ, không gọi mô hình ASR nặng. Chọn 1 trong 3 vòng luyện độ trôi chảy chuẩn Band 8.
            </p>
          </div>

          {/* Mode selector cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
            {MODE_META.map((item) => {
              const selected = roundMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoundMode(item.id)}
                  data-testid={`s2-mode-${item.id}`}
                  aria-pressed={selected}
                  className="text-left p-3 sm:p-3.5 rounded-[var(--radius-md)] border transition-transform active:scale-[0.98] min-h-[44px] cursor-pointer space-y-1.5"
                  style={{
                    backgroundColor: selected
                      ? 'color-mix(in srgb, var(--color-speaking) 14%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: selected ? 'var(--color-speaking)' : 'var(--color-border)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={`${import.meta.env.BASE_URL}${item.iconPath}`}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      width={32}
                      height={32}
                      className="w-8 h-8 shrink-0 object-contain"
                    />
                    <span
                      className="text-sm font-bold leading-snug"
                      style={{ color: 'var(--color-text)' }}
                    >
                      {item.titleVi}
                    </span>
                  </div>
                  <Pill tone={selected ? 'speaking' : 'neutral'}>{item.badgeVi}</Pill>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {item.descVi}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Bet selector preview for Continuous mode */}
          {roundMode === 'continuous' && (
            <div
              className="p-3 rounded-[var(--radius-md)] border space-y-2"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                  Cược mốc liền mạch mặc định
                </span>
                <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Trượt 90s vẫn ghi nhận mốc 30s / 60s
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {TARGET_BETS.map((sec) => {
                  const active = betTargetSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setBetTargetSec(sec)}
                      data-testid={`s2-bet-${sec}`}
                      aria-pressed={active}
                      className="min-h-[44px] min-w-[84px] px-4 rounded-[var(--radius-md)] border text-sm font-bold tabular-nums cursor-pointer"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        backgroundColor: active
                          ? 'color-mix(in srgb, var(--color-speaking) 20%, var(--color-surface))'
                          : 'var(--color-surface)',
                        borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                        color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                      }}
                    >
                      {sec}s {sec === 90 ? '★ Mastery' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button variant="ghost" onClick={() => onExit()}>
              Thoát
            </Button>
            <Button
              variant="primary"
              skill="speaking"
              size="lg"
              leftIcon={<Play className="w-4 h-4" />}
              onClick={() => startSession(roundMode)}
              data-testid="s2-start-btn"
            >
              Bắt đầu vòng luyện
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // SUMMARY SCREEN
  // -------------------------------------------------------------------------
  if (stage === 'summary') {
    if (roundMode === 'replay_432') {
      return (
        <div className="max-w-3xl mx-auto space-y-5 overflow-x-hidden" data-testid="s2-summary-432">
          <Card skillAccent="speaking" padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Pill tone="correct" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                Hoàn thành 4/3/2 Replay
              </Pill>
              <Pill tone="speaking">
                {xpOutcome && xpOutcome.xpResult.awardedXp > 0
                  ? `+${xpOutcome.xpResult.awardedXp} Mastery XP`
                  : 'Đã lưu tiến độ'}
              </Pill>
            </div>
            <h3 className="font-display text-xl font-bold" style={{ color: 'var(--color-text)' }}>
              So sánh mật độ nói qua 3 cột (Lần 1 → Lần 2 → Lần 3)
            </h3>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              {replayComparison.summaryVi}
            </p>

            {/* 3 comparison columns */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-testid="s2-432-columns">
              {replayComparison.rounds.map((r) => (
                <div
                  key={r.roundIndex}
                  className="p-3.5 rounded-[var(--radius-md)] border space-y-2"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--color-speaking)' }}>
                    {r.labelVi}
                  </div>
                  <div className="space-y-1 text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--color-text-dim)' }}>Mật độ nói:</span>
                      <strong style={{ color: 'var(--color-text)' }}>{r.speechDensityPct}%</strong>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--color-text-dim)' }}>Tốc độ ước tính:</span>
                      <strong style={{ color: 'var(--color-text)' }}>{r.estimatedRateSpm} âm/phút</strong>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--color-text-dim)' }}>Ngập ngừng &gt; 1s:</span>
                      <strong
                        style={{
                          color: r.pausesOver1s === 0 ? 'var(--color-correct)' : 'var(--color-partial)',
                        }}
                      >
                        {r.pausesOver1s} lần
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {xpOutcome && (
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {xpOutcome.noteVi}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={() => {
                  setSessionSeed((s) => s + 1);
                  startSession('replay_432');
                }}
              >
                Chủ đề mới
              </Button>
              <Button variant="primary" skill="speaking" onClick={() => onExit()}>
                Về Hôm nay
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    const total = continuousResults.length;
    const fastStarts = continuousResults.filter((r) => r.fastStart).length;
    const bestRunSec = continuousResults.reduce(
      (max, r) => Math.max(max, r.longestContinuousRunSec),
      0,
    );
    const tierHits = continuousResults.filter((r) => r.achievedTier >= 30).length;
    const accuracyPct = total > 0 ? Math.round((tierHits / total) * 100) : 0;

    return (
      <div className="max-w-3xl mx-auto space-y-4 overflow-x-hidden" data-testid="s2-summary-continuous">
        <RecapScreen
          scoreLabel={`${bestRunSec}s`}
          xpEarned={xpOutcome?.xpResult.awardedXp ?? 0}
          accuracyPercent={accuracyPct}
          winStatement={
            xpOutcome?.noteVi ??
            `Vào bài ≤ 3s ở ${fastStarts}/${total} câu · Chuỗi liền mạch dài nhất ${bestRunSec}s.`
          }
          nextTask={nextTask}
          onNextTask={onNextTask}
          onGoToday={() => onExit({ bestRunSec, fastStarts, total })}
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // MODE C: COMMUTE MONOLOGUE 60" (Hands-free dark minimal UI, 1 huge button, ungraded)
  // -------------------------------------------------------------------------
  if (roundMode === 'commute') {
    const remainingSec = Math.max(0, S2_COMMUTE_DEFAULT_SEC - elapsedSec);
    return (
      <div
        className="max-w-xl mx-auto space-y-4 overflow-x-hidden"
        data-testid="s2-commute-view"
      >
        <div
          className="rounded-[var(--radius-xl)] border p-5 sm:p-6 space-y-5"
          style={{
            backgroundColor: 'var(--color-boss-dim)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Pill tone="neutral" icon={<Moon className="w-3.5 h-3.5" />}>
              Commute 60&quot; · Không chấm điểm
            </Pill>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCommuteScaffolds((v) => !v)}
                className="min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-dim)',
                }}
              >
                {showCommuteScaffolds ? 'Ẩn gợi ý PEEL' : 'Hiện gợi ý PEEL'}
              </button>
              <Button variant="ghost" size="sm" onClick={() => handleSwitchMode('commute')}>
                Đổi vòng
              </Button>
            </div>
          </div>

          {activePrompt && (
            <div className="space-y-2 text-center">
              <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--color-text-faint)' }}>
                Chủ đề · {activePrompt.topic}
              </span>
              <h3
                className="text-lg sm:text-xl font-bold leading-snug"
                style={{ color: 'var(--color-text)' }}
              >
                {activePrompt.promptEn}
              </h3>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {activePrompt.promptVi}
              </p>
            </div>
          )}

          {/* Large hands-free timer & single mega button */}
          <div className="flex flex-col items-center gap-4 py-2">
            <div
              className="text-5xl font-extrabold tabular-nums"
              style={{
                fontFamily: 'var(--font-mono)',
                color: isRecording ? 'var(--color-speaking)' : 'var(--color-text)',
              }}
              data-testid="s2-commute-timer"
            >
              {formatMmSs(remainingSec)}
            </div>

            <button
              type="button"
              onClick={() => (isRecording ? void stopSpeakingTurn() : void startSpeakingTurn())}
              data-testid="s2-commute-mega-btn"
              className="w-full max-w-sm min-h-[96px] rounded-[var(--radius-xl)] border-2 flex flex-col items-center justify-center gap-1.5 font-display text-lg font-extrabold cursor-pointer active:scale-[0.97] transition-transform"
              style={{
                backgroundColor: isRecording
                  ? 'var(--color-speaking)'
                  : 'color-mix(in srgb, var(--color-speaking) 18%, var(--color-surface))',
                borderColor: 'var(--color-speaking)',
                color: isRecording ? 'var(--color-on-accent)' : 'var(--color-text)',
              }}
            >
              {isRecording ? (
                <>
                  <Square className="w-6 h-6" aria-hidden="true" />
                  <span>Chạm để dừng nói</span>
                </>
              ) : (
                <>
                  <Headphones className="w-6 h-6" aria-hidden="true" />
                  <span>Chạm 1 nút · Nói tự do 60s</span>
                </>
              )}
            </button>

            <p className="text-xs text-center" style={{ color: 'var(--color-text-faint)' }}>
              Chỉ theo dõi thời gian khi đi đường — không chấm điểm, không trừ chuỗi. Đã nói: {commuteCompletedCount} lượt.
            </p>
          </div>

          {micFallbackNote && (
            <p className="text-xs text-center" style={{ color: 'var(--color-partial)' }}>
              {micFallbackNote}
            </p>
          )}

          {/* Soft PEEL + 4 steering axes scaffold (faded at low levels) */}
          {showCommuteScaffolds && (
            <div
              className="space-y-3 pt-2 border-t opacity-75"
              style={{ borderColor: 'var(--color-border-subtle)' }}
              data-testid="s2-commute-scaffolds"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                  Khung ý PEEL (hiện mờ)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {S2_PEEL_FRAMEWORK.map((step) => (
                    <div
                      key={step.code}
                      className="p-2.5 rounded-[var(--radius-sm)] border text-xs"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <span className="font-bold" style={{ color: 'var(--color-speaking)' }}>
                        {step.labelVi}
                      </span>
                      <p className="mt-0.5 italic" style={{ color: 'var(--color-text-dim)' }}>
                        {step.starterEn}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>4 trục lái khi bí ý</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {S2_STEERING_AXES.map((axis) => (
                    <div
                      key={axis.id}
                      className="p-2 rounded-[var(--radius-sm)] border text-xs"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="font-bold" style={{ color: 'var(--color-text)' }}>
                        {axis.labelVi}
                      </div>
                      <div style={{ color: 'var(--color-text-faint)' }}>{axis.cueEn}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button
              variant="secondary"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => {
                cleanupAudioResources();
                setIsRecording(false);
                setElapsedSec(0);
                setCommutePromptIdx((i) => i + 1);
              }}
            >
              Đổi chủ đề khác
            </Button>
            <Button
              variant="primary"
              skill="speaking"
              onClick={() => {
                cleanupAudioResources();
                void finalizeAndPersistSession('commute', continuousResults, replayMetrics);
                onExit({ mode: 'commute', ungraded: true, count: commuteCompletedCount });
              }}
            >
              Xong phiên đi đường
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // MODE A (Continuous) & MODE B (4/3/2 Replay) ACTIVE PLAY VIEW
  // -------------------------------------------------------------------------
  const isReplay = roundMode === 'replay_432';
  const currentLimitSec = isReplay ? S2_REPLAY_432_LIMITS_SEC[replayRoundIdx] : betTargetSec;
  const progressPct = Math.min(100, Math.round((elapsedSec / Math.max(1, currentLimitSec)) * 100));
  const currentReplayDone = replayMetrics.find((r) => r.roundIndex === replayRoundIdx);

  return (
    <div className="max-w-3xl mx-auto space-y-4 overflow-x-hidden" data-testid="s2-playing">
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="speaking" icon={<Zap className="w-3.5 h-3.5" />}>
            {isReplay
              ? `4/3/2 · Vòng ${replayRoundIdx + 1}/3 (${formatMmSs(currentLimitSec)})`
              : `Liền mạch · Câu ${promptIndex + 1}/${continuousPrompts.length}`}
          </Pill>
          {liveFastStart && (
            <Pill tone="correct" data-testid="s2-fast-start-badge">
              ⚡ Vào bài ≤ 3s
            </Pill>
          )}
          {livePauseWarning && (
            <Pill tone="wrong" data-testid="s2-pause-warning">
              Ngừng &gt; 1.0s — nói tiếp ngay!
            </Pill>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={() => handleSwitchMode(roundMode)}>
          Đổi chế độ
        </Button>
      </div>

      {/* Main Prompt Card */}
      <Card skillAccent="speaking" padding="lg" className="space-y-4">
        {activePrompt && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-speaking)' }}>
                {activePrompt.topic}
              </span>
              {!isReplay && !isRecording && !lastTurnResult && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    Cược:
                  </span>
                  {TARGET_BETS.map((sec) => {
                    const active = betTargetSec === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setBetTargetSec(sec)}
                        data-testid={`s2-inline-bet-${sec}`}
                        aria-pressed={active}
                        className="min-h-[44px] min-w-[48px] px-2.5 rounded-[var(--radius-sm)] border text-xs font-bold tabular-nums cursor-pointer"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-speaking) 20%, var(--color-surface))'
                            : 'var(--color-surface-2)',
                          borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                          color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                        }}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <h3
              className="text-lg sm:text-xl font-bold leading-snug"
              style={{ color: 'var(--color-text)' }}
              data-testid="s2-prompt-en"
            >
              {activePrompt.promptEn}
            </h3>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              {activePrompt.promptVi}
            </p>

            {/* Starter frame & keywords */}
            <div
              className="p-3 rounded-[var(--radius-md)] border space-y-1.5"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Khung mở miệng ≤ 3s:
              </div>
              <p className="text-sm italic font-medium" style={{ color: 'var(--color-text)' }}>
                &ldquo;{activePrompt.starterFrameEn}&rdquo;
              </p>
              {activePrompt.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activePrompt.keywords.slice(0, 5).map((kw) => (
                    <Pill key={kw} tone="neutral">
                      {kw}
                    </Pill>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Fluency Progress Bar & Live RMS Meter */}
        <div
          className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: livePauseWarning ? 'var(--color-wrong)' : 'var(--color-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-text)' }}>
              <TimerIcon className="w-4 h-4" style={{ color: 'var(--color-speaking)' }} aria-hidden="true" />
              <span style={{ fontFamily: 'var(--font-mono)' }} data-testid="s2-live-clock">
                {formatMmSs(elapsedSec)} / {formatMmSs(currentLimitSec)}
              </span>
            </span>
            <span className="inline-flex items-center gap-2" style={{ color: 'var(--color-text-dim)' }}>
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đứt mạch &gt; 1s: {liveBreaksCount}</span>
            </span>
          </div>

          {/* Continuous bar */}
          <div
            className="w-full h-3 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--color-surface)' }}
            aria-label="Thanh tiến độ nói liền mạch"
          >
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${progressPct}%`,
                backgroundColor: livePauseWarning
                  ? 'var(--color-wrong)'
                  : progressPct >= 100
                    ? 'var(--color-correct)'
                    : 'var(--color-speaking)',
              }}
            />
          </div>

          {/* Live mic energy indicator */}
          <div className="flex items-center gap-2 text-xs">
            {micSupported ? (
              <Mic className="w-3.5 h-3.5 shrink-0" style={{ color: isRecording ? 'var(--color-speaking)' : 'var(--color-text-faint)' }} />
            ) : (
              <MicOff className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-text-faint)' }} />
            )}
            <div
              className="flex-1 h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface)' }}
            >
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.round(liveRms * 100)}%`,
                  backgroundColor: 'var(--color-correct)',
                }}
              />
            </div>
          </div>
        </div>

        {micFallbackNote && (
          <p className="text-xs" style={{ color: 'var(--color-partial)' }}>
            {micFallbackNote}
          </p>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!isRecording && !lastTurnResult && !currentReplayDone && (
            <Button
              variant="primary"
              skill="speaking"
              size="lg"
              fullWidth
              leftIcon={<Mic className="w-4 h-4" />}
              onClick={() => void startSpeakingTurn()}
              data-testid="s2-record-btn"
            >
              {isReplay
                ? `Bắt đầu Lần ${replayRoundIdx + 1} (${formatMmSs(currentLimitSec)})`
                : `Bắt đầu nói (Cược ${betTargetSec}s · vào bài ≤ 3s)`}
            </Button>
          )}

          {isRecording && (
            <Button
              variant="danger"
              size="lg"
              fullWidth
              leftIcon={<Square className="w-4 h-4" />}
              onClick={() => void stopSpeakingTurn()}
              data-testid="s2-stop-btn"
            >
              Dừng & xem kết quả lượt này
            </Button>
          )}
        </div>

        {/* Continuous Turn Result */}
        {!isReplay && lastTurnResult && (
          <div
            className="p-4 rounded-[var(--radius-md)] border space-y-3"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
              borderColor: lastTurnResult.betWon
                ? 'var(--color-correct)'
                : 'var(--color-border)',
            }}
            data-testid="s2-turn-result"
          >
            <div className="flex flex-wrap items-center gap-2">
              {lastTurnResult.fastStart && <Pill tone="correct">⚡ ≤ 3s</Pill>}
              <Pill tone={lastTurnResult.betWon ? 'correct' : 'partial'}>
                Chuỗi liền mạch: {lastTurnResult.longestContinuousRunSec}s
              </Pill>
              <Pill tone="neutral">
                Mốc ghi nhận: {lastTurnResult.achievedTier > 0 ? `${lastTurnResult.achievedTier}s` : 'Chưa đạt 30s'}
              </Pill>
              <Pill tone={lastTurnResult.pausesOver1s === 0 ? 'correct' : 'partial'}>
                Ngừng &gt; 1s: {lastTurnResult.pausesOver1s}
              </Pill>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
              {lastTurnResult.feedbackVi}
            </p>
            <div className="flex justify-end">
              <Button
                variant="primary"
                skill="speaking"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleNextContinuousQuestion}
                data-testid="s2-next-btn"
              >
                {promptIndex + 1 >= continuousPrompts.length ? 'Xem tổng kết phiên' : 'Câu tiếp theo'}
              </Button>
            </div>
          </div>
        )}

        {/* 4/3/2 Replay Intermediate Result */}
        {isReplay && currentReplayDone && replayRoundIdx < 2 && (
          <div
            className="p-4 rounded-[var(--radius-md)] border space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-speaking)',
            }}
            data-testid="s2-432-round-result"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="speaking">{currentReplayDone.labelVi}</Pill>
              <Pill tone="correct">Mật độ nói: {currentReplayDone.speechDensityPct}%</Pill>
              <Pill tone="neutral">Ngừng &gt; 1s: {currentReplayDone.pausesOver1s}</Pill>
            </div>
            {activePrompt?.stretchPromptEn && (
              <p className="text-xs italic" style={{ color: 'var(--color-text-dim)' }}>
                Gợi ý vòng sau: {activePrompt.stretchPromptEn}
              </p>
            )}
            <div className="flex justify-end">
              <Button
                variant="primary"
                skill="speaking"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleAdvanceReplayRound}
                data-testid="s2-432-next-round-btn"
              >
                Sang Lần {replayRoundIdx + 2} ({formatMmSs(S2_REPLAY_432_LIMITS_SEC[replayRoundIdx + 1])})
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Running 4/3/2 columns preview */}
      {isReplay && replayMetrics.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {([0, 1, 2] as const).map((idx) => {
            const row = replayMetrics.find((r) => r.roundIndex === idx);
            return (
              <div
                key={idx}
                className="p-3 rounded-[var(--radius-md)] border text-xs space-y-1"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: row ? 'var(--color-speaking)' : 'var(--color-border-subtle)',
                }}
              >
                <div className="font-bold" style={{ color: 'var(--color-text)' }}>
                  Lần {idx + 1} · {formatMmSs(S2_REPLAY_432_LIMITS_SEC[idx])}
                </div>
                {row ? (
                  <div className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}>
                    Mật độ {row.speechDensityPct}% · Ngừng &gt;1s: {row.pausesOver1s}
                  </div>
                ) : (
                  <div style={{ color: 'var(--color-text-faint)' }}>Chưa thực hiện</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default S2ThreeSecondRule;
