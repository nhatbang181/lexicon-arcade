import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * GS3 — e2e/juice-bus.spec.ts (08-LUAT-BAY-CONG-DO §4 & 02-KIEN-TRUC §5.3):
 * - G1: chạm đáp án -> thuộc tính `data-pressed="true"` xuất hiện trong <= 1 khung hình (<= 20 ms).
 * - G3: tổng thời lượng phản hồi 1 câu <= 600 ms.
 * - G4 / INV-SK-08: tap giữa lúc hiệu ứng đang chạy vẫn được nhận ngay, không khoá `pointer-events: none`.
 */

interface CoreWord {
  id: string;
  headword: string;
  meaningVi: string;
}

const CORE_WORDS: CoreWord[] = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public/data/vocab/words.core.json'), 'utf8'),
) as CoreWord[];

const SEED_WORDS = CORE_WORDS.filter((w) => /^[a-z]+$/.test(w.headword) && w.headword.length >= 6).slice(
  0,
  8,
);
const MEANING_BY_ID = new Map(SEED_WORDS.map((w) => [w.id, w.meaningVi]));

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

async function openV1AndStart(page: Page, ids: string[]): Promise<void> {
  await page.goto('/#/play/v1', { waitUntil: 'networkidle' });
  await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });
  await seedRecogCards(page, ids);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /^Bắt đầu/ }).click();
  await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });
}

async function findChoiceIndex(page: Page, wantCorrect: boolean): Promise<number> {
  const meanings = Object.fromEntries(MEANING_BY_ID.entries());
  const idx = await page.evaluate(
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
      return -1;
    },
    { want: wantCorrect, map: meanings },
  );
  if (idx < 0) throw new Error('Không tìm thấy đáp án phù hợp trong V1');
  return idx;
}

test.describe('Juice Bus (GS3 · G1 / G3 / G4)', () => {
  test('G1: pointerdown gắn data-pressed="true" trong <= 1 khung hình (<= 20 ms)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openV1AndStart(page, SEED_WORDS.slice(0, 4).map((w) => w.id));

    const metric = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="v1-node"] button.design-choice') as HTMLButtonElement | null;
      if (!btn) return null;
      const uiHook = btn.getAttribute('data-ui');
      const t0 = performance.now();
      btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      const hasPressedSync = btn.getAttribute('data-pressed') === 'true';
      const elapsedMs = performance.now() - t0;
      btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
      const clearedAfterUp = !btn.hasAttribute('data-pressed');
      return { uiHook, hasPressedSync, elapsedMs, clearedAfterUp };
    });

    expect(metric).not.toBeNull();
    expect(metric!.uiHook).toBe('choice');
    expect(metric!.hasPressedSync).toBe(true);
    expect(metric!.elapsedMs).toBeLessThanOrEqual(20);
    expect(metric!.clearedAfterUp).toBe(true);
  });

  test('G3 & G4: tổng juice <= 600 ms, không khoá pointer-events, và tap giữa juice vẫn nhận ngay', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openV1AndStart(page, SEED_WORDS.slice(0, 6).map((w) => w.id));

    const firstNodeId = (await page.getByTestId('v1-node').getAttribute('data-node-id')) ?? '';
    const idx = await findChoiceIndex(page, true);
    const choice = page.getByTestId('v1-node').locator('button.design-choice').nth(idx);
    await choice.click();

    // Kiểm ngay giữa lúc hiệu ứng đang chạy (~60ms): vùng stage không bị pointer-events:none và duration <= 600ms
    await page.waitForTimeout(60);
    const midState = await page.evaluate(() => {
      const stage = document.querySelector('[data-ui="stage"]') as HTMLElement | null;
      const stagePointerEvents = stage ? getComputedStyle(stage).pointerEvents : 'auto';
      // Kiểm G3 trên mọi finite feedback animations (bỏ qua infinite ambient loops)
      const maxDur = document
        .getAnimations()
        .filter((a) => a.playState === 'running')
        .reduce((acc, a) => {
          const timing = a.effect?.getTiming();
          if (!timing || timing.iterations === Infinity) return acc;
          const d = timing.duration;
          const iters = typeof timing.iterations === 'number' && Number.isFinite(timing.iterations) ? timing.iterations : 1;
          const delay = typeof timing.delay === 'number' && Number.isFinite(timing.delay) ? Math.max(0, timing.delay) : 0;
          if (typeof d === 'number' && Number.isFinite(d)) {
            return Math.max(acc, delay + d * iters);
          }
          return acc;
        }, 0);
      return { stagePointerEvents, maxDur };
    });

    expect(midState.stagePointerEvents).not.toBe('none');
    expect(midState.maxDur).toBeLessThanOrEqual(600);

    // G4: nhấn Enter ngay giữa juice (<= 150ms) -> nhận input tức thì và chuyển sang câu kế
    await page.keyboard.press('Enter');
    await expect
      .poll(() => page.getByTestId('v1-node').getAttribute('data-node-id'), {
        timeout: 1500,
        intervals: [40],
      })
      .not.toBe(firstNodeId);
  });
});
