import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useMotionPref } from '../fx/motionPref';

export type ToastTone = 'correct' | 'wrong' | 'partial' | 'info';

export interface ToastProps {
  title: string;
  description?: string;
  tone?: ToastTone;
  onDismiss?: () => void;
  className?: string;
}

const toneColorMap: Record<ToastTone, string> = {
  correct: 'var(--color-correct)',
  wrong: 'var(--color-wrong)',
  partial: 'var(--color-partial)',
  info: 'var(--color-info)',
};

export const Toast: React.FC<ToastProps> = ({
  title,
  description,
  tone = 'info',
  onDismiss,
  className = '',
}) => {
  const { reducedMotion } = useMotionPref();
  const color = toneColorMap[tone];

  const Icon =
    tone === 'correct'
      ? CheckCircle2
      : tone === 'wrong' || tone === 'partial'
      ? AlertCircle
      : Info;

  return (
    <div
      data-ui="toast"
      className={`flex items-start gap-3 rounded-[var(--radius-md)] border p-4 ${reducedMotion ? '' : 'lexi-toast-in'} ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
        borderLeftWidth: '4px',
        borderLeftColor: color,
        boxShadow: 'var(--shadow-card)',
      }}
      role="status"
      aria-live="polite"
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" style={{ color }} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
          {title}
        </p>
        {description && (
          <p className="text-xs mt-1" style={{ color: 'var(--color-text-dim)' }}>
            {description}
          </p>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 -my-2 rounded-[var(--radius-sm)] cursor-pointer shrink-0"
          style={{ color: 'var(--color-text-dim)' }}
          aria-label="Đóng thông báo"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
