import { test, expect, type Page } from '@playwright/test';
import { startPreview } from '../scripts/qa/preview-server.mjs';

type ErrorBucket = {
  consoleErrors: string[];
  pageErrors: string[];
};

function attachErrorListeners(page: Page): ErrorBucket {
  const bucket: ErrorBucket = { consoleErrors: [], pageErrors: [] };
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      bucket.consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    bucket.pageErrors.push(err.message);
  });
  return bucket;
}

function assertNoErrors(bucket: ErrorBucket, contextLabel: string): void {
  expect(bucket.consoleErrors, `${contextLabel} console.error: ${bucket.consoleErrors.join('\n')}`).toEqual([]);
  expect(bucket.pageErrors, `${contextLabel} pageerror: ${bucket.pageErrors.join('\n')}`).toEqual([]);
}

async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  for (const vp of [
    { width: 390, height: 844 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(150);
    const dims = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(
      dims.scrollWidth,
      `${label} overflows horizontally at ${vp.width}x${vp.height} (${dims.scrollWidth} > ${dims.innerWidth})`,
    ).toBeLessThanOrEqual(dims.innerWidth);
  }
}

async function setupInpObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __maxEvent: number;
      __events: Array<{ name: string; dur: number; id: number }>;
    };
    w.__maxEvent = 0;
    w.__events = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const id = (e as PerformanceEventTiming).interactionId ?? 0;
        if (id > 0) {
          w.__events.push({ name: e.name, dur: Math.round(e.duration), id });
          w.__maxEvent = Math.max(w.__maxEvent, e.duration);
        }
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
}

async function resetInpCounters(page: Page): Promise<void> {
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const w = window as unknown as { __maxEvent: number; __events: unknown[] };
    w.__maxEvent = 0;
    w.__events = [];
  });
}

async function readInpMetric(page: Page, label: string): Promise<{ label: string; ms: number; events: Array<{ name: string; dur: number; id: number }> }> {
  // Flush pending animation frames + interaction entries
  await page.waitForTimeout(200);
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const { maxEvent, events } = await page.evaluate(() => {
    const w = window as unknown as {
      __maxEvent: number;
      __events: Array<{ name: string; dur: number; id: number }>;
    };
    return { maxEvent: w.__maxEvent, events: w.__events };
  });
  const ms = Math.round(maxEvent);
  console.log(`[G4M-INP] ${label}: ${ms} ms`);
  test.info().annotations.push({ type: `inp-${label}-ms`, description: String(ms) });
  return { label, ms, events };
}

const SAMPLE_W2_GRADING_JSON = JSON.stringify({
  attemptId: 'att-e2e-w1-v2',
  promptVersion: 'w-2.0',
  kind: 'task2',
  relevance: 'on_topic',
  confidence: 'high',
  errorFreeSentenceRate: 0.72,
  bossRecurrence: [
    {
      code: 'ART-ZERO-UNCOUNT',
      recurred: true,
      count: 1,
      quotes: ['a practical advice'],
    },
  ],
  criteria: {
    TR_TA: {
      band: 7.0,
      summaryVi: 'Lập trường rõ ràng và phát triển ý mạch lạc.',
      strengths: [{ quote: 'Public transport reduces urban traffic congestion effectively.', whyVi: 'Ý chính rõ.' }],
      issues: [],
    },
    CC: {
      band: 6.5,
      summaryVi: 'Cần tiết chế từ nối cơ học.',
      strengths: [],
      issues: [],
    },
    LR: {
      band: 6.5,
      summaryVi: 'Từ vựng học thuật khá nhưng còn cụm dịch sát.',
      strengths: [],
      issues: [
        {
          quote: 'make a big effort',
          sentenceRef: 'S3',
          category: 'awkward_phrasing',
          errorCode: 'COL-MAKE-DO',
          symbol: '~',
          metalinguisticHintVi: 'Dùng động từ trang trọng hơn thay cho make a big effort.',
          problemVi: 'Cụm từ chưa tự nhiên chuẩn học thuật.',
          suggestedFix: 'make a concerted effort',
          fix: 'make a concerted effort',
          errorTag: 'l1_collocation',
          severity: 'medium',
        },
      ],
    },
    GRA: {
      band: 6.5,
      summaryVi: 'Cần sửa lỗi mạo từ trước danh từ không đếm được.',
      strengths: [],
      issues: [
        {
          quote: 'a practical advice',
          sentenceRef: 'S2',
          category: 'grammar_error',
          errorCode: 'ART-ZERO-UNCOUNT',
          symbol: '!',
          metalinguisticHintVi: 'Danh từ advice không đếm được — bỏ mạo từ a.',
          problemVi: 'Thừa mạo từ a trước advice.',
          suggestedFix: 'practical advice',
          fix: 'practical advice',
          errorTag: 'article',
          severity: 'high',
        },
      ],
    },
  },
  topPriorities: [
    { criterion: 'GRA', titleVi: 'Bỏ mạo từ trước danh từ không đếm được', actionVi: 'Rà advice/information.' },
    { criterion: 'LR', titleVi: 'Nâng cấp collocation học thuật', actionVi: 'Dùng concerted effort.' },
    { criterion: 'CC', titleVi: 'Giảm từ nối cơ học', actionVi: 'Dùng đại từ chỉ định this/such.' },
  ],
  upgrades: [
    {
      original: 'make a big effort',
      upgraded: 'undertake sustained investment',
      criterion: 'LR',
      noteVi: 'Tự nhiên và chính xác hơn.',
    },
  ],
  srsItems: [],
  task1: null,
  task2: {
    positionClear: true,
    partsAddressed: [{ part: 'opinion', addressed: 'fully' }],
    mainIdeas: [{ idea: 'Public transit', developed: 'well' }],
  },
  revision: null,
  ideaPreservingExemplar: {
    targetBand: 8.0,
    text: 'Prioritising urban rail networks offers durable relief from chronic road congestion while keeping public transport accessible.',
    keyUpgradesVi: ['Loại bỏ mạo từ thừa', 'Thay từ nối cơ học bằng liên kết mạch ý'],
  },
});

