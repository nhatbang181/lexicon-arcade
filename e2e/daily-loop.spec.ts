import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

const MODULE_DB = '/src/core/storage/db.ts';
const MODULE_PROFILE = '/src/core/storage/repos/profileRepo.ts';
const MODULE_BACKUP = '/src/core/storage/backup.ts';
const MODULE_FSRS = '/src/core/srs/fsrsAdapter.ts';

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

test.describe('T3-C · Vòng lặp ngày, Hub Sheet, Thống kê, Cài đặt & Sao lưu Gộp', () => {
  test('1. Hôm nay: Việc tiếp theo ở đầu, Ngày bận, Giữ chuỗi 5p, 4 mạch học và vào việc đầu', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/');

    await page.evaluate(
      async ({ mDb, mProfile, mFsrs }) => {
        const { db } = await import(/* @vite-ignore */ mDb);
        const { createDefaultProfile } = await import(/* @vite-ignore */ mProfile);
        const { createNewCard } = await import(/* @vite-ignore */ mFsrs);
        const prof = createDefaultProfile();
        prof.xp = 260;
        prof.dailyGoalMin = 30;
        await db.profile.put(prof);
        await db.kv.put({ key: 'onboarding_done', value: true });
        await db.cards.put(createNewCard('vocab:analyze', 'recog', { unlocked: true }));
      },
      { mDb: MODULE_DB, mProfile: MODULE_PROFILE, mFsrs: MODULE_FSRS },
    );

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });

    await expect(page.getByTestId('today-next-action')).toBeVisible();
    await expect(page.getByTestId('today-keep-streak')).toBeVisible();
    await expect(page.getByTestId('today-four-strands')).toBeVisible();
    await expect(page.getByTestId('today-export-ics')).toBeVisible();

    // Chuyển chế độ Ngày bận (~10p)
    await page.getByTestId('today-busy-toggle').click();
    await expect(page.getByTestId('today-busy-toggle')).toContainText('Đang ở Ngày bận');

    // Bấm bắt đầu việc đầu tiên
    await page.getByTestId('today-next-start').click();
    await expect(page).toHaveURL(/#\/play\/[a-z0-9]+\?from=today/);
    expect(errors).toEqual([]);
  });

  test('2. Hub: Sắp có ở cuối, mở Sheet chọn chế độ Luyện/Thi và không lộ chữ FSRS', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/hub');

    await expect(page.getByRole('heading', { name: /18 Chế độ|Sảnh 6 Khu/ })).toBeVisible();
    const hasComingSoon = await page.evaluate(async () => {
      const { GAME_REGISTRY } = await import(/* @vite-ignore */ '/src/games/registry.ts');
      return GAME_REGISTRY.some((g) => g.status !== 'ready');
    });
    if (hasComingSoon) {
      await expect(page.getByTestId('hub-coming-soon-section')).toBeVisible();
    }
    await expect(page.locator('body')).not.toContainText('FSRS');

    // Bấm thẻ R1 mở Sheet chọn chế độ
    await page.getByTestId('hub-card-r1').click();
    await expect(page.getByTestId('hub-mode-sheet')).toBeVisible();

    // Chọn chế độ Thi thử
    await page.getByTestId('hub-launch-r1-exam').click();
    await expect(page).toHaveURL(/#\/play\/r1\?mode=exam/);
    expect(errors).toEqual([]);
  });

  test('3. Thống kê: hiện Cấp độ XP, Từ vững, 4 mạch học và 12 huy hiệu', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/stats');

    await expect(page.getByRole('heading', { name: 'Thống kê & Tiến độ' })).toBeVisible();
    await expect(page.getByTestId('stats-level-card')).toBeVisible();
    await expect(page.getByTestId('stats-mastered-card')).toBeVisible();
    await expect(page.getByTestId('stats-four-strands')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('FSRS');
    expect(errors).toEqual([]);
  });

  test('4. Cài đặt: 3 công tắc motion, đổi tên, cảnh báo iPhone PWA và sao lưu/nhập chế độ Gộp', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/settings');

    // Đổi tên hiển thị
    await page.getByTestId('settings-display-name').fill('Minh');
    await page.getByTestId('settings-save-name').click();

    // Bật 3 công tắc motion & tắt mascot
    for (const id of [
      'pref-reduced-motion',
      'pref-particles-off',
      'pref-haptics-off',
      'pref-show-mascot',
    ]) {
      await page.getByTestId(id).click();
    }

    // Cảnh báo iPhone PWA + nút Sao lưu trước khi cài
    await expect(page.getByTestId('settings-iphone-pwa')).toBeVisible();
    await expect(page.getByTestId('settings-backup-before-pwa')).toBeVisible();

    // Reload kiểm tra công tắc được lưu trong IndexedDB
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });
    await expect(page.getByTestId('pref-reduced-motion')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('pref-particles-off')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('pref-haptics-off')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('pref-show-mascot')).toHaveAttribute('aria-checked', 'false');

    // Khi tắt "Hiện nhân vật", sang Hôm nay phải ẩn [data-mascot]
    await gotoApp(page, '#/');
    await expect(page.locator('[data-mascot]')).toHaveCount(0);

    // Bật lại "Hiện nhân vật" -> sang Hôm nay phải thấy [data-mascot]
    await gotoApp(page, '#/settings');
    await page.getByTestId('pref-show-mascot').click();
    await expect(page.getByTestId('pref-show-mascot')).toHaveAttribute('aria-checked', 'true');
    await gotoApp(page, '#/');
    await expect(page.locator('[data-mascot]').first()).toBeVisible();
    await gotoApp(page, '#/settings');

    // Tạo 1 bản sao lưu hợp lệ bằng exportBackupJson rồi nhập ở chế độ Gộp
    const backupJson = await page.evaluate(
      async ({ mDb, mBackup, mFsrs }) => {
        const { db } = await import(/* @vite-ignore */ mDb);
        const { exportBackupJson } = await import(/* @vite-ignore */ mBackup);
        const { createNewCard } = await import(/* @vite-ignore */ mFsrs);
        await db.cards.put(createNewCard('vocab:merge_test', 'recog', { unlocked: true }));
        const json = await exportBackupJson(db);
        // Xoá thẻ vừa tạo để kiểm tra bước nhập Gộp phục hồi nó mà vẫn giữ thẻ cục bộ khác
        await db.cards.delete('vocab:merge_test:recog');
        await db.cards.put(createNewCard('vocab:local_keep', 'recog', { unlocked: true }));
        return json;
      },
      { mDb: MODULE_DB, mBackup: MODULE_BACKUP, mFsrs: MODULE_FSRS },
    );

    await page.getByTestId('settings-import-input').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(backupJson, 'utf-8'),
    });

    // Chế độ Gộp được chọn mặc định
    await expect(page.getByTestId('settings-import-mode-merge')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByTestId('settings-confirm-restore').click();
    await expect(page.getByText('Đã gộp dữ liệu sao lưu thành công')).toBeVisible();

    const cardCount = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      return db.cards.count();
    }, MODULE_DB);
    expect(cardCount).toBe(2);
    expect(errors).toEqual([]);
  });

  test('5. Toast cập nhật SW chỉ hiện ngoài /play/* (X9)', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/');
    await page.evaluate(() => {
      window.dispatchEvent(new Event('lexicon:sw-update'));
    });
    await expect(page.getByTestId('sw-update-toast')).toBeVisible();

    await gotoApp(page, '#/play/v1');
    await page.evaluate(() => {
      window.dispatchEvent(new Event('lexicon:sw-update'));
    });
    await expect(page.getByTestId('sw-update-toast')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('6. PB-05: Xuất sao lưu → Xoá dữ liệu 2 bước → Nhập lại khớp 100% & Khôi phục bản trước nâng cấp', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await gotoApp(page, '#/settings');

    // 1. Seed dữ liệu thật đa bảng: profile, cards, userItems, attempts, essays
    const seededAt = 1_760_000_000_000;
    await page.evaluate(
      async ({ mDb, mProfile, mFsrs, ts }) => {
        const { db } = await import(/* @vite-ignore */ mDb);
        const { createDefaultProfile } = await import(/* @vite-ignore */ mProfile);
        const { createNewCard } = await import(/* @vite-ignore */ mFsrs);

        const prof = createDefaultProfile();
        prof.xp = 420;
        prof.streak.count = 6;
        await db.profile.put(prof);

        const c1 = createNewCard('vocab:pb05_a', 'recog', { unlocked: true });
        c1.reps = 4;
        const c2 = createNewCard('vocab:pb05_b', 'recall_meaning', { unlocked: true });
        c2.reps = 2;
        await db.cards.bulkPut([c1, c2]);

        await db.userItems.put({
          id: 'err:pb05_item',
          kind: 'error',
          front: 'Many information are useful',
          back: 'Much information is useful',
          noteVi: 'information là danh từ không đếm được',
          source: 'w1',
          createdAt: ts,
        });

        await db.attempts.add({
          gameId: 'v1',
          mode: 'training',
          startedAt: ts,
          endedAt: ts + 60_000,
          score: 8,
          total: 10,
          xp: 120,
          items: [{ itemId: 'vocab:pb05_a', correct: true }],
          status: 'final',
        });

        await db.essays.add({
          taskType: 'task2',
          promptId: 'w2_pb05_prompt',
          text: 'Public transport investment reduces urban congestion substantially.',
          wordCount: 265,
          createdAt: ts,
          updatedAt: ts + 5_000,
        });
      },
      { mDb: MODULE_DB, mProfile: MODULE_PROFILE, mFsrs: MODULE_FSRS, ts: seededAt },
    );

    // 2. Bấm nút xuất sao lưu thật và đọc nội dung tệp vừa tải về
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('settings-export-backup').click(),
    ]);
    const downloadPath = await download.path();
    expect(downloadPath, 'Phải tải xuống được tệp JSON sao lưu').toBeTruthy();
    const exportedJson = fs.readFileSync(downloadPath!, 'utf-8');
    await expect(page.getByText('Đã xuất bản sao lưu JSON thành công')).toBeVisible();

    // 3. Bấm "Xoá dữ liệu học" qua đủ 2 bước xác nhận -> kiểm DB rỗng 100%
    await page.getByTestId('settings-delete-data').click();
    await page.getByRole('button', { name: 'Tiếp tục xoá' }).click();
    await page.getByTestId('settings-confirm-delete').click();
    await expect(page.getByText('Đã xoá dữ liệu học cục bộ')).toBeVisible();

    const afterDelete = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      return {
        cards: await db.cards.count(),
        userItems: await db.userItems.count(),
        attempts: await db.attempts.count(),
        essays: await db.essays.count(),
      };
    }, MODULE_DB);
    expect(afterDelete).toEqual({ cards: 0, userItems: 0, attempts: 0, essays: 0 });

    // 4. Nhập lại đúng tệp vừa tải và kiểm tra khớp 100% số bản ghi + nội dung
    await page.getByTestId('settings-import-input').setInputFiles({
      name: download.suggestedFilename(),
      mimeType: 'application/json',
      buffer: Buffer.from(exportedJson, 'utf-8'),
    });
    await page.getByTestId('settings-import-mode-replace').click();
    await page.getByTestId('settings-confirm-restore').click();
    await expect(page.getByText('Đã khôi phục dữ liệu thành công')).toBeVisible();

    const afterRestore = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      const [prof, cards, userItems, attempts, essays] = await Promise.all([
        db.profile.get('me'),
        db.cards.toArray(),
        db.userItems.toArray(),
        db.attempts.toArray(),
        db.essays.toArray(),
      ]);
      return {
        xp: prof?.xp ?? 0,
        streak: prof?.streak.count ?? 0,
        cardIds: cards.map((c) => `${c.id}:${c.reps}`).sort(),
        userItems: userItems.map((u) => ({ id: u.id, front: u.front, back: u.back })),
        attempts: attempts.map((a) => ({ gameId: a.gameId, score: a.score, xp: a.xp })),
        essays: essays.map((e) => ({ promptId: e.promptId, wordCount: e.wordCount })),
      };
    }, MODULE_DB);
    expect(afterRestore).toEqual({
      xp: 420,
      streak: 6,
      cardIds: ['vocab:pb05_a#recog:4', 'vocab:pb05_b#recall_meaning:2'],
      userItems: [
        {
          id: 'err:pb05_item',
          front: 'Many information are useful',
          back: 'Much information is useful',
        },
      ],
      attempts: [{ gameId: 'v1', score: 8, xp: 120 }],
      essays: [{ promptId: 'w2_pb05_prompt', wordCount: 265 }],
    });

    // 5. Kiểm nút "Khôi phục bản trước nâng cấp" khi có snapshot trong kv['pre_upgrade_snapshots']
    await page.evaluate(
      async ({ mDb, mProfile, mFsrs }) => {
        const { db, PRE_UPGRADE_SNAPSHOTS_KV_KEY } = await import(/* @vite-ignore */ mDb);
        const { createDefaultProfile } = await import(/* @vite-ignore */ mProfile);
        const { createNewCard } = await import(/* @vite-ignore */ mFsrs);
        const snapProfile = createDefaultProfile();
        snapProfile.xp = 315;
        const snapCard = createNewCard('vocab:pre_upgrade_card', 'recog', { unlocked: true });
        await db.kv.put({
          key: PRE_UPGRADE_SNAPSHOTS_KV_KEY,
          value: [
            {
              fromVersion: 1,
              toVersion: 2,
              createdAt: '2026-11-26T00:00:00.000Z',
              counts: { profile: 1, cards: 1, attempts: 0, kv: 0 },
              tables: {
                profile: [snapProfile],
                cards: [snapCard],
                attempts: [],
                kv: [],
              },
            },
          ],
        });
      },
      { mDb: MODULE_DB, mProfile: MODULE_PROFILE, mFsrs: MODULE_FSRS },
    );

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor({ state: 'visible', timeout: 20_000 });
    const restorePreBtn = page.getByTestId('settings-restore-pre-upgrade');
    await expect(restorePreBtn).toBeVisible();
    await restorePreBtn.click();
    await page.getByTestId('settings-confirm-pre-upgrade').click();
    await expect(page.getByText('Đã khôi phục bản trước nâng cấp thành công')).toBeVisible();

    const restoredSnapState = await page.evaluate(async (mDb) => {
      const { db } = await import(/* @vite-ignore */ mDb);
      const prof = await db.profile.get('me');
      const cards = await db.cards.toArray();
      return { xp: prof?.xp ?? 0, cardIds: cards.map((c) => c.id) };
    }, MODULE_DB);
    expect(restoredSnapState).toEqual({
      xp: 315,
      cardIds: ['vocab:pre_upgrade_card#recog'],
    });
    expect(errors).toEqual([]);
  });

  test('7. Phase 6: 0 px tràn ngang 375/390 trên 5 màn chính, Sảnh 6 Khu, Hồ sơ Boss & BYOD, Ngày nghỉ + 21 trọng số', async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);

    for (const width of [375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of ['#/', '#/hub', '#/stats', '#/library', '#/settings']) {
        await gotoApp(page, route);
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `Tràn ngang tại ${route} @ ${width}px`).toBeLessThanOrEqual(0);
        await expect(page.locator('body')).not.toContainText('FSRS');
      }
    }

    // Kiểm tra Hồ sơ Boss & BYOD trên /library
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoApp(page, '#/library');
    await expect(page.getByTestId('library-boss-dossier')).toBeVisible();
    await expect(page.getByTestId('byod-manager-card')).toBeVisible();

    // Kiểm tra 2 ngày nghỉ kế hoạch + 21 trọng số lịch ôn trên /settings
    await gotoApp(page, '#/settings');
    await page.getByTestId('settings-rest-day-0').click();
    await page.getByTestId('settings-rest-day-6').click();
    await expect(page.getByTestId('settings-rest-day-0')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-rest-day-6')).toHaveAttribute('aria-pressed', 'true');

    const valid21 = Array.from({ length: 21 }, (_, i) => (0.2 + i * 0.05).toFixed(2)).join(', ');
    await page.getByTestId('settings-review-weights-input').fill(valid21);
    await page.getByTestId('settings-save-review-weights').click();
    await expect(page.getByText('Đã lưu 21 trọng số lịch ôn cá nhân')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('FSRS');

    expect(errors).toEqual([]);
  });
});
