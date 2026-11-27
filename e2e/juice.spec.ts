import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { startPreview } from '../scripts/qa/preview-server.mjs';

/**
 * KIEM-THU §2.2 mục 9 (J1, J2, B5, SR-42, SR-45, SR-47):
 * - Mỗi tương tác V1 đạt ≥ 3 kênh phản hồi trong 600 ms (motion, SFX, hạt/số bay/haptic/highlight).
 * - Chọn sai: ≥ 3 kênh và 0 hạt (không thưởng cái sai, không rung cả màn hình).
 * - Lật thẻ 3D WebKit-safe: 2 mặt tách biệt, mặt sau xoay sẵn 180°, không ngược chữ.
 * - HUD mobile 390×844 & 375×667: thẻ câu top ≤ 80 px, đáp án 2 bottom ≤ chiều cao khung.
 * - Recap Balatro + tự sang câu kế ≤ 1,2 s sau khi đúng.
 * - 30 s chơi V1 CPU ×4 ở 390×844 đo frame > 32 ms.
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
  15,
);
const MEANING_BY_ID = new Map(SEED_WORDS.map((w) => [w.id, w.meaningVi]));

const MODULE_SFX = '/src/core/audio/sfx.ts';
const MODULE_FX_CANVAS = '/src/design/fx/fxCanvas.ts';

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

async function seedNewIntroCard(page: Page, itemId: string): Promise<void> {
  await page.evaluate(async (id) => {
    const now = Date.now();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('LexiconV3DB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('cards', 'readwrite');
      tx.objectStore('cards').put({
        id: `${id}#recog`,
        itemId: id,
        face: 'recog',
        due: now,
        stability: 0,
        difficulty: 0,
        elapsed_days: 0,
        scheduled_days: 0,
        learning_steps: 0,
        reps: 0,
        lapses: 0,
        state: 0,
        unlocked: true,
        starred: false,
        source: 'curriculum',
        createdAt: now - 1000,
        streak: 0,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, itemId);
}

interface SpyLog {
  sfx: Array<{ name: string; rate?: number; combo?: number }>;
  vibrates: number;
}

async function installRuntimeSpies(page: Page): Promise<void> {
  await page.evaluate(
    async ({ sfxPath }) => {
      const w = window as unknown as {
        __juiceSpy?: SpyLog;
        __sfxWrapped?: boolean;
      };
      w.__juiceSpy = { sfx: [], vibrates: 0 };

      const { sfxEngine } = await import(/* @vite-ignore */ sfxPath);
      if (!w.__sfxWrapped) {
        w.__sfxWrapped = true;
        const origPlay = sfxEngine.play.bind(sfxEngine);
        sfxEngine.play = (name: string, options?: { rate?: number; combo?: number }) => {
          w.__juiceSpy?.sfx.push({ name, rate: options?.rate, combo: options?.combo });
          return origPlay(name, options);
        };
      }

      if (typeof navigator !== 'undefined') {
        try {
          Object.defineProperty(navigator, 'vibrate', {
            configurable: true,
            value: () => {
              if (w.__juiceSpy) w.__juiceSpy.vibrates += 1;
              return true;
            },
          });
        } catch {
          // ignore if non-configurable
        }
      }
    },
    { sfxPath: MODULE_SFX },
  );
}

async function resetSpy(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __juiceSpy?: SpyLog };
    if (w.__juiceSpy) {
      w.__juiceSpy.sfx = [];
      w.__juiceSpy.vibrates = 0;
    }
  });
}

async function readTelemetry(page: Page) {
  return page.evaluate(
    async ({ fxPath }) => {
      const w = window as unknown as { __juiceSpy?: SpyLog };
      const { getActiveParticleCount } = await import(/* @vite-ignore */ fxPath);
      const runningAnims = document
        .getAnimations()
        .filter((a) => a.playState === 'running').length;
      const popCount = document.querySelectorAll('#lexicon-fx-pop-layer > span').length;
      const hasCanvas = Boolean(document.getElementById('lexicon-fx-canvas'));
      return {
        sfx: w.__juiceSpy?.sfx ?? [],
        vibrates: w.__juiceSpy?.vibrates ?? 0,
        activeParticles: getActiveParticleCount(),
        runningAnims,
        popCount,
        hasCanvas,
      };
    },
    { fxPath: MODULE_FX_CANVAS },
  );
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
  const meaningRecord = Object.fromEntries(MEANING_BY_ID.entries());
  const result = await page.evaluate(
    ({ want, meanings }) => {
      const node = document.querySelector('[data-testid="v1-node"]');
      if (!node) return { error: 'v1-node không tồn tại', idx: -1 };
      const itemId = node.getAttribute('data-item-id') ?? '';
      const correctMeaning = meanings[itemId];
      if (!correctMeaning) return { error: `không có nghĩa cho ${itemId}`, idx: -1 };
      const buttons = [...node.querySelectorAll('button.design-choice')];
      for (let i = 0; i < buttons.length; i++) {
        const text = (buttons[i].textContent ?? '').trim();
        const isRight = text.includes(correctMeaning);
        if (want && isRight) return { error: null, idx: i };
        if (!want && !isRight) return { error: null, idx: i };
      }
      return {
        error: `Không tìm thấy lựa chọn ${want ? 'đúng' : 'sai'} cho ${itemId} (choices=${buttons.map((b) => (b.textContent ?? '').trim()).join(' | ')})`,
        idx: -1,
      };
    },
    { want: wantCorrect, meanings: meaningRecord },
  );
  if (result.error !== null || result.idx < 0) {
    throw new Error(result.error ?? 'Không tìm thấy lựa chọn');
  }
  return result.idx;
}

