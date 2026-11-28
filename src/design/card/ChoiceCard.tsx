import React from 'react';
import { Check, X } from 'lucide-react';
import { useFxTier } from '../fx/fxTier';
import { juice } from '../juice';

export type ChoiceCardState = 'idle' | 'selected' | 'correct' | 'wrong' | 'reveal-correct';

export interface ChoiceCardProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  indexLabel: string;
  label: React.ReactNode;
  state?: ChoiceCardState;
  examMode?: boolean;
  suppressJuice?: boolean;
}

/**
 * Thẻ đáp án chuẩn Skin Studio (`data-ui="choice"`).
 * - Gắn `data-pressed="true"` ngay trong `pointerdown` (< 1 khung hình, G1), không chờ React.
 * - Giữ tương thích class `.design-choice` và `data-state` cho toàn bộ spec hiện có.
 */
export const ChoiceCard: React.FC<ChoiceCardProps> = React.memo(({
  indexLabel,
  label,
  state = 'idle',
  examMode = false,
  suppressJuice = false,
  disabled,
  className = '',
  style,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  onClick,
  ...rest
}) => {
  const fx = useFxTier({ examMode });
  const allowAnim = fx.allowShake && (state === 'wrong' || state === 'correct');

  const getStyle = (): React.CSSProperties => {
    if (state === 'correct') {
      return {
        backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))',
        borderColor: 'var(--color-correct)',
        color: 'var(--color-text)',
        boxShadow: 'var(--shadow-glow-ok)',
      };
    }
    if (state === 'wrong') {
      return {
        backgroundColor: 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))',
        borderColor: 'var(--color-wrong)',
        color: 'var(--color-text)',
      };
    }
    if (state === 'reveal-correct') {
      return {
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-correct)',
        borderStyle: 'dashed',
        color: 'var(--color-text)',
      };
    }
    if (state === 'selected') {
      return {
        backgroundColor: 'color-mix(in srgb, var(--color-info) 14%, var(--color-surface))',
        borderColor: 'var(--color-info)',
        color: 'var(--color-text)',
      };
    }
    return {
      backgroundColor: 'var(--color-surface)',
      borderColor: 'var(--color-border-strong)',
      color: 'var(--color-text)',
    };
  };

  const animClass = !allowAnim
    ? ''
    : state === 'wrong'
      ? 'lexi-choice-wrong'
      : state === 'correct'
        ? 'lexi-choice-correct'
        : '';

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!disabled) {
      e.currentTarget.setAttribute('data-pressed', 'true');
    }
    onPointerDown?.(e);
  };

  const clearPressed = (el: HTMLButtonElement) => {
    if (el.hasAttribute('data-pressed')) {
      el.removeAttribute('data-pressed');
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !suppressJuice) {
      juice('card.select', { anchor: e.currentTarget });
    }
    onClick?.(e);
  };

  return (
    <div className={animClass}>
      <button
        type="button"
        disabled={disabled}
        data-ui="choice"
        data-state={state}
        onPointerDown={handlePointerDown}
        onPointerUp={(e) => {
          clearPressed(e.currentTarget);
          onPointerUp?.(e);
        }}
        onPointerCancel={(e) => {
          clearPressed(e.currentTarget);
          onPointerCancel?.(e);
        }}
        onPointerLeave={(e) => {
          clearPressed(e.currentTarget);
          onPointerLeave?.(e);
        }}
        onClick={handleClick}
        className={`design-choice w-full min-h-[48px] px-4 py-3 rounded-[var(--radius-md)] border text-left flex items-center justify-between gap-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        style={{
          touchAction: 'pan-y',
          ...getStyle(),
          ...style,
        }}
        {...rest}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border text-xs font-bold shrink-0"
            style={{
              fontFamily: 'var(--font-mono)',
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
          >
            {indexLabel}
          </span>
          <span className="text-base font-medium leading-snug">{label}</span>
        </div>

        <span className="w-5 h-5 shrink-0 inline-flex items-center justify-center" aria-hidden="true">
          {state === 'correct' || state === 'reveal-correct' ? (
            <Check className="w-5 h-5" style={{ color: 'var(--color-correct)' }} />
          ) : state === 'wrong' ? (
            <X className="w-5 h-5" style={{ color: 'var(--color-wrong)' }} />
          ) : null}
        </span>
      </button>
    </div>
  );
});
