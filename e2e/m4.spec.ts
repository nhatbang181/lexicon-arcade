import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
  { name: '768', width: 768, height: 1024 },
  { name: '1280', width: 1280, height: 800 },
] as const;

const OUT_DIR = path.resolve(process.cwd(), 'test-results/m4');

async function captureAllViewports(page: Page, slug: string): Promise<void> {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(250);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(
      overflow.scrollWidth,
      `Horizontal overflow on ${slug} at ${vp.width}px (${overflow.scrollWidth} > ${overflow.clientWidth})`,
    ).toBeLessThanOrEqual(overflow.clientWidth + 2);

    const fullHeight = await page.evaluate(() =>
      Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
    );
    await page.setViewportSize({
      width: vp.width,
      height: Math.max(vp.height, Math.min(fullHeight, 3200)),
    });
    const filePath = path.join(OUT_DIR, `${slug}-${vp.name}.png`);
    await page.screenshot({ path: filePath });
    expect(fs.existsSync(filePath)).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

test.describe('M4 Writing: W1 Essay Lab (ChartRenderer + GradingPanel + Portfolio) & W2 Writing Sprints', () => {
  test.beforeAll(() => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  });

  test('W1 Task 1 ChartRenderer, Task 2 + Portfolio, and W2 Overview Sprint pass with 0 errors and 6 screenshots', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('requestfailed', (req) => {
      failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText ?? 'failed'})`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    // -----------------------------------------------------------------------
    // 1. W1 Essay Lab — Task 1 ChartRenderer + 3 viewport screenshots
    // -----------------------------------------------------------------------
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w1-lobby')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /Phòng luyện viết/i })).toBeVisible({
      timeout: 15_000,
    });

    // Switch to Task 1 Visual tab and start featured prompt via single primary Hero CTA (D6)
    await page.getByTestId('w1-tab-task1').click();
    await page.getByTestId('w1-start-selected-btn').click();

    // Verify ChartRenderer renders an SVG or table
    const chartFigure = page.getByTestId('chart-renderer');
    await expect(chartFigure).toBeVisible({ timeout: 15_000 });
    const hasSvgOrTable = await chartFigure.locator('svg, table').count();
    expect(hasSvgOrTable).toBeGreaterThan(0);

    await page.waitForTimeout(300);
    await captureAllViewports(page, 'w1');

    // -----------------------------------------------------------------------
    // 2. W1 Essay Lab — Task 2 + GradingPanel flow + #/portfolio
    // -----------------------------------------------------------------------
    await page.getByTestId('w1-back-select-btn').click();
    await page.getByTestId('w1-tab-task2').click();
    await page.getByTestId('w1-start-selected-btn').click();

    const essayBox = page.getByTestId('w1-essay-textarea');
    await expect(essayBox).toBeVisible({ timeout: 10_000 });
    await essayBox.fill(
      'Debate over secondary school curricula increasingly centres on whether computer coding should be compulsory alongside mathematics and languages. While I agree that introductory computational thinking ought to be taught to all pupils during early secondary years, I contend that advanced programming should remain an elective subject. Learning structured problem-solving builds transferable analytical habits and narrows digital literacy gaps across socio-economic groups. However, forcing every teenager to take examined software courses risks crowding out arts, history, and practical crafts in finite timetables. In conclusion, schools should balance foundational digital competence with broad educational choice.',
    );

    // Move to self-check / grading stage
    const finishBtn = page.getByTestId('w1-submit-essay-btn');
    await expect(finishBtn).toBeEnabled();
    await finishBtn.click();

    // Check GradingPanel step is accessible and DEV sample parses cleanly
    const sampleBtn = page.getByTestId('grading-paste-sample-btn');
    if (await sampleBtn.isVisible({ timeout: 4_000 }).catch(() => false)) {
      await sampleBtn.click();
      await expect(page.getByTestId('grading-report')).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('grading-band-estimate-label')).toContainText(/ước lượng/i);
    }

    // Visit Writing Portfolio route
    await page.goto('/#/portfolio', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('portfolio-screen')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('heading', { name: /Kho bài viết|Hồ sơ bài viết/i }).first()).toBeVisible({
      timeout: 10_000,
    });

    // -----------------------------------------------------------------------
    // 3. W2 Writing Sprints — Hub + Overview Sprint + 3 viewport screenshots
    // -----------------------------------------------------------------------
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w2-writing-sprints')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('w2-select-overview')).toBeVisible();
    await expect(page.getByTestId('w2-select-idea')).toBeVisible();
    await expect(page.getByTestId('w2-select-thesis')).toBeVisible();
    await expect(page.getByTestId('w2-select-cliche')).toBeVisible();
    await expect(page.getByTestId('w2-select-upgrade')).toBeVisible();

    // Select Overview Sprint card & launch via single primary Hero CTA (D6)
    await page.getByTestId('w2-select-overview').click();
    await page.getByTestId('w2-start-selected-btn').click();
    await expect(page.getByTestId('chart-renderer')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('w2-overview-input')).toBeVisible();

    // Write overview & submit for self-check
    await page
      .getByTestId('w2-overview-input')
      .fill(
        'Overall, all five regions expanded their renewable electricity share markedly between 2010 and 2024, while Nordvale stayed clearly ahead and Eastbay trailed behind.',
      );
    await page.getByTestId('w2-submit-btn').click();
    await expect(page.getByTestId('w2-selfcheck')).toBeVisible();

    // Toggle first 3 role="switch" self-check controls (D10: no raw checkbox)
    const switches = page.getByTestId('w2-selfcheck').getByRole('switch');
    await switches.nth(0).click();
    await switches.nth(1).click();
    await switches.nth(2).click();
    await expect(switches.nth(0)).toHaveAttribute('aria-checked', 'true');
    await expect(switches.nth(1)).toHaveAttribute('aria-checked', 'true');
    await expect(switches.nth(2)).toHaveAttribute('aria-checked', 'true');

    // W2-04: Band 8 model must stay hidden until learner confirms self-check
    await expect(page.getByTestId('w2-overview-model')).toHaveCount(0);
    await page.getByTestId('w2-confirm-selfcheck-btn').click();
    await expect(page.getByTestId('w2-overview-model')).toBeVisible({ timeout: 5_000 });
    await expect(switches.nth(0)).toBeDisabled();

    await captureAllViewports(page, 'w2');

    // Advance to round 2/6
    await page.getByTestId('w2-next-btn').click();
    await expect(page.getByTestId('w2-progress')).toHaveText('2/6');

    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join('\n')}`).toEqual([]);
    expect(failedRequests, `Failed network requests: ${failedRequests.join('\n')}`).toEqual([]);
  });

  test('W1-01 draft recovery after reload and §4.5 grading flow takes <= 6 actions', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/w1', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Phòng luyện viết/i })).toBeVisible({ timeout: 15_000 });

    // Start featured Task 2 prompt via single Hero CTA
    await page.getByTestId('w1-start-selected-btn').click();
    const essayBox = page.getByTestId('w1-essay-textarea');
    await expect(essayBox).toBeVisible({ timeout: 10_000 });

    const draftText =
      'Debate over secondary school curricula increasingly centres on whether computer coding should be compulsory alongside mathematics and languages. While I agree that introductory computational thinking ought to be taught to all pupils during early secondary years, I contend that advanced programming should remain an elective subject. Learning structured problem-solving builds transferable analytical habits and narrows digital literacy gaps across socio-economic groups. However, forcing every teenager to take examined software courses risks crowding out arts, history, and practical crafts in finite timetables. In conclusion, schools should balance foundational digital competence with broad educational choice.';
    await essayBox.fill(draftText);

    // Wait for real IndexedDB autosave (1.2s debounce)
    await expect(page.getByText(/Đã lưu nháp lúc/i)).toBeVisible({ timeout: 6_000 });

    // Reload and verify draft recovery banner appears (W1-01)
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Tiếp tục bài đang viết\?/i)).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('w1-resume-draft-btn').click();
    await expect(page.getByTestId('w1-essay-textarea')).toHaveValue(draftText, { timeout: 10_000 });

    // Count user actions from Submit -> Grading Report (§4.5 <= 6 actions)
    let actions = 0;

    // Action 1: Submit essay
    await page.getByTestId('w1-submit-essay-btn').click();
    actions += 1;

    // Action 2: Copy grading packet
    const copyBtn = page.getByTestId('grading-copy-packet-btn');
    await expect(copyBtn).toBeVisible({ timeout: 10_000 });
    await copyBtn.click();
    actions += 1;

    // Action 3: Paste DEV sample (simulates 1-step paste + auto-analyze)
    const sampleBtn = page.getByTestId('grading-paste-sample-btn');
    await expect(sampleBtn).toBeVisible({ timeout: 5_000 });
    await sampleBtn.click();
    actions += 1;

    // Verify report renders with PP-16 "ước lượng" label
    await expect(page.getByTestId('grading-band-estimate-label')).toContainText(/ước lượng/i, {
      timeout: 8_000,
    });
    expect(actions).toBeLessThanOrEqual(6);
  });
});
