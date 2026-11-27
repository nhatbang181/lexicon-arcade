import React, { useMemo } from 'react';
import { BarChart3, Calendar, Layers, PenTool } from 'lucide-react';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import type { ReviewRecord } from '../../core/storage/db';
import { computeVocabStats } from '../../core/vocab/gymEngines';
import type { PersonalVocabRecord } from '../../core/vocab/types';

export interface VocabStatsPanelProps {
  records: readonly PersonalVocabRecord[];
  cards: readonly SRSCard[];
  reviews: readonly ReviewRecord[];
}

function formatPct(val: number | null): string {
  if (val === null) return 'Chưa có';
  return `${Math.round(val * 100)}%`;
}

/**
 * Bảng thống kê Sổ từ cá nhân (`V3`):
 * - Tỷ lệ nhớ 7 ngày / 30 ngày
 * - Dự báo 7 ngày tới
 * - 5 cấp độ bền
 * - Tỷ lệ vận dụng vào bài viết (Active Transfer Rate)
 */
export const VocabStatsPanel: React.FC<VocabStatsPanelProps> = ({
  records,
  cards,
  reviews,
}) => {
  const stats = useMemo(
    () => computeVocabStats(records, cards, reviews),
    [records, cards, reviews],
  );

  const maxForecast = Math.max(1, ...stats.forecast7d.map((d) => d.dueCount));
  const maxTier = Math.max(1, ...stats.stabilityTiers.map((t) => t.count));

  return (
    <div className="space-y-4" data-testid="vocab-stats-panel">
      {/* 4 chỉ số chính */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
            Tỷ lệ nhớ 7 ngày
          </span>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-vocab)' }}
            data-testid="vocab-stat-ret7"
          >
            {formatPct(stats.retention7d)}
          </div>
          <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
            Mục tiêu gọn nhẹ ≥ 80%
          </span>
        </div>

        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
            Tỷ lệ nhớ 30 ngày
          </span>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
            data-testid="vocab-stat-ret30"
          >
            {formatPct(stats.retention30d)}
          </div>
          <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
            Tổng tiếp xúc thụ động: {stats.totalExposures}
          </span>
        </div>

        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
            <PenTool className="w-3.5 h-3.5" style={{ color: 'var(--color-writing)' }} />
            Đưa vào bài viết
          </span>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-writing)' }}
            data-testid="vocab-stat-transfer"
          >
            {Math.round(stats.activeTransferRate * 100)}%
          </div>
          <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
            {stats.activeTransferCount}/{stats.totalActive} từ đã viết ra
          </span>
        </div>

        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-1"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
            Quy mô sổ từ
          </span>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-reading)' }}
          >
            {stats.totalActive}
          </div>
          <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
            Hộp chờ {stats.totalInbox} · Để sau {stats.totalSnoozed}
          </span>
        </div>
      </div>

      {/* Dự báo 7 ngày tới */}
      <section
        className="rounded-[var(--radius-lg)] border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4" style={{ color: 'var(--color-vocab)' }} />
          <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
            Dự báo thẻ đến hạn 7 ngày tới
          </h3>
        </div>
        <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
          {stats.forecast7d.map((day) => {
            const pct = Math.max(8, Math.round((day.dueCount / maxForecast) * 100));
            return (
              <div key={day.dayOffset} className="flex flex-col items-center justify-end gap-1.5 h-full">
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
                >
                  {day.dueCount}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className="w-full rounded-t-[var(--radius-sm)] transition-all"
                    style={{
                      height: `${day.dueCount === 0 ? 6 : pct}%`,
                      backgroundColor:
                        day.dayOffset === 0
                          ? 'var(--color-vocab)'
                          : 'color-mix(in srgb, var(--color-vocab) 45%, var(--color-surface-2))',
                    }}
                  />
                </div>
                <span className="text-[11px] truncate max-w-full" style={{ color: 'var(--color-text-dim)' }}>
                  {day.labelVi}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 cấp độ bền */}
      <section
        className="rounded-[var(--radius-lg)] border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4" style={{ color: 'var(--color-reading)' }} />
          <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
            5 cấp độ bền trí nhớ
          </h3>
        </div>
        <div className="space-y-2.5">
          {stats.stabilityTiers.map((tier) => {
            const widthPct = tier.count === 0 ? 0 : Math.max(6, Math.round((tier.count / maxTier) * 100));
            return (
              <div key={tier.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--color-text)' }}>{tier.labelVi}</span>
                  <span
                    className="font-bold tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                  >
                    {tier.count} từ
                  </span>
                </div>
                <div
                  className="w-full h-2.5 rounded-[var(--radius-pill)] overflow-hidden"
                  style={{ backgroundColor: 'var(--color-surface-2)' }}
                >
                  <div
                    className="h-full rounded-[var(--radius-pill)]"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor:
                        tier.id === 'deep'
                          ? 'var(--color-correct)'
                          : tier.id === 'mature'
                          ? 'var(--color-reading)'
                          : tier.id === 'solid'
                          ? 'var(--color-vocab)'
                          : 'var(--color-info)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5 text-xs pt-1" style={{ color: 'var(--color-text-faint)' }}>
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Từ đạt mốc 21 ngày trở lên sẽ tự mở khóa Phản xạ 60 giây và Đấu cặp gần nghĩa.</span>
        </div>
      </section>
    </div>
  );
};

export default VocabStatsPanel;
