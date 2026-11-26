import React, { useState } from 'react';
import type { GameId } from '../../../core/planner/today';
import { MAX_EQUIPPED_CHARMS } from './catalog';
import { CharmsSheet } from './CharmsSheet';
import { useCharms } from './useCharms';

export interface CharmHudStripProps {
  gameId: GameId;
  examMode: boolean;
}

/**
 * Dải trạng thái Bùa siêu gọn đặt NGAY TRONG `<header>` 56 px của `PlayScreen.tsx`.
 * Tuyệt đối không thêm hàng dọc phía trên câu hỏi để giữ nguyên `cardTop ≤ 80 px` trên `375×667` (SR-42).
 * Tự ẩn 100% ở Exam mode (`B7`) và khi tắt cờ `PB-16`.
 */
export const CharmHudStrip: React.FC<CharmHudStripProps> = ({ gameId, examMode }) => {
  const { enabled, equippedCharms, activeForGameCharms } = useCharms({ gameId, examMode });
  const [sheetOpen, setSheetOpen] = useState(false);
  const baseUrl = import.meta.env.BASE_URL;

  if (!enabled || equippedCharms.length === 0) {
    return null;
  }

  const activeSet = new Set(activeForGameCharms.map((c) => c.id));

  return (
    <>
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        data-testid="play-charms-hud"
        title={`Bộ Bùa (${equippedCharms.length}/${MAX_EQUIPPED_CHARMS}): ${equippedCharms.map((c) => c.titleVi).join(' · ')}`}
        className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-1.5 sm:px-2.5 rounded-[var(--radius-sm)] border cursor-pointer shrink-0 transition-colors"
        style={{
          backgroundColor:
            activeForGameCharms.length > 0
              ? 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))'
              : 'var(--color-surface-2)',
          borderColor:
            activeForGameCharms.length > 0 ? 'var(--color-partial)' : 'var(--color-border)',
          color: 'var(--color-text)',
        }}
      >
        <span className="sr-only">Bộ Bùa đang đeo </span>
        <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
          {equippedCharms.slice(0, MAX_EQUIPPED_CHARMS).map((charm) => {
            const matches = activeSet.has(charm.id);
            return (
              <img
                key={charm.id}
                src={`${baseUrl}${charm.iconPath}`}
                alt=""
                width={20}
                height={20}
                loading="eager"
                decoding="async"
                className={`w-[18px] h-[18px] sm:w-5 sm:h-5 object-contain shrink-0 ${
                  matches ? '' : 'opacity-55'
                }`}
              />
            );
          })}
        </span>
        <span
          className="hidden sm:inline text-xs font-semibold tabular-nums whitespace-nowrap"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
        >
          {equippedCharms.length}/{MAX_EQUIPPED_CHARMS}
        </span>
        <span className="sr-only">
          <span className="sm:hidden">
            {equippedCharms.length}/{MAX_EQUIPPED_CHARMS}
          </span>
          {`: ${equippedCharms.map((c) => c.titleVi).join(', ')}`}
        </span>
      </button>

      <CharmsSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        currentGameId={gameId}
        editable={true}
      />
    </>
  );
};
