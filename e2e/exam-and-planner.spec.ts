import { gzipSync } from 'node:zlib';
import { test, expect, type Page } from '@playwright/test';

const MODULE_DB = '/src/core/storage/db.ts';
const MODULE_PROFILE = '/src/core/storage/repos/profileRepo.ts';
const MODULE_FSRS = '/src/core/srs/fsrsAdapter.ts';
const MODULE_BOSS = '/src/core/boss/bossRepo.ts';

function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function gotoApp(page: Page, hash: string): Promise<void> {
  await page.goto(`/${hash}`, { waitUntil: 'domcontentloaded' });
  await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });
}

function makeGoldPassage(
  id: `rp:${string}`,
  title: string,
  opts: { tfngCount?: number; withGapFill?: boolean; withHeadings?: boolean } = {},
) {
  const tfngCount = opts.tfngCount ?? 2;
  const groups: unknown[] = [];
  let qNum = 1;

  if (tfngCount > 0) {
    groups.push({
      groupId: `${id}_tfng`,
      type: 'tfng',
      instructions: 'Write TRUE, FALSE, or NOT GIVEN.',
      questions: Array.from({ length: tfngCount }, (_, i) => ({
        qid: `${id}_q${qNum}`,
        number: qNum++,
        prompt: `Research finding ${i + 1} confirms canopy cooling in dense districts.`,
        answer: { key: i % 2 === 0 ? 'TRUE' : 'FALSE' },
        evidence: [
          {
            paragraph: 'A',
            start: 0,
            end: 58,
            quote: 'Urban tree canopies reduce surface heat by up to 4 degrees.',
          },
        ],
        explanationVi: `Giải thích câu ${i + 1}.`,
      })),
    });
  }

  if (opts.withGapFill) {
    groups.push({
      groupId: `${id}_gap`,
      type: 'sentence_completion',
      instructions: 'Write ONE WORD ONLY from the passage.',
      wordLimit: { words: 1, allowNumber: false },
      questions: [
        {
          qid: `${id}_gap1`,
          number: qNum++,
          prompt: 'Tree canopies lower local ___ temperatures.',
          answer: { accepted: ['surface'] },
          evidence: [
            {
              paragraph: 'A',
              start: 0,
              end: 58,
              quote: 'Urban tree canopies reduce surface heat by up to 4 degrees.',
            },
          ],
          explanationVi: 'Từ cần điền là surface (1 từ).',
        },
      ],
    });
  }

  if (opts.withHeadings) {
    groups.push({
      groupId: `${id}_head`,
      type: 'headings',
      instructions: 'Choose the correct heading for Paragraph A.',
      headings: [
        { key: 'i', text: 'Cooling benefits of urban trees' },
        { key: 'ii', text: 'History of asphalt roads' },
      ],
      questions: [
        {
          qid: `${id}_h1`,
          number: qNum++,
          prompt: 'Paragraph A',
          answer: { key: 'i' },
          evidence: [
            {
              paragraph: 'A',
              start: 0,
              end: 58,
              quote: 'Urban tree canopies reduce surface heat by up to 4 degrees.',
            },
          ],
          explanationVi: 'Đoạn A nói về lợi ích làm mát.',
        },
      ],
    });
  }

  return {
    id,
    level: 'P1',
    reserved: true,
    title,
    topic: 'urban',
    paragraphs: [
      {
        label: 'A',
        text: 'Urban tree canopies reduce surface heat by up to 4 degrees. Measurements across twenty neighbourhoods confirmed steady cooling during peak summer afternoons.',
      },
    ],
    wordCount: 22,
    questionGroups: groups,
    provenance: {
      createdBy: 'human',
      source: 'cambridge-byod-test',
      license: 'private-byod',
      qa: { schema: 'pass' },
    },
  };
}

