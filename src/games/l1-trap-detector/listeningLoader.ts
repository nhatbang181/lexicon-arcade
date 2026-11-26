import { z } from 'zod';
import {
  filterTrainingPool,
  loadContent,
  loadContentArray,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';
import {
  ListeningEpisodeSchema,
  ListeningQTypeSchema,
  type ListeningEpisode,
} from '../../core/content/schemas';
import { filterByAudioFile } from '../../core/audio/audioAvailability';
import { warmAudio } from '../../core/audio/warmAudio';
import { db } from '../../core/storage/db';
import { decompressGzipToText } from '../../core/storage/shardLoader';
import type { RichAnswerExplanation } from '../_shared/ExplanationV2Card';

/**
 * Mở rộng dữ liệu L1 v2 trích từ `public/data/listening/l1_v2_ext.json`
 * (hoặc nạp thêm từ `/vault/*` / IndexedDB shardCache khi có).
 */
export interface L1OptionParaphraseChoice {
  optionKey: string;
  optionPhrase: string;
  scriptPhrase: string;
  noteVi: string;
}

export interface L1ConnectedSpeechSpot {
  id: string;
  lineId: string;
  phrase: string;
  phenomenon: 'linking' | 'elision' | 'weak_form' | 'assimilation';
  hintVi: string;
}

export interface L1QuestionV2Ext {
  trapType?: string | null;
  clip?: { t0: number; t1: number } | null;
  optionParaphrases?: L1OptionParaphraseChoice[];
  explanationV2?: RichAnswerExplanation | null;
}

export interface L1EpisodeV2Ext {
  id: string;
  part: 1 | 2 | 3 | 4;
  connectedSpeechSpots: L1ConnectedSpeechSpot[];
  questions: Record<string, L1QuestionV2Ext>;
}

interface L1V2ExtBundle {
  version: string;
  episodeCount: number;
  questionCount: number;
  episodes: Record<string, L1EpisodeV2Ext>;
}

let cachedV2Ext: Record<string, L1EpisodeV2Ext> | null = null;

/**
 * Contract agreed with r-data-listening (board #79) for `public/data/listening/index.json`.
 */
export const ListeningIndexEntrySchema = z.object({
  id: z.string().min(1),
  file: z.string().min(1),
  part: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  reserved: z.boolean().optional().default(false),
  title: z.string().min(1),
  contextEn: z.string().optional().default(''),
  difficulty: z.number().int().min(1).max(10).optional().default(3),
  accents: z.array(z.enum(['uk', 'us', 'au', 'nz', 'ca'])).optional().default(['uk']),
  channel: z.enum(['normal', 'phone']).optional().default('normal'),
  audioPath: z.string().optional(),
  durationSec: z.number().positive().optional().default(180),
  questionCount: z.number().int().positive().optional().default(10),
  questionTypes: z.array(ListeningQTypeSchema).optional().default([]),
  hasMap: z.boolean().optional().default(false),
  trapCount: z.number().int().min(0).optional().default(0),
});

export type ListeningIndexEntry = z.infer<typeof ListeningIndexEntrySchema>;

export interface EpisodeCatalogItem {
  id: string;
  part: 1 | 2 | 3 | 4;
  reserved: boolean;
  title: string;
  contextEn: string;
  difficulty: number;
  accents: Array<'uk' | 'us' | 'au' | 'nz' | 'ca'>;
  channel: 'normal' | 'phone';
  audioPath?: string;
  durationSec: number;
  questionCount: number;
  questionTypes: string[];
  hasMap: boolean;
  trapCount: number;
  /** Relative path to episode JSON under `public/` when backed by real data */
  file?: string;
  /** Pre-loaded fixture episode */
  fixtureEpisode?: ListeningEpisode;
}

function fixtureToCatalogItem(ep: ListeningEpisode): EpisodeCatalogItem {
  const questionCount = ep.questionGroups.reduce((sum, g) => sum + g.questions.length, 0);
  const trapCount = ep.questionGroups.reduce(
    (sum, g) => sum + g.questions.reduce((s, q) => s + q.traps.length, 0),
    0,
  );
  const questionTypes = Array.from(new Set(ep.questionGroups.map((g) => g.type)));
  const hasMap = ep.questionGroups.some((g) => Boolean(g.map) || g.type === 'map_labelling');
  const accents = Array.from(new Set(ep.speakers.map((s) => s.accent)));

  return {
    id: ep.id,
    part: ep.part,
    reserved: ep.reserved === true,
    title: ep.title,
    contextEn: ep.contextEn,
    difficulty: ep.difficulty,
    accents,
    channel: ep.channel ?? 'normal',
    audioPath: ep.audio.path,
    durationSec: ep.audio.durationSec,
    questionCount,
    questionTypes,
    hasMap,
    trapCount,
    fixtureEpisode: ep,
  };
}

export interface LoadListeningCatalogOptions extends LoadContentOptions {
  /**
   * Kiểm file MP3 có tồn tại thật bằng HEAD (mặc định `true` — L1-01, SR-22).
   * KHÔNG tin trường JSON vì audio được render riêng bởi T3-B.
   */
  checkAudioExists?: boolean;
  /**
   * Có thử đọc thêm shard Listening từ IndexedDB `db.shardCache` hoặc `/vault/*` hay không (mặc định `true`, không gãy khi offline).
   */
  includeVaultShards?: boolean;
}

function defaultAudioPathForEntry(entry: ListeningIndexEntry): string {
  if (entry.audioPath) return entry.audioPath;
  const slug = entry.id.replace(/^(?:lep|le):/, '');
  return `audio/listening/${slug}.mp3`;
}

/**
 * Nạp mở rộng v2 cho L1 (`optionParaphrases`, `explanationV2`, `trapType` mới & mốc nối âm Nghe ngược)
 * từ `public/data/listening/l1_v2_ext.json` và (nếu có) IndexedDB `shardCache` / `/vault/*`.
 * Không bao giờ ném lỗi nếu offline hoặc file mở rộng chưa có.
 */
export async function loadL1V2ExtMap(
  options: LoadContentOptions = {},
): Promise<Record<string, L1EpisodeV2Ext>> {
  if (!options.bypassCache && cachedV2Ext) {
    return cachedV2Ext;
  }

  const merged: Record<string, L1EpisodeV2Ext> = {};
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchFn === 'function') {
    try {
      const url = resolveAssetUrl('data/listening/l1_v2_ext.json', options.baseUrl);
      const res = await fetchFn(url);
      if (res.ok) {
        const contentType = res.headers?.get?.('content-type') ?? '';
        if (!/text\/html/i.test(contentType)) {
          const parsed = (await res.json()) as Partial<L1V2ExtBundle>;
          if (parsed && parsed.episodes && typeof parsed.episodes === 'object') {
            Object.assign(merged, parsed.episodes);
          }
        }
      }
    } catch {
      // Optional v2 ext: degrade gracefully
    }
  }

  // Hỗ trợ đọc thêm từ IndexedDB shardCache (domain='listening') nếu người dùng đã nạp gói `.lexpack`
  try {
    const shards = await db.shardCache.where('domain').equals('listening').toArray();
    for (const shard of shards) {
      const payload = shard.payload as { episodes?: Record<string, L1EpisodeV2Ext> } | undefined;
      if (payload?.episodes && typeof payload.episodes === 'object') {
        Object.assign(merged, payload.episodes);
      }
    }
  } catch {
    // IndexedDB unavailable in some test environments
  }

  if (!options.bypassCache) {
    cachedV2Ext = merged;
  }
  return merged;
}

