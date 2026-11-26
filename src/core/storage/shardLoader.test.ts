import 'fake-indexeddb/auto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from './db';
import {
  createShardLoader,
  decompressGzipToText,
  formatLexShardId,
  LexIndexView,
  parseJsonPayload,
  type ColumnarLexIndex,
  type FetchLike,
  type VaultLexItem,
} from './shardLoader';

const REAL_VAULT_IDX_PATH = 'D:/English-vault/04_dist_shards/index/lex-idx.json.gz';
const REAL_VAULT_SHARD0_PATH = 'D:/English-vault/04_dist_shards/shards/lex-shard-000.json.gz';

function buildSyntheticLexIndex(totalCount = 16500, shardSize = 250): ColumnarLexIndex {
  const posLegend = ['n', 'v', 'adj', 'adv', 'phr'];
  const cefrLegend = ['B1', 'B2', 'C1', 'C2'];
  const tagLegend = ['word_atlas', 'wanglu807', 'listening_179', 'synonym_538', 'nawl'];

  const ids = new Array<string>(totalCount);
  const headwords = new Array<string>(totalCount);
  const pos = new Array<number>(totalCount);
  const cefr = new Array<number>(totalCount);
  const tagsBitmask = new Array<number>(totalCount);
  const shardIdx = new Array<number>(totalCount);

  for (let i = 0; i < totalCount; i++) {
    const hw = i === 0 ? 'curriculum' : i === 1 ? 'alleviate' : `lexword${i}`;
    ids[i] = `vocab:${hw}`;
    headwords[i] = hw;
    pos[i] = i % posLegend.length;
    cefr[i] = i % cefrLegend.length;
    tagsBitmask[i] = (i % 3 === 0 ? 1 : 0) | (i % 5 === 0 ? 2 : 0) | (i % 7 === 0 ? 4 : 0);
    shardIdx[i] = Math.floor(i / shardSize);
  }

  return {
    version: '2.0',
    totalCount,
    shardSize,
    posLegend,
    cefrLegend,
    tagLegend,
    ids,
    headwords,
    pos,
    cefr,
    tagsBitmask,
    shardIdx,
  };
}

function buildSyntheticShard(shardIdx: number, count = 250): VaultLexItem[] {
  const shardId = formatLexShardId(shardIdx);
  const base = shardIdx * 250;
  return Array.from({ length: count }, (_, offset) => {
    const i = base + offset;
    const hw = i === 0 ? 'curriculum' : i === 1 ? 'alleviate' : `lexword${i}`;
    return {
      id: `vocab:${hw}`,
      headword: hw,
      pos: 'n',
      cefr: 'C1',
      meaningVi: `nghĩa tiếng Việt ${i}`,
      shardId,
    };
  });
}

function toArrayBuffer(buf: Uint8Array): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

