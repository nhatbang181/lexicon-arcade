import { db } from '../../core/storage/db';
import { isQuotaExceededError } from '../../core/storage/quota';
import { notifyQuotaExceeded, recordDiagnosticError } from '../../core/diagnostics/log';

export const DATA_CACHE_NAME = 'lexicon-data';
export const AUDIO_CACHE_NAME = 'lexicon-audio';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const CORE_DATA_FILES = [
  'data/manifest.json',
  'data/vocab/words.core.json',
  'data/vocab/collocations.json',
  'data/vocab/paraphrases.json',
  'data/vocab/placement_vocab.json',
  'data/vocab/error_patterns.json',
  'data/reading/index.json',
  'data/listening/index.json',
  'data/listening/dictation.json',
  'data/writing/cliches.json',
  'data/writing/task2_prompts.json',
] as const;

export interface OfflinePackProgress {
  completed: number;
  total: number;
  cachedDataCount: number;
  cachedAudioCount: number;
  skippedCount: number;
  failedCount: number;
  estimatedBytes: number;
}

export interface AudioCacheStats {
  supported: boolean;
  audioCount: number;
  dataCount: number;
  estimatedAudioBytes: number;
}

function joinBase(baseUrl: string, rel: string): string {
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${prefix}${rel.replace(/^\/+/, '')}`;
}

interface CoreWordAudioEntry {
  id?: string;
  audio?: { uk?: string; us?: string };
}

/** Đọc thống kê bộ nhớ đệm Cache API hiện có (`lexicon-data` & `lexicon-audio`). */
export async function estimateOfflineCacheStats(): Promise<AudioCacheStats> {
  if (typeof caches === 'undefined') {
    return { supported: false, audioCount: 0, dataCount: 0, estimatedAudioBytes: 0 };
  }
  try {
    const [dataCache, audioCache] = await Promise.all([
      caches.open(DATA_CACHE_NAME),
      caches.open(AUDIO_CACHE_NAME),
    ]);
    const [dataKeys, audioKeys] = await Promise.all([dataCache.keys(), audioCache.keys()]);
    // Ước tính trung bình ~5.2 KB / file MP3 từ vựng 48 kbps mono (hoặc đọc Content-Length nếu có)
    let estimatedAudioBytes = 0;
    const sample = audioKeys.slice(0, 40);
    let knownBytes = 0;
    let knownCount = 0;
    for (const req of sample) {
      const res = await audioCache.match(req);
      const len = Number(res?.headers.get('content-length') ?? 0);
      if (Number.isFinite(len) && len > 0) {
        knownBytes += len;
        knownCount += 1;
      }
    }
    const avgPerAudio = knownCount > 0 ? Math.round(knownBytes / knownCount) : 5_300;
    estimatedAudioBytes = audioKeys.length * avgPerAudio;

    return {
      supported: true,
      audioCount: audioKeys.length,
      dataCount: dataKeys.length,
      estimatedAudioBytes,
    };
  } catch {
    return { supported: true, audioCount: 0, dataCount: 0, estimatedAudioBytes: 0 };
  }
}

/** Xoá bộ nhớ đệm âm thanh (`lexicon-audio`) để giải phóng dung lượng (PB-07, PB-17). */
export async function clearAudioCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    return await caches.delete(AUDIO_CACHE_NAME);
  } catch {
    return false;
  }
}

/**
 * PB-07: Tải trước dữ liệu JSON lõi (`lexicon-data`) + audio của các thẻ đến hạn trong 7 ngày tới (`lexicon-audio`).
 * Bắt `QuotaExceededError` an toàn (PB-17) và thông báo gợi ý xoá cache audio cũ.
 */
export async function downloadOfflinePack(
  baseUrl: string,
  onProgress?: (progress: OfflinePackProgress) => void,
): Promise<OfflinePackProgress> {
  if (typeof caches === 'undefined' || typeof fetch === 'undefined') {
    throw new Error('Trình duyệt hiện tại không hỗ trợ lưu ngoại tuyến (Cache API).');
  }

  const [dataCache, audioCache] = await Promise.all([
    caches.open(DATA_CACHE_NAME),
    caches.open(AUDIO_CACHE_NAME),
  ]);

  // 1. Tìm các thẻ từ vựng đến hạn trong 7 ngày tới (tối đa 120 file để tải gọn trên iPhone)
  const cutoffMs = Date.now() + SEVEN_DAYS_MS;
  const upcomingCards = await db.cards
    .where('due')
    .belowOrEqual(cutoffMs)
    .filter((c) => c.unlocked && !c.suspended && c.itemId.startsWith('vocab:'))
    .toArray()
    .catch(() => []);
  const upcomingItemIds = new Set(upcomingCards.map((c) => c.itemId));

  // 2. Tải danh sách từ lõi để lấy đường dẫn audio thật
  const audioRelPaths: string[] = [];
  try {
    const wordsUrl = joinBase(baseUrl, 'data/vocab/words.core.json');
    const resp = await fetch(wordsUrl);
    if (resp.ok) {
      const clone = resp.clone();
      try {
        await dataCache.put(wordsUrl, clone);
      } catch (putErr) {
        if (isQuotaExceededError(putErr)) {
          notifyQuotaExceeded('offline_pack_data');
          await recordDiagnosticError({ kind: 'quota', message: 'QuotaExceededError caching words.core.json' });
          throw new Error(
            'Bộ nhớ trình duyệt đã đầy (QuotaExceededError). Hãy bấm "Xoá bộ nhớ đệm âm thanh" rồi thử lại.',
          );
        }
      }
      const raw = (await resp.json()) as CoreWordAudioEntry[] | { items?: CoreWordAudioEntry[]; words?: CoreWordAudioEntry[] };
      const list = Array.isArray(raw) ? raw : (raw.items ?? raw.words ?? []);
      const seenAudio = new Set<string>();
      for (const word of list) {
        const audioPath = word.audio?.uk ?? word.audio?.us;
        if (!audioPath) continue;
        if (upcomingItemIds.size > 0 && word.id && !upcomingItemIds.has(word.id)) continue;
        if (seenAudio.has(audioPath)) continue;
        seenAudio.add(audioPath);
        audioRelPaths.push(audioPath);
        if (audioRelPaths.length >= (upcomingItemIds.size > 0 ? 120 : 25)) break;
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('QuotaExceededError')) throw err;
    // Bỏ qua nếu đang offline hoàn toàn
  }

  const tasks: Array<{ kind: 'data' | 'audio'; url: string }> = [
    ...CORE_DATA_FILES.map((rel) => ({ kind: 'data' as const, url: joinBase(baseUrl, rel) })),
    ...audioRelPaths.map((rel) => ({ kind: 'audio' as const, url: joinBase(baseUrl, rel) })),
  ];

  const progress: OfflinePackProgress = {
    completed: 0,
    total: tasks.length,
    cachedDataCount: 0,
    cachedAudioCount: 0,
    skippedCount: 0,
    failedCount: 0,
    estimatedBytes: 0,
  };
  onProgress?.({ ...progress });

  for (const task of tasks) {
    const cache = task.kind === 'data' ? dataCache : audioCache;
    try {
      const existing = await cache.match(task.url);
      if (existing) {
        progress.skippedCount += 1;
        if (task.kind === 'data') progress.cachedDataCount += 1;
        else progress.cachedAudioCount += 1;
        const len = Number(existing.headers.get('content-length') ?? 0);
        progress.estimatedBytes += len > 0 ? len : task.kind === 'audio' ? 5_300 : 12_000;
      } else {
        const res = await fetch(task.url);
        if (res.ok) {
          const len = Number(res.headers.get('content-length') ?? 0);
          await cache.put(task.url, res.clone());
          if (task.kind === 'data') progress.cachedDataCount += 1;
          else progress.cachedAudioCount += 1;
          progress.estimatedBytes += len > 0 ? len : task.kind === 'audio' ? 5_300 : 12_000;
        } else {
          progress.failedCount += 1;
        }
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        notifyQuotaExceeded('offline_pack');
        await recordDiagnosticError({
          kind: 'quota',
          message: `QuotaExceededError khi lưu gói offline tại ${task.url}`,
        });
        throw new Error(
          'Bộ nhớ trình duyệt đã đầy (QuotaExceededError). Hãy bấm "Xoá bộ nhớ đệm âm thanh" rồi thử lại.',
        );
      }
      progress.failedCount += 1;
    } finally {
      progress.completed += 1;
      onProgress?.({ ...progress });
    }
  }

  return progress;
}
