/**
 * OPT-1 (`nang-cap-max/22` §3.6): nhập `.lexpack` theo luồng.
 *
 * Định dạng luồng (NDJSON, có thể gzip): mỗi dòng một JSON.
 *   dòng 1:  {"t":"header","format":"lexpack-ndjson","id":"cam18","name":"...","version":"1","provenanceTier":"GOLD_CAMBRIDGE"}
 *   sau đó:  {"t":"index","data":<ColumnarLexIndex>}
 *            {"t":"shard","id":"lex-shard-000","domain":"lex","payload":...,"sha256":"..."}
 *            {"t":"exam","data":<ByodExamSet>}
 *
 * - Đọc theo lát `Blob.slice` 4 MB (file thường) hoặc `DecompressionStream` (gzip): không giữ cả file trong RAM.
 * - Ghi theo lô 500 dòng, mỗi lô một transaction kèm cập nhật job ⇒ bị kill giữa chừng thì lần sau chọn lại
 *   đúng tệp đó sẽ bỏ qua các dòng đã ghi và chạy tiếp.
 * - Kiểm quota trước khi chạy. Lỗi dữ liệu ⇒ rollback các khoá đã ghi.
 * - Gói JSON một khối kiểu cũ: ≤ 64 MB thì chuyển sang `importByodLexPack`, lớn hơn thì báo đổi sang NDJSON.
 */
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import { LEX_INDEX_CACHE_ID, isGzipBytes } from '../../core/storage/shardLoader';
import { withHeavyTask } from '../../core/diagnostics/cleanExit';
import { isQuotaExceededError } from '../../core/storage/quota';
import {
  ByodExamSetSchema,
  ColumnarLexIndexSchema,
  EXAM_PACK_KEY_PREFIX,
  ProvenanceTierSchema,
  importByodLexPack,
  listByodPacks,
  saveByodPacks,
  slugifyPackId,
  type ByodPackIndexEntry,
  type ByodProvenanceTier,
  type ImportByodResult,
} from './lexpackImporter';

export const IMPORT_JOB_KV_PREFIX = 'byod_import_job:';
export const IMPORT_BATCH_ROWS = 500;
export const SLICE_BYTES = 4 * 1024 * 1024;
export const LEGACY_MAX_BYTES = 64 * 1024 * 1024;
/** Hệ số phình khi lưu IndexedDB (gzip giải nén ra ~4×, JSON thường ~1.5×). */
const GZIP_EXPANSION = 4;
const PLAIN_EXPANSION = 1.5;

export interface ImportJob {
  fileKey: string;
  fileName: string;
  packId: string | null;
  rowsDone: number;
  writtenKeys: string[];
  status: 'running' | 'done';
  startedAt: number;
  updatedAt: number;
  header?: StreamHeader;
  indexCount: number;
  shardIds: string[];
  examSetIds: string[];
  examSetTitles: string[];
  examTiers: ByodProvenanceTier[];
}

interface StreamHeader {
  id?: string;
  name?: string;
  version?: string;
  provenanceTier?: ByodProvenanceTier;
}

export interface StreamImportOptions {
  database?: LexiconV3DB;
  now?: () => number;
  /** Báo tiến độ: số dòng đã ghi (kể cả phần tiếp tục). */
  onProgress?: (rowsDone: number) => void;
  /** Inject `navigator.storage.estimate` cho test. */
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
  batchRows?: number;
  /** Nghỉ giữa các lô (ms) để nhường luồng chính / tránh bug IDB iOS (`22` R8). */
  yieldMs?: number;
}

export interface StreamImportResult extends ImportByodResult {
  resumedFromRow: number;
  rowsTotal: number;
  mode: 'stream' | 'legacy';
}

export function importFileKey(file: Blob & { name?: string; lastModified?: number }): string {
  return `${file.name ?? 'blob'}|${file.size}|${file.lastModified ?? 0}`;
}

function jobKvKey(fileKey: string): string {
  return `${IMPORT_JOB_KV_PREFIX}${fileKey}`;
}

export async function getImportJob(
  fileKey: string,
  database: LexiconV3DB = defaultDb,
): Promise<ImportJob | null> {
  const row = await database.kv.get(jobKvKey(fileKey));
  return (row?.value as ImportJob | undefined) ?? null;
}

