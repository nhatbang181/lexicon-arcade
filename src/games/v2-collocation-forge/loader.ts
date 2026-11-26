import {
  loadContentArray,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';
import {
  CollocationItemSchema,
  VocabItemSchema,
  type CollocationItem,
} from '../../core/content/schemas';
import { db, type LexiconV3DB } from '../../core/storage/db';
import type { V2VocabLite } from './engine';
import {
  PrecisionDuelItemSchema,
  RegisterTripleItemSchema,
  type PrecisionDuelItem,
  type RegisterTripleItem,
} from './submodesEngine';

let cachedCoreVocab: V2VocabLite[] | null = null;

/**
 * Tải nhanh từ vựng cốt lõi (~520 KB) cho V2 từ `public/data/vocab/words.core.json`,
 * dự phòng sang `words.json` nếu không có. Chỉ nạp fixture ở môi trường `test` (X6).
 */
export async function loadV2VocabItems(
  options: LoadContentOptions = {},
): Promise<V2VocabLite[]> {
  if (cachedCoreVocab && cachedCoreVocab.length > 0 && !options.fetchImpl && !options.bypassCache) {
    return cachedCoreVocab;
  }
  const fetchFn = options.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (fetchFn && import.meta.env.MODE !== 'test') {
    try {
      const res = await fetchFn(resolveAssetUrl('data/vocab/words.core.json', options.baseUrl));
      if (res.ok) {
        const raw = (await res.json()) as unknown;
        if (Array.isArray(raw) && raw.length > 0) {
          const parsed = raw.filter(
            (x): x is V2VocabLite =>
              Boolean(x) &&
              typeof x === 'object' &&
              typeof (x as V2VocabLite).id === 'string' &&
              typeof (x as V2VocabLite).headword === 'string',
          );
          if (parsed.length > 0) {
            if (!options.fetchImpl && !options.bypassCache) cachedCoreVocab = parsed;
            return parsed;
          }
        }
      }
    } catch {
      // Dự phòng sang words.json bên dưới
    }
  }
  try {
    const loaded = await loadContentArray(
      'data/vocab/words.json',
      VocabItemSchema,
      options,
    );
    if (loaded.length > 0) return loaded;
  } catch {
    // fallback dưới đây chỉ cho test
  }
  if (import.meta.env.MODE === 'test') {
    const { V2_FIXTURE_VOCAB } = await import('../../test/fixtures/v2v3_fixtures');
    return [...V2_FIXTURE_VOCAB];
  }
  return [];
}

/**
 * Tải collocations cho V2 từ `public/data/vocab/collocations.json`.
 * Không kéo `v2v3_fixtures` vào production bundle (X6).
 */
export async function loadV2Collocations(
  options: LoadContentOptions = {},
): Promise<CollocationItem[]> {
  try {
    const loaded = await loadContentArray(
      'data/vocab/collocations.json',
      CollocationItemSchema,
      options,
    );
    if (loaded.length > 0) return loaded;
  } catch {
    // fallback dưới đây chỉ cho test
  }
  if (import.meta.env.MODE === 'test') {
    const { V2_FIXTURE_COLLOCATIONS } = await import('../../test/fixtures/v2v3_fixtures');
    return [...V2_FIXTURE_COLLOCATIONS];
  }
  return [];
}

let currentAudio: HTMLAudioElement | null = null;

export async function playV2LearningAudio(
  relativePath?: string,
  onEnded?: () => void,
): Promise<boolean> {
  if (!relativePath || typeof Audio === 'undefined') {
    onEnded?.();
    return false;
  }
  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    const url = resolveAssetUrl(relativePath);
    const audio = new Audio(url);
    currentAudio = audio;
    audio.addEventListener('ended', () => onEnded?.());
    audio.addEventListener('error', () => onEnded?.());
    await audio.play();
    return true;
  } catch {
    onEnded?.();
    return false;
  }
}

export async function getV2Kv<T>(
  key: string,
  fallback: T,
  database: LexiconV3DB = db,
): Promise<T> {
  try {
    const row = await database.kv.get(key);
    if (row && row.value !== undefined) {
      return row.value as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function setV2Kv<T>(
  key: string,
  value: T,
  database: LexiconV3DB = db,
): Promise<void> {
  try {
    await database.kv.put({ key, value });
  } catch {
    // Bỏ qua lỗi IndexedDB ở môi trường hạn chế
  }
}

let cachedPrecisionDuels: PrecisionDuelItem[] | null = null;
let cachedRegisterTriples: RegisterTripleItem[] | null = null;

export async function loadV2PrecisionDuels(
  options: LoadContentOptions = {},
): Promise<PrecisionDuelItem[]> {
  if (cachedPrecisionDuels && cachedPrecisionDuels.length > 0 && !options.fetchImpl && !options.bypassCache) {
    return cachedPrecisionDuels;
  }
  try {
    const loaded = await loadContentArray(
      'data/vocab/v2_precision_duels.json',
      PrecisionDuelItemSchema,
      options,
    );
    if (loaded.length > 0) {
      if (!options.fetchImpl && !options.bypassCache) cachedPrecisionDuels = loaded;
      return loaded;
    }
  } catch {
    // Fallback nhẹ bên dưới nếu môi trường test không phục vụ static public/
  }
  return [];
}

export async function loadV2RegisterTriples(
  options: LoadContentOptions = {},
): Promise<RegisterTripleItem[]> {
  if (cachedRegisterTriples && cachedRegisterTriples.length > 0 && !options.fetchImpl && !options.bypassCache) {
    return cachedRegisterTriples;
  }
  try {
    const loaded = await loadContentArray(
      'data/vocab/v2_register_triples.json',
      RegisterTripleItemSchema,
      options,
    );
    if (loaded.length > 0) {
      if (!options.fetchImpl && !options.bypassCache) cachedRegisterTriples = loaded;
      return loaded;
    }
  } catch {
    // Fallback rỗng
  }
  return [];
}
