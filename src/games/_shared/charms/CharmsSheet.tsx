import React, { useState } from 'react';
import { Check, Lock, Sparkles } from 'lucide-react';
import type { GameId } from '../../../core/planner/today';
import { Button, LiveCard, Pill, Sheet } from '../../../design/components';
import {
  CHARM_CATALOG,
  MAX_EQUIPPED_CHARMS,
  isCharmApplicableToGame,
  type CharmId,
} from './catalog';
import { useCharms } from './useCharms';
import { juice } from '../../../design/juice';

export interface CharmsSheetProps {
  open: boolean;
  onClose: () => void;
  /** Nếu mở từ trong màn chơi (`PlayScreen`), làm nổi bật Bùa áp dụng cho chế độ hiện tại. */
  currentGameId?: GameId;
  /** Cho phép chọn/tháo Bùa (mặc định `true`). */
  editable?: boolean;
}

export const CharmsSheet: React.FC<CharmsSheetProps> = ({
  open,
  onClose,
  currentGameId,
  editable = true,
}) => {
  const {
    charmsEnabledFlag,
    playerLevel,
    rawEquippedIds,
    unlockedIds,
    toggleEquip,
    setCharmsEnabled,
  } = useCharms({ gameId: currentGameId, examMode: false });

  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const baseUrl = import.meta.env.BASE_URL;
  const equippedSet = new Set<CharmId>(rawEquippedIds);
  const unlockedSet = new Set<CharmId>(unlockedIds);

  const handleToggle = async (id: CharmId) => {
    if (!editable) return;
    setLimitNotice(null);
    const res = await toggleEquip(id);
    if (res.reason === 'max_equipped') {
      juice('answer.miss');
      setLimitNotice(
        `Đã đeo tối đa ${MAX_EQUIPPED_CHARMS}/${MAX_EQUIPPED_CHARMS} Bùa — hãy tháo bớt 1 Bùa trước khi chọn thêm.`,
      );
      return;
    }
    if (res.changed) {
      juice(res.reason === 'equipped' ? 'answer.perfect' : 'ui.tap');
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        setLimitNotice(null);
        onClose();
      }}
      title={`Bộ Bùa Học Tập · ${rawEquippedIds.length}/${MAX_EQUIPPED_CHARMS}`}
      subtitle="Đeo tối đa 3 Bùa để nhận thêm XP thưởng khi học chuẩn. Bùa không cho đáp án và tự tắt ở chế độ Thi thử."
      side="bottom"
    >
      <div className="space-y-4" data-testid="charms-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="info" icon={<Sparkles className="w-3.5 h-3.5" />}>
              Cấp hiện tại: {playerLevel}
            </Pill>
            <Pill tone={rawEquippedIds.length >= MAX_EQUIPPED_CHARMS ? 'partial' : 'correct'}>
              Đang đeo: {rawEquippedIds.length}/{MAX_EQUIPPED_CHARMS}
            </Pill>
            <Pill tone="neutral">
              Đã mở: {unlockedIds.length}/{CHARM_CATALOG.length}
            </Pill>
          </div>

          {!charmsEnabledFlag && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void setCharmsEnabled(true)}
              data-testid="charms-sheet-reenable-btn"
            >
              Bật lại hệ Bùa
            </Button>
          )}
        </div>

        {!charmsEnabledFlag && (
          <div
            role="status"
            data-testid="charms-disabled-banner"
            className="p-3 rounded-[var(--radius-md)] border text-xs leading-relaxed"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
              borderColor: 'var(--color-partial)',
              color: 'var(--color-text)',
            }}
          >
            Hệ Bùa đang tắt trong Cài đặt. Bạn vẫn có thể xếp sẵn bộ Bùa tại đây, nhưng thưởng Bùa sẽ không kích hoạt cho tới khi bật lại.
          </div>
        )}

        {limitNotice && (
          <div
            role="status"
            aria-live="polite"
            data-testid="charms-max-notice"
            className="sticky top-0 z-10 p-3 rounded-[var(--radius-md)] border text-xs font-medium shadow-sm"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-wrong) 18%, var(--color-surface))',
              borderColor: 'var(--color-wrong)',
              color: 'var(--color-text)',
            }}
          >
            {limitNotice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CHARM_CATALOG.map((charm) => {
            const isUnlocked = unlockedSet.has(charm.id);
            const isEquipped = equippedSet.has(charm.id);
            const isApplicableHere = currentGameId
              ? isCharmApplicableToGame(charm.id, currentGameId)
              : false;

            return (
              <LiveCard
                key={charm.id}
                skill={charm.skill}
                edition={isEquipped ? 'mastered' : 'default'}
                tilt={false}
                className={isUnlocked ? '' : 'opacity-75'}
              >
                <div
                  className="flex flex-col justify-between gap-3 h-full"
                  data-testid={`charm-card-${charm.id}`}
                  data-equipped={isEquipped ? 'true' : 'false'}
                  data-unlocked={isUnlocked ? 'true' : 'false'}
                >
                  <div className="space-y-2">
                    <div className="flex items-start gap-3">
                      <div
                        className="w-12 h-12 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 p-1.5"
                        style={{
                          backgroundColor: `color-mix(in srgb, var(--color-${charm.skill}) 14%, var(--color-surface-2))`,
                          borderColor: isEquipped
                            ? `var(--color-${charm.skill})`
                            : 'var(--color-border)',
                        }}
                      >
                        <img
                          src={`${baseUrl}${charm.iconPath}`}
                          alt=""
                          width={36}
                          height={36}
                          loading="eager"
                          decoding="async"
                          className="w-9 h-9 object-contain"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Pill tone={charm.skill}>{charm.scopeLabelVi}</Pill>
                          {isEquipped && (
                            <Pill tone="correct" icon={<Check className="w-3 h-3" />}>
                              Đang đeo
                            </Pill>
                          )}
                          {isApplicableHere && (
                            <Pill tone="info">Hợp chế độ này</Pill>
                          )}
                        </div>
                        <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                          {charm.titleVi}
                        </h3>
                      </div>
                    </div>

                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--color-text-dim)' }}
                    >
                      {charm.descriptionVi}
                    </p>
                  </div>

                  <div
                    className="pt-2.5 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      {isUnlocked ? charm.pedagogyFocusVi : charm.unlockHintVi}
                    </span>

                    {editable && (
                      <button
                        type="button"
                        disabled={!isUnlocked}
                        aria-pressed={isEquipped}
                        data-testid={`charm-toggle-${charm.id}`}
                        onClick={() => void handleToggle(charm.id)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[92px] px-3 py-1.5 rounded-[var(--radius-md)] border text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                        style={{
                          backgroundColor: !isUnlocked
                            ? 'var(--color-surface-2)'
                            : isEquipped
                              ? `color-mix(in srgb, var(--color-${charm.skill}) 20%, var(--color-surface))`
                              : 'var(--color-surface-2)',
                          borderColor: !isUnlocked
                            ? 'var(--color-border)'
                            : isEquipped
                              ? `var(--color-${charm.skill})`
                              : 'var(--color-border)',
                          color: !isUnlocked ? 'var(--color-text-dim)' : 'var(--color-text)',
                        }}
                      >
                        {!isUnlocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Chưa mở</span>
                          </>
                        ) : isEquipped ? (
                          <span>Tháo Bùa</span>
                        ) : (
                          <span>Đeo Bùa</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </LiveCard>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
};
