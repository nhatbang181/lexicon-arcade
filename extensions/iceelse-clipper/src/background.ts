import { translateWithGtx } from './instantTranslate';
import {
  createClientUuid,
  enqueueCapture,
  flushQueue,
  loadDisabledHosts,
  loadSettings,
  readQueue,
  saveDisabledHosts,
  saveSettings,
  sendAuthedRequest,
  type ClipperSettings,
  type QueuedCapturePayload,
} from './offlineQueue';

export const FLUSH_ALARM_NAME = 'flush-queue';
const MENU_LOOKUP_ID = 'iceelse-quick-lookup';
const MENU_SAVE_ID = 'iceelse-quick-save';

/**
 * Recreates the periodic alarm every time the MV3 Service Worker wakes up (BV-03).
 */
export function ensureFlushAlarm(alarmsApi: typeof chrome.alarms | undefined = globalThis.chrome?.alarms): void {
  if (!alarmsApi || typeof alarmsApi.create !== 'function') return;
  alarmsApi.create(FLUSH_ALARM_NAME, { periodInMinutes: 1 });
}

export function registerContextMenus(
  menusApi: typeof chrome.contextMenus | undefined = globalThis.chrome?.contextMenus,
): void {
  if (!menusApi || typeof menusApi.removeAll !== 'function') return;
  menusApi.removeAll(() => {
    menusApi.create({
      id: MENU_LOOKUP_ID,
      title: 'Dịch nhanh theo câu',
      contexts: ['selection'],
    });
    menusApi.create({
      id: MENU_SAVE_ID,
      title: 'Lưu nhanh vào Hộp chờ',
      contexts: ['selection'],
    });
  });
}

async function sendTabCommand(tabId: number | undefined, type: 'CMD_QUICK_LOOKUP' | 'CMD_QUICK_SAVE'): Promise<void> {
  if (typeof tabId !== 'number') return;
  try {
    await chrome.tabs.sendMessage(tabId, { type });
  } catch {
    // Tab may not allow content scripts (e.g. chrome://)
  }
}

export type RuntimeMessage =
  | { type: 'PHASE1_GTX'; term: string }
  | {
      type: 'PHASE2_LOOKUP';
      payload: {
        term: string;
        sourceSentence?: string;
        sourceUrl?: string;
        sourceTitle?: string;
        clientSenses?: unknown[];
      };
    }
  | { type: 'CAPTURE_WORD'; payload: Omit<QueuedCapturePayload, 'clientId'> & { clientId?: string } }
  | { type: 'FLUSH_QUEUE' }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; settings: Partial<ClipperSettings> }
  | { type: 'GET_DISABLED_HOSTS' }
  | { type: 'TOGGLE_HOST'; host: string }
  | { type: 'GET_QUEUE_COUNT' };

export async function handleRuntimeMessage(
  msg: RuntimeMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  if (!msg || typeof msg !== 'object') return { ok: false };

  switch (msg.type) {
    case 'PHASE1_GTX': {
      // NEVER call window.Translator in SW (BV-23); SW only proxies gtx network calls
      const res = await translateWithGtx(msg.term, { fetchImpl });
      return res;
    }
    case 'PHASE2_LOOKUP': {
      const settings = await loadSettings();
      return sendAuthedRequest('/api/ext/lookup', { method: 'POST', body: msg.payload }, settings, fetchImpl);
    }
    case 'CAPTURE_WORD': {
      const settings = await loadSettings();
      const fullPayload: QueuedCapturePayload = {
        ...msg.payload,
        clientId: msg.payload.clientId || createClientUuid(),
      };
      const res = await sendAuthedRequest('/api/ext/capture', { method: 'POST', body: fullPayload }, settings, fetchImpl);
      if (res.ok) {
        return { ok: true, data: res.data, queued: false };
      }
      const queued = await enqueueCapture(fullPayload);
      if (!queued.ok) {
        return {
          ok: false,
          queued: false,
          errorKind: queued.errorKind,
          userMessage: queued.userMessage,
        };
      }
      return {
        ok: false,
        queued: true,
        queueCount: queued.count,
        errorKind: res.errorKind,
        userMessage: res.userMessage,
      };
    }
    case 'FLUSH_QUEUE': {
      return flushQueue({ fetchImpl });
    }
    case 'GET_SETTINGS': {
      return loadSettings();
    }
    case 'SAVE_SETTINGS': {
      return saveSettings(msg.settings);
    }
    case 'GET_DISABLED_HOSTS': {
      return loadDisabledHosts();
    }
    case 'TOGGLE_HOST': {
      const host = msg.host.trim().toLowerCase();
      const hosts = await loadDisabledHosts();
      const exists = hosts.includes(host);
      const next = exists ? hosts.filter((h) => h !== host) : [...hosts, host];
      await saveDisabledHosts(next);
      return { disabled: !exists, hosts: next };
    }
    case 'GET_QUEUE_COUNT': {
      const q = await readQueue();
      return { count: q.length };
    }
    default:
      return { ok: false };
  }
}

export function initBackgroundWorker(): void {
  if (typeof chrome === 'undefined' || !chrome.runtime) return;

  // Recreate alarm immediately on every SW startup (BV-03)
  ensureFlushAlarm();

  chrome.runtime.onInstalled?.addListener(() => {
    ensureFlushAlarm();
    registerContextMenus();
  });

  chrome.runtime.onStartup?.addListener(() => {
    ensureFlushAlarm();
  });

  chrome.alarms?.onAlarm?.addListener((alarm) => {
    if (alarm.name === FLUSH_ALARM_NAME) {
      void flushQueue();
    }
  });

  chrome.contextMenus?.onClicked?.addListener((info, tab) => {
    if (info.menuItemId === MENU_LOOKUP_ID) {
      void sendTabCommand(tab?.id, 'CMD_QUICK_LOOKUP');
    } else if (info.menuItemId === MENU_SAVE_ID) {
      void sendTabCommand(tab?.id, 'CMD_QUICK_SAVE');
    }
  });

  chrome.commands?.onCommand?.addListener((command) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (command === 'quick-lookup') {
        void sendTabCommand(tabId, 'CMD_QUICK_LOOKUP');
      } else if (command === 'quick-save') {
        void sendTabCommand(tabId, 'CMD_QUICK_SAVE');
      }
    });
  });

  chrome.action?.onClicked?.addListener(() => {
    chrome.runtime.openOptionsPage?.();
  });

  chrome.runtime.onMessage?.addListener((message, _sender, sendResponse) => {
    handleRuntimeMessage(message as RuntimeMessage)
      .then((res) => sendResponse(res))
      .catch(() => sendResponse({ ok: false }));
    return true;
  });
}

initBackgroundWorker();
