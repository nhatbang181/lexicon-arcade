import { describe, expect, it, vi } from 'vitest';
import {
  onRequest,
  parseRangeHeader,
  resolveContentType,
  sanitizeVaultKey,
  type VaultR2Bucket,
  type VaultR2Object,
  type VaultR2Range,
} from './[[path]]';

function createMockBucket(objects: Record<string, Uint8Array>): VaultR2Bucket {
  return {
    get: vi.fn(async (key: string, options?: { range?: VaultR2Range }): Promise<VaultR2Object | null> => {
      const data = objects[key];
      if (!data) return null;
      if (options?.range) {
        const { offset, length, suffix } = options.range;
        let slice: Uint8Array;
        if (typeof suffix === 'number') {
          slice = data.slice(Math.max(0, data.length - suffix));
        } else {
          const start = offset ?? 0;
          const end = typeof length === 'number' ? start + length : data.length;
          slice = data.slice(start, end);
        }
        return {
          key,
          size: data.length,
          httpEtag: `"etag-${key}"`,
          body: slice,
          range: options.range,
        };
      }
      return {
        key,
        size: data.length,
        httpEtag: `"etag-${key}"`,
        body: data,
      };
    }),
    head: vi.fn(async (key: string): Promise<VaultR2Object | null> => {
      const data = objects[key];
      if (!data) return null;
      return {
        key,
        size: data.length,
        httpEtag: `"etag-${key}"`,
      };
    }),
  };
}

describe('functions/vault/[[path]] · R2 proxy headers, Range 206 & path traversal guard', () => {
  const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x01, 0x02, 0x03]);
  const m4aBytes = new Uint8Array(4096);
  for (let i = 0; i < m4aBytes.length; i++) m4aBytes[i] = i % 256;

  const bucket = createMockBucket({
    'atmosphere/icons/emblem-ocean.webp': webpBytes,
    'atmosphere/bgm/phonk-1.m4a': m4aBytes,
  });

  it('trả Content-Type: image/webp cho file .webp với Cache-Control private & Accept-Ranges', async () => {
    const req = new Request('https://iceelse.example/vault/atmosphere/icons/emblem-ocean.webp', {
      method: 'GET',
    });
    const res = await onRequest({
      request: req,
      env: { VAULT_BUCKET: bucket },
      params: { path: ['atmosphere', 'icons', 'emblem-ocean.webp'] },
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res.headers.get('Content-Length')).toBe(String(webpBytes.length));
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    const body = new Uint8Array(await res.arrayBuffer());
    expect(body).toEqual(webpBytes);
  });

  it('trả Content-Type: audio/mp4 cho .m4a (GET 200 & HEAD 200)', async () => {
    const getRes = await onRequest({
      request: new Request('https://iceelse.example/vault/atmosphere/bgm/phonk-1.m4a', { method: 'GET' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'atmosphere/bgm/phonk-1.m4a' },
    });
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('Content-Type')).toBe('audio/mp4');
    expect(getRes.headers.get('Accept-Ranges')).toBe('bytes');
    expect(getRes.headers.get('Content-Length')).toBe('4096');

    const headRes = await onRequest({
      request: new Request('https://iceelse.example/vault/atmosphere/bgm/phonk-1.m4a', { method: 'HEAD' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'atmosphere/bgm/phonk-1.m4a' },
    });
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get('Content-Type')).toBe('audio/mp4');
    expect(headRes.headers.get('Content-Length')).toBe('4096');
  });

  it('hỗ trợ HTTP Range -> trả 206 Partial Content + Content-Range chuẩn cho audio .m4a (Safari iOS)', async () => {
    const req = new Request('https://iceelse.example/vault/atmosphere/bgm/phonk-1.m4a', {
      method: 'GET',
      headers: { Range: 'bytes=0-1023' },
    });
    const res = await onRequest({
      request: req,
      env: { VAULT_BUCKET: bucket },
      params: { path: ['atmosphere', 'bgm', 'phonk-1.m4a'] },
    });

    expect(res.status).toBe(206);
    expect(res.headers.get('Content-Type')).toBe('audio/mp4');
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res.headers.get('Content-Range')).toBe('bytes 0-1023/4096');
    expect(res.headers.get('Content-Length')).toBe('1024');
    const chunk = new Uint8Array(await res.arrayBuffer());
    expect(chunk.length).toBe(1024);
    expect(chunk[0]).toBe(0);
    expect(chunk[1023]).toBe(1023 % 256);
  });

  it('chặn path traversal (../secret, %2e%2e, backslash) bằng 400 Bad Request', async () => {
    for (const badPath of ['../secret', 'atmosphere/../../secret', '%2e%2e/secret', 'a\\b.webp', '']) {
      expect(sanitizeVaultKey(badPath)).toBeNull();
      const res = await onRequest({
        request: new Request('https://iceelse.example/vault/' + badPath, { method: 'GET' }),
        env: { VAULT_BUCKET: bucket },
        params: { path: badPath },
      });
      expect(res.status).toBe(400);
    }
  });

  it('xử lý 405 Method Not Allowed, 404 Not Found và 416 Range Not Satisfiable', async () => {
    const postRes = await onRequest({
      request: new Request('https://iceelse.example/vault/atmosphere/bgm/phonk-1.m4a', { method: 'POST' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'atmosphere/bgm/phonk-1.m4a' },
    });
    expect(postRes.status).toBe(405);

    const missingRes = await onRequest({
      request: new Request('https://iceelse.example/vault/atmosphere/bgm/missing.m4a', { method: 'GET' }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'atmosphere/bgm/missing.m4a' },
    });
    expect(missingRes.status).toBe(404);

    const badRangeRes = await onRequest({
      request: new Request('https://iceelse.example/vault/atmosphere/bgm/phonk-1.m4a', {
        method: 'GET',
        headers: { Range: 'bytes=9999-12000' },
      }),
      env: { VAULT_BUCKET: bucket },
      params: { path: 'atmosphere/bgm/phonk-1.m4a' },
    });
    expect(badRangeRes.status).toBe(416);
    expect(badRangeRes.headers.get('Content-Range')).toBe('bytes */4096');

    expect(resolveContentType('test.webp')).toBe('image/webp');
    expect(resolveContentType('test.m4a')).toBe('audio/mp4');
    expect(parseRangeHeader('bytes=10-5')).toBeNull();
  });
});
