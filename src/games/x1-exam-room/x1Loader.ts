import { z } from 'zod';
import {
  ExamTestSchema,
  ListeningEpisodeSchema,
  ReadingPassageSchema,
  WritingTask1PromptSchema,
  WritingTask2PromptSchema,
  type ListeningEpisode,
  type ReadingPassage,
  type WritingTask1Prompt,
  type WritingTask2Prompt,
} from '../../core/content/schemas';
import { loadContent, loadContentArray, type LoadContentOptions } from '../../core/content/loaders';
import type { SourceProvenanceTier } from '../../core/band/estimator';
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';

export const BUILTIN_EXAM_TESTS_PATH = 'data/exam/tests.json';
export const BYOD_EXAM_PACK_PREFIX = 'exam-pack:';

export interface X1WritingPromptLite {
  id: string;
  taskType: 'task1' | 'task2';
  prompt: string;
  title?: string;
  task1Full?: WritingTask1Prompt;
  task2Full?: WritingTask2Prompt;
}

export interface X1ExamSetMeta {
  id: string;
  title: string;
  source: 'builtin' | 'byod';
  provenanceTier: SourceProvenanceTier;
  descriptionVi?: string;
  listeningIds: string[];
  readingIds: string[];
  embeddedListening?: ListeningEpisode[];
  embeddedReading?: ReadingPassage[];
  embeddedWritingTask1?: X1WritingPromptLite;
  embeddedWritingTask2?: X1WritingPromptLite;
  hasListening: boolean;
  hasReading: boolean;
  hasWriting: boolean;
}

export interface X1LoadedExamContent {
  meta: X1ExamSetMeta;
  listeningEpisodes: ListeningEpisode[];
  readingPassages: ReadingPassage[];
  writingTask1: X1WritingPromptLite | null;
  writingTask2: X1WritingPromptLite | null;
}

const ByodWritingPromptSchema = z.object({
  id: z.string().min(1).optional(),
  prompt: z.string().min(1),
  title: z.string().optional(),
});

const ByodExamPackPayloadSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  provenanceTier: z.enum(['GOLD_CAMBRIDGE', 'VERIFIED_OPEN', 'BYOD']).default('VERIFIED_OPEN'),
  descriptionVi: z.string().optional(),
  listening: z.array(z.union([z.string().min(1), ListeningEpisodeSchema])).optional(),
  reading: z.array(z.union([z.string().min(1), ReadingPassageSchema])).optional(),
  writingTask1: z.union([WritingTask1PromptSchema, ByodWritingPromptSchema]).optional(),
  writingTask2: z.union([WritingTask2PromptSchema, ByodWritingPromptSchema]).optional(),
});

export function listeningIdToPath(id: string): string {
  const slug = id.replace(/^lep:/, '');
  return `data/listening/episodes/${slug}.json`;
}

export function readingIdToPath(id: string): string {
  const slug = id.replace(/^rp:/, '');
  return `data/reading/passages/${slug}.json`;
}

function normalizeByodWriting(
  raw: z.infer<typeof WritingTask1PromptSchema> | z.infer<typeof ByodWritingPromptSchema> | undefined,
  taskType: 'task1' | 'task2',
  fallbackId: string,
): X1WritingPromptLite | undefined {
  if (!raw) return undefined;
  const fullT1 = taskType === 'task1' ? WritingTask1PromptSchema.safeParse(raw) : null;
  if (fullT1?.success) {
    return {
      id: fullT1.data.id,
      taskType: 'task1',
      prompt: fullT1.data.prompt,
      title: fullT1.data.chart?.title ?? fullT1.data.table?.title ?? fullT1.data.process?.title,
      task1Full: fullT1.data,
    };
  }
  const fullT2 = taskType === 'task2' ? WritingTask2PromptSchema.safeParse(raw) : null;
  if (fullT2?.success) {
    return {
      id: fullT2.data.id,
      taskType: 'task2',
      prompt: fullT2.data.prompt,
      task2Full: fullT2.data,
    };
  }
  return {
    id: raw.id ?? fallbackId,
    taskType,
    prompt: raw.prompt,
    title: 'title' in raw ? raw.title : undefined,
  };
}

/**
 * Load personal BYOD `.lexpack` exam sets stored in `db.shardCache`
 * (`domain === 'lexpack'` and `id.startsWith('exam-pack:')`).
 */
export async function loadByodExamSets(
  database: LexiconV3DB = defaultDb,
): Promise<X1ExamSetMeta[]> {
  try {
    const rows = await database.shardCache.where('domain').equals('lexpack').toArray();
    const sets: X1ExamSetMeta[] = [];

    for (const row of rows) {
      if (!row.id.startsWith(BYOD_EXAM_PACK_PREFIX)) continue;
      const parsed = ByodExamPackPayloadSchema.safeParse(row.payload);
      if (!parsed.success) continue;

      const data = parsed.data;
      const listeningIds: string[] = [];
      const embeddedListening: ListeningEpisode[] = [];
      for (const item of data.listening ?? []) {
        if (typeof item === 'string') {
          listeningIds.push(item);
        } else {
          listeningIds.push(item.id);
          embeddedListening.push(item);
        }
      }

      const readingIds: string[] = [];
      const embeddedReading: ReadingPassage[] = [];
      for (const item of data.reading ?? []) {
        if (typeof item === 'string') {
          readingIds.push(item);
        } else {
          readingIds.push(item.id);
          embeddedReading.push(item);
        }
      }

      const w1 = normalizeByodWriting(data.writingTask1, 'task1', `${data.id}:w1`);
      const w2 = normalizeByodWriting(data.writingTask2, 'task2', `${data.id}:w2`);

      sets.push({
        id: data.id,
        title: data.title,
        source: 'byod',
        provenanceTier: data.provenanceTier,
        descriptionVi: data.descriptionVi,
        listeningIds,
        readingIds,
        embeddedListening: embeddedListening.length > 0 ? embeddedListening : undefined,
        embeddedReading: embeddedReading.length > 0 ? embeddedReading : undefined,
        embeddedWritingTask1: w1,
        embeddedWritingTask2: w2,
        hasListening: listeningIds.length > 0,
        hasReading: readingIds.length > 0,
        hasWriting: Boolean(w1 || w2),
      });
    }

    return sets;
  } catch {
    return [];
  }
}

