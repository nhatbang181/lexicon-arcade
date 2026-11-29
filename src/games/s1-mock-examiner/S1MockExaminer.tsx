import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookMarked,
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
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { SpeakingPhrase } from '../../core/content/schemas';
import {
  getTopActiveBossesFromDb,
  recordRealOutputInDb,
  type ActiveBossSummary,
} from '../../core/boss';
import {
  buildGradingPacket,
  isSpeakingResult,
  type ActiveErrorBossInput,
  type SpeakingResult,
  type SrsFeedbackItem,
} from '../../core/grading';
import {
  BAND8_SPEAKING_BENCHMARKS,
  EXPORT_AUDIO_MIME_CANDIDATES,
  PRONUNCIATION_PROXY_DISCLAIMER_VI,
  createAudioRecorder,
  createMicVadMonitor,
  isAudioRecordingSupported,
  stopMediaStream,
  toRecordingMetrics,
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
import {
  AUDIO_STORAGE_WARNING_BYTES,
  speakingRepo,
} from '../../core/storage/repos/recordingRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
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
import { GradingPanel, emitProfileUpdated, type GradingPanelGradedPayload } from '../_shared';
import type { GameProps } from '../registry';
import {
  PART2_MIN_WARN_SEC,
  PART2_PREP_SEC,
  PART_EST_MINUTES,
  PART_TRANSITION_MS,
  adaptSpeakingSampleResponse,
  advanceFromPartTransition,
  awardS1MasteryXp,
  beginMockExam,
  buildSpeakingCalibratedEvaluation,
  buildSpeakingPacketInput,
  buildTake2CueCardHud,
  checkTranscriptMemorization,
  createMockExamState,
  enterMicCheck,
  extractBossErrorsFromSpeakingResult,
  extractSessionPauseMarkers,
  finishExaminerPrompt,
  formatClockMMSS,
  getCurrentRotation,
  getCurrentTurn,
  getPartTransitionCopy,
  isCalibrationPredictionAccurate,
  loadMasterStoryPersonalization,
  pruneExcessRecordingBlobs,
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
  type MasterStoryPersonalizationMap,
  type MockExamState,
  type MockMode,
  type MockSessionStyle,
  type RetryComparison,
  type SpeakingCalibratedEvaluation,
} from './engine';
import { MasterStoriesDrawer } from './MasterStoriesDrawer';
import { MultimodalExportCard } from './MultimodalExportCard';
import { ReverseSpeakingFlow } from './ReverseSpeakingFlow';
import {
  loadAllSpeakingContent,
  resolveSpeakingAudioUrl,
  type SpeakingContentBundle,
} from './speakingLoader';
import { Take2Hud } from './Take2Hud';
import { VerbatimGate } from './VerbatimGate';
import { WaveformPauseStrip } from './WaveformPauseStrip';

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

const BAND_PREDICTION_OPTIONS = [5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0] as const;

const MODE_OPTIONS: ReadonlyArray<{
  id: MockMode;
  title: string;
  descVi: string;
}> = [
  {
    id: 'full',
    title: 'Full Test (P1 → P2 → P3)',
    descVi: 'Trọn buổi thi ~12–14 phút: 2 topic Part 1, Cue Card 1p+2p, và Part 3 có follow-up động.',
  },
  {
    id: 'part1',
    title: 'Part 1 · Khởi động',
    descVi: '2 chủ đề quen thuộc (5 câu, tối đa 45s/câu), luyện phản xạ khung Answer → Reason → Example.',
  },
  {
    id: 'part2',
    title: 'Part 2 · Long Turn',
    descVi: '1 phút ghi chú Cue Card + 2 phút nói liên tục + 1 câu rounding-off.',
  },
  {
    id: 'part3',
    title: 'Part 3 · Thảo luận sâu',
    descVi: '4 câu trừu tượng + tối đa 2 câu follow-up động theo câu trả lời của bạn (75s/câu).',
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

  // Zero-AI v2 features: Ngược-S mode (?reverse=1), Master Stories personalization, Top 3 Active Error Bosses
  const [reverseMode, setReverseMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const search = new URLSearchParams(window.location.search);
      if (search.get('reverse') === '1') return true;
      const hashQuery = window.location.hash.split('?')[1];
      if (hashQuery && new URLSearchParams(hashQuery).get('reverse') === '1') return true;
    } catch {
      // ignore URL parse error
    }
    return false;
  });
  const [storiesDrawerOpen, setStoriesDrawerOpen] = useState(false);
  const [storyPersonalization, setStoryPersonalization] = useState<MasterStoryPersonalizationMap>({});
  const [activeBosses, setActiveBosses] = useState<ActiveBossSummary[]>([]);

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

  // Audio / Mic / VAD runtime state (Zero-AI: NO automatic Web Speech API per NC-SR-20 & D-MAX-03!)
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

  // Transcript notes during active turn (manual optional only — zero cloud ASR!)
  const [turnTranscript, setTurnTranscript] = useState('');
  const [showLiveTranscriptInExam, setShowLiveTranscriptInExam] = useState(false);
  const [showIdeaHints, setShowIdeaHints] = useState(false);
  const [showSampleNotes, setShowSampleNotes] = useState(false);

  // Recorded Audio Blobs keyed by turnId (kept in memory for playback, Step 3 export & Dexie save)
  const [turnAudioUrls, setTurnAudioUrls] = useState<Record<string, string>>({});
  const turnAudioUrlsRef = useRef<Record<string, string>>({});
  turnAudioUrlsRef.current = turnAudioUrls;
  const [primaryAudioBlob, setPrimaryAudioBlob] = useState<Blob | null>(null);
  const turnBlobsRef = useRef<Record<string, Blob>>({});

  // Zero-AI Step 2 (Verbatim 30s Gate) & Step 3/4 (Multimodal Grade + Take 2 HUD)
  const [verbatimDone, setVerbatimDone] = useState(false);
  const [verbatimText, setVerbatimText] = useState('');
  const [gradedResult, setGradedResult] = useState<SpeakingResult | null>(null);
  const [calibratedEval, setCalibratedEval] = useState<SpeakingCalibratedEvaluation | null>(null);
  const [bossFeedbackBanner, setBossFeedbackBanner] = useState<string | null>(null);
  const [predictedBand, setPredictedBand] = useState<number | null>(null);
  const [calibrationFeedback, setCalibrationFeedback] = useState<{
    predicted: number;
    actualMid: number;
    accurate: boolean;
    awardedXp: number;
    cappedByDailyLimit: boolean;
  } | null>(null);
  const [sessionMasteryXp, setSessionMasteryXp] = useState<number>(0);
  const calibrationAwardedAttemptRef = useRef<string | null>(null);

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
  const examinerAudioRef = useRef<HTMLAudioElement | null>(null);
  const phraseAudioRef = useRef<HTMLAudioElement | null>(null);
  const turnStartPerfRef = useRef<number>(0);
  const submittingTurnRef = useRef<boolean>(false);
  const persistedAttemptRef = useRef<string | null>(null);
  const examStateRef = useRef<MockExamState | null>(null);
  const turnTranscriptRef = useRef<string>('');
  const finishActiveTurnRef = useRef<(forceFinish?: boolean) => Promise<void>>(async () => undefined);

  examStateRef.current = examState;
  turnTranscriptRef.current = turnTranscript;

  const recordingSupported = useMemo(() => isAudioRecordingSupported(), []);
  const currentRotation = useMemo(() => getCurrentRotation(), []);

  // Load speaking datasets, recent recordings, Master Stories personalization & Top 3 Error Bosses on mount
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [bundle, recent, savedStories, topBosses] = await Promise.all([
          loadAllSpeakingContent(),
          speakingRepo.list().catch(() => [] as RecordingRecord[]),
          loadMasterStoryPersonalization().catch(() => ({})),
          getTopActiveBossesFromDb(3).catch(() => [] as ActiveBossSummary[]),
        ]);
        if (!active) return;
        setContent(bundle);
        setHistoryRecords(recent);
        setStoryPersonalization(savedStories);
        setActiveBosses(topBosses);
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
      Object.values(turnAudioUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
      turnAudioUrlsRef.current = {};
    };
  }, [stopAllCaptureHardware]);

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
    Object.values(turnAudioUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    turnAudioUrlsRef.current = {};
    setManualOnlyMode(false);
    setMicPermissionError(null);
    setMicCheckState('idle');
    setSavedRecordingId(null);
    setHasClaudeGrade(false);
    setVerbatimDone(false);
    setVerbatimText('');
    setGradedResult(null);
    setCalibratedEval(null);
    setBossFeedbackBanner(null);
    setPredictedBand(null);
    setCalibrationFeedback(null);
    setSessionMasteryXp(0);
    calibrationAwardedAttemptRef.current = null;
    setPrimaryAudioBlob(null);
    persistedAttemptRef.current = null;
    turnBlobsRef.current = {};
    setTurnAudioUrls({});
    setExamState(enterMicCheck(initial));
  }, [buildExamFromSetup]);

  const handleStartManualOnly = useCallback(() => {
    const initial = buildExamFromSetup();
    if (!initial) return;
    stopAllCaptureHardware(true);
    Object.values(turnAudioUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    turnAudioUrlsRef.current = {};
    setManualOnlyMode(true);
    setMicPermissionError(null);
    setSavedRecordingId(null);
    setHasClaudeGrade(false);
    setVerbatimDone(false);
    setVerbatimText('');
    setGradedResult(null);
    setCalibratedEval(null);
    setBossFeedbackBanner(null);
    setPredictedBand(null);
    setCalibrationFeedback(null);
    setSessionMasteryXp(0);
    calibrationAwardedAttemptRef.current = null;
    setPrimaryAudioBlob(null);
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
      const finalTranscript = latestTranscript;
      let audioBytes = 0;
      let hasAudio = false;

      try {
        if (vadMonitorRef.current) {
          vadSummary = vadMonitorRef.current.stop();
          vadMonitorRef.current = null;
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
        asrSegments: [],
        hasAudio,
        audioBytes,
        forceFinish: true,
      });

      setExamState(outcome.state);
      setTurnTranscript('');
      submittingTurnRef.current = false;

      if (outcome.state.phase === 'recap') {
        stopAllCaptureHardware(true);
      }
    },
    [showToast, stopAllCaptureHardware],
  );

  finishActiveTurnRef.current = finishActiveTurn;

  // Start Local Recorder (prefer audio/mp4 for iOS Safari / multimodal) + Local WebAudio VAD (ZERO cloud ASR per NC-SR-20!)
  useEffect(() => {
    if (!examState || examState.phase !== 'candidate_speaking' || !currentTurn) return;

    turnStartPerfRef.current = performance.now();
    submittingTurnRef.current = false;
    setTurnTranscript('');

    if (manualOnlyMode || !recordingSupported) {
      setVadStatusLabel('Chế độ nhập chữ (không dùng mic)');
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
          setVadStatusLabel('Không có micro — nhập câu trả lời bên dưới');
          return;
        }

        const recorder = createAudioRecorder({
          stopStreamOnStop: false,
          preferredMimeTypes: EXPORT_AUDIO_MIME_CANDIDATES,
        });
        recorderRef.current = recorder;
        await recorder.start(stream);
        if (cancelled) {
          recorder.cancel();
          return;
        }
        setIsRecording(true);

        // Start local WebAudio RMS/VAD with per-part silence rules (P1: 2.5s, P3: 3.0s, P2: disabled before 60s)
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
            else if (snap.status === 'speaking') setVadStatusLabel('Đang thu âm & đo nhịp cục bộ');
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
      } catch {
        setVadStatusLabel('Không mở được micro — chuyển sang nhập chữ');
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
        setPrimaryAudioBlob(primaryBlob);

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

        // Enforce 300-recording audio blob cap (`00-SPEC` §7 / G5) while preserving transcripts & scores
        await pruneExcessRecordingBlobs();

        await attemptRepo.saveSession({
          attempt: {
            gameId: 's1',
            mode: examState.style,
            startedAt: examState.startedAtMs,
            endedAt: examState.endedAtMs ?? Date.now(),
            score: sessionSummary.selfPracticeScore,
            total: 100,
            xp: 0,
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
  // Recap Handlers: Zero-AI Pause Analysis, s-2.0 Packet, Boss N1, Take 2 HUD, Phrases SRS
  // -------------------------------------------------------------------------

  const pauseOverview = useMemo(() => {
    if (!examState || examState.phase !== 'recap') return null;
    return extractSessionPauseMarkers(examState);
  }, [examState]);

  const activeBossInputs: ActiveErrorBossInput[] = useMemo(
    () =>
      activeBosses.slice(0, 3).map((b) => ({
        code: b.code,
        titleVi: b.titleVi,
        ruleVi: b.ruleVi,
        hp: b.hp,
        status: b.status,
      })),
    [activeBosses],
  );

  const gradingPacketInput = useMemo(() => {
    if (!examState || examState.phase !== 'recap') return null;
    const windowLabel = pauseOverview?.worstWindow
      ? `${formatClockMMSS(pauseOverview.worstWindow.startSec)}–${formatClockMMSS(pauseOverview.worstWindow.endSec)}`
      : undefined;
    return buildSpeakingPacketInput(examState, {
      activeErrorBosses: activeBossInputs,
      audioAttached: Boolean(primaryAudioBlob && primaryAudioBlob.size > 0),
      verbatimSelfTranscript: verbatimText || undefined,
      verbatimWindowLabel: windowLabel,
    });
  }, [examState, pauseOverview, activeBossInputs, primaryAudioBlob, verbatimText]);

  const builtGradingPacket = useMemo(() => {
    if (!gradingPacketInput) return null;
    return buildGradingPacket(gradingPacketInput);
  }, [gradingPacketInput]);

  const recapMemorizationCheck = useMemo(() => {
    if (!examState || examState.phase !== 'recap') return null;
    const combined = [
      ...examState.completedTurns.map((t) => t.transcript),
      verbatimText,
    ]
      .filter(Boolean)
      .join(' ');
    return checkTranscriptMemorization(combined, examState, content?.phrases ?? []);
  }, [examState, verbatimText, content?.phrases]);

  const take2HudData = useMemo(() => {
    if (!examState || examState.phase !== 'recap') return null;
    return buildTake2CueCardHud(examState, {
      gradedResult,
      phrases: content?.phrases ?? [],
      masterStories: content?.masterStories ?? [],
      personalization: storyPersonalization,
    });
  }, [examState, gradedResult, content?.phrases, content?.masterStories, storyPersonalization]);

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

      setGradedResult(result);
      const overallBand = payload.postcheck.computedOverallBand ?? 6.0;
      const evaluation = buildSpeakingCalibratedEvaluation(
        result,
        overallBand,
        payload.postcheck.rawAverageBand ?? undefined,
      );
      setCalibratedEval(evaluation);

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

      if (payload.postcheck.allowBandEvidence) {
        const totalDurMin =
          (pauseOverview?.primaryTurnDurationSec || sessionSummary?.totalDurationSec || 0) / 60;
        const midClausePausesPerMin =
          pauseOverview && totalDurMin > 0
            ? Number((pauseOverview.midClauseTimestampsSec.length / totalDurMin).toFixed(2))
            : undefined;
        const { gateEvaluation } = await bandRepo.addProductiveWithGate(
          {
            skill: 'S',
            mode: examState?.style === 'exam' ? 'exam' : 'training',
            ts: Date.now(),
            band: evaluation.range.lowerBound,
            sourceGameId: 's1',
          },
          {
            attemptId: examState?.attemptId ?? `s1-${Date.now()}`,
            lowerBound: evaluation.range.lowerBound,
            upperBound: evaluation.range.upperBound,
            midClausePausesPerMin,
          },
        );
        if (gateEvaluation.newlyUnlocked.length > 0) {
          setSessionMasteryXp((prev) => prev + gateEvaluation.masteryXpEarned);
          emitProfileUpdated();
          const labels = gateEvaluation.newlyUnlocked.map((g) => g.level.toFixed(1)).join(', ');
          showToast(
            `Mở khóa Cổng Band Speaking ${labels}!`,
            `+${gateEvaluation.masteryXpEarned} Mastery XP ngoài trần ngày.`,
            'correct',
          );
        }
      }

      // Connect N1 Error Bosses (`INV-PED-05`: 3 consecutive clean real outputs defeat a Boss)
      let bossNotice: string | null = null;
      if (examState?.attemptId) {
        try {
          const detectedErrors = extractBossErrorsFromSpeakingResult(result);
          const bossTransition = await recordRealOutputInDb({
            attemptId: examState.attemptId,
            kind: 'speaking',
            detectedErrors,
          });
          const refreshedBosses = await getTopActiveBossesFromDb(3);
          setActiveBosses(refreshedBosses);

          if (!bossTransition.skippedDuplicateAttempt) {
            if (bossTransition.defeatedCodes.length > 0) {
              let defeatedXp = 0;
              for (let i = 0; i < bossTransition.defeatedCodes.length; i++) {
                const res = await awardS1MasteryXp('boss_defeated');
                defeatedXp += res.awardedXp;
              }
              if (defeatedXp > 0) {
                setSessionMasteryXp((prev) => prev + defeatedXp);
                emitProfileUpdated();
              }
              bossNotice = `Hạ gục Boss ${bossTransition.defeatedCodes.join(', ')} (+${bossTransition.masteryXpEarned} Mastery XP)!`;
            } else if (bossTransition.healedCodes.length > 0) {
              bossNotice = `Boss tái phát (${bossTransition.healedCodes.join(', ')}) đã hồi +50% máu — hãy vào N1 xử lý lại.`;
            } else if (bossTransition.spawnedCodes.length > 0) {
              bossNotice = `Triệu hồi Boss mới ở N1: ${bossTransition.spawnedCodes.join(', ')}.`;
            }
          }
        } catch {
          // Keep grading resilient in restricted storage
        }
      }
      setBossFeedbackBanner(bossNotice);

      const attemptKey = examState?.attemptId ?? 'current';
      if (!hasClaudeGrade && calibrationAwardedAttemptRef.current !== attemptKey) {
        setHasClaudeGrade(true);
        calibrationAwardedAttemptRef.current = attemptKey;
        if (predictedBand !== null) {
          const accurate = isCalibrationPredictionAccurate(
            predictedBand,
            evaluation.range.midpoint,
          );
          if (accurate) {
            const calRes = await awardS1MasteryXp('calibration_accurate');
            if (calRes.awardedXp > 0) {
              setSessionMasteryXp((prev) => prev + calRes.awardedXp);
              emitProfileUpdated();
            }
            setCalibrationFeedback({
              predicted: predictedBand,
              actualMid: evaluation.range.midpoint,
              accurate: true,
              awardedXp: calRes.awardedXp,
              cappedByDailyLimit: calRes.cappedByDailyLimit,
            });
          } else {
            setCalibrationFeedback({
              predicted: predictedBand,
              actualMid: evaluation.range.midpoint,
              accurate: false,
              awardedXp: 0,
              cappedByDailyLimit: false,
            });
          }
        }
      }

      // Auto-add error items to V1 SRS via userItemRepo + cardRepo
      const errorItems = result.srsItems.filter((item) => item.kind === 'error');
      for (const errItem of errorItems) {
        const itemId = `err:s1_${makeSimpleHash(errItem.front + errItem.back)}`;
        await userItemRepo.upsertWithCard(
          {
            id: itemId,
            kind: 'error',
            front: errItem.front,
            back: errItem.back,
            noteVi: errItem.noteVi,
            source: 'speaking_feedback',
          },
          'err_fix',
          { cardSource: 'speaking_feedback', unlocked: true },
        );
      }

      showToast(
        `Đã lưu khoảng Band ${evaluation.range.displayVi}!`,
        bossNotice ??
          (errorItems.length > 0
            ? `Tự động thêm ${errorItems.length} lỗi vào hàng đợi ôn tập V1 · Bước 4 Take 2 HUD đã sẵn sàng.`
            : 'Bước 4 Take 2 Cue Card HUD đã được nâng cấp theo nhận xét mới nhất.'),
        'correct',
      );
    },
    [savedRecordingId, examState?.attemptId, examState?.style, hasClaudeGrade, predictedBand, showToast],
  );

  const handleAddSrsItem = useCallback(
    async (item: SrsFeedbackItem) => {
      const prefix = item.kind === 'error' ? 'err' : 'col';
      const face = item.kind === 'error' ? 'err_fix' : 'col_gap';
      const itemId = `${prefix}:s1_${makeSimpleHash(item.front + item.back)}`;
      await userItemRepo.upsertWithCard(
        {
          id: itemId,
          kind: item.kind === 'error' ? 'error' : 'collocation',
          front: item.front,
          back: item.back,
          noteVi: item.noteVi,
          source: 'speaking_feedback',
        },
        face,
        { cardSource: 'speaking_feedback', unlocked: true },
      );
      showToast(`Đã lưu "${item.front}" vào Sổ ôn tập!`, undefined, 'correct');
    },
    [showToast],
  );

  const handleSavePhraseToSrs = useCallback(
    async (phrase: SpeakingPhrase) => {
      await userItemRepo.upsertWithCard(
        {
          id: phrase.id,
          kind: 'collocation',
          front: phrase.band6Equivalent || phrase.usageVi,
          back: phrase.phrase,
          noteVi: phrase.usageVi,
          source: 'speaking_feedback',
        },
        'col_gap',
        { cardSource: 'speaking_feedback', unlocked: true },
      );
      await cardRepo.upsert(
        createNewCard(phrase.id, 'col_gap', {
          unlocked: true,
          source: 'speaking_feedback',
        }),
      );
      setSavedPhraseIds((prev) => ({ ...prev, [phrase.id]: true }));
      showToast(`Đã lưu cụm "${phrase.phrase}" vào Sổ ôn tập!`, phrase.usageVi, 'correct');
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
  // Render Reverse Speaking (`Ngược-S · Học từ mẫu`) when toggled or `?reverse=1`
  // -------------------------------------------------------------------------

  if (reverseMode) {
    return (
      <ReverseSpeakingFlow
        content={content}
        onExitReverse={() => setReverseMode(false)}
      />
    );
  }

  // -------------------------------------------------------------------------
  // Render Phase 1: Setup Screen
  // -------------------------------------------------------------------------

  if (!examState || examState.phase === 'setup') {
    const activePreviewCueCard =
      selectedCueCardId !== 'auto'
        ? content.part2Cards.find((c) => c.id === selectedCueCardId) ?? null
        : content.part2Cards[0] ?? null;

    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 overflow-x-hidden" data-testid="s1-setup">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}assets/icons/fluent/games/s1.webp`}
              alt=""
              aria-hidden="true"
              loading="eager"
              width={40}
              height={40}
              className={`w-10 h-10 shrink-0 object-contain mt-0.5 ${sessionStyle !== 'exam' ? 'lexi-idle-breathe' : ''}`}
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="speaking" size="sm">
                  S1 · Mock Examiner · Chấm ngoại tuyến 4 bước
                </Pill>
                <Pill tone="neutral" size="sm">
                  Đợt {currentRotation} · {content.part1Topics.length} Part 1 · {content.part2Cards.length} Cue Card · {content.part3Sets.length} Part 3
                </Pill>
              </div>
              <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
                Phòng thi thử Speaking 4 bước &amp; Kho 15 Master Stories
              </h1>
              <p className="text-sm max-w-2xl" style={{ color: 'var(--color-text-dim)' }}>
                (1) Thu âm &amp; đo nhịp ngập ngừng cục bộ → (2) Tự chép 30 giây đoạn vấp → (3) Xuất tệp ghi âm (.m4a hoặc .webm) + Phiếu chấm chi tiết chấm đa phương thức 0đ → (4) Take 2 Cue Card HUD.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Sparkles className="w-4 h-4" />}
              onClick={() => setReverseMode(true)}
              data-testid="s1-toggle-reverse-btn"
            >
              Học từ mẫu (Ngược)
            </Button>

            {content.masterStories.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<BookMarked className="w-4 h-4" />}
                onClick={() => setStoriesDrawerOpen(true)}
                data-testid="s1-open-stories-btn"
              >
                15 Master Stories ({content.masterStories.length})
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => onExit()}
            >
              Thoát
            </Button>
          </div>
        </div>

        {/* Active Error Bosses strip if any */}
        {activeBosses.length > 0 && (
          <Card padding="sm" className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: 'var(--color-wrong)' }}>
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Boss lỗi N1 đang theo dõi (sẽ chèn vào Phiếu chấm chi tiết):
            </span>
            {activeBosses.slice(0, 3).map((b) => (
              <Pill key={b.code} tone={b.status === 'stunned' ? 'partial' : 'wrong'} size="sm">
                {b.code} · {b.titleVi}
              </Pill>
            ))}
          </Card>
        )}

        <MasterStoriesDrawer
          open={storiesDrawerOpen}
          onClose={() => setStoriesDrawerOpen(false)}
          stories={content.masterStories}
          activeCueCard={activePreviewCueCard}
          personalization={storyPersonalization}
          onPersonalizationChange={setStoryPersonalization}
        />

        {/* 4 Modes Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MODE_OPTIONS.map((opt) => {
            const active = selectedMode === opt.id;
            const modeIconMap: Record<string, string> = {
              full: 'assets/icons/fluent/badges/first-speaking.webp',
              part1: 'assets/icons/fluent/ui/compass.webp',
              part2: 'assets/icons/fluent/ui/lightbulb.webp',
              part3: 'assets/icons/fluent/ui/brain.webp',
            };
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedMode(opt.id)}
                data-testid={`s1-mode-${opt.id}`}
                className="text-left rounded-[var(--radius-lg)] border p-3.5 sm:p-4 transition-colors cursor-pointer space-y-1.5"
                style={{
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-speaking) 12%, var(--color-surface))'
                    : 'var(--color-surface)',
                  borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={`${import.meta.env.BASE_URL}${modeIconMap[opt.id]}`}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      width={32}
                      height={32}
                      className="w-8 h-8 shrink-0 object-contain"
                    />
                    <span className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                      {opt.title}
                    </span>
                  </div>
                  <Pill tone={active ? 'speaking' : 'neutral'} size="sm">
                    0 XP phiên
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
                    className="min-h-[44px] px-3.5 py-2 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--color-surface-2)' : 'transparent',
                      borderColor: active ? 'var(--color-speaking)' : 'var(--color-border)',
                      color: active
                        ? 'color-mix(in srgb, var(--color-speaking) 55%, var(--color-text))'
                        : 'var(--color-text-dim)',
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
                <div className="relative">
                  <select
                    value={selectedPart1Id}
                    onChange={(e) => setSelectedPart1Id(e.target.value)}
                    className="w-full appearance-none min-h-[44px] rounded-[var(--radius-sm)] border pl-3 pr-9 py-2 text-sm cursor-pointer"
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
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4"
                    style={{ color: 'var(--color-text-dim)' }}
                    aria-hidden="true"
                  />
                </div>
              </label>
            )}

            {(selectedMode === 'part2' || selectedMode === 'full') && (
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold block" style={{ color: 'var(--color-text-dim)' }}>
                  Part 2 Cue Card
                </span>
                <div className="relative">
                  <select
                    value={selectedCueCardId}
                    onChange={(e) => setSelectedCueCardId(e.target.value)}
                    className="w-full appearance-none min-h-[44px] rounded-[var(--radius-sm)] border pl-3 pr-9 py-2 text-sm cursor-pointer"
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
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4"
                    style={{ color: 'var(--color-text-dim)' }}
                    aria-hidden="true"
                  />
                </div>
              </label>
            )}

            {selectedMode === 'part3' && (
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold block" style={{ color: 'var(--color-text-dim)' }}>
                  Bộ câu hỏi Part 3
                </span>
                <div className="relative">
                  <select
                    value={selectedPart3Id}
                    onChange={(e) => setSelectedPart3Id(e.target.value)}
                    className="w-full appearance-none min-h-[44px] rounded-[var(--radius-sm)] border pl-3 pr-9 py-2 text-sm cursor-pointer"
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
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4"
                    style={{ color: 'var(--color-text-dim)' }}
                    aria-hidden="true"
                  />
                </div>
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
      examState.style === 'training' ||
      showLiveTranscriptInExam;

    return (
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5 overflow-x-hidden" data-testid="s1-active-room">
        <MasterStoriesDrawer
          open={storiesDrawerOpen}
          onClose={() => setStoriesDrawerOpen(false)}
          stories={content.masterStories}
          activeCueCard={examState.cueCard}
          personalization={storyPersonalization}
          onPersonalizationChange={setStoryPersonalization}
          onInsertNotes={(notesText) =>
            setExamState((prev) => (prev ? updatePart2Notes(prev, notesText) : prev))
          }
        />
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Ghi chú chuẩn bị ({isPrep ? 'đang ghi' : 'tham khảo khi nói'})
                </h3>
                <div className="flex items-center gap-2">
                  {content.masterStories.length > 0 && examState.style === 'training' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<BookMarked className="w-3.5 h-3.5" />}
                      onClick={() => setStoriesDrawerOpen(true)}
                      data-testid="s1-part2-stories-btn"
                    >
                      Master Story (4 bước)
                    </Button>
                  )}
                  <span className="text-xs font-mono" style={{ color: 'var(--color-text-faint)' }}>
                    {isPrep ? '1 phút chuẩn bị' : `${formatClockMMSS(examState.turnElapsedSec)} / 02:00`}
                  </span>
                </div>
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
                    {!manualOnlyMode && (
                      <Pill tone="info" size="sm">
                        Ghi âm &amp; đo nhịp ngắt cục bộ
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

            {/* Optional manual transcript notes (Zero-AI: NO browser Web Speech API sending voice out) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="s1-live-transcript"
                  className="text-xs font-semibold"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  {manualOnlyMode
                    ? 'Nhập câu trả lời tiếng Anh của bạn (tính tốc độ nói, độ đa dạng từ vựng & xuất gói chấm)'
                    : 'Ghi chú câu trả lời (tuỳ chọn — ở Bước 2 bạn sẽ tự chép 30s đoạn vấp từ file ghi âm)'}
                </label>

                {examState.style === 'exam' && !manualOnlyMode && (
                  <button
                    type="button"
                    onClick={() => setShowLiveTranscriptInExam((v) => !v)}
                    className="text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--color-info)' }}
                  >
                    {showLiveTranscriptInExam ? 'Ẩn ô ghi chú' : 'Hiện ô ghi chú'}
                  </button>
                )}
              </div>

              {showTranscriptBox ? (
                <textarea
                  id="s1-live-transcript"
                  data-ui="passage"
                  value={turnTranscript}
                  onChange={(e) => {
                    setTurnTranscript(e.target.value);
                  }}
                  rows={isPart2Long ? 5 : 3}
                  placeholder="Nói tự nhiên vào micro (hoặc gõ nháp câu trả lời tiếng Anh nếu muốn)..."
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
                  Chế độ Exam ẩn khung chữ để giữ tập trung. File ghi âm và nhịp khựng cục bộ sẽ mở ở Bước 2 &amp; 3 ngay khi kết thúc.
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
      label: 'Độ dài cụm nói liền',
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
      label: 'Từ đệm / phút',
      value: combined.fillersPerMin.toFixed(1),
      target: `Band 8: ≤ ${BAND8_SPEAKING_BENCHMARKS.maxFillersPerMin}`,
      status: benchmarks.fillersPerMin,
    },
    {
      label: 'Độ đa dạng từ vựng',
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
      className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 pb-12 overflow-x-hidden"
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
              <Pill tone={sessionMasteryXp > 0 ? 'speaking' : 'neutral'} data-testid="s1-recap-xp-pill">
                {sessionMasteryXp > 0 ? `+${sessionMasteryXp} Mastery XP` : '0 XP phiên'}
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
                <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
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

      {/* Rote Memorization Warning (>= 60% 3-gram overlap against model samples) */}
      {recapMemorizationCheck?.isMemorizedWarning && recapMemorizationCheck.warningVi && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border p-3.5 flex items-start gap-2.5 text-xs"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))',
            borderColor: 'var(--color-partial)',
            color: 'var(--color-text)',
          }}
          data-testid="s1-recap-memorization-warning"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
          <p className="leading-relaxed font-medium">{recapMemorizationCheck.warningVi}</p>
        </div>
      )}

      {/* Step 2: 30s Verbatim Self-Transcription Noticing Gate (Lynch 2007) */}
      {!verbatimDone && pauseOverview && (
        <VerbatimGate
          audioUrl={
            pauseOverview.primaryTurnId ? turnAudioUrls[pauseOverview.primaryTurnId] ?? null : null
          }
          durationSec={Math.max(1, pauseOverview.primaryTurnDurationSec || sessionSummary.totalDurationSec)}
          markers={pauseOverview.markers}
          worstWindow={pauseOverview.worstWindow}
          referenceTexts={[
            ...(examState.cueCard?.band8Sample.text ? [examState.cueCard.band8Sample.text] : []),
            ...content.phrases.map((p) => p.example),
          ]}
          initialValue={verbatimText}
          onComplete={(text) => {
            setVerbatimText(text);
            setVerbatimDone(true);
            showToast(
              'Đã lưu bản tự chép 30s đoạn vấp',
              'Bản tự chép đã được chèn sẵn vào Phiếu chấm chi tiết ở Bước 3.',
              'correct',
            );
          }}
          onSkip={() => setVerbatimDone(true)}
        />
      )}

      {verbatimDone && (
        <Card padding="sm" className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-correct)' }} />
            <span style={{ color: 'var(--color-text-dim)' }}>
              {verbatimText
                ? `Bước 2 hoàn tất · Đã đính kèm bản tự chép (${verbatimText.split(/\s+/).filter(Boolean).length} từ) vào Phiếu chấm chi tiết.`
                : 'Bước 2 đã bỏ qua nhanh — bạn vẫn có thể mở lại bất cứ lúc nào.'}
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setVerbatimDone(false)}>
            Mở lại Cổng 30s tự chép
          </Button>
        </Card>
      )}

      {/* Local Acoustic Pause Timeline (Step 1 result) */}
      {pauseOverview && (
        <WaveformPauseStrip
          durationSec={Math.max(1, pauseOverview.primaryTurnDurationSec || sessionSummary.totalDurationSec)}
          markers={pauseOverview.markers}
          worstWindow={pauseOverview.worstWindow}
        />
      )}

      {/* Step 3: 2-Tap Synchronous Multimodal Export Card (iOS Safari Bẫy B3) + GradingPanel */}
      {builtGradingPacket && (
        <MultimodalExportCard
          fullPromptMarkdown={builtGradingPacket.markdown}
          audioBlob={primaryAudioBlob}
          fileBaseName={`speaking-${examState.attemptId}`}
          activeBosses={activeBossInputs}
          midClauseTimestampsSec={pauseOverview?.midClauseTimestampsSec ?? []}
          onCopied={() => showToast('Đã chép Phiếu chấm chi tiết!', undefined, 'correct')}
        />
      )}

      {/* Calibrated Band Range & Evidence Quotes Banner */}
      {calibratedEval && (
        <Card padding="md" skillAccent="speaking" className="space-y-3" data-testid="s1-calibrated-band-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-speaking)' }}>
                Khoảng Band Speaking hiệu chỉnh
              </span>
              <p className="text-2xl font-extrabold font-mono" style={{ color: 'var(--color-text)' }}>
                {calibratedEval.range.displayVi}
              </p>
            </div>
            <Pill
              tone={
                calibratedEval.pronunciationConfidence === 'high'
                  ? 'correct'
                  : calibratedEval.pronunciationConfidence === 'medium'
                    ? 'info'
                    : 'partial'
              }
              size="sm"
            >
              Độ tin cậy Phát âm: {calibratedEval.pronunciationConfidence}
            </Pill>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            {calibratedEval.pronunciationNoteVi}
          </p>

          {calibratedEval.evidenceQuotes.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                Trích dẫn minh chứng ({calibratedEval.evidenceQuotes.length} câu):
              </p>
              <ul className="space-y-1 text-xs italic pl-4 list-disc" style={{ color: 'var(--color-text-dim)' }}>
                {calibratedEval.evidenceQuotes.slice(0, 5).map((q, idx) => (
                  <li key={idx}>&ldquo;{q}&rdquo;</li>
                ))}
              </ul>
            </div>
          )}

          {bossFeedbackBanner && (
            <div
              className="rounded-[var(--radius-sm)] border p-2.5 text-xs font-semibold flex items-center gap-2"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-speaking)',
                color: 'var(--color-text)',
              }}
              data-testid="s1-boss-feedback-banner"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: 'var(--color-speaking)' }} />
              <span>{bossFeedbackBanner}</span>
            </div>
          )}
        </Card>
      )}

      {/* 0-Cost Claude / Gemini Multimodal Grading Panel */}
      {gradingPacketInput && (
        <div className="space-y-3">
          {/* Optional 1-tap Self-Prediction Band (calibration_accurate: +20 Mastery XP if |pred - actual| <= 0.5) */}
          <Card padding="md" className="space-y-2.5" data-testid="s1-band-prediction-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Tự dự đoán Band trước khi dán kết quả (tuỳ chọn)
                </p>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Chọn 1 chạm trước khi chấm — nếu lệch ≤ 0.5 so với mức ước lượng, nhận +20 Mastery XP (tối đa 1 lần/bài).
                </p>
              </div>
              {predictedBand !== null && (
                <Pill tone="speaking" size="sm" data-testid="s1-predicted-band-pill">
                  Dự đoán: {predictedBand.toFixed(1)}
                </Pill>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn Band tự dự đoán">
              {BAND_PREDICTION_OPTIONS.map((bandVal) => {
                const selected = predictedBand === bandVal;
                return (
                  <button
                    key={bandVal}
                    type="button"
                    disabled={hasClaudeGrade}
                    aria-pressed={selected}
                    data-testid={`s1-predict-band-${bandVal.toFixed(1)}`}
                    onClick={() => setPredictedBand((prev) => (prev === bandVal ? null : bandVal))}
                    className="min-h-[44px] min-w-[48px] px-3 rounded-[var(--radius-sm)] border text-xs font-mono font-bold tabular-nums cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: selected
                        ? 'color-mix(in srgb, var(--color-speaking) 18%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: selected ? 'var(--color-speaking)' : 'var(--color-border)',
                      color: selected ? 'var(--color-speaking)' : 'var(--color-text)',
                    }}
                  >
                    {bandVal.toFixed(1)}
                  </button>
                );
              })}
            </div>

            {calibrationFeedback && (
              <div
                role="status"
                data-testid="s1-calibration-feedback"
                className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: calibrationFeedback.accurate
                    ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: calibrationFeedback.accurate
                    ? 'var(--color-correct)'
                    : 'var(--color-border)',
                  color: calibrationFeedback.accurate ? 'var(--color-correct)' : 'var(--color-text-dim)',
                }}
              >
                {calibrationFeedback.accurate
                  ? calibrationFeedback.awardedXp > 0
                    ? `Tự dự đoán chuẩn xác (${calibrationFeedback.predicted.toFixed(1)} vs ước lượng ${calibrationFeedback.actualMid.toFixed(1)}, lệch ≤ 0.5) · +${calibrationFeedback.awardedXp} Mastery XP!`
                    : `Tự dự đoán chuẩn xác (${calibrationFeedback.predicted.toFixed(1)} vs ${calibrationFeedback.actualMid.toFixed(1)}) — đã chạm trần 400 XP/ngày.`
                  : `Tự dự đoán ${calibrationFeedback.predicted.toFixed(1)} lệch > 0.5 so với mức ước lượng ${calibrationFeedback.actualMid.toFixed(1)} (0 Mastery XP).`}
              </div>
            )}
          </Card>

          <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
            Dán JSON kết quả chấm 4 tiêu chí (FC · LR · GRA · P)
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

      {/* Step 4: Take 2 Cue Card Upgrade HUD (Immediate 60–90s re-recording) */}
      {take2HudData && (
        <Take2Hud
          hud={take2HudData}
          take1Metrics={combined}
          take1AudioUrl={
            pauseOverview?.primaryTurnId ? turnAudioUrls[pauseOverview.primaryTurnId] ?? null : null
          }
          onTake2Complete={(comp) => {
            showToast('Hoàn tất Take 2!', comp.summaryVi, comp.improved ? 'correct' : 'info');
          }}
        />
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
                      Lưu bản nói lại & So sánh chỉ số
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
                      {retryComp.before.wordCount} → {retryComp.after.wordCount} · Cụm nói liền:{' '}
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

      {/* Band 8.0 Speaking Phrases Bank + Save to Sổ ôn tập */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
              <BookOpen className="w-4 h-4" style={{ color: 'var(--color-speaking)' }} />
              Kho cụm từ Band 8.0 · Lưu vào Sổ ôn tập
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Nâng cấp diễn đạt mua thời gian, lập luận Part 3 và lưu ngay các cụm tâm đắc vào Sổ ôn tập thông minh.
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
                    {isSaved ? 'Đã lưu Sổ ôn tập' : 'Lưu vào Sổ ôn tập'}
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
