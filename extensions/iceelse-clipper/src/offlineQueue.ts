import type { ClipperSenseOption } from './instantTranslate';

export const QUEUE_STORAGE_KEY = 'iceelse_offline_queue';
export const SETTINGS_STORAGE_KEY = 'iceelse_clipper_settings';
export const DISABLED_HOSTS_KEY = 'iceelse_disabled_hosts';
export const MAX_QUEUE_ITEMS = 500;
export const DEFAULT_BASE_URL = 'https://iceelse.pages.dev';

// Exact tuoi-teen error copy (01-SPEC §6 #9, #10, #11, #12)
export const MSG_OFFLINE_QUEUED = 'Mất mạng rồi, lưu tạm trước nha';
export const MSG_ACCESS_EXPIRED = 'Hết phiên rồi, mở IceElse đăng nhập lại nha';
export const MSG_KEY_MISMATCH = 'Mã kết nối chưa khớp, dán lại nha';
export const MSG_QUEUE_FULL = 'Từ chờ gửi nhiều quá, mở mạng giúp mình nha';

export type NetworkErrorKind = 'auth_session' | 'invalid_key' | 'network' | 'queue_full';

export interface ClipperSettings {
  baseUrl: string;
  extKey: string;
  cfAccessClientId: string;
  cfAccessClientSecret: string;
}

export interface QueuedCapturePayload {
  clientId: string;
  term: string;
  lemma?: string;
  selectedSenses: ClipperSenseOption[];
  sourceSentence?: string;
  sourceSentenceVi?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  ipaUs?: string;
  ipaUk?: string;
  audioUsUrl?: string;
  audioUkUrl?: string;
  captureOrigin: 'extension_quick' | 'extension_popup' | 'extension_sidepanel';
  learnImmediately?: boolean;
  tags?: string[];
  queuedAt?: number;
}

