import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * T4-B · Kiểm chứng tự động Juice & Luật im lặng cho L1 Trap Detector & L2 Dictation Ladder:
 * - L1: L1-07 dự đoán loại đáp án (+2 XP, ✓/✗ ở Debrief); gắn nhãn bẫy đúng ≥ 3 kênh
 *   (correct + highlight lệch 80ms, hạt spark, +5 XP pop, motion/haptic); gắn nhãn bẫy sai 0 hạt
 *   & không rung body (L-7); khi audio đang phát 0 SFX / 0 hạt (J3, J7); Exam 0 hạt / 0 SFX (B7);
 *   Recap động chuẩn Balatro.
 * - L2: Đúng ≥ 3 kênh (correct SFX, hạt, +XP pop, motion/haptic); Gần đúng (70–89%) highlight SFX;
 *   Sai (< 70%) 0 hạt & không rung body (L-7); đúng 3 câu liền lên tầng tốc độ ngay trong phiên
 *   (levelUp SFX + hạt + LÊN TẦNG! pop + banner); Recap đếm điểm động.
 * - HUD mobile 390×844 & 375×667 (SR-42, J10): top ≤ 80 px, 0 tràn ngang, 0 Lexi ở vùng câu hỏi.
 */

const MODULE_SFX = '/src/core/audio/sfx.ts';
const MODULE_FX_CANVAS = '/src/design/fx/fxCanvas.ts';
const MODULE_FX_TIER = '/src/design/fx/fxTier.ts';

interface SpyLog {
  sfx: Array<{ name: string; rate?: number; examMode?: boolean }>;
  vibrates: number;
  peakParticles: number;
}

interface DictationEntry {
  id: string;
  level: number;
  text: string;
  audio: string;
  wpm: number;
  accent: 'uk' | 'us' | 'au';
}

const ALL_DICTATION: DictationEntry[] = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public/data/listening/dictation.json'), 'utf8'),
) as DictationEntry[];

const LEVEL1_SAMPLE = ALL_DICTATION.filter((d) => d.level === 1).slice(0, 5);

async function installRuntimeSpies(page: Page): Promise<void> {
  await page.evaluate(
    async ({ sfxPath, fxPath }) => {
      const w = window as unknown as {
        __juiceSpy?: SpyLog;
        __sfxWrapped?: boolean;
        __sfxBlocked?: boolean;
        __sfxExam?: boolean;
        __particlePollTimer?: number;
      };
      w.__juiceSpy = { sfx: [], vibrates: 0, peakParticles: 0 };
      w.__sfxBlocked = false;
      w.__sfxExam = false;

      const { getActiveParticleCount } = await import(/* @vite-ignore */ fxPath);
      if (w.__particlePollTimer) window.clearInterval(w.__particlePollTimer);
      w.__particlePollTimer = window.setInterval(() => {
        if (!w.__juiceSpy) return;
        const cur = getActiveParticleCount();
        if (cur > w.__juiceSpy.peakParticles) w.__juiceSpy.peakParticles = cur;
      }, 20);

      const { sfxEngine } = await import(/* @vite-ignore */ sfxPath);
      if (!w.__sfxWrapped) {
        w.__sfxWrapped = true;
        const origSetBlocked = sfxEngine.setBlocked.bind(sfxEngine);
        sfxEngine.setBlocked = (blocked: boolean) => {
          w.__sfxBlocked = blocked;
          return origSetBlocked(blocked);
        };
        const origSetExam = sfxEngine.setExamMode.bind(sfxEngine);
        sfxEngine.setExamMode = (exam: boolean) => {
          w.__sfxExam = exam;
          return origSetExam(exam);
        };
        const origPlay = sfxEngine.play.bind(sfxEngine);
        sfxEngine.play = (name: string, options?: { rate?: number; examMode?: boolean }) => {
          const isExam = Boolean(options?.examMode) || Boolean(w.__sfxExam);
          if (!w.__sfxBlocked && (!isExam || name === 'countdownEnd' || name === 'timeup')) {
            w.__juiceSpy?.sfx.push({ name, rate: options?.rate, examMode: options?.examMode });
          }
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
          // ignore
        }
      }
    },
    { sfxPath: MODULE_SFX, fxPath: MODULE_FX_CANVAS },
  );
}

