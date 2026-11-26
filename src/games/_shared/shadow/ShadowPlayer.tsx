import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  createIdleTrackState,
  createTrackPlayer,
  type PlaybackRate,
  type TrackPlayerController,
  type TrackPlayerState,
} from '../../../core/audio/trackPlayer';
import { warmAudio } from '../../../core/audio/warmAudio';
import {
  createAudioRecorder,
  createMicVadMonitor,
  isAudioRecordingSupported,
  type AudioRecorder,
  type MicVadMonitor,
  type VadSummary,
} from '../../../core/speech';
import { Button, Pill } from '../../../design/components';
import {
  DEFAULT_SHADOW_ENVELOPE_BINS,
  advanceShadowRep,
  beginModelListen,
  beginShadowRep,
  completeShadowRep,
  createShadowSession,
  extractRmsEnvelope,
  finishModelListen,
  setShadowInputMode,
  setShadowRate,
  type ShadowPreset,
  type ShadowSessionState,
} from './ShadowEngine';

export interface ShadowPlayerProps {
  preset?: ShadowPreset;
  audioUrl: string;
  referenceText: string;
  chunks?: readonly string[];
  modelDurationSec?: number;
  targetRepsOverride?: number;
  onComplete?: (state: ShadowSessionState) => void;
  onSkip?: () => void;
  compact?: boolean;
  className?: string;
}

/**
 * Thử giải mã Blob ghi âm bằng Web Audio API để vẽ đường bao sóng âm 2 lớp chính xác.
 * Trả về `null` nếu môi trường không hỗ trợ decodeAudioData (vd headless/Safari hạn chế) — không bao giờ crash.
 */
async function decodeBlobToEnvelope(blob: Blob, bins = DEFAULT_SHADOW_ENVELOPE_BINS): Promise<number[] | null> {
  if (typeof window === 'undefined' || blob.size === 0) return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const buf = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buf.slice(0));
    const channel = decoded.getChannelData(0);
    return extractRmsEnvelope(channel, bins);
  } catch {
    return null;
  } finally {
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => undefined);
    }
  }
}

