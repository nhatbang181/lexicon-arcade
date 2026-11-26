import { z } from 'zod';
import {
  loadContentArray,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';
import {
  CEFRSchema,
  CollocationItemSchema,
  ParaphraseItemSchema,
  PosSchema,
  TopicSchema,
  VocabItemSchema,
  type CollocationItem,
  type ParaphraseItem,
  type VocabItem,
} from '../../core/content/schemas';
import { db, type LexiconV3DB } from '../../core/storage/db';

const VocabCoreEntrySchema = z.object({
  id: z
    .string()
    .min(7)
    .refine((v): v is `vocab:${string}` => v.startsWith('vocab:')),
  headword: z.string().min(1),
  pos: z.array(PosSchema).min(1),
  ipa: z.object({
    uk: z.string().min(1),
    us: z.string().min(1).optional(),
  }),
  meaningVi: z.string().min(1),
  level: z.number().optional(),
  cefr: CEFRSchema.optional(),
  topics: z.array(TopicSchema).min(1),
  audio: z.object({
    uk: z.string().min(1),
    us: z.string().min(1).optional(),
  }),
});

let cachedCoreVocab: VocabItem[] | null = null;

function hydrateCoreEntry(entry: z.infer<typeof VocabCoreEntrySchema>): VocabItem {
  return {
    id: entry.id,
    headword: entry.headword,
    pos: entry.pos,
    ipa: entry.ipa,
    meaningVi: entry.meaningVi,
    definitionEn: entry.meaningVi,
    examples: [
      { en: `Academic use of "${entry.headword}".`, vi: entry.meaningVi },
      { en: `Review "${entry.headword}" in context.`, vi: entry.meaningVi },
    ],
    collocationIds: [],
    register: 'formal',
    topics: entry.topics,
    lists: ['AWL1'],
    cefr: entry.cefr,
    audio: entry.audio,
    provenance: {
      createdBy: 'import',
      source: 'words.core.json',
      license: 'own',
      qa: { schema: 'pass' },
    },
  };
}

/**
 * Tải từ vựng ưu tiên `public/data/vocab/words.core.json` (nhẹ hơn ~5×),
 * dự phòng sang `public/data/vocab/words.json`.
 * Chỉ nạp `v2v3_fixtures` động trong DEV/test để Rollup production build sạch 100% (HANDOFF T2-A / SR-73).
 */
export async function loadVocabItems(
  options: LoadContentOptions = {},
): Promise<VocabItem[]> {
  let loaded: VocabItem[] = [];

  const canUseCache = !options.fetchImpl && !options.bypassCache;
  if (canUseCache && cachedCoreVocab && cachedCoreVocab.length > 0) {
    loaded = cachedCoreVocab;
  } else {
    const fetchFn =
      options.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    if (fetchFn) {
      try {
        const res = await fetchFn(resolveAssetUrl('data/vocab/words.core.json', options.baseUrl));
        if (res.ok) {
          const raw = (await res.json()) as unknown;
          if (Array.isArray(raw) && raw.length > 0) {
            const parsed: VocabItem[] = [];
            for (const item of raw) {
              const check = VocabCoreEntrySchema.safeParse(item);
              if (check.success) parsed.push(hydrateCoreEntry(check.data));
            }
            if (parsed.length > 0) {
              loaded = parsed;
              if (canUseCache) cachedCoreVocab = parsed;
            }
          }
        }
      } catch {
        // Fallback xuống words.json bên dưới
      }
    }

    if (loaded.length === 0) {
      try {
        loaded = await loadContentArray('data/vocab/words.json', VocabItemSchema, options);
      } catch {
        loaded = [];
      }
    }
  }

  if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
    if (loaded.length === 0) {
      const { V2_FIXTURE_VOCAB } = await import('../../test/fixtures/v2v3_fixtures');
      return [...V2_FIXTURE_VOCAB];
    }
    if (import.meta.env.MODE === 'test') {
      const { V2_FIXTURE_VOCAB } = await import('../../test/fixtures/v2v3_fixtures');
      const seen = new Set(loaded.map((w) => w.id));
      const merged = [...loaded];
      for (const fixture of V2_FIXTURE_VOCAB) {
        if (!seen.has(fixture.id)) merged.push(fixture);
      }
      return merged;
    }
  }

  return loaded;
}

/**
 * Tải collocations từ `public/data/vocab/collocations.json`.
 * Chỉ nạp `v2v3_fixtures` động trong DEV/test để tránh rò vào production bundle.
 */
export async function loadCollocations(
  options: LoadContentOptions = {},
): Promise<CollocationItem[]> {
  let loaded: CollocationItem[] = [];
  try {
    loaded = await loadContentArray(
      'data/vocab/collocations.json',
      CollocationItemSchema,
      options,
    );
  } catch {
    loaded = [];
  }

  if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
    if (loaded.length === 0) {
      const { V2_FIXTURE_COLLOCATIONS } = await import('../../test/fixtures/v2v3_fixtures');
      return [...V2_FIXTURE_COLLOCATIONS];
    }
    if (import.meta.env.MODE === 'test') {
      const { V2_FIXTURE_COLLOCATIONS } = await import('../../test/fixtures/v2v3_fixtures');
      const seen = new Set(loaded.map((c) => c.id));
      const merged = [...loaded];
      for (const fixture of V2_FIXTURE_COLLOCATIONS) {
        if (!seen.has(fixture.id)) merged.push(fixture);
      }
      return merged;
    }
  }

  return loaded;
}

/**
 * Tải paraphrases từ `public/data/vocab/paraphrases.json`.
 * Chỉ nạp `v2v3_fixtures` động trong DEV/test để tránh rò vào production bundle.
 */
export async function loadParaphrases(
  options: LoadContentOptions = {},
): Promise<ParaphraseItem[]> {
  let loaded: ParaphraseItem[] = [];
  try {
    loaded = await loadContentArray(
      'data/vocab/paraphrases.json',
      ParaphraseItemSchema,
      options,
    );
  } catch {
    loaded = [];
  }

  if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
    if (loaded.length < 12) {
      const { V3_FIXTURE_PARAPHRASES } = await import('../../test/fixtures/v2v3_fixtures');
      const seen = new Set(loaded.map((p) => p.id));
      const merged = [...loaded];
      for (const fixture of V3_FIXTURE_PARAPHRASES) {
        if (!seen.has(fixture.id)) merged.push(fixture);
      }
      return merged;
    }
  }

  return loaded;
}

/**
 * Phát audio học đã render offline (.mp3) qua HTMLAudioElement.
 * Tuân thủ AGENTS.md §3: không dùng speechSynthesis cho nội dung học.
 */
let currentAudio: HTMLAudioElement | null = null;

export async function playLearningAudio(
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
    audio.addEventListener('ended', () => {
      onEnded?.();
    });
    audio.addEventListener('error', () => {
      onEnded?.();
    });
    await audio.play();
    return true;
  } catch {
    onEnded?.();
    return false;
  }
}

export async function getGameKv<T>(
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

export async function setGameKv<T>(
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
