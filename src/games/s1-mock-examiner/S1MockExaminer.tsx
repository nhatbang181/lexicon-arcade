import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  Keyboard,
  Lightbulb,
  Mic,
  MicOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { SpeakingPhrase } from '../../core/content/schemas';
import {
  isSpeakingResult,
  type SrsFeedbackItem,
} from '../../core/grading';
import {
  BAND8_SPEAKING_BENCHMARKS,
  PRONUNCIATION_PROXY_DISCLAIMER_VI,
  createAsrController,
  createAudioRecorder,
  createMicVadMonitor,
  isAudioRecordingSupported,
  isSpeechRecognitionSupported,
  stopMediaStream,
  toRecordingMetrics,
  type AsrController,
  type AsrState,
  type AudioRecorder,
  type BenchmarkStatus,
  type MediaStreamLike,
  type MicVadMonitor,
  type VadSummary,
} from '../../core/speech';
import { createNewCard } from '../../core/srs/fsrsAdapter';
import type { RecordingRecord } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { bandRepo } from '../../core/storage/repos/bandRepo';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import {
  AUDIO_STORAGE_WARNING_BYTES,
  speakingRepo,
} from '../../core/storage/repos/recordingRepo';
import {
  Button,
  Card,
  EmptyState,
  KeyHint,
  Pill,
  Skeleton,
  Timer,
  Toast,
} from '../../design/components';
import { dur, ease } from '../../design/motion';
import { GradingPanel, type GradingPanelGradedPayload } from '../_shared';
import type { GameProps } from '../registry';
import {
  CLAUDE_GRADE_BONUS_XP,
  PART2_MIN_WARN_SEC,
  PART2_PREP_SEC,
  PART_EST_MINUTES,
  PART_TRANSITION_MS,
  XP_BY_MODE,
  adaptSpeakingSampleResponse,
  advanceFromPartTransition,
  beginMockExam,
  buildSpeakingPacketInput,
  createMockExamState,
  enterMicCheck,
  finishExaminerPrompt,
  formatClockMMSS,
  getCurrentRotation,
  getCurrentTurn,
  getPartTransitionCopy,
  replaceTurnTranscript,
  requestRepeatQuestion,
  retryTurnWithResult,
  startPart2SpeakingEarly,
  submitCurrentTurn,
  summarizeMockSession,
  tickMockTimer,
  toggleRevealQuestionText,
  updatePart2Notes,
  type HistoricalSpeakingBaseline,
  type MockExamState,
  type MockMode,
  type MockSessionStyle,
  type RetryComparison,
} from './engine';
import {
  loadAllSpeakingContent,
  resolveSpeakingAudioUrl,
  type SpeakingContentBundle,
} from './speakingLoader';

// ---------------------------------------------------------------------------
// Constants & Small Pure UI Helpers
// ---------------------------------------------------------------------------

const PHRASE_FUNCTION_LABELS: Record<SpeakingPhrase['function'], string> = {
  buy_time: 'Mua thời gian',
  opinion: 'Nêu quan điểm',
  contrast: 'Tương phản',
  example: 'Đưa ví dụ',
  speculate: 'Giả định',
  conclude: 'Kết ý',
  clarify: 'Làm rõ',
  generalise: 'Khái quát',
};

const MODE_OPTIONS: ReadonlyArray<{
  id: MockMode;
  title: string;
  descVi: string;
  xp: number;
}> = [
  {
    id: 'full',
    title: 'Full Test (P1 → P2 → P3)',
    descVi: 'Trọn buổi thi ~12–14 phút: 2 topic Part 1, Cue Card 1p+2p, và Part 3 có follow-up động.',
    xp: XP_BY_MODE.full,
  },
  {
    id: 'part1',
    title: 'Part 1 · Khởi động',
    descVi: '2 chủ đề quen thuộc (5 câu, tối đa 45s/câu), luyện phản xạ khung Answer → Reason → Example.',
    xp: XP_BY_MODE.part1,
  },
  {
    id: 'part2',
    title: 'Part 2 · Long Turn',
    descVi: '1 phút ghi chú Cue Card + 2 phút nói liên tục + 1 câu rounding-off.',
    xp: XP_BY_MODE.part2,
  },
  {
    id: 'part3',
    title: 'Part 3 · Thảo luận sâu',
    descVi: '4 câu trừu tượng + tối đa 2 câu follow-up động theo câu trả lời của bạn (75s/câu).',
    xp: XP_BY_MODE.part3,
  },
];

function makeSimpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36).slice(0, 8);
}

function benchmarkTone(status: BenchmarkStatus): 'correct' | 'partial' | 'wrong' | 'neutral' {
  if (status === 'target') return 'correct';
  if (status === 'near') return 'partial';
  if (status === 'below') return 'wrong';
  return 'neutral';
}

function benchmarkLabelVi(status: BenchmarkStatus): string {
  if (status === 'target') return 'Đạt chuẩn B8';
  if (status === 'near') return 'Gần chuẩn';
  if (status === 'below') return 'Cần cải thiện';
  return 'Chưa đủ dữ liệu';
}

function computeHistoricalBaseline(records: readonly RecordingRecord[]): HistoricalSpeakingBaseline | undefined {
  const withMetrics = records.filter((r) => r.metrics && r.metrics.wpm > 0).slice(0, 3);
  if (withMetrics.length === 0) return undefined;

  const avgWpm =
    withMetrics.reduce((acc, r) => acc + (r.metrics?.wpm ?? 0), 0) / withMetrics.length;
  const avgLongPausesPerMin =
    withMetrics.reduce((acc, r) => {
      const mins = Math.max(0.25, r.durationSec / 60);
      return acc + (r.metrics?.pausesOver2s ?? 0) / mins;
    }, 0) / withMetrics.length;

  const p2Rows = records.filter((r) => r.part === 2 && r.durationSec > 0).slice(0, 3);
  const avgPart2DurationSec =
    p2Rows.length > 0
      ? p2Rows.reduce((acc, r) => acc + r.durationSec, 0) / p2Rows.length
      : undefined;

  return {
    avgWpm,
    avgLongPausesPerMin,
    avgPart2DurationSec,
    sessionCount: withMetrics.length,
  };
}

// ---------------------------------------------------------------------------
// Sub-component: Neutral Examiner Acoustic Avatar (NO human photos per S1 §6)
// ---------------------------------------------------------------------------

