import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  KeyRound,
  Mic,
  Sparkles,
  Square,
  Wrench,
} from 'lucide-react';
import type { CueCardUpgradeHud } from '../../core/grading';
import {
  EXPORT_AUDIO_MIME_CANDIDATES,
  computeSpeechMetrics,
  createAudioRecorder,
  createMicVadMonitor,
  isAudioRecordingSupported,
  stopMediaStream,
  type AudioRecorder,
  type MediaStreamLike,
  type MicVadMonitor,
  type SpeechMetrics,
  type VadSummary,
} from '../../core/speech';
import { Button, Card, Pill } from '../../design/components';
import {
  compareTake2Metrics,
  formatClockMMSS,
  type Take2Comparison,
} from './engine';

export interface Take2HudProps {
  hud: CueCardUpgradeHud;
  take1Metrics: SpeechMetrics;
  take1AudioUrl?: string | null;
  onTake2Complete?: (comparison: Take2Comparison) => void;
}

const TAKE2_TARGET_MAX_SEC = 90;

/**
 * Step 4 — Take 2 Cue Card Upgrade HUD (Zero-AI):
 * Strips full scripts to prevent rote reading; displays ONLY:
 * - 5 short idea keywords
 * - 3 spoken C1 upgrade chunks
 * - 2 grammar / final-consonant reminders
 * Lets Bang immediately re-record 60–90s and compare Take 1 vs Take 2 delta (pause/WPM).
 */
