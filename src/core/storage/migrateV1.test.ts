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
      expect(v2Db.verno).toBe(4);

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

      // PB-05 & PB-06 & INV-VS-08: giữ tối đa 2 bản chụp gần nhất trước nâng cấp (v2→v3 và v3→v4)
      const snapshots = snapRow?.value as PreUpgradeSnapshot[] | undefined;
      expect(Array.isArray(snapshots)).toBe(true);
      expect(snapshots!.length).toBe(2);
      expect(snapshots![0].fromVersion).toBe(2);
      expect(snapshots![0].toVersion).toBe(3);
      expect(snapshots![1].fromVersion).toBe(3);
      expect(snapshots![1].toVersion).toBe(4);
      expect(snapshots![1].counts.profile).toBe(1);
      expect(snapshots![1].counts.cards).toBe(3);
      expect(snapshots![1].counts.attempts).toBe(2);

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
      expect(listed).toHaveLength(2);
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
      expect((await getPreUpgradeSnapshots(v2Db)).length).toBe(2);
    } finally {
      v2Db.close();
      await Dexie.delete(dbName);
    }
  });

  it('migrate trực tiếp từ Dexie schema v2 lên v3: giữ nguyên toàn bộ dữ liệu + tạo snapshot v2→v3 + mở bảng shardCache/n3Queue/n4Encounters', async () => {
    const dbName = `LexiconMigrateV2ToV3_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    const v2Legacy = new Dexie(dbName);
    v2Legacy.version(1).stores({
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
    v2Legacy.version(2).stores({
      userItems: 'id, kind, source, createdAt',
    });

    await v2Legacy.open();
    await v2Legacy.table('profile').bulkPut(v1Fixture.profile);
    await v2Legacy.table('cards').bulkPut(v1Fixture.cards);
    await v2Legacy.table('attempts').bulkAdd(
      v1Fixture.attempts.map((a) => ({ ...a, status: 'final' })),
    );
    await v2Legacy.table('userItems').put({
      id: 'err:user_existing_v2',
      kind: 'error',
      front: 'He go to school',
      back: 'He goes to school',
      noteVi: 'Chia động từ ngôi 3 số ít',
      source: 'essay_feedback',
      createdAt: 1700000000000,
    });
    v2Legacy.close();

    const v3Db = new LexiconV3DB(dbName);
    await v3Db.open();

    try {
      expect(v3Db.verno).toBe(4);
      expect(await v3Db.profile.count()).toBe(1);
      expect(await v3Db.cards.count()).toBe(v1Fixture.cards.length);
      expect((await v3Db.userItems.get('err:user_existing_v2'))?.back).toBe('He goes to school');

      // Snapshot trước nâng cấp v2 → v3 → v4
      const snaps = await getPreUpgradeSnapshots(v3Db);
      expect(snaps).toHaveLength(2);
      expect(snaps[0].fromVersion).toBe(2);
      expect(snaps[0].toVersion).toBe(3);
      expect(snaps[1].fromVersion).toBe(3);
      expect(snaps[1].toVersion).toBe(4);

      // 3 bảng mới v3 + UserItemKind mới ('paraphrase', 'boss') + UserProfile.fsrsParams
      await v3Db.shardCache.put({
        id: 'lex-shard-000',
        domain: 'lex',
        payload: [],
        updatedAt: Date.now(),
      });
      await v3Db.n3Queue.put({
        id: 'n3:1',
        sourceText: 'People should protect nature',
        targetText: 'Governments ought to safeguard fragile ecosystems',
        dueAt: Date.now(),
        status: 'pending',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await v3Db.n4Encounters.put({
        lemma: 'ubiquitous',
        count: 3,
        passageIds: ['garden:001'],
        harvested: false,
        firstSeenAt: Date.now(),
        updatedAt: Date.now(),
      });
      await v3Db.userItems.bulkPut([
        {
          id: 'para:user_1',
          kind: 'paraphrase',
          front: 'rapid increase',
          back: 'steep surge',
          noteVi: 'Cặp paraphrase Reading',
          source: 'r1',
          createdAt: Date.now(),
        },
        {
          id: 'boss:user_1',
          kind: 'boss',
          front: 'article omission',
          back: 'the environment',
          noteVi: 'Boss Mèo Mạo Từ',
          source: 'n1',
          createdAt: Date.now(),
        },
      ]);

      expect(await v3Db.shardCache.count()).toBe(1);
      expect(await v3Db.n3Queue.where('status').equals('pending').count()).toBe(1);
      expect((await v3Db.n4Encounters.get('ubiquitous'))?.count).toBe(3);
      expect(await v3Db.userItems.where('kind').equals('paraphrase').count()).toBe(1);
      expect(await v3Db.userItems.where('kind').equals('boss').count()).toBe(1);
    } finally {
      v3Db.close();
      await Dexie.delete(dbName);
    }
  });
});
