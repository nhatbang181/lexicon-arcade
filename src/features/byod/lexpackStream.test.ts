// @vitest-environment node
import 'fake-indexeddb/auto';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../../core/storage/db';
import { EXAM_PACK_KEY_PREFIX, listByodPacks } from './lexpackImporter';
import {
  getImportJob,
  importFileKey,
  importLexpackFile,
  listPendingImportJobs,
  rollbackImportJob,
} from './lexpackStream';

function ndjson(rows: unknown[]): string {
  return rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
}

function makePack(nShards: number, opts: { badAt?: number } = {}): string {
  const rows: unknown[] = [
    { t: 'header', format: 'lexpack-ndjson', id: 'cam-big', name: 'Cam Big', version: '2', provenanceTier: 'GOLD_CAMBRIDGE' },
    { t: 'exam', data: { id: 'cam18-t1', title: 'Cambridge 18 Test 1', provenanceTier: 'GOLD_CAMBRIDGE' } },
  ];
  for (let i = 0; i < nShards; i++) {
    rows.push(
      opts.badAt === i
        ? { t: 'shard' }
        : { t: 'shard', id: `lex-shard-${String(i).padStart(4, '0')}`, payload: [{ w: `word${i}` }] },
    );
  }
  return ndjson(rows);
}

function fileOf(content: string | Uint8Array, name = 'big.lexpack'): File {
  return new File([content as BlobPart], name, { lastModified: 1 });
}

describe('OPT-1 nhập .lexpack theo luồng', () => {
  let db: LexiconV3DB;
  beforeEach(() => {
    db = new LexiconV3DB(`StreamDB_${Math.random().toString(36).slice(2)}`);
  });
  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('nhập NDJSON theo lô 500, ghi đủ shard + bộ đề, xoá job khi xong', async () => {
    const file = fileOf(makePack(1_234));
    const progress: number[] = [];
    const res = await importLexpackFile(file, { database: db, onProgress: (n) => progress.push(n) });
    expect(res.mode).toBe('stream');
    expect(res.shardsImported).toBe(1_234);
    expect(res.examSetsImported).toBe(1);
    expect(res.entry.provenanceTier).toBe('GOLD_CAMBRIDGE');
    expect(progress).toEqual([500, 1000, 1236]);
    expect(await db.shardCache.get('lex-shard-1233')).toBeTruthy();
    expect(await db.shardCache.get(`${EXAM_PACK_KEY_PREFIX}cam18-t1`)).toBeTruthy();
    expect(await getImportJob(importFileKey(file), db)).toBeNull();
    expect((await listByodPacks(db))[0].packId).toBe('cam-big');
  });

  it('gzip cũng chạy theo luồng', async () => {
    const file = fileOf(gzipSync(Buffer.from(makePack(600))), 'big.lexpack');
    const res = await importLexpackFile(file, { database: db });
    expect(res.mode).toBe('stream');
    expect(res.shardsImported).toBe(600);
  });

  it('bị ngắt giữa chừng ⇒ chọn lại đúng tệp thì tiếp tục từ dòng đã ghi', async () => {
    const file = fileOf(makePack(1_500));
    let calls = 0;
    await expect(
      importLexpackFile(file, {
        database: db,
        onProgress: () => {
          calls++;
          if (calls === 2) throw new Error('tab bị kill');
        },
      }),
    ).rejects.toThrow('tab bị kill');
    const pending = await listPendingImportJobs(db);
    expect(pending).toHaveLength(1);
    expect(pending[0].rowsDone).toBe(1000);

    const res = await importLexpackFile(file, { database: db });
    expect(res.resumedFromRow).toBe(1000);
    expect(res.shardsImported).toBe(1_500);
    expect(await listPendingImportJobs(db)).toHaveLength(0);
  });

  it('dòng hỏng ⇒ rollback mọi khoá đã ghi', async () => {
    const file = fileOf(makePack(900, { badAt: 700 }));
    await expect(importLexpackFile(file, { database: db })).rejects.toThrow(/thiếu id/);
    expect(await db.shardCache.count()).toBe(0);
    expect(await getImportJob(importFileKey(file), db)).toBeNull();
    expect(await listByodPacks(db)).toEqual([]);
  });

  it('thiếu dung lượng ⇒ từ chối trước khi ghi', async () => {
    const file = fileOf(makePack(10));
    await expect(
      importLexpackFile(file, { database: db, estimate: async () => ({ usage: 0, quota: 100 }) }),
    ).rejects.toThrow(/Không đủ dung lượng/);
    expect(await db.shardCache.count()).toBe(0);
  });

  it('JSON một khối kiểu cũ vẫn nhập được', async () => {
    const legacy = JSON.stringify({
      id: 'old',
      examSets: [{ id: 'x1', title: 'Old set' }],
    });
    const res = await importLexpackFile(fileOf(legacy, 'old.json'), { database: db });
    expect(res.mode).toBe('legacy');
    expect(res.examSetsImported).toBe(1);
  });

  it('rollbackImportJob dọn job dở', async () => {
    const file = fileOf(makePack(800));
    await expect(
      importLexpackFile(file, {
        database: db,
        onProgress: () => {
          throw new Error('stop');
        },
      }),
    ).rejects.toThrow('stop');
    expect(await db.shardCache.count()).toBeGreaterThan(0);
    await rollbackImportJob(importFileKey(file), db);
    expect(await db.shardCache.count()).toBe(0);
  });

  it('rollback không xoá shard của gói đã nhập trước (cùng id)', async () => {
    await importLexpackFile(fileOf(makePack(5), 'a.lexpack'), { database: db });
    const bad = ndjson([
      { t: 'header', format: 'lexpack-ndjson', id: 'pack-b' },
      { t: 'shard', id: 'lex-shard-0000', payload: [{ w: 'b' }] },
      ...Array.from({ length: 600 }, (_, i) => ({ t: 'shard', id: `b-shard-${i}`, payload: [] })),
      { t: 'shard' },
    ]);
    await expect(importLexpackFile(fileOf(bad, 'b.lexpack'), { database: db })).rejects.toThrow(/thiếu id/);
    expect(await db.shardCache.get('lex-shard-0000')).toBeTruthy();
    expect(await db.shardCache.get('b-shard-0')).toBeUndefined();
  });
});
