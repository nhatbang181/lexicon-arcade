// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEAD_AFTER_MS,
  TABS_KEY,
  detectUncleanExits,
  formatUncleanExit,
  getCurrentTabId,
  setHeavyTask,
  startCleanExitTracking,
  withHeavyTask,
} from './cleanExit';

type Book = Record<string, { a: number; c: 0 | 1; r: string; h?: string; ht?: number }>;
const book = (): Book => JSON.parse(localStorage.getItem(TABS_KEY) ?? '{}') as Book;

describe('OPT-2 cờ thoát sạch theo tab', () => {
  let stop: (() => void) | null = null;
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    stop?.();
    stop = null;
  });

  it('lần đầu chạy: không báo', () => {
    expect(detectUncleanExits()).toEqual([]);
  });

  it('tab chết khi đang hiện (không pagehide) ⇒ lần sau báo đúng 1 lần', () => {
    stop = startCleanExitTracking();
    const id = getCurrentTabId()!;
    stop();
    stop = null;
    const later = book()[id].a + DEAD_AFTER_MS + 60_000;
    const reports = detectUncleanExits(later);
    expect(reports).toHaveLength(1);
    expect(reports[0].suspicious).toBe(false);
    expect(formatUncleanExit(reports[0])).toMatch(/^unclean-exit /);
    expect(detectUncleanExits(later)).toEqual([]);
  });

  it('đóng sạch (pagehide) ⇒ không báo', () => {
    stop = startCleanExitTracking();
    window.dispatchEvent(new Event('pagehide'));
    expect(detectUncleanExits(Date.now() + 10 * 60_000)).toEqual([]);
  });

  it('tab khác đang mở (còn nhịp) ⇒ không báo nhầm', () => {
    stop = startCleanExitTracking();
    expect(detectUncleanExits(Date.now() + 1_000)).toEqual([]);
  });

  it('chết giữa lúc nhập gói, mở lại sau nhiều phút ⇒ vẫn đáng ngờ', () => {
    stop = startCleanExitTracking();
    const id = getCurrentTabId()!;
    setHeavyTask('import');
    stop();
    stop = null;
    const r = detectUncleanExits(book()[id].a + 30 * 60_000);
    expect(r[0].heavy).toBe('import');
    expect(r[0].suspicious).toBe(true);
  });

  it('withHeavyTask luôn gỡ dấu', async () => {
    stop = startCleanExitTracking();
    const id = getCurrentTabId()!;
    await expect(
      withHeavyTask('import', async () => {
        expect(book()[id].h).toBe('import');
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(book()[id].h).toBeUndefined();
  });

  it('nhịp alive cập nhật mỗi 15 s', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_000_000);
      stop = startCleanExitTracking();
      const id = getCurrentTabId()!;
      vi.setSystemTime(1_016_000);
      vi.advanceTimersByTime(15_000);
      expect(book()[id].a).toBeGreaterThanOrEqual(1_015_000);
    } finally {
      vi.useRealTimers();
    }
  });
});