export function clearL1V2ExtCache(): void {
  cachedV2Ext = null;
}

/**
 * Thử đọc thêm episode nghe từ IndexedDB shardCache hoặc `/vault/listening/index.json` (hoàn toàn an toàn khi offline).
 */
async function loadExtraVaultEpisodes(
  options: LoadContentOptions,
): Promise<EpisodeCatalogItem[]> {
  const extras: EpisodeCatalogItem[] = [];
  const seen = new Set<string>();

  // 1. Từ IndexedDB shardCache (BYOD / .lexpack đã nạp sẵn)
  try {
    const shards = await db.shardCache.where('domain').equals('listening').toArray();
    for (const shard of shards) {
      const list = Array.isArray(shard.payload) ? shard.payload : [];
      for (const raw of list) {
        const parsed = ListeningEpisodeSchema.safeParse(raw);
        if (parsed.success && !parsed.data.reserved && !seen.has(parsed.data.id)) {
          seen.add(parsed.data.id);
          extras.push(fixtureToCatalogItem(parsed.data));
        }
      }
    }
  } catch {
    // Non-fatal
  }

  // 2. Từ /vault/listening/index.json(.gz) nếu người dùng chạy kèm server vault cục bộ (không gây lỗi nếu 404/offline)
  const fetchFn = options.fetchImpl;
  if (typeof fetchFn === 'function' && options.baseUrl?.startsWith('/vault')) {
    try {
      const res = await fetchFn(`${options.baseUrl.replace(/\/$/, '')}/listening/index.json.gz`);
      if (res.ok && typeof res.arrayBuffer === 'function') {
        const text = await decompressGzipToText(await res.arrayBuffer());
        const arr = JSON.parse(text) as unknown[];
        if (Array.isArray(arr)) {
          for (const raw of arr) {
            const parsed = ListeningIndexEntrySchema.safeParse(raw);
            if (parsed.success && !parsed.data.reserved && !seen.has(parsed.data.id)) {
              seen.add(parsed.data.id);
              extras.push({
                id: parsed.data.id,
                part: parsed.data.part,
                reserved: false,
                title: parsed.data.title,
                contextEn: parsed.data.contextEn,
                difficulty: parsed.data.difficulty,
                accents: parsed.data.accents,
                channel: parsed.data.channel,
                audioPath: defaultAudioPathForEntry(parsed.data),
                durationSec: parsed.data.durationSec,
                questionCount: parsed.data.questionCount,
                questionTypes: parsed.data.questionTypes,
                hasMap: parsed.data.hasMap,
                trapCount: parsed.data.trapCount,
                file: parsed.data.file,
              });
            }
          }
        }
      }
    } catch {
      // Offline / vault absent: silently ignore
    }
  }

  return extras;
}

