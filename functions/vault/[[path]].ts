/**
 * Cloudflare Pages Function — Proxy cùng origin `/vault/*` đọc từ private R2 bucket (`VAULT_BUCKET`).
 * - Chỉ nhận `GET` & `HEAD`, chặn path traversal (`..`, null byte, đường dẫn rỗng).
 * - Hỗ trợ HTTP `Range` (trả `206 Partial Content` + `Accept-Ranges: bytes`) cho audio `.m4a` trên Safari iOS.
 * - Với `.json.gz` / `.lexpack`, trả raw bytes (`Content-Type: application/octet-stream`, KHÔNG gắn `Content-Encoding: gzip`)
 *   để `shardLoader.ts` (`decompressGzipToText`) tự giải nén chuẩn xác.
 */

export interface VaultR2Range {
  offset?: number;
  length?: number;
  suffix?: number;
}

export interface VaultR2Object {
  key: string;
  size: number;
  etag?: string;
  httpEtag?: string;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  range?: {
    offset?: number;
    length?: number;
    suffix?: number;
  };
  body?: ReadableStream | Uint8Array | ArrayBuffer | string | null;
}

export interface VaultR2Bucket {
  get(key: string, options?: { range?: VaultR2Range }): Promise<VaultR2Object | null>;
  head?(key: string): Promise<VaultR2Object | null>;
}

export interface VaultEnv {
  VAULT_BUCKET?: VaultR2Bucket;
}

export interface VaultPagesContext {
  request: Request;
  env: VaultEnv;
  params: {
    path?: string | string[];
  };
}

const PRIVATE_CACHE_CONTROL = 'private, max-age=604800';
const NO_STORE_CACHE_CONTROL = 'no-store';

export function resolveContentType(key: string, fallback?: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith('.json.gz') || lower.endsWith('.lexpack')) {
    return 'application/octet-stream';
  }
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.gz')) return 'application/gzip';
  if (lower.endsWith('.m4a') || lower.endsWith('.mp4')) return 'audio/mp4';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.webm')) return 'audio/webm';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return fallback || 'application/octet-stream';
}

export function sanitizeVaultKey(rawParam: string | string[] | undefined): string | null {
  const raw = Array.isArray(rawParam) ? rawParam.join('/') : (rawParam ?? '');
  if (!raw || raw.includes('\0')) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }

  if (decoded.includes('\0') || decoded.includes('\\')) return null;

  const trimmed = decoded.replace(/^\/+/, '');
  if (!trimmed) return null;

  const segments = trimmed.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return null;
  }

  return segments.join('/');
}

export interface ParsedByteRange {
  r2Range: VaultR2Range;
  resolveBounds(totalSize: number): { start: number; end: number } | null;
}

export function parseRangeHeader(headerValue: string): ParsedByteRange | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(headerValue.trim());
  if (!match) return null;
  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return null;

  if (!startStr && endStr) {
    const suffix = Number(endStr);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    return {
      r2Range: { suffix },
      resolveBounds(totalSize: number) {
        if (totalSize <= 0) return null;
        const len = Math.min(suffix, totalSize);
        return { start: totalSize - len, end: totalSize - 1 };
      },
    };
  }

  const start = Number(startStr);
  if (!Number.isSafeInteger(start) || start < 0) return null;

  if (!endStr) {
    return {
      r2Range: { offset: start },
      resolveBounds(totalSize: number) {
        if (start >= totalSize) return null;
        return { start, end: totalSize - 1 };
      },
    };
  }

  const end = Number(endStr);
  if (!Number.isSafeInteger(end) || end < start) return null;
  return {
    r2Range: { offset: start, length: end - start + 1 },
    resolveBounds(totalSize: number) {
      if (start >= totalSize) return null;
      return { start, end: Math.min(end, totalSize - 1) };
    },
  };
}

function errorResponse(status: number, message: string, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': NO_STORE_CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export async function onRequest(context: VaultPagesContext): Promise<Response> {
  const method = context.request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return errorResponse(405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
  }

  const key = sanitizeVaultKey(context.params?.path);
  if (!key) {
    return errorResponse(400, 'Invalid vault object path');
  }

  const bucket = context.env?.VAULT_BUCKET;
  if (!bucket) {
    return errorResponse(503, 'VAULT_BUCKET binding is not configured');
  }

  if (method === 'HEAD') {
    const obj = bucket.head ? await bucket.head(key) : await bucket.get(key);
    if (!obj) return errorResponse(404, 'Object not found');
    const headers = new Headers({
      'Content-Type': resolveContentType(key, obj.httpMetadata?.contentType),
      'Content-Length': String(obj.size),
      'Accept-Ranges': 'bytes',
      'Cache-Control': PRIVATE_CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
    });
    if (obj.httpEtag) headers.set('ETag', obj.httpEtag);
    return new Response(null, { status: 200, headers });
  }

  const rangeHeader = context.request.headers.get('range');
  if (rangeHeader) {
    const parsed = parseRangeHeader(rangeHeader);
    if (!parsed) {
      return errorResponse(416, 'Invalid Range header');
    }

    const obj = await bucket.get(key, { range: parsed.r2Range });
    if (!obj) return errorResponse(404, 'Object not found');

    const bounds = parsed.resolveBounds(obj.size);
    if (!bounds) {
      return errorResponse(416, 'Range Not Satisfiable', {
        'Content-Range': `bytes */${obj.size}`,
      });
    }

    const chunkLen = bounds.end - bounds.start + 1;
    const headers = new Headers({
      'Content-Type': resolveContentType(key, obj.httpMetadata?.contentType),
      'Content-Range': `bytes ${bounds.start}-${bounds.end}/${obj.size}`,
      'Content-Length': String(chunkLen),
      'Accept-Ranges': 'bytes',
      'Cache-Control': PRIVATE_CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
    });
    if (obj.httpEtag) headers.set('ETag', obj.httpEtag);
    return new Response((obj.body ?? null) as BodyInit | null, { status: 206, headers });
  }

  const obj = await bucket.get(key);
  if (!obj) return errorResponse(404, 'Object not found');

  const headers = new Headers({
    'Content-Type': resolveContentType(key, obj.httpMetadata?.contentType),
    'Content-Length': String(obj.size),
    'Accept-Ranges': 'bytes',
    'Cache-Control': PRIVATE_CACHE_CONTROL,
    'X-Content-Type-Options': 'nosniff',
  });
  if (obj.httpEtag) headers.set('ETag', obj.httpEtag);
  return new Response((obj.body ?? null) as BodyInit | null, { status: 200, headers });
}
