import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { startPreview } from '../scripts/qa/preview-server.mjs';

/**
 * GS3 / GS5 / GS6 — e2e/skin-perf.spec.ts (08-LUAT-BAY-CONG-DO §5):
 * - Chromium, CPU throttle x4 (CDP Emulation.setCPUThrottlingRate), viewport 390x844, DPR 3.
 * - Kịch bản: Hub -> V1 -> trả lời 20 câu (12 đúng, 5 sai, 3 mốc combo) -> Result -> Hub.
 * - Ngưỡng:
 *   - Long task: 0 task > 150 ms và <= 1 task 100-150 ms trong lúc trả lời; <= 2 lúc chuyển route.
 *   - Frame > 33 ms (cửa sổ 1 s sau mỗi câu): <= 5%.
 *   - INP (event timing, durationThreshold: 16): p98 <= 200 ms.
 *   - Rảnh 10 s ở Hub (spy window.requestAnimationFrame ở 5 s cuối, không tự chạy rAF đo đạc):
 *     0 rAF (standard / pixel / phonk không nhạc), <= 160 (lofi mưa 30 fps), <= 20 (phonk có nhạc).
 *   - Heap tăng sau 20 câu (sau warm-up V1 + words.core.json + CDP collectGarbage): <= 5 MB.
 */

interface CoreWord {
  id: string;
  headword: string;
  meaningVi: string;
}

const CORE_WORDS: CoreWord[] = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public/data/vocab/words.core.json'), 'utf8'),
) as CoreWord[];

const SEED_WORDS = CORE_WORDS.filter((w) => /^[a-z]+$/.test(w.headword) && w.headword.length >= 5).slice(
  0,
  20,
);
const MEANING_BY_ID = new Map(SEED_WORDS.map((w) => [w.id, w.meaningVi]));

// 20 câu: 15 đúng (gồm 3 mốc combo 3/5/10) + 5 sai -> đạt đủ 12 đúng, 5 sai, 3 combo milestone
const ANSWER_SCRIPT: readonly boolean[] = [
  true, true, true, true, true,
  false, true, true, true, false,
  true, false, true, true, false,
  true, true, true, false, true,
];

const SKIN_ID = process.env.SKIN_PERF_ID ?? 'standard';
const IDLE_RAF_LIMIT = SKIN_ID === 'lofi' ? 160 : SKIN_ID === 'phonk' ? 20 : 0;

