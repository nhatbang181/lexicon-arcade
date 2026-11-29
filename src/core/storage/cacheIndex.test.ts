import { beforeEach, describe, expect, it } from 'vitest';
import {
  CACHE_INDEX_KV_KEY,
  flushCacheIndex,
  freeUpStorage,
  readCacheIndex,
  recordCacheChange,
  summarizeTiers,
} from './cacheIndex';

function memKv() {
  const m = new Map<string, unknown>();
  return {
    get: async (key: string) => (m.has(key) ? { key, value: m.get(key) } : undefined),
    put: async (row: { key: string; value: unknown }) => {
      m.set(row.key, row.value);
    },
    m,
  };
}

function memCaches(names: string[]) {
  const live = new Set(names);
  return {
    delete: async (n: string) => live.delete(n),
    live,
  } as unknown as CacheStorage & { live: Set<string> };
}

describe('OPT-8 sổ dung lượng theo tầng', () => {
  let kv: ReturnType<typeof memKv>;
  beforeEach(() => {
    kv = memKv();
  });

  it('cộng bytes lúc put, trừ khi delete, ghi đè không đếm trùng', async () => {
    recordCacheChange('lexicon-audio', '/audio/a.mp3', 1000);
    recordCacheChange('lexicon-audio', '/audio/b.mp3', 500);
    recordCacheChange('lexicon-audio', '/audio/a.mp3', 1200);
    recordCacheChange('lexicon-vault-audio', '/vault/x.m4a', 9000);
    recordCacheChange('lexicon-audio', '/audio/b.mp3', null);
    await flushCacheIndex(kv);
    const tiers = summarizeTiers(await readCacheIndex(kv));
    expect(tiers.find((t) => t.id === 'core-audio')).toMatchObject({ bytes: 1200, count: 1 });
    expect(tiers.find((t) => t.id === 'vault-audio')).toMatchObject({ bytes: 9000, count: 1 });
  });

  it('Giải phóng theo thứ tự, không đụng gói riêng & dữ liệu lõi', async () => {
    kv.m.set(CACHE_INDEX_KV_KEY, {
      'lexicon-audio': { bytes: 100, count: 1, urls: { a: 100 } },
      'lexicon-vocab-media': { bytes: 50, count: 1, urls: { b: 50 } },
      'lexicon-vault-audio': { bytes: 9000, count: 1, urls: { c: 9000 } },
      'lexicon-data': { bytes: 70, count: 1, urls: { d: 70 } },
    });
    const storage = memCaches(['lexicon-audio', 'lexicon-vocab-media', 'lexicon-vault-audio', 'lexicon-data']);
    const res = await freeUpStorage(120, storage, kv);
    expect(res.clearedTiers).toEqual(['core-audio', 'vocab-media']);
    expect(res.freedBytes).toBe(150);
    expect(storage.live.has('lexicon-vault-audio')).toBe(true);
    expect(storage.live.has('lexicon-data')).toBe(true);
  });
});
