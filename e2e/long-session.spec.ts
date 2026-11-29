import { test, expect } from '@playwright/test';

/**
 * OPT-7 (`nang-cap-max/22` §10.2): phiên dài — chỉ chạy khi SCALE_E2E=1 (job lịch đêm).
 * Đi qua các màn chính nhiều vòng; heap JS (Chromium) không tăng quá 40 MB so với vòng đầu
 * và số nút DOM không vượt 4 000 (proxy rò bộ nhớ, `22` §11.3).
 */
test.skip(!process.env.SCALE_E2E, 'Phiên dài chỉ chạy khi SCALE_E2E=1');

const ROUTES = ['#/', '#/hub', '#/settings', '#/play/v1', '#/'];
const ROUNDS = Number(process.env.LONG_SESSION_ROUNDS ?? 15);

test('phiên dài: heap tăng ≤ 40 MB, DOM ≤ 4 000 nút', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const sample = () =>
    page.evaluate(() => ({
      heap: ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576,
      dom: document.getElementsByTagName('*').length,
    }));

  let baseline = 0;
  let maxDom = 0;
  let last = 0;
  await page.goto('/#/');
  for (let round = 0; round < ROUNDS; round++) {
    for (const r of ROUTES) {
      // Đổi hash trong cùng SPA (không tải lại trang) để rò bộ nhớ nếu có sẽ cộng dồn.
      await page.evaluate((h) => {
        window.location.hash = h;
      }, r);
      await page.waitForTimeout(800);
      const s = await sample();
      maxDom = Math.max(maxDom, s.dom);
    }
    const s = await sample();
    if (round === 1) baseline = s.heap; // bỏ vòng 0 (khởi động, nạp chunk)
    last = s.heap;
  }
  test.info().annotations.push({ type: 'heap', description: `${baseline.toFixed(1)} → ${last.toFixed(1)} MB` });
  if (baseline > 0) expect(last - baseline).toBeLessThanOrEqual(40);
  expect(maxDom).toBeLessThanOrEqual(4000);
});