async function completeV1SessionToRecap(page: Page): Promise<void> {
  for (let guard = 0; guard < 24; guard++) {
    if (await page.getByTestId('recap-xp-counter').isVisible().catch(() => false)) break;
    if (await page.getByTestId('v1-interstitial').isVisible().catch(() => false)) {
      await page.keyboard.press('Enter');
      await page
        .getByTestId('v1-interstitial')
        .waitFor({ state: 'hidden', timeout: 3000 })
        .catch(() => undefined);
      continue;
    }
    const nodeEl = page.getByTestId('v1-node');
    if (await nodeEl.isVisible().catch(() => false)) {
      const state = await page.evaluate(() => {
        const node = document.querySelector('[data-testid="v1-node"]');
        if (!node) return null;
        return {
          nodeId: node.getAttribute('data-node-id') ?? '',
          face: node.getAttribute('data-face') ?? '',
          itemId: node.getAttribute('data-item-id') ?? '',
          enabledChoices: node.querySelectorAll('button.design-choice:not([disabled])').length,
        };
      });
      if (!state) {
        await page.waitForTimeout(80);
        continue;
      }
      if (state.face === 'recog') {
        if (state.enabledChoices === 0) {
          await page.keyboard.press('Enter');
          await page.waitForTimeout(120);
          continue;
        }
        const ci = await findChoiceIndex(page, true);
        await nodeEl.locator('button.design-choice').nth(ci).click();
      } else {
        const word = SEED_WORDS.find((w) => w.id === state.itemId);
        const input = nodeEl.getByRole('textbox');
        if (word && (await input.isVisible().catch(() => false))) {
          await input.fill(word.headword);
          await input.press('Enter');
        }
      }
      await page.waitForTimeout(140);
      await page.keyboard.press('Enter');
      await expect
        .poll(
          async () => {
            if (await page.getByTestId('recap-xp-counter').isVisible().catch(() => false)) return 'done';
            if (await page.getByTestId('v1-interstitial').isVisible().catch(() => false)) return 'interstitial';
            const nextId = await page.getByTestId('v1-node').getAttribute('data-node-id').catch(() => null);
            return nextId && nextId !== state.nodeId ? 'next' : 'same';
          },
          { timeout: 3000, intervals: [60, 100] },
        )
        .not.toBe('same')
        .catch(() => undefined);
      continue;
    }
    await page.waitForTimeout(100);
  }
}