export const ShadowPlayer: React.FC<ShadowPlayerProps> = ({
  preset = 'l2-bottom-up',
  audioUrl,
  referenceText,
  chunks,
  modelDurationSec,
  targetRepsOverride,
  onComplete,
  onSkip,
  compact = false,
  className = '',
}) => {
  const micSupported = useMemo(() => isAudioRecordingSupported(), []);
  const [state, setState] = useState<ShadowSessionState>(() =>
    createShadowSession({
      preset,
      referenceText,
      audioUrl,
      chunks,
      modelDurationSec,
      targetRepsOverride,
      inputMode: 'guided_no_mic',
    }),
  );

  // Reset khi đổi câu hoặc cấu hình
  useEffect(() => {
    setState(
      createShadowSession({
        preset,
        referenceText,
        audioUrl,
        chunks,
        modelDurationSec,
        targetRepsOverride,
        inputMode: 'guided_no_mic',
      }),
    );
  }, [preset, referenceText, audioUrl, chunks, modelDurationSec, targetRepsOverride]);

  const playerRef = useRef<TrackPlayerController | null>(null);
  const [trackState, setTrackState] = useState<TrackPlayerState>(createIdleTrackState);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const vadMonitorRef = useRef<MicVadMonitor | null>(null);
  const liveRmsFramesRef = useRef<number[]>([]);
  const [micErrorVi, setMicErrorVi] = useState<string | null>(null);
  const [learnerBlobUrl, setLearnerBlobUrl] = useState<string | null>(null);
  const learnerAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    void warmAudio([audioUrl]);
  }, [audioUrl]);

  useEffect(() => {
    const controller = createTrackPlayer({ initialRate: state.config.defaultRate, initialVolume: 1 });
    playerRef.current = controller;
    controller.load(audioUrl, { durationHintSec: modelDurationSec });
    const unsubState = controller.onStateChange((st) => {
      setTrackState(st);
      if (st.status === 'ended') {
        setState((prev) => (prev.phase === 'listening_model' ? finishModelListen(prev) : prev));
      }
    });
    return () => {
      unsubState();
      controller.destroy();
      playerRef.current = null;
    };
  }, [audioUrl, modelDurationSec, state.config.defaultRate]);

  useEffect(() => {
    return () => {
      recorderRef.current?.dispose();
      vadMonitorRef.current?.stop();
      if (learnerBlobUrl) {
        URL.revokeObjectURL(learnerBlobUrl);
      }
    };
  }, [learnerBlobUrl]);

  const handlePlayModel = useCallback(() => {
    const controller = playerRef.current;
    if (!controller) return;
    controller.unlock();
    if (trackState.status === 'playing') {
      controller.pause();
      setState((prev) => finishModelListen(prev));
      return;
    }
    controller.setRate(state.rate);
    controller.seek(0);
    setState((prev) => beginModelListen(prev));
    void controller.play();
  }, [state.rate, trackState.status]);

  const handleStartShadow = useCallback(async () => {
    setMicErrorVi(null);
    playerRef.current?.pause();

    if (state.inputMode === 'guided_no_mic' || !micSupported) {
      setState((prev) => beginShadowRep(prev));
      return;
    }

    try {
      liveRmsFramesRef.current = [];
      const rec = createAudioRecorder({ timesliceMs: 200 });
      recorderRef.current = rec;
      const stream = await rec.start();

      const vad = createMicVadMonitor({
        calibrationDurationMs: 250,
        silenceTimeoutMs: null,
        onFrame: (snap) => {
          liveRmsFramesRef.current.push(snap.rms);
        },
      });
      vadMonitorRef.current = vad;
      try {
        vad.start(stream as unknown as MediaStream);
      } catch {
        // AudioContext unavailable; still record Blob cleanly
      }
      setState((prev) => beginShadowRep(prev));
    } catch {
      setMicErrorVi(
        'Không mở được micro — bạn vẫn có thể nhại theo giọng mẫu ở chế độ không cần mic.',
      );
      setState((prev) => beginShadowRep(setShadowInputMode(prev, 'guided_no_mic')));
    }
  }, [state.inputMode, micSupported]);

  const handleFinishShadow = useCallback(async () => {
    let vadSummary: VadSummary | null = null;
    let learnerEnvelope: number[] | undefined;
    let learnerDurationSec = 0;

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
        const recResult = await recorderRef.current.stop();
        learnerDurationSec = recResult.durationSec;
        if (learnerBlobUrl) URL.revokeObjectURL(learnerBlobUrl);
        if (recResult.blob.size > 0 && typeof URL.createObjectURL === 'function') {
          setLearnerBlobUrl(URL.createObjectURL(recResult.blob));
        }
        const decoded = await decodeBlobToEnvelope(recResult.blob, state.modelEnvelope.length);
        if (decoded) {
          learnerEnvelope = decoded;
        }
      } catch {
        // Fallback to live RMS frames below
      } finally {
        recorderRef.current.dispose();
        recorderRef.current = null;
      }
    }

    if (!learnerEnvelope && liveRmsFramesRef.current.length > 0) {
      const frames = new Float32Array(liveRmsFramesRef.current);
      learnerEnvelope = extractRmsEnvelope(frames, state.modelEnvelope.length);
    }

    setState((prev) => {
      const next = completeShadowRep(prev, {
        learnerEnvelope,
        learnerDurationSec,
        vadSummary,
      });
      if (next.phase === 'completed') {
        onComplete?.(next);
      }
      return next;
    });
  }, [learnerBlobUrl, onComplete, state.modelEnvelope.length]);

  const handleContinueAfterCompare = useCallback(() => {
    setState((prev) => {
      const next = advanceShadowRep(prev);
      if (next.phase === 'completed') {
        onComplete?.(next);
      }
      return next;
    });
  }, [onComplete]);

  const handleReplayLearner = useCallback(() => {
    if (!learnerBlobUrl) return;
    if (learnerAudioRef.current) {
      learnerAudioRef.current.pause();
    }
    const audio = new Audio(learnerBlobUrl);
    learnerAudioRef.current = audio;
    void audio.play().catch(() => undefined);
  }, [learnerBlobUrl]);

  const isPlayingModel = trackState.status === 'playing';
  const showDualBars = state.modelEnvelope.length > 0;

  return (
    <div
      data-testid="shadow-player"
      data-preset={state.preset}
      className={`rounded-[var(--radius-md)] border ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3.5'} ${className}`}
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: 'color-mix(in srgb, var(--color-listening) 40%, var(--color-border))',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Headphones
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--color-listening)' }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
              {state.config.titleVi}
            </h4>
            <p className="text-xs leading-snug" style={{ color: 'var(--color-text-dim)' }}>
              {state.config.subtitleVi}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Pill
            tone={state.phase === 'completed' ? 'correct' : 'listening'}
            data-testid="shadow-rep-counter"
          >
            Lần nhại: {state.completedReps}/{state.config.targetReps}
          </Pill>
        </div>
      </div>

      {/* Reference text / prosody chunks */}
      <div
        className="p-2.5 sm:p-3 rounded-[var(--radius-sm)] border text-sm leading-relaxed"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
        }}
      >
        {state.config.showChunks && state.chunks.length > 1 ? (
          <div className="flex flex-wrap items-center gap-1.5" data-testid="shadow-chunks">
            {state.chunks.map((chunk, i) => (
              <span
                key={`${i}-${chunk.slice(0, 12)}`}
                className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-sm)] border text-xs sm:text-sm"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-listening) 8%, var(--color-surface-2))',
                  borderColor: 'var(--color-border)',
                }}
              >
                {chunk}
              </span>
            ))}
          </div>
        ) : (
          <p className="font-medium">{state.referenceText}</p>
        )}
      </div>

      {/* Dual-layer Waveform: Mẫu (trên) vs Giọng bạn (dưới / chồng lớp) */}
      {showDualBars && (
        <div
          className="p-2 rounded-[var(--radius-sm)] border space-y-1.5"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="shadow-dual-waveform"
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
              {state.learnerEnvelope.length > 0 && (
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-correct)' }}>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--color-correct)' }}
                  />
                  Giọng của bạn
                </span>
              )}
            </div>
            {state.comparison && (
              <span
                className="font-bold tabular-nums"
                style={{
                  fontFamily: 'var(--font-mono)',
                  color:
                    state.comparison.rhythmMatchPct >= 75
                      ? 'var(--color-correct)'
                      : 'var(--color-partial)',
                }}
                data-testid="shadow-rhythm-match"
              >
                Khớp nhịp: {state.comparison.rhythmMatchPct}%
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${state.modelEnvelope.length * 10} 48`}
            className="w-full h-12"
            role="img"
            aria-label="Biểu đồ sóng âm so sánh mẫu và giọng nhại"
          >
            {state.modelEnvelope.map((amp, idx) => {
              const h = Math.max(3, Math.round(amp * 22));
              const learnerAmp = state.learnerEnvelope[idx] ?? 0;
              const lh = learnerAmp > 0 ? Math.max(3, Math.round(learnerAmp * 20)) : 0;
              return (
                <g key={idx}>
                  <rect
                    x={idx * 10 + 1}
                    y={24 - h}
                    width={6}
                    height={h}
                    rx={2}
                    style={{ fill: 'var(--color-listening)', opacity: 0.72 }}
                  />
                  {lh > 0 && (
                    <rect
                      x={idx * 10 + 2}
                      y={25}
                      width={5}
                      height={lh}
                      rx={2}
                      style={{ fill: 'var(--color-correct)', opacity: 0.85 }}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Mode & Speed controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {state.config.allowedRates.map((r: PlaybackRate) => {
            const active = state.rate === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setState((prev) => setShadowRate(prev, r));
                  playerRef.current?.setRate(r);
                }}
                className="min-h-[36px] px-2.5 rounded-full border text-xs font-bold tabular-nums cursor-pointer"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))'
                    : 'var(--color-surface)',
                  borderColor: active ? 'var(--color-listening)' : 'var(--color-border)',
                  color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                }}
              >
                {r}×
              </button>
            );
          })}
        </div>

        {/* Toggle Mic optional — NEVER required */}
        <div className="inline-flex items-center gap-1 rounded-full border p-0.5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
          <button
            type="button"
            onClick={() => setState((prev) => setShadowInputMode(prev, 'guided_no_mic'))}
            aria-pressed={state.inputMode === 'guided_no_mic'}
            data-testid="shadow-mode-no-mic"
            className="min-h-[36px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor:
                state.inputMode === 'guided_no_mic'
                  ? 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface-2))'
                  : 'transparent',
              color:
                state.inputMode === 'guided_no_mic' ? 'var(--color-text)' : 'var(--color-text-dim)',
            }}
          >
            <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nhại tự do</span>
          </button>
          {micSupported && state.config.allowMicRecording && (
            <button
              type="button"
              onClick={() => setState((prev) => setShadowInputMode(prev, 'record_mic'))}
              aria-pressed={state.inputMode === 'record_mic'}
              data-testid="shadow-mode-mic"
              className="min-h-[36px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor:
                  state.inputMode === 'record_mic'
                    ? 'color-mix(in srgb, var(--color-correct) 18%, var(--color-surface-2))'
                    : 'transparent',
                color:
                  state.inputMode === 'record_mic' ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ghi âm so sóng</span>
            </button>
          )}
        </div>
      </div>

      {micErrorVi && (
        <p className="text-xs" style={{ color: 'var(--color-partial)' }}>
          {micErrorVi}
        </p>
      )}

      {/* Comparison feedback */}
      {state.comparison && (
        <div
          className="p-2.5 rounded-[var(--radius-sm)] border text-xs space-y-1.5"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))',
            borderColor: 'color-mix(in srgb, var(--color-correct) 40%, var(--color-border))',
            color: 'var(--color-text)',
          }}
          data-testid="shadow-comparison-feedback"
        >
          <p className="font-medium leading-relaxed">{state.comparison.feedbackVi}</p>
          <div className="flex flex-wrap items-center gap-2">
            {learnerBlobUrl && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Volume2 className="w-3.5 h-3.5" />}
                onClick={handleReplayLearner}
              >
                Nghe lại giọng mình
              </Button>
            )}
            <Button
              variant="primary"
              skill="listening"
              size="sm"
              onClick={handleContinueAfterCompare}
              data-testid="shadow-continue-btn"
            >
              {state.completedReps >= state.config.targetReps
                ? 'Hoàn tất nhại'
                : `Sang lần nhại ${state.completedReps + 1}/${state.config.targetReps}`}
            </Button>
          </div>
        </div>
      )}

      {/* Action row */}
      {state.phase === 'completed' ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--radius-sm)] border"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface))',
            borderColor: 'var(--color-correct)',
          }}
          data-testid="shadow-completed-banner"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: 'var(--color-correct)' }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Đã hoàn tất {state.config.targetReps} lượt nhại theo mẫu!</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() =>
              setState(
                createShadowSession({
                  preset,
                  referenceText,
                  audioUrl,
                  chunks,
                  modelDurationSec,
                  targetRepsOverride,
                  inputMode: state.inputMode,
                }),
              )
            }
          >
            Nhại thêm
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="min-h-[44px]"
            leftIcon={isPlayingModel ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            onClick={handlePlayModel}
            data-testid="shadow-play-model-btn"
          >
            {isPlayingModel ? 'Dừng mẫu' : `Nghe mẫu (${state.rate}×)`}
          </Button>

          <div className="flex items-center gap-2">
            {state.phase === 'shadowing' ? (
              <Button
                variant="primary"
                skill="listening"
                size="sm"
                className="min-h-[44px]"
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => void handleFinishShadow()}
                data-testid="shadow-finish-rep-btn"
              >
                {state.inputMode === 'record_mic' ? 'Dừng ghi & so sóng' : 'Đã nhại xong lượt này'}
              </Button>
            ) : (
              <Button
                variant="primary"
                skill="listening"
                size="sm"
                className="min-h-[44px]"
                leftIcon={
                  state.inputMode === 'record_mic' ? (
                    <Mic className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )
                }
                onClick={() => void handleStartShadow()}
                data-testid="shadow-start-rep-btn"
              >
                {state.inputMode === 'record_mic'
                  ? `Ghi âm nhại (${state.completedReps + 1}/${state.config.targetReps})`
                  : `Nhại lượt ${state.completedReps + 1}/${state.config.targetReps}`}
              </Button>
            )}
            {onSkip && (
              <Button variant="ghost" size="sm" className="min-h-[44px]" onClick={onSkip}>
                Đóng
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ShadowPlayer;