export async function listPendingImportJobs(
  database: LexiconV3DB = defaultDb,
): Promise<ImportJob[]> {
  const rows = await database.kv.where('key').startsWith(IMPORT_JOB_KV_PREFIX).toArray();
  return rows
    .map((r) => r.value as ImportJob)
    .filter((j) => j && j.status === 'running');
}

/** Huỷ job dở: xoá mọi khoá job đã ghi và xoá job. */
export async function rollbackImportJob(
  fileKey: string,
  database: LexiconV3DB = defaultDb,
): Promise<number> {
  const job = await getImportJob(fileKey, database);
  if (!job) return 0;
  // Không xoá khoá mà gói đã nhập khác còn dùng (cùng id shard / bộ đề).
  const referenced = new Set<string>();
  for (const p of await listByodPacks(database)) {
    for (const id of p.shardIds) referenced.add(id);
    for (const id of p.examSetIds) referenced.add(`${EXAM_PACK_KEY_PREFIX}${id}`);
    if (p.indexCount > 0) referenced.add(LEX_INDEX_CACHE_ID);
  }
  const toDelete = job.writtenKeys.filter((k) => !referenced.has(k));
  await database.transaction('rw', database.shardCache, database.kv, async () => {
    if (toDelete.length > 0) await database.shardCache.bulkDelete(toDelete);
    await database.kv.delete(jobKvKey(fileKey));
  });
  return toDelete.length;
}

async function checkQuota(
  fileSize: number,
  gzip: boolean,
  estimate?: StreamImportOptions['estimate'],
): Promise<void> {
  const est =
    estimate ??
    (typeof navigator !== 'undefined' && navigator.storage?.estimate
      ? () => navigator.storage.estimate()
      : null);
  if (!est) return;
  let usage = 0;
  let quota = 0;
  try {
    const r = await est();
    usage = r.usage ?? 0;
    quota = r.quota ?? 0;
  } catch {
    return;
  }
  if (quota <= 0) return;
  const need = Math.ceil(fileSize * (gzip ? GZIP_EXPANSION : PLAIN_EXPANSION));
  const free = quota - usage;
  if (free < need) {
    const mb = (n: number) => Math.round(n / (1024 * 1024));
    throw new Error(
      `Không đủ dung lượng để nhập gói: cần khoảng ${mb(need)} MB, máy còn ${mb(free)} MB. Hãy giải phóng bộ nhớ trong Cài đặt rồi thử lại.`,
    );
  }
}

async function readHead(blob: Blob, n: number): Promise<Uint8Array> {
  return new Uint8Array(await blob.slice(0, n).arrayBuffer());
}

/** Lặp các dòng văn bản của tệp mà không nạp cả tệp. */
async function* iterateLines(blob: Blob, gzip: boolean): AsyncGenerator<string> {
  const decoder = new TextDecoder('utf-8');
  let carry = '';
  const emit = function* (text: string): Generator<string> {
    carry += text;
    let nl = carry.indexOf('\n');
    while (nl !== -1) {
      const line = carry.slice(0, nl).replace(/\r$/, '');
      carry = carry.slice(nl + 1);
      if (line.trim()) yield line;
      nl = carry.indexOf('\n');
    }
  };

  if (gzip) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Trình duyệt chưa hỗ trợ giải nén gzip theo luồng. Hãy dùng tệp .lexpack chưa nén.');
    }
    const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      yield* emit(decoder.decode(value, { stream: true }));
    }
  } else {
    for (let offset = 0; offset < blob.size; offset += SLICE_BYTES) {
      const buf = await blob.slice(offset, offset + SLICE_BYTES).arrayBuffer();
      yield* emit(decoder.decode(new Uint8Array(buf), { stream: true }));
    }
  }
  yield* emit(decoder.decode());
  if (carry.trim()) yield carry;
}

interface ShardRecord {
  id: string;
  domain: string;
  payload: unknown;
  sha256?: string;
  updatedAt: number;
}

function inferDomain(id: string): string {
  const m = /^([a-z0-9]+)-shard-/i.exec(id);
  return m ? m[1].toLowerCase() : 'lexpack';
}

class RowError extends Error {}

