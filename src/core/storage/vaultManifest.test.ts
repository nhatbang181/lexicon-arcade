// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from './db';
import { createShardLoader } from './shardLoader';
import { pruneByManifest, versionedPath, type VaultManifestV2 } from './vaultManifest';

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);

function manifest(sha: string): VaultManifestV2 {
  return {
    version: '2.0',
    shards: [{ shardId: 'lex-shard-000', file: 'shards/lex-shard-000.json.gz', sha256: sha }],
  };
}

describe('OPT-4 phiên bản theo hash + dọn theo manifest', () => {
  let db: LexiconV3DB;
  beforeEach(() => {
    db = new LexiconV3DB(`ManDB_${Math.random().toString(36).slice(2)}`);
  });
  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('versionedPath gắn ?v=sha12', () => {
    expect(versionedPath('shards/x.json.gz', SHA_A)).toBe(`shards/x.json.gz?v=${'a'.repeat(12)}`);
    expect(versionedPath('shards/x.json.gz')).toBe('shards/x.json.gz');
  });

  it('loader tải URL có ?v=, bản IDB lệch sha bị tải lại', async () => {
    const urls: string[] = [];
    let version = 'old';
    const fetcher = async (url: string) => {
      urls.push(url);
      const body = new TextEncoder().encode(JSON.stringify([{ id: version }]));
      return { ok: true, status: 200, arrayBuffer: async () => body.buffer as ArrayBuffer };
    };
    const loader = createShardLoader({ database: db, fetcher });
    loader.useManifest(manifest(SHA_A));
    expect(await loader.loadShard('lex', 'lex-shard-000')).toEqual([{ id: 'old' }]);
    expect(urls[0]).toBe(`/vault/shards/lex-shard-000.json.gz?v=${'a'.repeat(12)}`);
    expect((await db.shardCache.get('lex-shard-000'))?.sha256).toBe(SHA_A);

    version = 'new';
    loader.useManifest(manifest(SHA_B));
    expect(await loader.loadShard('lex', 'lex-shard-000')).toEqual([{ id: 'new' }]);
    expect(urls[1]).toContain(`?v=${'b'.repeat(12)}`);
  });

  it('pruneByManifest xoá bản lệch sha + mồ côi, giữ gói BYOD', async () => {
    await db.shardCache.bulkPut([
      { id: 'lex-shard-000', domain: 'lex', payload: [], sha256: SHA_B, updatedAt: 1 },
      { id: 'lex-shard-099', domain: 'lex', payload: [], sha256: SHA_A, updatedAt: 1 },
      { id: 'lex-shard-500', domain: 'lex', payload: [], updatedAt: 1 },
      { id: 'exam-pack:cam18', domain: 'lexpack', payload: {}, updatedAt: 1 },
    ]);
    await db.kv.put({ key: 'byod_packs_index', value: [{ packId: 'p', shardIds: ['lex-shard-500'] }] });
    const res = await pruneByManifest(manifest(SHA_A), db, null);
    expect(res.idbDeleted.sort()).toEqual(['lex-shard-000', 'lex-shard-099']);
    expect(await db.shardCache.get('lex-shard-500')).toBeTruthy();
    expect(await db.shardCache.get('exam-pack:cam18')).toBeTruthy();
  });

  it('pruneByManifest giữ khoá của job nhập dở', async () => {
    await db.shardCache.put({ id: 'lex-shard-000', domain: 'lex', payload: [], updatedAt: 1 });
    await db.kv.put({
      key: 'byod_import_job:x|1|1',
      value: { status: 'running', writtenKeys: ['lex-shard-000'] },
    });
    const res = await pruneByManifest(manifest(SHA_A), db, null);
    expect(res.idbDeleted).toEqual([]);
    expect(await db.shardCache.get('lex-shard-000')).toBeTruthy();
  });
});
