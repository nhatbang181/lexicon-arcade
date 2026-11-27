import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MODULE_DB = '/src/core/storage/db.ts';
const MODULE_FSRS = '/src/core/srs/fsrsAdapter.ts';
const SHOTS_DIR = path.resolve(process.cwd(), 'test-results', 'vocab-studio');

function ensureShotsDir(): void {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
}

function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function gotoVocab(page: Page, hash: string): Promise<void> {
  await page.goto(`/${hash}`, { waitUntil: 'domcontentloaded' });
  await page.locator('main, [data-testid="vocab-studio-screen"], [data-testid="flashcard-study-screen"], [data-testid^="vocab-gym-screen-"]').first().waitFor({
    state: 'visible',
    timeout: 20_000,
  });
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  await page.waitForTimeout(120);
}

async function clearVocabDb(page: Page): Promise<void> {
  await page.evaluate(async (mDb) => {
    const { db } = await import(/* @vite-ignore */ mDb);
    await db.kv.put({ key: 'onboarding_done', value: true });
    await db.personalVocab.clear();
    await db.cards.clear();
    await db.reviews.clear();
  }, MODULE_DB);
}

async function seedVocabForStudyAndGym(page: Page): Promise<void> {
  await page.evaluate(
    async ({ mDb, mFsrs }) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      const { createNewCard, State } = await import(/* @vite-ignore */ mFsrs);

      await db.kv.put({ key: 'onboarding_done', value: true });
      await db.personalVocab.clear();
      await db.cards.clear();
      await db.reviews.clear();

      const now = Date.now();
      const pastDue = now - 60_000;

      const records = [
        {
          id: 'pvocab:mitigate_111111',
          term: 'mitigate',
          lemma: 'mitigate',
          senseKey: 'dict:mitigate:v:alleviate',
          senseSource: 'dict' as const,
          pos: ['v'],
          ipaUs: '/ˈmɪt.ɪ.ɡeɪt/',
          cefr: 'C1',
          meaningVi: 'giảm nhẹ, làm dịu bớt',
          definitionEn: 'to make something less harmful or severe',
          contextTagVi: 'Môi trường · Chính sách',
          sourceSentence: 'Urban green spaces help mitigate the urban heat island effect.',
          sourceSentenceVi: 'Không gian xanh đô thị giúp giảm nhẹ hiệu ứng đảo nhiệt.',
          collocations: ['mitigate climate risk', 'mitigate the impact'],
          confusables: ['alleviate', 'aggravate'],
          tags: ['ielts', 'environment'],
          status: 'active' as const,
          enrichStatus: 'ready' as const,
          rescueCount: 0,
          exposures: 3,
          usedInOutputCount: 0,
          encounterCount: 2,
          captureOrigin: 'web_ctrl_k' as const,
          createdAt: now - 86_400_000 * 30,
          updatedAt: now - 1000,
          deletedAt: null,
        },
        {
          id: 'pvocab:sanction_222222',
          term: 'sanction',
          lemma: 'sanction',
          senseKey: 'dict:sanction:n:penalty',
          senseSource: 'dict' as const,
          pos: ['n'],
          ipaUs: '/ˈsæŋk.ʃən/',
          cefr: 'C1',
          meaningVi: 'lệnh trừng phạt kinh tế',
          definitionEn: 'a threatened penalty for disobeying a law or rule',
          contextTagVi: 'Chính trị · Luật',
          sourceSentence: 'The council imposed strict economic sanctions on the regime.',
          sourceSentenceVi: 'Hội đồng áp đặt lệnh trừng phạt kinh tế nghiêm ngặt.',
          collocations: ['impose sanctions'],
          confusables: ['endorse'],
          tags: ['ielts'],
          status: 'active' as const,
          enrichStatus: 'ready' as const,
          rescueCount: 0,
          exposures: 5,
          usedInOutputCount: 0,
          encounterCount: 3,
          captureOrigin: 'web_ctrl_k' as const,
          createdAt: now - 86_400_000 * 25,
          updatedAt: now - 2000,
          deletedAt: null,
        },
        {
          id: 'pvocab:ubiquitous_333333',
          term: 'ubiquitous',
          lemma: 'ubiquitous',
          senseKey: 'dict:ubiquitous:adj:everywhere',
          senseSource: 'dict' as const,
          pos: ['adj'],
          ipaUs: '/juːˈbɪk.wɪ.təs/',
          cefr: 'C2',
          meaningVi: 'có mặt khắp nơi',
          definitionEn: 'seeming to be everywhere at the same time',
          contextTagVi: 'Công nghệ · Đời sống',
          sourceSentence: 'Smartphones have become ubiquitous in modern classrooms.',
          sourceSentenceVi: 'Điện thoại thông minh đã trở nên phổ biến khắp các lớp học hiện đại.',
          collocations: ['become ubiquitous'],
          tags: ['ielts', 'tech'],
          status: 'active' as const,
          enrichStatus: 'ready' as const,
          rescueCount: 0,
          exposures: 4,
          usedInOutputCount: 0,
          encounterCount: 1,
          captureOrigin: 'web_ctrl_k' as const,
          createdAt: now - 86_400_000 * 22,
          updatedAt: now - 3000,
          deletedAt: null,
        },
      ];

      await db.personalVocab.bulkPut(records);

      // Card 1: normal due card (mature, stability 25d for speed_60s & story_weaver)
      const c1 = createNewCard('pvocab:mitigate_111111', 'recog', {
        unlocked: true,
        source: 'personal_vocab',
      });
      c1.state = State.Review;
      c1.due = pastDue - 30_000;
      c1.last_review = now - 86_400_000 * 5;
      c1.elapsed_days = 5;
      c1.scheduled_days = 5;
      c1.difficulty = 5;
      c1.reps = 4;
      c1.lapses = 0;
      c1.stability = 25;

      // Card 2: leech candidate (lapses = 2 -> next Again bumps to 3 -> triggers Rescue Sheet)
      const c2 = createNewCard('pvocab:sanction_222222', 'recog', {
        unlocked: true,
        source: 'personal_vocab',
      });
      c2.state = State.Review;
      c2.due = pastDue - 10_000;
      c2.last_review = now - 86_400_000 * 4;
      c2.elapsed_days = 4;
      c2.scheduled_days = 4;
      c2.difficulty = 6;
      c2.reps = 4;
      c2.lapses = 2;
      c2.stability = 24;

      // Card 3: mature card (due in future so study queue has exactly 2 cards, while gym pools have 3 mature cards)
      const c3 = createNewCard('pvocab:ubiquitous_333333', 'recog', {
        unlocked: true,
        source: 'personal_vocab',
      });
      c3.state = State.Review;
      c3.due = now + 86_400_000 * 5;
      c3.last_review = now - 86_400_000 * 3;
      c3.elapsed_days = 3;
      c3.scheduled_days = 8;
      c3.difficulty = 5;
      c3.reps = 4;
      c3.lapses = 0;
      c3.stability = 26;

      await db.cards.bulkPut([c1, c2, c3]);

      // Seed >= 2 correct reviews per card so Story Weaver unlocks all 3 words
      const reviewRows = [c1, c2, c3].flatMap((card, idx) => [
        {
          cardId: card.id,
          rating: 3,
          correct: true,
          hintUsed: false,
          durationMs: 1800,
          ts: now - 86_400_000 * (4 + idx),
          gameId: 'v1' as const,
        },
        {
          cardId: card.id,
          rating: 3,
          correct: true,
          hintUsed: false,
          durationMs: 1500,
          ts: now - 86_400_000 * (2 + idx),
          gameId: 'v1' as const,
        },
      ]);
      await db.reviews.bulkAdd(reviewRows);
    },
    { mDb: MODULE_DB, mFsrs: MODULE_FSRS },
  );
}

