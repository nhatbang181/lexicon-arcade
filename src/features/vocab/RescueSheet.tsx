import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Image as ImageIcon, LifeBuoy, Sparkles, Trash2, X } from 'lucide-react';
import { blobToDataUrl, compressImageBlob } from '../../core/vocab/imageCompress';
import type { PersonalVocabRecord } from '../../core/vocab/types';

const LazyImagePickerSheet = lazy(() =>
  import('./ImagePickerSheet').then((m) => ({ default: m.ImagePickerSheet })),
);

export interface RescueSheetSavePayload {
  meaningVi: string;
  mnemonicVi?: string;
  confusables?: string[];
  imageUrl?: string;
}

export interface RescueSheetProps {
  open: boolean;
  record: PersonalVocabRecord | null;
  lapses: number;
  onSave: (payload: RescueSheetSavePayload) => void | Promise<void>;
  onSkip: () => void;
}

/**
 * Tấm trượt đáy giải cứu từ cứng đầu (`lapses >= 3`, cao tối đa `60dvh`, `01-SPEC` §4.1):
 * 4 neo nhớ (rút gọn nghĩa · mẹo nhớ · dán ảnh `Ctrl+V` 16:10 · tách cặp dễ nhầm) + nút `Để lần sau`.
 */
export const RescueSheet: React.FC<RescueSheetProps> = ({
  open,
  record,
  lapses,
  onSave,
  onSkip,
}) => {
  const [meaning, setMeaning] = useState('');
  const [mnemonic, setMnemonic] = useState('');
  const [confusables, setConfusables] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !record) return;
    setMeaning(record.meaningVi);
    setMnemonic(record.mnemonicVi ?? '');
    setConfusables((record.confusables ?? []).join(', '));
    setImageUrl(record.imageUrl);
    setImageNotice(null);
  }, [open, record]);

  if (!open || !record) return null;

  const handlePasteImage = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type.startsWith('image/')) {
        const file = it.getAsFile();
        if (!file) continue;
        e.preventDefault();
        try {
          const compressed = await compressImageBlob(file);
          const dataUrl = await blobToDataUrl(compressed.blob);
          setImageUrl(dataUrl);
          setImageNotice(`Đã nén ảnh gọn (${Math.max(1, Math.round(compressed.bytes / 1024))} KB)`);
        } catch {
          setImageNotice('Chưa nén được ảnh này, thử dán ảnh khác nha');
        }
        break;
      }
    }
  };

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const confList = confusables
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onSave({
        meaningVi: meaning.trim() || record.meaningVi,
        mnemonicVi: mnemonic.trim() || undefined,
        confusables: confList.length > 0 ? confList : undefined,
        imageUrl,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Từ này cứng đầu ghê"
      data-testid="vocab-rescue-sheet"
      onPaste={(e) => void handlePasteImage(e)}
      className="fixed inset-0 flex items-end justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'var(--color-backdrop)', zIndex: 'var(--z-modal)' }}
    >
      <div
        className="w-full max-w-lg rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)] border p-4 sm:p-5 space-y-3 overflow-y-auto"
        style={{
          maxHeight: '60dvh',
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-vocab)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 shrink-0" style={{ color: 'var(--color-vocab)' }} />
              <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Từ này cứng đầu ghê
              </h2>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              <strong>{record.term}</strong> vừa bị quên {lapses} lần — gắn nhanh 1 trong 4 neo dưới đây để nhớ chắc hơn nha.
            </p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Đóng bảng giải cứu"
            className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Neo 1: Rút gọn nghĩa */}
        <label className="block space-y-1">
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
            1. Rút gọn nghĩa tiếng Việt cho dễ nhớ
          </span>
          <input
            type="text"
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            data-testid="rescue-meaning-input"
            className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
        </label>

        {/* Neo 2: Viết mẹo nhớ */}
        <label className="block space-y-1">
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
            2. Thêm mẹo nhớ / liên tưởng riêng
          </span>
          <input
            type="text"
            value={mnemonic}
            onChange={(e) => setMnemonic(e.target.value)}
            placeholder="Ví dụ: miti (mềm dịu) → làm dịu bớt hậu quả..."
            data-testid="rescue-mnemonic-input"
            className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
        </label>

        {/* Neo 3: Dán ảnh Ctrl+V 16:10 */}
        <div
          className="rounded-[var(--radius-sm)] border border-dashed p-3 space-y-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <ImageIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--color-vocab)' }} />
              <span>3. Dán ảnh gợi nhớ (Ctrl+V ngay tại đây · khung 16:10)</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                data-testid="rescue-open-image-picker"
                className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-vocab)',
                  color: 'var(--color-text)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--color-vocab)' }} />
                <span>Tìm / vẽ ảnh</span>
              </button>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl(undefined);
                    setImageNotice(null);
                  }}
                  aria-label="Xóa ảnh gợi nhớ"
                  className="min-h-[44px] px-2.5 rounded-[var(--radius-sm)] inline-flex items-center gap-1 text-xs cursor-pointer"
                  style={{ color: 'var(--color-wrong)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Gỡ ảnh</span>
                </button>
              )}
            </div>
          </div>
          {imageUrl && (
            <div className="w-full aspect-[16/10] max-h-36 overflow-hidden rounded-[var(--radius-sm)] border" style={{ borderColor: 'var(--color-border)' }}>
              <img src={imageUrl} alt={record.term} className="w-full h-full object-cover" />
            </div>
          )}
          {imageNotice && (
            <p className="text-xs" style={{ color: 'var(--color-vocab)' }}>
              {imageNotice}
            </p>
          )}
        </div>

        {/* Neo 4: Tách cặp dễ nhầm */}
        <label className="block space-y-1">
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
            4. Tách cặp hay nhầm (cách nhau bằng dấu phẩy)
          </span>
          <input
            type="text"
            value={confusables}
            onChange={(e) => setConfusables(e.target.value)}
            placeholder="Ví dụ: alleviate, aggravate"
            data-testid="rescue-confusables-input"
            className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onSkip}
            data-testid="rescue-skip-btn"
            className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
          >
            Để lần sau
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={saving}
            data-testid="rescue-save-btn"
            className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            Thêm mẹo nhớ
          </button>
        </div>
      </div>
      {pickerOpen && (
        <Suspense fallback={null}>
          <LazyImagePickerSheet
            open={pickerOpen}
            recordId={record.id}
            term={record.term}
            meaningVi={meaning || record.meaningVi}
            onPicked={(url, msg) => {
              setImageUrl(url);
              setImageNotice(msg ?? 'Đã gắn ảnh gợi nhớ rồi nha');
            }}
            onClose={() => setPickerOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default RescueSheet;
