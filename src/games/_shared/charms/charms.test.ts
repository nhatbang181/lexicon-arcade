import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../../../core/storage/db';
import { createDefaultProfile } from '../../../core/storage/repos/profileRepo';
import {
  CHARM_CATALOG,
  CHARMS_KV_KEY,
  FLAGS_KV_KEY,
  MAX_EQUIPPED_CHARMS,
  STARTER_CHARM_IDS,
  type CharmId,
} from './catalog';
import {
  computeUnlockedCharms,
  countCompletedStreaks,
  evaluateSessionCharmBonus,
  evaluateTurnCharmBonus,
  formatCharmBonusLabel,
  getCharmsUnlockedBetweenLevels,
  parseCharmState,
  parseCharmsEnabledFlag,
  toggleEquipCharm,
} from './engine';
import {
  readCharmsEnabled,
  readRawCharmState,
  syncCharmUnlocks,
  toggleCharmEquipped,
  writeCharmState,
  writeCharmsEnabled,
} from './storage';

describe('Hệ Bùa Học Tập (src/games/_shared/charms)', () => {
  describe('danh mục 6 Bùa & Zod safeParse', () => {
    it('có đúng 6 Bùa chuẩn sư phạm và mở sẵn 2 Bùa đầu ở Cấp 1', () => {
      expect(CHARM_CATALOG).toHaveLength(6);
      expect(STARTER_CHARM_IDS).toEqual(['tho-ren', 'khong-cau-cuu']);
      const ids = new Set(CHARM_CATALOG.map((c) => c.id));
      expect(ids.size).toBe(6);
      for (const charm of CHARM_CATALOG) {
        expect(charm.iconPath.startsWith('assets/icons/fluent/')).toBe(true);
        expect(charm.applicableGames.length).toBeGreaterThanOrEqual(1);
      }
    });

    it('parseCharmState phục hồi an toàn trước dữ liệu hỏng và ép trần cứng tối đa 3 Bùa', () => {
      const defaults = parseCharmState(undefined);
      expect(defaults.unlockedIds).toEqual(['tho-ren', 'khong-cau-cuu']);
      expect(defaults.equippedIds).toEqual(['tho-ren', 'khong-cau-cuu']);

      // Dữ liệu bẩn -> fallback về mặc định an toàn
      expect(parseCharmState({ equippedIds: ['invalid-id'], unlockedIds: 'bad' })).toEqual(defaults);
      expect(parseCharmState(42)).toEqual(defaults);

      // Vượt trần 3 Bùa & trùng lặp & Bùa chưa mở -> cắt gọn đúng 3 Bùa hợp lệ đã mở
      const sanitized = parseCharmState({
        equippedIds: ['tho-ren', 'khong-cau-cuu', 'tai-thinh', 'tham-phan', 'tho-ren'],
        unlockedIds: ['tai-thinh', 'tham-phan', 'cay-but-vang'],
      });
      expect(sanitized.equippedIds).toHaveLength(MAX_EQUIPPED_CHARMS);
      expect(sanitized.equippedIds).toEqual(['tho-ren', 'khong-cau-cuu', 'tai-thinh']);
      expect(sanitized.unlockedIds).toContain('tho-ren');
      expect(sanitized.unlockedIds).toContain('khong-cau-cuu');
    });

    it('parseCharmsEnabledFlag (PB-16) mặc định true và tắt khi false', () => {
      expect(parseCharmsEnabledFlag(undefined)).toBe(true);
      expect(parseCharmsEnabledFlag({})).toBe(true);
      expect(parseCharmsEnabledFlag({ charmsEnabled: true })).toBe(true);
      expect(parseCharmsEnabledFlag({ charmsEnabled: false })).toBe(false);
      expect(parseCharmsEnabledFlag({ charmsEnabled: 'invalid' })).toBe(true);
    });
  });

  describe('mở khoá & giới hạn cứng 3 Bùa', () => {
    it('tự mở khoá 4 Bùa sau khi đạt Cấp 2–3 hoặc Huy hiệu tương ứng', () => {
      const lv1 = computeUnlockedCharms({ level: 1, badges: [] });
      expect(lv1).toEqual(['tho-ren', 'khong-cau-cuu']);

      const lv2 = computeUnlockedCharms({ level: 2, badges: [] });
      expect(lv2).toEqual(
        expect.arrayContaining(['tho-ren', 'khong-cau-cuu', 'tai-thinh', 'tham-phan']),
      );
      expect(lv2).not.toContain('bac-thay-chinh-ta');
      expect(lv2).not.toContain('cay-but-vang');

      const lv3 = computeUnlockedCharms({ level: 3, badges: [] });
      expect(lv3).toHaveLength(6);

      // Mở sớm qua huy hiệu hoặc thành tích
      const byBadges = computeUnlockedCharms({
        level: 1,
        badges: ['trap_hunter', 'tfng_sharp'],
        v1v3BestStreak: 5,
        essaysCount: 1,
      });
      expect(byBadges).toHaveLength(6);

      expect(getCharmsUnlockedBetweenLevels(1, 2)).toEqual(['tai-thinh', 'tham-phan']);
      expect(getCharmsUnlockedBetweenLevels(2, 3)).toEqual(['bac-thay-chinh-ta', 'cay-but-vang']);
    });

    it('chặn trang bị Bùa thứ 4 và chặn trang bị Bùa chưa mở', () => {
      const state = {
        unlockedIds: [
          'tho-ren',
          'khong-cau-cuu',
          'tai-thinh',
          'tham-phan',
        ] as CharmId[],
        equippedIds: ['tho-ren', 'khong-cau-cuu'] as CharmId[],
      };

      // Chặn Bùa chưa mở
      const lockedRes = toggleEquipCharm(state, 'cay-but-vang');
      expect(lockedRes.changed).toBe(false);
      expect(lockedRes.reason).toBe('locked');

      // Đeo Bùa thứ 3 -> thành công
      const thirdRes = toggleEquipCharm(state, 'tai-thinh');
      expect(thirdRes.changed).toBe(true);
      expect(thirdRes.reason).toBe('equipped');
      expect(thirdRes.state.equippedIds).toHaveLength(3);

      // Đeo Bùa thứ 4 -> bị chặn cứng
      const fourthRes = toggleEquipCharm(thirdRes.state, 'tham-phan');
      expect(fourthRes.changed).toBe(false);
      expect(fourthRes.reason).toBe('max_equipped');
      expect(fourthRes.state.equippedIds).toHaveLength(3);

      // Tháo 1 Bùa rồi đeo lại -> thành công
      const unequipRes = toggleEquipCharm(fourthRes.state, 'tho-ren');
      expect(unequipRes.changed).toBe(true);
      expect(unequipRes.reason).toBe('unequipped');
      expect(unequipRes.state.equippedIds).toHaveLength(2);

      const swapRes = toggleEquipCharm(unequipRes.state, 'tham-phan');
      expect(swapRes.changed).toBe(true);
      expect(swapRes.state.equippedIds).toEqual(['khong-cau-cuu', 'tai-thinh', 'tham-phan']);
    });
  });

  describe('tính thưởng 6 Bùa & luật sư phạm cứng (SR-20, SR-24, B7, PP-C2, PP-C5)', () => {
    it('Bùa 1 · Thợ Rèn Học Thuật (+50% XP sản xuất V2/W2 không gợi ý)', () => {
      const turnOk = evaluateTurnCharmBonus(
        { gameId: 'v2', charmsEnabled: true, equippedIds: ['tho-ren'] },
        { correct: true, baseTurnXp: 15, firstAttemptProductionNoHint: true },
      );
      expect(turnOk.bonusXp).toBe(8); // round(15 * 0.5)
      expect(turnOk.triggered[0]?.charmId).toBe('tho-ren');

      const sessionW2 = evaluateSessionCharmBonus(
        { gameId: 'w2', charmsEnabled: true, equippedIds: ['tho-ren'] },
        { baseSessionXp: 60, hasValidCorrectWork: true, firstAttemptProductionXp: 40 },
      );
      expect(sessionW2.bonusXp).toBe(20);

      // Không áp dụng ở V1
      const wrongGame = evaluateSessionCharmBonus(
        { gameId: 'v1', charmsEnabled: true, equippedIds: ['tho-ren'] },
        { baseSessionXp: 60, hasValidCorrectWork: true, firstAttemptProductionXp: 40 },
      );
      expect(wrongGame.bonusXp).toBe(0);
    });

    it('Bùa 2 · Tự Lực Cánh Sinh (+20% XP phiên trên mọi game khi không gợi ý/bỏ qua)', () => {
      const res = evaluateSessionCharmBonus(
        { gameId: 'v1', charmsEnabled: true, equippedIds: ['khong-cau-cuu'] },
        { baseSessionXp: 85, hasValidCorrectWork: true, noHintsOrSkips: true },
      );
      expect(res.bonusXp).toBe(17); // round(85 * 0.2)

      // Có dùng gợi ý -> 0 XP
      const withHint = evaluateSessionCharmBonus(
        { gameId: 'v1', charmsEnabled: true, equippedIds: ['khong-cau-cuu'] },
        { baseSessionXp: 85, hasValidCorrectWork: true, noHintsOrSkips: false },
      );
      expect(withHint.bonusXp).toBe(0);
    });

    it('Bùa 3 · Tai Thính Nhạy Bẫy (+5 XP mỗi lượt L1 nhãn bẫy đúng / L2 lượt phát đầu)', () => {
      const l1 = evaluateSessionCharmBonus(
        { gameId: 'l1', charmsEnabled: true, equippedIds: ['tai-thinh'] },
        { baseSessionXp: 50, hasValidCorrectWork: true, sharpEarHits: 3 },
      );
      expect(l1.bonusXp).toBe(15);

      const l2Turn = evaluateTurnCharmBonus(
        { gameId: 'l2', charmsEnabled: true, equippedIds: ['tai-thinh'] },
        { correct: true, l2FirstPlayCorrect: true },
      );
      expect(l2Turn.bonusXp).toBe(5);
    });

    it('Bùa 4 · Thẩm Phán Sắc Bén (+15 XP khi R1 3 CHUẨN liền hoặc R2 ≥ 80%)', () => {
      expect(countCompletedStreaks([true, true, true, false, true, true, true], 3)).toBe(2);
      const r1 = evaluateSessionCharmBonus(
        { gameId: 'r1', charmsEnabled: true, equippedIds: ['tham-phan'] },
        { baseSessionXp: 70, hasValidCorrectWork: true, sharpJudgeTriggers: 1 },
      );
      expect(r1.bonusXp).toBe(15);

      const r2 = evaluateSessionCharmBonus(
        { gameId: 'r2', charmsEnabled: true, equippedIds: ['tham-phan'] },
        { baseSessionXp: 80, hasValidCorrectWork: true, sharpJudgeTriggers: 1 },
      );
      expect(r2.bonusXp).toBe(15);
    });

    it('Bùa 5 · Bậc Thầy Từ Vựng (+10 XP khi V1 listen_spell 5 liền hoặc V3 cược Chắc đúng)', () => {
      const v1 = evaluateSessionCharmBonus(
        { gameId: 'v1', charmsEnabled: true, equippedIds: ['bac-thay-chinh-ta'] },
        { baseSessionXp: 90, hasValidCorrectWork: true, vocabMasterTriggers: 1 },
      );
      expect(v1.bonusXp).toBe(10);

      const v3 = evaluateSessionCharmBonus(
        { gameId: 'v3', charmsEnabled: true, equippedIds: ['bac-thay-chinh-ta'] },
        { baseSessionXp: 60, hasValidCorrectWork: true, vocabMasterTriggers: 2 },
      );
      expect(v3.bonusXp).toBe(20);
    });

    it('Bùa 6 · Cây Bút Vững Vàng (+20 XP khi W1 đạt đủ 3/3 sao)', () => {
      const w1 = evaluateSessionCharmBonus(
        { gameId: 'w1', charmsEnabled: true, equippedIds: ['cay-but-vang', 'khong-cau-cuu'] },
        {
          baseSessionXp: 50,
          hasValidCorrectWork: true,
          w1AllThreeStars: true,
          noHintsOrSkips: true,
        },
      );
      expect(w1.bonusXp).toBe(30); // +20 cay-but-vang + 10 (20% of 50) khong-cau-cuu
      expect(formatCharmBonusLabel(w1.triggered)).toContain('20 XP Bùa Cây Bút Vững Vàng');
      expect(formatCharmBonusLabel(w1.triggered)).toContain('10 XP Bùa Tự Lực Cánh Sinh');
    });

    it('LUẬT CỨNG: 0 XP khi câu sai, 0 XP khi isRetry, 0 XP ở Exam mode, 0 XP khi tắt PB-16', () => {
      // Câu sai -> 0 XP
      expect(
        evaluateTurnCharmBonus(
          { gameId: 'v2', charmsEnabled: true, equippedIds: ['tho-ren'] },
          { correct: false, baseTurnXp: 15, firstAttemptProductionNoHint: true },
        ).bonusXp,
      ).toBe(0);

      // Không có câu đúng -> 0 XP
      expect(
        evaluateSessionCharmBonus(
          { gameId: 'v1', charmsEnabled: true, equippedIds: ['khong-cau-cuu'] },
          { baseSessionXp: 20, hasValidCorrectWork: false, noHintsOrSkips: true },
        ).bonusXp,
      ).toBe(0);

      // Retry -> 0 XP
      expect(
        evaluateSessionCharmBonus(
          { gameId: 'v2', isRetry: true, charmsEnabled: true, equippedIds: ['tho-ren', 'khong-cau-cuu'] },
          {
            baseSessionXp: 60,
            hasValidCorrectWork: true,
            firstAttemptProductionXp: 40,
            noHintsOrSkips: true,
          },
        ).bonusXp,
      ).toBe(0);

      // Exam mode (B7 / SR-24) -> 0 XP
      expect(
        evaluateSessionCharmBonus(
          { gameId: 'w1', examMode: true, charmsEnabled: true, equippedIds: ['cay-but-vang', 'khong-cau-cuu'] },
          {
            baseSessionXp: 50,
            hasValidCorrectWork: true,
            w1AllThreeStars: true,
            noHintsOrSkips: true,
          },
        ).bonusXp,
      ).toBe(0);

      // Tắt cờ PB-16 -> 0 XP
      expect(
        evaluateSessionCharmBonus(
          { gameId: 'w1', examMode: false, charmsEnabled: false, equippedIds: ['cay-but-vang', 'khong-cau-cuu'] },
          {
            baseSessionXp: 50,
            hasValidCorrectWork: true,
            w1AllThreeStars: true,
            noHintsOrSkips: true,
          },
        ).bonusXp,
      ).toBe(0);
    });
  });

  describe('lưu trữ bền qua bảng db.kv (không đổi schema Dexie)', () => {
    let testDb: LexiconV3DB;

    beforeEach(async () => {
      testDb = new LexiconV3DB(`LexiconCharmsTest_${Math.random().toString(36).slice(2)}`);
      await testDb.open();
    });

    afterEach(async () => {
      await testDb.delete();
    });

    it('lưu & đọc kv["charms"] và kv["flags"] (PB-16) giữ nguyên các flag khác', async () => {
      await testDb.kv.put({ key: FLAGS_KV_KEY, value: { otherFlag: 'keep' } });
      expect(await readCharmsEnabled(testDb)).toBe(true);

      await writeCharmsEnabled(false, testDb);
      expect(await readCharmsEnabled(testDb)).toBe(false);
      const rawFlag = await testDb.kv.get(FLAGS_KV_KEY);
      expect(rawFlag?.value).toEqual({ otherFlag: 'keep', charmsEnabled: false });

      // Lên cấp 3 trong profile -> syncCharmUnlocks tự mở đủ 6 Bùa và ghi kv['charms']
      const prof = createDefaultProfile();
      prof.xp = 300; // Cấp 3
      await testDb.profile.put(prof);

      const synced = await syncCharmUnlocks({}, testDb);
      expect(synced.playerLevel).toBe(3);
      expect(synced.state.unlockedIds).toHaveLength(6);
      expect(synced.newlyUnlocked).toHaveLength(4);

      // Trang bị thêm 1 Bùa (3/3), chặn Bùa thứ 4
      const eq3 = await toggleCharmEquipped('tai-thinh', testDb);
      expect(eq3.changed).toBe(true);
      expect(eq3.state.equippedIds).toHaveLength(3);

      const eq4 = await toggleCharmEquipped('tham-phan', testDb);
      expect(eq4.changed).toBe(false);
      expect(eq4.reason).toBe('max_equipped');

      const stored = await readRawCharmState(testDb);
      expect(stored.equippedIds).toEqual(['tho-ren', 'khong-cau-cuu', 'tai-thinh']);

      // Ghi trực tiếp giá trị hỏng rồi đọc lại không crash
      await testDb.kv.put({ key: CHARMS_KV_KEY, value: { corrupted: true } });
      const recovered = await readRawCharmState(testDb);
      expect(recovered.unlockedIds).toEqual(['tho-ren', 'khong-cau-cuu']);

      await writeCharmState({ equippedIds: ['tho-ren'], unlockedIds: ['tho-ren', 'khong-cau-cuu'] }, testDb);
      expect((await readRawCharmState(testDb)).equippedIds).toEqual(['tho-ren']);
    });
  });
});