/**
 * Load all available X1 exam sets:
 * - Built-in reserved tests from `public/data/exam/tests.json` (`VERIFIED_OPEN`)
 * - Personal BYOD `.lexpack` packs from `db.shardCache` (`GOLD_CAMBRIDGE` | `VERIFIED_OPEN`)
 */
export async function loadAllExamSets(options: {
  database?: LexiconV3DB;
  loadOptions?: LoadContentOptions;
} = {}): Promise<X1ExamSetMeta[]> {
  const database = options.database ?? defaultDb;
  const loadOptions = options.loadOptions ?? {};

  const [builtinResult, byodSets] = await Promise.all([
    loadContentArray(BUILTIN_EXAM_TESTS_PATH, ExamTestSchema, loadOptions).catch(() => []),
    loadByodExamSets(database),
  ]);

  const builtinSets: X1ExamSetMeta[] = builtinResult.map((t) => ({
    id: t.id,
    title: t.title,
    source: 'builtin',
    provenanceTier: 'VERIFIED_OPEN',
    descriptionVi: 'Listening 4 phần (40 câu) · Reading 3 bài đọc (40+ câu) · Đề dành riêng cho phòng thi.',
    listeningIds: [...t.listening],
    readingIds: [...t.reading],
    hasListening: t.listening.length > 0,
    hasReading: t.reading.length > 0,
    hasWriting: true,
  }));

  // Show GOLD_CAMBRIDGE BYOD packs first so official mock candidates stand out clearly
  const goldByod = byodSets.filter((s) => s.provenanceTier === 'GOLD_CAMBRIDGE');
  const otherByod = byodSets.filter((s) => s.provenanceTier !== 'GOLD_CAMBRIDGE');
  return [...goldByod, ...builtinSets, ...otherByod];
}

async function loadOptionalBuiltinWriting(
  setId: string,
  loadOptions: LoadContentOptions,
): Promise<{ task1: X1WritingPromptLite | null; task2: X1WritingPromptLite | null }> {
  const idx = setId.endsWith('002') ? 1 : 0;
  const task1Path = idx === 1 ? 'data/writing/task1/w1_002.json' : 'data/writing/task1/w1_001.json';

  const [t1, t2List] = await Promise.all([
    loadContent(task1Path, WritingTask1PromptSchema, loadOptions).catch(() => null),
    loadContentArray('data/writing/task2_prompts.json', WritingTask2PromptSchema, loadOptions).catch(
      () => [],
    ),
  ]);

  const task1: X1WritingPromptLite | null = t1
    ? {
        id: t1.id,
        taskType: 'task1',
        prompt: t1.prompt,
        title: t1.chart?.title ?? t1.table?.title ?? t1.process?.title,
        task1Full: t1,
      }
    : null;

  const pickedT2 = t2List[idx] ?? t2List[0] ?? null;
  const task2: X1WritingPromptLite | null = pickedT2
    ? {
        id: pickedT2.id,
        taskType: 'task2',
        prompt: pickedT2.prompt,
        task2Full: pickedT2,
      }
    : null;

  return { task1, task2 };
}

/**
 * Load full listening episodes, reading passages, and optional writing prompts for an exam set.
 */
export async function loadExamSetContent(
  meta: X1ExamSetMeta,
  options: {
    includeListening?: boolean;
    includeReading?: boolean;
    includeWriting?: boolean;
    loadOptions?: LoadContentOptions;
  } = {},
): Promise<X1LoadedExamContent> {
  const {
    includeListening = true,
    includeReading = true,
    includeWriting = false,
    loadOptions = {},
  } = options;

  let listeningEpisodes: ListeningEpisode[] = [];
  if (includeListening) {
    if (meta.embeddedListening && meta.embeddedListening.length > 0) {
      listeningEpisodes = [...meta.embeddedListening];
    } else if (meta.listeningIds.length > 0) {
      listeningEpisodes = await Promise.all(
        meta.listeningIds.map((id) =>
          loadContent(listeningIdToPath(id), ListeningEpisodeSchema, loadOptions),
        ),
      );
    }
  }

  let readingPassages: ReadingPassage[] = [];
  if (includeReading) {
    if (meta.embeddedReading && meta.embeddedReading.length > 0) {
      readingPassages = [...meta.embeddedReading];
    } else if (meta.readingIds.length > 0) {
      readingPassages = await Promise.all(
        meta.readingIds.map((id) =>
          loadContent(readingIdToPath(id), ReadingPassageSchema, loadOptions),
        ),
      );
    }
  }

  let writingTask1: X1WritingPromptLite | null = meta.embeddedWritingTask1 ?? null;
  let writingTask2: X1WritingPromptLite | null = meta.embeddedWritingTask2 ?? null;
  if (includeWriting && (!writingTask1 || !writingTask2)) {
    const fallbackW = await loadOptionalBuiltinWriting(meta.id, loadOptions);
    writingTask1 = writingTask1 ?? fallbackW.task1;
    writingTask2 = writingTask2 ?? fallbackW.task2;
  }

  return {
    meta,
    listeningEpisodes,
    readingPassages,
    writingTask1,
    writingTask2,
  };
}
