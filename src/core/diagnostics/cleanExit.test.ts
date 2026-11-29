// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALIVE_KEY,
  CLEAN_KEY,
  HEAVY_KEY,
  detectUncleanExit,
  formatUncleanExit,
  setHeavyTask,
  startCleanExitTracking,
  withHeavyTask,
} from './cleanExit';

describe('OPT-2 cờ thoát sạch', () => {
  let stop: (() => void) | null = null;
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    stop?.();
    stop = null;
  });

  it('lần đầu chạy: không báo', () => {
    expect(detectUncleanExit()).toBeNull();
  });

  it('chết khi đang hiện (không có pagehide) ⇒ lần sau báo unclean-exit', () => {
    stop = startCleanExitTracking();
    expect(localStorage.getItem(ALIVE_KEY)).not.toBeNull();
    expect(localStorage.getItem(CLEAN_KEY)).toBeNull();
    stop();
    stop = null;
    const report = detectUncleanExit(Number(localStorage.getItem(ALIVE_KEY)) + 5_000);
    expect(report).not.toBeNull();
    expect(report!.sinceMs).toBe(5_000);
    expect(report!.suspicious).toBe(false);
    expect(formatUncleanExit(report!)).toMatch(/^unclean-exit /);
  });

  it('đóng sạch (pagehide) ⇒ không báo', () => {
    stop = startCleanExitTracking();
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem(CLEAN_KEY)).toBe('1');
    expect(detectUncleanExit()).toBeNull();
  });

  it('chết giữa lúc nhập gói ⇒ đáng ngờ, có tên tác vụ', () => {
    stop = startCleanExitTracking();
    setHeavyTask('import');
    const report = detectUncleanExit(Date.now() + 1_000);
    expect(report?.heavy).toBe('import');
    expect(report?.suspicious).toBe(true);
  });

  it('khởi động lại xoá dấu tác vụ nặng cũ; withHeavyTask luôn gỡ dấu', async () => {
    setHeavyTask('export');
    stop = startCleanExitTracking();
    expect(localStorage.getItem(HEAVY_KEY)).toBeNull();
    await expect(
      withHeavyTask('import', async () => {
        expect(localStorage.getItem(HEAVY_KEY)).toContain('import');
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(localStorage.getItem(HEAVY_KEY)).toBeNull();
  });

  it('nhịp alive cập nhật mỗi 15 s', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_000_000);
      stop = startCleanExitTracking();
      vi.setSystemTime(1_016_000);
      vi.advanceTimersByTime(15_000);
      expect(Number(localStorage.getItem(ALIVE_KEY))).toBeGreaterThanOrEqual(1_015_000);
    } finally {
      vi.useRealTimers();
    }
  });
});
