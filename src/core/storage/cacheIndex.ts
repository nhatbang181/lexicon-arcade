/**
 * OPT-8 (`nang-cap-max/22` §4.3 mục 2, 5): sổ dung lượng theo tầng.
 *
 * Cộng `Content-Length` lúc `put` vào `kv['cacheIndex']` để màn Cài đặt đọc ngay, không duyệt
 * `cache.keys()` mỗi lần mở. Bản ghi do Service Worker tự đặt vào cache không đi qua đây,
 * nên có nút "Đo lại" (duyệt keys một lần khi người dùng bấm).
 */
export const CACHE_INDEX_KV_KEY = 'cacheIndex';

export type StorageTierId = 'core-audio' | 'vault-audio' | 'vocab-media' | 'vault-shards' | 'data';

export interface StorageTierDef {
  id: StorageTierId;
  cacheName: string;
  labelVi: string;
  /** Thứ tự xoá khi bấm "Giải phóng" (nhỏ xoá trước). `null` = không bao giờ tự xoá. */
  freeOrder: number | null;
}

/** Thứ tự giải phóng theo `22` §4.3 mục 5. Không bao giờ tự xoá gói riêng (vault audio) hay dữ liệu học. */
export const STORAGE_TIERS: readonly StorageTierDef[] = [
  { id: 'core-audio', cacheName: 'lexicon-audio', labelVi: 'Âm thanh bài học', freeOrder: 1 },
  { id: 'vocab-media', cacheName: 'lexicon-vocab-media', labelVi: 'Ảnh & âm thanh từ vựng', freeOrder: 2 },
  { id: 'vault-shards', cacheName: 'lexicon-vault-shards', labelVi: 'Mảnh dữ liệu kho (tải lại được)', freeOrder: 3 },
  { id: 'data', cacheName: 'lexicon-data', labelVi: 'Dữ liệu bài tập lõi', freeOrder: null },
  { id: 'vault-audio', cacheName: 'lexicon-vault-audio', labelVi: 'Âm thanh gói riêng', freeOrder: null },
];

export type CacheIndex = Record<string, { bytes: number; count: number; urls: Record<string, number> }>;

interface KvLike {
  get(key: string): Promise<{ key: string; value: unknown } | undefined>;
  put(row: { key: string; value: unknown }): Promise<unknown>;
}

async function defaultKv(): Promise<KvLike> {
  const { db } = await import('./db');
  return db.kv as unknown as KvLike;
}

export async function readCacheIndex(kv?: KvLike): Promise<CacheIndex> {
  try {
    const store = kv ?? (await defaultKv());
    const row = await store.get(CACHE_INDEX_KV_KEY);
    return (row?.value as CacheIndex | undefined) ?? {};
  } catch {
    return {};
  }
}

const pending: Array<{ cacheName: string; url: string; bytes: number | null }> = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function applyChange(index: CacheIndex, cacheName: string, url: string, bytes: number | null): void {
  const tier = (index[cacheName] ??= { bytes: 0, count: 0, urls: {} });
  const prev = tier.urls[url];
  if (prev !== undefined) {
    tier.bytes -= prev;
    tier.count -= 1;
    delete tier.urls[url];
  }
  if (bytes !== null) {
    tier.urls[url] = bytes;
    tier.bytes += bytes;
    tier.count += 1;
  }
}

export async function flushCacheIndex(kv?: KvLike): Promise<void> {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (pending.length === 0) return;
  const batch = pending.splice(0, pending.length);
  try {
    const store = kv ?? (await defaultKv());
    const index = await readCacheIndex(store);
    for (const c of batch) applyChange(index, c.cacheName, c.url, c.bytes);
    await store.put({ key: CACHE_INDEX_KV_KEY, value: index });
  } catch {
    // IDB không sẵn (test/khóa riêng tư): bỏ qua, sổ chỉ là ước lượng
  }
}

/** Ghi nhận một `put` (bytes) hoặc `delete` (bytes = null). Gộp ghi sau 2 s. */
export function recordCacheChange(cacheName: string, url: string, bytes: number | null): void {
  pending.push({ cacheName, url, bytes: bytes === null ? null : Math.max(0, Math.round(bytes)) });
  if (flushTimer === null && typeof setTimeout === 'function') {
    flushTimer = setTimeout(() => void flushCacheIndex(), 2_000);
  }
}

