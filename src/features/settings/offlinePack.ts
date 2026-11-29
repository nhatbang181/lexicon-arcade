import { db } from '../../core/storage/db';
import { isQuotaExceededError } from '../../core/storage/quota';
import { notifyQuotaExceeded, recordDiagnosticError } from '../../core/diagnostics/log';
import { GAME_REGISTRY } from '../../games/registry';

export const DATA_CACHE_NAME = 'lexicon-data';
export const AUDIO_CACHE_NAME = 'lexicon-audio';
export const VAULT_AUDIO_CACHE_NAME = 'lexicon-vault-audio';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const CORE_DATA_FILES = [
  'data/manifest.json',
  'data/roadmap.json',
  'data/tips.json',
  'data/exam/tests.json',
  'data/planner/topic_trends_weights.json',
  'data/vocab/words.core.json',
  'data/vocab/collocations.json',
  'data/vocab/paraphrases.json',
  'data/vocab/placement_vocab.json',
  'data/vocab/error_patterns.json',
  'data/vocab/v2_precision_duels.json',
  'data/vocab/v2_register_triples.json',
  'data/vocab/v3_daily_puzzles.json',
  'data/reading/index.json',
  'data/reading/r3_passages_v2.json',
  'data/reading/n4_input_garden.json',
  'data/listening/index.json',
  'data/listening/dictation.json',
  'data/listening/l1_v2_ext.json',
  'data/writing/cliches.json',
  'data/writing/task1/index.json',
  'data/writing/task2_prompts.json',
  'data/writing/w2_sprints_v2.json',
  'data/writing/idea_bank_120.json',
  'data/writing/n1_boss_baits.json',
  'data/writing/n2_overview_forge.json',
  'data/writing/n3_reconstruction.json',
  'data/speaking/part1.json',
  'data/speaking/part2.json',
  'data/speaking/part3.json',
  'data/speaking/phrases.json',
  'data/speaking/s2_monologue_120.json',
  'data/speaking/story_chaining_map_15.json',
  'data/speaking/n5_prosody_bank.json',
] as const;

const INDEX_FILES_WITH_CHILDREN = [
  'data/reading/index.json',
  'data/listening/index.json',
  'data/writing/task1/index.json',
] as const;

export interface OfflinePackProgress {
  completed: number;
  total: number;
  cachedChunkCount: number;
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

interface IndexedChildEntry {
  file?: string;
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

/** OPT-5: xoá audio vault (`lexicon-vault-audio`). Chỉ gọi khi người dùng bấm. */
export async function clearVaultAudioCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    return await caches.delete(VAULT_AUDIO_CACHE_NAME);
  } catch {
    return false;
  }
}

/** Xoá bộ nhớ đệm âm thanh lõi (`lexicon-audio`) để giải phóng dung lượng (PB-07, PB-17). */
export async function clearAudioCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    return await caches.delete(AUDIO_CACHE_NAME);
  } catch {
    return false;
  }
}

function buildOfflineChunkLoaders(): Array<{ label: string; load: () => Promise<unknown> }> {
  const readyGames = GAME_REGISTRY.filter((g) => g.status === 'ready');
  return [
    { label: 'MotionScope', load: () => import('../../app/MotionScope') },
    { label: 'PlayScreen', load: () => import('../../app/screens/PlayScreen') },
    ...readyGames.map((g) => ({
      label: `game:${g.id}`,
      load: () => g.load(),
    })),
    { label: 'RecapScreen', load: () => import('../../design/components/RecapScreen') },
    { label: 'PassageView', load: () => import('../../games/_shared/PassageView') },
    { label: 'ChartRenderer', load: () => import('../../games/_shared/ChartRenderer') },
    { label: 'GradingPanel', load: () => import('../../games/_shared/GradingPanel') },
    { label: 'MapView', load: () => import('../../design/components/MapView') },
    { label: 'Highlighter', load: () => import('../../design/components/Highlighter') },
    { label: 'listeningAnswer', load: () => import('../../core/scoring/listeningAnswer') },
    { label: 'sfx', load: () => import('../../core/audio/sfx') },
  ];
}

