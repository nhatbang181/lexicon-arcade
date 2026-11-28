import React from 'react';
import type { Rank } from '../../skins/_contract/types';
import { DEFAULT_VOICE } from '../../skins/_contract/defaults';

export interface ResultCardProps extends React.HTMLAttributes<HTMLDivElement> {
  rank?: Rank | null;
  rankLabel?: string;
  sessionScore?: number;
  sessionTarget?: number;
  children: React.ReactNode;
}

/**
 * Thẻ tổng kết phiên (`data-ui="result"`).
 * Điểm phiên và xếp hạng chỉ để trình diễn, không tác động SRS/XP (INV-SK-05).
 */
export const ResultCard: React.FC<ResultCardProps> = ({
  rank,
  rankLabel,
  sessionScore,
  sessionTarget,
  className = '',
  style,
  children,
  ...rest
}) => {
  const showScoreStrip =
    rank != null || (typeof sessionScore === 'number' && Number.isFinite(sessionScore) && sessionScore > 0);

  return (
    <div
      data-ui="result"
      className={`rounded-[var(--radius-lg)] border p-5 sm:p-6 space-y-5 ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
        boxShadow: 'var(--shadow-card)',
        ...style,
      }}
      {...rest}
    >
      {showScoreStrip && (
        <div
          data-testid="result-rank-strip"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-md)] border"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          {rank && (
            <div className="flex items-center gap-3">
              <span
                data-testid="result-rank-badge"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-[var(--radius-sm)] border font-display text-xl font-extrabold tabular-nums"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-brand) 16%, var(--color-surface))',
                  borderColor: 'var(--color-brand)',
                  color: 'var(--color-brand)',
                }}
              >
                {rank}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                  Hạng phiên này
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  {rankLabel ?? DEFAULT_VOICE.rankLabel[rank]}
                </div>
              </div>
            </div>
          )}

          {typeof sessionScore === 'number' && sessionScore > 0 && (
            <div className="text-right tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
              <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Điểm phiên
              </div>
              <div className="text-base font-extrabold" style={{ color: 'var(--color-text)' }}>
                {sessionScore.toLocaleString('vi-VN')}
                {typeof sessionTarget === 'number' && sessionTarget > 0 && (
                  <span className="text-xs font-medium ml-1" style={{ color: 'var(--color-text-dim)' }}>
                    / {sessionTarget.toLocaleString('vi-VN')}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  );
};
