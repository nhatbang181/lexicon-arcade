/**
 * OPT-6 (`nang-cap-max/22` §5.3): tra audio vocab trong sprite.
 *
 * `scripts/audio/build-sprites.mjs` ghép 250 từ/sprite và ghi `audio/sprites/vocab.json`.
 * Có sprite ⇒ phát `[start, end]` trong một file chung (1 request cho 250 từ, 1 mục cache);
 * không có map (chưa build, lỗi mạng) ⇒ dùng file lẻ như cũ.
 */
import { resolveAssetUrl } from '../content/loaders';

export const SPRITE_MAP_PATH = 'audio/sprites/vocab.json';

export interface SpriteManifest {
  version: number;
  sprites: string[];
  map: Record<string, [number, number, number]>;
}

export interface SpriteClip {
  /** Đường dẫn tương đối của sprite (vd `audio/sprites/vocab-003.mp3`). */
  spritePath: string;
  start: number;
  end: number;
}

let manifest: SpriteManifest | null = null;
let loading: Promise<SpriteManifest | null> | null = null;
/** Lần tải hỏng gần nhất: không thử lại trong 5 phút (tránh mỗi thẻ một request khi chưa build sprite). */
let failedAt = 0;
const RETRY_AFTER_MS = 5 * 60 * 1000;

function normalize(relPath: string): string {
  return relPath.replace(/^\.?\//, '').replace(/^.*?(audio\/)/, '$1');
}

export function loadSpriteMap(
  fetchImpl: typeof fetch | undefined = globalThis.fetch,
  baseUrl?: string,
): Promise<SpriteManifest | null> {
  if (manifest) return Promise.resolve(manifest);
  if (loading) return loading;
  if (failedAt && Date.now() - failedAt < RETRY_AFTER_MS) return Promise.resolve(null);
  if (typeof fetchImpl !== 'function') return Promise.resolve(null);
  loading = (async () => {
    try {
      const res = await fetchImpl(resolveAssetUrl(SPRITE_MAP_PATH, baseUrl));
      if (!res.ok) return null;
      if (/text\/html/i.test(res.headers.get('content-type') ?? '')) return null;
      const data = (await res.json()) as SpriteManifest;
      if (!data || !Array.isArray(data.sprites) || typeof data.map !== 'object') return null;
      manifest = data;
      return data;
    } catch {
      return null;
    } finally {
      if (!manifest) failedAt = Date.now();
      loading = null;
    }
  })();
  return loading;
}

/** Tra đồng bộ (sau khi `loadSpriteMap` xong). */
export function getSpriteClip(relPath: string | undefined): SpriteClip | null {
  if (!relPath || !manifest) return null;
  const hit = manifest.map[normalize(relPath)];
  if (!hit) return null;
  const spritePath = manifest.sprites[hit[0]];
  if (!spritePath) return null;
  return { spritePath, start: hit[1], end: hit[2] };
}

export function setSpriteManifestForTest(m: SpriteManifest | null): void {
  manifest = m;
  loading = null;
  failedAt = 0;
}
