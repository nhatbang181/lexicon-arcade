import type { VocabD1Database, VocabEnv } from './auth';
import { errorJson, jsonResponse } from './auth';

export const MAX_IMAGE_UPLOAD_BYTES = 150 * 1024; // 150 KB (BV-05)
export const AI_IMAGE_DAILY_CAP = 15; // Trần cứng 15 ảnh/ngày
export const FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';
export const WIKIMEDIA_USER_AGENT = 'IceElse-Private/1.0';
export const AI_IMAGE_QUOTA_EXCEEDED_MSG = 'Hết lượt vẽ hôm nay rồi, dán ảnh vô cũng được nha';

export interface ImageProviderEnv extends VocabEnv {
  PEXELS_API_KEY?: string;
}

export type DetectedImageFormat = {
  mime: 'image/webp' | 'image/jpeg';
  ext: 'webp' | 'jpg';
};

export interface ImageSearchItem {
  url: string;
  thumbUrl: string;
  provider: 'pexels' | 'wikimedia';
  attribution: string;
  attributionUrl?: string;
  alt: string;
}

export interface ImageQuotaInfo {
  used: number;
  limit: number;
  remaining: number;
}

export interface ImageProviderOptions {
  fetchImpl?: typeof fetch;
  now?: number;
}

/**
 * Inspects binary magic bytes to verify the payload is genuinely WebP or JPEG (BV-05).
 * - WebP: bytes 0..3 = "RIFF" (52 49 46 46) AND bytes 8..11 = "WEBP" (57 45 42 50)
 * - JPEG: bytes 0..2 = FF D8 FF
 */
export function detectAllowedImageMagicBytes(bytes: Uint8Array): DetectedImageFormat | null {
  if (bytes.byteLength >= 12) {
    const isRiff =
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
    const isWebp =
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    if (isRiff && isWebp) {
      return { mime: 'image/webp', ext: 'webp' };
    }
  }
  if (bytes.byteLength >= 3) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { mime: 'image/jpeg', ext: 'jpg' };
    }
  }
  return null;
}

export function sanitizeImageId(rawId: string): string | null {
  const trimmed = rawId.trim();
  if (!trimmed || trimmed.length > 96) return null;
  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('\0')) {
    return null;
  }
  const safe = trimmed.replace(/[^a-zA-Z0-9_-]/g, '_');
  return safe || null;
}

