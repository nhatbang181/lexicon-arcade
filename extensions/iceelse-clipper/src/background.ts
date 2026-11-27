import { translateWithGtx } from './instantTranslate';
import {
  createClientUuid,
  enqueueCapture,
  flushQueue,
  loadDisabledHosts,
  loadSettings,
  QUEUE_STORAGE_KEY,
  readQueue,
  saveDisabledHosts,
  saveSettings,
  sendAuthedRequest,
  type ClipperSettings,
  type QueuedCapturePayload,
  type StorageLike,
} from './offlineQueue';

export const FLUSH_ALARM_NAME = 'flush-queue';
export const LEMMAS_ALARM_NAME = 'refresh-lemmas';
export const HIGHLIGHTER_ENABLED_KEY = 'iceelse_highlighter_enabled';
export const LEMMAS_STORAGE_KEY = 'iceelse_highlight_lemmas';

const MENU_LOOKUP_ID = 'iceelse-quick-lookup';
const MENU_SAVE_ID = 'iceelse-quick-save';
const MENU_SIDEPANEL_ID = 'iceelse-open-sidepanel';
const LEMMAS_STALE_MS = 15 * 60 * 1000;

export interface StoredHighlightLemma {
  lemma: string;
  id: string;
  meaningVi: string;
  ipaUs?: string;
  status: string;
}

function getSt(custom?: StorageLike): StorageLike {
  return custom ?? chrome.storage.local;
}

async function loadHlEnabled(storage?: StorageLike): Promise<boolean> {
  return (await getSt(storage).get(HIGHLIGHTER_ENABLED_KEY))?.[HIGHLIGHTER_ENABLED_KEY] === true;
}

async function saveHlEnabled(enabled: boolean, storage?: StorageLike): Promise<boolean> {
  await getSt(storage).set({ [HIGHLIGHTER_ENABLED_KEY]: Boolean(enabled) });
  return Boolean(enabled);
}

async function loadCachedLemmas(storage?: StorageLike): Promise<{ items: StoredHighlightLemma[]; updatedAt: number }> {
  const raw = (await getSt(storage).get(LEMMAS_STORAGE_KEY))?.[LEMMAS_STORAGE_KEY] as
    | { items?: StoredHighlightLemma[]; updatedAt?: number }
    | undefined;
  return {
    items: Array.isArray(raw?.items) ? raw.items : [],
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

async function updateQueuedMeaning(clientId: string, meaningVi: string, storage?: StorageLike): Promise<boolean> {
  const clean = meaningVi.trim();
  if (!clean) return false;
  const st = getSt(storage);
  const queue = await readQueue(st);
  const idx = queue.findIndex((q) => q.clientId === clientId);
  if (idx === -1) return false;
  const item = queue[idx]!;
  queue[idx] = {
    ...item,
    selectedSenses: item.selectedSenses.map((s, i) => (i === 0 ? { ...s, meaningVi: clean } : s)),
  };
  await st.set({ [QUEUE_STORAGE_KEY]: queue });
  return true;
}

export function ensureFlushAlarm(alarmsApi: typeof chrome.alarms | undefined = globalThis.chrome?.alarms): void {
  if (!alarmsApi || typeof alarmsApi.create !== 'function') return;
  alarmsApi.create(FLUSH_ALARM_NAME, { periodInMinutes: 1 });
  alarmsApi.create(LEMMAS_ALARM_NAME, { periodInMinutes: 15 });
}

/**
 * Calls `chrome.sidePanel.open({ tabId })` SYNCHRONOUSLY as the first line before any `await` (BV-17).
 */
export function handleActionClicked(
  tab: { id?: number } | undefined,
  sidePanelApi: Pick<typeof chrome.sidePanel, 'open'> | undefined = globalThis.chrome?.sidePanel,
  runtimeApi: Pick<typeof chrome.runtime, 'openOptionsPage'> | undefined = globalThis.chrome?.runtime,
): boolean {
  if (typeof tab?.id === 'number' && sidePanelApi && typeof sidePanelApi.open === 'function') {
    void sidePanelApi.open({ tabId: tab.id });
    return true;
  }
  runtimeApi?.openOptionsPage?.();
  return false;
}

export function registerContextMenus(
  menusApi: typeof chrome.contextMenus | undefined = globalThis.chrome?.contextMenus,
): void {
  if (!menusApi || typeof menusApi.removeAll !== 'function') return;
  menusApi.removeAll(() => {
    menusApi.create({ id: MENU_LOOKUP_ID, title: 'Dịch nhanh theo câu', contexts: ['selection'] });
    menusApi.create({ id: MENU_SAVE_ID, title: 'Lưu nhanh vào Hộp chờ', contexts: ['selection'] });
    menusApi.create({ id: MENU_SIDEPANEL_ID, title: 'Mở sổ từ nhanh', contexts: ['page', 'selection'] });
  });
}

async function sendTabCommand(tabId: number | undefined, type: 'CMD_QUICK_LOOKUP' | 'CMD_QUICK_SAVE'): Promise<void> {
  if (typeof tabId !== 'number') return;
  try {
    await chrome.tabs.sendMessage(tabId, { type });
  } catch {
    // Non-injectable tab
  }
}

async function broadcastHl(enabled: boolean, lemmas: StoredHighlightLemma[], disabledHosts: string[]): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.tabs?.query) return;
  try {
    for (const tab of await chrome.tabs.query({ active: true })) {
      if (typeof tab.id === 'number') {
        chrome.tabs.sendMessage(tab.id, { type: 'HIGHLIGHTER_STATE_CHANGED', enabled, lemmas, disabledHosts }).catch(() => {});
      }
    }
  } catch {
    // Ignore
  }
}

