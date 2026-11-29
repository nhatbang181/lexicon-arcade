import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_CACHE_MAX_BYTES,
  AUDIO_CACHE_NAME,
  VAULT_AUDIO_CACHE_NAME,
  audioCacheNameFor,
  clearWarmAudioStateForTest,
  configureCrossOriginAudio,
  getWarmAudioCacheStats,
  warmAudio,
  type CacheLike,
  type CacheStorageLike,
} from './warmAudio';

function makeMockResponse(options: {
  status?: number;
  type?: ResponseType;
  redirected?: boolean;
  contentType?: string;
  sizeBytes?: number;
}): Response {
  const status = options.status ?? 200;
  const sizeBytes = options.sizeBytes ?? 1024;
  const bodyBuf = new Uint8Array(sizeBytes).buffer;
  const headers = new Map<string, string>();
  if (options.contentType !== undefined) {
    headers.set('content-type', options.contentType);
  }
  if (sizeBytes >= 0) {
    headers.set('content-length', String(sizeBytes));
  }

  const res = {
    status,
    ok: status >= 200 && status < 300,
    type: options.type ?? 'basic',
    redirected: options.redirected ?? false,
    headers: {
      get: (k: string) => headers.get(k.toLowerCase()) ?? null,
    },
    arrayBuffer: async () => bodyBuf,
    clone: () => res,
  };
  return res as unknown as Response;
}

function createMemoryCacheStorage(): {
  storage: CacheStorageLike;
  stores: Map<string, Map<string, Response>>;
} {
  const stores = new Map<string, Map<string, Response>>();

  const getStore = (name: string) => {
    let s = stores.get(name);
    if (!s) {
      s = new Map<string, Response>();
      stores.set(name, s);
    }
    return s;
  };

  const storage: CacheStorageLike = {
    async open(cacheName: string): Promise<CacheLike> {
      const store = getStore(cacheName);
      return {
        async match(req: string | Request) {
          const url = typeof req === 'string' ? req : req.url;
          return store.get(url);
        },
        async put(req: string | Request, response: Response) {
          const url = typeof req === 'string' ? req : req.url;
          store.set(url, response);
        },
        async delete(req: string | Request) {
          const url = typeof req === 'string' ? req : req.url;
          return store.delete(url);
        },
        async keys() {
          return Array.from(store.keys()).map((url) => ({ url }) as Request);
        },
      };
    },
  };

  return { storage, stores };
}

