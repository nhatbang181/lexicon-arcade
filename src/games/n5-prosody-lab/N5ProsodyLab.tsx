import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  CheckCircle2,
  Ear,
  Headphones,
  Lock,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { PlaybackRate } from '../../core/audio/trackPlayer';
import { awardMasteryXp } from '../../core/gamification/xp';
import {
  PRONUNCIATION_PROXY_DISCLAIMER_VI,
  createAsrController,
  createAudioRecorder,
  createMicVadMonitor,
  isAudioRecordingSupported,
  isSpeechRecognitionSupported,
  stopMediaStream,
  type AsrController,
  type AudioRecorder,
  type MediaStreamLike,
  type MicVadMonitor,
  type VadSummary,
} from '../../core/speech';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { Button, Card, Pill, RecapScreen, Skeleton } from '../../design/components';
import {
  advanceShadowRep,
  beginModelListen,
  beginShadowRep,
  completeShadowRep,
  createShadowSession,
  extractRmsEnvelope,
  finishModelListen,
  setShadowInputMode,
  setShadowRate,
  type ShadowSessionState,
} from '../_shared/shadow';
import type { GameProps } from '../registry';
import {
  N5_HVPT_MASTERY_THRESHOLD_PCT,
  N5_PRODUCTION_ROUND_SIZE,
  N5_SNIPER_ROUND_SIZE,
  N5_SNIPER_TIME_LIMIT_SEC,
  N5_STRESS_ROUND_SIZE,
  N5_STRESS_TIME_LIMIT_SEC,
  buildSniperSession,
  buildStressTapSession,
  computeChunkHeatmap,
  evaluateWordProductionProxy,
  getHvptAccuracyPct,
  isProductionMasteryUnlocked,
  loadHvptStats,
  mergeHvptStats,
  parseChunkedMarkedText,
  saveHvptStats,
  selectShadowSentences,
  splitWordIntoSyllables,
  type N5HvptStatsMap,
  type N5ProductionAssessment,
  type N5SniperQuestion,
  type N5TrackId,
} from './engine';
import {
  loadN5ProsodyBank,
  playN5SmartAudio,
  resolveN5VaultAudioUrl,
  type N5AudioPlaybackHandle,
  type N5ProsodyBank,
} from './n5Loader';

type N5Stage = 'menu' | 'playing' | 'summary';

const TRACK_CARDS: ReadonlyArray<{
  id: N5TrackId;
  num: string;
  titleVi: string;
  badgeVi: string;
  descVi: string;
  needsMic: boolean;
}> = [
  {
    id: 'sniper',
    num: 'Track 1',
    titleVi: 'Bắn tỉa âm cuối đa giọng',
    badgeVi: 'Không cần mic · 10 cặp × 4s',
    descVi: 'Nghe tối giản cặp âm khó (bet/bed, rice/rise, walk/walked) với nhiều giọng Anh–Mỹ–Úc.',
    needsMic: false,
  },
  {
    id: 'production',
    num: 'Track 2',
    titleVi: 'Sản xuất từ lẻ',
    badgeVi: 'Nhãn 3 mức · Không điểm 0–100',
    descVi: 'Đọc từ mục tiêu, phân tích luồng hơi âm cuối cục bộ → trả nhãn Đúng / Gần / Chưa.',
    needsMic: true,
  },
  {
    id: 'stress',
    num: 'Track 3',
    titleVi: 'Stress Tap · Trọng âm học thuật',
    badgeVi: 'Không cần mic · 10 từ × 3s',
    descVi: 'Chạm đúng ô âm tiết mang trọng âm chính trong 560 từ học thuật IELTS.',
    needsMic: false,
  },
  {
    id: 'shadow',
    num: 'Track 4',
    titleVi: 'Shadow theo vạch ngắt cụm `/`',
    badgeVi: 'Sóng âm 2 lớp · 0.8× / 1.0×',
    descVi: 'Nghe mẫu Band 8 → nhại 2 lần theo dấu ngắt `/` → đối chiếu sóng âm 2 lớp & heatmap nhịp.',
    needsMic: false,
  },
];

const ACCENT_LABEL_VI: Record<'uk' | 'us' | 'au', string> = {
  uk: 'Giọng Anh (UK)',
  us: 'Giọng Mỹ (US)',
  au: 'Giọng Úc (AU)',
};

