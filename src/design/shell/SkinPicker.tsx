import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, Coffee, FileText, Gamepad2, Sparkles, X, Zap } from 'lucide-react';
import type { SkinId } from '../../skins/_contract/types';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import { ATMOSPHERE_IDS, ATMOSPHERE_PRESETS } from '../atmosphere/types';
import { CardTilt } from '../card/CardTilt';
import { useDialogFocusTrap } from '../components/focusTrap';
import { juice } from '../juice';
import { prefetchSkin } from './useSkin';

export interface SkinPickerProps {
  open: boolean;
  onClose: () => void;
  /** Nếu đang mở trong phiên chơi `/play/*`, hỏi người học đổi sau khi xong phiên (BA-SK-17). */
  inPlaySession?: boolean;
}

const PREVIEW_DURATION_MS = 3_000;
const HOLD_PREFETCH_MS = 150;

function renderSkinIcon(id: SkinId): React.ReactNode {
  switch (id) {
    case 'lofi':
      return <Coffee className="w-6 h-6" style={{ color: 'var(--color-writing)' }} />;
    case 'phonk':
      return <Zap className="w-6 h-6" style={{ color: 'var(--color-brand)' }} />;
    case 'pixel':
      return <Gamepad2 className="w-6 h-6" style={{ color: 'var(--color-brand)' }} />;
    case 'standard':
    default:
      return <FileText className="w-6 h-6" style={{ color: 'var(--color-text-dim)' }} />;
  }
}

const SKIN_PREVIEW_TRAITS: Readonly<Record<SkinId, readonly string[]>> = {
  standard: ['Giấy thi rõ nét', 'Tối giản dễ đọc', 'Chuẩn phòng thi'],
  phonk: ['Tối rực tương phản', 'Nghiêng mạnh dứt khoát', 'Nhịp đồng bộ theo nhạc'],
  lofi: ['Phòng đêm ấm áp', 'Nhạc dịu + tiếng mưa', 'Sổ tay êm mắt'],
  pixel: ['Khung cổ điển sắc nét', 'Chuyển động từng nhịp', 'Âm sắc trò chơi'],
};

/**
 * Bộ chọn 4 sân chơi toàn màn hình kiểu xếp bài (Balatro deck):
 * - 4 thẻ lớn nghiêng nhẹ (`CardTilt`), xem trước 3 giây, nút "Chọn sân này".
 * - Tải trước khi di chuột (máy tính) hoặc nhấn giữ >= 150ms (di động, BA-SK-18).
 * - Bảo toàn đầy đủ bàn phím (mũi tên, Home/End, Esc, Focus Trap).
 */
