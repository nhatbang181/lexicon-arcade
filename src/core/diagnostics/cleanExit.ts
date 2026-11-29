/**
 * OPT-2 (`nang-cap-max/22` §11.1–2): cờ thoát sạch + dấu tác vụ nặng, theo từng tab.
 *
 * iOS jetsam giết tab mà không gọi `pagehide`/`beforeunload`, nên không bắt được lúc chết.
 * Mỗi lần tải trang có một `tabId` riêng. Sổ `lexicon:tabs` (localStorage) giữ
 * `{ [tabId]: { a: nhịp alive cuối, c: 1 nếu đã ẩn/đóng sạch, r: route, h: tác vụ nặng, ht } }`.
 * - Trang hiện: nhịp `a` mỗi 15 s, `c = 0`. Ẩn / `pagehide`: `c = 1`.
 * - Khởi động: mục `c = 0` mà nhịp đã ngừng (> 20 s) ⇒ tab đó chết khi đang hiện ⇒ ghi `unclean-exit`.
 *   Mục còn nhịp gần đây là tab khác đang mở (PWA + tab trình duyệt) ⇒ bỏ qua, không báo nhầm.
 * - `suspicious` = tab chết khi còn dấu tác vụ nặng (dấu chỉ tồn tại trong lúc tác vụ chạy).
 *
 * Chỉ dùng `localStorage` (đọc đồng bộ, sống sót khi bị kill). Không gửi đi đâu.
 */

export const TABS_KEY = 'lexicon:tabs';
export const ALIVE_INTERVAL_MS = 15_000;
/** Nhịp ngừng quá mức này ⇒ coi tab đã chết (không phải tab khác đang mở). */
export const DEAD_AFTER_MS = ALIVE_INTERVAL_MS + 5_000;
/** Mục quá cũ (đã báo hoặc rác) bị dọn khỏi sổ. */
const PURGE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export type HeavyTask = 'import' | 'audio' | 'export' | 'shard';

interface TabEntry {
  a: number;
  c: 0 | 1;
  r: string;
  h?: HeavyTask;
  ht?: number;
}

type TabBook = Record<string, TabEntry>;