function parseRow(
  line: string,
  rowNo: number,
  job: ImportJob,
  now: number,
): ShardRecord | null {
  let row: Record<string, unknown>;
  try {
    row = JSON.parse(line) as Record<string, unknown>;
  } catch {
    throw new RowError(`Dòng ${rowNo + 1} của gói không phải JSON hợp lệ.`);
  }
  switch (row.t) {
    case 'header':
      return null;
    case 'index': {
      const checked = ColumnarLexIndexSchema.safeParse(row.data);
      if (!checked.success) {
        throw new RowError(checked.error.issues[0]?.message ?? 'Chỉ mục từ vựng không hợp lệ.');
      }
      job.indexCount = checked.data.totalCount;
      return { id: LEX_INDEX_CACHE_ID, domain: 'index', payload: checked.data, updatedAt: now };
    }
    case 'shard': {
      const id = typeof row.id === 'string' ? row.id : '';
      if (!id || !('payload' in row)) {
        throw new RowError(`Dòng ${rowNo + 1}: mảnh dữ liệu thiếu id hoặc payload.`);
      }
      job.shardIds.push(id);
      return {
        id,
        domain: typeof row.domain === 'string' && row.domain ? row.domain : inferDomain(id),
        payload: row.payload,
        ...(typeof row.sha256 === 'string' ? { sha256: row.sha256 } : {}),
        updatedAt: now,
      };
    }
    case 'exam': {
      const checked = ByodExamSetSchema.safeParse(row.data);
      if (!checked.success) {
        throw new RowError(checked.error.issues[0]?.message ?? 'Bộ đề thi không hợp lệ.');
      }
      job.examSetIds.push(checked.data.id);
      job.examSetTitles.push(checked.data.title);
      job.examTiers.push(checked.data.provenanceTier);
      return {
        id: `${EXAM_PACK_KEY_PREFIX}${checked.data.id}`,
        domain: 'lexpack',
        payload: checked.data,
        updatedAt: now,
      };
    }
    default:
      throw new RowError(`Dòng ${rowNo + 1}: loại dòng "${String(row.t)}" không hỗ trợ.`);
  }
}

function parseHeader(line: string): StreamHeader | null {
  try {
    const row = JSON.parse(line) as Record<string, unknown>;
    if (row.t !== 'header' || row.format !== 'lexpack-ndjson') return null;
    const tier = ProvenanceTierSchema.safeParse(row.provenanceTier);
    return {
      ...(typeof row.id === 'string' ? { id: row.id } : {}),
      ...(typeof row.name === 'string' ? { name: row.name } : {}),
      ...(typeof row.version === 'string' ? { version: row.version } : {}),
      ...(tier.success ? { provenanceTier: tier.data } : {}),
    };
  } catch {
    return null;
  }
}

async function sniffFirstLine(blob: Blob, gzip: boolean): Promise<string | null> {
  for await (const line of iterateLines(gzip ? blob : blob.slice(0, Math.min(blob.size, 256 * 1024)), gzip)) {
    return line;
  }
  return null;
}

/**
 * Nhập tệp `.lexpack` từ `<input type=file>` (hoặc Blob tải về). Tự chọn luồng / kiểu cũ.
 */
