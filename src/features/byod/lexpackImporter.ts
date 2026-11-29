import { z } from 'zod';
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import {
  createShardLoader,
  decompressGzipToText,
  LEX_INDEX_CACHE_ID,
  type ColumnarLexIndex,
  type LexPackBundle,
} from '../../core/storage/shardLoader';

export const BYOD_PACKS_INDEX_KV_KEY = 'byod_packs_index';
export const EXAM_PACK_KEY_PREFIX = 'exam-pack:';
export const DEFAULT_VAULT_MANIFEST_URL = '/vault/shard-manifest.json';

export const ProvenanceTierSchema = z.enum(['GOLD_CAMBRIDGE', 'VERIFIED_OPEN', 'BYOD']);
export type ByodProvenanceTier = z.infer<typeof ProvenanceTierSchema>;

export const ColumnarLexIndexSchema = z
  .object({
    version: z.string().default('1'),
    totalCount: z.number().int().nonnegative(),
    shardSize: z.number().int().positive().default(250),
    posLegend: z.array(z.string()),
    cefrLegend: z.array(z.string()),
    tagLegend: z.array(z.string()),
    ids: z.array(z.string()),
    headwords: z.array(z.string()),
    pos: z.array(z.number()),
    cefr: z.array(z.number()),
    tagsBitmask: z.array(z.number()),
    shardIdx: z.array(z.number()),
  })
  .refine(
    (idx) => {
      const n = idx.ids.length;
      return (
        idx.headwords.length === n &&
        idx.pos.length === n &&
        idx.cefr.length === n &&
        idx.tagsBitmask.length === n &&
        idx.shardIdx.length === n
      );
    },
    { message: 'Chỉ mục từ vựng trong gói .lexpack không đồng nhất độ dài các cột.' },
  );

export const ByodExamSetSchema = z
  .object({
    id: z.string().min(1, 'Bộ đề thi thiếu mã id.'),
    title: z.string().min(1, 'Bộ đề thi thiếu tiêu đề.'),
    provenanceTier: ProvenanceTierSchema.default('BYOD'),
    skill: z.enum(['L', 'R', 'LR', 'full']).optional(),
    source: z.string().optional(),
    book: z.string().optional(),
    testNumber: z.number().int().positive().optional(),
  })
  .passthrough();

export type ByodExamSet = z.infer<typeof ByodExamSetSchema>;

export const LexPackPayloadSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    version: z.string().default('1.0'),
    description: z.string().optional(),
    provenanceTier: ProvenanceTierSchema.optional(),
    index: ColumnarLexIndexSchema.optional(),
    shards: z.record(z.string(), z.unknown()).optional(),
    examSets: z.array(ByodExamSetSchema).optional(),
  })
  .refine(
    (pack) => {
      const hasIndex = Boolean(pack.index);
      const hasShards = Boolean(pack.shards && Object.keys(pack.shards).length > 0);
      const hasExams = Boolean(pack.examSets && pack.examSets.length > 0);
      return hasIndex || hasShards || hasExams;
    },
    {
      message:
        'Gói .lexpack rỗng: cần có ít nhất 1 trong các trường index, shards hoặc examSets.',
    },
  );

export type LexPackPayload = z.infer<typeof LexPackPayloadSchema>;

export const ByodPackIndexEntrySchema = z.object({
  packId: z.string().min(1),
  name: z.string().min(1),
  fileName: z.string().default('custom.lexpack'),
  version: z.string().default('1.0'),
  provenanceTier: ProvenanceTierSchema.default('BYOD'),
  importedAt: z.number(),
  indexCount: z.number().int().nonnegative().default(0),
  shardIds: z.array(z.string()).default([]),
  examSetIds: z.array(z.string()).default([]),
  examSetTitles: z.array(z.string()).default([]),
});

export type ByodPackIndexEntry = z.infer<typeof ByodPackIndexEntrySchema>;

const ByodPackIndexListSchema = z.array(ByodPackIndexEntrySchema);

export interface ImportByodOptions {
  fileName?: string;
  database?: LexiconV3DB;
  now?: number;
}

export interface ImportByodResult {
  entry: ByodPackIndexEntry;
  indexCount: number;
  shardsImported: number;
  examSetsImported: number;
}

export function slugifyPackId(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/\.(lexpack|json\.gz|json|gz)$/i, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || `pack-${Date.now().toString(36)}`;
}

export async function listByodPacks(
  database: LexiconV3DB = defaultDb,
): Promise<ByodPackIndexEntry[]> {
  try {
    const row = await database.kv.get(BYOD_PACKS_INDEX_KV_KEY);
    const parsed = ByodPackIndexListSchema.safeParse(row?.value);
    if (!parsed.success) return [];
    return [...parsed.data].sort((a, b) => b.importedAt - a.importedAt);
  } catch {
    return [];
  }
}

export async function saveByodPacks(
  entries: ByodPackIndexEntry[],
  database: LexiconV3DB = defaultDb,
): Promise<void> {
  await database.kv.put({ key: BYOD_PACKS_INDEX_KV_KEY, value: entries });
}

