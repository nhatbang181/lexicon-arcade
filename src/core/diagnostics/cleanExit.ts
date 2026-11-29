/**
 * OPT-2 (`nang-cap-max/22` §11.1–2): cờ thoát sạch + dấu tác vụ nặng.
 *
 * iOS jetsam giết tab mà không gọi `pagehide`/`beforeunload`, nên không bắt được lúc chết.
 * Cách làm: khi trang đang hiện, đặt `alive=<ts>` mỗi 15 s và xoá `clean`; khi ẩn/đóng đặt `clean='1'`.
 * Lần khởi động sau, còn `alive` mà thiếu `clean` ⇒ lần trước chết khi đang hiện ⇒ ghi `diag` `unclean-exit`.
 *
 * Chỉ dùng `localStorage` (đọc đồng bộ, sống sót khi bị kill). Không gửi đi đâu.
 * Module nhỏ, không import Dexie: ghi `diag` bằng hàm truyền vào (nạp lười ở `main.tsx`).
 */

export const ALIVE_KEY = 'lexicon:alive';
export const CLEAN_KEY = 'lexicon:clean';
export const HEAVY_KEY = 'lexicon:activeHeavy';
export const LAST_ROUTE_KEY = 'lexicon:lastRoute';
export const ALIVE_INTERVAL_MS = 15_000;
/** Chết trong ≤ 30 s kể từ nhịp `alive` cuối và đang có tác vụ nặng ⇒ "đáng ngờ" (nghi jetsam). */
export const SUSPICIOUS_WINDOW_MS = 30_000;

export type HeavyTask = 'import' | 'audio' | 'export' | 'shard';

export interface UncleanExitReport {
  lastAliveTs: number;
  sinceMs: number;
  lastRoute: string;
  heavy: HeavyTask | null;
  heavySinceMs: number | null;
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

function safeSet(store: StorageLike | null, key: string, value: string): void {
  try {
    store?.setItem(key, value);
  } catch {
    // Safari private / đầy quota: bỏ qua
  }
}

function safeRemove(store: StorageLike | null, key: string): void {
  try {
    store?.removeItem(key);
  } catch {
    // bỏ qua
  }
}

export function describeDeviceTier(): string {
  if (typeof navigator === 'undefined') return 'unknown';
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  return `mem:${mem ?? '?'}|cores:${cores ?? '?'}`;
}

/** Đánh dấu một tác vụ nặng bắt đầu (`null` = kết thúc). Gọi quanh nhập gói, xuất file, nạp shard lớn. */
export function setHeavyTask(task: HeavyTask | null, now: number = Date.now()): void {
  const store = getStorage();
  if (task === null) {
    safeRemove(store, HEAVY_KEY);
    return;
  }
  safeSet(store, HEAVY_KEY, JSON.stringify({ task, ts: now }));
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

function readHeavy(store: StorageLike | null): { task: HeavyTask; ts: number } | null {
  try {
    const raw = store?.getItem(HEAVY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { task?: HeavyTask; ts?: number };
    if (!parsed?.task || typeof parsed.ts !== 'number') return null;
    return { task: parsed.task, ts: parsed.ts };
  } catch {
    return null;
  }
}

/**
 * Đọc trạng thái lần chạy trước (đồng bộ). Trả báo cáo nếu lần trước thoát không sạch, ngược lại `null`.
 * Không tự ghi gì; gọi `startCleanExitTracking` sau đó để bắt đầu theo dõi lần chạy này.
 */
export function detectUncleanExit(now: number = Date.now()): UncleanExitReport | null {
  const store = getStorage();
  if (!store) return null;
  let aliveRaw: string | null = null;
  let clean: string | null = null;
  let lastRoute = '/';
  try {
    aliveRaw = store.getItem(ALIVE_KEY);
    clean = store.getItem(CLEAN_KEY);
    lastRoute = store.getItem(LAST_ROUTE_KEY) ?? '/';
  } catch {
    return null;
  }
  if (!aliveRaw || clean === '1') return null;
  const lastAliveTs = Number(aliveRaw);
  if (!Number.isFinite(lastAliveTs)) return null;
  const heavy = readHeavy(store);
  const sinceMs = Math.max(0, now - lastAliveTs);
  return {
    lastAliveTs,
    sinceMs,
    lastRoute,
    heavy: heavy?.task ?? null,
    heavySinceMs: heavy ? Math.max(0, now - heavy.ts) : null,
    suspicious: heavy !== null && sinceMs <= SUSPICIOUS_WINDOW_MS + ALIVE_INTERVAL_MS,
    deviceTier: describeDeviceTier(),
  };
}

export function formatUncleanExit(report: UncleanExitReport): string {
  const parts = [
    `unclean-exit`,
    `route=${report.lastRoute}`,
    `sinceMs=${report.sinceMs}`,
    `heavy=${report.heavy ?? 'none'}`,
    `suspicious=${report.suspicious ? 1 : 0}`,
    `tier=${report.deviceTier}`,
  ];
  return parts.join(' ');
}

let stopTracking: (() => void) | null = null;

/**
 * Bắt đầu theo dõi lần chạy này. Trả về hàm dừng (dùng trong test).
 * Gọi càng sớm càng tốt ở `main.tsx`, SAU `detectUncleanExit`.
 */
export function startCleanExitTracking(win: Window = window): () => void {
  stopTracking?.();
  const store = getStorage();
  // Dấu tác vụ nặng của lần trước đã được đọc xong; bỏ để không dính sang lần này.
  safeRemove(store, HEAVY_KEY);

  const markAlive = () => {
    safeSet(store, ALIVE_KEY, String(Date.now()));
    safeSet(store, LAST_ROUTE_KEY, win.location.hash || win.location.pathname || '/');
  };
  const markVisible = () => {
    safeRemove(store, CLEAN_KEY);
    markAlive();
  };
  const markClean = () => {
    markAlive();
    safeSet(store, CLEAN_KEY, '1');
  };

  let timer: ReturnType<typeof setInterval> | null = null;
  const startTimer = () => {
    if (timer === null) timer = setInterval(markAlive, ALIVE_INTERVAL_MS);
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
      markClean();
    } else {
      markVisible();
      startTimer();
    }
  };
  const onPageHide = () => {
    stopTimer();
    markClean();
  };
  const onPageShow = () => {
    if (win.document.visibilityState !== 'hidden') {
      markVisible();
      startTimer();
    }
  };

  if (win.document.visibilityState === 'hidden') {
    markClean();
  } else {
    markVisible();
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
    stopTracking = null;
  };
  return stopTracking;
}
