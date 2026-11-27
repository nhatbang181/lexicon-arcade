// @vitest-environment node
import 'fake-indexeddb/auto';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../../core/storage/db';
import { LEX_INDEX_CACHE_ID, type ColumnarLexIndex } from '../../core/storage/shardLoader';
import {
  BYOD_PACKS_INDEX_KV_KEY,
  EXAM_PACK_KEY_PREFIX,
  importByodLexPack,
  listByodPacks,
  removeByodPack,
  syncFromPrivateVault,
} from './lexpackImporter';

function makeSampleIndex(): ColumnarLexIndex {
  return {
    version: '2.0',
    totalCount: 2,
    shardSize: 250,
    posLegend: ['n', 'v'],
    cefrLegend: ['B2', 'C1'],
    tagLegend: ['ielts', 'awl'],
    ids: ['lex:1', 'lex:2'],
    headwords: ['mitigate', 'resilience'],
    pos: [1, 0],
    cefr: [1, 1],
    tagsBitmask: [3, 1],
    shardIdx: [0, 0],
  };
}

describe('src/features/byod/lexpackImporter', () => {
  let testDb: LexiconV3DB;

  beforeEach(() => {
    testDb = new LexiconV3DB(`ByodTestDB_${Math.random().toString(36).slice(2)}`);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('imports a GOLD_CAMBRIDGE .lexpack JSON with examSets into db.shardCache exam-pack:* and byod_packs_index', async () => {
    const pack = {
      id: 'cambridge-20-vol1',
      name: 'Cambridge IELTS 20 · Test 1',
      version: '2026.1',
      provenanceTier: 'GOLD_CAMBRIDGE',
      examSets: [
        {
          id: 'cam20-t1',
          title: 'Cambridge 20 · Academic Test 1',
          provenanceTier: 'GOLD_CAMBRIDGE',
          skill: 'LR',
          passages: [{ id: 'p1', title: 'Urban Canopy Cooling' }],
        },
      ],
    };

    const res = await importByodLexPack(JSON.stringify(pack), {
      fileName: 'cam20-t1.lexpack',
      database: testDb,
      now: 1_760_000_000_000,
    });

    expect(res.examSetsImported).toBe(1);
    expect(res.entry.packId).toBe('cambridge-20-vol1');
    expect(res.entry.provenanceTier).toBe('GOLD_CAMBRIDGE');

    // Hard contract with X1 Exam Room: db.shardCache id = `exam-pack:${set.id}`, domain = 'lexpack'
    const cachedExam = await testDb.shardCache.get(`${EXAM_PACK_KEY_PREFIX}cam20-t1`);
    expect(cachedExam).toBeDefined();
    expect(cachedExam?.domain).toBe('lexpack');
    expect((cachedExam?.payload as { provenanceTier: string; title: string }).provenanceTier).toBe(
      'GOLD_CAMBRIDGE',
    );

    const indexRow = await testDb.kv.get(BYOD_PACKS_INDEX_KV_KEY);
    expect(Array.isArray(indexRow?.value)).toBe(true);
    const packs = await listByodPacks(testDb);
    expect(packs).toHaveLength(1);
    expect(packs[0].examSetIds).toEqual(['cam20-t1']);
  });

  it('decompresses gzipped .lexpack / .json.gz bundles containing index, shards, and examSets', async () => {
    const bundle = {
      id: 'full-vault-pack',
      name: 'Gói Từ vựng + Đề chuẩn',
      index: makeSampleIndex(),
      shards: {
        'lex-shard-000': [
          { id: 'lex:1', headword: 'mitigate', pos: 'v', cefr: 'C1', meaningVi: 'giảm nhẹ', shardId: 'lex-shard-000' },
        ],
      },
      examSets: [
        {
          id: 'cam19-t2',
          title: 'Cambridge 19 · Test 2',
          provenanceTier: 'GOLD_CAMBRIDGE',
        },
      ],
    };

    const gzBytes = new Uint8Array(gzipSync(Buffer.from(JSON.stringify(bundle), 'utf-8')));
    const res = await importByodLexPack(gzBytes, {
      fileName: 'full-vault-pack.json.gz',
      database: testDb,
    });

    expect(res.indexCount).toBe(2);
    expect(res.shardsImported).toBe(1);
    expect(res.examSetsImported).toBe(1);

    const cachedIdx = await testDb.shardCache.get(LEX_INDEX_CACHE_ID);
    const cachedShard = await testDb.shardCache.get('lex-shard-000');
    const cachedExam = await testDb.shardCache.get('exam-pack:cam19-t2');
    expect(cachedIdx?.domain).toBe('index');
    expect(cachedShard?.domain).toBe('lex');
    expect(cachedExam?.domain).toBe('lexpack');
  });

  it('rejects empty or malformed .lexpack payloads cleanly without polluting IndexedDB', async () => {
    await expect(
      importByodLexPack(JSON.stringify({ version: '1.0' }), { database: testDb }),
    ).rejects.toThrow(/rỗng/i);

    await expect(
      importByodLexPack('{not valid json', { database: testDb }),
    ).rejects.toThrow(/JSON/i);

    expect(await testDb.shardCache.count()).toBe(0);
    expect(await listByodPacks(testDb)).toHaveLength(0);
  });

  it('removes a BYOD pack and deletes its exam-pack:* and shard entries cleanly', async () => {
    const pack = {
      id: 'removable-pack',
      name: 'Gói Tạm',
      shards: { 'reading-shard-001': [{ id: 'r1' }] },
      examSets: [{ id: 'temp-exam-1', title: 'Đề tạm 1', provenanceTier: 'GOLD_CAMBRIDGE' }],
    };

    await importByodLexPack(JSON.stringify(pack), { database: testDb });
    expect(await testDb.shardCache.get('exam-pack:temp-exam-1')).toBeDefined();
    expect(await testDb.shardCache.get('reading-shard-001')).toBeDefined();

    const removed = await removeByodPack('removable-pack', testDb);
    expect(removed.removedKeys).toBe(2);
    expect(await testDb.shardCache.get('exam-pack:temp-exam-1')).toBeUndefined();
    expect(await testDb.shardCache.get('reading-shard-001')).toBeUndefined();
    expect(await listByodPacks(testDb)).toHaveLength(0);
  });

  it('handles missing /vault/shard-manifest.json (R2 not configured) politely without throwing', async () => {
    const res404 = await syncFromPrivateVault({
      database: testDb,
      fetcher: (async () => ({
        ok: false,
        status: 404,
        headers: new Headers(),
        text: async () => 'Not Found',
      })) as unknown as typeof fetch,
    });
    expect(res404.ok).toBe(false);
    expect(res404.status).toBe('not_configured');
    expect(res404.messageVi).toContain('/vault');

    const resHtml = await syncFromPrivateVault({
      database: testDb,
      fetcher: (async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/html' }),
        text: async () => '<!doctype html><html></html>',
      })) as unknown as typeof fetch,
    });
    expect(resHtml.ok).toBe(false);
    expect(resHtml.status).toBe('not_configured');
  });
});
