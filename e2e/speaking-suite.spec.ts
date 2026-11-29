import { test, expect, chromium, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Tự động dùng Chrome cài sẵn trên máy Windows nếu chưa tải chromium_headless_shell (tiết kiệm ổ đĩa D:/C:),
// đồng thời giữ nguyên Chromium chuẩn trên CI hoặc khi đã cài trình duyệt Playwright.
const resolvedChannel = (() => {
  if (process.env.PW_CHANNEL) return process.env.PW_CHANNEL;
  if (process.env.CI) return undefined;
  try {
    if (fs.existsSync(chromium.executablePath())) return undefined;
  } catch {
    // ignore probe error
  }
  return 'chrome';
})();

// G5 Gate: cấu hình fake MediaStream ngay đầu spec (không sửa playwright.config.ts).
test.use({
  channel: resolvedChannel,
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
  permissions: ['microphone'],
});

const PRONUNCIATION_PROXY_DISCLAIMER_VI =
  'Ước tính gián tiếp dựa trên độ tin cậy nhận dạng giọng nói (ASR) của trình duyệt — không gọi API AI và không thay thế đánh giá phát âm chuyên môn.';

const PART2_CARDS = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public/data/speaking/part2.json'), 'utf8'),
) as Array<{
  id: string;
  prompt: string;
  band8Sample: { text: string; estSeconds: number };
}>;

async function measureMobileOverflow(
  page: Page,
  label: string,
): Promise<{
  label: string;
  scrollWidth: number;
  innerWidth: number;
  culprits: string[];
}> {
  const prev = page.viewportSize() ?? { width: 1280, height: 800 };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const metrics = await page.evaluate(() => {
    const innerWidth = window.innerWidth;
    const scrollWidth = document.documentElement.scrollWidth;
    const culprits: string[] = [];
    if (scrollWidth > innerWidth) {
      for (const el of Array.from(document.querySelectorAll('*'))) {
        const r = el.getBoundingClientRect();
        if (r.right > innerWidth + 0.5) {
          const id = el.getAttribute('data-testid') || el.id || '';
          const cls = (el.className && typeof el.className === 'string' ? el.className : '')
            .split(/\s+/)
            .slice(0, 4)
            .join('.');
          const txt = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 45);
          culprits.push(
            `${el.tagName.toLowerCase()}${id ? `[${id}]` : ''}${cls ? `.${cls}` : ''} right=${Math.round(r.right)} w=${Math.round(r.width)} "${txt}"`,
          );
          if (culprits.length >= 6) break;
        }
      }
    }
    return { scrollWidth, innerWidth, culprits };
  });
  await page.setViewportSize(prev);
  return { label, ...metrics };
}

async function assertNoMobileOverflow(page: Page, label: string): Promise<void> {
  const m = await measureMobileOverflow(page, label);
  expect(
    m.scrollWidth,
    `[${m.label}] Tràn ngang trên mobile 390×844: scrollWidth=${m.scrollWidth} > innerWidth=${m.innerWidth}; culprits=${JSON.stringify(m.culprits)}`,
  ).toBeLessThanOrEqual(m.innerWidth);
}

/**
 * Sau "Xác nhận dừng sớm" Part 2: recorder.stop() là async nên panel Part 2 còn hiện thêm một nhịp, rồi máy
 * trạng thái mới sang câu rounding-off (examiner_asking → tự sang candidate_speaking khi audio giám khảo kết thúc)
 * hoặc thẳng Recap. Kiểm tra tức thời bằng isVisible() (tham số timeout bị bỏ qua) từng bắt nhầm nút "Xong câu này"
 * của panel Part 2 sắp gỡ → click treo tới hết 150s. Ở đây chờ theo trạng thái cho tới khi tới Recap.
 */
async function finishRemainingS1Turns(page: Page): Promise<void> {
  await expect(page.getByTestId('s1-force-finish-p2-btn')).toHaveCount(0, { timeout: 10_000 });
  const recap = page.getByTestId('s1-recap');
  const beginAnswer = page.getByTestId('s1-begin-answer-btn');
  const finishTurn = page.getByTestId('s1-finish-turn-btn');
  for (let i = 0; i < 6; i++) {
    await expect(recap.or(beginAnswer).or(finishTurn).first()).toBeVisible({ timeout: 10_000 });
    if (await recap.isVisible()) return;
    if (await beginAnswer.isVisible()) {
      // Audio giám khảo có thể tự chuyển lượt đúng lúc này → nút biến mất; khi đó bỏ qua click.
      await beginAnswer.click({ timeout: 2_000 }).catch(() => undefined);
      await expect(recap.or(finishTurn).first()).toBeVisible({ timeout: 10_000 });
      if (await recap.isVisible()) return;
    }
    if (await finishTurn.isVisible()) {
      await finishTurn.click({ timeout: 2_000 }).catch(() => undefined);
      // Chờ lượt hiện tại thực sự kết thúc (nút gỡ, hoặc đã sang câu hỏi/Recap) trước vòng kế.
      await page.waitForFunction(
        () => !!document.querySelector('[data-testid="s1-recap"], [data-testid="s1-begin-answer-btn"]') ||
          !document.querySelector('[data-testid="s1-finish-turn-btn"]'),
        undefined,
        { timeout: 2_000 },
      ).catch(() => undefined);
    }
  }
  await expect(recap).toBeVisible({ timeout: 10_000 });
}