const ExaminerAvatar: React.FC<{ speaking: boolean }> = ({ speaking }) => {
  const prefersReduced = useReducedMotion();
  return (
    <div
      className="relative w-16 h-16 flex items-center justify-center shrink-0"
      aria-hidden="true"
    >
      {speaking && !prefersReduced && (
        <>
          <motion.span
            className="absolute inset-0 rounded-full border-2"
            style={{ borderColor: 'var(--color-speaking)' }}
            animate={{ scale: [1, 1.38], opacity: [0.65, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.span
            className="absolute inset-1 rounded-full border"
            style={{ borderColor: 'var(--color-speaking)' }}
            animate={{ scale: [1, 1.24], opacity: [0.45, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, delay: 0.4, ease: 'easeOut' }}
          />
        </>
      )}
      <div
        className="w-14 h-14 rounded-full flex items-center justify-center border-2"
        style={{
          backgroundColor: speaking
            ? 'color-mix(in srgb, var(--color-speaking) 18%, var(--color-surface-2))'
            : 'var(--color-surface-2)',
          borderColor: speaking ? 'var(--color-speaking)' : 'var(--color-border)',
          color: speaking ? 'var(--color-speaking)' : 'var(--color-text-dim)',
        }}
      >
        <Volume2 className="w-6 h-6" />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Sub-component: Live RMS Mic Waveform Bar Strip
// ---------------------------------------------------------------------------

const LiveRmsBars: React.FC<{
  levels: readonly number[];
  active: boolean;
  isVoiced: boolean;
}> = ({ levels, active, isVoiced }) => {
  return (
    <div
      className="flex items-center justify-center gap-1 h-12 px-3 rounded-[var(--radius-md)] border"
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: isVoiced ? 'var(--color-speaking)' : 'var(--color-border)',
      }}
      aria-label="Mức âm lượng micro trực tiếp"
      data-testid="s1-live-waveform"
    >
      {levels.map((lvl, idx) => {
        const clamped = Math.min(1, Math.max(0.08, active ? lvl : 0.08));
        return (
          <span
            key={idx}
            className="w-1.5 rounded-full transition-transform duration-75"
            style={{
              height: '36px',
              transform: `scaleY(${clamped.toFixed(2)})`,
              backgroundColor:
                active && lvl > 0.22
                  ? 'var(--color-speaking)'
                  : active
                    ? 'var(--color-info)'
                    : 'var(--color-border)',
            }}
          />
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Sub-component: Mini WPM History Sparkline (last 10 sessions)
// ---------------------------------------------------------------------------

const WpmSparkline: React.FC<{ records: readonly RecordingRecord[] }> = ({ records }) => {
  const points = useMemo(() => {
    return records
      .filter((r) => r.metrics && r.metrics.wpm > 0)
      .slice(0, 10)
      .reverse()
      .map((r) => r.metrics!.wpm);
  }, [records]);

  if (points.length < 2) return null;

  const minVal = Math.min(80, ...points);
  const maxVal = Math.max(190, ...points);
  const span = Math.max(1, maxVal - minVal);
  const width = 220;
  const height = 44;

  const coords = points
    .map((val, idx) => {
      const x = (idx / (points.length - 1)) * (width - 8) + 4;
      const y = height - 4 - ((val - minVal) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="flex items-center gap-3">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        aria-label="Biểu đồ WPM 10 buổi gần nhất"
      >
        <polyline
          fill="none"
          stroke="var(--color-speaking)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords}
        />
      </svg>
      <span className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
        {points.length} buổi gần nhất
      </span>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main Component: S1MockExaminer
// ---------------------------------------------------------------------------

export const S1MockExaminer: React.FC<GameProps> = ({ mode: routeMode, level, onExit }) => {
  const prefersReduced = useReducedMotion();

  // Content & History loading
  const [content, setContent] = useState<SpeakingContentBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [historyRecords, setHistoryRecords] = useState<RecordingRecord[]>([]);

  // Setup selections
  const [selectedMode, setSelectedMode] = useState<MockMode>('full');
  const [sessionStyle, setSessionStyle] = useState<MockSessionStyle>(
    routeMode === 'exam' ? 'exam' : 'training',
  );
  const [selectedPart1Id, setSelectedPart1Id] = useState<string>('auto');
  const [selectedCueCardId, setSelectedCueCardId] = useState<string>('auto');
  const [selectedPart3Id, setSelectedPart3Id] = useState<string>('auto');

  // Core pure engine state
  const [examState, setExamState] = useState<MockExamState | null>(null);

  // Audio / Mic / VAD / ASR runtime state
  const [manualOnlyMode, setManualOnlyMode] = useState(false);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [micCheckState, setMicCheckState] = useState<'idle' | 'testing' | 'passed' | 'noisy'>('idle');
  const [micCheckNoiseDb, setMicCheckNoiseDb] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isNoisyRoom, setIsNoisyRoom] = useState(false);
  const [vadStatusLabel, setVadStatusLabel] = useState<string>('Sẵn sàng');
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [liveRmsLevels, setLiveRmsLevels] = useState<number[]>(() => Array(24).fill(0.08));
  const [liveRmsCurrent, setLiveRmsCurrent] = useState(0);

  // Examiner MP3 playback state (NO speechSynthesis!)
  const [examinerPlaying, setExaminerPlaying] = useState(false);
  const [audioFallbackNotice, setAudioFallbackNotice] = useState(false);

  // Transcript state during active turn
  const [asrState, setAsrState] = useState<AsrState | null>(null);
  const [turnTranscript, setTurnTranscript] = useState('');
  const [manualTranscriptEdited, setManualTranscriptEdited] = useState(false);
  const [showLiveTranscriptInExam, setShowLiveTranscriptInExam] = useState(false);
  const [showIdeaHints, setShowIdeaHints] = useState(false);
  const [showSampleNotes, setShowSampleNotes] = useState(false);

  // Recorded Audio Blobs keyed by turnId (kept in memory for playback & Dexie save)
  const [turnAudioUrls, setTurnAudioUrls] = useState<Record<string, string>>({});
  const turnBlobsRef = useRef<Record<string, Blob>>({});

  // Recap & Persistence state
  const [savedRecordingId, setSavedRecordingId] = useState<number | null>(null);
  const [hasClaudeGrade, setHasClaudeGrade] = useState(false);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState<Record<string, boolean>>({});
  const [expandedSamples, setExpandedSamples] = useState<Record<string, boolean>>({});
  const [retryingTurnId, setRetryingTurnId] = useState<string | null>(null);
  const [retryDraftTranscript, setRetryDraftTranscript] = useState('');
  const [retryElapsedSec, setRetryElapsedSec] = useState(0);
  const [retryComparisons, setRetryComparisons] = useState<Record<string, RetryComparison>>({});
  const [phraseFilter, setPhraseFilter] = useState<SpeakingPhrase['function'] | 'all'>('all');
  const [savedPhraseIds, setSavedPhraseIds] = useState<Record<string, boolean>>({});
  const [playingPhraseId, setPlayingPhraseId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{
    title: string;
    description?: string;
    tone: 'correct' | 'partial' | 'info';
  } | null>(null);

  // Mutable hardware & fresh-closure refs
  const streamRef = useRef<MediaStreamLike | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const vadMonitorRef = useRef<MicVadMonitor | null>(null);
  const asrRef = useRef<AsrController | null>(null);
  const examinerAudioRef = useRef<HTMLAudioElement | null>(null);
  const phraseAudioRef = useRef<HTMLAudioElement | null>(null);
  const turnStartPerfRef = useRef<number>(0);
  const submittingTurnRef = useRef<boolean>(false);
  const persistedAttemptRef = useRef<string | null>(null);
  const examStateRef = useRef<MockExamState | null>(null);
  const turnTranscriptRef = useRef<string>('');
  const manualTranscriptEditedRef = useRef<boolean>(false);
  const finishActiveTurnRef = useRef<(forceFinish?: boolean) => Promise<void>>(async () => undefined);

  examStateRef.current = examState;
  turnTranscriptRef.current = turnTranscript;
  manualTranscriptEditedRef.current = manualTranscriptEdited;

  const asrSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const recordingSupported = useMemo(() => isAudioRecordingSupported(), []);
  const currentRotation = useMemo(() => getCurrentRotation(), []);

  // Load speaking datasets & recent recordings on mount
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [bundle, recent] = await Promise.all([
          loadAllSpeakingContent(),
          speakingRepo.list().catch(() => [] as RecordingRecord[]),
        ]);
        if (!active) return;
        setContent(bundle);
        setHistoryRecords(recent);
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Không tải được dữ liệu Speaking (part1/part2/part3/phrases).',
        );
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Cleanup hardware & object URLs on unmount
  const stopAllCaptureHardware = useCallback((releaseMicStream: boolean) => {
    if (examinerAudioRef.current) {
      examinerAudioRef.current.pause();
      examinerAudioRef.current.src = '';
      examinerAudioRef.current = null;
    }
    if (phraseAudioRef.current) {
      phraseAudioRef.current.pause();
      phraseAudioRef.current.src = '';
      phraseAudioRef.current = null;
    }
    if (vadMonitorRef.current) {
      try {
        vadMonitorRef.current.stop();
      } catch {
        // ignore
      }
      vadMonitorRef.current = null;
    }
    if (asrRef.current) {
      try {
        asrRef.current.destroy();
      } catch {
        // ignore
      }
      asrRef.current = null;
    }
    if (recorderRef.current) {
      try {
        recorderRef.current.cancel();
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
    if (releaseMicStream && streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    setIsRecording(false);
    setExaminerPlaying(false);
    setIsVoiceActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllCaptureHardware(true);
      Object.values(turnAudioUrls).forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = useCallback(
    (title: string, description?: string, tone: 'correct' | 'partial' | 'info' = 'info') => {
      setToastMsg({ title, description, tone });
    },
    [],
  );

  // -------------------------------------------------------------------------
  // Start / Build Exam State from Setup
  // -------------------------------------------------------------------------

  const buildExamFromSetup = useCallback((): MockExamState | null => {
    if (!content) return null;

    const chosenPart1 =
      selectedPart1Id !== 'auto'
        ? content.part1Topics.filter((t) => t.id === selectedPart1Id)
        : undefined;
    const chosenCueCard =
      selectedCueCardId !== 'auto'
        ? content.part2Cards.find((c) => c.id === selectedCueCardId) ?? null
        : undefined;
    const chosenPart3 =
      selectedPart3Id !== 'auto'
        ? content.part3Sets.find((s) => s.id === selectedPart3Id) ?? null
        : undefined;

    const attemptId = `att-s1-${selectedMode}-${Date.now().toString(36)}`;
    return createMockExamState({
      attemptId,
      mode: selectedMode,
      style: sessionStyle,
      level,
      part1Topics: chosenPart1 && chosenPart1.length > 0 ? chosenPart1 : undefined,
      cueCard: chosenCueCard ?? undefined,
      part3Set: chosenPart3 ?? undefined,
      allPart1Topics: content.part1Topics,
      allCueCards: content.part2Cards,
      allPart3Sets: content.part3Sets,
      seed: Date.now(),
    });
  }, [content, selectedMode, sessionStyle, level, selectedPart1Id, selectedCueCardId, selectedPart3Id]);

  const handleStartWithMicCheck = useCallback(() => {
    const initial = buildExamFromSetup();
    if (!initial) return;
    setManualOnlyMode(false);
    setMicPermissionError(null);
    setMicCheckState('idle');
    setSavedRecordingId(null);
    setHasClaudeGrade(false);
    persistedAttemptRef.current = null;
    turnBlobsRef.current = {};
    setTurnAudioUrls({});
    setExamState(enterMicCheck(initial));
  }, [buildExamFromSetup]);

  const handleStartManualOnly = useCallback(() => {
    const initial = buildExamFromSetup();
    if (!initial) return;
    stopAllCaptureHardware(true);
    setManualOnlyMode(true);
    setMicPermissionError(null);
    setSavedRecordingId(null);
    setHasClaudeGrade(false);
    persistedAttemptRef.current = null;
    turnBlobsRef.current = {};
    setTurnAudioUrls({});
    setExamState(beginMockExam(initial));
  }, [buildExamFromSetup, stopAllCaptureHardware]);

  // -------------------------------------------------------------------------
  // Mic Check (3s calibration via MicVadMonitor)
  // -------------------------------------------------------------------------

  const handleRunMicCheck = useCallback(async () => {
    setMicPermissionError(null);
    setMicCheckState('testing');

    if (!recordingSupported || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionError(
        'Trình duyệt không hỗ trợ ghi âm MediaRecorder. Bạn vẫn có thể thi thử bằng chế độ nhập transcript.',
      );
      setMicCheckState('idle');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const monitor = createMicVadMonitor({
        calibrationDurationMs: 1200,
        silenceTimeoutMs: null,
        onFrame: (snap) => {
          const visual = Math.min(1, snap.rms * 6.5);
          setLiveRmsCurrent(visual);
          setLiveRmsLevels((prev) => [...prev.slice(1), Math.max(0.08, visual)]);
          setIsVoiceActive(snap.isVoicedFrame);
        },
        onCalibrationComplete: (ev) => {
          setMicCheckNoiseDb(Math.round(ev.noiseFloorDbfs));
          setIsNoisyRoom(ev.noisyEnvironment);
          setMicCheckState(ev.noisyEnvironment ? 'noisy' : 'passed');
        },
      });
      vadMonitorRef.current = monitor;
      monitor.start(stream);
    } catch (err) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermissionError(
          'Trình duyệt chưa cấp quyền Micro. Hãy bấm biểu tượng ổ khoá cạnh thanh địa chỉ (Chrome/Edge) → cho phép Microphone → bấm Thử lại.',
        );
      } else {
        setMicPermissionError(
          'Không tìm thấy thiết bị micro hoặc micro đang bị ứng dụng khác chiếm dụng. Bạn có thể thử lại hoặc chuyển sang chế độ nhập tay.',
        );
      }
      setMicCheckState('idle');
    }
  }, [recordingSupported]);

  const handleProceedFromMicCheck = useCallback(() => {
    if (vadMonitorRef.current) {
      try {
        vadMonitorRef.current.stop();
      } catch {
        // ignore
      }
      vadMonitorRef.current = null;
    }
    setExamState((prev) => (prev ? beginMockExam(prev) : prev));
  }, []);

  // -------------------------------------------------------------------------
  // Phase Effect 1: Part Transition auto-advance (1.5s per S1 §10)
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (!examState || examState.phase !== 'part_transition') return;
    const timer = window.setTimeout(() => {
      setExamState((prev) => (prev && prev.phase === 'part_transition' ? advanceFromPartTransition(prev) : prev));
    }, PART_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [examState?.phase, examState?.activePart]);

  // -------------------------------------------------------------------------
  // Phase Effect 2: Examiner Audio Playback with Smooth Text Fallback (ZERO speechSynthesis)
  // -------------------------------------------------------------------------

  const currentTurn = examState ? getCurrentTurn(examState) : null;

  const playExaminerAudio = useCallback(
    (audioPath?: string, autoAdvanceOnEnd = true) => {
      if (examinerAudioRef.current) {
        examinerAudioRef.current.pause();
        examinerAudioRef.current.src = '';
        examinerAudioRef.current = null;
      }

      if (!audioPath) {
        setExaminerPlaying(false);
        setAudioFallbackNotice(true);
        setExamState((prev) =>
          prev ? toggleRevealQuestionText(prev, { forceFallback: true }) : prev,
        );
        return;
      }

      const url = resolveSpeakingAudioUrl(audioPath);
      const audio = new Audio(url);
      examinerAudioRef.current = audio;
      setAudioFallbackNotice(false);
      setExaminerPlaying(true);

      const handleFallback = () => {
        if (examinerAudioRef.current !== audio) return;
        setExaminerPlaying(false);
        setAudioFallbackNotice(true);
        setExamState((prev) =>
          prev ? toggleRevealQuestionText(prev, { forceFallback: true }) : prev,
        );
      };

      audio.onended = () => {
        if (examinerAudioRef.current !== audio) return;
        setExaminerPlaying(false);
        if (autoAdvanceOnEnd) {
          setExamState((prev) =>
            prev && prev.phase === 'examiner_asking' ? finishExaminerPrompt(prev) : prev,
          );
        }
      };

      audio.onerror = handleFallback;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(handleFallback);
      }
    },
    [],
  );

  useEffect(() => {
    if (!examState || examState.phase !== 'examiner_asking' || !currentTurn) return;
    setShowIdeaHints(false);
    setShowSampleNotes(false);
    setTurnTranscript('');
    setManualTranscriptEdited(false);
    playExaminerAudio(currentTurn.audioPath, true);

    return () => {
      if (examinerAudioRef.current) {
        examinerAudioRef.current.pause();
        examinerAudioRef.current.src = '';
        examinerAudioRef.current = null;
      }
      setExaminerPlaying(false);
    };
  }, [examState?.phase, currentTurn?.id, playExaminerAudio]);

  // -------------------------------------------------------------------------
  // Phase Effect 3: Candidate Speaking Hardware Lifecycle (Recorder + VAD + ASR)
  // -------------------------------------------------------------------------

  const finishActiveTurn = useCallback(
    async (forceFinish = false) => {
      const latestExam = examStateRef.current;
      if (!latestExam || latestExam.phase !== 'candidate_speaking' || submittingTurnRef.current) {
        return;
      }
      const activeTurn = getCurrentTurn(latestExam);
      if (!activeTurn) return;

      const latestTranscript = turnTranscriptRef.current;
      const latestManualEdited = manualTranscriptEditedRef.current;
      const elapsedReal =
        turnStartPerfRef.current > 0
          ? (performance.now() - turnStartPerfRef.current) / 1000
          : latestExam.turnElapsedSec;
      const effectiveDuration = Math.max(latestExam.turnElapsedSec, Number(elapsedReal.toFixed(1)));

      // Check Part 2 < 60s warning BEFORE tearing down recording so user can keep talking!
      if (
        activeTurn.turnKind === 'part2_long' &&
        effectiveDuration < PART2_MIN_WARN_SEC &&
        !forceFinish
      ) {
        const previewOutcome = submitCurrentTurn(latestExam, {
          transcript: latestTranscript,
          durationSec: effectiveDuration,
          forceFinish: false,
        });
        if (previewOutcome.part2TooShortWarning) {
          setExamState(previewOutcome.state);
          showToast(
            'Part 2 chưa đủ 1 phút',
            'Cố gắng triển khai thêm ví dụ hoặc bấm "Xác nhận dừng sớm" nếu bạn muốn chuyển câu.',
            'partial',
          );
          return;
        }
      }

      submittingTurnRef.current = true;
      let vadSummary: VadSummary | null = null;
      let asrSegments = asrState?.segments ?? [];
      let finalTranscript = latestTranscript;
      let audioBytes = 0;
      let hasAudio = false;

      try {
        if (vadMonitorRef.current) {
          vadSummary = vadMonitorRef.current.stop();
          vadMonitorRef.current = null;
        }
        if (asrRef.current) {
          asrRef.current.stop({ commitInterim: true });
          const finalAsr = asrRef.current.getState();
          asrSegments = finalAsr.segments;
          if (!latestManualEdited && finalAsr.combinedTranscript.trim()) {
            finalTranscript = finalAsr.combinedTranscript;
          }
          asrRef.current.destroy();
          asrRef.current = null;
        }
        if (recorderRef.current) {
          try {
            const recResult = await recorderRef.current.stop();
            if (recResult.blob && recResult.sizeBytes > 0) {
              hasAudio = true;
              audioBytes = recResult.sizeBytes;
              turnBlobsRef.current[activeTurn.id] = recResult.blob;
              const objUrl = URL.createObjectURL(recResult.blob);
              setTurnAudioUrls((prev) => {
                if (prev[activeTurn.id]) URL.revokeObjectURL(prev[activeTurn.id]);
                return { ...prev, [activeTurn.id]: objUrl };
              });
            }
          } catch {
            // Keep session resilient if MediaRecorder had no audio frames
          }
          recorderRef.current = null;
        }
      } finally {
        setIsRecording(false);
        setIsVoiceActive(false);
        setVadStatusLabel('Hoàn tất lượt');
      }

      const outcome = submitCurrentTurn(latestExam, {
        transcript: finalTranscript,
        durationSec: Math.max(1, effectiveDuration),
        vadSummary,
        asrSegments,
        hasAudio,
        audioBytes,
        forceFinish: true,
      });

      setExamState(outcome.state);
      setTurnTranscript('');
      setManualTranscriptEdited(false);
      submittingTurnRef.current = false;

      if (outcome.state.phase === 'recap') {
        stopAllCaptureHardware(true);
      }
    },
    [asrState?.segments, showToast, stopAllCaptureHardware],
  );

  finishActiveTurnRef.current = finishActiveTurn;

  // Start Recorder + VAD + ASR when entering candidate_speaking
  useEffect(() => {
    if (!examState || examState.phase !== 'candidate_speaking' || !currentTurn) return;

    turnStartPerfRef.current = performance.now();
    submittingTurnRef.current = false;
    setTurnTranscript('');
    setManualTranscriptEdited(false);

    if (manualOnlyMode || !recordingSupported) {
      setVadStatusLabel('Chế độ nhập transcript (không dùng mic)');
      setIsRecording(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        let stream = streamRef.current;
        if (!stream && navigator.mediaDevices?.getUserMedia) {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          if (cancelled) {
            stopMediaStream(stream);
            return;
          }
          streamRef.current = stream;
        }

        if (!stream) {
          setVadStatusLabel('Không có micro — nhập transcript bên dưới');
          return;
        }

        const recorder = createAudioRecorder({ stopStreamOnStop: false });
        recorderRef.current = recorder;
        await recorder.start(stream);
        if (cancelled) {
          recorder.cancel();
          return;
        }
        setIsRecording(true);

        // Start VAD with per-part silence rules (P1: 2.5s, P3: 3.0s, P2: disabled/after 60s)
        const vad = createMicVadMonitor({
          calibrationDurationMs: 600,
          silenceTimeoutMs: currentTurn.silenceTimeoutMs,
          minSilenceTimeoutElapsedMs: currentTurn.minSilenceTimeoutElapsedMs,
          onFrame: (snap) => {
            const visual = Math.min(1, snap.rms * 6.5);
            setLiveRmsCurrent(visual);
            setLiveRmsLevels((prev) => [...prev.slice(1), Math.max(0.08, visual)]);
            setIsVoiceActive(snap.isSpeaking);
            if (snap.status === 'calibrating') setVadStatusLabel('Đang hiệu chỉnh nền...');
            else if (snap.status === 'speaking') setVadStatusLabel('Đang nói');
            else if (snap.status === 'silent') setVadStatusLabel('Đang lắng nghe...');
          },
          onCalibrationComplete: (ev) => {
            setIsNoisyRoom(ev.noisyEnvironment);
          },
          onSilenceTimeout: () => {
            setVadStatusLabel('Tự dừng do im lặng');
            void finishActiveTurnRef.current(false);
          },
        });
        vadMonitorRef.current = vad;
        vad.start(stream as unknown as MediaStream);

        // Start browser ASR (en-GB, seamless auto-restart)
        const asr = createAsrController({ lang: 'en-GB', autoRestart: true });
        asrRef.current = asr;
        asr.onStateChange((nextAsr) => {
          setAsrState(nextAsr);
          if (nextAsr.combinedTranscript && !manualTranscriptEditedRef.current) {
            setTurnTranscript(nextAsr.combinedTranscript);
          }
        });
        const started = asr.start({ resetTranscript: true });
        setAsrState(asr.getState());
        if (!started) {
          setVadStatusLabel('Đang ghi âm (trình duyệt không có ASR — hãy gõ/dán transcript)');
        }
      } catch {
        setVadStatusLabel('Không mở được micro — chuyển sang nhập transcript');
        setIsRecording(false);
      }
    })();

    return () => {
      cancelled = true;
      if (vadMonitorRef.current) {
        try {
          vadMonitorRef.current.stop();
        } catch {
          // ignore
        }
        vadMonitorRef.current = null;
      }
      if (asrRef.current) {
        try {
          asrRef.current.destroy();
        } catch {
          // ignore
        }
        asrRef.current = null;
      }
      if (recorderRef.current) {
        try {
          recorderRef.current.cancel();
        } catch {
          // ignore
        }
        recorderRef.current = null;
      }
      setIsRecording(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examState?.phase, currentTurn?.id, manualOnlyMode]);

  // -------------------------------------------------------------------------
  // Phase Effect 4: 1s Tick Timer for `part2_prep` & `candidate_speaking`
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (
      !examState ||
      (examState.phase !== 'part2_prep' && examState.phase !== 'candidate_speaking')
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setExamState((prev) => (prev ? tickMockTimer(prev, 1) : prev));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examState?.phase, currentTurn?.id]);

  // Auto-stop when turn timer reaches 0
  useEffect(() => {
    if (examState?.phase === 'candidate_speaking' && examState.autoStopDue) {
      void finishActiveTurn(true);
    }
  }, [examState?.phase, examState?.autoStopDue, finishActiveTurn]);

  // Keyboard shortcuts during active test: Space = finish turn, R = repeat question (training)
  useEffect(() => {
    if (!examState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.isContentEditable;
      if (isTyping) return;

      if (e.code === 'Space' && examState.phase === 'candidate_speaking') {
        e.preventDefault();
        void finishActiveTurn(false);
      } else if (
        (e.key === 'r' || e.key === 'R') &&
        (examState.phase === 'examiner_asking' || examState.phase === 'candidate_speaking') &&
        examState.style === 'training' &&
        currentTurn
      ) {
        const res = requestRepeatQuestion(examState);
        if (res.allowed) {
          e.preventDefault();
          setExamState(res.state);
          playExaminerAudio(currentTurn.audioPath, false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [examState, currentTurn, finishActiveTurn, playExaminerAudio]);

  // -------------------------------------------------------------------------
  // Recap Summary, Auto-Persist to Dexie (`speakingRepo` + `attemptRepo`)
  // -------------------------------------------------------------------------

  const baseline = useMemo(() => computeHistoricalBaseline(historyRecords), [historyRecords]);

  const sessionSummary = useMemo(() => {
    if (!examState || examState.phase !== 'recap') return null;
    return summarizeMockSession(examState, { hasClaudeGrade, baseline });
  }, [examState, hasClaudeGrade, baseline]);

  useEffect(() => {
    if (!examState || examState.phase !== 'recap' || !sessionSummary) return;
    if (persistedAttemptRef.current === examState.attemptId) return;
    persistedAttemptRef.current = examState.attemptId;

    // Initialize self-checklist ticks from auto-evaluated items
    const initChecks: Record<string, boolean> = {};
    sessionSummary.checklist.forEach((item) => {
      initChecks[item.id] = item.autoChecked;
    });
    setCheckedChecklistIds(initChecks);

    void (async () => {
      try {
        // Pick primary recording Blob (prefer Part 2 long turn, otherwise largest turn blob)
        const p2Turn = examState.completedTurns.find((t) => t.turnKind === 'part2_long');
        let primaryBlob: Blob | null =
          p2Turn && turnBlobsRef.current[p2Turn.turnId]
            ? turnBlobsRef.current[p2Turn.turnId]
            : null;
        if (!primaryBlob) {
          const allBlobs = Object.values(turnBlobsRef.current);
          if (allBlobs.length > 0) {
            primaryBlob = allBlobs.sort((a, b) => b.size - a.size)[0] ?? null;
          }
        }

        const partField: RecordingRecord['part'] =
          examState.mode === 'full'
            ? 'full'
            : examState.mode === 'part1'
              ? 1
              : examState.mode === 'part2'
                ? 2
                : 3;

        const promptId =
          examState.cueCard?.id ??
          examState.part1Topics[0]?.id ??
          examState.part3Set?.id ??
          examState.attemptId;

        const combinedTranscript = examState.completedTurns
          .map((t) => `[Part ${t.part}] ${t.questionText}\n${t.transcript}`)
          .join('\n\n');

        const recId = await speakingRepo.save({
          part: partField,
          promptId,
          durationSec: Math.max(1, sessionSummary.totalDurationSec),
          transcript: combinedTranscript,
          audioBlob: primaryBlob,
          audioBytes: primaryBlob ? primaryBlob.size : 0,
          metrics: toRecordingMetrics(sessionSummary.combined),
          createdAt: examState.endedAtMs ?? Date.now(),
        });
        setSavedRecordingId(recId);

        await attemptRepo.saveSession({
          attempt: {
            gameId: 's1',
            mode: examState.style,
            startedAt: examState.startedAtMs,
            endedAt: examState.endedAtMs ?? Date.now(),
            score: sessionSummary.selfPracticeScore,
            total: 100,
            xp: sessionSummary.xpEarned,
            items: examState.completedTurns.map((t) => ({
              itemId: t.turnId,
              correct: t.metrics.wordCount >= 10,
              responseTimeMs:
                t.startLatencySec !== null ? Math.round(t.startLatencySec * 1000) : undefined,
            })),
          },
        });

        const [totalBytes, refreshed] = await Promise.all([
          speakingRepo.getTotalAudioBytes(),
          speakingRepo.list(),
        ]);
        setHistoryRecords(refreshed);
        if (totalBytes > AUDIO_STORAGE_WARNING_BYTES) {
          showToast(
            'Bộ nhớ ghi âm đã vượt 300 MB',
            'Bạn có thể dọn bớt file ghi âm cũ trong Cài đặt để giải phóng dung lượng trình duyệt.',
            'partial',
          );
        }
      } catch {
        // Keep Recap usable even in restricted storage environments
      }
    })();
  }, [examState, sessionSummary, showToast]);

  // -------------------------------------------------------------------------
  // Recap Handlers: GradingPanel, Retry Turn, Phrases SRS
  // -------------------------------------------------------------------------

  const gradingPacketInput = useMemo(() => {
    if (!examState || examState.phase !== 'recap') return null;
    return buildSpeakingPacketInput(examState);
  }, [examState]);

  const [devSampleResponse, setDevSampleResponse] = useState<string | undefined>(undefined);

  // DEV-only sample Claude response (tree-shaken out of production bundle: SR-73)
  useEffect(() => {
    if (!import.meta.env.DEV || !examState?.attemptId) {
      setDevSampleResponse(undefined);
      return;
    }
    let cancelled = false;
    void import('../../test/fixtures/grading/speakingFixture').then((mod) => {
      if (cancelled) return;
      setDevSampleResponse(
        adaptSpeakingSampleResponse(mod.SPEAKING_CLAUDE_RESPONSE, examState.attemptId),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [examState?.attemptId]);

  const handleClaudeGraded = useCallback(
    async (payload: GradingPanelGradedPayload) => {
      const result = payload.postcheck.cleanedResult;
      if (!isSpeakingResult(result)) return;

      const overallBand = payload.postcheck.computedOverallBand ?? 6.0;
      const criteriaBands = {
        FC: result.criteria.FC.band,
        LR: result.criteria.LR.band,
        GRA: result.criteria.GRA.band,
        P: result.criteria.P.band,
      };

      if (savedRecordingId) {
        await speakingRepo.update(savedRecordingId, {
          claudeResult: {
            overallBand,
            criteria: criteriaBands,
            promptVersion: result.promptVersion,
            rawJson: JSON.stringify(result),
          },
        });
      }

      await bandRepo.add({
        skill: 'S',
        mode: examState?.style === 'exam' ? 'exam' : 'training',
        ts: Date.now(),
        band: overallBand,
        sourceGameId: 's1',
      });

      if (!hasClaudeGrade) {
        setHasClaudeGrade(true);
        const profile = await profileRepo.getOrCreate();
        await profileRepo.update({ xp: profile.xp + CLAUDE_GRADE_BONUS_XP });
      }

      // Auto-add error items to SRS per S1 §8
      const errorItems = result.srsItems.filter((item) => item.kind === 'error');
      for (const errItem of errorItems) {
        const itemId = `err:s1_${makeSimpleHash(errItem.front + errItem.back)}`;
        await cardRepo.upsert(
          createNewCard(itemId, 'err_fix', {
            unlocked: true,
            source: 'speaking_feedback',
          }),
        );
      }

      showToast(
        `Đã lưu Band ${overallBand.toFixed(1)} (+${CLAUDE_GRADE_BONUS_XP} XP)!`,
        errorItems.length > 0
          ? `Tự động thêm ${errorItems.length} lỗi vào hàng đợi ôn tập SRS.`
          : 'Kết quả 4 tiêu chí đã được lưu vào Dexie.',
        'correct',
      );
    },
    [savedRecordingId, examState?.style, hasClaudeGrade, showToast],
  );

  const handleAddSrsItem = useCallback(
    async (item: SrsFeedbackItem) => {
      const prefix = item.kind === 'error' ? 'err' : 'col';
      const face = item.kind === 'error' ? 'err_fix' : 'col_gap';
      const itemId = `${prefix}:s1_${makeSimpleHash(item.front + item.back)}`;
      await cardRepo.upsert(
        createNewCard(itemId, face, {
          unlocked: true,
          source: 'speaking_feedback',
        }),
      );
      showToast(`Đã lưu "${item.front}" vào SRS!`, undefined, 'correct');
    },
    [showToast],
  );

  const handleSavePhraseToSrs = useCallback(
    async (phrase: SpeakingPhrase) => {
      await cardRepo.upsert(
        createNewCard(phrase.id, 'col_gap', {
          unlocked: true,
          source: 'speaking_feedback',
        }),
      );
      setSavedPhraseIds((prev) => ({ ...prev, [phrase.id]: true }));
      showToast(`Đã lưu cụm "${phrase.phrase}" vào SRS!`, phrase.usageVi, 'correct');
    },
    [showToast],
  );

  const handlePlayPhraseAudio = useCallback(
    (phrase: SpeakingPhrase) => {
      if (phraseAudioRef.current) {
        phraseAudioRef.current.pause();
        phraseAudioRef.current.src = '';
        phraseAudioRef.current = null;
      }
      if (playingPhraseId === phrase.id) {
        setPlayingPhraseId(null);
        return;
      }
      const audio = new Audio(resolveSpeakingAudioUrl(phrase.audio));
      phraseAudioRef.current = audio;
      setPlayingPhraseId(phrase.id);
      audio.onended = () => setPlayingPhraseId(null);
      audio.onerror = () => {
        setPlayingPhraseId(null);
        showToast(
          'Chưa có file MP3 cho cụm này',
          'Hãy đọc theo phiên âm IPA và ví dụ hiển thị trên thẻ.',
          'info',
        );
      };
      void audio.play().catch(() => {
        setPlayingPhraseId(null);
      });
    },
    [playingPhraseId, showToast],
  );

  // Inline single-turn retry timer in Recap
  useEffect(() => {
    if (!retryingTurnId) return;
    const t = window.setInterval(() => setRetryElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [retryingTurnId]);

  const handleCommitRetryTurn = useCallback(
    (turnId: string) => {
      if (!examState) return;
      const result = retryTurnWithResult(examState, turnId, {
        transcript: retryDraftTranscript,
        durationSec: Math.max(5, retryElapsedSec),
      });
      setExamState(result.state);
      if (result.comparison) {
        setRetryComparisons((prev) => ({ ...prev, [turnId]: result.comparison! }));
        showToast('Đã so sánh lần nói lại', result.comparison.summaryVi, 'correct');
      }
      setRetryingTurnId(null);
      setRetryDraftTranscript('');
      setRetryElapsedSec(0);
    },
    [examState, retryDraftTranscript, retryElapsedSec, showToast],
  );

  // -------------------------------------------------------------------------
  // Render: Loading & Error
  // -------------------------------------------------------------------------

  if (!content && !loadError) {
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

  if (loadError || !content) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <EmptyState
          title="Không tải được dữ liệu Mock Examiner"
          description={loadError ?? 'Kiểm tra lại các file public/data/speaking/*.json.'}
          action={
            <Button variant="primary" skill="speaking" onClick={() => onExit()}>
              Quay lại Hub
            </Button>
          }
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Phase 1: Setup Screen
  // -------------------------------------------------------------------------

  if (!examState || examState.phase === 'setup') {
    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6" data-testid="s1-setup">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="speaking" size="sm">
                S1 · Mock Examiner
              </Pill>
              <Pill tone="neutral" size="sm">
                Đợt {currentRotation} · {content.part1Topics.length} Part 1 · {content.part2Cards.length} Cue Card · {content.part3Sets.length} Part 3
              </Pill>
            </div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Phòng thi thử Speaking & Chấm Claude 0đ
            </h1>
            <p className="text-sm max-w-2xl" style={{ color: 'var(--color-text-dim)' }}>
              Mô phỏng đúng nhịp giám khảo IELTS Academic: thu âm offline, đo chỉ số trôi chảy
              (WPM, pause, latency, MATTR) và xuất gói chấm sang Claude chat.
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => onExit()}
          >
            Thoát
          </Button>
        </div>

        {/* Browser ASR notice */}
        {!asrSupported && (
          <Card
            padding="sm"
            className="flex items-start gap-3"
            style={{
              borderLeftWidth: '4px',
              borderLeftColor: 'var(--color-partial)',
            }}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
            <div className="text-xs space-y-1" style={{ color: 'var(--color-text-dim)' }}>
              <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                Trình duyệt hiện tại không có Web Speech API (ASR tự động)
              </p>
              <p>
                Bạn vẫn ghi âm, đo VAD/pause và tự nhập hoặc chỉnh sửa transcript bình thường. Dùng
                Chrome/Edge nếu muốn nhận dạng giọng nói trực tiếp.
              </p>
            </div>
          </Card>
        )}

        {/* 4 Modes Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MODE_OPTIONS.map((opt) => {
            const active = selectedMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedMode(opt.id)}
                data-testid={`s1-mode-${opt.id}`}
                className="text-left rounded-[var(--radius-lg)] border p-5 transition-colors cursor-pointer space-y-2"
                style={{
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-speaking) 12%, var(--color-surface))'
                    : 'var(--color-surface)',
                  borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                    {opt.title}
                  </span>
                  <Pill tone={active ? 'speaking' : 'neutral'} size="sm">
                    +{opt.xp} XP
                  </Pill>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {opt.descVi}
                </p>
                <p className="text-xs font-mono" style={{ color: 'var(--color-text-faint)' }}>
                  {PART_EST_MINUTES[opt.id]}
                </p>
              </button>
            );
          })}
        </div>

        {/* Style & Topic Selection */}
        <Card padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
              Phong cách phòng thi
            </span>
            <div className="inline-flex items-center gap-2">
              {(['training', 'exam'] as const).map((st) => {
                const active = sessionStyle === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSessionStyle(st)}
                    data-testid={`s1-style-${st}`}
                    className="px-3.5 py-1.5 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--color-surface-2)' : 'transparent',
                      borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                      color: active ? 'var(--color-speaking)' : 'var(--color-text-dim)',
                    }}
                  >
                    {st === 'training' ? 'Training (có gợi ý & lặp câu 1 lần)' : 'Exam (thi thật)'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
            {(selectedMode === 'part1' || selectedMode === 'full') && (
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold block" style={{ color: 'var(--color-text-dim)' }}>
                  Chủ đề Part 1
                </span>
                <select
                  value={selectedPart1Id}
                  onChange={(e) => setSelectedPart1Id(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border px-3 py-2 text-sm"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <option value="auto">Ngẫu nhiên theo đợt ({currentRotation})</option>
                  {content.part1Topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.topic} ({t.rotation})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {(selectedMode === 'part2' || selectedMode === 'full') && (
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold block" style={{ color: 'var(--color-text-dim)' }}>
                  Part 2 Cue Card
                </span>
                <select
                  value={selectedCueCardId}
                  onChange={(e) => setSelectedCueCardId(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border px-3 py-2 text-sm"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <option value="auto">Ngẫu nhiên theo đợt ({currentRotation})</option>
                  {content.part2Cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.category}] {c.prompt.slice(0, 56)}…
                    </option>
                  ))}
                </select>
              </label>
            )}

            {selectedMode === 'part3' && (
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold block" style={{ color: 'var(--color-text-dim)' }}>
                  Bộ câu hỏi Part 3
                </span>
                <select
                  value={selectedPart3Id}
                  onChange={(e) => setSelectedPart3Id(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border px-3 py-2 text-sm"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <option value="auto">Ngẫu nhiên theo level ({level})</option>
                  {content.part3Sets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} — {s.questions[0]?.text.slice(0, 48)}…
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              skill="speaking"
              leftIcon={<Mic className="w-4 h-4" />}
              onClick={handleStartWithMicCheck}
              data-testid="s1-start-mic-btn"
            >
              Kiểm tra mic & Bắt đầu thi
            </Button>

            <Button
              variant="secondary"
              leftIcon={<Keyboard className="w-4 h-4" />}
              onClick={handleStartManualOnly}
              data-testid="s1-start-manual-btn"
            >
              Bắt đầu không cần mic (nhập transcript)
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Phase 2: Mic Check Screen
  // -------------------------------------------------------------------------

  if (examState.phase === 'mic_check') {
    return (
      <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-5" data-testid="s1-mic-check">
        <div className="flex items-center justify-between">
          <Pill tone="speaking">Kiểm tra micro · 3 giây</Pill>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              stopAllCaptureHardware(true);
              setExamState(null);
            }}
          >
            Quay lại
          </Button>
        </div>

        <Card padding="lg" skillAccent="speaking" className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
              Thử âm lượng & đo độ ồn phòng
            </h2>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Giữ im lặng 1 giây để hệ thống hiệu chỉnh ngưỡng VAD, sau đó nói thử một câu tiếng Anh ngắn.
            </p>
          </div>

          <LiveRmsBars
            levels={liveRmsLevels}
            active={micCheckState !== 'idle'}
            isVoiced={isVoiceActive}
          />

          {micCheckState === 'passed' && (
            <div
              className="rounded-[var(--radius-md)] border p-3 text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
                borderColor: 'var(--color-correct)',
                color: 'var(--color-text)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-correct)' }} />
              <span>
                Micro hoạt động tốt! Nền phòng yên tĩnh ({micCheckNoiseDb ?? -50} dBFS). Bạn sẵn sàng vào phòng thi.
              </span>
            </div>
          )}

          {micCheckState === 'noisy' && (
            <div
              className="rounded-[var(--radius-md)] border p-3 text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
                borderColor: 'var(--color-partial)',
                color: 'var(--color-text)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-partial)' }} />
              <span>
                Phòng hơi ồn ({micCheckNoiseDb ?? -28} dBFS). VAD đã tự nâng ngưỡng, nhưng hãy nói gần micro để rõ hơn.
              </span>
            </div>
          )}

          {micPermissionError && (
            <div
              className="rounded-[var(--radius-md)] border p-4 space-y-2 text-xs"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface-2))',
                borderColor: 'var(--color-wrong)',
                color: 'var(--color-text)',
              }}
            >
              <div className="flex items-start gap-2 font-semibold">
                <MicOff className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-wrong)' }} />
                <span>{micPermissionError}</span>
              </div>
              <p style={{ color: 'var(--color-text-dim)' }}>
                Mẹo Chrome/Edge: Bấm biểu tượng cài đặt bên trái thanh URL → bật Microphone → bấm Thử lại bên dưới.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {micCheckState === 'idle' ? (
              <Button
                variant="primary"
                skill="speaking"
                leftIcon={<Mic className="w-4 h-4" />}
                onClick={handleRunMicCheck}
                data-testid="s1-test-mic-btn"
              >
                Bật micro kiểm tra
              </Button>
            ) : (
              <Button
                variant="primary"
                skill="speaking"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleProceedFromMicCheck}
                data-testid="s1-enter-room-btn"
              >
                Vào phòng thi ngay
              </Button>
            )}

            <Button
              variant="secondary"
              leftIcon={<Keyboard className="w-4 h-4" />}
              onClick={handleStartManualOnly}
            >
              Bỏ qua mic (nhập transcript)
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Phase 3: Part Transition (1.5s intermission per S1 §10)
  // -------------------------------------------------------------------------

  if (examState.phase === 'part_transition') {
    const copy = getPartTransitionCopy(examState.activePart);
    return (
      <div className="max-w-2xl mx-auto p-6 min-h-[60vh] flex items-center justify-center" data-testid="s1-part-transition">
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: dur.base, ease: ease.out }}
          className="w-full"
        >
          <Card padding="lg" skillAccent="speaking" className="text-center space-y-4">
            <div className="flex justify-center">
              <Pill tone="speaking">{copy.badge}</Pill>
            </div>
            <h2 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              {copy.titleVi}
            </h2>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              {copy.subtitleVi}
            </p>
            <blockquote
              className="rounded-[var(--radius-md)] border p-4 text-sm italic"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              &ldquo;{copy.examinerIntroEn}&rdquo;
            </blockquote>
            <div className="pt-2">
              <Button
                variant="primary"
                skill="speaking"
                onClick={() => setExamState((prev) => (prev ? advanceFromPartTransition(prev) : prev))}
                data-testid="s1-transition-continue-btn"
              >
                Bắt đầu Part {examState.activePart}
              </Button>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Phase 4: Active Exam Room (`examiner_asking`, `part2_prep`, `candidate_speaking`)
  // -------------------------------------------------------------------------

  if (
    examState.phase === 'examiner_asking' ||
    examState.phase === 'part2_prep' ||
    examState.phase === 'candidate_speaking'
  ) {
    const isPart2Long = currentTurn?.turnKind === 'part2_long';
    const isSpeaking = examState.phase === 'candidate_speaking';
    const isPrep = examState.phase === 'part2_prep';
    const isAsking = examState.phase === 'examiner_asking';

    const timerRemaining = isPrep ? examState.prepRemainingSec : examState.turnRemainingSec;
    const timerTotal = isPrep
      ? PART2_PREP_SEC
      : currentTurn?.maxDurationSec ?? 45;

    const showQuestionText =
      examState.currentTurnTextRevealed ||
      audioFallbackNotice ||
      isPart2Long ||
      examState.style === 'training';

    const showTranscriptBox =
      manualOnlyMode ||
      !asrSupported ||
      examState.style === 'training' ||
      showLiveTranscriptInExam;

    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5" data-testid="s1-active-room">
        {/* Toast (warnings only, no XP/reward SFX during active test per S1 §10) */}
        <AnimatePresence>
          {toastMsg && (
            <Toast
              tone={toastMsg.tone}
              title={toastMsg.title}
              description={toastMsg.description}
              onDismiss={() => setToastMsg(null)}
            />
          )}
        </AnimatePresence>

        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                stopAllCaptureHardware(true);
                setExamState(null);
              }}
            >
              Dừng bài
            </Button>
            <Pill tone="speaking" size="sm">
              Mock Examiner · Part {examState.activePart}
            </Pill>
            {currentTurn?.isFollowUp && (
              <Pill tone="info" size="sm">
                Follow-up động
              </Pill>
            )}
            <span className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
              Câu {examState.currentTurnIndex + 1}/{examState.turns.length}
            </span>
          </div>

          <Timer
            remainingSec={timerRemaining}
            totalSec={timerTotal}
            examMode={examState.style === 'exam'}
            size="md"
          />
        </div>

        {/* Part 2 Cue Card + 60s Prep Notes Layout (wireframe S1 §6) */}
        {isPart2Long && examState.cueCard ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card padding="lg" skillAccent="speaking" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Pill tone="speaking" size="sm">
                  CUE CARD · {examState.cueCard.category.toUpperCase()}
                </Pill>
                {isPrep && (
                  <Pill tone="partial" size="sm">
                    60s chuẩn bị · {formatClockMMSS(examState.prepRemainingSec)}
                  </Pill>
                )}
              </div>

              <h2 className="text-lg font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                {examState.cueCard.prompt}
              </h2>

              <div className="space-y-1.5 text-sm" style={{ color: 'var(--color-text-dim)' }}>
                <p className="font-medium" style={{ color: 'var(--color-text)' }}>
                  You should say:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  {examState.cueCard.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                <p className="pt-1 font-medium" style={{ color: 'var(--color-text)' }}>
                  {examState.cueCard.finalBullet}
                </p>
              </div>

              {examState.style === 'training' && examState.cueCard.sampleNotes.length > 0 && (
                <div className="pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
                  <button
                    type="button"
                    onClick={() => setShowSampleNotes((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--color-info)' }}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {showSampleNotes ? 'Ẩn gợi ý ghi chú' : 'Xem gợi ý dàn ý nhanh (Training)'}
                  </button>
                  {showSampleNotes && (
                    <ul className="mt-2 space-y-1 text-xs pl-4 list-disc" style={{ color: 'var(--color-text-dim)' }}>
                      {examState.cueCard.sampleNotes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Card>

            <Card padding="lg" className="space-y-3 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Ghi chú chuẩn bị ({isPrep ? 'đang ghi' : 'tham khảo khi nói'})
                </h3>
                <span className="text-xs font-mono" style={{ color: 'var(--color-text-faint)' }}>
                  {isPrep ? '1 phút chuẩn bị' : `${formatClockMMSS(examState.turnElapsedSec)} / 02:00`}
                </span>
              </div>

              <textarea
                value={examState.part2Notes}
                onChange={(e) =>
                  setExamState((prev) => (prev ? updatePart2Notes(prev, e.target.value) : prev))
                }
                rows={7}
                placeholder="- Ai / ở đâu / bối cảnh&#10;- Chi tiết cụ thể & ví dụ&#10;- Cảm nhận & bài học..."
                aria-label="Ghi chú chuẩn bị Part 2"
                data-testid="s1-part2-notes"
                className="w-full flex-1 rounded-[var(--radius-md)] border p-3 text-sm leading-relaxed resize-y"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />

              {isPrep && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    Hết 60 giây sẽ tự động chuyển sang 2 phút nói.
                  </span>
                  <Button
                    variant="primary"
                    skill="speaking"
                    size="sm"
                    onClick={() =>
                      setExamState((prev) => (prev ? startPart2SpeakingEarly(prev) : prev))
                    }
                    data-testid="s1-start-p2-talk-btn"
                  >
                    Bắt đầu nói ngay
                  </Button>
                </div>
              )}

              {isAsking && (
                <div className="flex items-center justify-end">
                  <Button
                    variant="primary"
                    skill="speaking"
                    size="sm"
                    onClick={() =>
                      setExamState((prev) => (prev ? finishExaminerPrompt(prev) : prev))
                    }
                    data-testid="s1-begin-prep-btn"
                  >
                    Bắt đầu 60s chuẩn bị
                  </Button>
                </div>
              )}
            </Card>
          </div>
        ) : (
          /* Part 1, Part 2 Rounding-Off, Part 3 Examiner Prompt Card */
          <Card padding="lg" skillAccent="speaking" className="space-y-4">
            <div className="flex items-start gap-4">
              <ExaminerAvatar speaking={examinerPlaying} />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-speaking)' }}>
                    Examiner
                  </span>
                  {currentTurn?.topicTitle && (
                    <Pill tone="neutral" size="sm">
                      {currentTurn.topicTitle}
                    </Pill>
                  )}
                  {audioFallbackNotice && (
                    <Pill tone="info" size="sm" icon={<VolumeX className="w-3 h-3" />}>
                      Chế độ chữ (MP3 chưa sẵn sàng)
                    </Pill>
                  )}
                </div>

                {showQuestionText ? (
                  <p
                    className="text-lg sm:text-xl font-semibold leading-snug"
                    style={{ color: 'var(--color-text)' }}
                    data-testid="s1-question-text"
                  >
                    {currentTurn?.questionText}
                  </p>
                ) : (
                  <p className="text-sm italic" style={{ color: 'var(--color-text-dim)' }}>
                    Câu hỏi đang ẩn giống phòng thi thật. Lắng nghe giám khảo hỏi…
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {examState.style === 'training' && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={showQuestionText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        onClick={() =>
                          setExamState((prev) => (prev ? toggleRevealQuestionText(prev) : prev))
                        }
                      >
                        {showQuestionText ? 'Ẩn chữ' : 'Hiện chữ'}
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={examState.currentTurnRepeatCount >= 1}
                        leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                        onClick={() => {
                          const res = requestRepeatQuestion(examState);
                          if (res.allowed && currentTurn) {
                            setExamState(res.state);
                            playExaminerAudio(currentTurn.audioPath, false);
                          }
                        }}
                      >
                        Could you repeat? <KeyHint keyName="R" />
                      </Button>

                      {currentTurn?.ideaHintsEn && currentTurn.ideaHintsEn.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<HelpCircle className="w-3.5 h-3.5" />}
                          onClick={() => setShowIdeaHints((v) => !v)}
                        >
                          {showIdeaHints ? 'Ẩn gợi ý ý tưởng' : 'Gợi ý ý tưởng'}
                        </Button>
                      )}
                    </>
                  )}

                  {isAsking && (
                    <Button
                      variant="primary"
                      skill="speaking"
                      size="sm"
                      onClick={() =>
                        setExamState((prev) => (prev ? finishExaminerPrompt(prev) : prev))
                      }
                      data-testid="s1-begin-answer-btn"
                    >
                      Bắt đầu trả lời
                    </Button>
                  )}
                </div>

                {showIdeaHints && currentTurn?.ideaHintsEn && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {currentTurn.ideaHintsEn.map((hint, i) => (
                      <Pill key={i} tone="neutral" size="sm">
                        {hint}
                      </Pill>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* Candidate Speaking Controls Panel */}
        {isSpeaking && (
          <Card padding="lg" className="space-y-4" data-testid="s1-speaking-panel">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Pulsing RMS Mic Indicator */}
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center border-2 transition-transform duration-75 shrink-0"
                  style={{
                    transform: `scale(${(1 + liveRmsCurrent * 0.16).toFixed(3)})`,
                    backgroundColor: isRecording
                      ? 'color-mix(in srgb, var(--color-speaking) 18%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: isVoiceActive
                      ? 'var(--color-speaking)'
                      : isRecording
                        ? 'var(--color-info)'
                        : 'var(--color-border)',
                    color: isRecording ? 'var(--color-speaking)' : 'var(--color-text-dim)',
                  }}
                >
                  {manualOnlyMode ? <Keyboard className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                      {vadStatusLabel}
                    </span>
                    {asrState && !manualOnlyMode && (
                      <Pill
                        tone={asrState.status === 'listening' ? 'correct' : 'neutral'}
                        size="sm"
                      >
                        ASR: {asrState.status}
                        {asrState.restartCount > 0 ? ` (nối ${asrState.restartCount}×)` : ''}
                      </Pill>
                    )}
                    {isNoisyRoom && (
                      <Pill tone="partial" size="sm">
                        Phòng hơi ồn
                      </Pill>
                    )}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    {isPart2Long
                      ? `Mục tiêu ≥ 1:40 · Đã nói ${formatClockMMSS(examState.turnElapsedSec)} / 02:00`
                      : `Đã nói ${formatClockMMSS(examState.turnElapsedSec)} / ${formatClockMMSS(currentTurn?.maxDurationSec ?? 45)}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {examState.part2ShortWarningShown && isPart2Long && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void finishActiveTurn(true)}
                    data-testid="s1-force-finish-p2-btn"
                  >
                    Xác nhận dừng sớm
                  </Button>
                )}

                <Button
                  variant="primary"
                  skill="speaking"
                  leftIcon={<Square className="w-4 h-4" />}
                  onClick={() => void finishActiveTurn(false)}
                  data-testid="s1-finish-turn-btn"
                >
                  Xong câu này <KeyHint keyName="Space" />
                </Button>
              </div>
            </div>

            {!manualOnlyMode && (
              <LiveRmsBars
                levels={liveRmsLevels}
                active={isRecording}
                isVoiced={isVoiceActive}
              />
            )}

            {/* Transcript Box (auto-filled by ASR or manually editable for Firefox/Safari/Playwright) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="s1-live-transcript"
                  className="text-xs font-semibold"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  {manualOnlyMode || !asrSupported
                    ? 'Nhập câu trả lời tiếng Anh của bạn (tính WPM, MATTR & xuất gói chấm Claude)'
                    : 'Transcript trực tiếp (có thể sửa tay nếu ASR nghe nhầm)'}
                </label>

                {examState.style === 'exam' && !manualOnlyMode && asrSupported && (
                  <button
                    type="button"
                    onClick={() => setShowLiveTranscriptInExam((v) => !v)}
                    className="text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--color-info)' }}
                  >
                    {showLiveTranscriptInExam ? 'Ẩn transcript' : 'Hiện transcript'}
                  </button>
                )}
              </div>

              {showTranscriptBox ? (
                <textarea
                  id="s1-live-transcript"
                  value={turnTranscript}
                  onChange={(e) => {
                    setTurnTranscript(e.target.value);
                    setManualTranscriptEdited(true);
                  }}
                  rows={isPart2Long ? 5 : 3}
                  placeholder="Nói vào micro hoặc gõ câu trả lời tiếng Anh tại đây..."
                  data-testid="s1-transcript-input"
                  className="w-full rounded-[var(--radius-md)] border p-3 text-sm leading-relaxed resize-y"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
              ) : (
                <div
                  className="rounded-[var(--radius-md)] border p-3 text-xs italic"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-faint)',
                  }}
                >
                  Transcript đang ẩn khi nói để giữ tập trung (chế độ Exam). Toàn bộ văn bản sẽ hiện ở màn Báo cáo.
                </div>
              )}
            </div>
          </Card>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Render Phase 5: Recap, Metrics, Band 8 Samples, Phrases SRS & Claude Grading
  // -------------------------------------------------------------------------

  if (!sessionSummary) return null;

  const { combined, benchmarks } = sessionSummary;
  const filteredPhrases =
    phraseFilter === 'all'
      ? content.phrases.slice(0, 12)
      : content.phrases.filter((p) => p.function === phraseFilter).slice(0, 12);

  const metricCards: Array<{
    label: string;
    value: string;
    target: string;
    status: BenchmarkStatus;
  }> = [
    {
      label: 'Tốc độ nói (WPM)',
      value: `${combined.wpm.toFixed(0)}`,
      target: `Band 8: ${BAND8_SPEAKING_BENCHMARKS.wpmMin}–${BAND8_SPEAKING_BENCHMARKS.wpmMax}`,
      status: benchmarks.wpm,
    },
    {
      label: 'Ngừng dài (>2s/phút)',
      value: combined.pauseMetrics.longPausesPerMin.toFixed(1),
      target: `Band 8: ≤ ${BAND8_SPEAKING_BENCHMARKS.maxLongPausesPerMin}`,
      status: benchmarks.longPausesPerMin,
    },
    {
      label: 'Ngừng vừa (1–2s/phút)',
      value: combined.pauseMetrics.midPausesPerMin.toFixed(1),
      target: `Band 8: ≤ ${BAND8_SPEAKING_BENCHMARKS.maxMidPausesPerMin}`,
      status: benchmarks.midPausesPerMin,
    },
    {
      label: 'Mean run length',
      value: `${combined.pauseMetrics.meanRunLength.toFixed(1)} từ`,
      target: `Band 8: ≥ ${BAND8_SPEAKING_BENCHMARKS.minMeanRunLength} từ`,
      status: benchmarks.meanRunLength,
    },
    {
      label: 'Độ trễ bắt đầu',
      value:
        sessionSummary.medianStartLatencySec !== null
          ? `${sessionSummary.medianStartLatencySec.toFixed(1)}s`
          : '—',
      target: `Band 8: ≤ ${BAND8_SPEAKING_BENCHMARKS.maxStartLatencySec}s`,
      status: benchmarks.startLatencySec,
    },
    {
      label: 'Fillers / phút',
      value: combined.fillersPerMin.toFixed(1),
      target: `Band 8: ≤ ${BAND8_SPEAKING_BENCHMARKS.maxFillersPerMin}`,
      status: benchmarks.fillersPerMin,
    },
    {
      label: 'Lexical variety (MATTR)',
      value: combined.lexicalDiversity.mattr.toFixed(2),
      target: `Band 8: ≥ ${BAND8_SPEAKING_BENCHMARKS.minMattr}`,
      status: benchmarks.mattr,
    },
    {
      label: 'Pronunciation (ước tính gián tiếp)',
      value:
        combined.pronunciationProxy.estimatedClarityPct !== null
          ? `${combined.pronunciationProxy.estimatedClarityPct}%`
          : 'N/A',
      target: 'Từ độ tin cậy ASR',
      status:
        combined.pronunciationProxy.level === 'high'
          ? 'target'
          : combined.pronunciationProxy.level === 'moderate'
            ? 'near'
            : combined.pronunciationProxy.level === 'low'
              ? 'below'
              : 'unavailable',
    },
  ];

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: dur.base, ease: ease.out }}
      className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 pb-12"
      data-testid="s1-recap"
    >
      <AnimatePresence>
        {toastMsg && (
          <Toast
            tone={toastMsg.tone}
            title={toastMsg.title}
            description={toastMsg.description}
            onDismiss={() => setToastMsg(null)}
          />
        )}
      </AnimatePresence>

      {/* Recap Overview Header */}
      <Card padding="lg" skillAccent="speaking" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="correct" icon={<Sparkles className="w-3.5 h-3.5" />}>
                Hoàn thành S1 · Mock Examiner
              </Pill>
              <Pill tone="speaking">
                +{sessionSummary.xpEarned} XP
              </Pill>
              <Pill tone="neutral">
                {sessionSummary.completedTurnCount} lượt · {sessionSummary.totalWords} từ ·{' '}
                {formatClockMMSS(sessionSummary.totalDurationSec)}
              </Pill>
            </div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Báo cáo Fluency & Gói chấm Claude 0đ
            </h1>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              {sessionSummary.selfPracticeLabelVi}
            </p>
          </div>

          <div
            className="rounded-[var(--radius-md)] border px-5 py-3 text-center shrink-0"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Điểm tự luyện
            </div>
            <div
              className="text-3xl font-extrabold font-mono tabular-nums"
              style={{ color: 'var(--color-speaking)' }}
            >
              {sessionSummary.selfPracticeScore}/100
            </div>
          </div>
        </div>

        {/* Win Statement */}
        <div
          className="rounded-[var(--radius-md)] border p-4 space-y-1"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface-2))',
            borderColor: 'color-mix(in srgb, var(--color-info) 35%, var(--color-border))',
          }}
        >
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-info)' }}>
            Điểm sáng phiên này
          </p>
          <p className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
            {sessionSummary.winStatement}
          </p>
        </div>

        {/* Historical WPM Sparkline */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <WpmSparkline records={historyRecords} />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => setExamState(null)}
            >
              Thi lượt mới
            </Button>
            <Button
              variant="primary"
              skill="speaking"
              size="sm"
              leftIcon={<Home className="w-4 h-4" />}
              onClick={() => onExit(sessionSummary)}
            >
              Về Hôm nay
            </Button>
          </div>
        </div>
      </Card>

      {/* Fluency Metrics Grid */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
            Chỉ số Fluency đo offline (tham chiếu Band 8.0)
          </h2>
          {sessionSummary.part2DurationSec !== undefined && (
            <Pill
              tone={sessionSummary.part2DurationSec >= 100 ? 'correct' : 'partial'}
              size="sm"
            >
              Part 2: {formatClockMMSS(sessionSummary.part2DurationSec)} / 02:00
            </Pill>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {metricCards.map((m) => (
            <div
              key={m.label}
              className="rounded-[var(--radius-md)] border p-3.5 space-y-1.5"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {m.label}
              </div>
              <div
                className="text-2xl font-bold font-mono tabular-nums"
                style={{ color: 'var(--color-text)' }}
              >
                {m.value}
              </div>
              <div className="flex items-center justify-between gap-1 pt-0.5">
                <span className="text-[11px]" style={{ color: 'var(--color-text-faint)' }}>
                  {m.target}
                </span>
                <Pill tone={benchmarkTone(m.status)} size="sm">
                  {benchmarkLabelVi(m.status)}
                </Pill>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
          {PRONUNCIATION_PROXY_DISCLAIMER_VI} {combined.fillerReliabilityNoteVi}
        </p>
      </Card>

      {/* Self-Evaluation Checklist */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
          Checklist tự đánh giá trước khi chấm Claude
        </h2>
        <div className="space-y-2">
          {sessionSummary.checklist.map((item) => {
            const checked = Boolean(checkedChecklistIds[item.id]);
            return (
              <label
                key={item.id}
                className="flex items-start gap-3 rounded-[var(--radius-sm)] border p-3 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: checked ? 'var(--color-correct)' : 'var(--color-border)',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setCheckedChecklistIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className="mt-1"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    {item.labelVi}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    {item.hintVi}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      {/* 0-Cost Claude Grading Panel */}
      {gradingPacketInput && (
        <div className="space-y-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
            Chấm chi tiết 4 tiêu chí (FC · LR · GRA · P) qua Claude chat
          </h2>
          <GradingPanel
            packetInput={gradingPacketInput}
            sampleResponse={import.meta.env.DEV ? devSampleResponse : undefined}
            skill="speaking"
            onGraded={handleClaudeGraded}
            onAddSrsItem={handleAddSrsItem}
          />
        </div>
      )}

      {/* Per-Turn Transcript, Audio Playback, Retry & Band 8.0 Samples */}
      <Card padding="md" className="space-y-4">
        <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
          Chi tiết từng câu · Nghe lại & Bài mẫu Band 8.0
        </h2>

        <div className="space-y-4">
          {examState.completedTurns.map((turn, idx) => {
            const planned = examState.turns.find((t) => t.id === turn.turnId);
            const audioUrl = turnAudioUrls[turn.turnId];
            const isSampleOpen = Boolean(expandedSamples[turn.turnId]);
            const isRetrying = retryingTurnId === turn.turnId;
            const retryComp = retryComparisons[turn.turnId];
            const hasBand8Sample =
              Boolean(planned?.areSample) ||
              (turn.turnKind === 'part2_long' && Boolean(examState.cueCard?.band8Sample));

            return (
              <div
                key={turn.turnId}
                className="rounded-[var(--radius-md)] border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone="speaking" size="sm">
                        Part {turn.part} · Q{idx + 1}
                      </Pill>
                      {turn.isFollowUp && (
                        <Pill tone="info" size="sm">
                          Follow-up
                        </Pill>
                      )}
                      <Pill tone="neutral" size="sm">
                        {formatClockMMSS(turn.durationSec)} · {turn.metrics.wpm.toFixed(0)} WPM ·{' '}
                        {turn.metrics.wordCount} từ
                      </Pill>
                    </div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                      {turn.questionText}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={() => {
                        if (isRetrying) {
                          setRetryingTurnId(null);
                        } else {
                          setRetryingTurnId(turn.turnId);
                          setRetryDraftTranscript(turn.transcript);
                          setRetryElapsedSec(0);
                        }
                      }}
                    >
                      {isRetrying ? 'Huỷ nói lại' : 'Nói lại câu này'}
                    </Button>

                    {hasBand8Sample && (
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={
                          isSampleOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )
                        }
                        onClick={() =>
                          setExpandedSamples((prev) => ({
                            ...prev,
                            [turn.turnId]: !prev[turn.turnId],
                          }))
                        }
                        data-testid={`s1-toggle-sample-${idx}`}
                      >
                        Bài mẫu Band 8.0
                      </Button>
                    )}
                  </div>
                </div>

                {/* Own recording playback if captured */}
                {audioUrl && (
                  <div className="pt-1">
                    <audio
                      controls
                      src={audioUrl}
                      className="w-full h-9"
                      aria-label={`Nghe lại câu ${idx + 1}`}
                    />
                  </div>
                )}

                {/* Editable transcript */}
                <textarea
                  value={turn.transcript}
                  onChange={(e) =>
                    setExamState((prev) =>
                      prev ? replaceTurnTranscript(prev, turn.turnId, e.target.value) : prev,
                    )
                  }
                  rows={turn.turnKind === 'part2_long' ? 4 : 2}
                  aria-label={`Transcript câu ${idx + 1}`}
                  className="w-full rounded-[var(--radius-sm)] border p-2.5 text-sm leading-relaxed"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />

                {/* Inline Retry Comparison Widget */}
                {isRetrying && (
                  <div
                    className="rounded-[var(--radius-sm)] border p-3 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-speaking)',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: 'var(--color-speaking)' }}>
                        Luyện nói lại câu này ({formatClockMMSS(retryElapsedSec)})
                      </span>
                      <span style={{ color: 'var(--color-text-dim)' }}>
                        So sánh metrics trước / sau (không cần chấm lại Claude)
                      </span>
                    </div>
                    <textarea
                      value={retryDraftTranscript}
                      onChange={(e) => setRetryDraftTranscript(e.target.value)}
                      rows={3}
                      placeholder="Nhập hoặc dán phiên bản nói lại mạch lạc hơn..."
                      className="w-full rounded-[var(--radius-sm)] border p-2.5 text-sm"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    />
                    <Button
                      variant="primary"
                      skill="speaking"
                      size="sm"
                      onClick={() => handleCommitRetryTurn(turn.turnId)}
                    >
                      Lưu bản nói lại & So sánh metrics
                    </Button>
                  </div>
                )}

                {retryComp && (
                  <div
                    className="rounded-[var(--radius-sm)] border p-3 text-xs space-y-1"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))',
                      borderColor: 'var(--color-correct)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <p className="font-semibold">{retryComp.summaryVi}</p>
                    <p className="font-mono" style={{ color: 'var(--color-text-dim)' }}>
                      WPM: {retryComp.before.wpm.toFixed(0)} → {retryComp.after.wpm.toFixed(0)} · Từ:{' '}
                      {retryComp.before.wordCount} → {retryComp.after.wordCount} · Mean run:{' '}
                      {retryComp.before.pauseMetrics.meanRunLength.toFixed(1)} →{' '}
                      {retryComp.after.pauseMetrics.meanRunLength.toFixed(1)}
                    </p>
                  </div>
                )}

                {/* Band 8.0 Model Sample (Part 1 areSample or Part 2 band8Sample) */}
                {isSampleOpen && planned?.areSample && (
                  <div
                    className="rounded-[var(--radius-sm)] border p-3.5 space-y-2 text-sm"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-speaking)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--color-speaking)' }}>
                      <Award className="w-4 h-4" />
                      Mẫu Band 8.0 · Khung Answer → Reason → Example
                    </div>
                    <p style={{ color: 'var(--color-text)' }}>
                      <strong>Answer:</strong> {planned.areSample.answer}
                    </p>
                    <p style={{ color: 'var(--color-text-dim)' }}>
                      <strong>Reason:</strong> {planned.areSample.reason}
                    </p>
                    <p style={{ color: 'var(--color-text-dim)' }}>
                      <strong>Example:</strong> {planned.areSample.example}
                    </p>
                  </div>
                )}

                {isSampleOpen && turn.turnKind === 'part2_long' && examState.cueCard && (
                  <div
                    className="rounded-[var(--radius-sm)] border p-4 space-y-2.5 text-sm"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-speaking)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-bold"
                        style={{ color: 'var(--color-speaking)' }}
                      >
                        <Award className="w-4 h-4" />
                        Bài mẫu Band 8.0 · Part 2 (~{examState.cueCard.band8Sample.estSeconds}s)
                      </span>
                    </div>
                    <p className="leading-relaxed" style={{ color: 'var(--color-text)' }}>
                      {examState.cueCard.band8Sample.text}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Band 8.0 Speaking Phrases Bank + Save to SRS */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
              <BookOpen className="w-4 h-4" style={{ color: 'var(--color-speaking)' }} />
              Kho cụm từ Band 8.0 · Lưu vào SRS
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Nâng cấp diễn đạt mua thời gian, lập luận Part 3 và lưu ngay các cụm tâm đắc vào lịch ôn FSRS.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPhraseFilter('all')}
              className="px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer"
              style={{
                backgroundColor:
                  phraseFilter === 'all' ? 'var(--color-speaking)' : 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: phraseFilter === 'all' ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
              }}
            >
              Tất cả
            </button>
            {(Object.keys(PHRASE_FUNCTION_LABELS) as Array<SpeakingPhrase['function']>).map((fn) => (
              <button
                key={fn}
                type="button"
                onClick={() => setPhraseFilter(fn)}
                className="px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor:
                    phraseFilter === fn ? 'var(--color-speaking)' : 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: phraseFilter === fn ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
                }}
              >
                {PHRASE_FUNCTION_LABELS[fn]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredPhrases.map((phrase) => {
            const isSaved = Boolean(savedPhraseIds[phrase.id]);
            const isPlaying = playingPhraseId === phrase.id;
            return (
              <div
                key={phrase.id}
                className="rounded-[var(--radius-md)] border p-3.5 space-y-2 flex flex-col justify-between"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                        {phrase.phrase}
                      </p>
                      {phrase.ipa && (
                        <p className="text-xs ipa" style={{ color: 'var(--color-text-faint)' }}>
                          {phrase.ipa}
                        </p>
                      )}
                    </div>
                    <Pill tone="neutral" size="sm">
                      {PHRASE_FUNCTION_LABELS[phrase.function]}
                    </Pill>
                  </div>

                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    <span className="line-through opacity-70">{phrase.band6Equivalent}</span> →{' '}
                    {phrase.usageVi}
                  </p>
                  <p className="text-xs italic" style={{ color: 'var(--color-text-dim)' }}>
                    &ldquo;{phrase.example}&rdquo;
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    onClick={() => handlePlayPhraseAudio(phrase)}
                  >
                    {isPlaying ? 'Dừng' : 'Nghe mẫu'}
                  </Button>

                  <Button
                    variant={isSaved ? 'ghost' : 'secondary'}
                    size="sm"
                    disabled={isSaved}
                    leftIcon={isSaved ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    onClick={() => void handleSavePhraseToSrs(phrase)}
                    data-testid={`s1-save-phrase-${phrase.id}`}
                  >
                    {isSaved ? 'Đã lưu SRS' : 'Lưu SRS'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </motion.div>
  );
};

export default S1MockExaminer;