/**
 * Nhập gói `.lexpack` / `.json` / `.json.gz` từ máy người dùng vào IndexedDB `db.shardCache`:
 * - Giải nén tự động qua `decompressGzipToText`.
 * - Kiểm tra hợp lệ bằng Zod.
 * - Lưu `index` & `shards` qua `ShardLoader.importLexPack`.
 * - Nếu gói có `examSets`: lưu từng bộ đề theo hợp đồng cứng `exam-pack:${set.id}` (`domain: 'lexpack'`)
 *   để Phòng thi X1 nạp trực tiếp, đồng thời cập nhật `db.kv['byod_packs_index']`.
 */
export async function importByodLexPack(
  input: string | Uint8Array | ArrayBuffer,
  options: ImportByodOptions = {},
): Promise<ImportByodResult> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const fileName = options.fileName ?? 'local.lexpack';

  let rawText: string;
  try {
    rawText =
      typeof input === 'string' ? input : await decompressGzipToText(input);
  } catch (err) {
    throw new Error(
      `Không giải nén được gói .lexpack: ${err instanceof Error ? err.message : 'Định dạng nén không hợp lệ.'}`,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new Error('Nội dung tệp không phải JSON hợp lệ.');
  }

  const checked = LexPackPayloadSchema.safeParse(parsedJson);
  if (!checked.success) {
    const firstIssue = checked.error.issues[0]?.message ?? 'Cấu trúc gói .lexpack không hợp lệ.';
    throw new Error(firstIssue);
  }

  const pack = checked.data;
  const loader = createShardLoader({ database });

  let indexCount = 0;
  let shardsImported = 0;
  const shardIds: string[] = [];

  if (pack.index || (pack.shards && Object.keys(pack.shards).length > 0)) {
    const bundle: LexPackBundle = {
      version: pack.version,
      index: pack.index as ColumnarLexIndex | undefined,
      shards: pack.shards,
    };
    const res = await loader.importLexPack(bundle);
    indexCount = res.indexCount;
    shardsImported = res.shardsImported;
    if (pack.shards) {
      shardIds.push(...Object.keys(pack.shards));
    }
  }

  const examSetIds: string[] = [];
  const examSetTitles: string[] = [];
  if (pack.examSets && pack.examSets.length > 0) {
    const examRecords = pack.examSets.map((set) => {
      examSetIds.push(set.id);
      examSetTitles.push(set.title);
      return {
        id: `${EXAM_PACK_KEY_PREFIX}${set.id}`,
        domain: 'lexpack',
        payload: set,
        updatedAt: now,
      };
    });
    await database.shardCache.bulkPut(examRecords);
  }

  const inferredTier: ByodProvenanceTier =
    pack.provenanceTier ??
    (pack.examSets?.some((s) => s.provenanceTier === 'GOLD_CAMBRIDGE')
      ? 'GOLD_CAMBRIDGE'
      : pack.examSets?.some((s) => s.provenanceTier === 'VERIFIED_OPEN')
        ? 'VERIFIED_OPEN'
        : 'BYOD');

  const packId = pack.id ? slugifyPackId(pack.id) : slugifyPackId(fileName);
  const name =
    pack.name ??
    (pack.examSets?.length === 1
      ? pack.examSets[0].title
      : fileName.replace(/\.(lexpack|json\.gz|json|gz)$/i, ''));

  const entry: ByodPackIndexEntry = {
    packId,
    name,
    fileName,
    version: pack.version,
    provenanceTier: inferredTier,
    importedAt: now,
    indexCount,
    shardIds,
    examSetIds,
    examSetTitles,
  };

  const existing = await listByodPacks(database);
  const nextList = [entry, ...existing.filter((p) => p.packId !== packId)];
  await saveByodPacks(nextList, database);

  return {
    entry,
    indexCount,
    shardsImported,
    examSetsImported: examSetIds.length,
  };
}

/**
 * Xoá một gói `.lexpack` đã nhập: dọn các bản ghi `exam-pack:*` và `shards` thuộc gói khỏi `db.shardCache`,
 * rồi cập nhật lại `db.kv['byod_packs_index']`.
 */
export async function removeByodPack(
  packId: string,
  database: LexiconV3DB = defaultDb,
): Promise<{ removedKeys: number }> {
  const existing = await listByodPacks(database);
  const target = existing.find((p) => p.packId === packId);
  if (!target) return { removedKeys: 0 };

  const remaining = existing.filter((p) => p.packId !== packId);
  const stillReferenced = new Set<string>();
  let anyOtherHasIndex = false;
  for (const p of remaining) {
    if (p.indexCount > 0) anyOtherHasIndex = true;
    for (const sid of p.shardIds) stillReferenced.add(sid);
    for (const eid of p.examSetIds) stillReferenced.add(`${EXAM_PACK_KEY_PREFIX}${eid}`);
  }

  const keysToDelete: string[] = [];
  for (const eid of target.examSetIds) {
    const key = `${EXAM_PACK_KEY_PREFIX}${eid}`;
    if (!stillReferenced.has(key)) keysToDelete.push(key);
  }
  for (const sid of target.shardIds) {
    if (!stillReferenced.has(sid)) keysToDelete.push(sid);
  }
  if (target.indexCount > 0 && !anyOtherHasIndex) {
    keysToDelete.push(LEX_INDEX_CACHE_ID);
  }

  if (keysToDelete.length > 0) {
    await database.shardCache.bulkDelete(keysToDelete);
  }
  await saveByodPacks(remaining, database);

  return { removedKeys: keysToDelete.length };
}

