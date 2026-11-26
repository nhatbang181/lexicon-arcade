import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import v1Fixture from '../../test/fixtures/db-v1.json';
import {
  LexiconV3DB,
  PRE_UPGRADE_SNAPSHOTS_KV_KEY,
  type PreUpgradeSnapshot,
} from './db';
import { getPreUpgradeSnapshots, restoreLatestPreUpgradeSnapshot } from './backup';

describe('PB-05 & PB-06 · migrate từ Dexie schema v1 có dữ liệu thật lên v2', () => {
  it('giữ nguyên 100% profile/cards/attempts/kv, đánh dấu attempts.status=final và lưu snapshot trước nâng cấp', async () => {
    const dbName = `LexiconMigrateV1Test_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    // 1. Tạo DB chuẩn schema v1 và nạp dữ liệu thật từ fixture db-v1.json
    const v1Db = new Dexie(dbName);
    v1Db.version(1).stores({
      profile: 'id',
      cards: 'id, itemId, face, due, state, starred, unlocked',
      reviews: '++id, cardId, ts, gameId',
      attempts: '++id, gameId, mode, startedAt',
      essays: '++id, taskType, promptId, createdAt',
      recordings: '++id, part, promptId, createdAt',
      dailyPlans: 'date',
      bandSnapshots: '++id, skill, ts',
      events: '++id, type, ts',
      kv: 'key',
    });

    await v1Db.open();
    await v1Db.table('profile').bulkPut(v1Fixture.profile);
    await v1Db.table('cards').bulkPut(v1Fixture.cards);
    await v1Db.table('attempts').bulkAdd(v1Fixture.attempts);
    await v1Db.table('kv').bulkPut(v1Fixture.kv);
    v1Db.close();

    // 2. Mở lại bằng LexiconV3DB (schema v2) → chạy upgrade v1 → v2
    const v2Db = new LexiconV3DB(dbName);
    await v2Db.open();

    try {
      expect(v2Db.verno).toBe(2);

      const [profiles, cards, attempts, displayNameRow, snapRow] = await Promise.all([
        v2Db.profile.toArray(),
        v2Db.cards.toArray(),
        v2Db.attempts.toArray(),
        v2Db.kv.get('display_name'),
        v2Db.kv.get(PRE_UPGRADE_SNAPSHOTS_KV_KEY),
      ]);

      // Giữ nguyên 100% bản ghi
      expect(profiles).toHaveLength(v1Fixture.profile.length);
      expect(profiles[0].xp).toBe(480);
      expect(profiles[0].streak.count).toBe(5);
      expect(profiles[0].badges).toEqual(['first_step']);

      expect(cards).toHaveLength(v1Fixture.cards.length);
      expect(cards.map((c) => c.id).sort()).toEqual(v1Fixture.cards.map((c) => c.id).sort());
      expect(cards.find((c) => c.id === 'vocab:ubiquitous#recog')?.reps).toBe(3);

      expect(attempts).toHaveLength(v1Fixture.attempts.length);
      // Mọi attempt v1 cũ đều được gắn status='final'
      for (const att of attempts) {
        expect(att.status).toBe('final');
      }

      expect(displayNameRow?.value).toBe('Bang');

      // PB-05: có snapshot trước khi nâng cấp lưu trong kv['pre_upgrade_snapshots']
      const snapshots = snapRow?.value as PreUpgradeSnapshot[] | undefined;
      expect(Array.isArray(snapshots)).toBe(true);
      expect(snapshots!.length).toBe(1);
      expect(snapshots![0].fromVersion).toBe(1);
      expect(snapshots![0].toVersion).toBe(2);
      expect(snapshots![0].counts.profile).toBe(1);
      expect(snapshots![0].counts.cards).toBe(3);
      expect(snapshots![0].counts.attempts).toBe(2);

      // Bảng mới userItems hoạt động bình thường
      await v2Db.userItems.put({
        id: 'err:user_test_v2',
        kind: 'error',
        front: 'Much people agrees',
        back: 'Many people agree',
        noteVi: 'people là danh từ số nhiều',
        source: 'w1',
        createdAt: Date.now(),
      });
      expect(await v2Db.userItems.count()).toBe(1);

      // PB-05: Khôi phục bản chụp trước nâng cấp phục hồi nguyên trạng profile/cards/attempts/kv
      const listed = await getPreUpgradeSnapshots(v2Db);
      expect(listed).toHaveLength(1);
      await v2Db.cards.clear();
      await v2Db.attempts.clear();
      await v2Db.profile.update('me', { xp: 9999 });
      await v2Db.kv.put({ key: 'display_name', value: 'Changed' });

      const restored = await restoreLatestPreUpgradeSnapshot(v2Db);
      expect(restored.restoredCounts.profile).toBe(1);
      expect(restored.restoredCounts.cards).toBe(v1Fixture.cards.length);
      expect(restored.restoredCounts.attempts).toBe(v1Fixture.attempts.length);
      expect((await v2Db.profile.get('me'))?.xp).toBe(480);
      expect(await v2Db.cards.count()).toBe(v1Fixture.cards.length);
      expect(await v2Db.attempts.count()).toBe(v1Fixture.attempts.length);
      expect((await v2Db.kv.get('display_name'))?.value).toBe('Bang');
      // Chính khoá pre_upgrade_snapshots vẫn được giữ nguyên sau khi khôi phục
      expect((await getPreUpgradeSnapshots(v2Db)).length).toBe(1);
    } finally {
      v2Db.close();
      await Dexie.delete(dbName);
    }
  });
});
