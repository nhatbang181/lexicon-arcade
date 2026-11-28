/**
 * Một vòng lặp rAF duy nhất dùng chung cho toàn bộ Card Feel Kit (02-KIEN-TRUC §6).
 * - Chỉ chạy khi có ít nhất 1 thẻ "đang thức" (tilt/follow đang hội tụ).
 * - Tự ngủ về 0 rAF ngay khi mọi thẻ đã yên hoặc tab chuyển sang ẩn (G20).
 */

export type CardTickCallback = (dtSec: number, nowMs: number) => boolean;

const subscribers = new Map<string, CardTickCallback>();
let rafId: number | null = null;
let lastTs = 0;
let visibilityBound = false;

function cancelLoop(): void {
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
  }
  rafId = null;
  lastTs = 0;
}

function isTabHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden === true;
}

function step(nowMs: number): void {
  rafId = null;
  if (subscribers.size === 0 || isTabHidden()) {
    lastTs = 0;
    return;
  }

  const dtSec = lastTs > 0 ? Math.min(0.05, Math.max(0.001, (nowMs - lastTs) / 1000)) : 1 / 60;
  lastTs = nowMs;

  const toSleep: string[] = [];
  for (const [id, cb] of subscribers.entries()) {
    let keepAwake = false;
    try {
      keepAwake = cb(dtSec, nowMs);
    } catch {
      keepAwake = false;
    }
    if (!keepAwake) {
      toSleep.push(id);
    }
  }

  for (const id of toSleep) {
    subscribers.delete(id);
  }

  if (subscribers.size > 0 && !isTabHidden() && typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(step);
  } else {
    lastTs = 0;
  }
}

function scheduleIfNeeded(): void {
  if (rafId !== null || subscribers.size === 0 || isTabHidden()) return;
  if (typeof requestAnimationFrame !== 'function') return;
  lastTs = 0;
  rafId = requestAnimationFrame(step);
}

function bindVisibilityListener(): void {
  if (visibilityBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
    return;
  }
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelLoop();
    } else if (subscribers.size > 0) {
      scheduleIfNeeded();
    }
  });
}

export function wakeCard(id: string, callback: CardTickCallback): void {
  bindVisibilityListener();
  subscribers.set(id, callback);
  scheduleIfNeeded();
}

export function sleepCard(id: string): void {
  subscribers.delete(id);
  if (subscribers.size === 0) {
    cancelLoop();
  }
}

export function getAwakeCardCount(): number {
  return subscribers.size;
}

export function isCardTickerRunning(): boolean {
  return rafId !== null;
}

export function resetCardTickerForTests(): void {
  subscribers.clear();
  cancelLoop();
}