const VaultManifestSchema = z.object({
  version: z.string().default('1.0'),
  packs: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().optional(),
        url: z.string().min(1),
      }),
    )
    .optional(),
  shards: z.array(z.object({ id: z.string().min(1), url: z.string().min(1) })).optional(),
});

export interface VaultSyncResult {
  ok: boolean;
  status: 'synced' | 'not_configured' | 'empty';
  packsSynced: number;
  messageVi: string;
}

/**
 * Đồng bộ gói từ Kho Đám Mây Riêng (`/vault/shard-manifest.json` trên Cloudflare R2).
 * Nếu R2 chưa được cấu hình (404, trả HTML SPA, hoặc lỗi mạng), trả trạng thái lịch sự tiếng Việt và KHÔNG báo lỗi console.
 */
export async function syncFromPrivateVault(options: {
  manifestUrl?: string;
  database?: LexiconV3DB;
  fetcher?: typeof fetch;
} = {}): Promise<VaultSyncResult> {
  const manifestUrl = options.manifestUrl ?? DEFAULT_VAULT_MANIFEST_URL;
  const database = options.database ?? defaultDb;
  const fetcher = options.fetcher ?? (typeof fetch === 'function' ? fetch : null);

  if (!fetcher) {
    return {
      ok: false,
      status: 'not_configured',
      packsSynced: 0,
      messageVi:
        'Kho Đám Mây Riêng (/vault) chưa sẵn sàng trong môi trường này. Bạn vẫn có thể nhập gói .lexpack trực tiếp từ máy.',
    };
  }

  try {
    const res = await fetcher(manifestUrl);
    if (!res.ok) {
      return {
        ok: false,
        status: 'not_configured',
        packsSynced: 0,
        messageVi:
          'Kho Đám Mây Riêng (/vault) chưa được bật trên máy chủ hiện tại. Hãy chọn gói .lexpack từ máy hoặc bật kết nối lưu trữ riêng khi triển khai.',
      };
    }

    const contentType = res.headers?.get?.('content-type') ?? '';
    const text = await res.text();
    if (contentType.includes('text/html') || text.trimStart().startsWith('<')) {
      return {
        ok: false,
        status: 'not_configured',
        packsSynced: 0,
        messageVi:
          'Kho Đám Mây Riêng (/vault) chưa được gắn kho lưu trữ riêng. Bạn có thể nhập tệp .lexpack cục bộ ngay bên trên.',
      };
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(text);
    } catch {
      return {
        ok: false,
        status: 'not_configured',
        packsSynced: 0,
        messageVi: 'Tệp danh mục /vault/shard-manifest.json chưa đúng định dạng dữ liệu.',
      };
    }

    const parsed = VaultManifestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        status: 'not_configured',
        packsSynced: 0,
        messageVi: 'Danh mục Kho Đám Mây Riêng chưa có gói hợp lệ để đồng bộ.',
      };
    }

    const packList = parsed.data.packs ?? [];
    if (packList.length === 0) {
      return {
        ok: true,
        status: 'empty',
        packsSynced: 0,
        messageVi: 'Đã kết nối Kho Đám Mây Riêng, nhưng hiện chưa có gói .lexpack nào cần tải mới.',
      };
    }

    let synced = 0;
    for (const item of packList) {
      const packRes = await fetcher(item.url);
      if (!packRes.ok) continue;
      // OPT-1: gói vault đi qua bộ nhập theo luồng (Blob, không parse cả khối khi là NDJSON).
      const { importLexpackFile } = await import('./lexpackStream');
      const blob = await packRes.blob();
      const named = Object.assign(blob, { name: item.name ?? `${item.id}.lexpack` });
      await importLexpackFile(named, { database });
      synced += 1;
    }

    return {
      ok: true,
      status: 'synced',
      packsSynced: synced,
      messageVi:
        synced > 0
          ? `Đã đồng bộ thành công ${synced} gói dữ liệu từ Kho Đám Mây Riêng.`
          : 'Không tải được gói nào từ Kho Đám Mây Riêng.',
    };
  } catch {
    return {
      ok: false,
      status: 'not_configured',
      packsSynced: 0,
      messageVi:
        'Chưa kết nối được Kho Đám Mây Riêng (/vault). Bạn có thể nhập tệp .lexpack trực tiếp từ máy tính.',
    };
  }
}
