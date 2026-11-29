import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../design/components';
import {
  clearVaultAudio,
  freeUpStorage,
  readCacheIndex,
  rebuildCacheIndex,
  summarizeTiers,
  type TierUsage,
} from '../../core/storage/cacheIndex';

function fmt(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export interface StorageTierPanelProps {
  usageBytes: number | null;
  onChanged?: () => void;
}

/** OPT-8: thanh dung lượng theo tầng + nút "Giải phóng" (`22` §4.3 mục 2, 5). */
export function StorageTierPanel({ usageBytes, onChanged }: StorageTierPanelProps) {
  const [tiers, setTiers] = useState<TierUsage[]>([]);
  const [busy, setBusy] = useState<null | 'measure' | 'free' | 'vault'>(null);
  const [note, setNote] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const index = await readCacheIndex();
    // Sổ trống (lần đầu, hoặc audio do Service Worker ghi) ⇒ đo một lần để thanh không hiện 0 sai.
    const empty = Object.values(index).every((t) => !t || t.count === 0);
    setTiers(summarizeTiers(empty ? await rebuildCacheIndex() : index));
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const total = tiers.reduce((a, t) => a + t.bytes, 0);
  const scale = Math.max(total, usageBytes ?? 0, 1);

  const measure = async () => {
    setBusy('measure');
    try {
      setTiers(summarizeTiers(await rebuildCacheIndex()));
      setNote('Đã đo lại từng tầng.');
    } finally {
      setBusy(null);
    }
  };

  const free = async () => {
    setBusy('free');
    try {
      const res = await freeUpStorage();
      await reload();
      setNote(
        res.clearedTiers.length > 0
          ? `Đã giải phóng ~${fmt(res.freedBytes)}. Gói riêng và dữ liệu học được giữ nguyên.`
          : 'Không có gì để giải phóng.',
      );
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  const clearVault = async () => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Xoá toàn bộ âm thanh gói riêng đã lưu trên máy? Lần nghe sau sẽ tải lại từ kho.')
    ) {
      return;
    }
    setBusy('vault');
    try {
      const bytes = await clearVaultAudio();
      await reload();
      setNote(`Đã xoá âm thanh gói riêng (~${fmt(bytes)}).`);
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2" data-testid="settings-storage-tiers">
      <ul className="space-y-1.5">
        {tiers.map((t) => (
          <li key={t.id} className="text-xs" data-testid={`storage-tier-${t.id}`}>
            <div className="flex items-center justify-between" style={{ color: 'var(--color-text-dim)' }}>
              <span>
                {t.labelVi}
                {t.freeOrder === null ? ' · giữ' : ''}
              </span>
              <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {fmt(t.bytes)} · {t.count} tệp
              </span>
            </div>
            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface-2)' }}
              role="meter"
              aria-label={`${t.labelVi}: ${fmt(t.bytes)}`}
              aria-valuemin={0}
              aria-valuemax={scale}
              aria-valuenow={t.bytes}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, (t.bytes / scale) * 100)}%`,
                  backgroundColor: t.freeOrder === null ? 'var(--color-listening)' : 'var(--color-info)',
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="md" disabled={busy !== null} onClick={() => void measure()} data-testid="storage-tier-measure">
          {busy === 'measure' ? 'Đang đo...' : 'Đo lại'}
        </Button>
        <Button variant="secondary" size="md" disabled={busy !== null} onClick={() => void free()} data-testid="storage-tier-free">
          {busy === 'free' ? 'Đang giải phóng...' : 'Giải phóng'}
        </Button>
        <Button variant="secondary" size="md" disabled={busy !== null} onClick={() => void clearVault()} data-testid="storage-tier-clear-vault">
          {busy === 'vault' ? 'Đang xoá...' : 'Xoá audio gói riêng'}
        </Button>
      </div>
      {note && (
        <p className="text-xs" role="status" style={{ color: 'var(--color-text-dim)' }}>
          {note}
        </p>
      )}
    </div>
  );
}
