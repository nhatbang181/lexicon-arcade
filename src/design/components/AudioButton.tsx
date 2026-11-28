import React from 'react';
import { Volume2 } from 'lucide-react';
import { useMotionPref } from '../fx/motionPref';

export interface AudioButtonProps {
  playing?: boolean;
  onToggle?: () => void;
  label?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
}

export const AudioButton: React.FC<AudioButtonProps> = React.memo(({
  playing = false,
  onToggle,
  label,
  size = 'md',
  disabled = false,
  className = '',
}) => {
  const { reducedMotion } = useMotionPref();
  const sizeClass =
    size === 'sm' ? 'min-h-[36px] px-2.5 py-1.5 text-xs' : 'min-h-[44px] px-3.5 py-2 text-sm';

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-[var(--radius-md)] border font-medium cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${className}`}
      style={{
        backgroundColor: playing
          ? 'color-mix(in srgb, var(--color-listening) 16%, var(--color-surface))'
          : 'var(--color-surface-2)',
        borderColor: playing ? 'var(--color-listening)' : 'var(--color-border)',
        color: playing ? 'var(--color-listening)' : 'var(--color-text)',
      }}
      aria-label={label || (playing ? 'Đang phát âm thanh' : 'Phát âm thanh')}
      aria-pressed={playing}
    >
      {playing ? (
        <span className="inline-flex items-end gap-0.5 h-4 w-4 justify-center" aria-hidden="true">
          {[0, 1, 2].map((bar) => (
            <span
              key={bar}
              className={`w-1 h-3.5 rounded-full origin-bottom ${reducedMotion ? '' : 'lexi-audio-bar'}`}
              style={{
                backgroundColor: 'var(--color-listening)',
                animationDelay: reducedMotion ? undefined : `${bar * 120}ms`,
              }}
            />
          ))}
        </span>
      ) : (
        <Volume2 className="w-4 h-4 shrink-0" />
      )}
      {label && <span>{label}</span>}
    </button>
  );
});