export async function importLexpackFile(
  file: Blob & { name?: string; lastModified?: number },
  options: StreamImportOptions = {},
): Promise<StreamImportResult> {
  const database = options.database ?? defaultDb;
  const nowFn = options.now ?? (() => Date.now());
  const batchRows = Math.max(1, options.batchRows ?? IMPORT_BATCH_ROWS);
  const fileName = file.name ?? 'local.lexpack';
  const gzip = isGzipBytes(await readHead(file, 2));

  const firstLine = await sniffFirstLine(file, gzip);
  const header = firstLine ? parseHeader(firstLine) : null;

  if (!header) {
    if (file.size > LEGACY_MAX_BYTES) {
      throw new Error(
        'Gói JSON một khối lớn hơn 64 MB dễ làm tràn bộ nhớ trên iPhone. Hãy xuất lại gói ở định dạng NDJSON (lexpack-ndjson).',
      );
    }
    await checkQuota(file.size, gzip, options.estimate);
    const res = await withHeavyTask('import', async () =>
      importByodLexPack(await file.arrayBuffer(), { fileName, database, now: nowFn() }),
    );
    return { ...res, resumedFromRow: 0, rowsTotal: 0, mode: 'legacy' };
  }

  const fileKey = importFileKey(file);
  const existing = await getImportJob(fileKey, database);
  const resuming = existing?.status === 'running';
  if (!resuming) await checkQuota(file.size, gzip, options.estimate);

  const job: ImportJob = resuming
    ? existing
    : {
        fileKey,
        fileName,
        packId: null,
        rowsDone: 0,
        writtenKeys: [],
        status: 'running',
        startedAt: nowFn(),
        updatedAt: nowFn(),
        header,
        indexCount: 0,
        shardIds: [],
        examSetIds: [],
        examSetTitles: [],
        examTiers: [],
      };
  const resumedFromRow = resuming ? job.rowsDone : 0;

  return withHeavyTask('import', async () => {
    const pending: ShardRecord[] = [];
    const written = new Set(job.writtenKeys);
    let rowNo = 0;
    let rowsSinceFlush = 0;

    const flush = async () => {
      job.updatedAt = nowFn();
      const keys = pending.map((r) => r.id);
      for (const k of keys) {
        if (!written.has(k)) {
          written.add(k);
          job.writtenKeys.push(k);
        }
      }
      await database.transaction('rw', database.shardCache, database.kv, async () => {
        if (pending.length > 0) await database.shardCache.bulkPut(pending);
        await database.kv.put({ key: jobKvKey(fileKey), value: job });
      });
      pending.length = 0;
      rowsSinceFlush = 0;
      options.onProgress?.(job.rowsDone);
      if (options.yieldMs !== undefined) {
        await new Promise((r) => setTimeout(r, options.yieldMs));
      }
    };

    try {
      if (!resuming) await database.kv.put({ key: jobKvKey(fileKey), value: job });
      for await (const line of iterateLines(file, gzip)) {
        if (rowNo < job.rowsDone) {
          rowNo++;
          continue;
        }
        const rec = parseRow(line, rowNo, job, nowFn());
        if (rec) pending.push(rec);
        rowNo++;
        job.rowsDone = rowNo;
        rowsSinceFlush++;
        if (rowsSinceFlush >= batchRows) await flush();
      }
      if (rowsSinceFlush > 0 || pending.length > 0) await flush();
    } catch (err) {
      if (err instanceof RowError) {
        await rollbackImportJob(fileKey, database);
      }
      if (isQuotaExceededError(err)) {
        throw new Error(
          `Hết dung lượng khi đang nhập (đã ghi ${job.rowsDone.toLocaleString('vi-VN')} dòng). Giải phóng bộ nhớ trong Cài đặt rồi chọn lại đúng tệp này để nhập tiếp, hoặc bấm Huỷ ở mục nhập dở.`,
        );
      }
      throw err;
    }

    const hdr = job.header ?? {};
    const tier: ByodProvenanceTier =
      hdr.provenanceTier ??
      (job.examTiers.includes('GOLD_CAMBRIDGE')
        ? 'GOLD_CAMBRIDGE'
        : job.examTiers.includes('VERIFIED_OPEN')
          ? 'VERIFIED_OPEN'
          : 'BYOD');
    const packId = hdr.id ? slugifyPackId(hdr.id) : slugifyPackId(fileName);
    const entry: ByodPackIndexEntry = {
      packId,
      name:
        hdr.name ??
        (job.examSetTitles.length === 1
          ? job.examSetTitles[0]
          : fileName.replace(/\.(lexpack|json\.gz|json|gz|ndjson)$/i, '')),
      fileName,
      version: hdr.version ?? '1.0',
      provenanceTier: tier,
      importedAt: nowFn(),
      indexCount: job.indexCount,
      shardIds: [...new Set(job.shardIds)],
      examSetIds: [...new Set(job.examSetIds)],
      examSetTitles: [...new Set(job.examSetTitles)],
    };

    const list = await listByodPacks(database);
    await database.transaction('rw', database.kv, async () => {
      await saveByodPacks([entry, ...list.filter((p) => p.packId !== packId)], database);
      await database.kv.delete(jobKvKey(fileKey));
    });

    return {
      entry,
      indexCount: job.indexCount,
      shardsImported: entry.shardIds.length,
      examSetsImported: entry.examSetIds.length,
      resumedFromRow,
      rowsTotal: rowNo,
      mode: 'stream' as const,
    };
  });
}
