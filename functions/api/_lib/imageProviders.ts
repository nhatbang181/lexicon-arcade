import type { VocabEnv } from './auth';
import { errorJson, jsonResponse } from './auth';

export const MAX_IMAGE_UPLOAD_BYTES = 150 * 1024; // 150 KB (BV-05)

export type DetectedImageFormat = {
  mime: 'image/webp' | 'image/jpeg';
  ext: 'webp' | 'jpg';
};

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

export async function handleImageUpload(
  id: string,
  bytes: Uint8Array,
  env: VocabEnv,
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

export async function handleImageDelete(id: string, env: VocabEnv): Promise<Response> {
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

export async function handleImageRequest(request: Request, env: VocabEnv): Promise<Response> {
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
      return errorJson(400, 'Unsupported image action for Milestone I');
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

  let body: { action?: string; id?: string; dataBase64?: string };
  try {
    body = (await request.json()) as { action?: string; id?: string; dataBase64?: string };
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

  return errorJson(400, 'Unsupported action (expected upload or delete)');
}
