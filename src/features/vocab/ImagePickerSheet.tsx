import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Search, Sparkles, X } from 'lucide-react';

export interface ImagePickerSheetProps {
  open: boolean;
  recordId: string;
  term: string;
  meaningVi?: string;
  onPicked: (imageUrl: string, notice?: string) => void;
  onClose: () => void;
}

interface SearchImageItem {
  url: string;
  thumbUrl: string;
  provider: 'pexels' | 'wikimedia';
  attribution: string;
  attributionUrl?: string;
  alt: string;
}

interface QuotaState {
  used: number;
  limit: number;
  remaining: number;
}

const DEFAULT_QUOTA: QuotaState = { used: 0, limit: 15, remaining: 15 };
const QUOTA_EXCEEDED_TEXT = 'Hết lượt vẽ hôm nay rồi, dán ảnh vô cũng được nha';

/**
 * Tấm chọn / vẽ ảnh gợi nhớ nạp lười (chỉ mở khi chủ động bấm ở Hồ sơ từ hoặc Giải cứu từ cứng đầu):
 * - Tìm ảnh minh họa 16:10 (Pexels / Wikimedia Commons) rồi lưu gọn về cùng nguồn.
 * - Vẽ ảnh gợi nhớ (trần cứng 15 lượt/ngày).
 */
