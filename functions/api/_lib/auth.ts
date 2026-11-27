import type { VaultR2Bucket, VaultR2Object } from '../../vault/[[path]]';

export interface VocabD1Result<T = Record<string, unknown>> {
  results?: T[];
  success?: boolean;
  meta?: Record<string, unknown>;
}

export interface VocabD1PreparedStatement {
  bind(...values: unknown[]): VocabD1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<VocabD1Result<T>>;
  run(): Promise<VocabD1Result>;
}

export interface VocabD1Database {
  prepare(query: string): VocabD1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: VocabD1PreparedStatement[]): Promise<VocabD1Result<T>[]>;
}

export interface WorkersAiBinding {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
}

export interface VocabR2Bucket extends VaultR2Bucket {
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    },
  ): Promise<VaultR2Object | null>;
  delete(keys: string | string[]): Promise<void>;
}

export interface VocabEnv {
  VOCAB_DB?: VocabD1Database;
  VAULT_BUCKET?: VocabR2Bucket;
  AI?: WorkersAiBinding;
  EXT_API_KEY?: string;
  CF_ACCESS_AUD?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  MW_API_KEY?: string;
  DATAMUSE_API_KEY?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

export interface VocabPagesContext {
  request: Request;
  env: VocabEnv;
  params?: Record<string, string | string[] | undefined>;
}

export const NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...NO_STORE_HEADERS,
      ...extraHeaders,
    },
  });
}

export function errorJson(
  status: number,
  error: string,
  code?: string,
  extraHeaders?: Record<string, string>,
): Response {
  return jsonResponse(code ? { error, code } : { error }, status, extraHeaders);
}

/**
 * Constant-time UTF-8 string comparison (XOR byte-by-byte, no early exit on mismatch).
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    const ba = i < bytesA.length ? bytesA[i]! : 0;
    const bb = i < bytesB.length ? bytesB[i]! : 0;
    diff |= ba ^ bb;
  }
  return diff === 0;
}

interface JwksKey {
  kid?: string;
  kty: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
}

interface JwksCacheEntry {
  keys: JwksKey[];
  expiresAt: number;
}

const JWKS_TTL_MS = 60 * 60 * 1000; // 1 hour (BV-13)
const jwksCache = new Map<string, JwksCacheEntry>();

export function clearJwksCache(): void {
  jwksCache.clear();
}

function base64UrlToUint8Array(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const b64 = padded + '='.repeat(padLen);
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function decodeJwtJson<T>(segment: string): T | null {
  const bytes = base64UrlToUint8Array(segment);
  if (!bytes) return null;
  try {
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function normalizeTeamDomain(domain: string): string {
  const trimmed = domain.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

async function fetchJwksKeys(
  teamDomain: string,
  fetchImpl: typeof fetch,
  now: number,
  forceRefresh = false,
): Promise<JwksKey[]> {
  const baseUrl = normalizeTeamDomain(teamDomain);
  const cached = jwksCache.get(baseUrl);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.keys;
  }
  const url = `${baseUrl}/cdn-cgi/access/certs`;
  const res = await fetchImpl(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) {
    throw new Error(`JWKS fetch failed: ${res.status}`);
  }
  const data = (await res.json()) as { keys?: JwksKey[] };
  const keys = Array.isArray(data?.keys) ? data.keys.filter((k) => k && k.kty === 'RSA') : [];
  jwksCache.set(baseUrl, { keys, expiresAt: now + JWKS_TTL_MS });
  return keys;
}

export interface JwtVerifyResult {
  ok: boolean;
  reason?: string;
  payload?: Record<string, unknown>;
}

/**
 * Verifies Cloudflare Access RS256 JWT using WebCrypto `crypto.subtle.verify` + cached JWKS (1h TTL).
 */