export interface UncleanExitReport {
  tabId: string;
  lastAliveTs: number;
  sinceMs: number;
  lastRoute: string;
  heavy: HeavyTask | null;
  /** Tác vụ nặng đã chạy bao lâu tính tới nhịp alive cuối (ms). */
  heavyRanMs: number | null;
  suspicious: boolean;
  deviceTier: string;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readBook(store: StorageLike | null): TabBook {
  try {
    const raw = store?.getItem(TABS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as TabBook;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeBook(store: StorageLike | null, book: TabBook): void {
  try {
    store?.setItem(TABS_KEY, JSON.stringify(book));
  } catch {
    // Safari private / đầy quota: bỏ qua
  }
}

function updateTab(id: string, patch: (e: TabEntry) => TabEntry): void {
  const store = getStorage();
  const book = readBook(store);
  const prev = book[id] ?? { a: Date.now(), c: 0, r: '/' };
  book[id] = patch(prev);
  writeBook(store, book);
}

export function describeDeviceTier(): string {
  if (typeof navigator === 'undefined') return 'unknown';
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  return `mem:${mem ?? '?'}|cores:${cores ?? '?'}`;
}

function newTabId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

let currentTabId: string | null = null;

export function getCurrentTabId(): string | null {
  return currentTabId;
}

/** Đánh dấu một tác vụ nặng bắt đầu (`null` = kết thúc) cho tab hiện tại. */
export function setHeavyTask(task: HeavyTask | null, now: number = Date.now()): void {
  if (!currentTabId) return;
  updateTab(currentTabId, (e) => {
    const next: TabEntry = { a: e.a, c: e.c, r: e.r };
    if (task !== null) {
      next.h = task;
      next.ht = now;
    }
    return next;
  });
}

/** Chạy `fn` có gắn dấu tác vụ nặng, luôn gỡ dấu khi xong (kể cả lỗi). */
export async function withHeavyTask<T>(task: HeavyTask, fn: () => Promise<T>): Promise<T> {
  setHeavyTask(task);
  try {
    return await fn();
  } finally {
    setHeavyTask(null);
  }
}

/**
 * Đọc sổ (đồng bộ), trả các tab đã chết khi đang hiện và XOÁ chúng khỏi sổ (mỗi lần chết chỉ báo 1 lần).
 * Gọi trước `startCleanExitTracking`.
 */
export function detectUncleanExits(now: number = Date.now()): UncleanExitReport[] {
  const store = getStorage();
  if (!store) return [];
  const book = readBook(store);
  const reports: UncleanExitReport[] = [];
  let changed = false;
  for (const [tabId, e] of Object.entries(book)) {
    if (!e || typeof e.a !== 'number') {
      delete book[tabId];
      changed = true;
      continue;
    }
    const sinceMs = Math.max(0, now - e.a);
    if (e.c === 1) {
      // Đóng sạch: dọn mục (tab còn sống sẽ tự ghi lại khi hiện lại).
      if (sinceMs > DEAD_AFTER_MS) {
        delete book[tabId];
        changed = true;
      }
      continue;
    }
    if (sinceMs <= DEAD_AFTER_MS) continue; // tab khác đang mở và còn nhịp
    if (sinceMs <= PURGE_AFTER_MS) {
      reports.push({
        tabId,
        lastAliveTs: e.a,
        sinceMs,
        lastRoute: e.r ?? '/',
        heavy: e.h ?? null,
        heavyRanMs: e.h && typeof e.ht === 'number' ? Math.max(0, e.a - e.ht) : null,
        suspicious: Boolean(e.h),
        deviceTier: describeDeviceTier(),
      });
    }
    delete book[tabId];
    changed = true;
  }
  if (changed) writeBook(store, book);
  return reports;
}

export function formatUncleanExit(report: UncleanExitReport): string {
  return [
    'unclean-exit',
    `route=${report.lastRoute}`,
    `sinceMs=${report.sinceMs}`,
    `heavy=${report.heavy ?? 'none'}`,
    `heavyRanMs=${report.heavyRanMs ?? '-'}`,
    `suspicious=${report.suspicious ? 1 : 0}`,
    `tier=${report.deviceTier}`,
  ].join(' ');
}

let stopTracking: (() => void) | null = null;

/** Bắt đầu theo dõi lần tải trang này (tabId mới). Trả hàm dừng (dùng trong test). */
export function startCleanExitTracking(win: Window = window): () => void {
  stopTracking?.();
  const tabId = newTabId();
  currentTabId = tabId;
  const route = () => win.location.hash || win.location.pathname || '/';

  const beat = (clean: 0 | 1) =>
    updateTab(tabId, (e) => ({ ...e, a: Date.now(), c: clean, r: route() }));

  let timer: ReturnType<typeof setInterval> | null = null;
  const startTimer = () => {
    if (timer === null) timer = setInterval(() => beat(0), ALIVE_INTERVAL_MS);
  };
  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const onVisibility = () => {
    if (win.document.visibilityState === 'hidden') {
      stopTimer();
      beat(1);
    } else {
      beat(0);
      startTimer();
    }
  };
  const onPageHide = () => {
    stopTimer();
    beat(1);
  };
  const onPageShow = () => {
    if (win.document.visibilityState !== 'hidden') {
      beat(0);
      startTimer();
    }
  };

  if (win.document.visibilityState === 'hidden') {
    beat(1);
  } else {
    beat(0);
    startTimer();
  }
  win.document.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('pagehide', onPageHide);
  win.addEventListener('pageshow', onPageShow);

  stopTracking = () => {
    stopTimer();
    win.document.removeEventListener('visibilitychange', onVisibility);
    win.removeEventListener('pagehide', onPageHide);
    win.removeEventListener('pageshow', onPageShow);
    if (currentTabId === tabId) currentTabId = null;
    stopTracking = null;
  };
  return stopTracking;
}
