import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * T4-C (Chặng 1) · Kiểm chứng tự động Juice, Luật im lặng & Fold mobile cho W1 Essay Lab & W2 Writing Sprints:
 * - W1 Training: Vùng viết bài sạch tuyệt đối (0 Lexi J10, 0 infinite anim J3, thanh 3 mục tiêu nhỏ tĩnh);
 *   nộp bài ≥ 250 từ + dán kết quả chấm mẫu (6.0 → 6.5, +0.5 Band) kích hoạt W1-10 ≥ 3 kênh
 *   (levelUp SFX, hạt confetti, pop +0.5 Band, haptic), hiện 3 sao, "Band ước lượng" + ≥ 3 nhận xét cụ thể (SR-89),
 *   và RecapScreen chuẩn Balatro.
 * - W1 Exam mode (B7, SR-24): 0 Lexi, 0 sao, 0 XP, 0 hạt, 0 SFX (trừ countdownEnd/timeup) suốt phiên thi.
 * - W2 Cliché Surgery: Sai từ chuỗi 0 → wrong SFX, 0 hạt, không rung body (L-7), hiện "Lần sau để ý:" (B2);
 *   Đúng liên tiếp 3 câu → ≥ 3 kênh/lượt (correct SFX rate tăng dần, hạt spark, +XP pop, haptic) & mốc chuỗi ×3
 *   (W2-09: streak SFX + hạt ember + pop Chuỗi ×3 + huy hiệu combo); vỡ combo → 0 SFX phạt thêm + smoke;
 *   Recap Balatro + Ôn lại câu sai (G4: tối đa 5 câu, 0 XP).
 * - Fold mobile iPhone 375×667 & 390×844 (SR-42, B5): W2 thẻ câu hỏi top ≤ 80 px, lựa chọn gọn trong fold,
 *   W1 cỡ chữ vùng viết ≥ 17 px, 0 tràn ngang, 0 Lexi khi đang làm bài.
 */

const MODULE_SFX = '/src/core/audio/sfx.ts';
const MODULE_FX_CANVAS = '/src/design/fx/fxCanvas.ts';
const MODULE_FX_TIER = '/src/design/fx/fxTier.ts';

interface SpyLog {
  sfx: Array<{ name: string; rate?: number; examMode?: boolean }>;
  vibrates: number;
  peakParticles: number;
}

interface ClicheEntry {
  id: string;
  phrase: string;
  betterAlternatives: string[];
}

const CLICHE_DATA: ClicheEntry[] = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public/data/writing/cliches.json'), 'utf8'),
) as ClicheEntry[];

const CORRECT_CLICHE_ALTERNATIVES = new Set(
  CLICHE_DATA.map((entry) => entry.betterAlternatives[0]?.trim().toLowerCase()).filter(Boolean),
);

// Bài luận ≥ 260 từ (không chứa cụm sáo rỗng) để đủ mục tiêu độ dài Task 2 (≥ 250 từ) & không bị cap điểm
const CLEAN_TASK2_ESSAY = `In contemporary urban economies, public investment priorities often spark debate over whether municipal authorities should allocate more funding to rail transit or road expansion. While widening highways can temporarily alleviate bottlenecks in peripheral districts, I contend that prioritising reliable public transport yields far more durable economic and environmental dividends.

First, high-capacity metro and bus rapid transit corridors move substantially more commuters per square metre of land than private vehicles. When urban residents can depend on punctual rail links, commuting times become predictable and employers gain access to a broader labour pool across metropolitan regions. Furthermore, shifting daily trips away from single-occupancy cars lowers particulate emissions, reduces respiratory illness, and frees urban space for pedestrian zones and public parks.

Critics occasionally argue that rail infrastructure demands steep upfront capital and takes years to construct, whereas resurfacing roads delivers quicker relief. Although capital constraints are genuine, empirical evidence from major Asian and European capitals demonstrates that extra highway lanes rapidly fill with induced traffic, restoring congestion within a few years. Phased investment in dedicated bus lanes alongside targeted rail extensions offers a pragmatic balance between immediate capacity and long-term sustainability.

In conclusion, sustained funding for integrated public transport addresses urban mobility far more effectively than endless road expansion. By designing connected, affordable transit networks, city planners can support economic vitality while safeguarding public health and urban liveability for future generations.`;