/**
 * PB-07: Tải trước:
 * 1) Toàn bộ chunk JS/CSS của `PlayScreen`, 18 chế độ sẵn sàng và các chunk con phụ trợ
 *    để Service Worker (`lexicon-chunks` / precache) lưu trọn trước khi offline.
 * 2) Dữ liệu JSON lõi + toàn bộ tệp con từ `reading/index.json`, `listening/index.json`, `writing/task1/index.json` (`lexicon-data`).
 * 3) Audio của các thẻ từ vựng đến hạn trong 7 ngày tới (`lexicon-audio`).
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

  const handleQuota = async (context: string, detail: string): Promise<never> => {
    notifyQuotaExceeded(context);
    await recordDiagnosticError({ kind: 'quota', message: detail });
    throw new Error(
      'Bộ nhớ trình duyệt đã đầy (QuotaExceededError). Hãy bấm "Xoá bộ nhớ đệm âm thanh" rồi thử lại.',
    );
  };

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
  const dataRelSet = new Set<string>(CORE_DATA_FILES);
  try {
    const wordsUrl = joinBase(baseUrl, 'data/vocab/words.core.json');
    const resp = await fetch(wordsUrl);
    if (resp.ok) {
      try {
        await dataCache.put(wordsUrl, resp.clone());
      } catch (putErr) {
        if (isQuotaExceededError(putErr)) {
          await handleQuota('offline_pack_data', 'QuotaExceededError caching words.core.json');
        }
      }
      const raw = (await resp.json()) as
        | CoreWordAudioEntry[]
        | { items?: CoreWordAudioEntry[]; words?: CoreWordAudioEntry[] };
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
  }

  // 3. Đọc các file index (Reading, Listening, Writing Task 1) để thu thập JSON bài con
  for (const idxRel of INDEX_FILES_WITH_CHILDREN) {
    try {
      const idxUrl = joinBase(baseUrl, idxRel);
      const res = await fetch(idxUrl);
      if (!res.ok) continue;
      try {
        await dataCache.put(idxUrl, res.clone());
      } catch (putErr) {
        if (isQuotaExceededError(putErr)) {
          await handleQuota('offline_pack_data', `QuotaExceededError caching ${idxRel}`);
        }
      }
      const parsed = (await res.json()) as unknown;
      const entries = Array.isArray(parsed) ? (parsed as IndexedChildEntry[]) : [];
      for (const entry of entries) {
        if (typeof entry?.file === 'string' && entry.file.endsWith('.json')) {
          dataRelSet.add(entry.file);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('QuotaExceededError')) throw err;
    }
  }

  const chunkLoaders = buildOfflineChunkLoaders();
  const fetchTasks: Array<{ kind: 'data' | 'audio'; url: string }> = [
    ...[...dataRelSet].map((rel) => ({ kind: 'data' as const, url: joinBase(baseUrl, rel) })),
    ...audioRelPaths.map((rel) => ({ kind: 'audio' as const, url: joinBase(baseUrl, rel) })),
  ];

  const progress: OfflinePackProgress = {
    completed: 0,
    total: chunkLoaders.length + fetchTasks.length,
    cachedChunkCount: 0,
    cachedDataCount: 0,
    cachedAudioCount: 0,
    skippedCount: 0,
    failedCount: 0,
    estimatedBytes: 0,
  };
  onProgress?.({ ...progress });

  // 4. Nạp trước toàn bộ chunk JS/CSS (PlayScreen + 18 chế độ + chunk phụ trợ) qua Service Worker
  for (const loader of chunkLoaders) {
    try {
      await loader.load();
      progress.cachedChunkCount += 1;
    } catch (err) {
      if (isQuotaExceededError(err)) {
        await handleQuota('offline_pack_chunks', `QuotaExceededError loading chunk ${loader.label}`);
      }
      progress.failedCount += 1;
    } finally {
      progress.completed += 1;
      onProgress?.({ ...progress });
    }
  }

  // 5. Lưu toàn bộ tệp dữ liệu JSON & audio vào Cache API
  for (const task of fetchTasks) {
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
        await handleQuota('offline_pack', `QuotaExceededError khi lưu gói offline tại ${task.url}`);
      }
      progress.failedCount += 1;
    } finally {
      progress.completed += 1;
      onProgress?.({ ...progress });
    }
  }

  return progress;
}
