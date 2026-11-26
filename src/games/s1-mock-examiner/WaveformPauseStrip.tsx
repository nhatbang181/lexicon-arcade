import React from 'react';
import type { HesitationPauseMarker, HesitationWindow } from '../../core/speech';
import { formatClockMMSS } from './engine';

export interface WaveformPauseStripProps {
  durationSec: number;
  markers: readonly HesitationPauseMarker[];
  worstWindow?: HesitationWindow | null;
  onSeekSec?: (sec: number) => void;
  className?: string;
}

/**
 * Local acoustic pause timeline (Zero-AI):
 * - Orange dot (`var(--color-partial)`): mid-clause pause > 1.0s (dấu hiệu dịch ngầm / bí từ)
 * - Grey dot (`var(--color-text-faint)`): natural clause-boundary pause (ngừng tự nhiên cuối câu)
 * - Highlight band: worst 25–35s hesitation window selected for Step 2 verbatim self-transcription
 */
export const WaveformPauseStrip: React.FC<WaveformPauseStripProps> = ({
  durationSec,
  markers,
  worstWindow,
  onSeekSec,
  className = '',
}) => {
  const safeDuration = Math.max(1, durationSec);
  const midCount = markers.filter((m) => m.kind === 'mid_clause').length;
  const naturalCount = markers.filter((m) => m.kind === 'clause_boundary').length;

  const winLeftPct = worstWindow
    ? Math.max(0, Math.min(100, (worstWindow.startSec / safeDuration) * 100))
    : 0;
  const winWidthPct = worstWindow
    ? Math.max(
        4,
        Math.min(100 - winLeftPct, ((worstWindow.endSec - worstWindow.startSec) / safeDuration) * 100),
      )
    : 0;

  return (
    <div
      className={`rounded-[var(--radius-md)] border p-3 space-y-2.5 min-w-0 max-w-full ${className}`}
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: 'var(--color-border)',
      }}
      data-testid="s1-pause-timeline"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--color-text)' }}>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--color-partial)' }}
              aria-hidden="true"
            />
            Khựng giữa cụm &gt;1s: <strong className="font-mono">{midCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--color-text-dim)' }}>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--color-text-faint)' }}
              aria-hidden="true"
            />
            Ngừng cuối câu tự nhiên: <strong className="font-mono">{naturalCount}</strong>
          </span>
        </div>

        <span className="font-mono" style={{ color: 'var(--color-text-faint)' }}>
          {formatClockMMSS(safeDuration)}
        </span>
      </div>

      {/* Acoustic bar + window highlight + pause dots */}
      <div
        className="relative h-10 rounded-[var(--radius-sm)] border overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
        aria-label="Dải sóng âm và mốc khoảng ngừng"
      >
        {/* Center baseline */}
        <div
          className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-1 rounded-full"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-speaking) 28%, var(--color-border))',
          }}
        />

        {/* Highlighted 25–35s highest-hesitation window */}
        {worstWindow && winWidthPct > 0 && (
          <div
            className="absolute inset-y-0 border-x"
            style={{
              left: `${winLeftPct.toFixed(2)}%`,
              width: `${winWidthPct.toFixed(2)}%`,
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, transparent)',
              borderColor: 'color-mix(in srgb, var(--color-partial) 55%, var(--color-border))',
            }}
            title={`Đoạn vấp dày nhất: ${formatClockMMSS(worstWindow.startSec)} – ${formatClockMMSS(worstWindow.endSec)}`}
            data-testid="s1-hesitation-window-band"
          />
        )}

        {/* Pause markers */}
        {markers.map((marker, idx) => {
          const pct = Math.max(2, Math.min(98, (marker.startSec / safeDuration) * 100));
          const isMid = marker.kind === 'mid_clause';
          return (
            <button
              key={`${marker.startSec}-${idx}`}
              type="button"
              onClick={() => onSeekSec?.(marker.startSec)}
              title={
                isMid
                  ? `Khựng giữa cụm ${marker.durationSec.toFixed(1)}s tại ${formatClockMMSS(marker.startSec)}`
                  : `Ngừng tự nhiên ${marker.durationSec.toFixed(1)}s tại ${formatClockMMSS(marker.startSec)}`
              }
              data-testid={isMid ? 's1-pause-dot-mid' : 's1-pause-dot-natural'}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full cursor-pointer transition-transform hover:scale-125"
              style={{
                left: `${pct.toFixed(2)}%`,
                width: isMid ? '12px' : '8px',
                height: isMid ? '12px' : '8px',
                backgroundColor: isMid ? 'var(--color-partial)' : 'var(--color-text-faint)',
                border: '1.5px solid var(--color-surface)',
              }}
              aria-label={
                isMid
                  ? `Mốc khựng giữa cụm tại ${formatClockMMSS(marker.startSec)}`
                  : `Mốc ngừng tự nhiên tại ${formatClockMMSS(marker.startSec)}`
              }
            />
          );
        })}
      </div>

      {worstWindow && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
          <span>
            Đoạn vấp dày nhất tự cắt:{' '}
            <strong className="font-mono" style={{ color: 'var(--color-text)' }}>
              {formatClockMMSS(worstWindow.startSec)} – {formatClockMMSS(worstWindow.endSec)}
            </strong>{' '}
            ({Math.round(worstWindow.durationSec)}s)
          </span>
          {worstWindow.pauseTimestampsSec.length > 0 && (
            <span className="font-mono" style={{ color: 'var(--color-partial)' }}>
              Mốc khựng: {worstWindow.pauseTimestampsSec.slice(0, 5).map((s) => `${s.toFixed(1)}s`).join(', ')}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default WaveformPauseStrip;
