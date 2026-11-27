import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { State } from 'ts-fsrs';
import {
  BACKUP_SCHEMA_VERSION,
  clearAllUserData,
  computeChecksum,
  exportBackup,
  getPreUpgradeSnapshots,
  importBackup,
  verifyBackup,
} from './backup';
import { LexiconV3DB } from './db';
import {
  applyRemoteDelta,
  approveInbox,
  archiveItem,
  buildSenseKey,
  bumpEncounter,
  computeSenseHash6,
  getByLemma,
  listByStatus,
  makePersonalVocabId,
  normalizeLemmaSlug,
  snoozeExpiredInbox,
  softDelete,
  upsertSenses,
} from './repos/personalVocabRepo';
import type { CapturePayload, VocabSenseOption } from '../vocab/types';

function makeSense(overrides: Partial<VocabSenseOption> = {}): VocabSenseOption {
  const senseKey = overrides.senseKey ?? buildSenseKey({
    senseSource: overrides.senseSource ?? 'dict',
    lemma: 'sanction',
    pos: overrides.pos ?? 'n',
    primaryTerm: 'official penalty',
  });
  return {
    senseKey,
    senseHash6: computeSenseHash6(senseKey),
    senseSource: 'dict',
    pos: 'n',
    meaningVi: 'biện pháp trừng phạt',
    contextTagVi: 'Chính sách / Kinh tế',
    definitionEn: 'a threatened penalty for disobeying a law or rule',
    exampleEn: 'Economic sanctions were imposed on the country.',
    concreteness: 'abstract',
    ...overrides,
  };
}