async function seedRecogCards(page: Page, ids: string[]): Promise<void> {
  await page.evaluate(async (itemIds) => {
    const now = Date.now();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('LexiconV3DB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('cards', 'readwrite');
      const store = tx.objectStore('cards');
      for (let i = 0; i < itemIds.length; i++) {
        const itemId = itemIds[i];
        store.put({
          id: `${itemId}#recog`,
          itemId,
          face: 'recog',
          due: now - (itemIds.length - i) * 3_600_000,
          stability: 5,
          difficulty: 5,
          elapsed_days: 3,
          scheduled_days: 5,
          learning_steps: 0,
          reps: 3,
          lapses: 0,
          state: 2,
          last_review: now - 3 * 86_400_000,
          introSeenAt: now - 10 * 86_400_000,
          unlocked: true,
          starred: false,
          source: 'curriculum',
          createdAt: now - 10 * 86_400_000,
          streak: 1,
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, ids);
}

async function findChoiceIndex(page: Page, wantCorrect: boolean): Promise<number> {
  const meanings = Object.fromEntries(MEANING_BY_ID.entries());
  return page.evaluate(
    ({ want, map }) => {
      const node = document.querySelector('[data-testid="v1-node"]');
      if (!node) return -1;
      const itemId = node.getAttribute('data-item-id') ?? '';
      const target = map[itemId];
      const buttons = [...node.querySelectorAll('button.design-choice')];
      for (let i = 0; i < buttons.length; i++) {
        const isRight = (buttons[i].textContent ?? '').includes(target ?? '');
        if ((want && isRight) || (!want && !isRight)) return i;
      }
      return buttons.length > 0 ? 0 : -1;
    },
    { want: wantCorrect, map: meanings },
  );
}

test.describe(`Skin Perf Budget (${SKIN_ID} · CPU x4 · 390x844 · DPR 3)`, () => {
  test('Hub -> V1 20 câu -> Result -> Hub đạt ngưỡng longtask, frame, INP, rAF rảnh & heap GC', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const previewPort = Number(process.env.PW_PREVIEW_PORT ?? 4202);
    const server = await startPreview({ port: previewPort });

    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
    });
    const page = await context.newPage();

    try {
      await page.addInitScript((skin) => {
        try {
          localStorage.setItem('lexicon:atmosphere', skin);
        } catch {
          // ignore
        }
      }, SKIN_ID);

      // 1. Khởi động ấm tại Hub -> V1 và seed 20 thẻ
      await page.goto(`${server.url}#/hub`, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('hub-card-v1')).toBeVisible({ timeout: 20_000 });

      await page.goto(`${server.url}#/play/v1`, { waitUntil: 'networkidle' });
      await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });
      await seedRecogCards(page, SEED_WORDS.map((w) => w.id));
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
      await page.getByRole('button', { name: /^Bắt đầu/ }).click();
      await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });

      // 2. Bật CDP CPU throttle x4 & đo heap gốc sau warm-up + GC
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('HeapProfiler.enable');
      await cdp.send('HeapProfiler.collectGarbage');
      const heapBefore = (await cdp.send('Runtime.getHeapUsage')).usedSize;

      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

      // Cài observer longtask & event timing (INP) trong trang
      await page.evaluate(() => {
        const w = window as unknown as {
          __perfPhase: 'answer' | 'route';
          __longTasks: Array<{ phase: 'answer' | 'route'; duration: number }>;
          __eventDurations: number[];
          __frameSamples: { total: number; over33: number };
        };
        w.__perfPhase = 'answer';
        w.__longTasks = [];
        w.__eventDurations = [];
        w.__frameSamples = { total: 0, over33: 0 };

        if (typeof PerformanceObserver !== 'undefined') {
          try {
            const ltObs = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                w.__longTasks.push({ phase: w.__perfPhase, duration: entry.duration });
              }
            });
            ltObs.observe({ type: 'longtask', buffered: false });
          } catch {
            // ignore
          }
          try {
            const evObs = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (entry.duration > 0) w.__eventDurations.push(entry.duration);
              }
            });
            evObs.observe({
              type: 'event',
              buffered: false,
              durationThreshold: 16,
            } as PerformanceObserverInit);
          } catch {
            // ignore
          }
        }
      });

      // 3. Trả lời 20 câu (đo cửa sổ rAF 1 s sau mỗi câu)
      let answered = 0;
      for (let guard = 0; guard < 45 && answered < 20; guard++) {
        if (await page.getByTestId('recap-xp-counter').isVisible().catch(() => false)) break;
        if (await page.getByTestId('v1-interstitial').isVisible().catch(() => false)) {
          await page.keyboard.press('Enter');
          await page.waitForTimeout(120);
          continue;
        }
        const node = page.getByTestId('v1-node');
        if (!(await node.isVisible().catch(() => false))) {
          await page.waitForTimeout(100);
          continue;
        }

        const wantCorrect = ANSWER_SCRIPT[answered] ?? true;
        const prevId = (await node.getAttribute('data-node-id')) ?? '';
        const face = await node.getAttribute('data-face');
        const itemId = (await node.getAttribute('data-item-id')) ?? '';

        // Mở cửa sổ lấy mẫu rAF ngắn trong lúc phản hồi
        const samplePromise = page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              const w = window as unknown as { __frameSamples: { total: number; over33: number } };
              const endAt = performance.now() + 900;
              let prev = 0;
              const tick = (ts: number) => {
                if (prev > 0) {
                  w.__frameSamples.total += 1;
                  if (ts - prev > 33) w.__frameSamples.over33 += 1;
                }
                prev = ts;
                if (ts < endAt) requestAnimationFrame(tick);
                else resolve();
              };
              requestAnimationFrame(tick);
            }),
        );

        if (face === 'recog') {
          const ci = await findChoiceIndex(page, wantCorrect);
          if (ci >= 0) {
            await node.locator('button.design-choice').nth(ci).click();
          }
        } else {
          const word = SEED_WORDS.find((w) => w.id === itemId);
          const input = node.getByRole('textbox');
          if (word && (await input.isVisible().catch(() => false))) {
            await input.fill(wantCorrect ? word.headword : 'wronganswer');
            await input.press('Enter');
          }
        }

        await samplePromise;
        answered += 1;
        await page.keyboard.press('Enter').catch(() => undefined);
        await expect
          .poll(
            async () => {
              if (await page.getByTestId('recap-xp-counter').isVisible().catch(() => false)) return 'recap';
              if (await page.getByTestId('v1-interstitial').isVisible().catch(() => false)) return 'inter';
              return (await page.getByTestId('v1-node').getAttribute('data-node-id').catch(() => '')) !== prevId
                ? 'next'
                : 'same';
            },
            { timeout: 4000, intervals: [60] },
          )
          .not.toBe('same')
          .catch(() => undefined);
      }

      // 4. Chuyển về Hub & đo longtask chuyển route
      await page.evaluate(() => {
        (window as unknown as { __perfPhase: 'answer' | 'route' }).__perfPhase = 'route';
      });
      await page.goto(`${server.url}#/hub`, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('hub-card-v1')).toBeVisible({ timeout: 15_000 });

      const metrics = await page.evaluate(() => {
        const w = window as unknown as {
          __longTasks: Array<{ phase: 'answer' | 'route'; duration: number }>;
          __eventDurations: number[];
          __frameSamples: { total: number; over33: number };
        };
        const answerLT = w.__longTasks.filter((t) => t.phase === 'answer');
        const routeLT = w.__longTasks.filter((t) => t.phase === 'route');
        const sortedEvents = [...w.__eventDurations].sort((a, b) => a - b);
        const p98Idx = Math.min(sortedEvents.length - 1, Math.floor(sortedEvents.length * 0.98));
        const inpP98 = sortedEvents.length > 0 ? sortedEvents[p98Idx] : 0;
        const over33Pct =
          w.__frameSamples.total > 0
            ? (w.__frameSamples.over33 / w.__frameSamples.total) * 100
            : 0;
        return {
          answerLongOver150: answerLT.filter((t) => t.duration > 150).length,
          answerLong100To150: answerLT.filter((t) => t.duration > 100 && t.duration <= 150).length,
          routeLongOver100: routeLT.filter((t) => t.duration > 100).length,
          over33Pct: Number(over33Pct.toFixed(2)),
          inpP98: Number(inpP98.toFixed(1)),
        };
      });

      // 5. Rảnh 10 s ở Hub: chờ 5 s ổn định, sau đó spy requestAnimationFrame 5 s cuối (0 tự quay rAF!)
      await page.waitForTimeout(5_000);
      await page.evaluate(() => {
        const w = window as unknown as {
          __idleRafCount: number;
          __origRaf?: typeof window.requestAnimationFrame;
        };
        w.__idleRafCount = 0;
        w.__origRaf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (cb: FrameRequestCallback) => {
          w.__idleRafCount += 1;
          return w.__origRaf!(cb);
        };
      });
      await page.waitForTimeout(5_000);
      const idleRafCount = await page.evaluate(() => {
        const w = window as unknown as {
          __idleRafCount: number;
          __origRaf?: typeof window.requestAnimationFrame;
        };
        if (w.__origRaf) window.requestAnimationFrame = w.__origRaf;
        return w.__idleRafCount;
      });

      // 6. Thu gom rác & đo tăng trưởng Heap thật sau 20 câu
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cdp.send('HeapProfiler.collectGarbage');
      const heapAfter = (await cdp.send('Runtime.getHeapUsage')).usedSize;
      const heapDeltaMb = Number(((heapAfter - heapBefore) / (1024 * 1024)).toFixed(2));

      test.info().annotations.push({
        type: 'skin-perf',
        description: JSON.stringify({ skin: SKIN_ID, answered, ...metrics, idleRafCount, heapDeltaMb }),
      });

      expect(answered).toBeGreaterThanOrEqual(15);
      expect(metrics.answerLongOver150).toBe(0);
      expect(metrics.answerLong100To150).toBeLessThanOrEqual(1);
      expect(metrics.routeLongOver100).toBeLessThanOrEqual(2);
      expect(metrics.over33Pct).toBeLessThanOrEqual(5);
      expect(metrics.inpP98).toBeLessThanOrEqual(200);
      expect(idleRafCount).toBeLessThanOrEqual(IDLE_RAF_LIMIT);
      expect(heapDeltaMb).toBeLessThanOrEqual(5);
    } finally {
      await context.close();
      await server.stop();
    }
  });
});