export const SkinPicker: React.FC<SkinPickerProps> = ({
  open,
  onClose,
  inPlaySession = false,
}) => {
  const { prefs, effectiveAtmosphere, setAtmosphere } = useAtmosphere();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committedSkinRef = useRef<SkinId>(prefs.atmosphere);

  const [focusedSkin, setFocusedSkin] = useState<SkinId>(prefs.atmosphere);
  const [previewingSkin, setPreviewingSkin] = useState<SkinId | null>(null);
  const [deferredNotice, setDeferredNotice] = useState<SkinId | null>(null);

  const clearTimers = useCallback(() => {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const restoreDomPreview = useCallback((skinId: SkinId) => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-atmosphere', skinId);
    }
  }, []);

  const handleClose = useCallback(() => {
    clearTimers();
    setPreviewingSkin(null);
    restoreDomPreview(committedSkinRef.current);
    onClose();
  }, [clearTimers, onClose, restoreDomPreview]);

  useDialogFocusTrap(open, panelRef, handleClose);

  useEffect(() => {
    if (!open) return;
    committedSkinRef.current = effectiveAtmosphere;
    setFocusedSkin(prefs.atmosphere);
    setPreviewingSkin(null);
    setDeferredNotice(null);
    return () => {
      clearTimers();
    };
  }, [open, effectiveAtmosphere, prefs.atmosphere, clearTimers]);

  const startPreview = useCallback(
    (id: SkinId, anchor?: Element | null) => {
      setFocusedSkin(id);
      setDeferredNotice(null);
      void prefetchSkin(id);
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.setAttribute('data-atmosphere', id);
      }
      setPreviewingSkin(id);
      juice('card.select', { anchor: anchor ?? undefined });

      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
      previewTimerRef.current = setTimeout(() => {
        previewTimerRef.current = null;
        setPreviewingSkin(null);
        restoreDomPreview(committedSkinRef.current);
      }, PREVIEW_DURATION_MS);
    },
    [restoreDomPreview],
  );

  const handleConfirm = useCallback(
    (id: SkinId) => {
      clearTimers();
      setPreviewingSkin(null);
      if (inPlaySession && id !== prefs.atmosphere) {
        setDeferredNotice(id);
        restoreDomPreview(committedSkinRef.current);
        return;
      }
      committedSkinRef.current = id;
      setAtmosphere(id);
      juice('ui.toggle', { label: ATMOSPHERE_PRESETS[id].name });
      onClose();
    },
    [clearTimers, inPlaySession, prefs.atmosphere, restoreDomPreview, setAtmosphere, onClose],
  );

  const handleApplyDeferred = useCallback(() => {
    if (!deferredNotice) return;
    committedSkinRef.current = deferredNotice;
    setAtmosphere(deferredNotice);
    setDeferredNotice(null);
    onClose();
  }, [deferredNotice, setAtmosphere, onClose]);

  const handleCardKeyDown = (idx: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % ATMOSPHERE_IDS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + ATMOSPHERE_IDS.length) % ATMOSPHERE_IDS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = ATMOSPHERE_IDS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const targetId = ATMOSPHERE_IDS[nextIdx];
      const btn = cardRefs.current[nextIdx];
      btn?.focus();
      startPreview(targetId, btn);
    }
  };

  if (!open) return null;

  const focusedPreset = ATMOSPHERE_PRESETS[focusedSkin];

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-6"
      style={{ zIndex: 70 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="skin-picker-dialog"
    >
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="fixed inset-0"
        style={{ backgroundColor: 'var(--color-backdrop)' }}
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        data-ui="modal"
        className="relative z-10 w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-[var(--radius-lg)] border p-4 sm:p-6 space-y-5 outline-none"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-brand)' }}>
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Không gian luyện tập</span>
            </div>
            <h2 id={titleId} className="text-xl sm:text-2xl font-bold leading-tight">
              Chọn không gian học
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Chạm vào một thẻ để xem trước 3 giây, rồi bấm chọn để áp dụng ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng bộ chọn không gian học"
            data-testid="skin-picker-close"
            className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-[var(--radius-md)] border cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 thẻ xếp bài */}
        <div
          role="radiogroup"
          aria-label="Danh sách 4 không gian học"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          {ATMOSPHERE_IDS.map((id, idx) => {
            const preset = ATMOSPHERE_PRESETS[id];
            const isCurrent = prefs.atmosphere === id;
            const isFocused = focusedSkin === id;
            const isPreviewing = previewingSkin === id;

            return (
              <CardTilt
                key={id}
                maxTiltDeg={8}
                maxTouchTiltDeg={5}
                gyroEnabled={prefs.gyroTilt}
              >
                <button
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isFocused}
                  tabIndex={isFocused ? 0 : -1}
                  data-ui="card"
                  data-skin-card={id}
                  data-testid={`skin-picker-card-${id}`}
                  onClick={(e) => startPreview(id, e.currentTarget)}
                  onMouseEnter={() => {
                    void prefetchSkin(id);
                  }}
                  onPointerDown={() => {
                    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                    holdTimerRef.current = setTimeout(() => {
                      holdTimerRef.current = null;
                      void prefetchSkin(id);
                    }, HOLD_PREFETCH_MS);
                  }}
                  onPointerUp={() => {
                    if (holdTimerRef.current) {
                      clearTimeout(holdTimerRef.current);
                      holdTimerRef.current = null;
                    }
                  }}
                  onPointerCancel={() => {
                    if (holdTimerRef.current) {
                      clearTimeout(holdTimerRef.current);
                      holdTimerRef.current = null;
                    }
                  }}
                  onKeyDown={(e) => handleCardKeyDown(idx, e)}
                  className="w-full h-full min-h-[196px] p-4 rounded-[var(--radius-lg)] border text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isFocused
                      ? 'color-mix(in srgb, var(--color-brand) 12%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: isFocused ? 'var(--color-brand)' : 'var(--color-border)',
                    borderWidth: isFocused ? '2px' : 'var(--border-w, 1px)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="w-11 h-11 rounded-[var(--radius-md)] border inline-flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderColor: isFocused ? 'var(--color-brand)' : 'var(--color-border)',
                        }}
                      >
                        {renderSkinIcon(id)}
                      </span>
                      {isCurrent && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] border text-xs font-bold"
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))',
                            borderColor: 'var(--color-correct)',
                            color: 'var(--color-correct)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Đang dùng
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="text-base font-bold leading-snug">{preset.name}</div>
                      <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        {preset.tagline}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-1 text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    {SKIN_PREVIEW_TRAITS[id].map((trait) => (
                      <li key={trait} className="truncate">
                        • {trait}
                      </li>
                    ))}
                  </ul>

                  <div className="text-xs font-semibold" style={{ color: isPreviewing ? 'var(--color-brand)' : 'var(--color-text-dim)' }}>
                    {isPreviewing ? 'Đang xem trước (3 giây)...' : 'Chạm để xem trước'}
                  </div>
                </button>
              </CardTilt>
            );
          })}
        </div>

        {/* Cảnh báo đổi giữa phiên chơi (BA-SK-17) */}
        {deferredNotice && (
          <div
            role="status"
            data-testid="skin-picker-inplay-confirm"
            className="p-3.5 rounded-[var(--radius-md)] border flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
              borderColor: 'var(--color-partial)',
            }}
          >
            <span className="text-sm font-medium">
              Bạn đang trong phiên luyện. Đổi sau khi xong phiên hay áp dụng{' '}
              <strong>{ATMOSPHERE_PRESETS[deferredNotice].name}</strong> ngay bây giờ?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-3.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-dim)',
                }}
              >
                Đổi sau khi xong phiên
              </button>
              <button
                type="button"
                onClick={handleApplyDeferred}
                data-testid="skin-picker-force-apply"
                className="min-h-[44px] px-3.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-on-accent)',
                }}
              >
                Áp dụng ngay
              </button>
            </div>
          </div>
        )}

        {/* Thanh hành động đáy */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="text-xs sm:text-sm min-w-0">
            <span style={{ color: 'var(--color-text-dim)' }}>Đang chọn: </span>
            <strong>{focusedPreset.name}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] px-4 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              Huỷ
            </button>
            <button
              type="button"
              onClick={() => handleConfirm(focusedSkin)}
              data-ui="btn-primary"
              data-testid="skin-picker-confirm"
              className="min-h-[44px] px-5 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-brand)',
                color: 'var(--color-on-accent)',
              }}
            >
              Chọn không gian này
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
