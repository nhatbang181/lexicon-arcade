import { describe, expect, it } from 'vitest';
import {
  onRequest,
  parseRangeHeader,
  resolveContentType,
  sanitizeVaultKey,
  type VaultR2Bucket,
  type VaultR2Object,
  type VaultR2Range,
} from '../../../functions/vault/[[path]]';

function createMockBucket(files: Record<string, Uint8Array>): VaultR2Bucket {
  const makeObj = (key: string, data: Uint8Array, range?: VaultR2Range): VaultR2Object => {
    let slice = data;
    if (range) {
      if (typeof range.suffix === 'number') {
        const start = Math.max(0, data.byteLength - range.suffix);
        slice = data.slice(start);
      } else if (typeof range.offset === 'number') {
        const start = Math.min(range.offset, data.byteLength);
        const end =
          typeof range.length === 'number'
            ? Math.min(start + range.length, data.byteLength)
            : data.byteLength;
        slice = data.slice(start, end);
      }
    }
    return {
      key,
      size: data.byteLength,
      httpEtag: `"etag-${key}"`,
      body: slice,
      range,
    };
  };

  return {
    async get(key, options) {
      const data = files[key];
      if (!data) return null;
      return makeObj(key, data, options?.range);
    },
    async head(key) {
      const data = files[key];
      if (!data) return null;
      return {
        key,
        size: data.byteLength,
        httpEtag: `"etag-${key}"`,
      };
    },
  };
}

describe('functions/vault/[[path]].ts — R2 same-origin proxy', () => {
  const enc = new TextEncoder();
  const sampleAudio = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const sampleGz = new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0xaa, 0xbb]);
  const sampleJson = enc.encode('{"version":"1.0","packs":[]}');

  const bucket = createMockBucket({
    'shard-manifest.json': sampleJson,
    'shards/lex-shard-000.json.gz': sampleGz,
    'audio/l1/clip.m4a': sampleAudio,
  });

  it('chặn path traversal và đường dẫn bất hợp lệ', () => {
    expect(sanitizeVaultKey(['..', 'secret.json'])).toBeNull();
    expect(sanitizeVaultKey('shards/%2e%2e/secret.json')).toBeNull();
    expect(sanitizeVaultKey('shards\\evil.json')).toBeNull();
    expect(sanitizeVaultKey('')).toBeNull();
    expect(sanitizeVaultKey(undefined)).toBeNull();
    expect(sanitizeVaultKey(['shards', 'lex-shard-000.json.gz'])).toBe('shards/lex-shard-000.json.gz');
  });

  it('gán đúng Content-Type cho .json, .json.gz và .m4a', () => {
    expect(resolveContentType('shard-manifest.json')).toBe('application/json; charset=utf-8');
    expect(resolveContentType('shards/lex-shard-000.json.gz')).toBe('application/octet-stream');
    expect(resolveContentType('audio/l1/clip.m4a')).toBe('audio/mp4');
  });

  it('trả 200 với header bảo mật và raw bytes cho .json.gz (không Content-Encoding)', async () => {
    const res = await onRequest({
      request: new Request('https://app.example/vault/shards/lex-shard-000.json.gz', { method: 'GET' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: ['shards', 'lex-shard-000.json.gz'] },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/octet-stream');
    expect(res.headers.get('content-encoding')).toBeNull();
    expect(res.headers.get('cache-control')).toBe('private, max-age=604800');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(bytes)).toEqual(Array.from(sampleGz));
  });

  it('hỗ trợ HTTP Range trả 206 Partial Content cho audio .m4a trên iOS Safari', async () => {
    const res = await onRequest({
      request: new Request('https://app.example/vault/audio/l1/clip.m4a', {
        method: 'GET',
        headers: { Range: 'bytes=2-5' },
      }),
      env: { VAULT_BUCKET: bucket },
      params: { path: ['audio', 'l1', 'clip.m4a'] },
    });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-type')).toBe('audio/mp4');
    expect(res.headers.get('content-range')).toBe('bytes 2-5/10');
    expect(res.headers.get('content-length')).toBe('4');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(bytes)).toEqual([2, 3, 4, 5]);
  });

  it('hỗ trợ HEAD và trả 404/400/405/416/503 đúng chuẩn', async () => {
    const headRes = await onRequest({
      request: new Request('https://app.example/vault/shard-manifest.json', { method: 'HEAD' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'shard-manifest.json' },
    });
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get('content-length')).toBe(String(sampleJson.byteLength));
    expect(await headRes.text()).toBe('');

    const notFound = await onRequest({
      request: new Request('https://app.example/vault/missing.json', { method: 'GET' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'missing.json' },
    });
    expect(notFound.status).toBe(404);

    const traversal = await onRequest({
      request: new Request('https://app.example/vault/../secret', { method: 'GET' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: ['..', 'secret'] },
    });
    expect(traversal.status).toBe(400);

    const postRes = await onRequest({
      request: new Request('https://app.example/vault/shard-manifest.json', { method: 'POST' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'shard-manifest.json' },
    });
    expect(postRes.status).toBe(405);

    const badRange = await onRequest({
      request: new Request('https://app.example/vault/audio/l1/clip.m4a', {
        method: 'GET',
        headers: { Range: 'bytes=50-99' },
      }),
      env: { VAULT_BUCKET: bucket },
      params: { path: ['audio', 'l1', 'clip.m4a'] },
    });
    expect(badRange.status).toBe(416);

    const noBucket = await onRequest({
      request: new Request('https://app.example/vault/shard-manifest.json', { method: 'GET' }),
      env: {},
      params: { path: 'shard-manifest.json' },
    });
    expect(noBucket.status).toBe(503);

    expect(parseRangeHeader('bytes=-4')?.resolveBounds(10)).toEqual({ start: 6, end: 9 });
  });
});
