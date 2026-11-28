import type { AtmosphereId } from './types';

export const SKIN_CACHE_NAMES = [
  'lexicon-skin-assets',
  'lexicon-skin-fonts',
] as const;

export const ATMOSPHERE_CACHE_NAMES = [
  'lexicon-atmosphere-ui',
  'lexicon-atmosphere-bgm',
  'lexicon-audio',
  ...SKIN_CACHE_NAMES,
] as const;

export function getAtmosphereAssetBaseUrl(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/**
 * Xoá các mục tài nguyên và font trong `lexicon-skin-assets` & `lexicon-skin-fonts`
 * thuộc những skin không còn đang dùng để giải phóng dung lượng máy.
 */
export async function clearUnusedSkinCache(activeSkin: AtmosphereId): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  let removed = 0;
  const skinPathRe = /\/vault\/skins\/([^/]+)\//;

  await Promise.all(
    SKIN_CACHE_NAMES.map(async (cacheName) => {
      try {
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        await Promise.all(
          requests.map(async (req) => {
            const match = skinPathRe.exec(req.url);
            if (match && match[1] !== activeSkin) {
              const ok = await cache.delete(req);
              if (ok) removed += 1;
            }
          }),
        );
      } catch {
        // Bỏ qua nếu trình duyệt chặn truy cập CacheStorage
      }
    }),
  );

  return removed;
}

export interface ClearAtmosphereCacheOptions {
  /** Nếu truyền vào, chỉ dọn cache của các skin khác (giữ lại skin đang dùng). */
  keepSkin?: AtmosphereId;
}

/**
 * Xoá bộ nhớ đệm tài nguyên không gian học, skin và âm thanh đã tải
 * mà không đụng tới dữ liệu học cục bộ trong máy.
 */
export async function clearAtmosphereCache(options?: ClearAtmosphereCacheOptions): Promise<void> {
  if (typeof caches === 'undefined') return;
  if (options?.keepSkin) {
    await clearUnusedSkinCache(options.keepSkin);
    return;
  }
  await Promise.all(
    ATMOSPHERE_CACHE_NAMES.map(async (name) => {
      try {
        await caches.delete(name);
      } catch {
        // Bỏ qua nếu trình duyệt chặn truy cập CacheStorage
      }
    }),
  );
}
