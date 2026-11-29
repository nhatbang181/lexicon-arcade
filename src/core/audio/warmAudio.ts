import { resolveAssetUrl } from '../content/loaders';
import { recordCacheChange } from '../storage/cacheIndex';

/**
 * Tên Cache Storage lưu file âm thanh học (khớp Workbox `RangeRequestsPlugin` — Bẫy B2).
 */
export const AUDIO_CACHE_NAME = 'lexicon-audio';

/**
 * OPT-5: audio vault (gói riêng `/vault/*`, D-MAX-11) có cache riêng, không giới hạn mục,
 * không tự xoá. Chỉ xoá khi người dùng bấm. Nhờ vậy phát hàng nghìn file vault
 * không đẩy audio lõi ra khỏi `lexicon-audio`.
 */
export const VAULT_AUDIO_CACHE_NAME = 'lexicon-vault-audio';

/** Chọn cache theo đường dẫn: `/vault/` → cache vault, còn lại → cache lõi. */
export function audioCacheNameFor(url: string): string {
  try {
    const path = new URL(url, 'http://local.invalid/').pathname;
    return path.includes('/vault/') ? VAULT_AUDIO_CACHE_NAME : AUDIO_CACHE_NAME;
  } catch {
    return url.includes('/vault/') ? VAULT_AUDIO_CACHE_NAME : AUDIO_CACHE_NAME;
  }
}

/**
 * Ngưỡng dung lượng tối đa cho cache âm thanh trên thiết bị (INV-DISK-01: <= 400 MB).
 */
export const AUDIO_CACHE_MAX_BYTES = 400 * 1024 * 1024;

export interface CacheLike {
  match(request: string | Request): Promise<Response | undefined>;
  put(request: string | Request, response: Response): Promise<void>;
  delete(request: string | Request): Promise<boolean>;
  keys(): Promise<readonly Request[]>;
}

export interface CacheStorageLike {
  open(cacheName: string): Promise<CacheLike>;
}

export interface WarmAudioOptions {
  /** Tên cache. Bỏ trống → tự chọn theo đường dẫn (`/vault/` → `lexicon-vault-audio`, còn lại `lexicon-audio`). */
  cacheName?: string;
  /** Giới hạn dung lượng byte LRU (mặc định 400 MB — INV-DISK-01). */
  maxBytes?: number;
  /** Base URL khi truyền đường dẫn tương đối (vd `'audio/listening/p1_001.mp3'`). */
  baseUrl?: string;
  /** Inject fetch phục vụ unit test. */
  fetchImpl?: typeof fetch;
  /** Inject CacheStorage phục vụ unit test. */
  cacheStorage?: CacheStorageLike;
  /** Đồng hồ ms phục vụ kiểm thử LRU. */
  now?: () => number;
}

export type WarmAudioSkipReason =
  | 'cache_unavailable'
  | 'empty_url'
  | 'non_200_status'
  | 'partial_206'
  | 'opaque_response'
  | 'redirected_response'
  | 'html_fallback'
  | 'non_audio_content';

export interface WarmAudioResult {
  warmed: string[];
  alreadyCached: string[];
  skipped: Array<{ url: string; reason: WarmAudioSkipReason }>;
  failed: Array<{ url: string; error: string }>;
  evictedUrls: string[];
  totalBytes: number;
}

interface LruCacheEntry {
  url: string;
  bytes: number;
  lastAccessMs: number;
}

const inFlightWarmups = new Map<string, Promise<SingleWarmOutcome>>();
const lruMetaByCache = new Map<string, Map<string, LruCacheEntry>>();

type SingleWarmOutcome =
  | { status: 'warmed'; url: string; bytes: number }
  | { status: 'already_cached'; url: string; bytes: number }
  | { status: 'skipped'; url: string; reason: WarmAudioSkipReason }
  | { status: 'failed'; url: string; error: string };

function isAbsoluteOrSpecialUrl(url: string): boolean {
  return /^(?:https?:|blob:|data:|\/)/i.test(url);
}