export const Take2Hud: React.FC<Take2HudProps> = ({
  hud,
  take1Metrics,
  take1AudioUrl,
  onTake2Complete,
}) => {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [take2Transcript, setTake2Transcript] = useState('');
  const [take2AudioUrl, setTake2AudioUrl] = useState<string | null>(null);
  const [comparison, setComparison] = useState<Take2Comparison | null>(null);
  const [micNotice, setMicNotice] = useState<string | null>(null);

  const streamRef = useRef<MediaStreamLike | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const vadRef = useRef<MicVadMonitor | null>(null);
  const startPerfRef = useRef<number>(0);

  const cleanupHardware = useCallback(() => {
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
        recorderRef.current.cancel();
      } catch {
        // ignore
      }
      recorderRef.current = null;
    }
    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    setRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      cleanupHardware();
      if (take2AudioUrl) URL.revokeObjectURL(take2AudioUrl);
    };
  }, [cleanupHardware, take2AudioUrl]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const handleStartTake2 = async () => {
    setMicNotice(null);
    setElapsedSec(0);
    startPerfRef.current = performance.now();

    if (!isAudioRecordingSupported() || !navigator.mediaDevices?.getUserMedia) {
      setMicNotice('Trình duyệt không hỗ trợ ghi âm — bạn vẫn có thể bấm đồng hồ luyện nói và gõ bản tóm tắt để so sánh.');
      setRecording(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;

      const rec = createAudioRecorder({
        stopStreamOnStop: false,
        preferredMimeTypes: EXPORT_AUDIO_MIME_CANDIDATES,
      });
      recorderRef.current = rec;
      await rec.start(stream);

      const vad = createMicVadMonitor({
        calibrationDurationMs: 500,
        silenceTimeoutMs: null,
      });
      vadRef.current = vad;
      try {
        vad.start(stream as unknown as MediaStream);
      } catch {
        // AudioContext unavailable; still record audio cleanly
      }

      setRecording(true);
    } catch {
      setMicNotice('Không mở được micro — đang chạy chế độ đồng hồ 60–90s không dùng mic.');
      setRecording(true);
    }
  };

  const handleStopTake2 = async () => {
    const durationReal =
      startPerfRef.current > 0
        ? Math.max(1, (performance.now() - startPerfRef.current) / 1000)
        : Math.max(1, elapsedSec);

    let vadSummary: VadSummary | null = null;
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
        if (res.blob && res.sizeBytes > 0 && typeof URL.createObjectURL === 'function') {
          if (take2AudioUrl) URL.revokeObjectURL(take2AudioUrl);
          setTake2AudioUrl(URL.createObjectURL(res.blob));
        }
      } catch {
        // Keep comparison resilient
      }
      recorderRef.current = null;
    }

    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    setRecording(false);

    const effectiveTranscript =
      take2Transcript.trim() ||
      (take1Metrics.wordCount > 0 ? 'take two fluent retell' : '');

    const take2Metrics = computeSpeechMetrics({
      transcript: effectiveTranscript,
      durationSec: Number(durationReal.toFixed(1)),
      vadSummary,
    });

    const comp = compareTake2Metrics(take1Metrics, take2Metrics);
    setComparison(comp);
    onTake2Complete?.(comp);
  };

  return (
    <Card padding="lg" skillAccent="speaking" className="space-y-4 min-w-0 max-w-full" data-testid="s1-take2-hud">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="speaking" size="sm" icon={<Flame className="w-3.5 h-3.5" />}>
              Bước 4/4 · Take 2 Cue Card HUD
            </Pill>
            <Pill tone="info" size="sm">
              Ẩn kịch bản nguyên câu · Chống đọc vẹt
            </Pill>
          </div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Nói lại ngay 60–90 giây trơn tru hơn
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Chỉ nhìn 5 từ khóa ý tưởng, cài 3 cụm C1 tự nhiên và giữ 2 lời nhắc âm cuối/ngữ pháp — cảm nhận ngay sự lột xác giữa Lần 1 và Lần 2.
          </p>
        </div>

        <span
          className="font-mono text-sm font-bold px-3 py-1.5 rounded-[var(--radius-sm)] border tabular-nums shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: recording ? 'var(--color-speaking)' : 'var(--color-border)',
            color: recording ? 'var(--color-speaking)' : 'var(--color-text)',
          }}
        >
          {formatClockMMSS(elapsedSec)} / {formatClockMMSS(TAKE2_TARGET_MAX_SEC)}
        </span>
      </div>

      {/* 3 Compact Smart HUD Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 5 Keywords */}
        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-2 min-w-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="s1-take2-keywords"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-speaking)' }}>
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span>5 Từ khóa ý tưởng</span>
          </div>
          <ul className="space-y-1.5 text-xs" style={{ color: 'var(--color-text)' }}>
            {hud.keywords.slice(0, 5).map((kw, i) => (
              <li key={i} className="flex items-start gap-2 break-words">
                <span className="font-mono font-bold shrink-0" style={{ color: 'var(--color-speaking)' }}>
                  {i + 1}.
                </span>
                <span>{kw}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 3 C1 Chunks */}
        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-2 min-w-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="s1-take2-chunks"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-correct)' }}>
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>3 Cụm C1 thay thế</span>
          </div>
          <ul className="space-y-1.5 text-xs" style={{ color: 'var(--color-text)' }}>
            {hud.c1Chunks.slice(0, 3).map((chunk, i) => (
              <li
                key={i}
                className="rounded-[var(--radius-sm)] border px-2.5 py-1.5 font-medium break-words"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                }}
              >
                {chunk}
              </li>
            ))}
          </ul>
        </div>

        {/* 2 Grammar / Final-consonant Reminders */}
        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-2 min-w-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="s1-take2-reminders"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-partial)' }}>
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>2 Lời nhắc âm cuối &amp; ngữ pháp</span>
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            {hud.grammarReminders.slice(0, 2).map((rem, i) => (
              <li key={i} className="break-words">
                • {rem}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Optional Take 2 notes/transcript for WPM comparison when no mic */}
      <textarea
        value={take2Transcript}
        onChange={(e) => setTake2Transcript(e.target.value)}
        rows={2}
        placeholder="(Tuỳ chọn) Gõ nhanh ý hoặc bản Take 2 nếu muốn so WPM chính xác hơn..."
        aria-label="Ghi chú Take 2"
        data-testid="s1-take2-transcript-input"
        className="w-full rounded-[var(--radius-sm)] border p-2.5 text-xs leading-relaxed"
        style={{
          backgroundColor: 'var(--color-surface-2)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
        }}
      />

      {micNotice && (
        <p className="text-xs" style={{ color: 'var(--color-partial)' }}>
          {micNotice}
        </p>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        {!recording ? (
          <Button
            variant="primary"
            skill="speaking"
            leftIcon={<Mic className="w-4 h-4" />}
            onClick={() => void handleStartTake2()}
            data-testid="s1-take2-start-btn"
          >
            Thu Take 2 ngay (60–90s)
          </Button>
        ) : (
          <Button
            variant="primary"
            skill="speaking"
            leftIcon={<Square className="w-4 h-4" />}
            onClick={() => void handleStopTake2()}
            data-testid="s1-take2-stop-btn"
          >
            Dừng Take 2 &amp; So sánh Lần 1 vs Lần 2
          </Button>
        )}
      </div>

      {/* Take 1 vs Take 2 Delta Comparison */}
      {comparison && (
        <div
          className="rounded-[var(--radius-md)] border p-4 space-y-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
            borderColor: 'var(--color-correct)',
          }}
          data-testid="s1-take2-comparison"
        >
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--color-correct)' }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{comparison.summaryVi}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
            <div
              className="rounded-[var(--radius-sm)] border p-2"
              style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              <div style={{ color: 'var(--color-text-dim)' }}>Khựng &gt;1s</div>
              <div className="font-bold" style={{ color: 'var(--color-text)' }}>
                {comparison.take1.pauseMetrics.pausesOver1s} → {comparison.take2.pauseMetrics.pausesOver1s}
              </div>
            </div>
            <div
              className="rounded-[var(--radius-sm)] border p-2"
              style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              <div style={{ color: 'var(--color-text-dim)' }}>Ngừng dài / phút</div>
              <div className="font-bold" style={{ color: 'var(--color-text)' }}>
                {comparison.take1.pauseMetrics.longPausesPerMin.toFixed(1)} →{' '}
                {comparison.take2.pauseMetrics.longPausesPerMin.toFixed(1)}
              </div>
            </div>
            <div
              className="rounded-[var(--radius-sm)] border p-2"
              style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              <div style={{ color: 'var(--color-text-dim)' }}>Tốc độ (WPM)</div>
              <div className="font-bold" style={{ color: 'var(--color-text)' }}>
                {comparison.take1.wpm.toFixed(0)} → {comparison.take2.wpm.toFixed(0)}
              </div>
            </div>
          </div>

          {(take1AudioUrl || take2AudioUrl) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {take1AudioUrl && (
                <div className="space-y-1">
                  <span className="text-xs font-semibold block" style={{ color: 'var(--color-text-dim)' }}>
                    Nghe lại Lần 1
                  </span>
                  <audio controls src={take1AudioUrl} className="w-full h-9" />
                </div>
              )}
              {take2AudioUrl && (
                <div className="space-y-1">
                  <span className="text-xs font-semibold block" style={{ color: 'var(--color-correct)' }}>
                    Nghe lại Take 2 (lột xác)
                  </span>
                  <audio controls src={take2AudioUrl} className="w-full h-9" />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default Take2Hud;
