/**
 * OPT-4 (`nang-cap-max/22` §2.1, §8): phiên bản dữ liệu vault theo hash.
 *
 * Tên tệp shard do builder vault (`D:\English-vault\00_scripts`) giữ cố định; phiên bản nằm ở `sha256`
 * trong `shard-manifest.json`. Client gắn `?v=<sha12>` vào URL ⇒ khoá cache đổi khi nội dung đổi
 * (tương đương tên có hash), và dọn cache theo manifest để không giữ bản cũ / mồ côi.
 * Manifest đi đường NetworkFirst 3 s (route Workbox `lexicon-manifest`).
 */
import { z } from 'zod';
import type { LexiconV3DB } from './db';

export const VAULT_MANIFEST_PATH = 'shard-manifest.json';
export const VAULT_SHARD_CACHE_NAME = 'lexicon-vault-shards';
export const BYOD_PACKS_KV_KEY = 'byod_packs_index';

const FileRefSchema = z.object({
  file: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/i),
});

export const VaultManifestV2Schema = z.object({
  version: z.string().default('2.0'),
  generatedAt: z.string().optional(),
  index: FileRefSchema.passthrough().optional(),
  shards: z
    .array(FileRefSchema.extend({ shardId: z.string().min(1) }).passthrough())
    .default([]),
});

export type VaultManifestV2 = z.infer<typeof VaultManifestV2Schema>;

export interface ManifestLookup {
  /** sha256 theo id (`lex-idx`, `lex-shard-000`, ...). */
  shaById: Map<string, string>;
  /** URL tương đối theo id. */
  fileById: Map<string, string>;
}

export function buildManifestLookup(manifest: VaultManifestV2, indexId = 'lex-idx'): ManifestLookup {
  const shaById = new Map<string, string>();
  const fileById = new Map<string, string>();
  if (manifest.index) {
    shaById.set(indexId, manifest.index.sha256.toLowerCase());
    fileById.set(indexId, manifest.index.file);
  }
  for (const s of manifest.shards) {
    shaById.set(s.shardId, s.sha256.toLowerCase());
    fileById.set(s.shardId, s.file);
  }
  return { shaById, fileById };
}

/** `shards/lex-shard-000.json.gz` + sha ⇒ `shards/lex-shard-000.json.gz?v=55907ac832fd`. */
export function versionedPath(file: string, sha256?: string): string {
  if (!sha256) return file;
  return `${file}${file.includes('?') ? '&' : '?'}v=${sha256.slice(0, 12).toLowerCase()}`;
}

export async function fetchVaultManifest(
  fetcher: (url: string) => Promise<{ ok: boolean; text(): Promise<string> }>,
  baseUrl = '/vault',
): Promise<VaultManifestV2 | null> {
  try {
    const res = await fetcher(`${baseUrl.replace(/\/+$/, '')}/${VAULT_MANIFEST_PATH}`);
    if (!res.ok) return null;
    const text = await res.text();
    if (text.trimStart().startsWith('<')) return null;
    const parsed = VaultManifestV2Schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

interface CacheStorageLite {
  open(name: string): Promise<{
    keys(): Promise<readonly Request[]>;
    delete(req: Request | string): Promise<boolean>;
  }>;
}

export interface PruneResult {
  idbDeleted: string[];
  cacheDeleted: number;
}

/**
 * Dọn theo manifest:
 * - IndexedDB `shardCache`: xoá bản ghi vault (không thuộc gói BYOD, không phải `exam-pack:*`/`lexpack`)
 *   khi thiếu sha, sha lệch manifest, hoặc id không còn trong manifest mà cùng domain đã có trong manifest.
 * - Cache Storage `lexicon-vault-shards`: xoá URL có `?v=` khác bản hiện hành, và URL không có `?v=`.
 */
export async function pruneByManifest(
  manifest: VaultManifestV2,
  database: LexiconV3DB,
  cacheStorage: CacheStorageLite | null = typeof caches !== 'undefined' ? caches : null,
): Promise<PruneResult> {
  const lookup = buildManifestLookup(manifest);
  const managedDomains = new Set<string>();
  for (const id of lookup.shaById.keys()) {
    managedDomains.add(id === 'lex-idx' ? 'index' : id.split('-shard-')[0]);
  }

  const byodRow = await database.kv.get(BYOD_PACKS_KV_KEY);
  const byodIds = new Set<string>();
  if (Array.isArray(byodRow?.value)) {
    for (const p of byodRow.value as Array<{ shardIds?: string[]; indexCount?: number }>) {
      for (const id of p.shardIds ?? []) byodIds.add(id);
      if ((p.indexCount ?? 0) > 0) byodIds.add('lex-idx');
    }
  }

  // Job nhập dở (`byod_import_job:*`, OPT-1) chưa vào danh mục gói: giữ mọi khoá đã ghi để tiếp tục được.
  const jobs = await database.kv.where('key').startsWith('byod_import_job:').toArray();
  for (const row of jobs) {
    const job = row.value as { status?: string; writtenKeys?: string[] } | undefined;
    if (job?.status === 'running') for (const k of job.writtenKeys ?? []) byodIds.add(k);
  }

  const idbDeleted: string[] = [];
  const records = await database.shardCache.toArray();
  for (const r of records) {
    if (byodIds.has(r.id) || r.domain === 'lexpack' || r.id.startsWith('exam-pack:')) continue;
    const want = lookup.shaById.get(r.id);
    if (want) {
      if (!r.sha256 || r.sha256.toLowerCase() !== want) idbDeleted.push(r.id);
    } else if (managedDomains.has(r.domain)) {
      idbDeleted.push(r.id); // mồ côi: domain do manifest quản lý mà id đã bị bỏ
    }
  }
  if (idbDeleted.length > 0) await database.shardCache.bulkDelete(idbDeleted);

  let cacheDeleted = 0;
  if (cacheStorage) {
    try {
      const cache = await cacheStorage.open(VAULT_SHARD_CACHE_NAME);
      const current = new Set<string>();
      for (const [id, file] of lookup.fileById) {
        current.add(versionedPath(file, lookup.shaById.get(id)));
      }
      for (const req of await cache.keys()) {
        const url = new URL(req.url);
        const rel = url.pathname.replace(/^.*?\/vault\//, '') + url.search;
        const managed = [...lookup.fileById.values()].some((f) => url.pathname.endsWith(`/${f}`));
        if (managed && !current.has(rel)) {
          await cache.delete(req);
          cacheDeleted++;
        }
      }
    } catch {
      // CacheStorage bị chặn: bỏ qua
    }
  }
  return { idbDeleted, cacheDeleted };
}
