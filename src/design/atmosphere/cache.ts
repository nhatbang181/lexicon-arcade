export const ATMOSPHERE_CACHE_NAMES = [
  'lexicon-atmosphere-ui',
  'lexicon-atmosphere-bgm',
  'lexicon-audio',
] as const;

export function getAtmosphereAssetBaseUrl(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/**
 * Xoá bộ nhớ đệm tài nguyên không gian học và âm thanh đã tải mà không đụng tới dữ liệu học cục bộ.
 */
export async function clearAtmosphereCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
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
