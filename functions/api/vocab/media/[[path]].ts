/**
 * Cloudflare Pages Function — Proxy cùng origin `/api/vocab/media/*` đọc `user-media/*` từ R2 (`VAULT_BUCKET`).
 * Tái dùng trực tiếp `parseRangeHeader`, `sanitizeVaultKey`, `resolveContentType` từ `functions/vault/[[path]].ts`.
 */
import {
  parseRangeHeader,
  resolveContentType,
  sanitizeVaultKey,
  type VaultPagesContext,
} from '../../../vault/[[path]]';

const PRIVATE_CACHE_CONTROL = 'private, max-age=604800';
const NO_STORE_CACHE_CONTROL = 'no-store';

function errorResponse(
  status: number,
  message: string,
  extraHeaders?: Record<string, string>,
): Response {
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

  const sanitized = sanitizeVaultKey(context.params?.path);
  if (!sanitized) {
    return errorResponse(400, 'Invalid media path');
  }

  const key = sanitized.startsWith('user-media/') ? sanitized : `user-media/${sanitized}`;

  const bucket = context.env?.VAULT_BUCKET;
  if (!bucket) {
    return errorResponse(503, 'VAULT_BUCKET binding is not configured');
  }

  if (method === 'HEAD') {
    const obj = bucket.head ? await bucket.head(key) : await bucket.get(key);
    if (!obj) return errorResponse(404, 'Media not found');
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
    if (!obj) return errorResponse(404, 'Media not found');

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
  if (!obj) return errorResponse(404, 'Media not found');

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