test.describe('Cổng G4-M · Toàn bộ 14 Chế độ Chặng 4 + Lớp Ngược + SafeRedo + Perf/Mobile', () => {
  test('1. V1, V2, V3, R1, R2, L2, W2 mở mượt, tương tác cốt lõi, 0 console/pageerror và 0px tràn ngang', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = attachErrorListeners(page);

    // Warm app shell once so Vite dev chunks settle before starting Batch-1
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/', { waitUntil: 'networkidle' });
    // V1 Daily Run (starter cards if empty -> map_intro -> active node + Day-0 mute + mobile overflow)
    await page.goto('/#/play/v1', { waitUntil: 'networkidle' });
    const v1StarterBtn = page.getByRole('button', { name: /Bắt đầu với 15 từ khởi động/i });
    const v1MapStartBtn = page.getByRole('button', { name: /^Bắt đầu/ }).first();
    await expect(v1StarterBtn.or(v1MapStartBtn).or(page.getByTestId('v1-node'))).toBeVisible({ timeout: 15_000 });
    if (await v1StarterBtn.isVisible()) {
      await v1StarterBtn.click();
      await expect(v1StarterBtn).toBeHidden({ timeout: 10_000 });
    }
    await expect(v1MapStartBtn.or(page.getByTestId('v1-node'))).toBeVisible({ timeout: 15_000 });
    if (await v1MapStartBtn.isVisible()) {
      await v1MapStartBtn.click();
    }
    await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });
    const muteBtn = page.getByTestId('v1-mute-day-zero-btn');
    if (await muteBtn.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true).catch(() => false)) {
      await muteBtn.click();
    }
    await assertNoHorizontalOverflow(page, 'V1');

    // V2 Collocation Forge (Forge + Precision Duel + Register Slider)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/v2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('v2-submode-tabs')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('v2-tab-duel').click();
    await expect(page.getByTestId('v2-precision-duel')).toBeVisible({ timeout: 10_000 });
    await page.locator('[data-testid^="duel-word-"]').first().click();
    await page.locator('[data-testid^="duel-reason-"]').first().click();
    await expect(page.getByTestId('v2-duel-feedback')).toBeVisible({ timeout: 5_000 });

    await page.getByTestId('v2-tab-register').click();
    await expect(page.getByTestId('v2-register-slider')).toBeVisible({ timeout: 10_000 });
    const regChips = page.locator('[data-testid^="reg-chip-"]');
    const chipCount = await regChips.count();
    const slotIds = ['reg-slot-informal', 'reg-slot-neutral', 'reg-slot-academic'];
    for (let i = 0; i < Math.min(3, chipCount); i++) {
      await regChips.first().click();
      await page.getByTestId(slotIds[i]).click();
    }
    await page.getByTestId('v2-register-submit-btn').click();
    await expect(page.getByTestId('v2-register-feedback')).toBeVisible({ timeout: 5_000 });
    await assertNoHorizontalOverflow(page, 'V2');

    // V3 Paraphrase Radar (Radar + Daily Puzzle + Pair Pond)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/v3', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('v3-submode-tabs')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('v3-tab-daily').click();
    await expect(page.getByTestId('v3-daily-puzzle')).toBeVisible({ timeout: 10_000 });
    for (let s = 0; s < 3; s++) {
      await page.getByTestId(`v3-daily-slot-${s}`).locator('input').fill('sustainable urban development');
    }
    await page.getByTestId('v3-daily-submit-btn').click();
    await expect(page.getByTestId('v3-daily-summary')).toBeVisible({ timeout: 5_000 });
    await page.getByTestId('v3-tab-pond').click();
    await expect(page.getByTestId('v3-pair-pond')).toBeVisible({ timeout: 10_000 });
    await assertNoHorizontalOverflow(page, 'V3');

    // R1 TFNG Judge (Judge + ExplanationV2)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/r1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r1-no-direct-info-btn')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('r1-no-direct-info-btn').click();
    await page.getByRole('button', { name: /^(FALSE|NO)/i }).first().click();
    await expect(page.getByTestId('r1-feedback-panel')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('explanation-v2-card')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'R1');

    // R2 Headline Editor (Heading bank + paragraph placement + mobile overflow)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/r2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r2-headline-editor')).toBeVisible({ timeout: 15_000 });
    await page.locator('[data-testid^="r2-heading-"]').first().click();
    await assertNoHorizontalOverflow(page, 'R2');

    // L2 Dictation Ladder (start -> type -> diff -> Shadowing option)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/l2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('l2-dictation-ladder')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('l2-start-btn').click();
    await page.getByTestId('l2-answer-input').fill('partial dictation test');
    await page.getByTestId('l2-submit-btn').click();
    await expect(page.getByTestId('l2-graded-panel')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('l2-diff-view')).toBeVisible();
    const shadowBtn = page.getByTestId('l2-choose-shadow-btn');
    if (await shadowBtn.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true).catch(() => false)) {
      await shadowBtn.click();
      await expect(page.getByTestId('shadow-player')).toBeVisible({ timeout: 5_000 });
    }
    await assertNoHorizontalOverflow(page, 'L2');

    // W2 Writing Sprints (5 new sprints + run upgrade5)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w2-writing-sprints')).toBeVisible({ timeout: 15_000 });
    for (const sType of ['upgrade5', 'specificity', 'no_linker', 'examiner', 'freewrite']) {
      await expect(page.getByTestId(`w2-select-${sType}`)).toBeVisible();
    }
    await page.getByTestId('w2-select-upgrade5').click();
    await page.getByTestId('w2-start-selected-btn').click();
    await expect(page.getByTestId('w2-v2-runner-upgrade5')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('w2-up5-input').fill('Public investment in urban rail significantly alleviates traffic congestion.');
    await page.getByTestId('w2-up5-submit-btn').click();
    await expect(page.getByTestId('w2-v2-next-btn')).toBeVisible({ timeout: 5_000 });
    await assertNoHorizontalOverflow(page, 'W2');

    assertNoErrors(errors, 'Batch-1 modes');
  });

  test('2. R3 Gap Filler: đoán loại từ + gõ đáp án + đếm giới hạn từ + ExplanationV2 + SafeRedo + PostMortem', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/r3', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('r3-gap-filler')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('r3-word-limit-banner')).toBeVisible();

    // Q1 (p1_001_q12 = "sodium", limit 1 word): check live word limit counter warning first
    await page.getByTestId('r3-pos-noun').click();
    await expect(page.getByTestId('r3-pos-noun')).toHaveAttribute('aria-pressed', 'true');

    const input = page.getByTestId('r3-answer-input');
    await input.fill('too many words here');
    await expect(page.getByTestId('r3-live-word-counter')).toContainText(/4\/1|vượt|lố/i);

    await input.fill('sodium');
    await expect(page.getByTestId('r3-live-word-counter')).toContainText('1/1');
    await page.getByTestId('r3-check-btn').click();
    await expect(page.getByTestId('r3-feedback-card')).toContainText('Chính xác!');
    await expect(page.getByTestId('explanation-v2-card')).toBeVisible();
    await page.getByTestId('r3-next-btn').click();

    // Answer remaining questions (intentionally wrong on Q2 to exercise SafeRedo + PostMortem)
    for (let step = 1; step < 10; step++) {
      if (await page.getByTestId('r3-recap').isVisible().catch(() => false)) break;
      const wb = page.getByTestId('r3-word-bank-grid');
      if (await wb.isVisible().catch(() => false)) {
        await page.locator('[data-testid^="r3-wb-"]').first().click();
      } else {
        await page.getByTestId('r3-answer-input').fill(step === 1 ? 'wronganswer' : 'freshness');
      }
      await page.getByTestId('r3-check-btn').click();
      await expect(page.getByTestId('r3-feedback-card')).toBeVisible({ timeout: 5_000 });
      await page.getByTestId('r3-next-btn').click();
    }

    await expect(page.getByTestId('r3-recap')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('post-mortem-card')).toBeVisible();
    await expect(page.getByTestId('syntactic-card-list')).toBeVisible();

    // SafeRedo (0 XP)
    await page.getByTestId('r3-open-safe-redo').click();
    await expect(page.getByTestId('safe-redo-panel')).toBeVisible();
    await expect(page.getByTestId('safe-redo-panel')).toContainText('0 XP');

    // Reverse reading switch from R3 recap
    await page.getByTestId('r3-open-reverse-recap').click();
    await expect(page.getByTestId('reverse-reading-flow')).toBeVisible({ timeout: 5_000 });

    await assertNoHorizontalOverflow(page, 'R3');
    assertNoErrors(errors, 'R3 Gap Filler');
  });

  test('3. W1 Essay Lab: PlanGate + ConnectorDiet + Cổng Draft 2 mở khóa giai đoạn 2 (INV-PED-03)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/w1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('w1-lobby')).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('w1-tab-task2').click();
    await page.getByTestId('w1-start-selected-btn').click();

    // Open PlanGate via "Khung dàn ý" / "Dàn ý"
    await page.getByRole('button', { name: /Khung dàn ý|Dàn ý/i }).first().click();
    await expect(page.getByTestId('plan-gate')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('plan-gate-stance').fill('Foundational coding should be taught while advanced tracks stay optional.');
    await page.getByTestId('plan-gate-point1').fill('Structured problem solving builds transferable analytical skills.');
    await page.getByTestId('plan-gate-example1').fill('Estonia national digital literacy curriculum.');
    await page.getByTestId('plan-gate-point2').fill('Mandatory advanced coding risks crowding out arts and humanities.');
    await page.getByTestId('plan-gate-complete-btn').click();
    await expect(page.getByTestId('plan-gate')).toHaveCount(0);

    // ConnectorDiet warning (> 6 mechanical connectors / 100 words)
    const heavyConnectorEssay =
      'Firstly, urban populations continue expanding rapidly across major metropolitan corridors. ' +
      'Moreover, private car ownership increases daily congestion. Furthermore, air quality deteriorates near highways. ' +
      'However, suburban commuters still need reliable options. Therefore, governments must expand metro lines. ' +
      'Consequently, travel times fall dramatically. In addition, public buses give students a practical advice on sustainable travel. ' +
      'Besides, city councils should make a big effort to subsidise fares. In conclusion, balanced rail investment remains essential.';
    await page.getByTestId('w1-essay-textarea').fill(heavyConnectorEssay);

    const dietEl = page.locator('[data-testid="connector-diet-card"], [data-testid="connector-diet-pill"]').first();
    await expect(dietEl).toBeVisible({ timeout: 5_000 });
    await expect(dietEl).toContainText(/Từ nối|Connector Diet/i);
    // Verify warning text (> 6 / 100w)
    const dietCard = page.getByTestId('connector-diet-card');
    if (await dietCard.isVisible().catch(() => false)) {
      await expect(dietCard).toContainText(/vượt ngưỡng 6/i);
    }

    // Submit essay -> paste w-2.0 JSON -> verify Stage 1 lock & Draft 2 unlock
    await page.getByTestId('w1-submit-essay-btn').click();
    await expect(page.getByTestId('grading-paste-input')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('grading-paste-input').fill(SAMPLE_W2_GRADING_JSON);
    await page.getByTestId('grading-parse-btn').click();

    const mismatchConfirm = page.getByTestId('grading-confirm-mismatch-btn');
    if (await mismatchConfirm.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await mismatchConfirm.click();
    }

    // INV-PED-03: Stage 1 must be locked until Draft 2 is submitted
    await expect(page.getByTestId('grading-v2-stage1-summary')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('grading-v2-draft2-gate')).toBeVisible();
    await expect(page.getByTestId('grading-v2-stage2-unlocked')).toHaveCount(0);

    // Fill Draft 2 inputs and unlock Stage 2
    const d2Inputs = page.locator('[data-testid^="grading-v2-draft2-input-"]');
    const d2Count = await d2Inputs.count();
    expect(d2Count).toBeGreaterThan(0);
    for (let i = 0; i < d2Count; i++) {
      await d2Inputs.nth(i).fill('City councils should offer students practical advice and make a concerted effort.');
    }
    await page.getByTestId('grading-v2-submit-draft2-btn').click();

    await expect(page.getByTestId('grading-v2-stage2-unlocked')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('grading-v2-comparison')).toBeVisible();
    await expect(page.getByTestId('grading-v2-exemplar')).toBeVisible();

    await assertNoHorizontalOverflow(page, 'W1');
    assertNoErrors(errors, 'W1 Essay Lab');
  });

  test('4. N1 Error Boss: Chẩn đoán 15 câu -> Sảnh Boss -> Đấu 3 hiệp -> Choáng (INV-PED-05)', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/n1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('n1-boss-lobby')).toBeVisible({ timeout: 15_000 });

    // Start Diagnostic 15
    await page.getByTestId('n1-start-diagnostic-btn').click();
    await expect(page.getByTestId('n1-diagnostic-screen')).toBeVisible({ timeout: 10_000 });

    for (let i = 0; i < 15; i++) {
      await page.getByTestId('n1-diag-word-0').click();
      await expect(page.getByTestId('n1-diag-feedback')).toBeVisible({ timeout: 5_000 });
      await page.getByTestId('n1-diag-next-btn').click();
    }

    await expect(page.getByTestId('n1-diagnostic-done')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('n1-enter-lobby-btn').click();
    await expect(page.getByTestId('n1-live-boss-grid')).toBeVisible({ timeout: 10_000 });

    // Enter 3-round arena against first live Boss
    await page.locator('[data-testid^="n1-battle-btn-"]').first().click();
    await expect(page.getByTestId('n1-arena-screen')).toBeVisible({ timeout: 10_000 });

    // Round 1 (6 Qs)
    await expect(page.getByTestId('n1-round1-card')).toBeVisible();
    for (let q = 0; q < 6; q++) {
      await page.getByTestId('n1-r1-word-0').click();
      await page.getByTestId('n1-arena-next-btn').click();
    }

    // Round 2 (5 Qs)
    await expect(page.getByTestId('n1-round2-card')).toBeVisible({ timeout: 5_000 });
    for (let q = 0; q < 5; q++) {
      await page.getByTestId('n1-r2-fix-0').click();
      await page.getByTestId('n1-r2-weapon-0').click();
      await page.getByTestId('n1-r2-submit-btn').click();
      await page.getByTestId('n1-arena-next-btn').click();
    }

    // Round 3 (3 Qs)
    await expect(page.getByTestId('n1-round3-card')).toBeVisible({ timeout: 5_000 });
    for (let q = 0; q < 3; q++) {
      const ta = page.getByTestId('n1-r3-textarea');
      const cur = await ta.inputValue();
      await ta.fill(`${cur.trim()} (revised cleanly).`);
      await page.getByTestId('n1-r3-check-btn').click();
      await expect(page.getByTestId('n1-r3-feedback')).toBeVisible();
      await page.getByTestId('n1-arena-next-btn').click();
    }

    await expect(page.getByTestId('n1-arena-recap')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('n1-inv-ped-05-banner')).toBeVisible();

    await assertNoHorizontalOverflow(page, 'N1');
    assertNoErrors(errors, 'N1 Error Boss');
  });

  test('5. N2 Overview Forge: Đọc trục -> Gom nhóm -> Lọc 3 key features -> Viết Overview (cảnh báo số) -> Mở Band 8', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/n2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('n2-lobby')).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('n2-start-forge-btn').click();
    await expect(page.getByTestId('n2-step1-card')).toBeVisible({ timeout: 10_000 });

    // Step 1: Axis / Unit / Tense
    await page.getByTestId('n2-s1-unit-0').click();
    await page.getByTestId('n2-s1-time-0').click();
    await page.getByTestId('n2-s1-tense-0').click();
    await page.getByTestId('n2-s1-check-btn').click();
    await page.getByTestId('n2-s1-next-btn').click();

    // Step 2: Grouping chips into 2 buckets (click top-left of bucket so we don't hit an existing chip's remove span)
    await expect(page.getByTestId('n2-step2-card')).toBeVisible({ timeout: 5_000 });
    const chips = page.locator('[data-testid="n2-unplaced-chips"] button');
    const totalChips = await chips.count();
    expect(totalChips).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < totalChips; i++) {
      await chips.first().click();
      await page.getByTestId(`n2-bucket-${i % 2}`).click({ position: { x: 12, y: 12 } });
    }
    await page.getByTestId('n2-s2-check-btn').click();
    await expect(page.getByTestId('n2-s2-feedback')).toBeVisible();
    await page.getByTestId('n2-s2-next-btn').click();

    // Step 3: Filter 3 key features
    await expect(page.getByTestId('n2-step3-card')).toBeVisible({ timeout: 5_000 });
    const cands = page.locator('[data-testid^="n2-s3-cand-"]');
    const candCount = await cands.count();
    let picked = 0;
    for (let i = 0; i < candCount && picked < 3; i++) {
      const txt = (await cands.nth(i).textContent()) ?? '';
      if (!/completely flat|surpassed the highest-ranked/i.test(txt)) {
        await cands.nth(i).click();
        picked++;
      }
    }
    await page.getByTestId('n2-s3-check-btn').click();
    await page.getByTestId('n2-s3-next-btn').click();

    // Step 4: Write overview -> trigger specific-number warning -> clean overview -> 3/3 switches -> reveal model
    await expect(page.getByTestId('n2-step4-card')).toBeVisible({ timeout: 5_000 });
    const ta = page.getByTestId('n2-overview-textarea');
    await ta.fill('Overall, Nordvale grew from 42% to 78% between 2010 and 2024.');
    await expect(page.getByTestId('n2-number-warning')).toBeVisible();

    await ta.fill(
      'Overall, every region expanded its renewable electricity share markedly between 2010 and 2024, while rankings remained unchanged. Nordvale stayed clearly ahead throughout, whereas Eastbay consistently lagged behind.',
    );
    await expect(page.getByTestId('n2-number-warning')).toHaveCount(0);

    await page.getByTestId('n2-check-hasMainTrend').click();
    await page.getByTestId('n2-check-hasKeyComparison').click();
    await page.getByTestId('n2-check-noRawDetails').click();
    await page.getByTestId('n2-confirm-overview-btn').click();

    await expect(page.getByTestId('n2-reference-reveal')).toBeVisible({ timeout: 5_000 });
    await page.getByTestId('n2-toggle-model8-btn').click();
    await expect(page.getByTestId('n2-model-band8')).toBeVisible();

    await assertNoHorizontalOverflow(page, 'N2');
    assertNoErrors(errors, 'N2 Overview Forge');
  });

  test('6. N3 Xưởng Tái tạo: Đường A (từ khoá + diff + thu hoạch) & Đường B (n3Queue dịch ngược)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/n3', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('n3-game-root')).toBeVisible({ timeout: 15_000 });

    // Path A
    await expect(page.getByTestId('n3-path-a-read')).toBeVisible();
    await page.getByTestId('n3-to-keywords-btn').click();
    await expect(page.getByTestId('n3-path-a-keywords')).toBeVisible();
    await page.getByTestId('n3-fold-and-write-btn').click();
    await expect(page.getByTestId('n3-path-a-rewrite')).toBeVisible();

    await page
      .getByTestId('n3-rewrite-textarea')
      .fill(
        'The primary justification lies in the cognitive cost of constant distraction because interruptions disrupt working memory and erode mutual trust in classrooms.',
      );
    await page.getByTestId('n3-compare-btn').click();
    await expect(page.getByTestId('n3-diff-view')).toBeVisible({ timeout: 5_000 });

    const harvestToggles = page.locator('[data-testid^="n3-harvest-toggle-"]');
    if ((await harvestToggles.count()) > 0) {
      await harvestToggles.first().click();
      await page.getByTestId('n3-save-harvest-btn').click();
    }
    await page.getByTestId('n3-finish-session-btn').click();

    // Return to N3 (reload to reset Recap view cleanly) and test Path B (n3Queue)
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('n3-tab-path-b').click();
    await expect(page.getByTestId('n3-path-b-start-empty-cta')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('n3-path-b-start-empty-cta').click();

    await expect(page.getByTestId('n3-path-b-translate')).toBeVisible();
    await page
      .getByTestId('n3-vi-draft')
      .fill('Lý do chính nằm ở tổn thất nhận thức do sự sao nhãng liên tục làm gián đoạn trí nhớ ngắn hạn và xói mòn niềm tin.');
    await page.getByTestId('n3-enqueue-btn').click();

    await expect(page.getByTestId('n3-queue-list')).toBeVisible({ timeout: 5_000 });
    const queueCount = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('LexiconV3DB');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const count = await new Promise<number>((resolve) => {
        const r = db.transaction('n3Queue', 'readonly').objectStore('n3Queue').count();
        r.onsuccess = () => resolve(r.result);
      });
      db.close();
      return count;
    });
    expect(queueCount).toBeGreaterThanOrEqual(1);

    await page.locator('[data-testid^="n3-preview-upcoming-"]').first().click();
    await expect(page.getByTestId('n3-path-b-back-en')).toBeVisible();
    await page
      .getByTestId('n3-back-en-textarea')
      .fill('The main reason involves the cognitive cost of ongoing distraction that disrupts working memory and weakens trust.');
    await page.getByTestId('n3-back-compare-btn').click();
    await expect(page.getByTestId('n3-diff-view')).toBeVisible({ timeout: 5_000 });

    await assertNoHorizontalOverflow(page, 'N3');
    assertNoErrors(errors, 'N3 Xưởng Tái tạo');
  });

  test('7. N4 Vườn Input: Known-Word Meter + Trôi (4 giấy đọc/WPM/3 câu) + Đào (trần 5 + gặp lần 2 kết tinh thẻ V1)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = attachErrorListeners(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/n4', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('n4-library-view')).toBeVisible({ timeout: 15_000 });

    const firstCard = page.locator('[data-testid^="n4-article-card-"]').first();
    await expect(firstCard).toBeVisible();
    await expect(firstCard).toContainText('Độ phủ từ đã biết');

    // Flow mode + 4 paper modes + WPM + 3 comprehension questions
    await page.locator('[data-testid^="n4-start-flow-"]').first().click();
    await expect(page.getByTestId('n4-flow-read-view')).toBeVisible();
    for (const pm of ['warm_cream', 'white', 'sepia', 'warm_night']) {
      await page.getByTestId(`n4-paper-${pm}`).click();
      await expect(page.getByTestId(`n4-paper-${pm}`)).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByTestId('n4-flow-finish-read-btn').click();
    await expect(page.getByTestId('n4-wpm-readout')).toContainText('WPM');

    const questionCards = page.getByTestId('n4-flow-quiz-view').locator('[data-testid^="n4-q-"]');
    const totalOptButtons = await questionCards.count();
    expect(totalOptButtons).toBeGreaterThanOrEqual(3);
    // Select the first option of each distinct question (qid)
    const clickedQids = new Set<string>();
    for (let i = 0; i < totalOptButtons; i++) {
      const tid = await questionCards.nth(i).getAttribute('data-testid');
      if (!tid) continue;
      const m = tid.match(/^n4-q-(.+)-opt-/);
      if (m && !clickedQids.has(m[1])) {
        clickedQids.add(m[1]);
        await questionCards.nth(i).click();
      }
    }
    await page.getByTestId('n4-flow-submit-quiz-btn').click();
    await page.getByTestId('n4-flow-finish-session-btn').click();

    // Dig mode: reload to reset Recap view cleanly -> cap <= 5 + 2nd encounter across articles crystallizes into V1 card
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('n4-library-view')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('n4-start-dig-garden:054').click();
    await expect(page.getByTestId('n4-dig-pass1')).toBeVisible();

    // Tap "modern" in article 1 (shared with garden:129) -> 1st encounter seed
    await page.getByTestId('n4-dig-pass1').getByRole('button', { name: 'modern' }).first().click();
    await expect(page.getByTestId('n4-encounter-status')).toContainText('hạt giống', { timeout: 5_000 });
    await page.getByRole('button', { name: 'Đã hiểu, đọc tiếp' }).click();

    // Tap 4 more unique words in article 1 to reach 5/5 cap, then 6th triggers notice
    const seedChips = page.locator('[data-testid^="n4-seed-chip-"]');
    const sCount = await seedChips.count();
    let clicked = 0;
    for (let i = 0; i < sCount && clicked < 4; i++) {
      const chip = seedChips.nth(i);
      await chip.click();
      await expect(page.getByTestId('n4-lookup-sheet-content')).toBeVisible({ timeout: 5_000 });
      await page.getByRole('button', { name: 'Đã hiểu, đọc tiếp' }).click();
      clicked++;
    }
    await expect(page.getByTestId('n4-dig-budget-pill')).toContainText('5/5');

    // 6th new word blocked by 5-lookup cap
    await page.getByTestId('n4-dig-pass1').getByRole('button', { name: 'europe' }).first().click();
    await expect(page.getByTestId('n4-dig-limit-notice')).toBeVisible({ timeout: 5_000 });

    await page.getByTestId('n4-dig-to-pass2-btn').click();
    await expect(page.getByTestId('n4-dig-pass2')).toBeVisible();

    // Go back to library -> open garden:129 -> tap 'modern' (2nd encounter -> crystallizes V1 card!)
    await page.getByRole('button', { name: 'Về thư viện' }).click();
    await page.getByTestId('n4-start-dig-garden:129').click();
    await page.getByTestId('n4-dig-pass1').getByRole('button', { name: 'modern' }).first().click();
    await expect(page.getByTestId('n4-encounter-status')).toContainText('Kết tinh thành thẻ V1', {
      timeout: 5_000,
    });
    await page.getByRole('button', { name: 'Đã hiểu, đọc tiếp' }).click();

    const cardsCount = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('LexiconV3DB');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const count = await new Promise<number>((resolve) => {
        const r = db.transaction('cards', 'readonly').objectStore('cards').count();
        r.onsuccess = () => resolve(r.result);
      });
      db.close();
      return count;
    });
    expect(cardsCount).toBeGreaterThanOrEqual(1);

    await assertNoHorizontalOverflow(page, 'N4');
    assertNoErrors(errors, 'N4 Vườn Input');
  });

  test('8. Công tắc Ngược qua URL: #/play/l1?reverse=1 & #/play/r1?reverse=1 + SafeRedo L1', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = attachErrorListeners(page);

    // L1 with ?reverse=1
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/#/play/l1?reverse=1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('l1-episode-picker')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('l1-mode-reverse')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-testid^="l1-start-"]').first().click();
    await expect(page.getByTestId('l1-reverse-listening')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('l1-reverse-step-1')).toBeVisible();
    await page.getByTestId('l1-reverse-exit-btn').click();

    // Also verify L1 Debrief SafeRedo works
    await page.getByTestId('l1-mode-reverse').click();
    await expect(page.getByTestId('l1-mode-reverse')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('l1-start-lep:p1_001').click();
    await page.getByTestId('l1-start-listening-btn').click();
    await page.getByTestId('l1-input-4').fill('all-access');
    await page.getByTestId('l1-submit-btn').click();
    await page.getByRole('button', { name: 'Chấm bài ngay' }).click();
    await expect(page.getByTestId('l1-debrief')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('l1-debrief-safe-redo-btn').click();
    await expect(page.getByTestId('safe-redo-panel')).toBeVisible();

    // R1 with ?reverse=1 on fresh navigation (must activate ReverseReadingFlow directly per spec!)
    await page.goto('/#/play/r1?reverse=1', { waitUntil: 'networkidle' });
    await expect.soft(page.getByTestId('reverse-reading-flow')).toBeVisible({ timeout: 5_000 });

    assertNoErrors(errors, 'Reverse Switch R1/L1');
  });

  test('9. Đo INP <= 200 ms dưới CPU x4 (PERF_STRICT=1) ở V1 và các màn chơi mới R3, N1, N2', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const previewPort = Number(process.env.PW_PORT ?? 5173) + 1000;
    const server = await startPreview({ port: previewPort });
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
    try {
      const page = await context.newPage();
      const errors = attachErrorListeners(page);
      await setupInpObserver(page);

      // 1. V1 INP: seed starter cards at 1x CPU first (like perf.spec.ts), then enable CPU x4 to measure INP
      await page.goto(`${server.url}#/play/v1`, { waitUntil: 'networkidle' });
      const starterBtn = page.getByRole('button', { name: /Bắt đầu với 15 từ khởi động/i });
      const mapStartBtn = page.getByRole('button', { name: /^Bắt đầu/ }).first();
      await expect(starterBtn.or(mapStartBtn)).toBeVisible({ timeout: 15_000 });
      if (await starterBtn.isVisible()) {
        await starterBtn.click();
        await expect(starterBtn).toBeHidden({ timeout: 10_000 });
      }
      await expect(mapStartBtn).toBeVisible({ timeout: 15_000 });
      await mapStartBtn.click();
      await expect(page.getByTestId('v1-node')).toBeVisible({ timeout: 15_000 });

      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

      const inpResults: Array<{ label: string; ms: number; events: Array<{ name: string; dur: number; id: number }> }> = [];

      await resetInpCounters(page);
      const v1Action = page.getByTestId('v1-node').getByRole('button').first();
      await v1Action.click();
      inpResults.push(await readInpMetric(page, 'v1'));

      // 2. R3 INP (POS chip)
      await page.goto(`${server.url}#/play/r3`, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('r3-pos-noun')).toBeVisible({ timeout: 15_000 });
      await resetInpCounters(page);
      await page.getByTestId('r3-pos-noun').click();
      inpResults.push(await readInpMetric(page, 'r3-pos'));

      // 3. N1 INP (tap diagnostic word)
      await page.goto(`${server.url}#/play/n1`, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('n1-start-diagnostic-btn')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('n1-start-diagnostic-btn').click();
      await expect(page.getByTestId('n1-diag-word-0')).toBeVisible({ timeout: 10_000 });
      await resetInpCounters(page);
      await page.getByTestId('n1-diag-word-0').click();
      inpResults.push(await readInpMetric(page, 'n1-diag'));

      // 4. N2 INP (Step 1 option click)
      await page.goto(`${server.url}#/play/n2`, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('n2-start-forge-btn')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('n2-start-forge-btn').click();
      await expect(page.getByTestId('n2-s1-unit-0')).toBeVisible({ timeout: 10_000 });
      await resetInpCounters(page);
      await page.getByTestId('n2-s1-unit-0').click();
      inpResults.push(await readInpMetric(page, 'n2-step1'));

      assertNoErrors(errors, 'INP CPUx4');

      const failures = inpResults.filter((r) => r.ms > 200);
      expect(
        failures,
        `INP > 200 ms under CPU x4: ${failures.map((f) => `${f.label}=${f.ms}ms`).join(', ')}`,
      ).toEqual([]);
    } finally {
      await context.close();
      await server.stop();
    }
  });
});