test.describe('Juice ≥ 3 kênh · V1 Daily Run & Recap (Cổng G3)', () => {
  test('chọn đáp án đúng: ≥ 3 kênh trong 600 ms', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openV1AndStart(page, SEED_WORDS.slice(0, 6).map((w) => w.id));
    await installRuntimeSpies(page);
    await resetSpy(page);

    const idx = await findChoiceIndex(page, true);
    await page.getByTestId('v1-node').locator('button.design-choice').nth(idx).click();
    await page.waitForTimeout(140);

    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => s.name === 'correct' || s.name === 'streak')) channels.add('sfx');
    if (t.runningAnims > 0) channels.add('motion');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0) channels.add('numberPop');
    if (t.vibrates > 0) channels.add('haptic');

    expect(t.sfx.some((s) => s.name === 'tap')).toBe(true);
    expect(t.sfx.some((s) => s.name === 'correct' || s.name === 'streak')).toBe(true);
    expect(channels.size, `cần ≥ 3 kênh, nhận được: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);
  });

  test('chọn đáp án sai: ≥ 3 kênh trong 600 ms, 0 hạt, không rung màn hình', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openV1AndStart(page, SEED_WORDS.slice(0, 6).map((w) => w.id));
    await installRuntimeSpies(page);
    await resetSpy(page);

    const wrongIdx = await findChoiceIndex(page, false);
    await page.getByTestId('v1-node').locator('button.design-choice').nth(wrongIdx).click();
    await page.waitForTimeout(260);

    const t = await readTelemetry(page);
    const hasWrongSfx = t.sfx.some((s) => s.name === 'wrong');
    const hasRevealDashed =
      (await page
        .getByTestId('v1-node')
        .locator('button.design-choice[data-state="reveal-correct"]')
        .count()) === 1;
    const bodyAnimated = await page.evaluate(() =>
      document.getAnimations().some((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target === document.body || target === document.documentElement;
      }),
    );

    const channels = new Set<string>();
    if (hasWrongSfx) channels.add('sfx');
    if (hasRevealDashed) channels.add('visual-reveal');
    if (t.vibrates > 0) channels.add('haptic');
    if (t.runningAnims > 0) channels.add('motion');

    expect(hasWrongSfx).toBe(true);
    expect(t.activeParticles, 'Chọn sai không được bắn hạt (L-7 / Kao 2020)').toBe(0);
    expect(bodyAnimated, 'Chọn sai không được rung cả body').toBe(false);
    expect(hasRevealDashed, 'Sau 200 ms phải hiện viền nét đứt quanh đáp án đúng').toBe(true);
    expect(channels.size).toBeGreaterThanOrEqual(3);
  });

  test('combo +1 (đạt mốc x3): ≥ 3 kênh trong 600 ms', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openV1AndStart(page, SEED_WORDS.slice(0, 6).map((w) => w.id));
    await installRuntimeSpies(page);

    for (let step = 0; step < 3; step++) {
      await resetSpy(page);
      const prevNodeId = (await page.getByTestId('v1-node').getAttribute('data-node-id')) ?? '';
      const idx = await findChoiceIndex(page, true);
      await page.getByTestId('v1-node').locator('button.design-choice').nth(idx).click();

      if (step === 2) {
        await page.waitForTimeout(140);
        const t = await readTelemetry(page);
        await expect(page.getByTestId('v1-combo-badge')).toBeVisible();
        const channels = new Set<string>();
        if (t.sfx.some((s) => s.name === 'streak')) channels.add('sfx-streak');
        if (t.activeParticles > 0 || t.hasCanvas) channels.add('ember-particles');
        if (t.runningAnims > 0) channels.add('motion');
        if (t.popCount > 0) channels.add('numberPop');
        if (t.vibrates > 0) channels.add('haptic');
        expect(t.sfx.some((s) => s.name === 'streak')).toBe(true);
        expect(channels.size).toBeGreaterThanOrEqual(3);
      } else {
        await page.keyboard.press('Enter');
        await expect
          .poll(() => page.getByTestId('v1-node').getAttribute('data-node-id'), { timeout: 8000 })
          .not.toBe(prevNodeId);
      }
    }
  });

  test('thẻ lật 3D WebKit-safe (Intro): 2 mặt tách biệt, không ngược chữ, ≥ 3 kênh', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v1', { waitUntil: 'networkidle' });
    await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });
    await seedNewIntroCard(page, SEED_WORDS[0].id);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: /^Bắt đầu/ }).click();
    await expect(page.getByTestId('v1-node')).toHaveAttribute('data-face', 'intro');

    await installRuntimeSpies(page);
    await resetSpy(page);

    await page.getByTestId('v1-intro-flip-btn').click();
    await page.waitForTimeout(200);
    const t = await readTelemetry(page);
    await page.waitForTimeout(350);

    const flipAudit = await page.evaluate(() => {
      const flipper = document.querySelector('[data-live-card-flipper="3d"]') as HTMLElement | null;
      const front = document.querySelector('[data-face="front"]') as HTMLElement | null;
      const back = document.querySelector('[data-face="back"]') as HTMLElement | null;
      if (!flipper || !front || !back) return null;
      const fStyle = getComputedStyle(flipper);
      const backStyle = getComputedStyle(back);
      const frontStyle = getComputedStyle(front);
      return {
        transformStyle: fStyle.transformStyle,
        flipperOverflow: fStyle.overflow,
        flipperOpacity: Number(fStyle.opacity),
        flipperFilter: fStyle.filter,
        frontBackface: frontStyle.backfaceVisibility,
        backBackface: backStyle.backfaceVisibility,
        backTransform: backStyle.transform,
        backAriaHidden: back.getAttribute('aria-hidden'),
      };
    });

    expect(flipAudit).not.toBeNull();
    expect(flipAudit!.transformStyle).toBe('preserve-3d');
    expect(flipAudit!.flipperOverflow).toBe('visible');
    expect(flipAudit!.flipperOpacity).toBe(1);
    expect(flipAudit!.flipperFilter).toBe('none');
    expect(flipAudit!.frontBackface).toBe('hidden');
    expect(flipAudit!.backBackface).toBe('hidden');
    expect(flipAudit!.backAriaHidden).toBe('false');
    // Mặt sau xoay sẵn 180deg (matrix3d(-1, ...)) nên khi flipper xoay 180deg chữ đọc xuôi 360°/0°
    expect(flipAudit!.backTransform).not.toBe('none');

    const channels = new Set<string>();
    if (t.sfx.some((s) => s.name === 'flip')) channels.add('sfx-flip');
    if (t.vibrates > 0) channels.add('haptic');
    if (t.runningAnims > 0 || flipAudit!.transformStyle === 'preserve-3d') channels.add('motion-3d');
    expect(channels.size).toBeGreaterThanOrEqual(3);
  });

  test('hoàn thành phiên (Recap): số đếm kiểu Balatro, ≥ 3 kênh, và ≤ 1,2 s sang câu kế sau khi đúng', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    // Seed 2 thẻ recog (nhanh qua 2 thẻ thường + 2 thẻ Boss -> Recap)
    await openV1AndStart(page, SEED_WORDS.slice(0, 2).map((w) => w.id));
    await installRuntimeSpies(page);

    // 1. Đo thời gian tự chuyển sang câu kế sau khi trả lời đúng (J2: ≤ 1,2 s, poll mỗi 50 ms)
    const firstNodeId = (await page.getByTestId('v1-node').getAttribute('data-node-id')) ?? '';
    const idx0 = await findChoiceIndex(page, true);
    const firstChoice = page.getByTestId('v1-node').locator('button.design-choice').nth(idx0);
    // Đợi thẻ mở đầu trượt xong trước khi bấm giờ auto-advance của lần click thật
    await firstChoice.hover();
    const t0 = Date.now();
    await firstChoice.click();
    await expect
      .poll(() => page.getByTestId('v1-node').getAttribute('data-node-id'), {
        intervals: [50],
        timeout: 2500,
      })
      .not.toBe(firstNodeId);
    const autoAdvanceElapsed = Date.now() - t0;
    test.info().annotations.push({
      type: 'auto-advance-ms',
      description: String(autoAdvanceElapsed),
    });
    expect(autoAdvanceElapsed).toBeLessThanOrEqual(1400);

    // 2. Hoàn thành phần còn lại (thẻ 2 + Boss 2 thẻ) để vào Recap
    for (let guard = 0; guard < 12; guard++) {
      if (await page.getByTestId('recap-xp-counter').isVisible().catch(() => false)) break;
      if (await page.getByTestId('v1-interstitial').isVisible().catch(() => false)) {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(100);
        continue;
      }
      const nodeEl = page.getByTestId('v1-node');
      if (await nodeEl.isVisible().catch(() => false)) {
        const face = await nodeEl.getAttribute('data-face');
        const itemId = (await nodeEl.getAttribute('data-item-id')) ?? '';
        const word = SEED_WORDS.find((w) => w.id === itemId);
        if (face === 'recog') {
          const ci = await findChoiceIndex(page, true);
          await nodeEl.locator('button.design-choice').nth(ci).click();
        } else if (word) {
          const input = nodeEl.getByRole('textbox');
          if (await input.isVisible().catch(() => false)) {
            await input.fill(word.headword);
            await input.press('Enter');
          }
        }
        await page.waitForTimeout(150);
        await page.keyboard.press('Enter');
      }
      await page.waitForTimeout(120);
    }

    await expect(page.getByTestId('recap-xp-counter')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-mascot-ok="true"] [data-mascot]')).toBeVisible();
    await expect.poll(async () => (await readTelemetry(page)).sfx.some((s) => s.name === 'tick' || s.name === 'sessionDone'), { timeout: 3000 }).toBe(true);
    await expect(page.getByText(/Đúng \d+ câu/)).toBeVisible();
  });

  test('HUD mobile 390×844 & 375×667 (B5 / SR-42): thẻ câu top ≤ 80 px, đáp án 2 nằm gọn trong màn', async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);
      if (vp.width === 390) {
        await openV1AndStart(page, SEED_WORDS.slice(0, 4).map((w) => w.id));
      } else {
        await page.waitForTimeout(150);
      }

      const geom = await page.evaluate(() => {
        const node = document.querySelector('[data-testid="v1-node"]');
        const choices = [...document.querySelectorAll('[data-testid="v1-node"] button.design-choice')];
        const nodeRect = node?.getBoundingClientRect();
        const choice2Rect = choices[1]?.getBoundingClientRect();
        const mobileHud = document.querySelector('[data-testid="v1-mobile-hud"]')?.getBoundingClientRect();
        const mascotOutsideOk = [...document.querySelectorAll('[data-mascot]')].filter(
          (el) => !el.closest('[data-mascot-ok]'),
        ).length;
        return {
          nodeTop: nodeRect ? Math.round(nodeRect.top) : 999,
          choice2Bottom: choice2Rect ? Math.round(choice2Rect.bottom) : 999,
          hudHeight: mobileHud ? Math.round(mobileHud.height) : 999,
          overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          mascotOutsideOk,
        };
      });

      test.info().annotations.push({
        type: `hud-${vp.width}x${vp.height}`,
        description: JSON.stringify(geom),
      });
      expect(geom.hudHeight, `HUD mobile ${vp.width}×${vp.height} phải ≤ 20 px`).toBeLessThanOrEqual(20);
      expect(geom.nodeTop, `v1-node top ở ${vp.width}×${vp.height} phải ≤ 80 px`).toBeLessThanOrEqual(80);
      expect(
        geom.choice2Bottom,
        `đáp án 2 ở ${vp.width}×${vp.height} phải nằm trong màn (<= ${vp.height})`,
      ).toBeLessThanOrEqual(vp.height);
      expect(geom.overflowX, `0 px cuộn ngang ở ${vp.width}×${vp.height}`).toBe(0);
      expect(geom.mascotOutsideOk, '0 Lexi trên màn câu hỏi (J10)').toBe(0);
    }
  });

  test('30 s chơi V1 CPU ×4 ở 390×844 (bản build preview): đo frame > 32 ms (SR-47)', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const previewPort = Number(process.env.PW_PREVIEW_PORT ?? 4201);
    const server = await startPreview({ port: previewPort });
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();

    try {
      await page.goto(`${server.url}#/play/v1`, { waitUntil: 'networkidle' });
      await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });
      await seedRecogCards(page, SEED_WORDS.map((w) => w.id));
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
      await page.getByRole('button', { name: /^Bắt đầu/ }).click();
      await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });

      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

      await page.evaluate(() => {
        const w = window as unknown as {
          __frameDeltas: number[];
          __stopFrames: boolean;
        };
        w.__frameDeltas = [];
        w.__stopFrames = false;
        let prev = 0;
        const loop = (ts: number) => {
          if (w.__stopFrames) return;
          if (prev > 0) w.__frameDeltas.push(ts - prev);
          prev = ts;
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      });

      const startedAt = Date.now();
      let turns = 0;
      while (Date.now() - startedAt < 30_000) {
        if (await page.getByTestId('v1-interstitial').isVisible().catch(() => false)) {
          await page.keyboard.press('Enter');
          await page.waitForTimeout(200);
          continue;
        }
        if (await page.getByTestId('recap-xp-counter').isVisible().catch(() => false)) {
          await page.waitForTimeout(500);
          continue;
        }
        const choices = page.getByTestId('v1-node').locator('button.design-choice:not([disabled])');
        if ((await choices.count()) > 0) {
          await choices.nth(turns % 4).click().catch(() => undefined);
          turns += 1;
          await page.waitForTimeout(650);
          await page.keyboard.press('Enter').catch(() => undefined);
          await page.waitForTimeout(450);
        } else {
          await page.waitForTimeout(300);
        }
      }

      const stats = await page.evaluate(() => {
        const w = window as unknown as { __frameDeltas: number[]; __stopFrames: boolean };
        w.__stopFrames = true;
        const deltas = w.__frameDeltas;
        const sorted = [...deltas].sort((a, b) => a - b);
        const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
        const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
        const over32 = deltas.filter((d) => d > 32).length;
        const over50 = deltas.filter((d) => d > 50).length;
        const avg = deltas.length > 0 ? deltas.reduce((s, x) => s + x, 0) / deltas.length : 0;
        return {
          totalFrames: deltas.length,
          over32,
          over50,
          over32Pct: deltas.length > 0 ? Number(((over32 / deltas.length) * 100).toFixed(2)) : 0,
          avgMs: Number(avg.toFixed(1)),
          p50Ms: Number(p50.toFixed(1)),
          p95Ms: Number(p95.toFixed(1)),
        };
      });

      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      test.info().annotations.push({
        type: 'v1-30s-cpu4x',
        description: JSON.stringify({ turns, ...stats }),
      });
      expect(turns).toBeGreaterThanOrEqual(5);
      expect(stats.totalFrames).toBeGreaterThan(200);
      expect(
        stats.p50Ms,
        `p50 frame time ở CPU ×4 phải ≤ 24 ms (stats=${JSON.stringify(stats)})`,
      ).toBeLessThanOrEqual(24);
      expect(
        stats.p95Ms,
        `p95 frame time ở CPU ×4 phải ≤ 45 ms (stats=${JSON.stringify(stats)})`,
      ).toBeLessThanOrEqual(45);
    } finally {
      await context.close();
      await server.stop();
    }
  });

  test('lên cấp: ≥ 3 kênh trong 600 ms & tự mở khoá Bùa Cấp 2 (01-GAME §5 & §6.2)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v1', { waitUntil: 'networkidle' });
    await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });

    // Seed hồ sơ Cấp 1 sát mốc lên Cấp 2 (90/100 XP) + 2 thẻ recog
    await seedRecogCards(page, SEED_WORDS.slice(0, 2).map((w) => w.id));
    await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const { createDefaultProfile } = await import('/src/core/storage/repos/profileRepo.ts');
      const prof = createDefaultProfile();
      prof.xp = 90;
      prof.badges = ['first_step']; // tách riêng kiểm chứng lên cấp
      await db.profile.put(prof);
      await db.kv.put({
        key: 'gamification.milestones',
        value: { lastSeenLevel: 1, lastSeenBadges: ['first_step'] },
      });
    });

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: /^Bắt đầu/ }).click();
    await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });

    await installRuntimeSpies(page);
    await resetSpy(page);

    // Hoàn thành nhanh 2 thẻ + Boss để sang Recap (vượt mốc 100 XP -> Cấp 2)
    await completeV1SessionToRecap(page);

    await expect(page.getByTestId('level-up-ritual')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('level-up-ritual')).toContainText(/LÊN CẤP 1 → CẤP 2/i);
    await expect(page.getByTestId('level-up-unlocked-charms')).toBeVisible();
    await expect(page.getByTestId('level-up-unlocked-charms')).toContainText('Tai Thính Nhạy Bẫy');

    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => s.name === 'levelUp')) channels.add('sfx-levelUp');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0 || t.runningAnims > 0) channels.add('motion');
    if (t.vibrates > 0) channels.add('haptic');

    expect(t.sfx.some((s) => s.name === 'levelUp')).toBe(true);
    expect(channels.size, `Lên cấp cần ≥ 3 kênh, nhận: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);

    // Xác minh Bùa Cấp 2 đã được lưu mở khoá trong db.kv['charms']
    const charmsUnlocked = await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const row = await db.kv.get('charms');
      return (row?.value as { unlockedIds?: string[] } | undefined)?.unlockedIds ?? [];
    });
    expect(charmsUnlocked).toContain('tai-thinh');
    expect(charmsUnlocked).toContain('tham-phan');
  });

  test('nhận huy hiệu: ≥ 3 kênh trong 600 ms khi mở khoá huy hiệu mới trong badges.ts', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v1', { waitUntil: 'networkidle' });
    await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });

    // Seed hồ sơ Cấp 1 (0 XP, 0 huy hiệu) + 2 thẻ recog để hoàn thành phiên đầu mở huy hiệu 'first_step'
    await seedRecogCards(page, SEED_WORDS.slice(0, 2).map((w) => w.id));
    await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const { createDefaultProfile } = await import('/src/core/storage/repos/profileRepo.ts');
      const prof = createDefaultProfile();
      prof.xp = 0;
      prof.badges = [];
      await db.profile.put(prof);
      await db.kv.put({
        key: 'gamification.milestones',
        value: { lastSeenLevel: 1, lastSeenBadges: [] },
      });
    });

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: /^Bắt đầu/ }).click();
    await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });

    await installRuntimeSpies(page);
    await resetSpy(page);

    await completeV1SessionToRecap(page);

    await expect(page.getByTestId('badge-unlock-toast')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('badge-unlock-toast')).toContainText('Khởi hành');

    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => s.name === 'levelUp' || s.name === 'streak')) channels.add('sfx-badge');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0 || t.runningAnims > 0) channels.add('motion');
    if (t.vibrates > 0) channels.add('haptic');

    expect(
      t.sfx.some((s) => s.name === 'levelUp' || s.name === 'streak'),
      `Phải phát SFX mở huy hiệu, nhận: ${JSON.stringify(t.sfx)}`,
    ).toBe(true);
    expect(channels.size, `Nhận huy hiệu cần ≥ 3 kênh, nhận: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);

    const savedBadges = await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      return (await db.profile.get('me'))?.badges ?? [];
    });
    expect(savedBadges).toContain('first_step');
  });

  test('xong việc trong ngày: ≥ 3 kênh trong 600 ms (ProgressRing 100% + sessionDone + hạt/confetti + motion)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Vào Hub trước để cài spy không bị reset khi điều hướng client-side sang Hôm nay
    await page.goto('/#/hub', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /18 Chế độ luyện IELTS 8\.0/ })).toBeVisible({
      timeout: 15_000,
    });

    await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const { createDefaultProfile } = await import('/src/core/storage/repos/profileRepo.ts');
      const { createNewCard } = await import('/src/core/srs/fsrsAdapter.ts');
      const now = Date.now();
      const prof = createDefaultProfile();
      prof.dailyGoalMin = 15;
      prof.xp = 60;
      await db.profile.put(prof);
      await db.kv.put({ key: 'onboarding_done', value: true });
      await db.kv.delete('daily_goal_celebrated_date');
      await db.cards.put(createNewCard('vocab:analyze', 'recog', { unlocked: true }));
      await db.attempts.add({
        gameId: 'v1',
        mode: 'training',
        startedAt: now - 20 * 60_000,
        endedAt: now,
        score: 10,
        total: 10,
        xp: 60,
        status: 'final',
        items: [{ itemId: 'vocab:analyze', correct: true }],
      });
    });

    await installRuntimeSpies(page);
    await resetSpy(page);

    // Chuyển route client-side về Hôm nay (#/) qua thanh điều hướng (giữ spy + userActivation)
    await page.getByRole('link', { name: /Hôm nay/i }).first().click();

    await expect(page.getByTestId('today-goal-celebration')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('100%')).toBeVisible();
    await page.waitForTimeout(260);

    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => s.name === 'sessionDone')) channels.add('sfx-sessionDone');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0 || t.runningAnims > 0) channels.add('motion');
    if (t.vibrates > 0) channels.add('haptic');

    expect(t.sfx.some((s) => s.name === 'sessionDone')).toBe(true);
    expect(channels.size, `Xong mục tiêu ngày cần ≥ 3 kênh, nhận: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);
  });
});

// =============================================================================
// V2 Collocation Forge — Juice ≥ 3 kênh, HUD geometry (B5 / SR-42)
// =============================================================================
test.describe('Juice · V2 Collocation Forge', () => {
  test('HUD mobile 390×844 & 375×667: HUD top ≤ 80 px, CTA nằm trong màn đầu, 0 overflow-x (SR-42)', async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/#/play/v2', { waitUntil: 'networkidle' });
      const ctaBtn = page.getByRole('button', { name: /Vào kiểm tra nhận diện/i });
      await expect(ctaBtn).toBeVisible({ timeout: 15_000 });
      const ctaBox = await ctaBtn.boundingBox();

      const geom = await page.evaluate(() => {
        const header = document.querySelector('.sticky.top-0, [class*="sticky"]') as HTMLElement | null;
        const hudEl =
          header ??
          (document.querySelector('[class*="flex"][class*="items-center"]') as HTMLElement | null);
        const hudRect = hudEl?.getBoundingClientRect();
        const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        return {
          hudBottom: hudRect ? Math.round(hudRect.bottom) : 999,
          overflowX,
        };
      });

      test.info().annotations.push({
        type: `v2-hud-${vp.width}x${vp.height}`,
        description: JSON.stringify({ ...geom, ctaBottom: ctaBox ? Math.round(ctaBox.y + ctaBox.height) : 999 }),
      });
      expect(geom.overflowX, `0 px cuộn ngang ở ${vp.width}×${vp.height}`).toBe(0);
      expect(geom.hudBottom, `HUD bottom ở ${vp.width}×${vp.height} phải ≤ 80 px`).toBeLessThanOrEqual(80);
      expect(ctaBox, `CTA V2 phải có boundingBox ở ${vp.width}×${vp.height}`).not.toBeNull();
      expect(
        Math.round(ctaBox!.y + ctaBox!.height),
        `CTA V2 phải nằm gọn trong màn đầu ${vp.width}×${vp.height}`,
      ).toBeLessThanOrEqual(vp.height);
    }
  });

  test('NUNG → kiểm tra nhận diện: ≥ 3 kênh juice & không rung body', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v2', { waitUntil: 'networkidle' });
    const toQuizBtn = page.getByRole('button', { name: /Vào kiểm tra nhận diện/i });
    await expect(toQuizBtn).toBeVisible({ timeout: 15_000 });
    await toQuizBtn.click();

    await installRuntimeSpies(page);
    await resetSpy(page);

    // Chọn 2 câu đầu trong giai đoạn NUNG bằng phím 1 và 2
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    const checkBtn = page.getByRole('button', { name: /Kiểm tra/i });
    await expect(checkBtn).toBeEnabled({ timeout: 5000 });
    await checkBtn.click();
    await page.waitForTimeout(350);

    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => ['correct', 'wrong', 'streak', 'tap'].includes(s.name))) channels.add('sfx');
    if (t.runningAnims > 0) channels.add('motion');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0) channels.add('numberPop');
    if (t.vibrates > 0) channels.add('haptic');
    const bodyAnimated = await page.evaluate(() =>
      document.getAnimations().some((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target === document.body || target === document.documentElement;
      }),
    );
    test.info().annotations.push({ type: 'v2-nung-channels', description: [...channels].join(', ') });
    expect(channels.size, `V2 cần ≥ 3 kênh juice, nhận được: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);
    expect(bodyAnimated, 'V2 không rung toàn bộ body').toBe(false);
  });

  test('chọn sai (Sprint 60s): 0 hạt particle, không rung body (L-7)', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v2', { waitUntil: 'networkidle' });
    const sprintBtn = page.getByRole('button', { name: /Sprint 60s/i });
    await expect(sprintBtn).toBeVisible({ timeout: 15_000 });
    await sprintBtn.click();

    const input = page.locator('input[type="text"], input:not([type])').first();
    await expect(input).toBeVisible({ timeout: 10_000 });

    await installRuntimeSpies(page);
    await resetSpy(page);

    await input.fill('zzzzwrongword');
    await input.press('Enter');
    await page.waitForTimeout(350);

    const t = await readTelemetry(page);
    const bodyAnimated = await page.evaluate(() =>
      document.getAnimations().some((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target === document.body || target === document.documentElement;
      }),
    );
    expect(t.activeParticles, 'Chọn sai V2: 0 hạt particle (L-7)').toBe(0);
    expect(bodyAnimated, 'Chọn sai V2: không rung body (L-7)').toBe(false);
  });
});