function decodeBase64ToBytes(raw: string): Uint8Array | null {
  try {
    const cleaned = raw.replace(/^data:[^;]+;base64,/i, '').trim();
    const binary = atob(cleaned);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function getUtcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpsImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function readAiImageQuota(
  db: VocabD1Database | undefined,
  now = Date.now(),
): Promise<ImageQuotaInfo> {
  if (!db) {
    return { used: 0, limit: AI_IMAGE_DAILY_CAP, remaining: AI_IMAGE_DAILY_CAP };
  }
  const dayKey = getUtcDayKey(now);
  try {
    const row = await db
      .prepare('SELECT ai_image_count FROM daily_quotas WHERE day_key = ?')
      .bind(dayKey)
      .first<{ ai_image_count: number }>();
    const used = Math.max(0, Number(row?.ai_image_count ?? 0));
    return {
      used,
      limit: AI_IMAGE_DAILY_CAP,
      remaining: Math.max(0, AI_IMAGE_DAILY_CAP - used),
    };
  } catch {
    return { used: 0, limit: AI_IMAGE_DAILY_CAP, remaining: AI_IMAGE_DAILY_CAP };
  }
}

async function incrementAiImageQuota(
  db: VocabD1Database | undefined,
  now = Date.now(),
): Promise<ImageQuotaInfo> {
  if (!db) {
    return { used: 1, limit: AI_IMAGE_DAILY_CAP, remaining: AI_IMAGE_DAILY_CAP - 1 };
  }
  const dayKey = getUtcDayKey(now);
  try {
    await db
      .prepare(
        'INSERT INTO daily_quotas (day_key, ai_enrich_count, ai_image_count) VALUES (?, 0, 1) ' +
          'ON CONFLICT(day_key) DO UPDATE SET ai_image_count = ai_image_count + 1',
      )
      .bind(dayKey)
      .run();
  } catch {
    // Allow fallback when table is not yet initialized
  }
  return readAiImageQuota(db, now);
}

async function searchPexels(
  query: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ImageSearchItem[]> {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=3&orientation=landscape`;
  const res = await fetchImpl(url, {
    headers: {
      Authorization: apiKey,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    photos?: Array<{
      url?: string;
      photographer?: string;
      alt?: string;
      src?: { medium?: string; small?: string };
    }>;
  };
  const photos = Array.isArray(data?.photos) ? data.photos : [];
  const out: ImageSearchItem[] = [];
  for (const photo of photos) {
    const medium = photo?.src?.medium?.trim();
    if (!medium || !isSafeHttpsImageUrl(medium)) continue;
    const author = photo.photographer?.trim();
    out.push({
      url: medium,
      thumbUrl: medium,
      provider: 'pexels',
      attribution: author ? `Ảnh: ${author} · Pexels` : 'Nguồn: Pexels',
      attributionUrl: photo.url?.trim() || 'https://www.pexels.com',
      alt: photo.alt?.trim() || query,
    });
    if (out.length >= 3) break;
  }
  return out;
}

async function searchWikimediaCommons(
  query: string,
  fetchImpl: typeof fetch,
): Promise<ImageSearchItem[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '8',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '640',
    format: 'json',
    origin: '*',
  });
  const url = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
  const res = await fetchImpl(url, {
    headers: {
      'User-Agent': WIKIMEDIA_USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            descriptionurl?: string;
            mime?: string;
            extmetadata?: {
              Artist?: { value?: string };
              LicenseShortName?: { value?: string };
            };
          }>;
        }
      >;
    };
  };
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const out: ImageSearchItem[] = [];
  for (const page of pages) {
    const info = page?.imageinfo?.[0];
    if (!info) continue;
    const mime = (info.mime ?? '').toLowerCase();
    // Ưu tiên JPEG/WebP để tải thẳng không cần chuyển đổi bằng canvas trên Workers (BV-14)
    if (mime && mime !== 'image/jpeg' && mime !== 'image/webp') continue;
    const thumb = (info.thumburl ?? info.url ?? '').trim();
    if (!thumb || !isSafeHttpsImageUrl(thumb)) continue;
    const artistRaw = info.extmetadata?.Artist?.value ?? '';
    const artist = stripHtmlTags(artistRaw).slice(0, 60);
    const license = stripHtmlTags(info.extmetadata?.LicenseShortName?.value ?? '').slice(0, 32);
    const attrParts = [artist || 'Wikimedia Commons'];
    if (license) attrParts.push(license);
    out.push({
      url: thumb,
      thumbUrl: thumb,
      provider: 'wikimedia',
      attribution: `Ảnh: ${attrParts.join(' · ')}`,
      attributionUrl: info.descriptionurl?.trim() || 'https://commons.wikimedia.org',
      alt: (page.title ?? query).replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
    });
    if (out.length >= 3) break;
  }
  return out;
}

export async function handleImageSearch(
  rawQuery: string,
  env: ImageProviderEnv,
  options?: ImageProviderOptions,
): Promise<Response> {
  const query = rawQuery.trim().slice(0, 100);
  if (!query) {
    return errorJson(400, 'Thiếu từ khóa tìm ảnh', 'missing_query');
  }
  const fetchImpl = options?.fetchImpl ?? fetch;
  const now = options?.now ?? Date.now();
  const pexelsKey = env.PEXELS_API_KEY?.trim();

  let items: ImageSearchItem[] = [];
  let provider: 'pexels' | 'wikimedia' = 'wikimedia';

  if (pexelsKey) {
    try {
      items = await searchPexels(query, pexelsKey, fetchImpl);
      if (items.length > 0) {
        provider = 'pexels';
      }
    } catch {
      items = [];
    }
  }

  if (items.length === 0) {
    try {
      items = await searchWikimediaCommons(query, fetchImpl);
      provider = 'wikimedia';
    } catch {
      items = [];
    }
  }

  const quota = await readAiImageQuota(env.VOCAB_DB, now);
  return jsonResponse({
    ok: true,
    query,
    provider,
    items,
    quota,
  });
}

export async function handleImageSelect(
  id: string,
  rawImageUrl: string,
  env: ImageProviderEnv,
  options?: ImageProviderOptions & { attribution?: string },
): Promise<Response> {
  const safeId = sanitizeImageId(id);
  if (!safeId) {
    return errorJson(400, 'Invalid image id', 'invalid_id');
  }
  const imageUrl = rawImageUrl.trim();
  if (!imageUrl || !isSafeHttpsImageUrl(imageUrl)) {
    return errorJson(400, 'URL ảnh không hợp lệ', 'invalid_image_url');
  }
  if (!env.VAULT_BUCKET) {
    return errorJson(503, 'VAULT_BUCKET binding is not configured', 'storage_unavailable');
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  let remoteRes: Response;
  try {
    remoteRes = await fetchImpl(imageUrl, {
      headers: {
        'User-Agent': WIKIMEDIA_USER_AGENT,
        Accept: 'image/webp,image/jpeg,image/*;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return errorJson(502, 'Không tải được ảnh nguồn', 'upstream_fetch_failed');
  }

  if (!remoteRes.ok) {
    return errorJson(502, `Ảnh nguồn phản hồi ${remoteRes.status}`, 'upstream_status_error');
  }

  // Kiểm Content-Length trước khi đọc toàn bộ body (BV-05, BV-14: tuyệt đối không dùng <canvas> trên Workers)
  const contentLengthHeader = remoteRes.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLen = Number(contentLengthHeader);
    if (Number.isFinite(declaredLen) && declaredLen > MAX_IMAGE_UPLOAD_BYTES) {
      return errorJson(413, 'Image exceeds 150 KB limit', 'payload_too_large');
    }
  }

  const bytes = new Uint8Array(await remoteRes.arrayBuffer());
  if (bytes.byteLength === 0) {
    return errorJson(400, 'Empty image payload', 'empty_payload');
  }
  if (bytes.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
    return errorJson(413, 'Image exceeds 150 KB limit', 'payload_too_large');
  }

  const format = detectAllowedImageMagicBytes(bytes);
  if (!format) {
    return errorJson(415, 'Only WebP and JPEG images are supported', 'unsupported_media_type');
  }

  const key = `user-media/img/${safeId}.${format.ext}`;
  await env.VAULT_BUCKET.put(key, bytes, {
    httpMetadata: {
      contentType: format.mime,
      cacheControl: 'private, max-age=604800',
    },
  });

  return jsonResponse({
    ok: true,
    key,
    imageUrl: `/api/vocab/media/img/${safeId}.${format.ext}`,
    size: bytes.byteLength,
    contentType: format.mime,
    attribution: options?.attribution?.trim() || undefined,
  });
}

async function extractAiImageBytes(result: unknown): Promise<Uint8Array | null> {
  if (!result) return null;
  if (result instanceof Uint8Array) return result;
  if (result instanceof ArrayBuffer) return new Uint8Array(result);
  if (typeof result === 'object' && 'image' in result) {
    const raw = (result as { image?: unknown }).image;
    if (typeof raw === 'string') return decodeBase64ToBytes(raw);
    if (raw instanceof Uint8Array) return raw;
    if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  }
  if (typeof ReadableStream !== 'undefined' && result instanceof ReadableStream) {
    const res = new Response(result);
    return new Uint8Array(await res.arrayBuffer());
  }
  return null;
}

export async function handleImageGenerate(
  id: string,
  rawTerm: string,
  env: ImageProviderEnv,
  options?: ImageProviderOptions & { meaningVi?: string },
): Promise<Response> {
  const safeId = sanitizeImageId(id);
  if (!safeId) {
    return errorJson(400, 'Invalid image id', 'invalid_id');
  }
  const term = rawTerm.trim().slice(0, 120);
  if (!term) {
    return errorJson(400, 'Thiếu từ để vẽ ảnh gợi nhớ', 'missing_term');
  }
  if (!env.AI) {
    return errorJson(503, 'Chưa bật Workers AI', 'ai_unavailable');
  }
  if (!env.VAULT_BUCKET) {
    return errorJson(503, 'VAULT_BUCKET binding is not configured', 'storage_unavailable');
  }

  const now = options?.now ?? Date.now();
  const currentQuota = await readAiImageQuota(env.VOCAB_DB, now);
  if (currentQuota.used >= AI_IMAGE_DAILY_CAP) {
    return errorJson(429, AI_IMAGE_QUOTA_EXCEEDED_MSG, 'daily_image_quota_exceeded');
  }

  const hint = options?.meaningVi?.trim() ? ` (${options.meaningVi.trim().slice(0, 80)})` : '';
  const prompt = `Clean minimalist flat editorial illustration representing the English vocabulary word "${term}"${hint}, warm daylight, no text, no letters, clear central subject, 16:10 composition`;

  let aiResult: unknown;
  try {
    aiResult = await env.AI.run(FLUX_MODEL, {
      prompt,
      width: 512,
      height: 512,
      num_steps: 4,
    });
  } catch {
    return errorJson(502, 'Chưa vẽ được ảnh lúc này, thử lại sau nha', 'ai_generation_failed');
  }

  const bytes = await extractAiImageBytes(aiResult);
  if (!bytes || bytes.byteLength === 0) {
    return errorJson(502, 'Không nhận được ảnh hợp lệ', 'empty_ai_image');
  }
  if (bytes.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
    return errorJson(413, 'Image exceeds 150 KB limit', 'payload_too_large');
  }

  const format = detectAllowedImageMagicBytes(bytes);
  if (!format) {
    return errorJson(415, 'Only WebP and JPEG images are supported', 'unsupported_media_type');
  }

  const key = `user-media/img/${safeId}.${format.ext}`;
  await env.VAULT_BUCKET.put(key, bytes, {
    httpMetadata: {
      contentType: format.mime,
      cacheControl: 'private, max-age=604800',
    },
  });

  const nextQuota = await incrementAiImageQuota(env.VOCAB_DB, now);

  return jsonResponse({
    ok: true,
    key,
    imageUrl: `/api/vocab/media/img/${safeId}.${format.ext}`,
    size: bytes.byteLength,
    contentType: format.mime,
    quota: nextQuota,
  });
}

export async function handleImageUpload(
  id: string,
  bytes: Uint8Array,
  env: ImageProviderEnv,
): Promise<Response> {
  const safeId = sanitizeImageId(id);
  if (!safeId) {
    return errorJson(400, 'Invalid image id', 'invalid_id');
  }
  if (bytes.byteLength === 0) {
    return errorJson(400, 'Empty image payload', 'empty_payload');
  }
  if (bytes.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
    return errorJson(413, 'Image exceeds 150 KB limit', 'payload_too_large');
  }

  const format = detectAllowedImageMagicBytes(bytes);
  if (!format) {
    return errorJson(415, 'Only WebP and JPEG images are supported', 'unsupported_media_type');
  }

  if (!env.VAULT_BUCKET) {
    return errorJson(503, 'VAULT_BUCKET binding is not configured', 'storage_unavailable');
  }

  const key = `user-media/img/${safeId}.${format.ext}`;
  await env.VAULT_BUCKET.put(key, bytes, {
    httpMetadata: {
      contentType: format.mime,
      cacheControl: 'private, max-age=604800',
    },
  });

  return jsonResponse({
    ok: true,
    key,
    imageUrl: `/api/vocab/media/img/${safeId}.${format.ext}`,
    size: bytes.byteLength,
    contentType: format.mime,
  });
}

export async function handleImageDelete(id: string, env: ImageProviderEnv): Promise<Response> {
  const safeId = sanitizeImageId(id);
  if (!safeId) {
    return errorJson(400, 'Invalid image id', 'invalid_id');
  }
  if (!env.VAULT_BUCKET) {
    return errorJson(503, 'VAULT_BUCKET binding is not configured', 'storage_unavailable');
  }

  await env.VAULT_BUCKET.delete([
    `user-media/img/${safeId}.webp`,
    `user-media/img/${safeId}.jpg`,
  ]);
  return jsonResponse({ ok: true, deleted: safeId });
}

interface ImageRequestBody {
  action?: string;
  id?: string;
  dataBase64?: string;
  query?: string;
  term?: string;
  meaningVi?: string;
  imageUrl?: string;
  url?: string;
  attribution?: string;
}

export async function handleImageRequest(
  request: Request,
  env: ImageProviderEnv,
  options?: ImageProviderOptions,
): Promise<Response> {
  const contentType = (request.headers.get('content-type') ?? '').toLowerCase();

  if (contentType.includes('multipart/form-data')) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return errorJson(400, 'Invalid multipart form data');
    }
    const action = String(formData.get('action') ?? 'upload').trim();
    const id = String(formData.get('id') ?? '').trim();
    if (action === 'delete') {
      return handleImageDelete(id, env);
    }
    if (action !== 'upload') {
      return errorJson(400, 'Unsupported multipart image action');
    }
    const file = formData.get('file');
    if (!(file instanceof Blob)) {
      return errorJson(400, 'Missing file field');
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      return errorJson(413, 'Image exceeds 150 KB limit', 'payload_too_large');
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    return handleImageUpload(id, bytes, env);
  }

  let body: ImageRequestBody;
  try {
    body = (await request.json()) as ImageRequestBody;
  } catch {
    return errorJson(400, 'Invalid JSON body');
  }

  const action = (body?.action ?? '').trim();
  const id = (body?.id ?? '').trim();

  if (action === 'delete') {
    return handleImageDelete(id, env);
  }
  if (action === 'upload') {
    if (!body.dataBase64 || typeof body.dataBase64 !== 'string') {
      return errorJson(400, 'Missing dataBase64');
    }
    const bytes = decodeBase64ToBytes(body.dataBase64);
    if (!bytes) {
      return errorJson(400, 'Invalid base64 image payload');
    }
    return handleImageUpload(id, bytes, env);
  }
  if (action === 'search') {
    return handleImageSearch(body.query ?? body.term ?? '', env, options);
  }
  if (action === 'select') {
    return handleImageSelect(id, body.imageUrl ?? body.url ?? '', env, {
      ...options,
      attribution: body.attribution,
    });
  }
  if (action === 'generate') {
    return handleImageGenerate(id, body.term ?? body.query ?? '', env, {
      ...options,
      meaningVi: body.meaningVi,
    });
  }
  if (action === 'quota') {
    const quota = await readAiImageQuota(env.VOCAB_DB, options?.now ?? Date.now());
    return jsonResponse({ ok: true, quota });
  }

  return errorJson(400, 'Unsupported action (expected upload, delete, search, select, generate, or quota)');
}