export interface StorageLike {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

function getStorage(custom?: StorageLike): StorageLike {
  if (custom) return custom;
  return chrome.storage.local;
}

export function createClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cid-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export async function loadSettings(storage?: StorageLike): Promise<ClipperSettings> {
  const data = await getStorage(storage).get(SETTINGS_STORAGE_KEY);
  const raw = (data?.[SETTINGS_STORAGE_KEY] ?? {}) as Partial<ClipperSettings>;
  return {
    baseUrl: (raw.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    extKey: raw.extKey || '',
    cfAccessClientId: raw.cfAccessClientId || '',
    cfAccessClientSecret: raw.cfAccessClientSecret || '',
  };
}

export async function saveSettings(
  settings: Partial<ClipperSettings>,
  storage?: StorageLike,
): Promise<ClipperSettings> {
  const prev = await loadSettings(storage);
  const merged: ClipperSettings = {
    baseUrl: (settings.baseUrl ?? prev.baseUrl ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, '') || DEFAULT_BASE_URL,
    extKey: (settings.extKey ?? prev.extKey).trim(),
    cfAccessClientId: (settings.cfAccessClientId ?? prev.cfAccessClientId).trim(),
    cfAccessClientSecret: (settings.cfAccessClientSecret ?? prev.cfAccessClientSecret).trim(),
  };
  await getStorage(storage).set({ [SETTINGS_STORAGE_KEY]: merged });
  return merged;
}

export async function loadDisabledHosts(storage?: StorageLike): Promise<string[]> {
  const data = await getStorage(storage).get(DISABLED_HOSTS_KEY);
  const list = data?.[DISABLED_HOSTS_KEY];
  return Array.isArray(list) ? list.filter((h): h is string => typeof h === 'string') : [];
}

export async function saveDisabledHosts(hosts: string[], storage?: StorageLike): Promise<string[]> {
  const unique = Array.from(new Set(hosts.map((h) => h.trim().toLowerCase()).filter(Boolean)));
  await getStorage(storage).set({ [DISABLED_HOSTS_KEY]: unique });
  return unique;
}

export async function readQueue(storage?: StorageLike): Promise<QueuedCapturePayload[]> {
  const data = await getStorage(storage).get(QUEUE_STORAGE_KEY);
  const raw = data?.[QUEUE_STORAGE_KEY];
  return Array.isArray(raw) ? (raw as QueuedCapturePayload[]) : [];
}

export async function enqueueCapture(
  payload: QueuedCapturePayload,
  storage?: StorageLike,
): Promise<{ ok: true; count: number; item: QueuedCapturePayload } | { ok: false; errorKind: 'queue_full'; userMessage: string }> {
  const st = getStorage(storage);
  const queue = await readQueue(st);
  const clientId = payload.clientId || createClientUuid();
  const existingIdx = queue.findIndex((q) => q.clientId === clientId);

  if (existingIdx === -1 && queue.length >= MAX_QUEUE_ITEMS) {
    return { ok: false, errorKind: 'queue_full', userMessage: MSG_QUEUE_FULL };
  }

  const item: QueuedCapturePayload = {
    ...payload,
    clientId,
    queuedAt: payload.queuedAt ?? Date.now(),
  };

  if (existingIdx !== -1) {
    queue[existingIdx] = item;
  } else {
    queue.push(item);
  }

  await st.set({ [QUEUE_STORAGE_KEY]: queue });
  return { ok: true, count: queue.length, item };
}

export type AuthedResponse<T = unknown> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; errorKind: NetworkErrorKind; userMessage: string };

/**
 * Performs authenticated requests to `/api/ext/*` with `redirect: 'manual'` (BV-01)
 * to cleanly distinguish 3 error classes: Access 302/403, invalid key 401, and network offline.
 */
export async function sendAuthedRequest<T = unknown>(
  endpointPath: string,
  options: { method?: 'GET' | 'POST'; body?: unknown },
  settings: ClipperSettings,
  fetchImpl: typeof fetch = fetch,
): Promise<AuthedResponse<T>> {
  const url = `${settings.baseUrl.replace(/\/+$/, '')}${endpointPath}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (settings.extKey) {
    headers['X-IceElse-Key'] = settings.extKey;
  }
  if (settings.cfAccessClientId && settings.cfAccessClientSecret) {
    headers['CF-Access-Client-Id'] = settings.cfAccessClientId;
    headers['CF-Access-Client-Secret'] = settings.cfAccessClientSecret;
  }

  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: options.method ?? 'POST',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorKind: 'network',
      userMessage: MSG_OFFLINE_QUEUED,
    };
  }

  // Detect Cloudflare Access redirect / opaque redirect / 403 (BV-01)
  if (res.type === 'opaqueredirect' || res.status === 0 || res.status === 302 || res.status === 403) {
    return {
      ok: false,
      status: res.status,
      errorKind: 'auth_session',
      userMessage: MSG_ACCESS_EXPIRED,
    };
  }

  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      errorKind: 'invalid_key',
      userMessage: MSG_KEY_MISMATCH,
    };
  }

  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      status: res.status,
      errorKind: 'auth_session',
      userMessage: MSG_ACCESS_EXPIRED,
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      errorKind: 'network',
      userMessage: MSG_OFFLINE_QUEUED,
    };
  }

  try {
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch {
    return {
      ok: false,
      status: res.status,
      errorKind: 'network',
      userMessage: MSG_OFFLINE_QUEUED,
    };
  }
}

export async function flushQueue(options?: {
  storage?: StorageLike;
  fetchImpl?: typeof fetch;
}): Promise<{ flushed: number; remaining: number; lastErrorKind?: NetworkErrorKind; lastErrorMessage?: string }> {
  const st = getStorage(options?.storage);
  const queue = await readQueue(st);
  if (queue.length === 0) {
    return { flushed: 0, remaining: 0 };
  }

  const settings = await loadSettings(st);
  const remaining: QueuedCapturePayload[] = [];
  let flushed = 0;
  let lastErrorKind: NetworkErrorKind | undefined;
  let lastErrorMessage: string | undefined;

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i]!;
    const res = await sendAuthedRequest(
      '/api/ext/capture',
      { method: 'POST', body: item },
      settings,
      options?.fetchImpl,
    );
    if (res.ok) {
      flushed += 1;
    } else {
      lastErrorKind = res.errorKind;
      lastErrorMessage = res.userMessage;
      remaining.push(...queue.slice(i));
      break;
    }
  }

  await st.set({ [QUEUE_STORAGE_KEY]: remaining });
  return { flushed, remaining: remaining.length, lastErrorKind, lastErrorMessage };
}