async function installRuntimeSpies(page: Page): Promise<void> {
  await page.evaluate(
    async ({ sfxPath, fxPath }) => {
      const w = window as unknown as {
        __juiceSpy?: SpyLog;
        __sfxWrapped?: boolean;
        __sfxExam?: boolean;
        __particlePollTimer?: number;
      };
      w.__juiceSpy = { sfx: [], vibrates: 0, peakParticles: 0 };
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
        const origSetExam = sfxEngine.setExamMode.bind(sfxEngine);
        sfxEngine.setExamMode = (exam: boolean) => {
          w.__sfxExam = exam;
          return origSetExam(exam);
        };
        const origPlay = sfxEngine.play.bind(sfxEngine);
        sfxEngine.play = (name: string, options?: { rate?: number; examMode?: boolean }) => {
          const isExam = Boolean(options?.examMode) || Boolean(w.__sfxExam);
          if (!isExam || name === 'countdownEnd' || name === 'timeup') {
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

async function resetSpy(page: Page, forceTier: 'full' | null = 'full'): Promise<void> {
  await page.evaluate(
    async ({ fxTierPath, tier }) => {
      const w = window as unknown as { __juiceSpy?: SpyLog };
      if (w.__juiceSpy) {
        w.__juiceSpy.sfx = [];
        w.__juiceSpy.vibrates = 0;
        w.__juiceSpy.peakParticles = 0;
      }
      if (tier) {
        const { resetFxTierForTest } = await import(/* @vite-ignore */ fxTierPath);
        resetFxTierForTest(tier);
      }
    },
    { fxTierPath: MODULE_FX_TIER, tier: forceTier },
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
      const infiniteAnims = document.getAnimations().filter((a) => {
        if (a.playState !== 'running') return false;
        const timing = a.effect?.getTiming?.();
        return timing?.iterations === Infinity;
      }).length;
      const popTexts = Array.from(document.querySelectorAll('#lexicon-fx-pop-layer > span')).map(
        (el) => (el.textContent ?? '').trim(),
      );
      const bodyTransform = getComputedStyle(document.body).transform;
      return {
        sfx: w.__juiceSpy?.sfx ?? [],
        vibrates: w.__juiceSpy?.vibrates ?? 0,
        activeParticles: curParticles,
        peakParticles: w.__juiceSpy?.peakParticles ?? curParticles,
        infiniteAnims,
        popTexts,
        bodyTransform,
      };
    },
    { fxPath: MODULE_FX_CANVAS },
  );
}

/** Tìm chỉ số đáp án đúng và đáp án sai trong W2 Cliché Surgery dựa trên dữ liệu gốc (không đọc DOM đáp án SR-23). */
async function findClicheChoiceIndices(page: Page): Promise<{ rightIdx: number; wrongIdx: number }> {
  const texts = await Promise.all(
    [0, 1, 2, 3].map((i) => page.getByTestId(`w2-choice-${i}`).innerText()),
  );
  // Mỗi nút có badge chữ cái A/B/C/D ở dòng đầu, nội dung lựa chọn ở phần còn lại
  let rightIdx = -1;
  let wrongIdx = -1;
  for (let i = 0; i < texts.length; i++) {
    const cleaned = texts[i].replace(/^[ABCD]\.?\s*/i, '').trim().toLowerCase();
    if (CORRECT_CLICHE_ALTERNATIVES.has(cleaned)) {
      rightIdx = i;
    } else if (wrongIdx === -1) {
      wrongIdx = i;
    }
  }
  expect(rightIdx, `Không khớp đáp án đúng trong [${texts.join(' | ')}]`).toBeGreaterThanOrEqual(0);
  expect(wrongIdx, `Không tìm thấy đáp án nhiễu trong [${texts.join(' | ')}]`).toBeGreaterThanOrEqual(0);
  return { rightIdx, wrongIdx };
}

test.describe('T4-C · Juice, Luật im lặng & Mobile Fold (W1 Essay Lab & W2 Writing Sprints)', () => {
  test('W1 Training: vùng viết sạch (0 Lexi, 0 infinite anim), 3 mục tiêu, W1-10 tăng Band ≥ 3 kênh, SR-89 & Recap', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w1-lobby')).toBeVisible({ timeout: 15_000 });
    await installRuntimeSpies(page);

    // Mở đề Task 2 nổi bật bằng nút primary duy nhất trên Hero
    await page.getByTestId('w1-start-selected-btn').click();
    await expect(page.getByTestId('w1-writing-workspace')).toBeVisible({ timeout: 15_000 });

    // Luật im lặng vùng viết (J3, J7, J10): 0 Lexi, 0 infinite animation đang chạy, hiện thanh 3 mục tiêu tĩnh
    await expect(page.locator('[data-mascot], img[alt*="Lexi"]')).toHaveCount(0);
    await expect(page.getByTestId('w1-mini-goals-bar')).toBeVisible();
    await expect(page.getByTestId('w1-live-goal-no_cliche')).toBeVisible();
    await expect(page.getByTestId('w1-live-goal-academic_collocations')).toBeVisible();
    await expect(page.getByTestId('w1-live-goal-word_time_target')).toBeVisible();

    await resetSpy(page);
    await page.getByTestId('w1-essay-textarea').fill(CLEAN_TASK2_ESSAY);
    await page.waitForTimeout(200);
    const tWhileTyping = await readTelemetry(page);
    expect(tWhileTyping.infiniteAnims, 'Vùng viết bài không có chuyển động lặp (J3)').toBe(0);
    expect(tWhileTyping.activeParticles, 'Không bắn hạt khi đang gõ bài (J7)').toBe(0);
    expect(tWhileTyping.sfx, 'Không phát SFX khi đang gõ bài (J7)').toEqual([]);

    // Nộp bài -> sang màn Tự chấm & Chấm với Claude
    await page.getByTestId('w1-submit-essay-btn').click();
    await expect(page.getByTestId('w1-review-screen')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('w1-stars-award')).toBeVisible();

    // Đợi hạt / SFX khởi tạo sao lắng xuống rồi test W1-10 khi dán kết quả chấm (6.0 → 6.5, +0.5 Band)
    await page.waitForTimeout(1100);
    await resetSpy(page);

    const sampleBtn = page.getByTestId('grading-paste-sample-btn');
    await expect(sampleBtn).toBeVisible({ timeout: 8_000 });
    await sampleBtn.click();

    await expect(page.getByTestId('grading-report')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId('grading-band-estimate-label')).toContainText(/Band ước lượng/i);
    await expect(page.getByTestId('grading-specific-count')).toContainText(/nhận xét cụ thể/i);
    await expect(page.getByTestId('w1-band-delta-card')).toBeVisible({ timeout: 5_000 });

    // W1-10: ≥ 3 kênh khi overallDelta >= +0.5 (levelUp SFX, confetti particles, pop Band, haptic)
    await expect
      .poll(async () => (await readTelemetry(page)).peakParticles, {
        timeout: 1200,
        intervals: [40, 80, 120],
      })
      .toBeGreaterThan(0);

    const tBandUp = await readTelemetry(page);
    expect(tBandUp.sfx.map((s) => s.name)).toContain('levelUp');
    expect(tBandUp.peakParticles).toBeGreaterThan(0);
    expect(tBandUp.popTexts.some((t) => /Band/i.test(t))).toBe(true);
    expect(tBandUp.vibrates).toBeGreaterThanOrEqual(1);

    // Chuyển sang màn Tổng kết Balatro (RecapScreen) — INV-PED-04: Draft 1 nộp suông nhận 0 XP, chỉ Mastery XP sau Draft 2/Boss/BandGate
    await page.getByTestId('w1-open-recap-btn').click();
    await expect(page.getByTestId('w1-recap-screen')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId('w1-recap-screen')).toContainText(/Hoàn thành bài viết \d+ từ/i);
    await expect(page.getByTestId('w1-recap-screen')).not.toContainText('Đúng 1 câu');
    await expect(page.getByTestId('w1-recap-screen')).toContainText(/XP/);

    expect(consoleErrors).toEqual([]);
  });

  test('W1 Exam mode (B7, SR-24): 0 Lexi, 0 sao, 0 XP, 0 hạt, 0 SFX suốt phiên thi và chấm bài', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w1-lobby')).toBeVisible({ timeout: 15_000 });
    await installRuntimeSpies(page);

    // Chuyển sang chế độ Thi thử (Exam) rồi mở đề
    await page.getByTestId('w1-mode-exam').click();
    await page.getByTestId('w1-start-selected-btn').click();
    await expect(page.getByTestId('w1-writing-workspace')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('w1-writing-workspace')).toHaveAttribute('data-theme', 'exam');

    // 0 Lexi, 0 thanh 3 mục tiêu thưởng ở Exam
    await expect(page.locator('[data-mascot], img[alt*="Lexi"]')).toHaveCount(0);
    await expect(page.getByTestId('w1-mini-goals-bar')).toHaveCount(0);

    await resetSpy(page, null);
    await page.getByTestId('w1-essay-textarea').fill(CLEAN_TASK2_ESSAY);
    await page.getByTestId('w1-submit-essay-btn').click();
    await expect(page.getByTestId('w1-review-screen')).toBeVisible({ timeout: 10_000 });

    // Ở Exam không có sao thưởng
    await expect(page.getByTestId('w1-stars-award')).toHaveCount(0);

    // Dán kết quả mẫu ở Exam -> vẫn 0 SFX, 0 hạt, 0 XP thưởng
    const sampleBtn = page.getByTestId('grading-paste-sample-btn');
    await expect(sampleBtn).toBeVisible({ timeout: 8_000 });
    await sampleBtn.click();
    await expect(page.getByTestId('grading-report')).toBeVisible({ timeout: 8_000 });
    await page.waitForTimeout(300);

    const tExam = await readTelemetry(page);
    const nonTimeupSfx = tExam.sfx.filter((s) => s.name !== 'countdownEnd' && s.name !== 'timeup');
    expect(nonTimeupSfx, `Exam không được phát SFX: ${JSON.stringify(nonTimeupSfx)}`).toEqual([]);
    expect(tExam.peakParticles, 'Exam không được bắn hạt').toBe(0);
    expect(tExam.popTexts, 'Exam không được bắn chữ pop thưởng').toEqual([]);

    expect(consoleErrors).toEqual([]);
  });

  test('W2 Cliché Surgery: Sai 0 hạt & không rung body (L-7), Đúng 3 câu liền mốc chuỗi ×3 (W2-09), Vỡ combo, Recap & Ôn lại câu sai (G4)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w2-writing-sprints')).toBeVisible({ timeout: 15_000 });
    await installRuntimeSpies(page);

    // Chọn bài Thay cụm sáo rỗng & bắt đầu qua nút primary duy nhất
    await page.getByTestId('w2-select-cliche').click();
    await page.getByTestId('w2-start-selected-btn').click();
    await expect(page.getByTestId('w2-question-card')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-mascot], img[alt*="Lexi"]')).toHaveCount(0);

    // VÒNG 1: Chọn SAI từ chuỗi 0 -> wrong SFX, 0 hạt, không rung body (L-7), hiện "Lần sau để ý:" (B2)
    await resetSpy(page);
    const r1 = await findClicheChoiceIndices(page);
    await page.getByTestId(`w2-choice-${r1.wrongIdx}`).click();
    await expect(page.getByTestId('w2-feedback-panel')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('w2-feedback-panel')).toContainText(/Lần sau để ý:/i);
    await page.waitForTimeout(160);
    const tWrong0 = await readTelemetry(page);
    expect(tWrong0.sfx.map((s) => s.name)).toContain('wrong');
    expect(tWrong0.peakParticles, 'Sai từ chuỗi 0 phải 0 hạt').toBe(0);
    expect(tWrong0.bodyTransform === 'none' || tWrong0.bodyTransform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    await page.getByTestId('w2-next-btn').click();
    await expect(page.getByTestId('w2-progress')).toHaveText('2/6');
    await expect(page.getByTestId('w2-feedback-panel')).toHaveCount(0);

    // VÒNG 2: Chọn ĐÚNG (chuỗi 1) -> ≥ 3 kênh (correct SFX, spark particles, +XP pop, haptic)
    await resetSpy(page);
    const r2 = await findClicheChoiceIndices(page);
    await page.getByTestId(`w2-choice-${r2.rightIdx}`).click();
    await expect
      .poll(async () => (await readTelemetry(page)).peakParticles, {
        timeout: 800,
        intervals: [30, 60, 100],
      })
      .toBeGreaterThan(0);
    const tRight1 = await readTelemetry(page);
    const right1Correct = tRight1.sfx.find((s) => s.name === 'correct');
    expect(right1Correct).toBeDefined();
    expect(tRight1.popTexts.some((t) => /\+\d+\s*XP/i.test(t))).toBe(true);
    expect(tRight1.vibrates).toBeGreaterThanOrEqual(1);
    await page.getByTestId('w2-next-btn').click();
    await expect(page.getByTestId('w2-progress')).toHaveText('3/6');
    await expect(page.getByTestId('w2-feedback-panel')).toHaveCount(0);

    // VÒNG 3: Chọn ĐÚNG (chuỗi 2) -> tốc độ âm thanh tăng theo chuỗi
    await resetSpy(page);
    const r3 = await findClicheChoiceIndices(page);
    await page.getByTestId(`w2-choice-${r3.rightIdx}`).click();
    await expect
      .poll(async () => (await readTelemetry(page)).sfx.some((s) => s.name === 'correct'), {
        timeout: 800,
        intervals: [30, 60, 100],
      })
      .toBe(true);
    const tRight2 = await readTelemetry(page);
    const right2Correct = tRight2.sfx.find((s) => s.name === 'correct');
    expect((right2Correct?.rate ?? 1)).toBeGreaterThan(right1Correct?.rate ?? 0.99);
    await page.getByTestId('w2-next-btn').click();
    await expect(page.getByTestId('w2-progress')).toHaveText('4/6');
    await expect(page.getByTestId('w2-feedback-panel')).toHaveCount(0);

    // VÒNG 4: Chọn ĐÚNG (chuỗi 3 -> mốc W2-09!) -> streak SFX + ember particles + pop Chuỗi ×3 + huy hiệu combo
    await resetSpy(page);
    const r4 = await findClicheChoiceIndices(page);
    await page.getByTestId(`w2-choice-${r4.rightIdx}`).click();
    await expect(page.getByTestId('w2-combo-badge')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('w2-combo-badge')).toContainText('×3');
    await expect
      .poll(async () => (await readTelemetry(page)).sfx.map((s) => s.name), {
        timeout: 1000,
        intervals: [40, 80, 120],
      })
      .toContain('streak');
    const tCombo3 = await readTelemetry(page);
    expect(tCombo3.sfx.map((s) => s.name)).toContain('correct');
    expect(tCombo3.sfx.map((s) => s.name)).toContain('streak');
    expect(tCombo3.peakParticles).toBeGreaterThan(0);
    expect(tCombo3.popTexts.some((t) => /Chuỗi\s*×3/i.test(t))).toBe(true);
    await page.getByTestId('w2-next-btn').click();
    await expect(page.getByTestId('w2-progress')).toHaveText('5/6');
    await expect(page.getByTestId('w2-feedback-panel')).toHaveCount(0);

    // Đợi hạt ember tan bớt trước vòng vỡ combo
    await page.waitForTimeout(1200);

    // VÒNG 5: Chọn SAI khi đang chuỗi 3 (vỡ combo) -> wrong SFX (0 SFX phạt thêm), hiện w2-combo-broken, không rung body
    await resetSpy(page);
    const r5 = await findClicheChoiceIndices(page);
    await page.getByTestId(`w2-choice-${r5.wrongIdx}`).click();
    await expect(page.getByTestId('w2-combo-broken')).toBeVisible({ timeout: 5_000 });
    const tBreak = await readTelemetry(page);
    expect(tBreak.sfx.map((s) => s.name)).toEqual(['wrong']);
    expect(tBreak.bodyTransform === 'none' || tBreak.bodyTransform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    await page.getByTestId('w2-next-btn').click();
    await expect(page.getByTestId('w2-progress')).toHaveText('6/6');
    await expect(page.getByTestId('w2-feedback-panel')).toHaveCount(0);

    // VÒNG 6: Hoàn tất phiên -> RecapScreen Balatro
    const r6 = await findClicheChoiceIndices(page);
    await page.getByTestId(`w2-choice-${r6.rightIdx}`).click();
    await page.getByTestId('w2-next-btn').click();

    await expect(page.getByTestId('w2-recap-screen')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('w2-recap-screen')).toContainText(/XP/);

    // G4: Bấm "Ôn ngay 2 câu sai" -> vào phiên retry đúng 2 câu sai (≤ 5) và 0 XP
    const retryBtn = page.getByRole('button', { name: /Ôn ngay.*câu sai|Ôn lại.*câu sai/i });
    await expect(retryBtn).toBeVisible({ timeout: 5_000 });
    await retryBtn.click();
    await expect(page.getByTestId('w2-retry-indicator')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId('w2-progress')).toHaveText('1/2');

    expect(consoleErrors).toEqual([]);
  });

  test('Mobile fold iPhone 375×667 & 390×844 (SR-42, B5, J10): W2 top ≤ 80px gọn fold, W1 chữ ≥ 17px, 0 tràn ngang', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    for (const vp of [
      { width: 375, height: 667 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);

      // 1. W2 Cliché Surgery fold check
      await page.goto('/#/play/w2', { waitUntil: 'networkidle' });
      await expect(page.getByTestId('w2-writing-sprints')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('w2-select-cliche').click();
      await page.getByTestId('w2-start-selected-btn').click();
      await expect(page.getByTestId('w2-question-card')).toBeVisible({ timeout: 15_000 });

      const w2Metrics = await page.evaluate(() => {
        const card = document.querySelector('[data-testid="w2-question-card"]');
        const hud = document.querySelector('[data-testid="w2-hud"]');
        const choice0 = document.querySelector('[data-testid="w2-choice-0"]');
        const choice3 = document.querySelector('[data-testid="w2-choice-3"]');
        const lexi = document.querySelectorAll('[data-mascot], img[alt*="Lexi"]').length;
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          cardTop: card ? card.getBoundingClientRect().top : 999,
          hudHeight: hud ? hud.getBoundingClientRect().height : 999,
          choice0Top: choice0 ? choice0.getBoundingClientRect().top : 999,
          choice3Bottom: choice3 ? choice3.getBoundingClientRect().bottom : 999,
          lexi,
        };
      });

      expect(w2Metrics.overflow, `W2 overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      expect(w2Metrics.cardTop, `W2 question card top <= 80px @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(80);
      expect(w2Metrics.hudHeight, `W2 compact mobile HUD <= 28px @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(28);
      expect(w2Metrics.choice3Bottom, `W2 all 4 choices visible in fold @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.height);
      expect(w2Metrics.lexi, `0 Lexi in W2 playing @ ${vp.width}x${vp.height}`).toBe(0);

      // 2. W1 Writing workspace mobile typography & zero overflow
      await page.goto('/#/play/w1', { waitUntil: 'networkidle' });
      await expect(page.getByTestId('w1-lobby')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('w1-start-selected-btn').click();
      await expect(page.getByTestId('w1-essay-textarea')).toBeVisible({ timeout: 15_000 });

      const w1Metrics = await page.evaluate(() => {
        const ta = document.querySelector('[data-testid="w1-essay-textarea"]');
        const submitBtn = document.querySelector('[data-testid="w1-submit-essay-btn"]');
        const lexi = document.querySelectorAll('[data-mascot], img[alt*="Lexi"]').length;
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          taFontSize: ta ? parseFloat(getComputedStyle(ta).fontSize) : 0,
          submitBottom: submitBtn ? submitBtn.getBoundingClientRect().bottom : 9999,
          lexi,
        };
      });

      expect(w1Metrics.overflow, `W1 writing overflow @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      expect(w1Metrics.taFontSize, `W1 textarea >= 17px on iPhone @ ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(17);
      expect(w1Metrics.submitBottom, `W1 sticky submit button visible @ ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.height + 2);
      expect(w1Metrics.lexi, `0 Lexi in W1 writing workspace @ ${vp.width}x${vp.height}`).toBe(0);
    }

    expect(consoleErrors).toEqual([]);
  });
});