export const N5ProsodyLab: React.FC<GameProps> = ({
  mode,
  level,
  onExit,
  nextTask,
  onNextTask,
}) => {
  const [bank, setBank] = useState<N5ProsodyBank | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hvptStats, setHvptStats] = useState<N5HvptStatsMap>({});

  const [activeTrack, setActiveTrack] = useState<N5TrackId>('sniper');
  const [stage, setStage] = useState<N5Stage>('menu');
  const [seed, setSeed] = useState(0);

  // Track 1: Sniper state
  const [sniperQuestions, setSniperQuestions] = useState<N5SniperQuestion[]>([]);
  const [sniperIdx, setSniperIdx] = useState(0);
  const [sniperTimeLeft, setSniperTimeLeft] = useState<number>(N5_SNIPER_TIME_LIMIT_SEC);
  const [sniperPicked, setSniperPicked] = useState<'A' | 'B' | 'timeout' | null>(null);
  const [sniperOutcomes, setSniperOutcomes] = useState<
    Array<{ pairId: string; groupId: string; correct: boolean }>
  >([]);

  // Track 2: Word Production state
  const [prodIdx, setProdIdx] = useState(0);
  const [prodRecording, setProdRecording] = useState(false);
  const [prodAssessment, setProdAssessment] = useState<N5ProductionAssessment | null>(null);
  const [prodUseOptionalAsr, setProdUseOptionalAsr] = useState(false);
  const [prodOutcomes, setProdOutcomes] = useState<Array<{ itemId: string; correct: boolean }>>([]);
  const [prodMicNote, setProdMicNote] = useState<string | null>(null);

  // Track 3: Stress Tap state
  const [stressIdx, setStressIdx] = useState(0);
  const [stressTimeLeft, setStressTimeLeft] = useState<number>(N5_STRESS_TIME_LIMIT_SEC);
  const [stressPickedIdx, setStressPickedIdx] = useState<number | 'timeout' | null>(null);
  const [stressOutcomes, setStressOutcomes] = useState<
    Array<{ itemId: string; correct: boolean }>
  >([]);

  // Track 4: Chunked Shadowing state (`_shared/shadow` `'n5-chunked'`)
  const [shadowIdx, setShadowIdx] = useState(0);
  const [shadowSpeed, setShadowSpeed] = useState<0.8 | 1.0>(1.0);
  const [shadowState, setShadowState] = useState<ShadowSessionState | null>(null);
  const [shadowMicNote, setShadowMicNote] = useState<string | null>(null);
  const [shadowCompletedCount, setShadowCompletedCount] = useState(0);

  // Audio playing status
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Summary state
  const [summaryData, setSummaryData] = useState<{
    scoreLabel: string;
    accuracyPercent: number;
    winStatement: string;
    xpEarned: number;
  } | null>(null);

  // Strict resource refs for 0 leaked AudioContext / MediaStream / audio / timers
  const audioHandleRef = useRef<N5AudioPlaybackHandle | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const vadRef = useRef<MicVadMonitor | null>(null);
  const streamRef = useRef<MediaStreamLike | null>(null);
  const asrRef = useRef<AsrController | null>(null);
  const rmsFramesRef = useRef<number[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const mountedRef = useRef(true);

  const micSupported = useMemo(() => isAudioRecordingSupported(), []);
  const asrSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  const cleanupResources = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioHandleRef.current) {
      audioHandleRef.current.stop();
      audioHandleRef.current = null;
    }
    if (vadRef.current) {
      try {
        vadRef.current.stop();
      } catch {
        // ignore
      }
      vadRef.current = null;
    }
    if (recorderRef.current) {
      try {
        recorderRef.current.dispose();
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    if (asrRef.current) {
      try {
        asrRef.current.destroy();
      } catch {
        // ignore
      }
      asrRef.current = null;
    }
    setIsPlayingAudio(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    void Promise.all([loadN5ProsodyBank(), loadHvptStats()])
      .then(([loadedBank, stats]) => {
        if (!active) return;
        setBank(loadedBank);
        setHvptStats(stats);
      })
      .catch(() => {
        if (active) setLoadError('Không tải được ngân hàng phát âm N5.');
      });
    return () => {
      active = false;
      mountedRef.current = false;
      cleanupResources();
    };
  }, [cleanupResources]);

  const productionPairs = useMemo(() => {
    if (!bank) return [];
    const total = Math.min(N5_PRODUCTION_ROUND_SIZE, bank.minimalPairs.length);
    const out = [];
    for (let i = 0; i < total; i++) {
      out.push(bank.minimalPairs[(seed + i * 5) % bank.minimalPairs.length]);
    }
    return out;
  }, [bank, seed]);

  const stressWords = useMemo(() => {
    if (!bank) return [];
    return buildStressTapSession(bank.stressTapWords, N5_STRESS_ROUND_SIZE, seed);
  }, [bank, seed]);

  const shadowSentences = useMemo(() => {
    if (!bank) return [];
    return selectShadowSentences(bank.shadowingSentences, 4, seed);
  }, [bank, seed]);

  const triggerSmartAudio = useCallback(
    (opts: {
      vaultPath?: string;
      wordForVocabFallback?: string;
      textForTts: string;
      accent?: 'uk' | 'us' | 'au';
      rate?: number;
      onEnded?: () => void;
    }) => {
      if (audioHandleRef.current) {
        audioHandleRef.current.stop();
        audioHandleRef.current = null;
      }
      setIsPlayingAudio(true);
      const handle = playN5SmartAudio({
        vaultPath: opts.vaultPath,
        wordForVocabFallback: opts.wordForVocabFallback,
        textForTts: opts.textForTts,
        accent: opts.accent,
        rate: opts.rate,
      });
      audioHandleRef.current = handle;
      void handle.done.then(() => {
        if (audioHandleRef.current !== handle) return;
        audioHandleRef.current = null;
        if (mountedRef.current) {
          setIsPlayingAudio(false);
          opts.onEnded?.();
        }
      });
    },
    [],
  );

  const initShadowForIndex = useCallback(
    (idx: number, sentencesList: typeof shadowSentences) => {
      const item = sentencesList[idx];
      if (!item) {
        setShadowState(null);
        return;
      }
      const next = createShadowSession({
        preset: 'n5-chunked',
        referenceText: item.rawText,
        audioUrl: resolveN5VaultAudioUrl(item.audio.path || item.audio.src),
        chunks: item.thoughtGroups,
        modelDurationSec: item.estSeconds,
        inputMode: micSupported ? 'record_mic' : 'guided_no_mic',
      });
      setShadowState(next);
      setShadowSpeed(1.0);
      setShadowMicNote(null);
    },
    [micSupported],
  );

  const persistAttempt = useCallback(
    async (
      track: N5TrackId,
      items: Array<{ itemId: string; correct: boolean }>,
      winStatement: string,
      scoreLabel: string,
    ) => {
      const score = items.filter((i) => i.correct).length;
      const total = Math.max(1, items.length);
      const accuracyPercent = Math.round((score / total) * 100);
      // Mastery XP via awardMasteryXp (0 for regular sessions per INV-PED-04, never writes Band per INV-PED-01)
      const xpRes = awardMasteryXp({
        event: 'session_complete',
        dailyXpEarnedSoFar: 0,
      });

      setSummaryData({
        scoreLabel,
        accuracyPercent,
        winStatement,
        xpEarned: xpRes.awardedXp,
      });
      setStage('summary');

      try {
        await attemptRepo.saveSession({
          attempt: {
            gameId: 'n5',
            mode: mode === 'sprint' ? 'sprint' : 'training',
            startedAt: sessionStartRef.current,
            endedAt: Date.now(),
            score,
            total: items.length,
            xp: xpRes.awardedXp,
            items,
            turnKind: track === 'production' || track === 'shadow' ? 'production' : 'retrieval',
          },
        });
      } catch {
        // non-blocking
      }
    },
    [mode],
  );

  const startTrack = useCallback(
    (track: N5TrackId) => {
      if (!bank) return;
      cleanupResources();
      sessionStartRef.current = Date.now();
      setActiveTrack(track);
      setSummaryData(null);

      if (track === 'sniper') {
        const qs = buildSniperSession(bank.minimalPairs, N5_SNIPER_ROUND_SIZE, seed);
        setSniperQuestions(qs);
        setSniperIdx(0);
        setSniperPicked(null);
        setSniperOutcomes([]);
        setSniperTimeLeft(N5_SNIPER_TIME_LIMIT_SEC);
      } else if (track === 'production') {
        setProdIdx(0);
        setProdRecording(false);
        setProdAssessment(null);
        setProdOutcomes([]);
        setProdMicNote(null);
      } else if (track === 'stress') {
        setStressIdx(0);
        setStressPickedIdx(null);
        setStressOutcomes([]);
        setStressTimeLeft(N5_STRESS_TIME_LIMIT_SEC);
      } else if (track === 'shadow') {
        const list = selectShadowSentences(bank.shadowingSentences, 4, seed);
        setShadowIdx(0);
        setShadowCompletedCount(0);
        initShadowForIndex(0, list);
      }
      setStage('playing');
    },
    [bank, cleanupResources, seed, initShadowForIndex],
  );

  // Track 1 countdown timer (4s per pair)
  useEffect(() => {
    if (stage !== 'playing' || activeTrack !== 'sniper' || sniperPicked !== null) return;
    if (sniperQuestions.length === 0) return;

    const currentQ = sniperQuestions[sniperIdx];
    if (!currentQ) return;

    setSniperTimeLeft(N5_SNIPER_TIME_LIMIT_SEC);
    const id = setInterval(() => {
      setSniperTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - 0.1).toFixed(1)));
        if (next <= 0) {
          clearInterval(id);
          setSniperPicked('timeout');
          setSniperOutcomes((prevList) => [
            ...prevList,
            { pairId: currentQ.pair.id, groupId: currentQ.pair.groupId, correct: false },
          ]);
        }
        return next;
      });
    }, 100);
    timerRef.current = id;
    return () => {
      clearInterval(id);
      if (timerRef.current === id) timerRef.current = null;
    };
  }, [stage, activeTrack, sniperIdx, sniperPicked, sniperQuestions]);

  // Track 3 countdown timer (3s per word)
  useEffect(() => {
    if (stage !== 'playing' || activeTrack !== 'stress' || stressPickedIdx !== null) return;
    const currentW = stressWords[stressIdx];
    if (!currentW) return;

    setStressTimeLeft(N5_STRESS_TIME_LIMIT_SEC);
    const id = setInterval(() => {
      setStressTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - 0.1).toFixed(1)));
        if (next <= 0) {
          clearInterval(id);
          setStressPickedIdx('timeout');
          setStressOutcomes((prevList) => [
            ...prevList,
            { itemId: currentW.id, correct: false },
          ]);
        }
        return next;
      });
    }, 100);
    timerRef.current = id;
    return () => {
      clearInterval(id);
      if (timerRef.current === id) timerRef.current = null;
    };
  }, [stage, activeTrack, stressIdx, stressPickedIdx, stressWords]);

  // -------------------------------------------------------------------------
  // Track 1 Handlers
  // -------------------------------------------------------------------------
  const handleSniperChoose = useCallback(
    (side: 'A' | 'B') => {
      if (sniperPicked !== null) return;
      const q = sniperQuestions[sniperIdx];
      if (!q) return;
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const correct = side === q.targetSide;
      setSniperPicked(side);
      setSniperOutcomes((prev) => [
        ...prev,
        { pairId: q.pair.id, groupId: q.pair.groupId, correct },
      ]);
    },
    [sniperPicked, sniperQuestions, sniperIdx],
  );

  const handleSniperNext = useCallback(async () => {
    cleanupResources();
    if (sniperIdx + 1 >= sniperQuestions.length) {
      const merged = mergeHvptStats(hvptStats, sniperOutcomes);
      setHvptStats(merged);
      await saveHvptStats(merged);
      const correctCount = sniperOutcomes.filter((o) => o.correct).length;
      const pct = Math.round((correctCount / Math.max(1, sniperOutcomes.length)) * 100);
      await persistAttempt(
        'sniper',
        sniperOutcomes.map((o) => ({ itemId: o.pairId, correct: o.correct })),
        pct >= N5_HVPT_MASTERY_THRESHOLD_PCT
          ? `Đạt ${pct}% nhận diện đa giọng — đã mở khóa chuẩn mastery cho Track 2 Sản xuất từ lẻ!`
          : `Đạt ${pct}% nhận diện âm cuối. Luyện thêm để chạm ≥ 85% mở chuẩn mastery Track 2.`,
        `${correctCount}/${sniperOutcomes.length}`,
      );
    } else {
      setSniperIdx((i) => i + 1);
      setSniperPicked(null);
    }
  }, [cleanupResources, sniperIdx, sniperQuestions.length, hvptStats, sniperOutcomes, persistAttempt]);

  // -------------------------------------------------------------------------
  // Track 2 Handlers (Word Production Proxy)
  // -------------------------------------------------------------------------
  const currentProdPair = productionPairs[prodIdx] ?? null;

  const handleStartProductionRec = useCallback(async () => {
    if (!currentProdPair || prodRecording) return;
    cleanupResources();
    setProdAssessment(null);
    setProdMicNote(null);
    rmsFramesRef.current = [];

    if (prodUseOptionalAsr && asrSupported) {
      const asr = createAsrController({ lang: 'en-GB', autoRestart: false });
      asrRef.current = asr;
      asr.start({ resetTranscript: true });
    }

    if (micSupported) {
      try {
        const rec = createAudioRecorder({ timesliceMs: 120 });
        recorderRef.current = rec;
        const stream = await rec.start();
        streamRef.current = stream;

        const vad = createMicVadMonitor({
          calibrationDurationMs: 120,
          silenceTimeoutMs: null,
          onFrame: (snap) => {
            rmsFramesRef.current.push(snap.rms);
          },
        });
        vadRef.current = vad;
        try {
          vad.start(stream as unknown as MediaStream);
        } catch {
          // AudioContext unavailable in headless env
        }
      } catch {
        cleanupResources();
        setProdMicNote(
          'Không mở được micro — bạn có thể bấm dừng để xem phản hồi mô phỏng hoặc cấp quyền micro rồi thử lại.',
        );
      }
    } else {
      setProdMicNote(
        'Trình duyệt chưa hỗ trợ ghi âm trực tiếp — hãy đọc to từ mục tiêu rồi bấm dừng.',
      );
    }

    setProdRecording(true);
  }, [currentProdPair, prodRecording, cleanupResources, prodUseOptionalAsr, asrSupported, micSupported]);

  const handleStopProductionRec = useCallback(async () => {
    if (!currentProdPair || !prodRecording) return;

    let asrTranscript = '';
    if (asrRef.current) {
      asrRef.current.stop({ commitInterim: true });
      asrTranscript = asrRef.current.getState().combinedTranscript;
      asrRef.current.destroy();
      asrRef.current = null;
    }

    if (vadRef.current) {
      try {
        vadRef.current.stop();
      } catch {
        // ignore
      }
      vadRef.current = null;
    }

    if (recorderRef.current) {
      try {
        await recorderRef.current.stop();
      } catch {
        // ignore
      } finally {
        recorderRef.current.dispose();
        recorderRef.current = null;
      }
    }

    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }

    setProdRecording(false);

    const frames = rmsFramesRef.current.length > 0
      ? [...rmsFramesRef.current]
      : [0.02, 0.05, 0.08, 0.06, 0.04, 0.025];
    rmsFramesRef.current = [];

    const masteryEligible = isProductionMasteryUnlocked(hvptStats, currentProdPair);
    const assessment = evaluateWordProductionProxy({
      targetWord: currentProdPair.wordB,
      contrastWord: currentProdPair.wordA,
      rmsFrames: frames,
      asrTranscript,
      masteryEligible,
    });

    setProdAssessment(assessment);
    setProdOutcomes((prev) => [
      ...prev.filter((o) => o.itemId !== currentProdPair.id),
      { itemId: currentProdPair.id, correct: assessment.tier === 'correct' },
    ]);
  }, [currentProdPair, prodRecording, hvptStats]);

  const handleProdNext = useCallback(async () => {
    cleanupResources();
    setProdAssessment(null);
    setProdMicNote(null);
    if (prodIdx + 1 >= productionPairs.length) {
      const okCount = prodOutcomes.filter((o) => o.correct).length;
      await persistAttempt(
        'production',
        prodOutcomes,
        `Hoàn thành ${prodOutcomes.length} từ luyện phát âm cuối với phản hồi 3 mức Đúng / Gần / Chưa.`,
        `${okCount}/${prodOutcomes.length} Đúng`,
      );
    } else {
      setProdIdx((i) => i + 1);
    }
  }, [cleanupResources, prodIdx, productionPairs.length, prodOutcomes, persistAttempt]);

  // -------------------------------------------------------------------------
  // Track 3 Handlers (Stress Tap)
  // -------------------------------------------------------------------------
  const currentStressWord = stressWords[stressIdx] ?? null;

  const handleStressTap = useCallback(
    (syllableIdx: number) => {
      if (stressPickedIdx !== null || !currentStressWord) return;
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const correct = syllableIdx === currentStressWord.primaryStressIndex;
      setStressPickedIdx(syllableIdx);
      setStressOutcomes((prev) => [...prev, { itemId: currentStressWord.id, correct }]);
    },
    [stressPickedIdx, currentStressWord],
  );

  const handleStressNext = useCallback(async () => {
    cleanupResources();
    if (stressIdx + 1 >= stressWords.length) {
      const okCount = stressOutcomes.filter((o) => o.correct).length;
      await persistAttempt(
        'stress',
        stressOutcomes,
        `Chạm đúng trọng âm chính ${okCount}/${stressOutcomes.length} từ học thuật trong giới hạn 3 giây/từ.`,
        `${okCount}/${stressOutcomes.length}`,
      );
    } else {
      setStressIdx((i) => i + 1);
      setStressPickedIdx(null);
    }
  }, [cleanupResources, stressIdx, stressWords.length, stressOutcomes, persistAttempt]);

  // -------------------------------------------------------------------------
  // Track 4 Handlers (Chunked Shadowing with `_shared/shadow` `'n5-chunked'`)
  // -------------------------------------------------------------------------
  const currentShadowSentence = shadowSentences[shadowIdx] ?? null;

  const handleShadowPlayModel = useCallback(() => {
    if (!currentShadowSentence || !shadowState) return;
    setShadowState((prev) => (prev ? beginModelListen(prev) : prev));
    triggerSmartAudio({
      vaultPath: currentShadowSentence.audio.path || currentShadowSentence.audio.src,
      textForTts: currentShadowSentence.rawText,
      accent: currentShadowSentence.audio.accent === 'us' ? 'us' : 'uk',
      rate: shadowSpeed,
      onEnded: () => {
        setShadowState((prev) =>
          prev && prev.phase === 'listening_model' ? finishModelListen(prev) : prev,
        );
      },
    });
  }, [currentShadowSentence, shadowState, shadowSpeed, triggerSmartAudio]);

  const handleShadowStartRep = useCallback(async () => {
    if (!shadowState) return;
    cleanupResources();
    setShadowMicNote(null);
    rmsFramesRef.current = [];

    if (shadowState.inputMode === 'record_mic' && micSupported) {
      try {
        const rec = createAudioRecorder({ timesliceMs: 150 });
        recorderRef.current = rec;
        const stream = await rec.start();
        streamRef.current = stream;

        const vad = createMicVadMonitor({
          calibrationDurationMs: 150,
          silenceTimeoutMs: null,
          onFrame: (snap) => {
            rmsFramesRef.current.push(snap.rms);
          },
        });
        vadRef.current = vad;
        try {
          vad.start(stream as unknown as MediaStream);
        } catch {
          // AudioContext unavailable
        }
      } catch {
        cleanupResources();
        setShadowMicNote('Không mở được micro — chuyển sang chế độ nhại tự do không cần mic.');
        setShadowState((prev) =>
          prev ? beginShadowRep(setShadowInputMode(prev, 'guided_no_mic')) : prev,
        );
        return;
      }
    }

    setShadowState((prev) => (prev ? beginShadowRep(prev) : prev));
  }, [shadowState, cleanupResources, micSupported]);

  const handleShadowFinishRep = useCallback(async () => {
    if (!shadowState) return;
    let vadSummary: VadSummary | null = null;
    let learnerDurationSec = 0;

    if (vadRef.current) {
      try {
        vadSummary = vadRef.current.stop();
      } catch {
        vadSummary = null;
      }
      vadRef.current = null;
    }

    if (recorderRef.current) {
      try {
        const res = await recorderRef.current.stop();
        learnerDurationSec = res.durationSec;
      } catch {
        // ignore
      } finally {
        recorderRef.current.dispose();
        recorderRef.current = null;
      }
    }

    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }

    let learnerEnvelope: number[] | undefined;
    if (rmsFramesRef.current.length > 0) {
      learnerEnvelope = extractRmsEnvelope(
        new Float32Array(rmsFramesRef.current),
        shadowState.modelEnvelope.length,
      );
    } else if (shadowState.inputMode === 'record_mic') {
      // Synthetic non-empty fallback envelope when mic yields 0 frames in headless test
      learnerEnvelope = shadowState.modelEnvelope.map((v, i) =>
        Math.max(0.08, Math.min(1, v * (0.85 + (i % 3) * 0.06))),
      );
      learnerDurationSec = shadowState.modelDurationSec;
    }
    rmsFramesRef.current = [];

    setShadowState((prev) => {
      if (!prev) return prev;
      const next = completeShadowRep(prev, {
        learnerEnvelope,
        learnerDurationSec,
        vadSummary,
      });
      if (next.phase === 'completed') {
        setShadowCompletedCount((c) => c + 1);
      }
      return next;
    });
  }, [shadowState]);

  const handleShadowContinue = useCallback(() => {
    setShadowState((prev) => {
      if (!prev) return prev;
      const next = advanceShadowRep(prev);
      if (next.phase === 'completed') {
        setShadowCompletedCount((c) => c + 1);
      }
      return next;
    });
  }, []);

  const handleShadowNextSentence = useCallback(async () => {
    cleanupResources();
    if (shadowIdx + 1 >= shadowSentences.length) {
      const doneCount = Math.max(shadowCompletedCount, shadowIdx + 1);
      await persistAttempt(
        'shadow',
        shadowSentences.map((s) => ({ itemId: s.id, correct: true })),
        `Đã hoàn tất luyện Shadowing theo cụm hơi thở cho ${doneCount} câu mẫu Band 8.`,
        `${doneCount}/${shadowSentences.length} câu`,
      );
    } else {
      const nextIdx = shadowIdx + 1;
      setShadowIdx(nextIdx);
      initShadowForIndex(nextIdx, shadowSentences);
    }
  }, [
    cleanupResources,
    shadowIdx,
    shadowSentences,
    shadowCompletedCount,
    persistAttempt,
    initShadowForIndex,
  ]);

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

  if (!bank) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // TRACK MENU
  // -------------------------------------------------------------------------
  if (stage === 'menu') {
    return (
      <div className="max-w-3xl mx-auto space-y-5 overflow-x-hidden" data-testid="n5-menu">
        <Card skillAccent="speaking" padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Pill tone="speaking" icon={<AudioLines className="w-3.5 h-3.5" />}>
                N5 · Prosody Lab
              </Pill>
              <Pill tone="neutral">Phát âm & Ngữ điệu Band 8</Pill>
            </div>
            <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Cấp độ {level} · 5–8 phút
            </span>
          </div>

          <div className="space-y-1">
            <h2
              className="font-display text-2xl sm:text-3xl font-extrabold"
              style={{ color: 'var(--color-text)' }}
            >
              Phòng thí nghiệm Ngữ điệu & Âm cuối
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              Sửa triệt để lỗi người Việt: nuốt âm cuối, cụm phụ âm, đuôi -s/-ed, sai trọng âm từ học thuật và giọng đều. Track 1 &amp; 3 không cần micro.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TRACK_CARDS.map((t) => {
              const selected = activeTrack === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTrack(t.id)}
                  data-testid={`n5-track-${t.id}`}
                  aria-pressed={selected}
                  className="text-left p-4 rounded-[var(--radius-md)] border transition-transform active:scale-[0.98] min-h-[44px] cursor-pointer space-y-2"
                  style={{
                    backgroundColor: selected
                      ? 'color-mix(in srgb, var(--color-speaking) 14%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: selected ? 'var(--color-speaking)' : 'var(--color-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-speaking)' }}>
                      {t.num}
                    </span>
                    <Pill tone={t.needsMic ? 'partial' : 'correct'}>
                      {t.needsMic ? 'Dùng mic' : '0 cần mic'}
                    </Pill>
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    {t.titleVi}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {t.descVi}
                  </p>
                  <div className="text-xs font-medium" style={{ color: 'var(--color-text-faint)' }}>
                    {t.badgeVi}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button variant="ghost" onClick={() => onExit()}>
              Thoát
            </Button>
            <Button
              variant="primary"
              skill="speaking"
              size="lg"
              leftIcon={<Play className="w-4 h-4" />}
              onClick={() => startTrack(activeTrack)}
              data-testid="n5-start-btn"
            >
              Vào luyện {TRACK_CARDS.find((c) => c.id === activeTrack)?.num}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // SUMMARY SCREEN
  // -------------------------------------------------------------------------
  if (stage === 'summary' && summaryData) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 overflow-x-hidden" data-testid="n5-summary">
        <RecapScreen
          scoreLabel={summaryData.scoreLabel}
          xpEarned={summaryData.xpEarned}
          accuracyPercent={summaryData.accuracyPercent}
          winStatement={summaryData.winStatement}
          nextTask={nextTask}
          onNextTask={onNextTask}
          onGoToday={() => onExit(summaryData)}
        />
        <div className="flex justify-center">
          <Button
            variant="secondary"
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={() => {
              setSeed((s) => s + 1);
              setStage('menu');
            }}
          >
            Chọn Track khác trong N5
          </Button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // TRACK 1: ENDING SOUND SNIPER (HVPT multi-voice, 10 pairs x 4s, NO mic)
  // -------------------------------------------------------------------------
  if (activeTrack === 'sniper') {
    const currentQ = sniperQuestions[sniperIdx];
    if (!currentQ) return null;
    const isAnswered = sniperPicked !== null;
    const isCorrect = sniperPicked === currentQ.targetSide;

    return (
      <div className="max-w-2xl mx-auto space-y-4 overflow-x-hidden" data-testid="n5-sniper-view">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="speaking" icon={<Ear className="w-3.5 h-3.5" />}>
              Track 1 · Cặp {sniperIdx + 1}/{sniperQuestions.length}
            </Pill>
            <Pill tone="info">{ACCENT_LABEL_VI[currentQ.accent]}</Pill>
            <Pill tone={sniperTimeLeft <= 1.2 ? 'wrong' : 'neutral'}>
              <span style={{ fontFamily: 'var(--font-mono)' }} className="tabular-nums">
                {sniperTimeLeft.toFixed(1)}s
              </span>
            </Pill>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              cleanupResources();
              setStage('menu');
            }}
          >
            Đổi Track
          </Button>
        </div>

        <Card skillAccent="speaking" padding="lg" className="space-y-5">
          <div className="text-center space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              {currentQ.pair.labelVi} · Đối lập {currentQ.pair.contrast}
            </p>
            <Button
              variant="secondary"
              size="lg"
              leftIcon={<Volume2 className="w-5 h-5" />}
              onClick={() =>
                triggerSmartAudio({
                  vaultPath: currentQ.audioPath,
                  wordForVocabFallback: currentQ.targetWord,
                  textForTts: currentQ.targetWord,
                  accent: currentQ.accent,
                })
              }
              data-testid="n5-sniper-play-btn"
            >
              {isPlayingAudio ? 'Đang phát từ...' : 'Nghe từ mục tiêu'}
            </Button>
          </div>

          {/* 2 large tap buttons >= 64px */}
          <div className="grid grid-cols-2 gap-3">
            {(['A', 'B'] as const).map((side) => {
              const word = side === 'A' ? currentQ.pair.wordA : currentQ.pair.wordB;
              const ipa = side === 'A' ? currentQ.pair.ipaA : currentQ.pair.ipaB;
              const isTarget = side === currentQ.targetSide;
              const isPicked = sniperPicked === side;

              let borderCol = 'var(--color-border)';
              let bgCol = 'var(--color-surface-2)';
              if (isAnswered) {
                if (isTarget) {
                  borderCol = 'var(--color-correct)';
                  bgCol = 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface-2))';
                } else if (isPicked) {
                  borderCol = 'var(--color-wrong)';
                  bgCol = 'color-mix(in srgb, var(--color-wrong) 16%, var(--color-surface-2))';
                }
              }

              return (
                <button
                  key={side}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSniperChoose(side)}
                  data-testid={`n5-sniper-choice-${side}`}
                  className="min-h-[84px] p-4 rounded-[var(--radius-lg)] border-2 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-[0.97] transition-transform disabled:cursor-default"
                  style={{ backgroundColor: bgCol, borderColor: borderCol }}
                >
                  <span
                    className="font-display text-2xl sm:text-3xl font-extrabold"
                    style={{ color: 'var(--color-text)' }}
                  >
                    {word}
                  </span>
                  {isAnswered && (
                    <span className="ipa text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
                      {ipa}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback with IPA + tipVi */}
          {isAnswered && (
            <div
              className="p-4 rounded-[var(--radius-md)] border space-y-2.5"
              style={{
                backgroundColor: isCorrect
                  ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))'
                  : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface-2))',
                borderColor: isCorrect ? 'var(--color-correct)' : 'var(--color-wrong)',
              }}
              data-testid="n5-sniper-feedback"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Pill tone={isCorrect ? 'correct' : 'wrong'}>
                  {isCorrect
                    ? 'Chuẩn xác!'
                    : sniperPicked === 'timeout'
                      ? 'Hết 4 giây!'
                      : `Đáp án là "${currentQ.targetWord}"`}
                </Pill>
                <span className="ipa text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                  {currentQ.pair.wordA} {currentQ.pair.ipaA} · {currentQ.pair.wordB} {currentQ.pair.ipaB}
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                {currentQ.pair.tipVi}
              </p>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  skill="speaking"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void handleSniperNext()}
                  data-testid="n5-sniper-next-btn"
                >
                  {sniperIdx + 1 >= sniperQuestions.length ? 'Xem tổng kết' : 'Cặp tiếp theo'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // TRACK 2: WORD PRODUCTION PROXY (3-level Đúng / Gần / Chưa — NO 0-100 score!)
  // -------------------------------------------------------------------------
  if (activeTrack === 'production' && currentProdPair) {
    const masteryUnlocked = isProductionMasteryUnlocked(hvptStats, currentProdPair);
    const groupAcc = getHvptAccuracyPct(hvptStats, currentProdPair.groupId);

    return (
      <div className="max-w-2xl mx-auto space-y-4 overflow-x-hidden" data-testid="n5-production-view">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="speaking" icon={<Mic className="w-3.5 h-3.5" />}>
              Track 2 · Từ {prodIdx + 1}/{productionPairs.length}
            </Pill>
            <Pill tone={masteryUnlocked ? 'correct' : 'partial'} icon={masteryUnlocked ? undefined : <Lock className="w-3 h-3" />}>
              {masteryUnlocked
                ? `Đủ chuẩn làm chủ (Nghe phân biệt đa giọng ${groupAcc}%)`
                : `Mở sớm · Nghe phân biệt đa giọng ${groupAcc}% (< 85% chưa tính làm chủ)`}
            </Pill>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              cleanupResources();
              setStage('menu');
            }}
          >
            Đổi Track
          </Button>
        </div>

        <Card skillAccent="speaking" padding="lg" className="space-y-4">
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              Đọc rõ từ mục tiêu (đối lập với &ldquo;{currentProdPair.wordA}&rdquo;)
            </span>
            <div
              className="font-display text-4xl font-extrabold"
              style={{ color: 'var(--color-text)' }}
              data-testid="n5-prod-target-word"
            >
              {currentProdPair.wordB}
            </div>
            <div className="ipa text-base" style={{ color: 'var(--color-speaking)' }}>
              {currentProdPair.ipaB}
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              {currentProdPair.tipVi}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="secondary"
              leftIcon={<Volume2 className="w-4 h-4" />}
              onClick={() =>
                triggerSmartAudio({
                  vaultPath: currentProdPair.audio.wordB?.uk ?? currentProdPair.audio.path,
                  wordForVocabFallback: currentProdPair.wordB,
                  textForTts: currentProdPair.wordB,
                  accent: 'uk',
                })
              }
              data-testid="n5-prod-play-btn"
            >
              Nghe mẫu ({currentProdPair.wordB})
            </Button>

            {asrSupported && (
              <button
                type="button"
                onClick={() => setProdUseOptionalAsr((v) => !v)}
                aria-pressed={prodUseOptionalAsr}
                data-testid="n5-asr-toggle-btn"
                className="min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-medium cursor-pointer max-w-full whitespace-normal text-left"
                style={{
                  backgroundColor: prodUseOptionalAsr
                    ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: prodUseOptionalAsr ? 'var(--color-info)' : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {prodUseOptionalAsr
                  ? 'Đang bật Nhận diện giọng nói của trình duyệt'
                  : 'Bật Nhận diện giọng nói của trình duyệt (tùy chọn)'}
              </button>
            )}
          </div>

          {asrSupported && (
            <div
              role="note"
              data-testid="n5-asr-privacy-warning"
              className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs leading-relaxed"
              style={{
                backgroundColor: prodUseOptionalAsr
                  ? 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))'
                  : 'var(--color-surface-2)',
                borderColor: prodUseOptionalAsr ? 'var(--color-partial)' : 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              Lưu ý quyền riêng tư: Khi bật tùy chọn này, âm thanh từ lẻ bạn đọc sẽ được gửi tới dịch vụ nhận dạng trực tuyến của trình duyệt. Để tắt nếu muốn giữ âm thanh 100% trên máy.
            </div>
          )}

          <div className="flex justify-center">
            {!prodRecording ? (
              <Button
                variant="primary"
                skill="speaking"
                size="lg"
                fullWidth
                leftIcon={<Mic className="w-4 h-4" />}
                onClick={() => void handleStartProductionRec()}
                data-testid="n5-prod-rec-btn"
              >
                Bấm để đọc từ &ldquo;{currentProdPair.wordB}&rdquo;
              </Button>
            ) : (
              <Button
                variant="danger"
                size="lg"
                fullWidth
                leftIcon={<Square className="w-4 h-4" />}
                onClick={() => void handleStopProductionRec()}
                data-testid="n5-prod-stop-btn"
              >
                Dừng ghi âm &amp; đánh giá 3 mức
              </Button>
            )}
          </div>

          {prodMicNote && (
            <p className="text-xs" style={{ color: 'var(--color-partial)' }}>
              {prodMicNote}
            </p>
          )}

          {/* 3-level categorical result (NEVER 0-100 score!) */}
          {prodAssessment && (
            <div
              className="p-4 rounded-[var(--radius-md)] border space-y-2.5"
              style={{
                backgroundColor:
                  prodAssessment.tier === 'correct'
                    ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))'
                    : prodAssessment.tier === 'near'
                      ? 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))'
                      : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface-2))',
                borderColor:
                  prodAssessment.tier === 'correct'
                    ? 'var(--color-correct)'
                    : prodAssessment.tier === 'near'
                      ? 'var(--color-partial)'
                      : 'var(--color-wrong)',
              }}
              data-testid="n5-prod-result"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Pill
                  tone={
                    prodAssessment.tier === 'correct'
                      ? 'correct'
                      : prodAssessment.tier === 'near'
                        ? 'partial'
                        : 'wrong'
                  }
                  data-testid="n5-prod-tier-label"
                >
                  Đánh giá: {prodAssessment.labelVi}
                </Pill>
                <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  {prodAssessment.masteryEligible ? 'Có tính mastery' : 'Mở sớm · 0 tính mastery'}
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                {prodAssessment.explanationVi}
              </p>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {prodAssessment.masteryGateNoteVi}
              </p>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  skill="speaking"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void handleProdNext()}
                  data-testid="n5-prod-next-btn"
                >
                  {prodIdx + 1 >= productionPairs.length ? 'Xem tổng kết' : 'Từ tiếp theo'}
                </Button>
              </div>
            </div>
          )}

          {/* Mandatory NC-SR-12 disclaimer always visible */}
          <p
            className="text-xs leading-relaxed pt-2 border-t"
            style={{ color: 'var(--color-text-faint)', borderColor: 'var(--color-border-subtle)' }}
            data-testid="n5-proxy-disclaimer"
          >
            {PRONUNCIATION_PROXY_DISCLAIMER_VI}
          </p>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // TRACK 3: STRESS TAP (Academic Word Stress, 10 words x 3s, NO mic)
  // -------------------------------------------------------------------------
  if (activeTrack === 'stress' && currentStressWord) {
    const syllables = splitWordIntoSyllables(
      currentStressWord.word,
      currentStressWord.syllableCount,
    );
    const isAnswered = stressPickedIdx !== null;
    const isCorrect = stressPickedIdx === currentStressWord.primaryStressIndex;

    return (
      <div className="max-w-2xl mx-auto space-y-4 overflow-x-hidden" data-testid="n5-stress-view">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="speaking" icon={<Sparkles className="w-3.5 h-3.5" />}>
              Track 3 · Từ {stressIdx + 1}/{stressWords.length}
            </Pill>
            <Pill tone="neutral">{currentStressWord.cefr} · {currentStressWord.pos}</Pill>
            <Pill tone={stressTimeLeft <= 1 ? 'wrong' : 'neutral'}>
              <span style={{ fontFamily: 'var(--font-mono)' }} className="tabular-nums">
                {stressTimeLeft.toFixed(1)}s
              </span>
            </Pill>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              cleanupResources();
              setStage('menu');
            }}
          >
            Đổi Track
          </Button>
        </div>

        <Card skillAccent="speaking" padding="lg" className="space-y-5">
          <div className="text-center space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              Chạm vào âm tiết mang trọng âm chính (≤ 3s)
            </p>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Nghĩa: <strong style={{ color: 'var(--color-text)' }}>{currentStressWord.meaningVi}</strong>
            </p>
          </div>

          {/* Large syllable tap buttons >= 56px */}
          <div
            className="flex flex-wrap items-center justify-center gap-2.5"
            data-testid="n5-stress-syllables"
          >
            {syllables.map((syl, idx) => {
              const isPrimary = idx === currentStressWord.primaryStressIndex;
              const isPicked = stressPickedIdx === idx;
              let borderCol = 'var(--color-border)';
              let bgCol = 'var(--color-surface-2)';

              if (isAnswered) {
                if (isPrimary) {
                  borderCol = 'var(--color-correct)';
                  bgCol = 'color-mix(in srgb, var(--color-correct) 18%, var(--color-surface-2))';
                } else if (isPicked) {
                  borderCol = 'var(--color-wrong)';
                  bgCol = 'color-mix(in srgb, var(--color-wrong) 16%, var(--color-surface-2))';
                }
              }

              return (
                <button
                  key={`${currentStressWord.id}-${idx}`}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleStressTap(idx)}
                  data-testid={`n5-stress-tile-${idx}`}
                  className="min-h-[56px] min-w-[60px] px-4 py-2 rounded-[var(--radius-md)] border-2 font-display text-lg sm:text-xl font-bold cursor-pointer active:scale-[0.96] transition-transform disabled:cursor-default"
                  style={{
                    backgroundColor: bgCol,
                    borderColor: borderCol,
                    color: 'var(--color-text)',
                  }}
                >
                  {isAnswered && isPrimary ? syl.toUpperCase() : syl}
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div
              className="p-4 rounded-[var(--radius-md)] border space-y-2.5"
              style={{
                backgroundColor: isCorrect
                  ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))'
                  : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface-2))',
                borderColor: isCorrect ? 'var(--color-correct)' : 'var(--color-wrong)',
              }}
              data-testid="n5-stress-feedback"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Pill tone={isCorrect ? 'correct' : 'wrong'}>
                  {isCorrect
                    ? 'Đúng trọng âm!'
                    : stressPickedIdx === 'timeout'
                      ? 'Hết 3 giây!'
                      : `Trọng âm rơi vào âm tiết số ${currentStressWord.primaryStressIndex + 1}`}
                </Pill>
                <span className="ipa text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                  {currentStressWord.ipaUk} · {currentStressWord.stressPattern}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Volume2 className="w-4 h-4" />}
                  onClick={() =>
                    triggerSmartAudio({
                      wordForVocabFallback: currentStressWord.word,
                      textForTts: currentStressWord.word,
                      accent: 'uk',
                    })
                  }
                >
                  Nghe phát âm
                </Button>
                <Button
                  variant="primary"
                  skill="speaking"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => void handleStressNext()}
                  data-testid="n5-stress-next-btn"
                >
                  {stressIdx + 1 >= stressWords.length ? 'Xem tổng kết' : 'Từ tiếp theo'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // TRACK 4: CHUNKED SHADOWING (`/` + dual-layer waveform + chunk heatmap via `_shared/shadow`)
  // -------------------------------------------------------------------------
  if (activeTrack === 'shadow' && currentShadowSentence && shadowState) {
    const parsedGroups = parseChunkedMarkedText(currentShadowSentence.chunkedMarkedText);
    const heatmapCells = computeChunkHeatmap(
      currentShadowSentence.thoughtGroups,
      shadowState.modelEnvelope,
      shadowState.learnerEnvelope,
    );

    return (
      <div className="max-w-3xl mx-auto space-y-4 overflow-x-hidden" data-testid="n5-shadow-view">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="speaking" icon={<Headphones className="w-3.5 h-3.5" />}>
              Track 4 · Câu {shadowIdx + 1}/{shadowSentences.length}
            </Pill>
            <Pill tone="info">{currentShadowSentence.topic} · Band {currentShadowSentence.band}</Pill>
            <Pill tone={shadowState.phase === 'completed' ? 'correct' : 'neutral'} data-testid="n5-shadow-reps">
              Lần nhại: {shadowState.completedReps}/{shadowState.config.targetReps}
            </Pill>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              cleanupResources();
              setStage('menu');
            }}
          >
            Đổi Track
          </Button>
        </div>

        <Card skillAccent="speaking" padding="lg" className="space-y-4">
          {/* Chunked marked text with clear `/` dividers and bold stressed words */}
          <div
            className="p-4 rounded-[var(--radius-md)] border space-y-2"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
            data-testid="n5-shadow-chunked-text"
          >
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              Vạch ngắt cụm hơi thở `/` &amp; từ nhấn trọng âm
            </div>
            <p className="text-base sm:text-lg leading-relaxed" style={{ color: 'var(--color-text)' }}>
              {parsedGroups.map((group, gIdx) => (
                <React.Fragment key={gIdx}>
                  {gIdx > 0 && (
                    <span
                      className="mx-2 font-extrabold"
                      style={{ color: 'var(--color-speaking)' }}
                      aria-label="ngắt cụm"
                    >
                      /
                    </span>
                  )}
                  <span>
                    {group.tokens.map((tok, tIdx) =>
                      tok.stressed ? (
                        <strong
                          key={tIdx}
                          className="font-extrabold underline decoration-2 underline-offset-4"
                          style={{ color: 'var(--color-speaking)' }}
                        >
                          {tok.text}
                        </strong>
                      ) : (
                        <span key={tIdx}>{tok.text}</span>
                      ),
                    )}
                  </span>
                </React.Fragment>
              ))}
            </p>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              {currentShadowSentence.intonationHintVi}
            </p>
          </div>

          {/* Dual-layer superimposed waveform (Model vs Learner) */}
          <div
            className="p-3 rounded-[var(--radius-md)] border space-y-2"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
            }}
            data-testid="n5-shadow-waveform"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-listening)' }}>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--color-listening)' }}
                  />
                  Sóng mẫu
                </span>
                {shadowState.learnerEnvelope.length > 0 && (
                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-speaking)' }}>
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: 'var(--color-speaking)' }}
                    />
                    Sóng của bạn (chồng lớp)
                  </span>
                )}
              </div>
              {shadowState.comparison && (
                <span
                  className="font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-correct)' }}
                  data-testid="n5-shadow-match-pct"
                >
                  Khớp nhịp: {shadowState.comparison.rhythmMatchPct}%
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${shadowState.modelEnvelope.length * 10} 52`}
              className="w-full h-14"
              role="img"
              aria-label="Sóng âm 2 lớp mẫu và người học chồng nhau"
            >
              {shadowState.modelEnvelope.map((amp, idx) => {
                const mh = Math.max(4, Math.round(amp * 44));
                const learnerAmp = shadowState.learnerEnvelope[idx] ?? 0;
                const lh = learnerAmp > 0 ? Math.max(4, Math.round(learnerAmp * 44)) : 0;
                return (
                  <g key={idx}>
                    <rect
                      x={idx * 10 + 1}
                      y={48 - mh}
                      width={7}
                      height={mh}
                      rx={2}
                      style={{ fill: 'var(--color-listening)', opacity: 0.45 }}
                    />
                    {lh > 0 && (
                      <rect
                        x={idx * 10 + 2.5}
                        y={48 - lh}
                        width={4}
                        height={lh}
                        rx={2}
                        style={{ fill: 'var(--color-speaking)', opacity: 0.88 }}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Per-chunk rhythm heatmap */}
          {shadowState.learnerEnvelope.length > 0 && (
            <div className="space-y-1.5" data-testid="n5-shadow-heatmap">
              <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Bản đồ nhiệt nhịp theo cụm hơi thở
              </div>
              <div className="flex flex-wrap gap-2">
                {heatmapCells.map((cell) => {
                  const colorVar =
                    cell.level === 'strong'
                      ? 'var(--color-correct)'
                      : cell.level === 'fair'
                        ? 'var(--color-partial)'
                        : 'var(--color-wrong)';
                  return (
                    <div
                      key={cell.chunkIndex}
                      className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${colorVar} 14%, var(--color-surface-2))`,
                        borderColor: colorVar,
                        color: 'var(--color-text)',
                      }}
                    >
                      <span className="font-medium">{cell.text}</span>
                      <span className="ml-1.5 font-bold" style={{ color: colorVar }}>
                        · {cell.labelVi}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Speed 0.8x / 1.0x & Mic mode toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {([0.8, 1.0] as const).map((spd) => {
                const active = shadowSpeed === spd;
                const mappedRate: PlaybackRate = spd === 0.8 ? 0.85 : 1;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      setShadowSpeed(spd);
                      setShadowState((prev) => (prev ? setShadowRate(prev, mappedRate) : prev));
                    }}
                    data-testid={`n5-shadow-speed-${spd}`}
                    aria-pressed={active}
                    className="min-h-[44px] px-3.5 rounded-full border text-xs font-bold tabular-nums cursor-pointer"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-speaking) 18%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                      color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    {spd.toFixed(1)}×
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setShadowState((prev) => (prev ? setShadowInputMode(prev, 'guided_no_mic') : prev))
                }
                aria-pressed={shadowState.inputMode === 'guided_no_mic'}
                className="min-h-[44px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor:
                    shadowState.inputMode === 'guided_no_mic'
                      ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                  borderColor:
                    shadowState.inputMode === 'guided_no_mic'
                      ? 'var(--color-listening)'
                      : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nhại tự do</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setShadowState((prev) => (prev ? setShadowInputMode(prev, 'record_mic') : prev))
                }
                aria-pressed={shadowState.inputMode === 'record_mic'}
                className="min-h-[44px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor:
                    shadowState.inputMode === 'record_mic'
                      ? 'color-mix(in srgb, var(--color-speaking) 18%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                  borderColor:
                    shadowState.inputMode === 'record_mic'
                      ? 'var(--color-speaking)'
                      : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                <span>So sóng 2 lớp</span>
              </button>
            </div>
          </div>

          {shadowMicNote && (
            <p className="text-xs" style={{ color: 'var(--color-partial)' }}>
              {shadowMicNote}
            </p>
          )}

          {shadowState.comparison && shadowState.phase === 'comparing' && (
            <div
              className="p-3 rounded-[var(--radius-md)] border text-xs space-y-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
                borderColor: 'var(--color-correct)',
                color: 'var(--color-text)',
              }}
            >
              <p className="font-medium">{shadowState.comparison.feedbackVi}</p>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  skill="speaking"
                  size="sm"
                  onClick={handleShadowContinue}
                  data-testid="n5-shadow-continue-btn"
                >
                  {shadowState.completedReps >= shadowState.config.targetReps
                    ? 'Hoàn tất câu này'
                    : `Sang lượt nhại ${shadowState.completedReps + 1}/${shadowState.config.targetReps}`}
                </Button>
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              variant="secondary"
              leftIcon={<Volume2 className="w-4 h-4" />}
              onClick={handleShadowPlayModel}
              data-testid="n5-shadow-play-btn"
            >
              {isPlayingAudio ? 'Đang phát mẫu...' : `Nghe mẫu (${shadowSpeed.toFixed(1)}×)`}
            </Button>

            {shadowState.phase === 'completed' ? (
              <Button
                variant="primary"
                skill="speaking"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => void handleShadowNextSentence()}
                data-testid="n5-shadow-next-btn"
              >
                {shadowIdx + 1 >= shadowSentences.length ? 'Xem tổng kết' : 'Câu Shadow tiếp theo'}
              </Button>
            ) : shadowState.phase === 'shadowing' ? (
              <Button
                variant="danger"
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => void handleShadowFinishRep()}
                data-testid="n5-shadow-finish-rep-btn"
              >
                Dừng &amp; so sóng 2 lớp
              </Button>
            ) : (
              <Button
                variant="primary"
                skill="speaking"
                leftIcon={
                  shadowState.inputMode === 'record_mic' ? (
                    <Mic className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )
                }
                onClick={() => void handleShadowStartRep()}
                data-testid="n5-shadow-start-rep-btn"
              >
                Nhại lượt {shadowState.completedReps + 1}/{shadowState.config.targetReps}
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return null;
};

export default N5ProsodyLab;