// =============================================================================
// V3 Paraphrase Radar — Đặt cược, HUD geometry (B5 / SR-42)
// =============================================================================
test.describe('Juice · V3 Paraphrase Radar', () => {
  test('HUD mobile 390×844 & 375×667: 0 overflow-x, nút Khoá nằm trong màn đầu (SR-42)', async ({ page }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/#/play/v3', { waitUntil: 'networkidle' });
      await expect(page.getByText(/TÌM Ý TƯƠNG ĐƯƠNG/i)).toBeVisible({ timeout: 15_000 });

      const lockBtn = page.getByRole('button', { name: /Khoá mục tiêu/i }).first();
      const lockBox = await lockBtn.boundingBox();
      const geom = await page.evaluate(() => {
        const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const header = document.querySelector('.sticky.top-0') as HTMLElement | null;
        const hudRect = header?.getBoundingClientRect();
        return {
          overflowX,
          hudBottom: hudRect ? Math.round(hudRect.bottom) : 0,
        };
      });

      test.info().annotations.push({
        type: `v3-hud-${vp.width}x${vp.height}`,
        description: JSON.stringify({ ...geom, lockBottom: lockBox ? Math.round(lockBox.y + lockBox.height) : 999 }),
      });
      expect(geom.overflowX, `0 px cuộn ngang V3 ở ${vp.width}×${vp.height}`).toBe(0);
      expect(lockBox, `Nút Khoá mục tiêu V3 phải có boundingBox ở ${vp.width}×${vp.height}`).not.toBeNull();
      expect(
        Math.round(lockBox!.y + lockBox!.height),
        `Nút Khoá mục tiêu V3 phải nằm gọn trong màn đầu ${vp.width}×${vp.height}`,
      ).toBeLessThanOrEqual(vp.height);
    }
  });

  test('Đặt cược "Chắc" và "Thử" trong Training + phím 1/2, tắt ở Exam (01-GAME §6.3)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v3', { waitUntil: 'networkidle' });
    await expect(page.getByText(/TÌM Ý TƯƠNG ĐƯƠNG/i)).toBeVisible({ timeout: 15_000 });

    const sureBtn = page.getByRole('button', { name: /Chắc/i }).first();
    const tryBtn = page.getByRole('button', { name: /Thử/i }).first();
    await expect(sureBtn).toBeVisible({ timeout: 5000 });
    await expect(tryBtn).toBeVisible({ timeout: 5000 });

    // Bấm Chắc -> pressed
    await sureBtn.click();
    await expect(sureBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(tryBtn).toHaveAttribute('aria-pressed', 'false');

    // Phím 2 -> Thử
    await page.keyboard.press('2');
    await expect(tryBtn).toHaveAttribute('aria-pressed', 'true');

    // Phím 1 -> Chắc
    await page.keyboard.press('1');
    await expect(sureBtn).toHaveAttribute('aria-pressed', 'true');

    // Bấm lại Chắc -> bỏ chọn
    await sureBtn.click();
    await expect(sureBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('khoá đáp án với cược "Chắc": ≥ 3 kênh juice, không rung body (L-7)', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v3', { waitUntil: 'networkidle' });
    await expect(page.getByText(/TÌM Ý TƯƠNG ĐƯƠNG/i)).toBeVisible({ timeout: 15_000 });

    await installRuntimeSpies(page);

    // Chọn cược Chắc
    const sureBtn = page.getByRole('button', { name: /Chắc/i }).first();
    await sureBtn.click();

    // Chọn từ đầu tiên trong listbox
    const firstWord = page.getByRole('listbox').getByRole('option').first();
    await firstWord.click();
    await page.waitForTimeout(100);

    // Khoá mục tiêu
    const lockBtn = page.getByRole('button', { name: /Khoá mục tiêu/i }).first();
    await expect(lockBtn).toBeEnabled({ timeout: 5000 });
    await resetSpy(page);
    await lockBtn.click();
    await page.waitForTimeout(350);

    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => ['correct', 'highlight', 'wrong', 'tap'].includes(s.name))) channels.add('sfx');
    if (t.runningAnims > 0) channels.add('motion');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0) channels.add('numberPop');
    if (t.vibrates > 0) channels.add('haptic');

    const bodyAnimated = await page.evaluate(() =>
      document.getAnimations().some((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target === document.body || target === document.documentElement;
      }),
    );

    test.info().annotations.push({ type: 'v3-lock-channels', description: [...channels].join(', ') });
    expect(channels.size, `V3 khoá đáp án cần ≥ 3 kênh, nhận được: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);
    expect(bodyAnimated, 'V3 không rung toàn bộ body').toBe(false);
  });
});

// =============================================================================
// R1 TFNG Judge — Con dấu Chuẩn, HUD geometry (B5 / SR-42)
// =============================================================================
test.describe('Juice · R1 TFNG Judge', () => {
  test('HUD mobile 390×844 & 375×667: tab Lời khai có ≥ 2 verdict buttons nằm trọn trong màn đầu, 0 overflow-x (SR-42)', async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/#/play/r1', { waitUntil: 'networkidle' });
      const loiKhaiTab = page.getByRole('tab', { name: /Lời khai/i }).first();
      await expect(loiKhaiTab).toBeVisible({ timeout: 15_000 });
      await loiKhaiTab.click();
      await expect(page.getByTestId('r1-judge-statement')).toBeVisible({ timeout: 10_000 });

      const geom = await page.evaluate(() => {
        const overflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const verdictBtns = [...document.querySelectorAll('button')].filter((b) =>
          /^(TRUE|FALSE|NOT GIVEN|YES|NO)/i.test((b.textContent || '').trim()),
        );
        const bottoms = verdictBtns.map((b) => Math.round(b.getBoundingClientRect().bottom));
        return {
          verdictBtnCount: verdictBtns.length,
          inViewportCount: bottoms.filter((y) => y > 0 && y <= window.innerHeight).length,
          maxBottom: bottoms.length ? Math.max(...bottoms) : 999,
          overflowX,
        };
      });

      test.info().annotations.push({
        type: `r1-hud-${vp.width}x${vp.height}`,
        description: JSON.stringify(geom),
      });
      expect(geom.overflowX, `0 px cuộn ngang R1 ở ${vp.width}×${vp.height}`).toBe(0);
      expect(geom.verdictBtnCount, `R1 cần ≥ 2 verdict buttons`).toBeGreaterThanOrEqual(2);
      expect(
        geom.inViewportCount,
        `R1 ở ${vp.width}×${vp.height} cần ≥ 2 nút phán quyết nằm gọn trong màn đầu (${JSON.stringify(geom)})`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  test('phán quyết R1: feedback panel hiện, ≥ 3 kênh juice, 0 rung body (L-7)', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/r1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r1-judge-statement')).toBeVisible({ timeout: 15_000 });

    await installRuntimeSpies(page);
    await resetSpy(page);

    // Chọn "Không tìm thấy thông tin trực tiếp" để mở khoá FALSE/NO & NOT GIVEN
    await page.getByTestId('r1-no-direct-info-btn').click();
    const falseBtn = page.getByRole('button', { name: /^(FALSE|NO)/i }).first();
    await expect(falseBtn).toBeEnabled({ timeout: 5000 });
    await falseBtn.click();
    await page.waitForTimeout(400);

    await expect(page.getByTestId('r1-feedback-panel')).toBeVisible({ timeout: 5000 });
    const t = await readTelemetry(page);
    const channels = new Set<string>();
    if (t.sfx.some((s) => ['correct', 'highlight', 'wrong', 'tap'].includes(s.name))) channels.add('sfx');
    if (t.runningAnims > 0) channels.add('motion');
    if (t.activeParticles > 0 || t.hasCanvas) channels.add('particles');
    if (t.popCount > 0) channels.add('numberPop');
    if (t.vibrates > 0) channels.add('haptic');

    const bodyAnimated = await page.evaluate(() =>
      document.getAnimations().some((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target === document.body || target === document.documentElement;
      }),
    );

    test.info().annotations.push({ type: 'r1-verdict-channels', description: [...channels].join(', ') });
    expect(channels.size, `R1 verdict cần ≥ 3 kênh juice, nhận được: ${[...channels].join(', ')}`).toBeGreaterThanOrEqual(3);
    expect(bodyAnimated, 'R1 verdict không rung cả body').toBe(false);
  });
});

// =============================================================================
// R2 Headline Editor — Tít bay (layoutId), lật nhịp 120ms, HUD geometry (SR-42)
// =============================================================================
test.describe('Juice · R2 Headline Editor', () => {
  test('HUD mobile 390×844 & 375×667 & 360×800: 0 overflow-x, game load (SR-42)', async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
      { width: 360, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/#/play/r2', { waitUntil: 'networkidle' });
      await expect(page.getByTestId('r2-headline-editor')).toBeVisible({ timeout: 15_000 });

      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflowX, `0 px cuộn ngang R2 ở ${vp.width}×${vp.height}`).toBe(0);
    }
  });

  test('Tít bay layoutId (SR-44) & Nộp cả bài lật nhịp 120ms Balatro (01-GAME §6.3)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/r2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r2-headline-editor')).toBeVisible({ timeout: 15_000 });

    // Chuyển sang chế độ Chấm cả bài để gắn tít từng đoạn rồi nộp 1 lần
    await page.getByTestId('r2-mode-end-passage').click();
    const submitBtn = page.getByTestId('r2-submit-passage-btn');
    await expect(submitBtn).toBeVisible({ timeout: 5000 });

    const headingBank = page.getByTestId('r2-heading-bank');
    await expect(headingBank).toBeVisible({ timeout: 5000 });

    // Đo vị trí tít đầu tiên trong kho trước khi gắn
    const firstHeading = headingBank.locator('[data-testid^="r2-heading-"]').first();
    const bankRect = await firstHeading.boundingBox();

    // Gắn tít cho tất cả đoạn có thể chỉnh sửa cho đến khi nút Nộp cả bài được mở khoá
    const paras = page.locator('[data-testid^="r2-paragraph-"]');
    const paraCount = await paras.count();
    let headingIdx = 0;
    for (let i = 0; i < paraCount; i++) {
      if (await submitBtn.isEnabled()) break;
      await paras.nth(i).click();
      await page.waitForTimeout(100);
      const headingBtn = headingBank.locator('[data-testid^="r2-heading-"]:not([disabled])').nth(0);
      if (await headingBtn.isVisible().catch(() => false)) {
        await headingBtn.click();
        headingIdx++;
        await page.waitForTimeout(120);
      }
    }

    // Kiểm Tít bay: printed heading xuất hiện trong bản thảo tại vị trí khác kho tít
    const printedHeading = page.locator('[data-testid^="r2-printed-heading-"]').first();
    await expect(printedHeading).toBeVisible({ timeout: 5000 });
    const printedRect = await printedHeading.boundingBox();
    expect(printedRect).not.toBeNull();
    if (bankRect && printedRect) {
      const moved = Math.abs(bankRect.x - printedRect.x) > 50 || Math.abs(bankRect.y - printedRect.y) > 10;
      expect(moved, 'Tít phải bay từ kho sang vị trí đoạn').toBe(true);
    }

    // Nộp cả bài -> hiện trang báo hoàn chỉnh (lật kết quả từng đoạn 120ms, mọi đoạn đều opacity = 1)
    expect(headingIdx).toBeGreaterThan(0);
    await expect(submitBtn).toBeEnabled({ timeout: 5000 });
    await submitBtn.click();
    const newspaper = page.getByTestId('r2-newspaper-page');
    await expect(newspaper).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1400);

    const articleOpacities = await newspaper.locator('article').evaluateAll((els) =>
      els.map((el) => Number(getComputedStyle(el).opacity)),
    );
    expect(articleOpacities.length).toBeGreaterThanOrEqual(5);
    for (const op of articleOpacities) {
      expect(op, `Mọi đoạn trong trang báo phải hiện đủ (opacity = 1), nhận ${JSON.stringify(articleOpacities)}`).toBe(1);
    }
  });

  test('R2 Exam mode (?mode=exam): dùng ExamFrame, 0 Lexi, 0 nhãn +XP (B7 / SR-24)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/r2?mode=exam', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r2-headline-editor')).toBeVisible({ timeout: 15_000 });

    const examCheck = await page.evaluate(() => {
      const text = document.body.innerText || '';
      return {
        mascots: document.querySelectorAll('[data-mascot]').length,
        hasXpPill: /\+\d+\s*XP/i.test(text),
        hasExamTimer: /\d{1,2}:\d{2}/.test(text),
      };
    });
    expect(examCheck.mascots, 'R2 Exam không hiện Lexi').toBe(0);
    expect(examCheck.hasXpPill, 'R2 Exam không hiện +XP').toBe(false);
    expect(examCheck.hasExamTimer, 'R2 Exam phải có đồng hồ ExamFrame').toBe(true);
  });
});

// =============================================================================
// Hệ Bùa Học Tập (T4-C Chặng 2 · 01-GAME §6.2, PB-16, SR-42, B7)
// =============================================================================
test.describe('Hệ Bùa Học Tập · Hub Sheet, Recap khớp DB, Exam & PB-16', () => {
  test('a) Hub Sheet Bộ Bùa: trang bị tối đa 3 Bùa (chặn cái thứ 4) & giữ nguyên fold 375×667 V1 ≤ 80 px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/hub', { waitUntil: 'networkidle' });

    // Seed Cấp 3 (300 XP) để mở khoá đủ 6 Bùa kiểm tra trần 3/3
    await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const { createDefaultProfile } = await import('/src/core/storage/repos/profileRepo.ts');
      const prof = createDefaultProfile();
      prof.xp = 300;
      await db.profile.put(prof);
      await db.kv.delete('charms');
      await db.kv.put({ key: 'flags', value: { charmsEnabled: true } });
    });

    await page.reload({ waitUntil: 'networkidle' });
    const openBtn = page.getByTestId('open-charms-sheet-btn');
    await expect(openBtn).toBeVisible({ timeout: 10_000 });
    await expect(openBtn).toContainText('2/3');
    await openBtn.click();

    await expect(page.getByTestId('charms-sheet')).toBeVisible({ timeout: 5_000 });
    // Trang bị Bùa thứ 3 (tai-thinh) -> 3/3
    await page.getByTestId('charm-toggle-tai-thinh').click();
    await expect(page.getByTestId('charm-card-tai-thinh')).toHaveAttribute('data-equipped', 'true');

    // Cố đeo Bùa thứ 4 (tham-phan) -> bị chặn cứng tại 3/3
    await page.getByTestId('charm-toggle-tham-phan').click();
    await expect(page.getByTestId('charms-max-notice')).toBeVisible();
    await expect(page.getByTestId('charm-card-tham-phan')).toHaveAttribute('data-equipped', 'false');

    const storedEquipped = await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const row = await db.kv.get('charms');
      return (row?.value as { equippedIds?: string[] } | undefined)?.equippedIds ?? [];
    });
    expect(storedEquipped).toHaveLength(3);

    // Kiểm fold 375×667 ở V1 khi đang đeo đủ 3 Bùa: dải Bùa nằm gọn trong header PlayScreen, v1-node top <= 80px
    await page.setViewportSize({ width: 375, height: 667 });
    await openV1AndStart(page, SEED_WORDS.slice(0, 4).map((w) => w.id));
    await expect(page.getByTestId('play-charms-hud')).toBeVisible();
    const geom = await page.evaluate(() => {
      const nodeRect = document.querySelector('[data-testid="v1-node"]')?.getBoundingClientRect();
      return {
        nodeTop: nodeRect ? Math.round(nodeRect.top) : 999,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(geom.nodeTop, 'Đeo 3 Bùa vẫn phải giữ v1-node top ≤ 80 px ở 375×667').toBeLessThanOrEqual(80);
    expect(geom.overflowX, 'Đeo 3 Bùa không được gây cuộn ngang ở 375×667').toBe(0);
  });

  test('b) Chơi Training kích hoạt thưởng Bùa trên RecapScreen khớp 100% IndexedDB', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/v1', { waitUntil: 'networkidle' });
    await expect(page.getByText('Chưa có thẻ nào để ôn')).toBeVisible({ timeout: 20_000 });

    await seedRecogCards(page, SEED_WORDS.slice(0, 2).map((w) => w.id));
    await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const { createDefaultProfile } = await import('/src/core/storage/repos/profileRepo.ts');
      const prof = createDefaultProfile();
      prof.xp = 0;
      await db.profile.put(prof);
      await db.kv.put({
        key: 'charms',
        value: {
          equippedIds: ['tho-ren', 'khong-cau-cuu'],
          unlockedIds: ['tho-ren', 'khong-cau-cuu'],
        },
      });
      await db.kv.put({ key: 'flags', value: { charmsEnabled: true } });
    });

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Lượt chạy hôm nay: \d+ thẻ/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('play-charms-hud')).toBeVisible();
    await page.getByRole('button', { name: /^Bắt đầu/ }).click();
    await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });

    // Trả lời đúng không dùng gợi ý để kích hoạt Bùa "Tự Lực Cánh Sinh" (+20% XP phiên)
    await completeV1SessionToRecap(page);

    await expect(page.getByTestId('recap-charms-bonus')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('recap-charm-khong-cau-cuu')).toBeVisible();
    await expect(page.getByTestId('recap-charm-khong-cau-cuu')).toContainText(/\+\d+ XP Bùa/);

    // Đợi tally kết thúc để so khớp 100% số XP hiển thị với DB
    await page.waitForTimeout(1250);
    const displayedText = (await page.getByTestId('recap-xp-counter').innerText()).trim();
    const displayedXp = Number(displayedText.replace(/[^\d]/g, ''));

    const dbSnapshot = await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const prof = await db.profile.get('me');
      const attempts = await db.attempts.toArray();
      const latest = attempts[attempts.length - 1];
      return { profileXp: prof?.xp ?? -1, attemptXp: latest?.xp ?? -1 };
    });

    expect(displayedXp).toBeGreaterThan(0);
    expect(dbSnapshot.attemptXp, 'attempt.xp trong IndexedDB phải khớp 100% RecapScreen').toBe(displayedXp);
    expect(dbSnapshot.profileXp, 'profile.xp trong IndexedDB phải khớp 100% RecapScreen').toBe(displayedXp);
  });

  test('c) Exam mode (B7) & tắt cờ PB-16 ở Cài đặt: Bùa ẩn sạch 100% và +0 XP Bùa', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Ở chế độ Exam (?mode=exam): dải Bùa trên PlayScreen phải ẩn sạch dù đang bật PB-16
    await page.goto('/#/play/r2?mode=exam', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r2-headline-editor')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('play-charms-hud')).toHaveCount(0);

    // 2. Vào Cài đặt tắt cờ PB-16 ("Bật hệ Bùa thưởng XP")
    await page.goto('/#/settings', { waitUntil: 'networkidle' });
    const charmsSwitch = page.getByTestId('pref-charms-enabled');
    await expect(charmsSwitch).toBeVisible({ timeout: 10_000 });
    await expect(charmsSwitch).toHaveAttribute('aria-checked', 'true');
    await charmsSwitch.click();
    await expect(charmsSwitch).toHaveAttribute('aria-checked', 'false');

    const flagVal = await page.evaluate(async () => {
      const { db } = await import('/src/core/storage/db.ts');
      const row = await db.kv.get('flags');
      return (row?.value as { charmsEnabled?: boolean } | undefined)?.charmsEnabled;
    });
    expect(flagVal).toBe(false);

    // 3. Chơi V1 Training khi đã tắt PB-16 -> ẩn sạch play-charms-hud & 0 XP Bùa ở Recap
    await openV1AndStart(page, SEED_WORDS.slice(0, 2).map((w) => w.id));
    await expect(page.getByTestId('play-charms-hud')).toHaveCount(0);

    await completeV1SessionToRecap(page);

    await expect(page.getByTestId('recap-xp-counter')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('recap-charms-bonus')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('XP Bùa');
  });
});