function makeGoldListeningEpisode(id: `lep:${string}`) {
  return {
    id,
    part: 1,
    reserved: true,
    title: 'Museum Archive Enquiry',
    contextEn: 'A student asks about an exhibition schedule.',
    difficulty: 4,
    speakers: [{ id: 's1', name: 'Archivist', role: 'Staff', voice: 'bf_lily', accent: 'uk' }],
    script: [
      {
        lineId: 'l1',
        speakerId: 's1',
        text: 'The main colour scheme dates back to the 19th century.',
        start: 0,
        end: 5,
      },
    ],
    audio: {
      path: 'audio/listening/p1_res_001.mp3',
      durationSec: 60,
      sha256: 'test-sha',
      loudnessLUFS: -16,
    },
    questionGroups: [
      {
        groupId: `${id}_form`,
        type: 'form_completion',
        instructions: 'Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.',
        wordLimit: { words: 2, allowNumber: true },
        previewSec: 10,
        template: {
          title: 'Archive Notes',
          rows: [
            { label: 'Gallery theme', blankQid: `${id}_q1` },
            { label: 'Era', blankQid: `${id}_q2` },
          ],
        },
        questions: [
          {
            qid: `${id}_q1`,
            number: 1,
            prompt: 'Gallery theme',
            answer: { accepted: ['colour'] },
            evidence: { lineId: 'l1', start: 0, end: 2 },
            traps: [],
          },
          {
            qid: `${id}_q2`,
            number: 2,
            prompt: 'Era',
            answer: { accepted: ['(the) 19th century'] },
            evidence: { lineId: 'l1', start: 2, end: 5 },
            traps: [],
          },
        ],
      },
    ],
    provenance: {
      createdBy: 'human',
      source: 'cambridge-byod-test',
      license: 'private-byod',
      qa: { schema: 'pass' },
    },
  };
}

async function importLexpackViaUi(
  page: Page,
  pack: Record<string, unknown>,
  fileName: string,
  gzipped = false,
): Promise<void> {
  await gotoApp(page, '#/library');
  await expect(page.getByTestId('byod-manager-card')).toBeVisible();
  const raw = JSON.stringify(pack);
  const buffer = gzipped ? Buffer.from(gzipSync(Buffer.from(raw, 'utf-8'))) : Buffer.from(raw, 'utf-8');
  await page.getByTestId('byod-file-input').setInputFiles({
    name: fileName,
    mimeType: gzipped ? 'application/gzip' : 'application/json',
    buffer,
  });
  await expect(page.getByTestId('byod-status-banner')).toContainText('thành công');
}