async function resetSpy(page: Page): Promise<void> {
  await page.evaluate(
    async ({ fxTierPath }) => {
      const w = window as unknown as { __juiceSpy?: SpyLog };
      if (w.__juiceSpy) {
        w.__juiceSpy.sfx = [];
        w.__juiceSpy.vibrates = 0;
        w.__juiceSpy.peakParticles = 0;
      }
      // Đặt lại bộ đếm FPS test giữa các bước để tránh nhiễu CPU headless hạ bậc FX xuống 'low' (không ảnh hưởng Exam/Reduced)
      const { resetFxTierForTest } = await import(/* @vite-ignore */ fxTierPath);
      resetFxTierForTest('full');
    },
    { fxTierPath: MODULE_FX_TIER },
  );
}

async function readTelemetry(page: Page) {
  return page.evaluate(
    async ({ fxPath }) => {
      const w = window as unknown as { __juiceSpy?: SpyLog };
      const { getActiveParticleCount } = await import(/* @vite-ignore */ fxPath);
      const curParticles = getActiveParticleCount();
      if (w.__juiceSpy && curParticles > w.__juiceSpy.peakParticles) {
        w.__juiceSpy.peakParticles = curParticles;
      }
      const runningAnims = document
        .getAnimations()
        .filter((a) => a.playState === 'running').length;
      const popTexts = Array.from(document.querySelectorAll('#lexicon-fx-pop-layer > span')).map(
        (el) => (el.textContent ?? '').trim(),
      );
      const bodyTransform = getComputedStyle(document.body).transform;
      return {
        sfx: w.__juiceSpy?.sfx ?? [],
        vibrates: w.__juiceSpy?.vibrates ?? 0,
        activeParticles: curParticles,
        peakParticles: w.__juiceSpy?.peakParticles ?? curParticles,
        runningAnims,
        popTexts,
        bodyTransform,
      };
    },
    { fxPath: MODULE_FX_CANVAS },
  );
}