export function resolveAudioAssetUrl(url: string, baseUrl?: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (isAbsoluteOrSpecialUrl(trimmed)) return trimmed;
  return resolveAssetUrl(trimmed, baseUrl);
}

/**
 * B2: Gắn `crossOrigin="anonymous"` hợp lệ cho `<audio>` khi phát nguồn cross-origin hoặc từ Cache Storage
 * để tránh response opaque (status 0) và cho phép Web Audio API phân tích sóng âm an toàn.
 */
export function configureCrossOriginAudio(
  audio: { crossOrigin?: string | null },
  url?: string,
): void {
  if (!audio) return;
  if (url && /^data:|^blob:/i.test(url.trim())) {
    return;
  }
  try {
    if (audio.crossOrigin !== 'anonymous') {
      audio.crossOrigin = 'anonymous';
    }
  } catch {
    // Ignore read-only test double
  }
}

function getCacheStorage(override?: CacheStorageLike): CacheStorageLike | null {
  if (override) return override;
  if (typeof globalThis !== 'undefined' && 'caches' in globalThis) {
    const cs = (globalThis as unknown as { caches?: CacheStorageLike }).caches;
    if (cs && typeof cs.open === 'function') return cs;
  }
  return null;
}

function getLruMap(cacheName: string): Map<string, LruCacheEntry> {
  let map = lruMetaByCache.get(cacheName);
  if (!map) {
    map = new Map<string, LruCacheEntry>();
    lruMetaByCache.set(cacheName, map);
  }
  return map;
}

function validateAudioResponse(res: Response): WarmAudioSkipReason | null {
  if (res.type === 'opaque' || res.type === 'opaqueredirect' || res.status === 0) {
    return 'opaque_response';
  }
  if (res.redirected) {
    return 'redirected_response';
  }
  if (res.status === 206) {
    return 'partial_206';
  }
  if (res.status !== 200) {
    return 'non_200_status';
  }
  const contentType = (res.headers?.get?.('content-type') ?? '').toLowerCase();
  if (/text\/html/i.test(contentType)) {
    return 'html_fallback';
  }
  if (
    contentType &&
    (/^text\//i.test(contentType) ||
      /application\/(?:json|xml|javascript|xhtml)/i.test(contentType))
  ) {
    return 'non_audio_content';
  }
  return null;
}