export async function refreshHighlightLemmas(options?: {
  storage?: StorageLike;
  fetchImpl?: typeof fetch;
  now?: number;
}): Promise<{ ok: boolean; items: StoredHighlightLemma[]; userMessage?: string }> {
  const settings = await loadSettings(options?.storage);
  const res = await sendAuthedRequest<{ items?: StoredHighlightLemma[] }>(
    '/api/ext/lemmas',
    { method: 'GET' },
    settings,
    options?.fetchImpl ?? fetch,
  );
  if (!res.ok) {
    return { ok: false, items: (await loadCachedLemmas(options?.storage)).items, userMessage: res.userMessage };
  }
  const items = Array.isArray(res.data?.items) ? res.data.items : [];
  await getSt(options?.storage).set({ [LEMMAS_STORAGE_KEY]: { items, updatedAt: options?.now ?? Date.now() } });
  return { ok: true, items };
}

export type RuntimeMessage =
  | { type: 'PHASE1_GTX'; term: string }
  | {
      type: 'PHASE2_LOOKUP';
      payload: { term: string; sourceSentence?: string; sourceUrl?: string; sourceTitle?: string; clientSenses?: unknown[] };
    }
  | { type: 'CAPTURE_WORD'; payload: Omit<QueuedCapturePayload, 'clientId'> & { clientId?: string } }
  | { type: 'FLUSH_QUEUE' }
  | { type: 'GET_RECENT' }
  | { type: 'GET_QUEUE' }
  | { type: 'UPDATE_QUEUE_ITEM'; clientId: string; meaningVi: string }
  | { type: 'GET_HIGHLIGHTER_STATE' }
  | { type: 'SET_HIGHLIGHTER_ENABLED'; enabled: boolean }
  | { type: 'REFRESH_LEMMAS' }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; settings: Partial<ClipperSettings> }
  | { type: 'GET_DISABLED_HOSTS' }
  | { type: 'TOGGLE_HOST'; host: string }
  | { type: 'GET_QUEUE_COUNT' };