/** Phòng thi: nút "Bắt đầu chuẩn bị" có thể chưa kịp hiện (hoặc đã tự bỏ qua) — chờ một trong hai trạng thái. */
async function enterPart2Prep(page: Page, readyTestId: string): Promise<void> {
  const beginPrepBtn = page.getByTestId('s1-begin-prep-btn');
  const ready = page.getByTestId(readyTestId);
  await expect(beginPrepBtn.or(ready).first()).toBeVisible({ timeout: 5_000 });
  if (await beginPrepBtn.isVisible()) {
    await beginPrepBtn.click({ timeout: 2_000 }).catch(() => undefined);
  }
  await expect(ready).toBeVisible({ timeout: 5_000 });
}

function attachErrorCollectors(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

test.describe('Cổng G5 · Cụm Speaking Zero-AI (S2 · S1 v2 · Ngược-S · N5 · AudioContext Leak)', () => {
  test('1. S2 · 3-Second Rule (#/play/s2): chạy đủ 3 vòng (Liền mạch 30/60/90s ≤ 3s, 4/3/2 Replay, Commute không chấm), 0 console.error, 0 px tràn ngang 390×844', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/s2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('s2-setup')).toBeVisible({ timeout: 15_000 });
    await assertNoMobileOverflow(page, 'S2 Setup');

    // --- Vòng A: Liền mạch 30 / 60 / 90s (bắt đầu nói ≤ 3s, cược 30/60/90s, chạy trọn 6 câu) ---
    await page.getByTestId('s2-mode-continuous').click();
    await page.getByTestId('s2-bet-30').click();
    await page.getByTestId('s2-bet-60').click();
    await page.getByTestId('s2-bet-90').click();
    await expect(page.getByTestId('s2-bet-90')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('s2-start-btn').click();

    await expect(page.getByTestId('s2-playing')).toBeVisible();
    await assertNoMobileOverflow(page, 'S2 Continuous Playing');

    for (let i = 0; i < 6; i++) {
      if (i === 1) {
        await page.getByTestId('s2-inline-bet-30').click();
      } else if (i === 2) {
        await page.getByTestId('s2-inline-bet-60').click();
      }

      await page.getByTestId('s2-record-btn').click();

      // Trên câu đầu tiên, chờ fake MediaStream kích hoạt tiếng nói trong ≤ 3 giây (⚡ Vào bài ≤ 3s)
      if (i === 0) {
        await expect(page.getByTestId('s2-fast-start-badge')).toBeVisible({ timeout: 4_000 });
      } else {
        await page.waitForTimeout(350);
      }

      await page.getByTestId('s2-stop-btn').click();
      await expect(page.getByTestId('s2-turn-result')).toBeVisible();
      if (i === 0) {
        await expect(page.getByTestId('s2-turn-result')).toContainText('≤ 3s');
        await assertNoMobileOverflow(page, 'S2 Continuous Turn Result');
      }
      await page.getByTestId('s2-next-btn').click();
    }

    await expect(page.getByTestId('s2-summary-continuous')).toBeVisible({ timeout: 10_000 });
    await assertNoMobileOverflow(page, 'S2 Continuous Summary');

    // --- Vòng B: 4/3/2 Replay (2' -> 1'30" -> 1', so sánh 3 cột) ---
    await page.goto('/#/hub', { waitUntil: 'networkidle' });
    await page.goto('/#/play/s2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('s2-setup')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('s2-mode-replay_432').click();
    await page.getByTestId('s2-start-btn').click();

    for (let round = 0; round < 3; round++) {
      const expectedClock = round === 0 ? '02:00' : round === 1 ? '01:30' : '01:00';
      await expect(page.getByTestId('s2-live-clock')).toContainText(expectedClock);
      await page.getByTestId('s2-record-btn').click();
      await page.waitForTimeout(400);
      await page.getByTestId('s2-stop-btn').click();

      if (round < 2) {
        await expect(page.getByTestId('s2-432-round-result')).toBeVisible();
        await page.getByTestId('s2-432-next-round-btn').click();
      }
    }

    await expect(page.getByTestId('s2-summary-432')).toBeVisible({ timeout: 10_000 });
    const replayCols = page.getByTestId('s2-432-columns').locator('> div');
    await expect(replayCols).toHaveCount(3);
    await assertNoMobileOverflow(page, 'S2 4/3/2 Summary');

    // --- Vòng C: Commute Monologue 60" (rảnh tay, không chấm điểm = 0 XP / 0 score) ---
    await page.goto('/#/hub', { waitUntil: 'networkidle' });
    await page.goto('/#/play/s2', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('s2-setup')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('s2-mode-commute').click();
    await page.getByTestId('s2-start-btn').click();

    await expect(page.getByTestId('s2-commute-view')).toBeVisible();
    await expect(page.getByTestId('s2-commute-view')).toContainText('Không chấm điểm');
    await expect(page.getByTestId('s2-commute-scaffolds')).toBeVisible();
    await assertNoMobileOverflow(page, 'S2 Commute View');

    await page.getByTestId('s2-commute-mega-btn').click();
    await page.waitForTimeout(350);
    await page.getByTestId('s2-commute-mega-btn').click();
    await expect(page.getByTestId('s2-commute-view')).toContainText('Đã nói: 1 lượt');

    await page.getByRole('button', { name: 'Xong phiên đi đường' }).click();
    await page.waitForTimeout(300);

    // Xác nhận bản ghi attempt của Commute không chấm điểm (score = 0, total = 0, xp = 0)
    const commuteAttempt = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('LexiconV3DB');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const rows = await new Promise<
        Array<{ gameId: string; score: number; total: number; xp: number; startedAt: number }>
      >((resolve, reject) => {
        const tx = db.transaction('attempts', 'readonly');
        const req = tx.objectStore('attempts').getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      const s2Rows = rows
        .filter((r) => r.gameId === 's2')
        .sort((a, b) => b.startedAt - a.startedAt);
      return s2Rows[0] ?? null;
    });
    expect(commuteAttempt).not.toBeNull();
    expect(commuteAttempt?.score).toBe(0);
    expect(commuteAttempt?.total).toBe(0);
    expect(commuteAttempt?.xp).toBe(0);

    expect(consoleErrors, `S2 console.error: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `S2 pageError: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('2. S1 · Mock Examiner v2 (#/play/s1): 15 Master Stories + Ghi âm + VerbatimGate 30s + cảnh báo học thuộc ≥ 60% n-gram + Bẫy B3 user-gesture Copy/Share đúng MIME + s-2.0 Take 2 HUD', async ({
    page,
    context,
  }) => {
    test.setTimeout(150_000);
    await context.grantPermissions(['microphone', 'clipboard-read', 'clipboard-write']);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    // Cài probe bắt chính xác trạng thái đồng bộ & userActivation ngay dòng đầu của clipboard.writeText và navigator.share
    await page.addInitScript(() => {
      type GestureProbe = {
        copyCalls: Array<{
          syncInClick: boolean;
          userActiveAtEntry: boolean;
          textLength: number;
          textPreview: string;
        }>;
        shareCalls: Array<{
          syncInClick: boolean;
          userActiveAtEntry: boolean;
          fileName: string;
          fileType: string;
          fileSize: number;
          text: string;
        }>;
        inSyncClickDispatch: boolean;
      };

      const w = window as unknown as { __b3Probe: GestureProbe };
      w.__b3Probe = {
        copyCalls: [],
        shareCalls: [],
        inSyncClickDispatch: false,
      };

      window.addEventListener(
        'click',
        () => {
          w.__b3Probe.inSyncClickDispatch = true;
        },
        true,
      );
      window.addEventListener(
        'click',
        () => {
          w.__b3Probe.inSyncClickDispatch = false;
        },
        false,
      );

      const origWriteText = navigator.clipboard?.writeText?.bind(navigator.clipboard);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            w.__b3Probe.copyCalls.push({
              syncInClick: w.__b3Probe.inSyncClickDispatch,
              userActiveAtEntry: Boolean(navigator.userActivation?.isActive),
              textLength: text.length,
              textPreview: text.slice(0, 120),
            });
            return origWriteText ? origWriteText(text) : Promise.resolve();
          },
          readText: () => Promise.resolve(''),
        },
      });

      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        writable: true,
        value: (data?: ShareData) => Boolean(data?.files && data.files.length > 0),
      });

      Object.defineProperty(navigator, 'share', {
        configurable: true,
        writable: true,
        value: (data?: ShareData) => {
          const f = data?.files?.[0];
          w.__b3Probe.shareCalls.push({
            syncInClick: w.__b3Probe.inSyncClickDispatch,
            userActiveAtEntry: Boolean(navigator.userActivation?.isActive),
            fileName: f?.name ?? '',
            fileType: f?.type ?? '',
            fileSize: f?.size ?? 0,
            text: data?.text ?? '',
          });
          return Promise.resolve();
        },
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/s1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('s1-setup')).toBeVisible({ timeout: 15_000 });
    await assertNoMobileOverflow(page, 'S1 Setup');

    // --- 2A. Kho 15 Master Stories lưu cá nhân hóa bền vững ---
    await page.getByTestId('s1-open-stories-btn').click();
    await expect(page.getByTestId('s1-master-stories-drawer')).toBeVisible();
    await expect(page.getByTestId('s1-story-select').locator('option')).toHaveCount(15);

    const personalDetail = 'Thầy Minh dạy Lý lớp 11 sửa xe đạp dưới mưa';
    await page.getByTestId('s1-story-slot-0').fill(personalDetail);
    await page.getByTestId('s1-story-save-btn').click();
    await expect(page.getByTestId('s1-story-save-btn')).toContainText('Đã lưu bền');

    // Tải lại trang để xác nhận dữ liệu cá nhân hóa Master Story lưu thật trong IndexedDB
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('s1-setup')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('s1-open-stories-btn').click();
    await expect(page.getByTestId('s1-story-slot-0')).toHaveValue(personalDetail);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('s1-master-stories-drawer')).toHaveCount(0);

    // --- 2B. Bước 1: Chọn Part 2 Cue Card cố định, Kiểm tra Mic + Ghi âm thật ---
    const targetCard = PART2_CARDS[0];
    await page.getByTestId('s1-mode-part2').click();
    const cueSelect = page.locator('select').first();
    await cueSelect.selectOption(targetCard.id);

    await page.getByTestId('s1-start-mic-btn').click();
    await expect(page.getByTestId('s1-mic-check')).toBeVisible();
    await page.getByTestId('s1-test-mic-btn').click();
    await expect(page.getByTestId('s1-enter-room-btn')).toBeVisible({ timeout: 6_000 });
    await page.getByTestId('s1-enter-room-btn').click();

    await expect(page.getByTestId('s1-part-transition')).toBeVisible();
    await page.getByTestId('s1-transition-continue-btn').click();
    await expect(page.getByTestId('s1-active-room')).toBeVisible();
    await assertNoMobileOverflow(page, 'S1 Active Room');

    // Chuyển từ câu dẫn giám khảo sang 60s chuẩn bị rồi vào nói Part 2
    await enterPart2Prep(page, 's1-part2-notes');
    await page.getByTestId('s1-part2-notes').fill('Mr Minh - physics - flat bicycle tyre');
    await page.getByTestId('s1-start-p2-talk-btn').click();

    await expect(page.getByTestId('s1-speaking-panel')).toBeVisible();
    // Chờ MediaRecorder thu được các chunk âm thanh thật từ fake MediaStream
    await page.waitForTimeout(900);
    await page.getByTestId('s1-transcript-input').fill(
      'I want to talk about Mr Minh who taught me physics. Last year my bike break down near the bridge and he calmly walked me through every single step without rushing. What really stuck with me was his calm patience.',
    );

    // Part 2 < 60s phải cảnh báo trước rồi mới cho xác nhận dừng sớm
    await page.getByTestId('s1-finish-turn-btn').click();
    await expect(page.getByTestId('s1-force-finish-p2-btn')).toBeVisible();
    await page.getByTestId('s1-force-finish-p2-btn').click();

    // Câu rounding-off cuối Part 2 (nếu có) → Recap, chờ theo trạng thái
    await finishRemainingS1Turns(page);

    // --- 2C. Bước 2: Cổng 30s tự chép đoạn vấp (VerbatimGate) + Cảnh báo học thuộc ≥ 60% n-gram ---
    await expect(page.getByTestId('s1-recap')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('s1-verbatim-gate')).toBeVisible();
    await expect(page.getByTestId('s1-pause-timeline').first()).toBeVisible();
    await expect(page.getByTestId('s1-verbatim-play-slice-btn')).toBeVisible();

    // Gõ nguyên văn bài mẫu Band 8 của Cue Card để kích hoạt cảnh báo học thuộc ≥ 60% 3-gram
    await page.getByTestId('s1-verbatim-input').fill(targetCard.band8Sample.text);
    await expect(page.getByTestId('s1-memorization-warning')).toBeVisible();
    await expect(page.getByTestId('s1-memorization-warning')).toContainText('≥ 60%');

    // Gõ lại bản tự chép thật có tiếng đệm "um", "like"
    const verbatimReal =
      'Um last year my bike break down near the bridge, and like he calmly walked me through every single step.';
    await page.getByTestId('s1-verbatim-input').fill(verbatimReal);
    await expect(page.getByTestId('s1-memorization-warning')).toHaveCount(0);
    await page.getByTestId('s1-verbatim-submit-btn').click();
    await expect(page.getByTestId('s1-verbatim-gate')).toHaveCount(0);

    // --- 2D. Bước 3: Xuất .m4a/.webm đúng MIME & Bẫy B3 (2 nút Copy / Share đồng bộ giữ nguyên user-gesture) ---
    await expect(page.getByTestId('s1-multimodal-export')).toBeVisible();
    const badgeText = await page.getByTestId('s1-export-file-badge').innerText();
    const mp4Supported = await page.evaluate(
      () => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4'),
    );
    if (mp4Supported) {
      expect(badgeText).toContain('.m4a');
      expect(badgeText).toContain('audio/mp4');
    } else {
      expect(badgeText).toContain('.webm');
      expect(badgeText).toContain('audio/webm');
      expect(badgeText).not.toContain('.m4a');
    }

    await page.getByTestId('s1-copy-prompt-btn').click();
    await expect(page.getByTestId('s1-copy-prompt-btn')).toContainText(/Đã chép Phiếu chấm chi tiết/i);

    await page.getByTestId('s1-share-audio-btn').click();

    const b3Audit = await page.evaluate(async () => {
      const w = window as unknown as {
        __b3Probe: {
          copyCalls: Array<{
            syncInClick: boolean;
            userActiveAtEntry: boolean;
            textLength: number;
            textPreview: string;
          }>;
          shareCalls: Array<{
            syncInClick: boolean;
            userActiveAtEntry: boolean;
            fileName: string;
            fileType: string;
            fileSize: number;
            text: string;
          }>;
        };
      };
      return w.__b3Probe;
    });

    // Nút 1 (Copy Prompt): gọi đồng bộ ngay dòng đầu click, giữ nguyên userActivation
    expect(b3Audit.copyCalls.length).toBeGreaterThanOrEqual(1);
    expect(b3Audit.copyCalls[0].syncInClick).toBe(true);
    expect(b3Audit.copyCalls[0].userActiveAtEntry).toBe(true);
    expect(b3Audit.copyCalls[0].textPreview).toContain('PROMPT_VERSION: s-2.0');

    // Nút 2 (Share Audio): gọi đồng bộ ngay dòng đầu click, giữ nguyên userActivation, đúng cặp đuôi + MIME
    expect(b3Audit.shareCalls.length).toBeGreaterThanOrEqual(1);
    expect(b3Audit.shareCalls[0].syncInClick).toBe(true);
    expect(b3Audit.shareCalls[0].userActiveAtEntry).toBe(true);
    expect(b3Audit.shareCalls[0].fileSize).toBeGreaterThan(0);
    if (mp4Supported) {
      expect(b3Audit.shareCalls[0].fileName.endsWith('.m4a')).toBe(true);
      expect(b3Audit.shareCalls[0].fileType).toBe('audio/mp4');
    } else {
      expect(b3Audit.shareCalls[0].fileName.endsWith('.webm')).toBe(true);
      expect(b3Audit.shareCalls[0].fileType).toContain('audio/webm');
    }

    // --- 2E. Dán JSON s-2.0 mở Bước 4 Take 2 Cue Card HUD ---
    await page.getByTestId('grading-toggle-preview-btn').click();
    const fullPacketMd = await page.getByLabel('Nội dung gói chấm').inputValue();
    expect(fullPacketMd).toContain('PROMPT_VERSION: s-2.0');
    expect(fullPacketMd).toContain(verbatimReal);
    const attemptMatch = fullPacketMd.match(/(att-s1-[a-z0-9-]+)/i);
    expect(attemptMatch).not.toBeNull();
    const activeAttemptId = attemptMatch![1];

    const s20ResponseJson = {
      attemptId: activeAttemptId,
      promptVersion: 's-2.0',
      kind: 'speaking',
      criteria: {
        FC: {
          band: 7.5,
          summaryVi: 'Mạch kể rõ ràng, giữ nhịp tự nhiên.',
          evidenceSentences: ['he calmly walked me through every single step without rushing.'],
          strengths: [
            {
              quote: 'he calmly walked me through every single step without rushing.',
              whyVi: 'Mạch nói liền lạc, không dịch từng từ.',
            },
          ],
          issues: [],
        },
        LR: {
          band: 7.5,
          summaryVi: 'Dùng cụm nói tự nhiên chuẩn C1.',
          evidenceSentences: ['What really stuck with me was his calm patience.'],
          strengths: [
            {
              quote: 'What really stuck with me was his calm patience.',
              whyVi: 'Cụm C1 tự nhiên, đúng ngữ cảnh.',
            },
          ],
          issues: [],
        },
        GRA: {
          band: 7.0,
          summaryVi: 'Còn 1 lỗi quên chia quá khứ đơn.',
          evidenceSentences: ['Last year my bike break down near the bridge'],
          strengths: [],
          issues: [
            {
              quote: 'Last year my bike break down near the bridge',
              category: 'grammar_error',
              errorCode: 'TENSE-PAST-NARRATIVE',
              symbol: '!',
              metalinguisticHintVi: 'Dùng quá khứ đơn V2 cho mốc thời gian Last year.',
              problemVi: 'Chưa chia quá khứ động từ break.',
              suggestedFix: 'Last year my bike broke down near the bridge',
              fix: 'Last year my bike broke down near the bridge',
              errorTag: 'tense',
              severity: 'high',
            },
          ],
        },
        P: {
          band: 7.0,
          summaryVi: 'Chấm từ file âm thanh: ngữ điệu tốt, chú ý âm cuối.',
          strengths: [
            {
              quote: 'walked me through every single step',
              whyVi: 'Nối âm tự nhiên.',
            },
          ],
          issues: [],
        },
      },
      partNotes: [{ part: '2', noteVi: 'Đủ ý Cue Card và chi tiết cá nhân thuyết phục.' }],
      pronunciationConfidence: 'high',
      cueCardUpgradeHud: {
        keywords: [
          'rainy bridge breakdown',
          'Mr Minh physics',
          'step-by-step repair',
          'calm encouragement',
          'lasting patience',
        ],
        c1Chunks: ['talked me through it', 'keep a level head', 'stuck with me ever since'],
        grammarReminders: [
          'Chia Quá khứ đơn nhất quán suốt chuyện kể',
          'Bật rõ âm cuối /t/, /d/, /s/',
        ],
      },
      bossRecurrence: [
        {
          code: 'TENSE-PAST-NARRATIVE',
          recurred: true,
          count: 1,
          quotes: ['Last year my bike break down near the bridge'],
        },
      ],
      topPriorities: [
        { criterion: 'GRA', titleVi: 'Khóa thì quá khứ đơn', actionVi: 'Rà động từ bất quy tắc.' },
        { criterion: 'P', titleVi: 'Bật âm cuối -ed', actionVi: 'Nhấn rõ /t/ trong walked.' },
        { criterion: 'FC', titleVi: 'Giảm tiếng đệm um/like', actionVi: 'Ngừng nhẹ 0.3s thay vì um.' },
      ],
      upgrades: [
        {
          original: 'Last year my bike break down near the bridge',
          upgraded: 'Last year my bicycle broke down right beside the bridge',
          criterion: 'GRA',
          noteVi: 'Chia đúng V2 broke down.',
        },
      ],
      srsItems: [
        {
          kind: 'error',
          front: 'Last year my bike break down',
          back: 'Last year my bike broke down',
          noteVi: 'Quá khứ đơn với Last year.',
        },
      ],
      confidence: 'high',
    };

    await page
      .getByTestId('grading-paste-input')
      .fill(`Nhận xét s-2.0\n\`\`\`json\n${JSON.stringify(s20ResponseJson, null, 2)}\n\`\`\``);
    await page.getByTestId('grading-parse-btn').click();

    // Kiểm tra khoảng Band hiệu chỉnh + >= 3 câu trích dẫn + Take 2 Cue Card HUD nâng cấp từ JSON s-2.0
    await expect(page.getByTestId('s1-calibrated-band-card')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId('s1-calibrated-band-card')).toContainText('ước lượng');
    await expect(page.getByTestId('s1-calibrated-band-card')).toContainText('–');
    await expect(page.getByTestId('s1-calibrated-band-card').locator('li')).toHaveCount(4);

    await expect(page.getByTestId('s1-take2-hud')).toBeVisible();
    await expect(page.getByTestId('s1-take2-keywords').locator('li')).toHaveCount(5);
    await expect(page.getByTestId('s1-take2-keywords')).toContainText('rainy bridge breakdown');
    await expect(page.getByTestId('s1-take2-chunks').locator('li')).toHaveCount(3);
    await expect(page.getByTestId('s1-take2-chunks')).toContainText('keep a level head');
    await expect(page.getByTestId('s1-take2-reminders').locator('li')).toHaveCount(2);

    // Chạy thu âm Take 2 ngay trên HUD và đối chiếu Lần 1 vs Lần 2
    await page.getByTestId('s1-take2-transcript-input').fill(
      'Last year my bicycle broke down right beside the bridge, and Mr Minh talked me through it while helping me keep a level head.',
    );
    await page.getByTestId('s1-take2-start-btn').click();
    await page.waitForTimeout(450);
    await page.getByTestId('s1-take2-stop-btn').click();
    await expect(page.getByTestId('s1-take2-comparison')).toBeVisible();

    expect(consoleErrors, `S1 console.error: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `S1 pageError: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('3. S1 · Mobile 390×844 & 375×667 không tràn ngang ở màn Recap có file ghi âm (INV-UI-01)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/s1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('s1-setup')).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('s1-mode-part2').click();
    await page.getByTestId('s1-start-mic-btn').click();
    await page.getByTestId('s1-test-mic-btn').click();
    await expect(page.getByTestId('s1-enter-room-btn')).toBeVisible({ timeout: 6_000 });
    await page.getByTestId('s1-enter-room-btn').click();

    await expect(page.getByTestId('s1-part-transition')).toBeVisible();
    await page.getByTestId('s1-transition-continue-btn').click();

    await enterPart2Prep(page, 's1-start-p2-talk-btn');
    await page.getByTestId('s1-start-p2-talk-btn').click();
    await expect(page.getByTestId('s1-speaking-panel')).toBeVisible();
    // Chờ MediaRecorder thu được chunk âm thanh từ fake MediaStream (cần file cho màn Recap)
    await page.waitForTimeout(600);
    await page.getByTestId('s1-finish-turn-btn').click();
    await page.getByTestId('s1-force-finish-p2-btn').click();

    await finishRemainingS1Turns(page);

    await expect(page.getByTestId('s1-recap')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('s1-export-file-badge')).toBeVisible();

    await assertNoMobileOverflow(page, 'S1 Recap (390×844)');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(150);
    const m375 = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(m375.scrollWidth, 'S1 Recap tràn ngang trên 375×667').toBeLessThanOrEqual(
      m375.innerWidth,
    );
  });

  test('4. S1 · Ngược-S (#/play/s1?reverse=1): Học từ mẫu 4 bước + lọc 3 cụm + cảnh báo học thuộc ≥ 60% n-gram + Phrase Harvest lưu vào V1 + 0 px tràn ngang 390×844', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/s1?reverse=1', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('s1-reverse-flow')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('s1-reverse-step-1')).toBeVisible();
    await assertNoMobileOverflow(page, 'S1 Reverse Step 1');

    const modelSampleText = await page
      .getByTestId('s1-reverse-step-1')
      .locator('div.rounded-\\[var\\(--radius-md\\)\\]')
      .first()
      .innerText();
    await page.getByTestId('s1-reverse-next-btn').click();

    // Bước 2: Chọn đủ 3 cụm C1
    await expect(page.getByTestId('s1-reverse-step-2')).toBeVisible();
    await assertNoMobileOverflow(page, 'S1 Reverse Step 2');
    const chunkBtns = page.locator('[data-testid^="s1-reverse-chunk-"]');
    const chosenPhrases: string[] = [];
    for (let idx = 0; idx < 3; idx++) {
      const phrase = await chunkBtns.nth(idx).locator('span').first().innerText();
      chosenPhrases.push(phrase.trim());
      await chunkBtns.nth(idx).click();
    }
    await page.getByTestId('s1-reverse-next-btn').click();

    // Bước 3: Ẩn mẫu, kiểm tra cảnh báo học thuộc ≥ 60% rồi nói bằng trải nghiệm thật có dùng 3 cụm
    await expect(page.getByTestId('s1-reverse-step-3')).toBeVisible();
    await page.getByTestId('s1-reverse-personal-input').fill(modelSampleText);
    await expect(page.getByTestId('s1-reverse-memorization-warning')).toBeVisible();

    await page.getByTestId('s1-reverse-record-btn').click();
    await page.waitForTimeout(350);
    await page.getByTestId('s1-reverse-record-btn').click();

    await page
      .getByTestId('s1-reverse-personal-input')
      .fill(
        `In my own university club project in Ho Chi Minh City, ${chosenPhrases[0]} our team stayed calm, ${chosenPhrases[1]} we rebuilt the prototype overnight, and ${chosenPhrases[2]} everyone learned practical teamwork.`,
      );
    await expect(page.getByTestId('s1-reverse-memorization-warning')).toHaveCount(0);
    await expect(page.getByTestId('s1-reverse-step-3')).toContainText('Dùng 3/3 cụm đã chọn');
    await assertNoMobileOverflow(page, 'S1 Reverse Step 3');
    await page.getByTestId('s1-reverse-next-btn').click();

    // Bước 4: Chuyển giao sang câu hỏi mới & Phrase Harvest lưu vào V1
    await expect(page.getByTestId('s1-reverse-step-4')).toBeVisible();
    await page
      .getByTestId('s1-reverse-transfer-input')
      .fill(
        `In modern workplaces, ${chosenPhrases[0]} young professionals adapt faster, ${chosenPhrases[1]} mentorship builds resilience, and ${chosenPhrases[2]} long-term growth becomes sustainable.`,
      );
    await page.getByTestId('s1-reverse-harvest-btn').click();
    await expect(page.getByTestId('s1-reverse-harvest-status')).toContainText('Đã thu hoạch 3 cụm C1');
    await assertNoMobileOverflow(page, 'S1 Reverse Step 4');
    await page.getByTestId('s1-reverse-finish-btn').click();
    await expect(page.getByTestId('s1-reverse-complete')).toBeVisible();
    await assertNoMobileOverflow(page, 'S1 Reverse Complete');

    expect(consoleErrors, `S1 Ngược-S console.error: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `S1 Ngược-S pageError: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('5. N5 · Prosody Lab (#/play/n5): chạy đủ 4 track (Sniper 0 mic, Word Production nhãn 3 mức + disclaimer không 0–100, Stress Tap 0 mic, Shadow vạch / sóng âm 2 lớp)', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    // Đếm số lần gọi getUserMedia để chứng minh Track 1 & Track 3 hoàn toàn không mở micro
    await page.addInitScript(() => {
      const w = window as unknown as { __gumCalls: number };
      w.__gumCalls = 0;
      if (navigator.mediaDevices?.getUserMedia) {
        const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (constraints) => {
          w.__gumCalls += 1;
          return orig(constraints);
        };
      }
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/play/n5', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('n5-menu')).toBeVisible({ timeout: 15_000 });
    await assertNoMobileOverflow(page, 'N5 Menu');

    // --- Track 1: Ending Sound Sniper (10 cặp, không cần mic) ---
    await page.getByTestId('n5-track-sniper').click();
    await page.getByTestId('n5-start-btn').click();
    await expect(page.getByTestId('n5-sniper-view')).toBeVisible();
    await assertNoMobileOverflow(page, 'N5 Track 1 Sniper');

    for (let i = 0; i < 10; i++) {
      if (i === 0) {
        await page.getByTestId('n5-sniper-play-btn').click();
      }
      await page.getByTestId('n5-sniper-choice-A').click();
      await expect(page.getByTestId('n5-sniper-feedback')).toBeVisible();
      await page.getByTestId('n5-sniper-next-btn').click();
    }
    await expect(page.getByTestId('n5-summary')).toBeVisible();
    const gumAfterTrack1 = await page.evaluate(
      () => (window as unknown as { __gumCalls: number }).__gumCalls,
    );
    expect(gumAfterTrack1, 'Track 1 Sniper không được gọi getUserMedia').toBe(0);

    // Quay về menu N5
    await page.getByRole('button', { name: /Chọn Track khác trong N5/i }).click();
    await expect(page.getByTestId('n5-menu')).toBeVisible();

    // --- Track 2: Word Production Proxy (nhãn 3 mức Đúng/Gần/Chưa + PRONUNCIATION_PROXY_DISCLAIMER_VI, không điểm 0–100) ---
    await page.getByTestId('n5-track-production').click();
    await page.getByTestId('n5-start-btn').click();
    await expect(page.getByTestId('n5-production-view')).toBeVisible();
    await expect(page.getByTestId('n5-proxy-disclaimer')).toHaveText(
      PRONUNCIATION_PROXY_DISCLAIMER_VI,
    );
    await assertNoMobileOverflow(page, 'N5 Track 2 Production');

    for (let i = 0; i < 6; i++) {
      await page.getByTestId('n5-prod-rec-btn').click();
      await page.waitForTimeout(300);
      await page.getByTestId('n5-prod-stop-btn').click();

      const tierLabel = await page.getByTestId('n5-prod-tier-label').innerText();
      expect(tierLabel).toMatch(/^Đánh giá:\s*(Đúng|Gần|Chưa)$/);

      const resultCardText = await page.getByTestId('n5-prod-result').innerText();
      expect(resultCardText).not.toMatch(/\b\d{1,3}\s*\/\s*100\b/);
      expect(resultCardText).not.toMatch(/điểm\s*\d+/i);

      await page.getByTestId('n5-prod-next-btn').click();
    }
    await expect(page.getByTestId('n5-summary')).toBeVisible();
    const gumAfterTrack2 = await page.evaluate(
      () => (window as unknown as { __gumCalls: number }).__gumCalls,
    );
    expect(gumAfterTrack2).toBeGreaterThan(0);

    await page.getByRole('button', { name: /Chọn Track khác trong N5/i }).click();
    await expect(page.getByTestId('n5-menu')).toBeVisible();

    // --- Track 3: Stress Tap (10 từ học thuật, ô âm tiết >= 44px, không cần mic) ---
    const gumBeforeTrack3 = gumAfterTrack2;
    await page.getByTestId('n5-track-stress').click();
    await page.getByTestId('n5-start-btn').click();
    await expect(page.getByTestId('n5-stress-view')).toBeVisible();
    await assertNoMobileOverflow(page, 'N5 Track 3 Stress Tap');

    const tileBox = await page.getByTestId('n5-stress-tile-0').boundingBox();
    expect(tileBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    for (let i = 0; i < 10; i++) {
      await page.getByTestId('n5-stress-tile-1').click();
      await expect(page.getByTestId('n5-stress-feedback')).toBeVisible();
      await page.getByTestId('n5-stress-next-btn').click();
    }
    await expect(page.getByTestId('n5-summary')).toBeVisible();
    const gumAfterTrack3 = await page.evaluate(
      () => (window as unknown as { __gumCalls: number }).__gumCalls,
    );
    expect(gumAfterTrack3, 'Track 3 Stress Tap không được gọi getUserMedia').toBe(gumBeforeTrack3);

    await page.getByRole('button', { name: /Chọn Track khác trong N5/i }).click();
    await expect(page.getByTestId('n5-menu')).toBeVisible();

    // --- Track 4: Shadow theo vạch ngắt cụm `/` & sóng âm 2 lớp ---
    await page.getByTestId('n5-track-shadow').click();
    await page.getByTestId('n5-start-btn').click();
    await expect(page.getByTestId('n5-shadow-view')).toBeVisible();
    await expect(page.getByTestId('n5-shadow-chunked-text')).toContainText('/');
    await expect(page.getByTestId('n5-shadow-waveform').locator('svg')).toBeVisible();
    await page.getByTestId('n5-shadow-speed-0.8').click();
    await assertNoMobileOverflow(page, 'N5 Track 4 Shadow');

    for (let s = 0; s < 4; s++) {
      for (let rep = 0; rep < 2; rep++) {
        await page.getByTestId('n5-shadow-start-rep-btn').click();
        await page.waitForTimeout(300);
        await page.getByTestId('n5-shadow-finish-rep-btn').click();
        await expect(page.getByTestId('n5-shadow-heatmap')).toBeVisible();
        await expect(page.getByTestId('n5-shadow-match-pct')).toContainText('Khớp nhịp:');
        await expect(page.getByTestId('n5-shadow-waveform')).toContainText('Sóng của bạn');
        await page.getByTestId('n5-shadow-continue-btn').click();
      }
      await page.getByTestId('n5-shadow-next-btn').click();
    }

    await expect(page.getByTestId('n5-summary')).toBeVisible();
    expect(consoleErrors, `N5 console.error: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `N5 pageError: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('6. Kiểm tra rò rỉ AudioContext: 10 chu kỳ vào/ghi âm/ra liên tiếp trên #/play/s2, #/play/n5, #/play/s1 không tăng dồn AudioContext running (0 rò rỉ)', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    await page.addInitScript(() => {
      const OrigAudioContext =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!OrigAudioContext) return;

      const tracked: AudioContext[] = [];
      const WrappedAudioContext = function (
        this: unknown,
        options?: AudioContextOptions,
      ): AudioContext {
        const instance = options ? new OrigAudioContext(options) : new OrigAudioContext();
        tracked.push(instance);
        return instance;
      } as unknown as typeof AudioContext;

      WrappedAudioContext.prototype = OrigAudioContext.prototype;
      Object.setPrototypeOf(WrappedAudioContext, OrigAudioContext);

      window.AudioContext = WrappedAudioContext;
      if ('webkitAudioContext' in window) {
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext =
          WrappedAudioContext;
      }

      (
        window as unknown as {
          __getAudioContextStats: () => {
            totalCreated: number;
            running: number;
            suspended: number;
            closed: number;
          };
        }
      ).__getAudioContextStats = () => ({
        totalCreated: tracked.length,
        running: tracked.filter((c) => c.state === 'running').length,
        suspended: tracked.filter((c) => c.state === 'suspended').length,
        closed: tracked.filter((c) => c.state === 'closed').length,
      });
    });

    const readCtxStats = () =>
      page.evaluate(() =>
        (
          window as unknown as {
            __getAudioContextStats: () => {
              totalCreated: number;
              running: number;
              suspended: number;
              closed: number;
            };
          }
        ).__getAudioContextStats(),
      );

    await page.goto('/#/', { waitUntil: 'networkidle' });
    const afterCycle1RunningByRoute: Record<string, number> = {};

    for (let i = 0; i < 10; i++) {
      // 1) Vào S2, bật mic VAD tạo AudioContext thật rồi thoát ra #/hub
      await page.goto('/#/play/s2');
      await expect(page.getByTestId('s2-setup')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('s2-start-btn').click();
      await page.getByTestId('s2-record-btn').click();
      await page.waitForTimeout(180);
      await page.goto('/#/hub');
      await page.waitForTimeout(100);
      if (i === 0) {
        afterCycle1RunningByRoute.s2 = (await readCtxStats()).running;
      }

      // 2) Vào N5 Track 2, bật mic VAD tạo AudioContext thật rồi thoát ra #/hub
      await page.goto('/#/play/n5');
      await expect(page.getByTestId('n5-menu')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('n5-track-production').click();
      await page.getByTestId('n5-start-btn').click();
      await page.getByTestId('n5-prod-rec-btn').click();
      await page.waitForTimeout(180);
      await page.goto('/#/hub');
      await page.waitForTimeout(100);
      if (i === 0) {
        afterCycle1RunningByRoute.n5 = (await readCtxStats()).running;
      }

      // 3) Vào S1 Mic Check, bật mic VAD tạo AudioContext thật rồi thoát ra #/hub
      await page.goto('/#/play/s1');
      await expect(page.getByTestId('s1-setup')).toBeVisible({ timeout: 15_000 });
      await page.getByTestId('s1-start-mic-btn').click();
      await page.getByTestId('s1-test-mic-btn').click();
      await page.waitForTimeout(180);
      await page.goto('/#/hub');
      await page.waitForTimeout(100);
      if (i === 0) {
        afterCycle1RunningByRoute.s1 = (await readCtxStats()).running;
      }
    }

    // Chờ các Promise audioCtx.close() hoàn tất
    await page.waitForTimeout(300);
    const finalStats = await readCtxStats();
    const baselineMaxRunning = Math.max(
      afterCycle1RunningByRoute.s2 ?? 0,
      afterCycle1RunningByRoute.n5 ?? 0,
      afterCycle1RunningByRoute.s1 ?? 0,
    );

    // Đã tạo ít nhất 30 AudioContext qua 10×3 phiên VAD và toàn bộ VAD AudioContext đều đóng sạch;
    // số AudioContext 'running' không tăng dồn so với chu kỳ 1 (chỉ tối đa 1 singleton SFX của vỏ app).
    expect(finalStats.totalCreated).toBeGreaterThanOrEqual(30);
    expect(finalStats.closed).toBeGreaterThanOrEqual(30);
    expect(
      finalStats.running,
      `Rò rỉ AudioContext running sau 10 chu kỳ: final=${JSON.stringify(finalStats)}, baselineAfterCycle1=${baselineMaxRunning}`,
    ).toBeLessThanOrEqual(baselineMaxRunning);
    expect(finalStats.running).toBeLessThanOrEqual(1);

    expect(consoleErrors, `Leak test console.error: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Leak test pageError: ${pageErrors.join('\n')}`).toEqual([]);
  });
});