async function measureResponseBytes(res: Response): Promise<number> {
  const headerLen = res.headers?.get?.('content-length');
  if (headerLen) {
    const parsed = Number.parseInt(headerLen, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  try {
    if (typeof res.clone === 'function') {
      const cloned = res.clone();
      if (typeof cloned.arrayBuffer === 'function') {
        const buf = await cloned.arrayBuffer();
        return buf.byteLength;
      }
    }
  } catch {
    // Fallback below
  }
  return 0;
}

async function syncLruWithCacheKeys(
  cache: CacheLike,
  lru: Map<string, LruCacheEntry>,
  nowMs: number,
): Promise<void> {
  try {
    const keys = await cache.keys();
    const liveUrls = new Set(keys.map((k) => k.url));
    for (const existingUrl of lru.keys()) {
      if (!liveUrls.has(existingUrl)) {
        lru.delete(existingUrl);
      }
    }
    for (const req of keys) {
      if (!lru.has(req.url)) {
        const cachedRes = await cache.match(req);
        const bytes = cachedRes ? await measureResponseBytes(cachedRes) : 0;
        lru.set(req.url, { url: req.url, bytes, lastAccessMs: nowMs - 1 });
      }
    }
  } catch {
    // Best-effort sync
  }
}

async function enforceAudioCacheBudget(
  cache: CacheLike,
  lru: Map<string, LruCacheEntry>,
  maxBytes: number,
  protectedUrls: ReadonlySet<string>,
  trackName: string | null = null,
): Promise<{ evictedUrls: string[]; totalBytes: number }> {
  let totalBytes = 0;
  for (const entry of lru.values()) {
    totalBytes += entry.bytes;
  }

  const evictedUrls: string[] = [];
  if (totalBytes <= maxBytes) {
    return { evictedUrls, totalBytes };
  }

  const candidates = Array.from(lru.values()).sort(
    (a, b) => a.lastAccessMs - b.lastAccessMs || a.url.localeCompare(b.url),
  );

  for (const entry of candidates) {
    if (totalBytes <= maxBytes) break;
    if (protectedUrls.has(entry.url) && lru.size > protectedUrls.size) {
      continue;
    }
    try {
      await cache.delete(entry.url);
      if (trackName) recordCacheChange(trackName, entry.url, null); // OPT-8
    } catch {
      // Continue freeing metadata even if cache delete failed
    }
    lru.delete(entry.url);
    totalBytes = Math.max(0, totalBytes - entry.bytes);
    evictedUrls.push(entry.url);
  }

  return { evictedUrls, totalBytes };
}

/**
 * Làm ấm (pre-cache) file âm thanh nguyên vẹn `200 OK` (KHÔNG kèm header `Range`) vào Cache Storage `lexicon-audio`.
 *
 * - Tránh bẫy Safari B2 (`Range: bytes=0-` trả `206` hoặc status `0` opaque làm gãy `RangeRequestsPlugin`).
 * - Chặn SPA fallback trả `text/html` (B5) hoặc redirect.
 * - Khử trùng lặp request đang bay (in-flight deduplication).
 * - Dọn LRU giữ tổng dung lượng cache âm thanh `<= 400 MB` (INV-DISK-01).
 */
export async function warmAudio(
  urls: string | readonly string[],
  options: WarmAudioOptions = {},
): Promise<WarmAudioResult> {
  const inputList = typeof urls === 'string' ? [urls] : urls;

  // OPT-5: không chỉ định cache → chia theo đường dẫn (lõi / vault) rồi gộp kết quả.
  if (options.cacheName === undefined) {
    const groups = new Map<string, string[]>();
    for (const raw of inputList) {
      const name = audioCacheNameFor(resolveAudioAssetUrl(raw, options.baseUrl) || raw);
      const list = groups.get(name) ?? [];
      list.push(raw);
      groups.set(name, list);
    }
    if (groups.size === 0) groups.set(AUDIO_CACHE_NAME, []);
    const parts = await Promise.all(
      Array.from(groups.entries()).map(([name, list]) =>
        warmAudio(list, {
          ...options,
          cacheName: name,
          // Vault: không có trần LRU (D-MAX-01 bỏ trần 400 MB cho gói riêng).
          maxBytes:
            name === VAULT_AUDIO_CACHE_NAME
              ? Number.POSITIVE_INFINITY
              : options.maxBytes,
        }),
      ),
    );
    const merged: WarmAudioResult = {
      warmed: [],
      alreadyCached: [],
      skipped: [],
      failed: [],
      evictedUrls: [],
      totalBytes: 0,
    };
    for (const part of parts) {
      merged.warmed.push(...part.warmed);
      merged.alreadyCached.push(...part.alreadyCached);
      merged.skipped.push(...part.skipped);
      merged.failed.push(...part.failed);
      merged.evictedUrls.push(...part.evictedUrls);
      merged.totalBytes += part.totalBytes;
    }
    return merged;
  }

  const cacheName = options.cacheName;
  const maxBytes = Math.max(1, options.maxBytes ?? AUDIO_CACHE_MAX_BYTES);
  const nowFn = options.now ?? (() => Date.now());
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const storage = getCacheStorage(options.cacheStorage);

  const result: WarmAudioResult = {
    warmed: [],
    alreadyCached: [],
    skipped: [],
    failed: [],
    evictedUrls: [],
    totalBytes: 0,
  };

  if (!storage) {
    for (const raw of inputList) {
      const resolved = resolveAudioAssetUrl(raw, options.baseUrl);
      if (resolved) {
        result.skipped.push({ url: resolved, reason: 'cache_unavailable' });
      }
    }
    return result;
  }

  let cache: CacheLike;
  try {
    cache = await storage.open(cacheName);
  } catch (err) {
    for (const raw of inputList) {
      const resolved = resolveAudioAssetUrl(raw, options.baseUrl);
      if (resolved) {
        result.failed.push({
          url: resolved,
          error: err instanceof Error ? err.message : 'Cache open failed',
        });
      }
    }
    return result;
  }

  const lru = getLruMap(cacheName);
  const resolvedUnique: string[] = [];
  const seen = new Set<string>();

  for (const raw of inputList) {
    const resolved = resolveAudioAssetUrl(raw, options.baseUrl);
    if (!resolved) {
      result.skipped.push({ url: raw, reason: 'empty_url' });
      continue;
    }
    if (seen.has(resolved)) continue;
    seen.add(resolved);
    resolvedUnique.push(resolved);
  }

  const protectedUrls = new Set<string>();

  const warmOne = async (url: string): Promise<SingleWarmOutcome> => {
    const key = `${cacheName}::${url}`;
    const existingFlight = inFlightWarmups.get(key);
    if (existingFlight) {
      return existingFlight;
    }

    const task = (async (): Promise<SingleWarmOutcome> => {
      try {
        const cached = await cache.match(url);
        if (cached && validateAudioResponse(cached) === null) {
          const bytes = lru.get(url)?.bytes ?? (await measureResponseBytes(cached));
          lru.set(url, { url, bytes, lastAccessMs: nowFn() });
          return { status: 'already_cached', url, bytes };
        }

        if (typeof fetchFn !== 'function') {
          return { status: 'failed', url, error: 'fetch is unavailable' };
        }

        // B2: gọi fetch chuẩn KHÔNG kèm Range header để nhận trọn bản 200 OK
        const res = await fetchFn(url, {
          method: 'GET',
          mode: 'cors',
          credentials: 'same-origin',
        });

        const skipReason = validateAudioResponse(res);
        if (skipReason !== null) {
          return { status: 'skipped', url, reason: skipReason };
        }

        const bytes = await measureResponseBytes(res);
        await cache.put(url, typeof res.clone === 'function' ? res.clone() : res);
        if (!options.cacheStorage) recordCacheChange(cacheName, url, bytes); // OPT-8
        lru.set(url, { url, bytes, lastAccessMs: nowFn() });
        return { status: 'warmed', url, bytes };
      } catch (err) {
        return {
          status: 'failed',
          url,
          error: err instanceof Error ? err.message : String(err),
        };
      } finally {
        inFlightWarmups.delete(key);
      }
    })();

    inFlightWarmups.set(key, task);
    return task;
  };

  const outcomes = await Promise.all(resolvedUnique.map((u) => warmOne(u)));

  for (const outcome of outcomes) {
    switch (outcome.status) {
      case 'warmed':
        result.warmed.push(outcome.url);
        protectedUrls.add(outcome.url);
        break;
      case 'already_cached':
        result.alreadyCached.push(outcome.url);
        protectedUrls.add(outcome.url);
        break;
      case 'skipped':
        result.skipped.push({ url: outcome.url, reason: outcome.reason });
        break;
      case 'failed':
        result.failed.push({ url: outcome.url, error: outcome.error });
        break;
    }
  }

  await syncLruWithCacheKeys(cache, lru, nowFn());
  const budget = await enforceAudioCacheBudget(
    cache,
    lru,
    maxBytes,
    protectedUrls,
    options.cacheStorage ? null : cacheName,
  );
  result.evictedUrls = budget.evictedUrls;
  result.totalBytes = budget.totalBytes;

  return result;
}

export function getWarmAudioCacheStats(cacheName = AUDIO_CACHE_NAME): {
  entryCount: number;
  totalBytes: number;
  maxBytes: number;
} {
  const lru = lruMetaByCache.get(cacheName);
  if (!lru) {
    return { entryCount: 0, totalBytes: 0, maxBytes: AUDIO_CACHE_MAX_BYTES };
  }
  let totalBytes = 0;
  for (const entry of lru.values()) {
    totalBytes += entry.bytes;
  }
  return {
    entryCount: lru.size,
    totalBytes,
    maxBytes: AUDIO_CACHE_MAX_BYTES,
  };
}

export function clearWarmAudioStateForTest(): void {
  inFlightWarmups.clear();
  lruMetaByCache.clear();
}