export async function handleRuntimeMessage(
  msg: RuntimeMessage,
  fetchImpl: typeof fetch = fetch,
  storage?: StorageLike,
): Promise<unknown> {
  if (!msg || typeof msg !== 'object') return { ok: false };

  switch (msg.type) {
    case 'PHASE1_GTX':
      return translateWithGtx(msg.term, { fetchImpl });
    case 'PHASE2_LOOKUP':
      return sendAuthedRequest('/api/ext/lookup', { method: 'POST', body: msg.payload }, await loadSettings(storage), fetchImpl);
    case 'CAPTURE_WORD': {
      const settings = await loadSettings(storage);
      const fullPayload: QueuedCapturePayload = {
        ...msg.payload,
        clientId: msg.payload.clientId || createClientUuid(),
      };
      const res = await sendAuthedRequest('/api/ext/capture', { method: 'POST', body: fullPayload }, settings, fetchImpl);
      if (res.ok) return { ok: true, data: res.data, queued: false };
      const queued = await enqueueCapture(fullPayload, storage);
      if (!queued.ok) return { ok: false, queued: false, errorKind: queued.errorKind, userMessage: queued.userMessage };
      return { ok: false, queued: true, queueCount: queued.count, errorKind: res.errorKind, userMessage: res.userMessage };
    }
    case 'FLUSH_QUEUE':
      return flushQueue({ fetchImpl, storage });
    case 'GET_RECENT':
      return sendAuthedRequest('/api/ext/recent', { method: 'GET' }, await loadSettings(storage), fetchImpl);
    case 'GET_QUEUE':
      return { items: await readQueue(storage) };
    case 'UPDATE_QUEUE_ITEM':
      return { ok: await updateQueuedMeaning(msg.clientId, msg.meaningVi, storage) };
    case 'GET_HIGHLIGHTER_STATE': {
      const [enabled, cached, disabledHosts] = await Promise.all([
        loadHlEnabled(storage),
        loadCachedLemmas(storage),
        loadDisabledHosts(storage),
      ]);
      return { enabled, lemmas: cached.items, disabledHosts };
    }
    case 'SET_HIGHLIGHTER_ENABLED': {
      const enabled = await saveHlEnabled(msg.enabled, storage);
      let cached = await loadCachedLemmas(storage);
      if (enabled && (cached.items.length === 0 || Date.now() - cached.updatedAt > LEMMAS_STALE_MS)) {
        const refreshed = await refreshHighlightLemmas({ storage, fetchImpl });
        cached = { items: refreshed.items, updatedAt: Date.now() };
      }
      const disabledHosts = await loadDisabledHosts(storage);
      await broadcastHl(enabled, cached.items, disabledHosts);
      return { enabled, lemmas: cached.items, disabledHosts };
    }
    case 'REFRESH_LEMMAS':
      return refreshHighlightLemmas({ storage, fetchImpl });
    case 'GET_SETTINGS':
      return loadSettings(storage);
    case 'SAVE_SETTINGS':
      return saveSettings(msg.settings, storage);
    case 'GET_DISABLED_HOSTS':
      return loadDisabledHosts(storage);
    case 'TOGGLE_HOST': {
      const host = msg.host.trim().toLowerCase();
      const hosts = await loadDisabledHosts(storage);
      const exists = hosts.includes(host);
      const next = exists ? hosts.filter((h) => h !== host) : [...hosts, host];
      await saveDisabledHosts(next, storage);
      const [enabled, cached] = await Promise.all([loadHlEnabled(storage), loadCachedLemmas(storage)]);
      await broadcastHl(enabled, cached.items, next);
      return { disabled: !exists, hosts: next };
    }
    case 'GET_QUEUE_COUNT':
      return { count: (await readQueue(storage)).length };
    default:
      return { ok: false };
  }
}

export function initBackgroundWorker(): void {
  if (typeof chrome === 'undefined' || !chrome.runtime) return;

  ensureFlushAlarm();
  chrome.runtime.onInstalled?.addListener(() => {
    ensureFlushAlarm();
    registerContextMenus();
  });
  chrome.runtime.onStartup?.addListener(() => ensureFlushAlarm());

  chrome.alarms?.onAlarm?.addListener((alarm) => {
    if (alarm.name === FLUSH_ALARM_NAME) void flushQueue();
    else if (alarm.name === LEMMAS_ALARM_NAME) {
      void loadHlEnabled().then((on) => {
        if (on) void refreshHighlightLemmas();
      });
    }
  });

  chrome.contextMenus?.onClicked?.addListener((info, tab) => {
    if (info.menuItemId === MENU_SIDEPANEL_ID) {
      handleActionClicked(tab);
      return;
    }
    if (info.menuItemId === MENU_LOOKUP_ID) void sendTabCommand(tab?.id, 'CMD_QUICK_LOOKUP');
    else if (info.menuItemId === MENU_SAVE_ID) void sendTabCommand(tab?.id, 'CMD_QUICK_SAVE');
  });

  chrome.commands?.onCommand?.addListener((command) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (command === 'quick-lookup') void sendTabCommand(tabId, 'CMD_QUICK_LOOKUP');
      else if (command === 'quick-save') void sendTabCommand(tabId, 'CMD_QUICK_SAVE');
    });
  });

  chrome.action?.onClicked?.addListener((tab) => {
    handleActionClicked(tab);
  });

  chrome.runtime.onMessage?.addListener((message, _sender, sendResponse) => {
    handleRuntimeMessage(message as RuntimeMessage)
      .then((res) => sendResponse(res))
      .catch(() => sendResponse({ ok: false }));
    return true;
  });
}

initBackgroundWorker();