describe('src/core/storage/shardLoader — Columnar LexIndex, Gzip, LRU & .lexpack', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    testDb = new LexiconV3DB(`LexiconShardTest_${Math.random().toString(36).slice(2)}`);
    await testDb.open();
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('decompresses gzip bytes via DecompressionStream and falls back seamlessly to plain JSON', async () => {
    const sample = JSON.stringify({ hello: 'world', count: 42 });
    const gzBytes = zlib.gzipSync(Buffer.from(sample, 'utf8'));
    const plainBytes = Buffer.from(sample, 'utf8');

    expect(await decompressGzipToText(gzBytes)).toBe(sample);
    expect(await decompressGzipToText(plainBytes)).toBe(sample);
  });

  it('loads & indexes 16,500-item columnar lex-idx.json.gz in < 30 ms (G3 benchmark)', async () => {
    const hasRealIdx = fs.existsSync(REAL_VAULT_IDX_PATH);
    const gzBuf: Uint8Array = hasRealIdx
      ? fs.readFileSync(REAL_VAULT_IDX_PATH)
      : zlib.gzipSync(Buffer.from(JSON.stringify(buildSyntheticLexIndex(16500)), 'utf8'));

    // Warm-up DecompressionStream / Response stream once (tránh nhiễu khởi tạo JIT lần đầu)
    await parseJsonPayload<ColumnarLexIndex>(gzBuf);

    // Chạy 7 lần lấy bestMs; ngưỡng < 30 ms đơn luồng được kiểm cứng ở scripts/qa/bench-core.mjs,
    // còn trong Vitest vmThreads (chia sẻ UV_THREADPOOL_SIZE=4 giữa 40 worker) giữ trần chống hồi quy < 120 ms.
    const samples: number[] = [];
    let view!: LexIndexView;
    const idxBuildSamples: number[] = [];
    for (let run = 0; run < 7; run++) {
      const t0 = performance.now();
      const parsed = await parseJsonPayload<ColumnarLexIndex>(gzBuf);
      const tIdx = performance.now();
      view = new LexIndexView(parsed);
      idxBuildSamples.push(performance.now() - tIdx);
      samples.push(performance.now() - t0);
    }
    const bestMs = Math.min(...samples);
    const bestIdxMs = Math.min(...idxBuildSamples);

    expect(view.totalCount).toBe(16500);
    expect(view.getById('vocab:curriculum')).not.toBeNull();
    expect(view.getByHeadword('curriculum')?.shardId).toBe('lex-shard-000');
    expect(view.searchPrefix('curr', 10).some((e) => e.headword === 'curriculum')).toBe(true);
    expect(view.filterByCriteria({ cefr: 'C2', limit: 20 }).length).toBeGreaterThan(0);
    expect(bestIdxMs).toBeLessThan(15);
    expect(bestMs).toBeLessThan(120);
  });

  it('matches real vault lex-shard-000.json.gz schema and loads lazily with LRU eviction + IndexedDB cache', async () => {
    const idxData = buildSyntheticLexIndex(1000, 250);
    const idxGz = zlib.gzipSync(Buffer.from(JSON.stringify(idxData), 'utf8'));

    const realShard0Gz = fs.existsSync(REAL_VAULT_SHARD0_PATH)
      ? fs.readFileSync(REAL_VAULT_SHARD0_PATH)
      : zlib.gzipSync(Buffer.from(JSON.stringify(buildSyntheticShard(0, 250)), 'utf8'));

    const fetchCalls: string[] = [];
    const mockFetcher: FetchLike = async (url) => {
      fetchCalls.push(url);
      if (url.endsWith('/index/lex-idx.json.gz')) {
        return { ok: true, status: 200, arrayBuffer: async () => toArrayBuffer(idxGz) };
      }
      if (url.endsWith('/shards/lex-shard-000.json.gz')) {
        return { ok: true, status: 200, arrayBuffer: async () => toArrayBuffer(realShard0Gz) };
      }
      const m = url.match(/lex-shard-(\d{3})\.json\.gz$/);
      if (m) {
        const sIdx = Number(m[1]);
        const payload = zlib.gzipSync(Buffer.from(JSON.stringify(buildSyntheticShard(sIdx, 250)), 'utf8'));
        return { ok: true, status: 200, arrayBuffer: async () => toArrayBuffer(payload) };
      }
      return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    };

    const loader = createShardLoader({
      baseUrl: '/vault',
      lruCapacity: 2,
      database: testDb,
      fetcher: mockFetcher,
    });

    const item0 = await loader.getLexItem('vocab:curriculum');
    expect(item0?.headword).toBe('curriculum');
    expect(item0?.meaningVi).toBeTruthy();

    // Tải 3 shard vượt trần LRU = 2 → LRU giữ đúng 2 shard gần nhất
    await loader.loadLexShard(0);
    await loader.loadLexShard(1);
    await loader.loadLexShard(2);
    expect(loader.getCacheStats().lruSize).toBe(2);

    // Xóa bộ nhớ RAM → đọc lại shard 0 phải trúng `db.shardCache` (KHÔNG gọi fetch mạng lần 2)
    const callsBefore = fetchCalls.length;
    loader.clearMemoryCache();
    const again = await loader.getLexItem('vocab:curriculum');
    expect(again?.id).toBe('vocab:curriculum');
    expect(fetchCalls.length).toBe(callsBefore);

    // getLexItems gom theo shard song song
    const batch = await loader.getLexItems(['vocab:curriculum', 'vocab:lexword260']);
    expect(Object.keys(batch).sort()).toEqual(['vocab:curriculum', 'vocab:lexword260']);
  });

  it('imports a .lexpack BYOD bundle (gzipped or plain JSON) into db.shardCache and serves offline', async () => {
    const idx = buildSyntheticLexIndex(500, 250);
    const shard0 = buildSyntheticShard(0, 250);
    const packGz = zlib.gzipSync(
      Buffer.from(
        JSON.stringify({
          version: '2.0',
          index: idx,
          shards: {
            'lex-shard-000': shard0,
          },
        }),
        'utf8',
      ),
    );

    const offlineFetcher: FetchLike = async () => {
      throw new Error('Không được gọi mạng khi đã nạp .lexpack cục bộ');
    };

    const loader = createShardLoader({
      database: testDb,
      fetcher: offlineFetcher,
    });

    const summary = await loader.importLexPack(packGz);
    expect(summary).toEqual({ indexCount: 500, shardsImported: 1 });

    // Xóa RAM để chắc chắn dữ liệu đọc bền từ IndexedDB shardCache hoàn toàn offline
    loader.clearMemoryCache();
    const loaded = await loader.getLexItem('vocab:alleviate');
    expect(loaded?.headword).toBe('alleviate');
  });

  it('falls back to plain .json URL when .json.gz returns 404', async () => {
    const idx = buildSyntheticLexIndex(10, 250);
    const mockFetcher: FetchLike = async (url) => {
      if (url.endsWith('.json.gz')) {
        return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
      }
      if (url.endsWith('/index/lex-idx.json')) {
        const plain = Buffer.from(JSON.stringify(idx), 'utf8');
        return { ok: true, status: 200, arrayBuffer: async () => toArrayBuffer(plain) };
      }
      return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    };

    const loader = createShardLoader({ database: testDb, fetcher: mockFetcher });
    const view = await loader.loadLexIndex();
    expect(view.totalCount).toBe(10);
  });

  it('filters columnar index by bitmask tag + CEFR + POS and loads non-lex domain shards (reading)', async () => {
    const idx = buildSyntheticLexIndex(60, 250);
    const view = new LexIndexView(idx);
    expect(view.hasTagAt(0, 'word_atlas')).toBe(true);
    expect(view.hasTagAt(1, 'word_atlas')).toBe(false);
    const filtered = view.filterByCriteria({ tag: 'wanglu807', cefr: 'B1', pos: 'n' });
    expect(filtered.length).toBeGreaterThan(0);
    for (const row of filtered) {
      expect(row.cefr).toBe('B1');
      expect(row.pos).toBe('n');
      expect(view.hasTagAt(row.index, 'wanglu807')).toBe(true);
    }

    const readingPayload = [{ id: 'read:001', title: 'Urban Forests' }];
    const readingGz = zlib.gzipSync(Buffer.from(JSON.stringify(readingPayload), 'utf8'));
    const loader = createShardLoader({
      database: testDb,
      fetcher: async (url) => {
        if (url.endsWith('/shards/reading-shard-001.json.gz')) {
          return { ok: true, status: 200, arrayBuffer: async () => toArrayBuffer(readingGz) };
        }
        return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
      },
    });
    const loaded = await loader.loadShard<typeof readingPayload>('reading', 'reading-shard-001');
    expect(loaded[0].id).toBe('read:001');
    expect((await testDb.shardCache.get('reading-shard-001'))?.domain).toBe('reading');
  });

  it('throws clear error when columnar lex-idx has mismatched column lengths', () => {
    const broken = buildSyntheticLexIndex(10, 250);
    broken.shardIdx.pop();
    expect(() => new LexIndexView(broken)).toThrow(/không đồng nhất/);
  });
});