/**
 * Load available listening episodes catalog from `public/data/listening/index.json`
 * (filtering out `reserved` exam episodes per [INV-X1] AND filtering by real MP3 files on disk per L1-01).
 * Never silently falls back to test fixtures in production (X6).
 */
export async function loadListeningCatalog(
  options: LoadListeningCatalogOptions = {},
): Promise<EpisodeCatalogItem[]> {
  const { checkAudioExists = true, includeVaultShards = true, ...loadOpts } = options;
  const silentOpts: LoadContentOptions = {
    isDev: false,
    onError: () => undefined,
    ...loadOpts,
  };

  const entries = await loadContentArray(
    'data/listening/index.json',
    ListeningIndexEntrySchema,
    silentOpts,
  );
  const trainingEntries = filterTrainingPool(entries);
  const catalogItems: EpisodeCatalogItem[] = trainingEntries.map((entry) => ({
    id: entry.id,
    part: entry.part,
    reserved: entry.reserved === true,
    title: entry.title,
    contextEn: entry.contextEn,
    difficulty: entry.difficulty,
    accents: entry.accents,
    channel: entry.channel,
    audioPath: defaultAudioPathForEntry(entry),
    durationSec: entry.durationSec,
    questionCount: entry.questionCount,
    questionTypes: entry.questionTypes,
    hasMap: entry.hasMap,
    trapCount: entry.trapCount,
    file: entry.file,
  }));

  if (includeVaultShards) {
    const existingIds = new Set(catalogItems.map((c) => c.id));
    const extras = await loadExtraVaultEpisodes(silentOpts);
    for (const ex of extras) {
      if (!existingIds.has(ex.id)) {
        existingIds.add(ex.id);
        catalogItems.push(ex);
      }
    }
  }

  if (!checkAudioExists) {
    return catalogItems;
  }

  return filterByAudioFile(catalogItems, (ep) => ep.audioPath, {
    fetchImpl: loadOpts.fetchImpl,
    baseUrl: loadOpts.baseUrl,
  });
}

/** Kiểm episode đã có timestamp lời thoại thật (khác 0) hay chưa (L1-01). */
export function hasRealScriptTimings(episode: ListeningEpisode): boolean {
  return episode.script.some((line) => line.end > line.start);
}

/**
 * Load a single full `ListeningEpisode` from a catalog item.
 * Never falls back to an unrelated fixture episode (L1-11, X6).
 * Also triggers non-blocking `warmAudio` (B2) for smooth Safari/offline seeking.
 */
export async function loadListeningEpisode(
  item: EpisodeCatalogItem,
  options: LoadContentOptions = {},
): Promise<ListeningEpisode> {
  if (item.fixtureEpisode) {
    return item.fixtureEpisode;
  }
  if (!item.file) {
    throw new Error(`Không tìm thấy đường dẫn dữ liệu cho bài nghe "${item.title}".`);
  }
  const silentOpts: LoadContentOptions = {
    isDev: false,
    onError: () => undefined,
    ...options,
  };
  const episode = await loadContent(item.file, ListeningEpisodeSchema, silentOpts);
  if (episode.audio?.path && !options.fetchImpl) {
    void warmAudio([episode.audio.path], { baseUrl: options.baseUrl });
  }
  return episode;
}

export function episodeToCatalogItem(ep: ListeningEpisode): EpisodeCatalogItem {
  return fixtureToCatalogItem(ep);
}