describe('GV1 · Dexie v3→v4 migration, Backup v4, clearAllUserData & personalVocabRepo', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    testDb = new LexiconV3DB(`PersonalVocabTest_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    await testDb.open();
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('TDD-1: migrates Dexie v3 → v4 preserving existing rows and recording v3→v4 pre_upgrade_snapshots', async () => {
    const dbName = `MigrateV3ToV4_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const v3Db = new Dexie(dbName);
    v3Db.version(1).stores({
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
    v3Db.version(2).stores({
      userItems: 'id, kind, source, createdAt',
    });
    v3Db.version(3).stores({
      shardCache: 'id, domain, updatedAt',
      n3Queue: 'id, dueAt, status',
      n4Encounters: 'lemma, count, updatedAt',
    });

    await v3Db.open();
    await v3Db.table('profile').put({
      id: 'me',
      createdAt: 1700000000000,
      targetBands: { L: 8.5, R: 8.5, W: 7.5, S: 7.5 },
      estimatedBands: {
        L: null,
        R: null,
        W: null,
        S: null,
        overall: null,
        confidence: { L: null, R: null, W: null, S: null },
      },
      skillLevels: {},
      dailyGoalMin: 45,
      newCardsPerDay: 15,
      streak: { count: 4, longest: 4, lastActiveDay: '2026-11-20', freezes: 1, freezeUsedDates: [] },
      xp: 320,
      badges: ['first_step'],
      placementDoneAt: null,
      examDate: null,
      theme: 'dark',
      sfxVolume: 60,
      musicVolume: 0,
      legacyMigrated: true,
      writingBiasOffset: 0,
    });
    await v3Db.table('n4Encounters').put({
      lemma: 'mitigate',
      count: 2,
      firstSeenAt: 1700000000000,
      updatedAt: 1700000000000,
    });
    await v3Db.table('kv').put({ key: 'keep_v3', value: 'yes' });
    v3Db.close();

    const upgraded = new LexiconV3DB(dbName);
    await upgraded.open();
    try {
      expect(upgraded.verno).toBe(4);
      expect(upgraded.tables.map((t) => t.name)).toContain('personalVocab');
      expect((await upgraded.profile.get('me'))?.xp).toBe(320);
      expect((await upgraded.n4Encounters.get('mitigate'))?.count).toBe(2);
      expect((await upgraded.kv.get('keep_v3'))?.value).toBe('yes');

      const snaps = await getPreUpgradeSnapshots(upgraded);
      expect(snaps.length).toBeGreaterThanOrEqual(1);
      const lastSnap = snaps[snaps.length - 1];
      expect(lastSnap.fromVersion).toBe(3);
      expect(lastSnap.toVersion).toBe(4);
      expect(lastSnap.counts.profile).toBe(1);
    } finally {
      upgraded.close();
      await Dexie.delete(dbName);
    }
  });

  it('TDD-2: Backup v4 roundtrip, reads legacy v3 backup 100%, and clearAllUserData() empties personalVocab', async () => {
    const now = Date.now();
    const sense = makeSense();
    const payload: CapturePayload = {
      clientId: 'c1',
      term: 'sanction',
      lemma: 'sanction',
      selectedSenses: [sense],
      captureOrigin: 'web_ctrl_k',
      tags: ['ielts', 'policy'],
    };
    const upserted = await upsertSenses(payload, { now, database: testDb });
    expect(upserted.records).toHaveLength(1);

    const env = await exportBackup(testDb, new Date(now));
    expect(env.schemaVersion).toBe(4);
    expect(env.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(env.data.personalVocab).toHaveLength(1);
    expect(verifyBackup(env).valid).toBe(true);

    // Restore into fresh DB
    const restoredDb = new LexiconV3DB(`BackupV4Restore_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    await restoredDb.open();
    try {
      const res = await importBackup(env, restoredDb, { mode: 'replace' });
      expect(res.restoredCounts.personalVocab).toBe(1);
      expect(await restoredDb.personalVocab.count()).toBe(1);

      // Backward compat with v3 backup (no personalVocab field)
      const v3Data = {
        profile: [],
        cards: [],
        reviews: [],
        attempts: [],
        essays: [],
        recordings: [],
        dailyPlans: [],
        bandSnapshots: [],
        events: [],
        kv: [{ key: 'from_v3', value: 123 }],
        userItems: [],
        n3Queue: [],
        n4Encounters: [],
      };
      const v3Env = {
        schemaVersion: 3,
        appVersion: '3.4.0',
        exportedAt: new Date(now).toISOString(),
        checksum: computeChecksum(JSON.stringify(v3Data)),
        data: v3Data,
      };
      expect(verifyBackup(v3Env).valid).toBe(true);
      const v3Res = await importBackup(v3Env, restoredDb, { mode: 'replace' });
      expect(v3Res.restoredCounts.personalVocab).toBe(0);
      expect((await restoredDb.kv.get('from_v3'))?.value).toBe(123);

      // Re-seed personalVocab then verify clearAllUserData wipes it cleanly (INV-VS-08)
      await upsertSenses(payload, { now: now + 1000, database: restoredDb });
      expect(await restoredDb.personalVocab.count()).toBe(1);
      await clearAllUserData({ keepRecordings: true }, restoredDb);
      expect(await restoredDb.personalVocab.count()).toBe(0);
    } finally {
      await restoredDb.delete();
    }
  });

  it('TDD-3: computeSenseHash6 is 100% deterministic across 3 lookups and keeps 2 senses of same lemma separate', async () => {
    expect(normalizeLemmaSlug('  Take Off! ')).toBe('take-off');

    const keyA = buildSenseKey({
      senseSource: 'dict',
      lemma: 'sanction',
      pos: 'n',
      primaryTerm: 'official penalty',
    });
    const keyB = buildSenseKey({
      senseSource: 'dict',
      lemma: 'sanction',
      pos: 'v',
      primaryTerm: 'official approval',
    });
    const keyCtx = buildSenseKey({
      senseSource: 'ctx_fallback',
      sourceSentence: '  The committee decided to sanction the new policy.  ',
    });

    // 3 consecutive hashes of the same key/sentence yield identical IDs
    const ids3x = [
      makePersonalVocabId('sanction', keyCtx),
      makePersonalVocabId('sanction', keyCtx),
      makePersonalVocabId('sanction', keyCtx),
    ];
    expect(ids3x[0]).toMatch(/^pvocab:sanction_[0-9a-f]{6}$/);
    expect(new Set(ids3x).size).toBe(1);

    // 2 different senses of same lemma create 2 separate records without overwriting
    const sensePenalty = makeSense({
      senseKey: keyA,
      senseHash6: computeSenseHash6(keyA),
      pos: 'n',
      meaningVi: 'trừng phạt kinh tế',
    });
    const senseApprove = makeSense({
      senseKey: keyB,
      senseHash6: computeSenseHash6(keyB),
      pos: 'v',
      meaningVi: 'phê chuẩn chính thức',
    });

    const r1 = await upsertSenses(
      {
        clientId: 'c-a',
        term: 'sanction',
        lemma: 'sanction',
        selectedSenses: [sensePenalty],
        captureOrigin: 'web_ctrl_k',
      },
      { now: 1000, database: testDb },
    );
    const r2 = await upsertSenses(
      {
        clientId: 'c-b',
        term: 'sanction',
        lemma: 'sanction',
        selectedSenses: [senseApprove],
        captureOrigin: 'web_ctrl_k',
      },
      { now: 2000, database: testDb },
    );

    expect(r1.records[0].id).not.toBe(r2.records[0].id);
    const allForSanction = await getByLemma('sanction', { database: testDb });
    expect(allForSanction).toHaveLength(2);
    expect(allForSanction.map((x) => x.meaningVi).sort()).toEqual([
      'phê chuẩn chính thức',
      'trừng phạt kinh tế',
    ]);
  });

  it('TDD-4: snoozeExpiredInbox moves >30d inbox items to snoozed; bumpEncounter revives to top of inbox', async () => {
    const DAY = 86_400_000;
    const t0 = new Date('2026-09-01T10:00:00Z').getTime();

    const oldSense = makeSense({
      senseKey: 'vault:vocab:mitigate',
      senseSource: 'vault',
      meaningVi: 'giảm nhẹ',
    });
    const freshSense = makeSense({
      senseKey: 'vault:vocab:alleviate',
      senseSource: 'vault',
      meaningVi: 'xoa dịu',
    });

    const [oldRec] = (
      await upsertSenses(
        {
          clientId: 'c-old',
          term: 'mitigate',
          lemma: 'mitigate',
          selectedSenses: [oldSense],
          captureOrigin: 'extension_quick',
        },
        { now: t0, database: testDb },
      )
    ).records;

    const [freshRec] = (
      await upsertSenses(
        {
          clientId: 'c-fresh',
          term: 'alleviate',
          lemma: 'alleviate',
          selectedSenses: [freshSense],
          captureOrigin: 'extension_quick',
        },
        { now: t0 + 25 * DAY, database: testDb },
      )
    ).records;

    // At day 32: oldRec is > 30 days old → snoozed; freshRec is only 7 days old → stays inbox
    const day32 = t0 + 32 * DAY;
    const snoozedCount = await snoozeExpiredInbox({ now: day32, database: testDb });
    expect(snoozedCount).toBe(1);

    const snoozed = await listByStatus('snoozed', { database: testDb });
    expect(snoozed.map((r) => r.id)).toEqual([oldRec.id]);
    const inboxBeforeBump = await listByStatus('inbox', { database: testDb });
    expect(inboxBeforeBump.map((r) => r.id)).toEqual([freshRec.id]);

    // Re-encountering oldRec bumps encounterCount and puts it back at the TOP of inbox
    const day33 = t0 + 33 * DAY;
    const bumped = await bumpEncounter(oldRec.id, { now: day33, database: testDb });
    expect(bumped?.status).toBe('inbox');
    expect(bumped?.encounterCount).toBe(2);

    const inboxAfterBump = await listByStatus('inbox', { database: testDb });
    expect(inboxAfterBump[0].id).toBe(oldRec.id);
    expect(inboxAfterBump[1].id).toBe(freshRec.id);

    // Approve creates active pvocab SRS card, archive/softDelete mute card
    const approved = await approveInbox(oldRec.id, { now: day33 + 1000, database: testDb });
    expect(approved?.record.status).toBe('active');
    expect(approved?.card.source).toBe('personal_vocab');
    expect(approved?.card.state).toBe(State.New);

    await archiveItem(oldRec.id, { now: day33 + 2000, database: testDb });
    expect((await testDb.personalVocab.get(oldRec.id))?.status).toBe('archived');
    expect((await testDb.cards.get(`${oldRec.id}#recog`))?.muted).toBe(true);

    // Soft delete prevents stale remote delta resurrection (BV-08)
    await softDelete(freshRec.id, { now: day33 + 3000, database: testDb });
    expect(await listByStatus('inbox', { database: testDb })).toHaveLength(0);
    const staleRemote = { ...freshRec, updatedAt: day33 + 1000, deletedAt: null };
    const delta = await applyRemoteDelta([staleRemote], testDb);
    expect(delta.applied).toBe(0);
    expect((await testDb.personalVocab.get(freshRec.id))?.deletedAt).toBe(day33 + 3000);
  });
});