describe('warmAudio (B2, B5, INV-DISK-01)', () => {
  beforeEach(() => {
    clearWarmAudioStateForTest();
  });

  it('fetches full 200 OK audio without Range header and caches in lexicon-audio', async () => {
    const { storage, stores } = createMemoryCacheStorage();
    const fetchSpy = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      // Must NOT send Range header (B2)
      const headers = new Headers(init?.headers);
      expect(headers.has('range')).toBe(false);
      return makeMockResponse({
        status: 200,
        contentType: 'audio/mpeg',
        sizeBytes: 2048,
      });
    }) as unknown as typeof fetch;

    const res = await warmAudio('audio/listening/p1_001.mp3', {
      baseUrl: '/',
      fetchImpl: fetchSpy,
      cacheStorage: storage,
    });

    expect(res.warmed).toEqual(['/audio/listening/p1_001.mp3']);
    expect(res.skipped).toEqual([]);
    expect(res.failed).toEqual([]);
    expect(res.totalBytes).toBe(2048);
    expect(stores.get(AUDIO_CACHE_NAME)?.has('/audio/listening/p1_001.mp3')).toBe(true);
    expect(AUDIO_CACHE_MAX_BYTES).toBe(400 * 1024 * 1024);
  });

  it('rejects 206 Partial Content, opaque status 0, redirected, and text/html SPA fallback (B2 & B5)', async () => {
    const { storage, stores } = createMemoryCacheStorage();
    const fetchImpl = (async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.includes('partial')) {
        return makeMockResponse({ status: 206, contentType: 'audio/mpeg' });
      }
      if (s.includes('opaque')) {
        return makeMockResponse({ status: 0, type: 'opaque', contentType: 'audio/mpeg' });
      }
      if (s.includes('redir')) {
        return makeMockResponse({ status: 200, redirected: true, contentType: 'audio/mpeg' });
      }
      if (s.includes('html')) {
        return makeMockResponse({ status: 200, contentType: 'text/html; charset=utf-8' });
      }
      return makeMockResponse({ status: 404, contentType: 'audio/mpeg' });
    }) as typeof fetch;

    const res = await warmAudio(
      ['/a/partial.mp3', '/a/opaque.mp3', '/a/redir.mp3', '/a/html.mp3', '/a/missing.mp3'],
      { fetchImpl, cacheStorage: storage },
    );

    expect(res.warmed).toEqual([]);
    expect(res.skipped).toEqual([
      { url: '/a/partial.mp3', reason: 'partial_206' },
      { url: '/a/opaque.mp3', reason: 'opaque_response' },
      { url: '/a/redir.mp3', reason: 'redirected_response' },
      { url: '/a/html.mp3', reason: 'html_fallback' },
      { url: '/a/missing.mp3', reason: 'non_200_status' },
    ]);
    expect(stores.get(AUDIO_CACHE_NAME)?.size ?? 0).toBe(0);
  });

  it('deduplicates concurrent in-flight requests and skips network when already cached', async () => {
    const { storage } = createMemoryCacheStorage();
    let fetchCount = 0;
    const fetchImpl = (async () => {
      fetchCount += 1;
      await new Promise((r) => setTimeout(r, 15));
      return makeMockResponse({ status: 200, contentType: 'audio/mpeg', sizeBytes: 512 });
    }) as typeof fetch;

    const [r1, r2] = await Promise.all([
      warmAudio('/audio/listening/p1_001.mp3', { fetchImpl, cacheStorage: storage }),
      warmAudio('/audio/listening/p1_001.mp3', { fetchImpl, cacheStorage: storage }),
    ]);

    expect(fetchCount).toBe(1);
    expect(r1.warmed).toEqual(['/audio/listening/p1_001.mp3']);
    expect(r2.warmed).toEqual(['/audio/listening/p1_001.mp3']);

    // Second wave hits cache with 0 network calls
    const r3 = await warmAudio('/audio/listening/p1_001.mp3', {
      fetchImpl,
      cacheStorage: storage,
    });
    expect(fetchCount).toBe(1);
    expect(r3.alreadyCached).toEqual(['/audio/listening/p1_001.mp3']);
  });

  it('evicts least-recently-used entries to keep total cache <= maxBytes (INV-DISK-01)', async () => {
    const { storage, stores } = createMemoryCacheStorage();
    let clock = 1000;
    const now = () => (clock += 100);

    const fetchImpl = (async () =>
      makeMockResponse({ status: 200, contentType: 'audio/mpeg', sizeBytes: 1000 })) as typeof fetch;

    // Warm A (t=1100), B (t=1200) -> 2000 bytes <= 2500
    await warmAudio('/audio/a.mp3', { fetchImpl, cacheStorage: storage, maxBytes: 2500, now });
    await warmAudio('/audio/b.mp3', { fetchImpl, cacheStorage: storage, maxBytes: 2500, now });

    // Touch A so B becomes the oldest LRU entry
    await warmAudio('/audio/a.mp3', { fetchImpl, cacheStorage: storage, maxBytes: 2500, now });

    // Warm C -> 3000 > 2500 -> B must be evicted, A and C remain
    const resC = await warmAudio('/audio/c.mp3', {
      fetchImpl,
      cacheStorage: storage,
      maxBytes: 2500,
      now,
    });

    expect(resC.evictedUrls).toEqual(['/audio/b.mp3']);
    expect(resC.totalBytes).toBe(2000);
    const cacheMap = stores.get(AUDIO_CACHE_NAME)!;
    expect(cacheMap.has('/audio/a.mp3')).toBe(true);
    expect(cacheMap.has('/audio/b.mp3')).toBe(false);
    expect(cacheMap.has('/audio/c.mp3')).toBe(true);

    const stats = getWarmAudioCacheStats();
    expect(stats.entryCount).toBe(2);
    expect(stats.totalBytes).toBe(2000);
  });

  it('sets crossOrigin="anonymous" cleanly for HTTP/relative audio URLs', () => {
    const audioEl: { crossOrigin?: string | null } = { crossOrigin: null };
    configureCrossOriginAudio(audioEl, '/audio/listening/p1_001.mp3');
    expect(audioEl.crossOrigin).toBe('anonymous');

    const blobEl: { crossOrigin?: string | null } = { crossOrigin: null };
    configureCrossOriginAudio(blobEl, 'blob:https://example.com/123');
    expect(blobEl.crossOrigin).toBeNull();
  });
});

describe('OPT-5: tách cache audio lõi / vault', () => {
  beforeEach(() => {
    clearWarmAudioStateForTest();
  });

  it('chọn cache theo đường dẫn', () => {
    expect(audioCacheNameFor('/audio/listening/a.mp3')).toBe(AUDIO_CACHE_NAME);
    expect(audioCacheNameFor('/vault/cam18/t1.m4a')).toBe(VAULT_AUDIO_CACHE_NAME);
    expect(audioCacheNameFor('https://x.test/vault/a.m4a?v=1')).toBe(VAULT_AUDIO_CACHE_NAME);
  });

  it('nạp 2 000 file vault không đẩy audio lõi ra khỏi cache lõi', async () => {
    const { storage, stores } = createMemoryCacheStorage();
    const fetchImpl = (async () =>
      makeMockResponse({ status: 200, contentType: 'audio/mpeg', sizeBytes: 1000 })) as unknown as typeof fetch;

    await warmAudio(['/audio/core/a.mp3', '/audio/core/b.mp3'], {
      fetchImpl,
      cacheStorage: storage,
      maxBytes: 5000,
    });
    const vaultUrls = Array.from({ length: 2000 }, (_, i) => `/vault/pack/${i}.m4a`);
    const res = await warmAudio(vaultUrls, { fetchImpl, cacheStorage: storage, maxBytes: 5000 });

    expect(res.warmed).toHaveLength(2000);
    expect(res.evictedUrls).toEqual([]);
    expect(stores.get(VAULT_AUDIO_CACHE_NAME)?.size).toBe(2000);
    expect(stores.get(AUDIO_CACHE_NAME)?.has('/audio/core/a.mp3')).toBe(true);
    expect(stores.get(AUDIO_CACHE_NAME)?.has('/audio/core/b.mp3')).toBe(true);
    expect(stores.get(AUDIO_CACHE_NAME)?.size).toBe(2);
  });
});
