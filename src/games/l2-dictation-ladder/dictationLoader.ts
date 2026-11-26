import {
  loadContentArray,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';
import { DictationItemSchema, type DictationItem } from '../../core/content/schemas';
import { filterByAudioFile } from '../../core/audio/audioAvailability';
import { db } from '../../core/storage/db';
import { decompressGzipToText } from '../../core/storage/shardLoader';

export interface LoadedDictationPool {
  items: DictationItem[];
  source: 'data';
  totalInDataset: number;
}

export interface LoadDictationPoolOptions extends LoadContentOptions {
  /**
   * Lọc câu theo file MP3 tồn tại thật bằng HEAD (mặc định `true` — L2-01, SR-22).
   * KHÔNG tin trường JSON; câu thiếu file audio bị loại để không bao giờ chấm FSRS khi không có âm thanh.
   */
  checkAudioExists?: boolean;
  /**
   * Thử gộp thêm câu dictation từ IndexedDB `db.shardCache` hoặc `/vault/*` nếu có (không gãy khi offline).
   */
  includeVaultShards?: boolean;
}

interface ManifestLike {
  files?: Record<string, unknown>;
}

async function loadVaultDictationItems(options: LoadContentOptions): Promise<DictationItem[]> {
  const out: DictationItem[] = [];
  const seen = new Set<string>();

  // 1. Từ IndexedDB shardCache (domain='dictation' hoặc 'listening')
  try {
    const shards = await db.shardCache.where('domain').anyOf(['dictation', 'listening']).toArray();
    for (const shard of shards) {
      const arr = Array.isArray(shard.payload)
        ? shard.payload
        : Array.isArray((shard.payload as { dictation?: unknown[] } | undefined)?.dictation)
          ? ((shard.payload as { dictation: unknown[] }).dictation)
          : [];
      for (const raw of arr) {
        const parsed = DictationItemSchema.safeParse(raw);
        if (parsed.success && !seen.has(parsed.data.id)) {
          seen.add(parsed.data.id);
          out.push(parsed.data);
        }
      }
    }
  } catch {
    // Non-fatal in test/private contexts
  }

  // 2. Từ /vault/listening/dictation.json.gz nếu truyền baseUrl vault (không gãy khi offline)
  const fetchFn = options.fetchImpl;
  if (typeof fetchFn === 'function' && options.baseUrl?.startsWith('/vault')) {
    try {
      const res = await fetchFn(`${options.baseUrl.replace(/\/$/, '')}/listening/dictation.json.gz`);
      if (res.ok && typeof res.arrayBuffer === 'function') {
        const text = await decompressGzipToText(await res.arrayBuffer());
        const arr = JSON.parse(text) as unknown[];
        if (Array.isArray(arr)) {
          for (const raw of arr) {
            const parsed = DictationItemSchema.safeParse(raw);
            if (parsed.success && !seen.has(parsed.data.id)) {
              seen.add(parsed.data.id);
              out.push(parsed.data);
            }
          }
        }
      }
    } catch {
      // Offline / vault absent: silently ignore
    }
  }

  return out;
}

/**
 * Load dictation items from `public/data/listening/dictation.json` (contract #79)
 * and filter to items whose MP3 file actually exists on disk (L2-01).
 * Never bundles or falls back to test fixtures in production (X6).
 */
export async function loadDictationPool(
  options: LoadDictationPoolOptions = {},
): Promise<LoadedDictationPool> {
  const { checkAudioExists = true, includeVaultShards = true, ...loadOpts } = options;
  const fetchFn = loadOpts.fetchImpl ?? globalThis.fetch;

  if (typeof fetchFn === 'function') {
    try {
      const manifestUrl = resolveAssetUrl('data/manifest.json', loadOpts.baseUrl);
      const manifestRes = await fetchFn(manifestUrl);
      if (manifestRes.ok) {
        const manifest = (await manifestRes.json()) as ManifestLike;
        const hasDictation =
          manifest?.files !== undefined &&
          (Object.prototype.hasOwnProperty.call(manifest.files, 'listening/dictation.json') ||
            Object.prototype.hasOwnProperty.call(
              manifest.files,
              'data/listening/dictation.json',
            ));

        if (!hasDictation) {
          return { items: [], source: 'data', totalInDataset: 0 };
        }
      }
    } catch {
      // If manifest cannot be read, fall through to try direct load
    }

    const rawItems = await loadContentArray(
      'data/listening/dictation.json',
      DictationItemSchema,
      {
        isDev: false,
        onError: () => undefined,
        ...loadOpts,
      },
    );

    const combinedItems = [...rawItems];
    if (includeVaultShards) {
      const seenIds = new Set(combinedItems.map((it) => it.id));
      const extras = await loadVaultDictationItems(loadOpts);
      for (const ex of extras) {
        if (!seenIds.has(ex.id)) {
          seenIds.add(ex.id);
          combinedItems.push(ex);
        }
      }
    }

    if (!checkAudioExists) {
      return { items: combinedItems, source: 'data', totalInDataset: combinedItems.length };
    }

    const withAudio = await filterByAudioFile(combinedItems, (item) => item.audio, {
      fetchImpl: loadOpts.fetchImpl,
      baseUrl: loadOpts.baseUrl,
    });
    return { items: withAudio, source: 'data', totalInDataset: combinedItems.length };
  }

  return { items: [], source: 'data', totalInDataset: 0 };
}