export async function verifyAccessJwt(
  token: string,
  teamDomain: string,
  expectedAud: string,
  options?: { fetchImpl?: typeof fetch; now?: number },
): Promise<JwtVerifyResult> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const now = options?.now ?? Date.now();

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, reason: 'malformed_jwt' };
  }
  const [headerSeg, payloadSeg, sigSeg] = parts as [string, string, string];
  const header = decodeJwtJson<{ alg?: string; kid?: string }>(headerSeg);
  const payload = decodeJwtJson<Record<string, unknown>>(payloadSeg);
  const sigBytes = base64UrlToUint8Array(sigSeg);

  if (!header || !payload || !sigBytes) {
    return { ok: false, reason: 'invalid_encoding' };
  }
  if (header.alg !== 'RS256') {
    return { ok: false, reason: 'unsupported_alg' };
  }

  const nowSec = Math.floor(now / 1000);
  const exp = payload.exp;
  if (typeof exp !== 'number' || exp <= nowSec) {
    return { ok: false, reason: 'token_expired' };
  }
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 30) {
    return { ok: false, reason: 'token_not_yet_valid' };
  }

  const aud = payload.aud;
  const audMatches = Array.isArray(aud)
    ? aud.includes(expectedAud)
    : typeof aud === 'string' && aud === expectedAud;
  if (!audMatches) {
    return { ok: false, reason: 'aud_mismatch' };
  }

  let keys: JwksKey[];
  try {
    keys = await fetchJwksKeys(teamDomain, fetchImpl, now, false);
  } catch {
    return { ok: false, reason: 'jwks_fetch_error' };
  }

  let candidates = header.kid ? keys.filter((k) => k.kid === header.kid) : keys;
  if (candidates.length === 0 && header.kid) {
    try {
      keys = await fetchJwksKeys(teamDomain, fetchImpl, now, true);
      candidates = keys.filter((k) => k.kid === header.kid);
    } catch {
      return { ok: false, reason: 'jwks_refresh_error' };
    }
  }
  if (candidates.length === 0) {
    return { ok: false, reason: 'key_not_found' };
  }

  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const sigBuffer = new Uint8Array(sigBytes).buffer;
  for (const jwk of candidates) {
    try {
      const cryptoKey = await crypto.subtle.importKey(
        'jwk',
        jwk as JsonWebKey,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      const valid = await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        cryptoKey,
        sigBuffer,
        signingInput,
      );
      if (valid) {
        return { ok: true, payload };
      }
    } catch {
      // Try next candidate JWK
    }
  }

  return { ok: false, reason: 'invalid_signature' };
}

/**
 * Two-layer auth guard for `/api/ext/*` (INV-VS-12, BV-13, BV-19):
 * 1. Constant-time `X-IceElse-Key` check against `env.EXT_API_KEY`.
 * 2. When `CF_ACCESS_AUD` + `CF_ACCESS_TEAM_DOMAIN` are configured, verifies
 *    `Cf-Access-Jwt-Assertion` RS256 signature via WebCrypto + 1h cached JWKS.
 */
export async function verifyExtAuth(
  request: Request,
  env: VocabEnv,
  options?: { fetchImpl?: typeof fetch; now?: number },
): Promise<Response | null> {
  const expectedKey = env.EXT_API_KEY?.trim();
  if (!expectedKey) {
    return errorJson(503, 'Extension auth key is not configured', 'auth_not_configured');
  }

  const providedKey = request.headers.get('X-IceElse-Key') ?? '';
  if (!providedKey || !constantTimeEqual(providedKey, expectedKey)) {
    return errorJson(401, 'Invalid extension key', 'invalid_key');
  }

  const aud = env.CF_ACCESS_AUD?.trim();
  const teamDomain = env.CF_ACCESS_TEAM_DOMAIN?.trim();
  if (aud && teamDomain) {
    const jwt = request.headers.get('Cf-Access-Jwt-Assertion')?.trim() ?? '';
    if (!jwt) {
      return errorJson(403, 'Missing Cloudflare Access assertion', 'missing_access_jwt');
    }
    const verify = await verifyAccessJwt(jwt, teamDomain, aud, options);
    if (!verify.ok) {
      return errorJson(403, 'Invalid Cloudflare Access assertion', verify.reason ?? 'invalid_access_jwt');
    }
  }

  return null;
}