test.describe('Cổng G6 · Phòng thi X1, Hôm nay v2, Sảnh 6 Khu, Thống kê & BYOD', () => {
  test('1. Nhập .lexpack GOLD_CAMBRIDGE → mở X1, khóa Tier 0, chặn Ctrl+F, INV-DATA-01, highlight+note & lưu liên tục qua reload', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);

    // Trang bị sẵn 1 Bùa để kiểm chứng X1 ép Tier 0 ẩn Bùa 100%
    await gotoApp(page, '#/');
    await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      await db.kv.put({
        key: 'charms',
        value: { version: 1, unlockedIds: ['owl_focus'], equippedIds: ['owl_focus'] },
      });
    }, MODULE_DB);

    const pack = {
      id: 'cam-g6-pack',
      name: 'Cambridge 20 · Test 1 (G6)',
      version: '1.0',
      provenanceTier: 'GOLD_CAMBRIDGE',
      examSets: [
        {
          id: 'cam-g6-t1',
          title: 'Cambridge 20 · Test 1',
          provenanceTier: 'GOLD_CAMBRIDGE',
          descriptionVi: 'Đề chuẩn kiểm G6 (Listening + Reading).',
          listening: [makeGoldListeningEpisode('lep:g6_l1')],
          reading: [makeGoldPassage('rp:g6_r1', 'Urban Canopy Cooling', { tfngCount: 2, withGapFill: true })],
        },
      ],
    };

    await importLexpackViaUi(page, pack, 'cam-g6-t1.lexpack', true);
    await expect(page.getByTestId('byod-pack-item-cam-g6-pack')).toBeVisible();

    // Bấm mở thẳng Phòng thi X1 từ thẻ BYOD
    await page.getByTestId('byod-open-x1-cam-g6-pack').click();
    await expect(page).toHaveURL(/#\/exam/);

    // Kiểm tra sảnh X1: thấy ngay bộ đề vừa nhập + Tier 0 (0 Mascot, 0 Bùa, không lộ "Band ≈" / "Luyện")
    await expect(page.getByTestId('x1-set-cam-g6-t1')).toBeVisible();
    await expect(page.getByTestId('x1-set-cam-g6-t1')).toContainText('Chuẩn Vàng');
    await expect(page.locator('[data-mascot]')).toHaveCount(0);
    await expect(page.getByTestId('play-charms-hud')).toHaveCount(0);
    await expect(page.getByTestId('play-level-chip')).toHaveText('Thi');
    await expect(page.getByTestId('x1-exam-room')).not.toContainText('Band ≈');
    await expect(page.getByTestId('x1-exam-room')).not.toContainText('Luyện');

    // Chọn Đủ Listening + Reading & vào phòng thi
    await page.getByTestId('x1-scope-full_lr').click();
    await page.getByTestId('x1-start-exam-btn').click();
    const activeRoom = page.getByTestId('x1-exam-active');
    await expect(activeRoom).toBeVisible();
    await expect(activeRoom).toHaveAttribute('data-theme', 'exam');
    await expect(activeRoom).toHaveAttribute('data-mode', 'exam');
    await expect(page.locator('[data-mascot]')).toHaveCount(0);
    await expect(page.getByTestId('play-charms-hud')).toHaveCount(0);

    // Chặn Ctrl+F hiện nhắc lịch sự
    await page.keyboard.press('Control+f');
    await expect(page.getByTestId('x1-ctrlf-notice')).toBeVisible();

    // Điền Listening theo INV-DATA-01: US spelling "color" khớp "colour"; bỏ "(the)" trong "(the) 19th century"
    await page.getByTestId('x1-input-lep:g6_l1_q1').fill('color');
    await page.getByTestId('x1-input-lep:g6_l1_q2').fill('19th century');

    // Sang 2' soát cuối -> sang Reading
    await page.getByTestId('x1-next-stage-btn').click();
    await expect(page.getByTestId('x1-listening-review-banner')).toBeVisible();
    await page.getByTestId('x1-next-stage-btn').click();
    await expect(page.getByTestId('x1-reading-passage-1')).toBeVisible();

    // Điền Reading: 2 câu đúng + 1 câu cố tình sai (vi phạm word limit) để kích hoạt PostMortem
    await page.getByTestId('x1-q-rp:g6_r1_q1-opt-TRUE').click();
    await page.getByTestId('x1-q-rp:g6_r1_q2-opt-FALSE').click();
    await page.getByTestId('x1-input-rp:g6_r1_gap1').fill('surface heat'); // 2 words > ONE WORD ONLY -> must be wrong!

    // Highlight + Ghi chú trên bài đọc Reading
    const paraA = page.getByTestId('highlighter-para-A');
    await paraA.evaluate((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const firstText = walker.nextNode();
      if (!firstText) return;
      const range = document.createRange();
      range.setStart(firstText, 0);
      range.setEnd(firstText, Math.min(18, (firstText.textContent ?? '').length));
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    });
    await paraA.dispatchEvent('pointerup');
    await page.getByRole('button', { name: 'Gắn ghi chú' }).click();
    await page.getByPlaceholder('Nhập ghi chú ngắn...').fill('Từ khóa nhiệt độ');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(paraA.locator('mark[data-highlight-kind="exam"]')).toHaveCount(1);

    // Reload trang giữa chừng -> tiếp tục phiên thi -> xác nhận không mất đáp án, highlight & ghi chú
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });
    await expect(page.getByTestId('x1-resume-banner')).toBeVisible();
    await page.getByTestId('x1-resume-btn').click();

    await expect(page.getByTestId('x1-exam-active')).toBeVisible();
    await expect(page.getByTestId('x1-input-rp:g6_r1_gap1')).toHaveValue('surface heat');
    const restoredMark = page.getByTestId('highlighter-para-A').locator('mark[data-highlight-kind="exam"]');
    await expect(restoredMark).toHaveCount(1);
    await expect(restoredMark.first()).toHaveAttribute('title', /Từ khóa nhiệt độ/);

    // Kiểm tra đáp án Listening trước đó cũng còn nguyên trong phiên đang lưu và Reading đủ 3/3
    await expect(page.getByTestId('x1-submit-exam-btn')).toContainText('(3/3)');
    const restoredListening = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      const row = await db.kv.get('x1_active_session');
      return (row?.value as { listeningAnswers?: Record<string, string> } | undefined)?.listeningAnswers ?? null;
    }, MODULE_DB);
    expect(restoredListening).toEqual({
      'lep:g6_l1_q1': 'color',
      'lep:g6_l1_q2': '19th century',
    });

    // Nộp bài -> kiểm INV-DATA-01: Listening đạt 2/2 (40/40), Reading 2/3 (chặn vượt word limit)
    await page.getByTestId('x1-submit-exam-btn').click();
    await page.getByTestId('x1-confirm-submit-btn').click();
    await expect(page.getByTestId('x1-report-screen')).toBeVisible();

    await expect(page.getByTestId('x1-score-L')).toContainText('40/40');
    await expect(page.getByTestId('x1-score-R')).toContainText('2/3');
    await expect(page.getByTestId('x1-official-status-banner')).toContainText('Đã ghi Band chính thức');

    // Bước Mổ đề bắt buộc: nút hoàn tất bị khóa trước khi tag xong
    const finishBtn = page.getByTestId('x1-report-finish-btn');
    await expect(finishBtn).toBeDisabled();
    await page.getByTestId('post-mortem-rp:g6_r1_gap1-skimmed').click();
    await page.getByTestId('post-mortem-save-btn').click();
    await expect(page.getByTestId('x1-weekly-focus-card')).toBeVisible();
    await expect(finishBtn).toBeEnabled();

    const weeklyKv = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      const row = await db.kv.get('x1_weekly_focus_recommendation');
      return row?.value ?? null;
    }, MODULE_DB);
    expect(weeklyKv).not.toBeNull();

    // Quay về Hôm nay v2 kiểm tra gợi ý tuần từ X1 (full_lr -> skill 'LR', recommendedModes ['r3'])
    await finishBtn.click();
    await expect(page).toHaveURL(/#\/hub/); // X1 opened from #/exam without ?from=today returns to /hub
    await gotoApp(page, '#/');
    await expect(page.getByTestId('today-weekly-focus-banner')).toBeVisible();
    await expect(page.getByTestId('today-plan-list')).toContainText(/Gap Filler|R3/);

    expect(errors).toEqual([]);
  });

  test('2. INV-PED-01 & Band Gate 6.5 (+500 XP): VERIFIED_OPEN & lần 2 không ghi Band; 2 đề GOLD lần đầu mở Gate & hiện trên StatsScreen', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);

    // Nạp 1 gói VERIFIED_OPEN và 2 gói GOLD_CAMBRIDGE (mỗi đề Reading đủ 40 câu để test ngưỡng StatsScreen)
    await importLexpackViaUi(page, {
      id: 'open-pack',
      name: 'Kho Mở Luyện X1',
      provenanceTier: 'VERIFIED_OPEN',
      examSets: [
        {
          id: 'open-sim-1',
          title: 'Đề Mở Mô Phỏng 1',
          provenanceTier: 'VERIFIED_OPEN',
          reading: [makeGoldPassage('rp:open_sim_1', 'Open Reading', { tfngCount: 4 })],
        },
      ],
    }, 'open-sim-1.lexpack');

    await importLexpackViaUi(page, {
      id: 'gold-pack-1',
      name: 'Cambridge 19 · Test 1',
      provenanceTier: 'GOLD_CAMBRIDGE',
      examSets: [
        {
          id: 'gold-c19-t1',
          title: 'Cambridge 19 · Test 1',
          provenanceTier: 'GOLD_CAMBRIDGE',
          reading: [makeGoldPassage('rp:c19_t1', 'Cambridge 19 Passage 1', { tfngCount: 40 })],
        },
      ],
    }, 'gold-c19-t1.lexpack');

    await importLexpackViaUi(page, {
      id: 'gold-pack-2',
      name: 'Cambridge 19 · Test 2',
      provenanceTier: 'GOLD_CAMBRIDGE',
      examSets: [
        {
          id: 'gold-c19-t2',
          title: 'Cambridge 19 · Test 2',
          provenanceTier: 'GOLD_CAMBRIDGE',
          reading: [makeGoldPassage('rp:c19_t2', 'Cambridge 19 Passage 2', { tfngCount: 40 })],
        },
      ],
    }, 'gold-c19-t2.lexpack');

    // (a) Thi đề VERIFIED_OPEN -> tuyệt đối KHÔNG ghi Band chính thức
    await gotoApp(page, '#/exam');
    await page.getByTestId('x1-set-open-sim-1').click();
    await page.getByTestId('x1-scope-reading_only').click();
    await page.getByTestId('x1-start-exam-btn').click();
    for (let i = 1; i <= 4; i++) {
      await page.getByTestId(`x1-q-rp:open_sim_1_q${i}-opt-${i % 2 === 1 ? 'TRUE' : 'FALSE'}`).click();
    }
    await page.getByTestId('x1-submit-exam-btn').click();
    await page.getByTestId('x1-confirm-submit-btn').click();
    await expect(page.getByTestId('x1-official-status-banner')).toContainText('Kết quả tham khảo');

    const afterOpen = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      return { snaps: await db.bandSnapshots.count(), gates: (await db.kv.get('band_gates'))?.value ?? null };
    }, MODULE_DB);
    expect(afterOpen.snaps).toBe(0);
    expect(afterOpen.gates).toBeNull();

    // (b) Thi đề GOLD_CAMBRIDGE #1 lần đầu (28/40 = Band 6.5) -> ghi 1 bandSnapshot, chưa mở gate (cần 2 lần liên tiếp)
    await page.getByRole('button', { name: 'Chọn bộ đề khác' }).click();
    await page.getByTestId('x1-set-gold-c19-t1').click();
    await page.getByTestId('x1-scope-reading_only').click();
    await page.getByTestId('x1-start-exam-btn').click();
    for (let i = 1; i <= 28; i++) {
      await page.getByTestId(`x1-q-rp:c19_t1_q${i}-opt-${i % 2 === 1 ? 'TRUE' : 'FALSE'}`).click();
    }
    await page.getByTestId('x1-submit-exam-btn').click();
    await page.getByTestId('x1-confirm-submit-btn').click();
    await expect(page.getByTestId('x1-official-status-banner')).toContainText('Đã ghi Band chính thức');
    await expect(page.getByTestId('x1-band-gate-celebration')).toHaveCount(0);

    // Hoàn tất PostMortem (có 12 câu bỏ trống nhóm thành x1_unanswered_group)
    await page.getByTestId('post-mortem-x1_unanswered_group-skimmed').click();
    await page.getByTestId('post-mortem-save-btn').click();

    // (c) Làm lại CHÍNH đề GOLD_CAMBRIDGE #1 lần 2 -> tuyệt đối KHÔNG ghi Band hay mở Gate
    await page.getByRole('button', { name: 'Chọn bộ đề khác' }).click();
    await page.getByTestId('x1-set-gold-c19-t1').click();
    await page.getByTestId('x1-scope-reading_only').click();
    await page.getByTestId('x1-start-exam-btn').click();
    for (let i = 1; i <= 28; i++) {
      await page.getByTestId(`x1-q-rp:c19_t1_q${i}-opt-${i % 2 === 1 ? 'TRUE' : 'FALSE'}`).click();
    }
    await page.getByTestId('x1-submit-exam-btn').click();
    await page.getByTestId('x1-confirm-submit-btn').click();
    await expect(page.getByTestId('x1-official-status-banner')).toContainText('Lần làm lại');
    await expect(page.getByTestId('x1-band-gate-celebration')).toHaveCount(0);

    const afterRetryCount = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      return db.bandSnapshots.count();
    }, MODULE_DB);
    expect(afterRetryCount).toBe(1);

    await page.getByTestId('post-mortem-x1_unanswered_group-skimmed').click();
    await page.getByTestId('post-mortem-save-btn').click();

    // (d) Thi đề GOLD_CAMBRIDGE #2 khác hẳn lần đầu (28/40 = Band 6.5) -> mở Band Gate 6.5 (+500 Mastery XP)!
    await page.getByRole('button', { name: 'Chọn bộ đề khác' }).click();
    await page.getByTestId('x1-set-gold-c19-t2').click();
    await page.getByTestId('x1-scope-reading_only').click();
    await page.getByTestId('x1-start-exam-btn').click();
    for (let i = 1; i <= 28; i++) {
      await page.getByTestId(`x1-q-rp:c19_t2_q${i}-opt-${i % 2 === 1 ? 'TRUE' : 'FALSE'}`).click();
    }
    await page.getByTestId('x1-submit-exam-btn').click();
    await page.getByTestId('x1-confirm-submit-btn').click();

    await expect(page.getByTestId('x1-band-gate-celebration')).toBeVisible();
    await expect(page.getByTestId('x1-band-gate-celebration')).toContainText('Cổng 6.5');
    await expect(page.getByTestId('x1-band-gate-celebration')).toContainText('+500 Mastery XP');

    // Kiểm tra màn Thống kê (#/stats strictGoldFirstAttempt: true) phải hiện đúng Band Reading 6.5, còn Listening chưa thi vẫn giữ nhắc riêng
    await gotoApp(page, '#/stats');
    const bandGatesCard = page.getByTestId('stats-band-gates');
    await expect(bandGatesCard).toBeVisible();
    const readingTile = page.getByTestId('stats-band-gate-R');
    await expect(readingTile).toBeVisible();
    await expect(readingTile).toContainText('6.5');
    await expect(readingTile).toContainText('6.0 – 7.0');
    await expect(readingTile).not.toContainText('Cần thi X1 Chuẩn Vàng lần đầu');
    await expect(page.getByTestId('stats-band-gate-L')).toContainText('Cần thi X1 Chuẩn Vàng lần đầu');

    expect(errors).toEqual([]);
  });

  test('3. Hôm nay v2 (Hero CTA, Ngã ba Làm sâu, Câu đố Paraphrase, Ngày bận 10p, 0 zod rò vào #/) & Sảnh 6 Khu (18/18 ready, Boss N1, Ngược)', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/');

    await page.evaluate(
      async ({ mDb, mProfile, mFsrs, mBoss }) => {
        const { db } = await import(/* @vite-ignore */ mDb);
        const { createDefaultProfile } = await import(/* @vite-ignore */ mProfile);
        const { createNewCard } = await import(/* @vite-ignore */ mFsrs);
        const { seedDiagnosticBossesInDb } = await import(/* @vite-ignore */ mBoss);
        const prof = createDefaultProfile();
        prof.dailyGoalMin = 45;
        await db.profile.put(prof);
        await db.kv.put({ key: 'onboarding_done', value: true });
        await db.cards.put(createNewCard('vocab:mitigate', 'recog', { unlocked: true }));
        await seedDiagnosticBossesInDb(
          [
            { errorCode: 'ART-MISSING-SG', correct: false, quote: 'Student need good plan.' },
            { errorCode: 'ART-MISSING-SG', correct: false, quote: 'City is big place.' },
          ],
          db,
        );
      },
      { mDb: MODULE_DB, mProfile: MODULE_PROFILE, mFsrs: MODULE_FSRS, mBoss: MODULE_BOSS },
    );

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });

    // Hôm nay v2: 1 Hero CTA Trọng tâm, Ngã ba Làm sâu Thường/Elite, Câu đố Paraphrase Hôm nay
    await expect(page.getByTestId('today-next-action')).toBeVisible();
    await expect(page.getByTestId('today-next-start')).toBeVisible();
    await expect(page.getByTestId('today-deep-fork')).toBeVisible();
    await expect(page.getByTestId('today-fork-normal')).toBeVisible();
    await expect(page.getByTestId('today-fork-elite')).toBeVisible();
    await expect(page.getByTestId('today-daily-puzzle')).toBeVisible();
    await expect(page.getByTestId('today-daily-puzzle-btn')).toBeVisible();

    // Đảm bảo #/ không tải chunk zod (schemas) ở lần tải đầu
    const loadedSchemasOnToday = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((n) => n.includes('node_modules/zod') || n.includes('/schemas')),
    );
    expect(loadedSchemasOnToday).toEqual([]);

    // Bật Ngày bận -> chuyển sang Gói 10 phút (10p/ngày)
    await page.getByTestId('today-busy-toggle').click();
    await expect(page.getByTestId('today-busy-toggle')).toContainText('Đang ở Ngày bận');
    await expect(page.getByTestId('today-goal-chip')).toContainText('10p/ngày');
    await expect(page.getByTestId('today-deep-fork')).toHaveCount(0);

    // Kiểm tra Sảnh 6 Khu (18/18 ready, huy hiệu Band Gate, Boss sống trên N1, nút bật nhanh Ngược)
    await gotoApp(page, '#/hub');
    for (const zone of ['vocab', 'reading', 'listening', 'writing', 'speaking', 'arena']) {
      await expect(page.getByTestId(`hub-zone-${zone}`)).toBeVisible();
    }
    await expect(page.getByText('18/18 chế độ sẵn sàng')).toBeVisible();
    await expect(page.getByTestId('hub-coming-soon-section')).toHaveCount(0);
    await expect(page.getByTestId('hub-band-gates')).toBeVisible();
    await expect(page.getByTestId('hub-n1-boss-badge')).toContainText('1 Boss đang sống');

    // Nút bật nhanh Ngược (?reverse=1)
    await page.getByTestId('hub-reverse-r1').click();
    await expect(page).toHaveURL(/#\/play\/r1\?reverse=1/);

    expect(errors).toEqual([]);
  });

  test('4. Cài đặt (2 ngày nghỉ kế hoạch + 21 trọng số + 0 FSRS) & Mobile 375x667 / 390x844 không tràn ngang trên 6 route', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);

    // Kiểm tra Cài đặt: 2 ngày nghỉ kế hoạch/tuần + 21 trọng số lịch ôn + 0 chữ "FSRS"
    await gotoApp(page, '#/settings');
    await page.getByTestId('settings-rest-day-1').click();
    await page.getByTestId('settings-rest-day-4').click();
    await expect(page.getByTestId('settings-rest-day-1')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-rest-day-4')).toHaveAttribute('aria-pressed', 'true');

    // Thử chọn ngày thứ 3 bị chặn tối đa 2 ngày
    await page.getByTestId('settings-rest-day-6').click();
    await expect(page.getByTestId('settings-rest-day-6')).toHaveAttribute('aria-pressed', 'false');

    const weights = Array.from({ length: 21 }, (_, i) => (0.25 + i * 0.04).toFixed(2)).join(', ');
    await page.getByTestId('settings-review-weights-input').fill(weights);
    await page.getByTestId('settings-save-review-weights').click();
    await expect(page.getByText('Đã lưu 21 trọng số lịch ôn cá nhân')).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });
    await expect(page.getByTestId('settings-rest-day-1')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-rest-day-4')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-review-weights-input')).not.toHaveValue('');
    await expect(page.locator('body')).not.toContainText('FSRS');

    // Kiểm tra 0 px tràn ngang trên 375x667 & 390x844 cho đủ 6 route /, /hub, /library, /stats, /settings, /exam
    for (const vp of [
      { width: 375, height: 667 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of ['#/', '#/hub', '#/library', '#/stats', '#/settings', '#/exam']) {
        await gotoApp(page, route);
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `Tràn ngang tại ${route} (${vp.width}x${vp.height})`).toBeLessThanOrEqual(0);
        await expect(page.locator('body')).not.toContainText('FSRS');
      }
    }

    expect(errors).toEqual([]);
  });
});
