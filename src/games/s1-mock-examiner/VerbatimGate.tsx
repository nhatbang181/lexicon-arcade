import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Ear,
  FastForward,
  Play,
  Square,
} from 'lucide-react';
import {
  computeNgramOverlap,
  detectFillers,
  type HesitationPauseMarker,
  type HesitationWindow,
} from '../../core/speech';
import { Button, Card, Pill } from '../../design/components';
import { formatClockMMSS } from './engine';
import { WaveformPauseStrip } from './WaveformPauseStrip';

export interface VerbatimGateProps {
  audioUrl?: string | null;
  durationSec: number;
  markers: readonly HesitationPauseMarker[];
  worstWindow: HesitationWindow | null;
  referenceTexts?: readonly string[];
  initialValue?: string;
  onComplete: (verbatimText: string) => void;
  onSkip: () => void;
}

/**
 * Step 2 — Lynch (2007) 30-second Verbatim Self-Transcription Noticing Gate (Zero-AI).
 * Automatically slices the 25–35s window with highest hesitation density so Bang listens
 * back and types verbatim (including "um/ờm", repeats, half-finished clauses).
 */
export const VerbatimGate: React.FC<VerbatimGateProps> = ({
  audioUrl,
  durationSec,
  markers,
  worstWindow,
  referenceTexts = [],
  initialValue = '',
  onComplete,
  onSkip,
}) => {
  const [text, setText] = useState(initialValue);
  const [isPlayingSlice, setIsPlayingSlice] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const sliceStart = worstWindow?.startSec ?? 0;
  const sliceEnd = worstWindow?.endSec ?? Math.min(30, Math.max(1, durationSec));
  const sliceDur = Math.max(1, Math.round(sliceEnd - sliceStart));

  const stopSlicePlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    setIsPlayingSlice(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSlicePlayback();
      if (audioRef.current) {
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, [stopSlicePlayback]);

  const handleToggleSliceAudio = useCallback(
    (customStartSec?: number) => {
      if (!audioUrl) return;
      if (isPlayingSlice && customStartSec === undefined) {
        stopSlicePlayback();
        return;
      }
      setPlaybackError(false);
      if (!audioRef.current || audioRef.current.src !== audioUrl) {
        audioRef.current = new Audio(audioUrl);
      }
      const audio = audioRef.current;
      const targetStart = customStartSec !== undefined ? customStartSec : sliceStart;
      try {
        audio.currentTime = Math.max(0, targetStart);
      } catch {
        // Seek will occur on loadedmetadata if not ready yet
      }

      audio.ontimeupdate = () => {
        if (audio.currentTime >= sliceEnd) {
          audio.pause();
          setIsPlayingSlice(false);
        }
      };
      audio.onended = () => setIsPlayingSlice(false);
      audio.onerror = () => {
        setIsPlayingSlice(false);
        setPlaybackError(true);
      };

      setIsPlayingSlice(true);
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          setIsPlayingSlice(false);
          setPlaybackError(true);
        });
      }
    },
    [audioUrl, isPlayingSlice, sliceEnd, sliceStart, stopSlicePlayback],
  );

  const fillerStats = useMemo(() => detectFillers(text, sliceDur), [text, sliceDur]);
  const memorization = useMemo(
    () => computeNgramOverlap(text, referenceTexts, { n: 3, threshold: 0.6 }),
    [text, referenceTexts],
  );
  const wordCount = useMemo(
    () => text.trim().split(/\s+/).filter(Boolean).length,
    [text],
  );

  return (
    <Card padding="lg" skillAccent="speaking" className="space-y-4 min-w-0 max-w-full" data-testid="s1-verbatim-gate">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="speaking" size="sm" icon={<Ear className="w-3.5 h-3.5" />}>
              Bước 2/4 · Cổng 30 giây Tự chép đoạn vấp
            </Pill>
            <Pill tone="partial" size="sm">
              {formatClockMMSS(sliceStart)} – {formatClockMMSS(sliceEnd)} ({sliceDur}s)
            </Pill>
          </div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Nghe lại đoạn khựng dày nhất và gõ nguyên văn lời bạn vừa nói
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Gõ cả tiếng <em>&ldquo;um/ờm&rdquo;</em>, từ lặp và câu bỏ lửng — chỉ mất chưa tới 1 phút nhưng giúp tự phát hiện ngay phần lớn lỗi ngữ pháp nói quen miệng trước khi gửi AI chấm.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          leftIcon={<FastForward className="w-3.5 h-3.5" />}
          onClick={() => {
            stopSlicePlayback();
            onSkip();
          }}
          data-testid="s1-verbatim-skip-btn"
        >
          Bỏ qua khi vội
        </Button>
      </div>

      {/* Acoustic Pause Timeline highlighting the 25–35s slice */}
      <WaveformPauseStrip
        durationSec={durationSec}
        markers={markers}
        worstWindow={worstWindow}
        onSeekSec={(sec) => handleToggleSliceAudio(sec)}
      />

      {/* Audio Slice Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {audioUrl ? (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={isPlayingSlice ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            onClick={() => handleToggleSliceAudio()}
            data-testid="s1-verbatim-play-slice-btn"
          >
            {isPlayingSlice
              ? 'Dừng đoạn 30s'
              : `Nghe đoạn vấp (${formatClockMMSS(sliceStart)} – ${formatClockMMSS(sliceEnd)})`}
          </Button>
        ) : (
          <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
            Chế độ nhập chữ (không có file âm thanh) — hãy rà lại đoạn bạn thấy vấp nhất và gõ nguyên văn bên dưới.
          </span>
        )}
        {playbackError && (
          <span className="text-xs" style={{ color: 'var(--color-partial)' }}>
            Không phát được đoạn ghi âm trên trình duyệt này.
          </span>
        )}
      </div>

      {/* Verbatim Input */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label htmlFor="s1-verbatim-textarea" className="font-semibold" style={{ color: 'var(--color-text-dim)' }}>
            Bản tự chép nguyên văn (tự soi lỗi thì, mạo từ, âm cuối)
          </label>
          <span className="font-mono" style={{ color: 'var(--color-text-faint)' }}>
            {wordCount} từ · {fillerStats.fillerCount} tiếng đệm (um/like…)
          </span>
        </div>

        <textarea
          id="s1-verbatim-textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Ví dụ: Um, last year I go to... I went to Da Lat with my friend, and like, the weather was super..."
          data-testid="s1-verbatim-input"
          className="w-full rounded-[var(--radius-md)] border p-3 text-sm leading-relaxed resize-y"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text)',
          }}
        />
      </div>

      {/* Rote Memorization Warning (>= 60% 3-gram overlap) */}
      {memorization.isMemorizedWarning && memorization.warningVi && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border p-3 flex items-start gap-2.5 text-xs"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
            borderColor: 'var(--color-partial)',
            color: 'var(--color-text)',
          }}
          data-testid="s1-memorization-warning"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
          <p className="leading-relaxed">{memorization.warningVi}</p>
        </div>
      )}

      {/* Self-noticing summary chip */}
      {fillerStats.fillerCount > 0 && (
        <div
          className="rounded-[var(--radius-sm)] border px-3 py-2 text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-correct)' }} />
          <span>
            Bạn vừa tự bắt được <strong>{fillerStats.fillerCount}</strong> tiếng đệm (
            {fillerStats.fillerList.map((f) => `${f.phrase} ×${f.count}`).join(', ')}). Bản tự chép này sẽ tự động đính kèm vào Phiếu chấm chi tiết.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <Button
          variant="primary"
          skill="speaking"
          rightIcon={<ArrowRight className="w-4 h-4" />}
          onClick={() => {
            stopSlicePlayback();
            onComplete(text.trim());
          }}
          data-testid="s1-verbatim-submit-btn"
        >
          Lưu bản tự chép & Sang Bước 3
        </Button>
      </div>
    </Card>
  );
};

export default VerbatimGate;