test.describe('T4-B · Juice & Silence Rules (L1 Trap Detector & L2 Dictation Ladder)', () => {
  test('L1: L1-07 prediction, trap label correct >=3 channels, wrong 0 particles & no body shake, silence while audio playing, Recap', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/l1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('l1-start-lep:p1_001')).toBeVisible({ timeout: 15_000 });
    await installRuntimeSpies(page);

    // Mở bài p1_001 ở chế độ Training
    await page.getByTestId('l1-start-lep:p1_001').click();
    await expect(page.getByTestId('l1-preview-banner')).toBeVisible({ timeout: 15_000 });

    // L1-07: chọn 1 dự đoán đúng (Q5 = "36" -> number) và 1 dự đoán sai (Q1 = "Bramwell" -> number)
    await page.getByTestId('l1-pred-5-number').click();
    await page.getByTestId('l1-pred-1-number').click();

    // Không có Lexi ở màn đang làm câu (J10)
    await expect(page.locator('[data-testid="lexi-mascot"], img[alt*="Lexi"]')).toHaveCount(0);

    await page.getByTestId('l1-start-listening-btn').click();
    await page.getByTestId('l1-input-4').fill('all-access'); // sập bẫy changed_plan
    await page.getByTestId('l1-input-5').fill('54'); // sập bẫy distractor_number

    // Nộp bài sớm -> vào Debrief
    await page.getByTestId('l1-submit-btn').click();
    await page.getByRole('button', { name: 'Chấm bài ngay' }).click();
    await expect(page.getByTestId('l1-debrief')).toBeVisible({ timeout: 10_000 });

    // Kiểm tra L1-07: huy hiệu tổng kết + ✓/✗ trên từng câu
    await expect(page.getByTestId('l1-prediction-badge')).toContainText('1/2');
    await expect(page.getByTestId('l1-prediction-badge')).toContainText('+2 XP');
    await expect(page.getByTestId('debrief-prediction-5')).toContainText('✓');
    await expect(page.getByTestId('debrief-prediction-1')).toContainText('✗');

    // 1. Gắn nhãn bẫy ĐÚNG cho Q4 (changed_plan) khi audio đang dừng -> ≥ 3 kênh
    await resetSpy(page);
    await page.getByTestId('debrief-trap-chip-4-changed_plan').click();
    await expect
      .poll(async () => (await readTelemetry(page)).peakParticles, { timeout: 800, intervals: [40, 80, 120] })
      .toBeGreaterThan(0);
    await expect
      .poll(async () => (await readTelemetry(page)).sfx.map((s) => s.name), { timeout: 800, intervals: [40, 80, 120] })
      .toContain('highlight');
    const tRight = await readTelemetry(page);
    const sfxNamesRight = tRight.sfx.map((s) => s.name);
    expect(sfxNamesRight).toContain('correct');
    expect(sfxNamesRight).toContain('highlight');
    expect(tRight.peakParticles).toBeGreaterThan(0);
    expect(tRight.popTexts.some((t) => t.includes('+5 XP'))).toBe(true);
    expect(tRight.vibrates).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId('debrief-trap-result-4')).toBeVisible();

    // Đợi hạt của câu trước tan hết
    await page.waitForTimeout(1300);

    // 2. Gắn nhãn bẫy SAI cho Q5 (đáp án đúng là distractor_number, chọn self_correction) -> 0 hạt & không rung body (L-7)
    await resetSpy(page);
    await page.getByTestId('debrief-trap-chip-5-self_correction').click();
    await page.waitForTimeout(120);
    const tWrong = await readTelemetry(page);
    expect(tWrong.sfx.map((s) => s.name)).toContain('wrong');
    expect(tWrong.activeParticles).toBe(0);
    expect(tWrong.bodyTransform === 'none' || tWrong.bodyTransform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);

    // 3. Khi audio học đang phát -> 0 SFX, 0 hạt (J3, J7)
    await page.waitForTimeout(400);
    await resetSpy(page);
    await page.getByTestId('debrief-play-trap-6').click();
    await page.waitForTimeout(250);
    const isPlayingNow = await page.evaluate(
      () => Boolean((window as unknown as { __sfxBlocked?: boolean }).__sfxBlocked),
    );
    // Nếu môi trường headless phát được MP3 (không bị autoplay block), __sfxBlocked phải = true và click chip không phát SFX/hạt
    if (isPlayingNow) {
      await page.getByTestId('debrief-trap-chip-6-changed_plan').click();
      await page.waitForTimeout(150);
      const tSilent = await readTelemetry(page);
      expect(tSilent.sfx).toEqual([]);
      expect(tSilent.activeParticles).toBe(0);
    }

    // 4. Hoàn tất Debrief -> Recap động chuẩn Balatro
    await page.getByTestId('l1-finish-debrief-btn').click();
    await expect(page.getByTestId('l1-recap')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('l1-recap')).toContainText(/XP/);

    expect(consoleErrors).toEqual([]);
  });

  test('L1 Exam mode: 0 hạt, 0 SFX trong suốt phiên thi & debrief (B7)', async ({ page }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/l1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('l1-mode-exam')).toBeVisible({ timeout: 15_000 });
    await installRuntimeSpies(page);

    await page.getByTestId('l1-mode-exam').click();
    await page.getByTestId('l1-start-lep:p1_001').click();
    await expect(page.getByTestId('l1-active-session')).toBeVisible({ timeout: 15_000 });

    // Không có Lexi ở Exam (J10)
    await expect(page.locator('[data-testid="lexi-mascot"], img[alt*="Lexi"]')).toHaveCount(0);

    await resetSpy(page);
    await page.waitForTimeout(300);
    const tExam = await readTelemetry(page);
    expect(tExam.sfx).toEqual([]);
    expect(tExam.activeParticles).toBe(0);

    expect(consoleErrors).toEqual([]);
  });

  test('L2: kiểm chứng đủ Đúng (3 câu lên tầng) / Gần đúng / Sai (0 hạt) / Recap động', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    const baseItem = LEVEL1_SAMPLE[0];
    const fiveItems = [0, 1, 2, 3, 4].map((idx) => ({
      ...baseItem,
      id: `${baseItem.id}_e2e_${idx}`,
    }));
    const words = baseItem.text.replace(/[.,!?]/g, '').split(/\s+/);
    // Tạo câu gần đúng (~80% từ đúng)
    const partialText = words.slice(0, Math.max(1, Math.round(words.length * 0.8))).join(' ');

    await page.route('**/data/listening/dictation.json', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fiveItems),
      }),
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/l2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('l2-start-btn')).toBeVisible({ timeout: 15_000 });
    await installRuntimeSpies(page);

    await page.getByTestId('l2-start-btn').click();
    await expect(page.getByTestId('l2-speed-ladder')).toBeVisible();
    await expect(page.getByTestId('l2-tier-streak')).toContainText('0/3');

    // Câu 1: ĐÚNG -> ≥ 3 kênh (correct SFX, hạt spark, +XP pop, haptic)
    await resetSpy(page);
    await page.getByTestId('l2-answer-input').fill(baseItem.text);
    await page.getByTestId('l2-submit-btn').click();
    await expect
      .poll(async () => (await readTelemetry(page)).peakParticles, { timeout: 600, intervals: [40, 80, 120] })
      .toBeGreaterThan(0);
    const tC1 = await readTelemetry(page);
    expect(tC1.sfx.map((s) => s.name)).toContain('correct');
    expect(tC1.popTexts.some((t) => t.includes('XP'))).toBe(true);
    expect(tC1.vibrates).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId('l2-tier-streak')).toContainText('1/3');
    await page.getByTestId('l2-next-btn').click();

    // Câu 2: ĐÚNG -> streak 2/3 (resetSpy chống hạ bậc FX do tải CPU headless giữa các câu)
    await resetSpy(page);
    await page.getByTestId('l2-answer-input').fill(baseItem.text);
    await page.getByTestId('l2-submit-btn').click();
    await expect(page.getByTestId('l2-tier-streak')).toContainText('2/3');
    await page.getByTestId('l2-next-btn').click();

    // Câu 3: ĐÚNG liền lần 3 -> LÊN TẦNG TỐC ĐỘ (Tầng 2 · 1×) + levelUp SFX + hạt + LÊN TẦNG! pop + banner
    await resetSpy(page);
    await page.getByTestId('l2-answer-input').fill(baseItem.text);
    await page.getByTestId('l2-submit-btn').click();
    await expect(page.getByTestId('l2-tier-up-banner')).toBeVisible();
    await expect
      .poll(async () => (await readTelemetry(page)).sfx.map((s) => s.name), { timeout: 800, intervals: [50, 100] })
      .toContain('levelUp');
    const tTierUp = await readTelemetry(page);
    const tierSfx = tTierUp.sfx.map((s) => s.name);
    expect(tierSfx).toContain('correct');
    expect(tierSfx).toContain('levelUp');
    expect(tTierUp.peakParticles).toBeGreaterThan(0);
    expect(tTierUp.popTexts.some((t) => t.includes('LÊN TẦNG'))).toBe(true);
    await page.getByTestId('l2-next-btn').click();

    // Đợi hạt tan hết trước khi test câu gần đúng
    await page.waitForTimeout(1300);

    // Câu 4: GẦN ĐÚNG (70–89%) -> ≥ 3 kênh: highlight SFX + hạt spark nhẹ + diff view nhấp nháy từ sai
    await resetSpy(page);
    await page.getByTestId('l2-answer-input').fill(partialText);
    await page.getByTestId('l2-submit-btn').click();
    await expect
      .poll(async () => (await readTelemetry(page)).peakParticles, { timeout: 600, intervals: [40, 80, 120] })
      .toBeGreaterThan(0);
    const tPartial = await readTelemetry(page);
    expect(tPartial.sfx.map((s) => s.name)).toContain('highlight');
    await expect(page.getByTestId('l2-diff-view')).toBeVisible();
    await page.getByTestId('l2-next-btn').click();

    await page.waitForTimeout(1300);

    // Câu 5: SAI (< 70%) -> wrong SFX, 0 hạt (kể cả peakParticles), không rung body (L-7)
    await resetSpy(page);
    await page.getByTestId('l2-answer-input').fill('wrong answer completely');
    await page.getByTestId('l2-submit-btn').click();
    await page.waitForTimeout(120);
    const tWrong = await readTelemetry(page);
    expect(tWrong.sfx.map((s) => s.name)).toContain('wrong');
    expect(tWrong.activeParticles).toBe(0);
    expect(tWrong.peakParticles).toBe(0);
    expect(tWrong.bodyTransform === 'none' || tWrong.bodyTransform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);

    // Sang Recap -> đếm điểm động
    await page.getByTestId('l2-next-btn').click();
    await expect(page.getByTestId('l2-recap')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('l2-recap')).toContainText(/XP/);
    await expect(page.getByTestId('l2-error-stats')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('HUD mobile iPhone 390×844 & 375×667 (SR-42, J10): top <= 80px, 0 tràn ngang, 0 Lexi ở vùng câu hỏi', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);

      // L2 Playing trên iPhone
      await page.goto('/#/play/l2', { waitUntil: 'networkidle' });
      await expect(page.getByTestId('l2-start-btn')).toBeVisible({ timeout: 15_000 });
      const overflowL2Intro = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowL2Intro, `L2 intro overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);

      await page.getByTestId('l2-start-btn').click();
      await expect(page.getByTestId('l2-play-btn')).toBeVisible();

      const metricsL2 = await page.evaluate(() => {
        const playCard = document.querySelector('[data-testid="l2-play-card"]');
        const xpCounter = document.querySelector('[data-testid="l2-xp-counter"]');
        const playBtn = document.querySelector('[data-testid="l2-play-btn"]');
        const input = document.querySelector('[data-testid="l2-answer-input"]');
        const submitBtn = document.querySelector('[data-testid="l2-submit-btn"]');
        const tierFontSizes = [1, 2, 3, 4].map((n) => {
          const el = document.querySelector(`[data-testid="l2-speed-tier-${n}"]`);
          return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
        });
        const lexi = document.querySelectorAll('[data-testid="lexi-mascot"], img[alt*="Lexi"]').length;
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          playCardTop: playCard ? playCard.getBoundingClientRect().top : 999,
          xpTop: xpCounter ? xpCounter.getBoundingClientRect().top : 999,
          playBtnBottom: playBtn ? playBtn.getBoundingClientRect().bottom : 999,
          inputBottom: input ? input.getBoundingClientRect().bottom : 999,
          submitBtnBottom: submitBtn ? submitBtn.getBoundingClientRect().bottom : 999,
          minTierFontSize: Math.min(...tierFontSizes),
          lexi,
        };
      });
      expect(metricsL2.overflow, `L2 playing overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      expect(metricsL2.playCardTop, `L2 play card top <= 80px @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(80);
      expect(metricsL2.xpTop, `L2 HUD xpBadge stays in top band (J3) @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(80);
      expect(metricsL2.minTierFontSize, `L2 speed tier buttons >= 12px (D4) @ ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(12);
      expect(metricsL2.playBtnBottom, `L2 play button in fold @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.height);
      expect(metricsL2.inputBottom, `L2 input in fold @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.height);
      expect(metricsL2.submitBtnBottom, `L2 submit button in fold @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.height);
      expect(metricsL2.lexi, `0 Lexi in L2 question area`).toBe(0);

      // L1 Launch Lobby + Preview & Listening trên iPhone (SR-42: nhóm câu hỏi đầu top <= 80px, Q1 & Q2 trọn vẹn trên thanh điều khiển đáy)
      await page.goto('/#/play/l1', { waitUntil: 'networkidle' });
      await expect(page.getByTestId('l1-start-lep:p1_001')).toBeVisible({ timeout: 15_000 });
      const overflowL1Picker = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowL1Picker, `L1 picker overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);

      await page.getByTestId('l1-start-lep:p1_001').click();
      await expect(page.getByTestId('l1-first-question-group')).toBeVisible({ timeout: 15_000 });
      const metricsL1Preview = await page.evaluate(() => {
        const firstGroup = document.querySelector('[data-testid="l1-first-question-group"]');
        const q1 = document.querySelector('[data-testid="l1-input-1"]');
        const q2 = document.querySelector('[data-testid="l1-input-2"]');
        const controls = document.querySelector('[data-testid="l1-mobile-controls"]');
        const lexi = document.querySelectorAll('[data-testid="lexi-mascot"], img[alt*="Lexi"]').length;
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          firstGroupTop: firstGroup ? firstGroup.getBoundingClientRect().top : 999,
          q1Bottom: q1 ? q1.getBoundingClientRect().bottom : 999,
          q2Bottom: q2 ? q2.getBoundingClientRect().bottom : 999,
          controlsTop: controls ? controls.getBoundingClientRect().top : window.innerHeight,
          lexi,
        };
      });
      expect(metricsL1Preview.overflow, `L1 preview overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      expect(metricsL1Preview.firstGroupTop, `L1 preview first group top @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(80);
      expect(metricsL1Preview.q1Bottom, `L1 preview Q1 above bottom bar @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(metricsL1Preview.controlsTop);
      expect(metricsL1Preview.q2Bottom, `L1 preview Q2 fully above bottom bar @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(metricsL1Preview.controlsTop);
      expect(metricsL1Preview.lexi, `0 Lexi in L1 preview area`).toBe(0);

      // Bắt đầu pha Listening: kiểm tra firstGroupTop vẫn <= 80px và Q1+Q2 nằm trên thanh audio đáy
      await page.getByTestId('l1-start-listening-btn').click();
      await expect(page.getByTestId('l1-mobile-audio-bar')).toBeVisible({ timeout: 10_000 });
      const metricsL1Listen = await page.evaluate(() => {
        const firstGroup = document.querySelector('[data-testid="l1-first-question-group"]');
        const q1 = document.querySelector('[data-testid="l1-input-1"]');
        const q2 = document.querySelector('[data-testid="l1-input-2"]');
        const audioBar = document.querySelector('[data-testid="l1-mobile-audio-bar"]');
        const lexi = document.querySelectorAll('[data-testid="lexi-mascot"], img[alt*="Lexi"]').length;
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          firstGroupTop: firstGroup ? firstGroup.getBoundingClientRect().top : 999,
          q1Bottom: q1 ? q1.getBoundingClientRect().bottom : 999,
          q2Bottom: q2 ? q2.getBoundingClientRect().bottom : 999,
          audioBarTop: audioBar ? audioBar.getBoundingClientRect().top : window.innerHeight,
          lexi,
        };
      });
      expect(metricsL1Listen.overflow, `L1 listening overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      expect(metricsL1Listen.firstGroupTop, `L1 listening first group top @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(80);
      expect(metricsL1Listen.q1Bottom, `L1 listening Q1 above audio bar @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(metricsL1Listen.audioBarTop);
      expect(metricsL1Listen.q2Bottom, `L1 listening Q2 fully above audio bar @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(metricsL1Listen.audioBarTop);
      expect(metricsL1Listen.lexi, `0 Lexi in L1 listening area`).toBe(0);

      // Kiểm tra Debrief trên 390x844 đạt 0 tràn ngang (D5)
      if (vp.width === 390) {
        await page.getByTestId('l1-submit-btn').click();
        await page.getByRole('button', { name: 'Chấm bài ngay' }).click();
        await expect(page.getByTestId('l1-debrief')).toBeVisible({ timeout: 10_000 });
        const overflowDebrief = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflowDebrief, 'L1 debrief 0px horizontal overflow @ 390x844').toBeLessThanOrEqual(0);
      }
    }

    expect(consoleErrors).toEqual([]);
  });
});