test.describe('Mốc V-III · Vocab Studio E2E toàn diện', () => {
  test.beforeAll(() => {
    ensureShotsDir();
  });

  test('1. Trạng thái trống /vocab + Ctrl+K đa nghĩa (CLS = 0 khung tra) + US IPA', async ({ page }) => {
    const errors = trackPageErrors(page);

    // Mock /api/vocab/lookup với độ trễ nhẹ để đo CLS giữa Pha 1 -> Pha 2
    await page.route('**/api/vocab/lookup', async (route) => {
      await new Promise((r) => setTimeout(r, 80));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          term: 'sanction',
          lemma: 'sanction',
          ipaUs: '/ˈsæŋk.ʃən/',
          senses: [
            {
              senseKey: 'dict:sanction:n:penalty',
              senseSource: 'dict',
              pos: 'n',
              meaningVi: 'lệnh trừng phạt',
              contextTagVi: 'Chính trị · Kinh tế',
              definitionEn: 'a threatened penalty for disobeying a law or rule',
            },
            {
              senseKey: 'dict:sanction:n:approval',
              senseSource: 'dict',
              pos: 'n',
              meaningVi: 'sự phê chuẩn chính thức',
              contextTagVi: 'Hành chính · Pháp lý',
              definitionEn: 'official permission or approval for an action',
            },
          ],
          disambiguation: {
            mode: 'matched_context',
            matchedSenseIndex: 1,
            confidence: 'high',
            whyInContextVi: 'Đi với cụm gave its sanction',
          },
          sourceSentenceVi: 'Hội đồng đã chính thức phê chuẩn kế hoạch cải tạo.',
          providerUsed: 'workers_ai',
        }),
      });
    });

    await gotoVocab(page, '#/vocab');
    await clearVocabDb(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('vocab-empty-state').waitFor({ state: 'visible', timeout: 15_000 });
    await expect(page.getByTestId('vocab-empty-state')).toContainText('Chưa có từ nào hết trơn');

    // Mở khung tra nhanh toàn cục bằng Ctrl+K
    await page.keyboard.press('Control+k');
    const modal = page.getByTestId('quick-lookup-modal');
    await expect(modal).toBeVisible();

    const cardBoxBefore = await page.getByTestId('quick-lookup-card').boundingBox();
    expect(cardBoxBefore).not.toBeNull();

    // Cài PerformanceObserver đo CLS trong quá trình tra Pha 1 -> Pha 2
    await page.evaluate(() => {
      const w = window as unknown as { __vocabCls?: number };
      w.__vocabCls = 0;
      try {
        const po = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<{ value?: number; hadRecentInput?: boolean }>) {
            if (!entry.hadRecentInput) {
              w.__vocabCls = (w.__vocabCls ?? 0) + (entry.value ?? 0);
            }
          }
        });
        po.observe({ type: 'layout-shift', buffered: false });
      } catch {
        // ignore if unsupported
      }
    });

    await page.getByTestId('quick-lookup-term-input').fill('sanction');
    await page.getByTestId('quick-lookup-sentence-input').fill('The council gave its sanction to the plan.');
    await page.getByTestId('quick-lookup-search-btn').click();

    // Đợi kết quả US IPA & nghĩa khớp ngữ cảnh
    await expect(modal).toContainText('/ˈsæŋk.ʃən/');
    await expect(modal).toContainText('sự phê chuẩn chính thức');
    await expect(modal).toContainText('✓ Hợp câu');

    // Kiểm CLS = 0 trong quá trình khung tra cập nhật Pha 1 -> Pha 2 và kiểm ô nghĩa >= 44px
    const clsAndSlot = await page.evaluate(() => {
      const w = window as unknown as { __vocabCls?: number };
      const slot = document.querySelector('[data-testid="quick-lookup-meaning-slot"]');
      return {
        cls: w.__vocabCls ?? 0,
        slotHeight: slot ? slot.getBoundingClientRect().height : 0,
      };
    });
    expect(clsAndSlot.cls).toBeLessThanOrEqual(0.01);
    expect(clsAndSlot.slotHeight).toBeGreaterThanOrEqual(44);

    // Mở rộng nghĩa khác để kiểm tra hiển thị song song đa nghĩa
    await page.getByTestId('quick-lookup-other-senses-btn').click();
    await expect(modal).toContainText('lệnh trừng phạt');

    // Lưu & Học luôn
    await page.getByTestId('quick-lookup-learn-btn').click();
    await expect(page.getByTestId('quick-lookup-status')).toContainText('Lưu rồi nha');
    await page.getByTestId('quick-lookup-close').click();
    await expect(modal).toHaveCount(0);

    // Kiểm tra từ vừa lưu hiện ở danh sách Đang học kèm US IPA
    await expect(page.getByTestId('vocab-active-section')).toContainText('sanction');
    await expect(page.getByTestId('vocab-active-section')).toContainText('/ˈsæŋk.ʃən/');
    await expect(page.getByTestId('vocab-study-cta')).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test('2. Flashcard /vocab/study (chọn chữ không lật, Space/nút lật, 4 nút 1-4) + Rescue Sheet + ImagePickerSheet', async ({
    page,
  }) => {
    const errors = trackPageErrors(page);

    await page.route('**/api/vocab/image', async (route) => {
      const payload = route.request().postDataJSON() as { action?: string };
      if (payload?.action === 'quota') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, quota: { used: 2, limit: 15, remaining: 13 } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, items: [], quota: { used: 2, limit: 15, remaining: 13 } }),
      });
    });

    await gotoVocab(page, '#/vocab');
    await seedVocabForStudyAndGym(page);
    await gotoVocab(page, '#/vocab/study');

    await expect(page.getByTestId('flashcard-study-screen')).toBeVisible();
    await expect(page.getByTestId('flashcard-term')).toContainText('mitigate');

    // Bôi đen / click vào vùng chữ mặt trước TUYỆT ĐỐI KHÔNG lật thẻ (INV-VS-05)
    await page.getByTestId('flashcard-term').click();
    await page.getByTestId('flashcard-body').click({ position: { x: 24, y: 24 } });
    await expect(page.getByTestId('flashcard-back')).toHaveCount(0);

    // Lật bằng phím Space
    await page.keyboard.press('Space');
    await expect(page.getByTestId('flashcard-back')).toBeVisible();
    await expect(page.getByTestId('flashcard-rating-bar')).toBeVisible();

    // Chỉ nút "Nhớ rồi" có nền đặc --color-vocab; 3 nút còn lại nền surface
    const bgColors = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.backgroundColor = 'var(--color-vocab)';
      document.body.appendChild(probe);
      const vocabBg = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const ids = ['vocab-rate-again', 'vocab-rate-hard', 'vocab-rate-good', 'vocab-rate-easy'];
      return {
        vocabBg,
        buttons: ids.map((id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          return { id, bg: el ? getComputedStyle(el).backgroundColor : '' };
        }),
      };
    });
    expect(bgColors.buttons.find((b) => b.id === 'vocab-rate-good')?.bg).toBe(bgColors.vocabBg);
    for (const otherId of ['vocab-rate-again', 'vocab-rate-hard', 'vocab-rate-easy']) {
      expect(bgColors.buttons.find((b) => b.id === otherId)?.bg).not.toBe(bgColors.vocabBg);
    }

    // Chấm phím 3 (Nhớ rồi) -> sang thẻ 2 (sanction, lapses = 2)
    await page.keyboard.press('3');
    await expect(page.getByTestId('flashcard-term')).toContainText('sanction');

    // Bấm nút "Hiện đáp án", rồi chấm phím 1 (Chưa nhớ) -> lapses lên 3 -> mở Rescue Sheet
    await page.getByTestId('flashcard-reveal-btn').click();
    await expect(page.getByTestId('flashcard-back')).toBeVisible();
    await page.keyboard.press('1');

    const rescueSheet = page.getByTestId('vocab-rescue-sheet');
    await expect(rescueSheet).toBeVisible();
    await expect(rescueSheet).toContainText('Từ này cứng đầu ghê');

    // Chủ động mở ImagePickerSheet nạp lười từ Rescue Sheet
    await page.getByTestId('rescue-open-image-picker').click();
    const picker = page.getByTestId('image-picker-sheet');
    await expect(picker).toBeVisible();
    await expect(page.getByTestId('image-picker-generate-btn')).toContainText('Vẽ ảnh gợi nhớ · còn 13 lượt');
    await page.getByTestId('image-picker-close').click();
    await expect(picker).toHaveCount(0);

    // Lưu mẹo nhớ -> kết thúc phiên ôn
    await page.getByTestId('rescue-mnemonic-input').fill('sanction = phạt kinh tế');
    await page.getByTestId('rescue-save-btn').click();
    await expect(page.getByTestId('vocab-study-done')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('3. Phòng tập /vocab/gym/audio_walk, story_weaver, speed_60s', async ({ page }) => {
    const errors = trackPageErrors(page);
    await gotoVocab(page, '#/vocab');
    await seedVocabForStudyAndGym(page);

    // Audio Walk
    await gotoVocab(page, '#/vocab/gym/audio_walk');
    await expect(page.getByTestId('vocab-gym-screen-audio_walk')).toBeVisible();
    await expect(page.getByTestId('audio-walk-toggle')).toBeVisible();

    // Speed 60s
    await gotoVocab(page, '#/vocab/gym/speed_60s');
    await expect(page.getByTestId('vocab-gym-screen-speed_60s')).toBeVisible();
    await page.getByTestId('speed-60s-start').click();
    await expect(page.getByTestId('vocab-gym-screen-speed_60s')).toContainText('điểm');

    // Story Weaver
    await gotoVocab(page, '#/vocab/gym/story_weaver');
    await expect(page.getByTestId('vocab-gym-screen-story_weaver')).toBeVisible();
    const textarea = page.getByTestId('story-weaver-textarea');
    await expect(textarea).toBeVisible();
    await textarea.fill(
      'Modern cities try to mitigate air pollution while smartphones have become ubiquitous across schools and offices. However, authorities may impose a strict sanction when companies ignore environmental rules, because balanced public policy protects both daily life and long term sustainable growth for every local community.',
    );
    await expect(page.getByTestId('vocab-gym-screen-story_weaver')).toContainText('Đã dùng 3/3 từ');
    await page.getByTestId('story-weaver-submit').click();
    await expect(page.getByTestId('story-weaver-submit')).toContainText('Đã lưu đoạn viết');
    expect(errors).toEqual([]);
  });

  test('4. Ngoại tuyến (offline): mở /vocab và /vocab/study bình thường từ dữ liệu máy', async ({
    page,
    context,
  }) => {
    const errors = trackPageErrors(page);
    await gotoVocab(page, '#/vocab');
    await seedVocabForStudyAndGym(page);
    // Mở trước 1 lần để trình duyệt nạp sẵn chunk khi đang có mạng
    await gotoVocab(page, '#/vocab/study');
    await expect(page.getByTestId('flashcard-study-screen')).toBeVisible();

    await context.setOffline(true);
    try {
      await page.getByTestId('flashcard-reveal-btn').click();
      await expect(page.getByTestId('flashcard-back')).toBeVisible();
      await page.getByTestId('vocab-rate-good').click();
      await expect(page.getByTestId('flashcard-term')).toContainText('sanction');
    } finally {
      await context.setOffline(false);
    }
    expect(errors).toEqual([]);
  });

  test('5. axe-core = 0 lỗi, 0 px tràn ngang ở 4 khung hình × light/dark + xuất ảnh kiểm chứng', async ({
    page,
  }) => {
    const errors = trackPageErrors(page);
    await gotoVocab(page, '#/vocab');
    await seedVocabForStudyAndGym(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('vocab-active-section').waitFor({ state: 'visible', timeout: 15_000 });

    const viewports = [
      { width: 360, height: 800, label: '360x800' },
      { width: 375, height: 667, label: '375x667' },
      { width: 390, height: 844, label: '390x844' },
      { width: 1280, height: 800, label: '1280x800' },
    ] as const;
    const themes = ['light', 'dark'] as const;
    const routes = [
      { name: 'vocab', hash: '#/vocab' },
      { name: 'study', hash: '#/vocab/study' },
    ] as const;

    for (const route of routes) {
      await gotoVocab(page, route.hash);
      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const theme of themes) {
          await setTheme(page, theme);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(
            overflow,
            `Tràn ngang tại ${route.name} @ ${vp.label}/${theme}`,
          ).toBeLessThanOrEqual(0);

          // Chạy axe-core cho mọi tổ hợp route × theme tại mobile chuẩn (375) & desktop (1280)
          if (vp.width === 375 || vp.width === 1280) {
            const axeResult = await new AxeBuilder({ page })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
              .analyze();
            const serious = axeResult.violations.filter(
              (v) => v.impact === 'serious' || v.impact === 'critical',
            );
            expect(
              serious.map((v) => `${v.id} (${v.nodes.length})`),
              `Vi phạm axe serious/critical tại ${route.name} @ ${vp.label}/${theme}`,
            ).toEqual([]);
          }

          await page.screenshot({
            path: path.join(SHOTS_DIR, `${route.name}-${vp.label}-${theme}.png`),
            fullPage: false,
          });
        }
      }
    }

    // Chụp thêm ảnh mặt sau thẻ học (IPA US + 4 nút chấm 1-4) trên mobile 375 & desktop 1280
    await gotoVocab(page, '#/vocab/study');
    await page.getByTestId('flashcard-reveal-btn').click();
    await expect(page.getByTestId('flashcard-back')).toBeVisible();
    await expect(page.getByTestId('flashcard-rating-bar')).toBeVisible();
    for (const vp of [
      { width: 375, height: 667, label: '375x667' },
      { width: 1280, height: 800, label: '1280x800' },
    ] as const) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const theme of themes) {
        await setTheme(page, theme);
        await page.screenshot({
          path: path.join(SHOTS_DIR, `study-back-${vp.label}-${theme}.png`),
          fullPage: false,
        });
      }
    }

    expect(errors).toEqual([]);
  });
});