export const ImagePickerSheet: React.FC<ImagePickerSheetProps> = ({
  open,
  recordId,
  term,
  meaningVi,
  onPicked,
  onClose,
}) => {
  const [query, setQuery] = useState(term);
  const [items, setItems] = useState<SearchImageItem[]>([]);
  const [quota, setQuota] = useState<QuotaState>(DEFAULT_QUOTA);
  const [searching, setSearching] = useState(false);
  const [selectingUrl, setSelectingUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(term);
    setItems([]);
    setNotice(null);
    let active = true;

    void (async () => {
      try {
        const res = await fetch('/api/vocab/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'quota' }),
        });
        if (!active || !res.ok) return;
        const data = (await res.json()) as { quota?: QuotaState };
        if (data.quota && typeof data.quota.remaining === 'number') {
          setQuota(data.quota);
        }
      } catch {
        // Giữ mặc định khi ngoại tuyến
      }
    })();

    return () => {
      active = false;
    };
  }, [open, term]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned || searching) return;
    setSearching(true);
    setNotice(null);
    try {
      const res = await fetch('/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'search', query: cleaned }),
      });
      if (!res.ok) {
        setNotice('Mạng hơi lag xíu, dán ảnh vô bằng Ctrl+V cũng được nha');
        return;
      }
      const data = (await res.json()) as {
        items?: SearchImageItem[];
        quota?: QuotaState;
      };
      const found = Array.isArray(data.items) ? data.items : [];
      setItems(found);
      if (data.quota && typeof data.quota.remaining === 'number') {
        setQuota(data.quota);
      }
      if (found.length === 0) {
        setNotice('Chưa thấy ảnh khớp từ này, thử gõ từ gần nghĩa hơn nha');
      }
    } catch {
      setNotice('Mạng hơi lag xíu, dán ảnh vô bằng Ctrl+V cũng được nha');
    } finally {
      setSearching(false);
    }
  };

  const handleSelect = async (item: SearchImageItem) => {
    if (selectingUrl || generating) return;
    setSelectingUrl(item.url);
    setNotice(null);
    try {
      const res = await fetch('/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'select',
          id: recordId,
          imageUrl: item.url,
          attribution: item.attribution,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        imageUrl?: string;
        error?: string;
      };
      if (res.status === 413) {
        setNotice('Ảnh này hơi nặng quá 150 KB, chọn tấm khác nhẹ hơn nha');
        return;
      }
      if (!res.ok || !data.imageUrl) {
        setNotice('Chưa lưu được tấm này, thử chọn tấm khác hoặc dán Ctrl+V nha');
        return;
      }
      onPicked(data.imageUrl, 'Đã gắn ảnh gợi nhớ rồi nha');
      onClose();
    } catch {
      setNotice('Mạng hơi lag xíu, thử lại hoặc dán ảnh vô nha');
    } finally {
      setSelectingUrl(null);
    }
  };

  const handleGenerate = async () => {
    if (generating || selectingUrl) return;
    if (quota.remaining <= 0) {
      setNotice(QUOTA_EXCEEDED_TEXT);
      return;
    }
    setGenerating(true);
    setNotice(null);
    try {
      const res = await fetch('/api/vocab/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          id: recordId,
          term,
          meaningVi,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        imageUrl?: string;
        error?: string;
        quota?: QuotaState;
      };
      if (res.status === 429) {
        setQuota((q) => ({ ...q, used: q.limit, remaining: 0 }));
        setNotice(data.error || QUOTA_EXCEEDED_TEXT);
        return;
      }
      if (!res.ok || !data.imageUrl) {
        setNotice('Chưa vẽ được ảnh lúc này, dán ảnh vô bằng Ctrl+V cũng được nha');
        return;
      }
      if (data.quota && typeof data.quota.remaining === 'number') {
        setQuota(data.quota);
      }
      onPicked(data.imageUrl, 'Vẽ xong ảnh gợi nhớ rồi nha');
      onClose();
    } catch {
      setNotice('Mạng hơi lag xíu, dán ảnh vô bằng Ctrl+V cũng được nha');
    } finally {
      setGenerating(false);
    }
  };

  const quotaDepleted = quota.remaining <= 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chọn ảnh gợi nhớ cho ${term}`}
      data-testid="image-picker-sheet"
      className="fixed inset-0 flex items-end sm:items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'var(--color-backdrop)', zIndex: 'var(--z-modal)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[85dvh] rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)] border p-4 sm:p-5 space-y-4 overflow-y-auto"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        {/* Đầu khung */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 shrink-0" style={{ color: 'var(--color-vocab)' }} />
              <h2 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--color-text)' }}>
                Tìm hoặc vẽ ảnh gợi nhớ
              </h2>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Chọn nhanh 1 tấm hợp nghĩa của <strong>{term}</strong> hoặc vẽ ảnh mới nha.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung chọn ảnh"
            data-testid="image-picker-close"
            className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Ô tìm ảnh */}
        <form onSubmit={(e) => void handleSearch(e)} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--color-text-faint)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Gõ từ khóa tiếng Anh để tìm ảnh..."
              aria-label="Từ khóa tìm ảnh"
              data-testid="image-picker-query"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-[var(--radius-md)] border text-base outline-none"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </div>
          <button
            type="submit"
            disabled={searching || !query.trim()}
            data-testid="image-picker-search-btn"
            className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-vocab)',
              color: 'var(--color-text)',
            }}
          >
            {searching ? 'Đang tìm...' : 'Tìm ảnh'}
          </button>
        </form>

        {/* Kết quả 3 ảnh 16:10 */}
        {items.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" data-testid="image-picker-results">
            {items.map((item, idx) => {
              const busy = selectingUrl === item.url;
              return (
                <div
                  key={`${item.url}-${idx}`}
                  className="rounded-[var(--radius-md)] border overflow-hidden flex flex-col"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="w-full aspect-[16/10] overflow-hidden" style={{ backgroundColor: 'var(--color-surface)' }}>
                    <img
                      src={item.thumbUrl}
                      alt={item.alt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2 flex-1 flex flex-col justify-between gap-2">
                    <p className="text-[11px] line-clamp-2" style={{ color: 'var(--color-text-dim)' }}>
                      {item.attribution}
                    </p>
                    <button
                      type="button"
                      disabled={Boolean(selectingUrl) || generating}
                      onClick={() => void handleSelect(item)}
                      data-testid={`image-picker-select-${idx}`}
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-vocab)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {busy ? 'Đang lưu...' : 'Chọn ảnh này'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Nút vẽ ảnh gợi nhớ có trần 15 lượt/ngày */}
        <div
          className="rounded-[var(--radius-md)] border p-3.5 space-y-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <button
            type="button"
            disabled={generating || Boolean(selectingUrl) || quotaDepleted}
            onClick={() => void handleGenerate()}
            data-testid="image-picker-generate-btn"
            className="w-full min-h-[48px] px-4 py-2.5 rounded-[var(--radius-md)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {generating
                ? 'Đang vẽ ảnh...'
                : quotaDepleted
                  ? 'Hết lượt vẽ hôm nay'
                  : `Vẽ ảnh gợi nhớ · còn ${quota.remaining} lượt`}
            </span>
          </button>
          <p className="text-xs text-center" style={{ color: 'var(--color-text-dim)' }}>
            {quotaDepleted
              ? QUOTA_EXCEEDED_TEXT
              : 'Mỗi ngày vẽ tối đa 15 tấm gọn nhẹ. Bạn cũng có thể dán ảnh bằng Ctrl+V bất cứ lúc nào.'}
          </p>
        </div>

        {notice && (
          <p
            role="status"
            data-testid="image-picker-notice"
            className="text-xs font-semibold px-3 py-2 rounded-[var(--radius-sm)] border"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-vocab)',
              color: 'var(--color-text)',
            }}
          >
            {notice}
          </p>
        )}
      </div>
    </div>
  );
};

export default ImagePickerSheet;
