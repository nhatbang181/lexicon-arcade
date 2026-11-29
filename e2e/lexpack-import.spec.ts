import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * OPT-7 (`nang-cap-max/22` §10.2): cổng quy mô — chỉ chạy khi SCALE_E2E=1 (job lịch đêm),
 * không làm chậm verify thường.
 *   1) OPT-1: nhập gói giả SCALE_PACK_MB (mặc định 40; đêm 300) qua ô chọn tệp ở Cài đặt,
 *      đỉnh heap JS ≤ 150 MB (Chromium `performance.memory`).
 *   2) OPT-2: giả tab bị kill khi đang hiện ⇒ lần mở sau `diag` có đúng 1 dòng `unclean-exit`.
 */
test.skip(!process.env.SCALE_E2E, 'Cổng quy mô chỉ chạy khi SCALE_E2E=1');

const PACK_MB = Number(process.env.SCALE_PACK_MB ?? 40);
const HEAP_LIMIT_MB = 150;

async function readDiag(page: Page): Promise<Array<{ kind: string; message: string }>> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('LexiconV3DB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const row = await new Promise<{ value?: unknown } | undefined>((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const r = tx.objectStore('kv').get('diag');
      r.onsuccess = () => resolve(r.result as { value?: unknown } | undefined);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return Array.isArray(row?.value) ? (row.value as Array<{ kind: string; message: string }>) : [];
  });
}

test.describe('OPT-7 · cổng quy mô', () => {
  test(`OPT-1 nhập gói ${PACK_MB} MB theo luồng, heap ≤ ${HEAP_LIMIT_MB} MB`, async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexpack-'));
    const pack = path.join(dir, `fake-${PACK_MB}mb.lexpack`);
    execFileSync(process.execPath, ['scripts/vault/lexpack-ndjson.mjs', 'fake', pack, String(PACK_MB)]);

    await page.goto('/#/settings');
    const input = page.getByLabel('Chọn tệp gói .lexpack hoặc .json.gz');
    await expect(input).toBeAttached({ timeout: 20_000 });

    await page.evaluate(() => {
      const w = window as unknown as { __peakHeap: number; __heapTimer: number };
      w.__peakHeap = 0;
      w.__heapTimer = window.setInterval(() => {
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        if (mem) w.__peakHeap = Math.max(w.__peakHeap, mem.usedJSHeapSize);
      }, 200);
    });

    await input.setInputFiles(pack);
    await expect(page.getByText(/Đã nhập gói/)).toBeVisible({ timeout: 14 * 60_000 });

    const peakMb = await page.evaluate(() => {
      const w = window as unknown as { __peakHeap: number; __heapTimer: number };
      window.clearInterval(w.__heapTimer);
      return w.__peakHeap / (1024 * 1024);
    });
    test.info().annotations.push({ type: 'peakHeapMB', description: peakMb.toFixed(1) });
    if (peakMb > 0) expect(peakMb).toBeLessThanOrEqual(HEAP_LIMIT_MB);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('OPT-2 tab chết khi đang hiện ⇒ diag có 1 dòng unclean-exit', async ({ page }) => {
    await page.goto('/#/');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('lexicon:alive'))).not.toBeNull();
    // Giả jetsam: trang cũ không kịp ghi `clean` (jetsam không chạy pagehide) và đang nhập gói.
    await page.evaluate(() => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === 'lexicon:clean') return;
        orig.call(this, k, v);
      };
      localStorage.removeItem('lexicon:clean');
      localStorage.setItem('lexicon:alive', String(Date.now()));
      localStorage.setItem('lexicon:activeHeavy', JSON.stringify({ task: 'import', ts: Date.now() }));
    });
    await page.reload();
    const next = page;
    await expect
      .poll(async () => (await readDiag(next)).filter((d) => d.kind === 'unclean-exit').length, { timeout: 15_000 })
      .toBe(1);
    const line = (await readDiag(next)).find((d) => d.kind === 'unclean-exit');
    expect(line?.message).toContain('heavy=import');
    expect(line?.message).toContain('suspicious=1');
  });
});