export async function clearCacheIndexTier(cacheName: string, kv?: KvLike): Promise<void> {
  try {
    const store = kv ?? (await defaultKv());
    const index = await readCacheIndex(store);
    delete index[cacheName];
    await store.put({ key: CACHE_INDEX_KV_KEY, value: index });
  } catch {
    // bỏ qua
  }
}

/** "Đo lại": duyệt keys mọi tầng MỘT lần (chỉ khi người dùng bấm), cộng `content-length`. */
export async function rebuildCacheIndex(
  storage: CacheStorage | null = typeof caches !== 'undefined' ? caches : null,
  kv?: KvLike,
): Promise<CacheIndex> {
  const index: CacheIndex = {};
  if (!storage) return index;
  for (const tier of STORAGE_TIERS) {
    try {
      if (!(await storage.has(tier.cacheName))) continue;
      const cache = await storage.open(tier.cacheName);
      for (const req of await cache.keys()) {
        const res = await cache.match(req);
        const len = Number(res?.headers.get('content-length') ?? 0);
        applyChange(index, tier.cacheName, req.url, Number.isFinite(len) ? len : 0);
      }
    } catch {
      // bỏ qua tầng lỗi
    }
  }
  try {
    const store = kv ?? (await defaultKv());
    await store.put({ key: CACHE_INDEX_KV_KEY, value: index });
  } catch {
    // bỏ qua
  }
  return index;
}

export interface TierUsage extends StorageTierDef {
  bytes: number;
  count: number;
}

export function summarizeTiers(index: CacheIndex): TierUsage[] {
  return STORAGE_TIERS.map((t) => ({
    ...t,
    bytes: Math.max(0, index[t.cacheName]?.bytes ?? 0),
    count: Math.max(0, index[t.cacheName]?.count ?? 0),
  }));
}

/**
 * "Giải phóng": xoá lần lượt các tầng có `freeOrder` cho tới khi gỡ được `targetBytes` (mặc định: tất cả tầng được phép).
 * Không đụng gói riêng, dữ liệu lõi, IndexedDB người học.
 */
export async function freeUpStorage(
  targetBytes = Number.POSITIVE_INFINITY,
  storage: CacheStorage | null = typeof caches !== 'undefined' ? caches : null,
  kv?: KvLike,
): Promise<{ freedBytes: number; clearedTiers: StorageTierId[] }> {
  const index = await readCacheIndex(kv);
  const before = await usageBytes();
  const order = STORAGE_TIERS.filter((t) => t.freeOrder !== null).sort(
    (a, b) => (a.freeOrder ?? 0) - (b.freeOrder ?? 0),
  );
  let freedBytes = 0;
  const clearedTiers: StorageTierId[] = [];
  for (const tier of order) {
    if (freedBytes >= targetBytes) break;
    try {
      if (storage) await storage.delete(tier.cacheName);
    } catch {
      continue;
    }
    freedBytes += index[tier.cacheName]?.bytes ?? 0;
    clearedTiers.push(tier.id);
    await clearCacheIndexTier(tier.cacheName, kv);
  }
  // Sổ có thể thiếu mục do Service Worker tự ghi: lấy chênh lệch `estimate()` nếu lớn hơn.
  const after = await usageBytes();
  if (before !== null && after !== null) freedBytes = Math.max(freedBytes, before - after);
  return { freedBytes, clearedTiers };
}

async function usageBytes(): Promise<number | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    return typeof est.usage === 'number' ? est.usage : null;
  } catch {
    return null;
  }
}

/** Xoá audio gói riêng (`lexicon-vault-audio`). Chỉ gọi khi người dùng xác nhận. */
export async function clearVaultAudio(
  storage: CacheStorage | null = typeof caches !== 'undefined' ? caches : null,
  kv?: KvLike,
): Promise<number> {
  const index = await readCacheIndex(kv);
  const bytes = index['lexicon-vault-audio']?.bytes ?? 0;
  try {
    if (storage) await storage.delete('lexicon-vault-audio');
  } catch {
    return 0;
  }
  await clearCacheIndexTier('lexicon-vault-audio', kv);
  return bytes;
}
