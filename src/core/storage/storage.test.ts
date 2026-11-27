import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Rating } from 'ts-fsrs';
import { LexiconV3DB } from './db';
import {
  attemptRepo,
  bandRepo,
  cardRepo,
  essayRepo,
  eventRepo,
  planRepo,
  profileRepo,
  recordingRepo,
} from './repos';
import { createNewCard, scheduleCard } from '../srs/fsrsAdapter';
import { buildTodayPlan } from '../planner/today';
import {
  BACKUP_SCHEMA_VERSION,
  computeChecksum,
  exportBackup,
  exportBackupJson,
  importBackup,
  verifyBackup,
} from './backup';

describe('src/core/storage — Dexie repos & backup/restore', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    testDb = new LexiconV3DB(`LexiconTest_${Math.random().toString(36).slice(2)}`);
    await testDb.open();
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('supports CRUD across profile, cards, reviews, attempts, essays, recordings, plans, bandSnapshots, and events', async () => {
    const profile = await profileRepo.getOrCreate(testDb);
    expect(profile.targetBands).toEqual({ L: 8.5, R: 8.5, W: 7.5, S: 7.5 });
    const updatedProfile = await profileRepo.update({ dailyGoalMin: 60 }, testDb);
    expect(updatedProfile.dailyGoalMin).toBe(60);

    // Cards & review transaction
    const now = new Date('2026-06-01T10:00:00Z');
    const card = createNewCard('vocab:mitigate', 'recog', { now });
    await cardRepo.upsert(card, testDb);
    expect(await cardRepo.toggleStar(card.id, testDb)).toBe(true);

    const scheduled = scheduleCard(card, Rating.Good, now);
    await cardRepo.recordReview(
      scheduled.card,
      {
        cardId: card.id,
        rating: Rating.Good,
        correct: true,
        hintUsed: false,
        durationMs: 3200,
        ts: now.getTime(),
        gameId: 'v1',
      },
      testDb,
    );
    expect((await cardRepo.getReviewsForCard(card.id, testDb)).length).toBe(1);
    expect((await cardRepo.getByItemId('vocab:mitigate', testDb)).length).toBe(1);

    // Atomic saveSession updates attempt, xp, streak, band snapshot
    const sessionRes = await attemptRepo.saveSession(
      {
        attempt: {
          gameId: 'l1',
          mode: 'training',
          startedAt: now.getTime() - 600_000,
          endedAt: now.getTime(),
          score: 9,
          total: 10,
          xp: 120,
          items: [{ itemId: 'lep:p1_1:q1', correct: true }],
        },
        bandEvidence: [
          { skill: 'L', mode: 'exam', ts: now.getTime(), correct: 9, total: 10, sourceGameId: 'l1' },
        ],
      },
      testDb,
    );
    expect(sessionRes.totalXp).toBe(120);
    expect(sessionRes.streakCount).toBe(1);
    expect((await attemptRepo.getRecent({ gameId: 'l1' }, testDb)).length).toBe(1);
    expect((await bandRepo.getLatest('L', testDb))?.correct).toBe(9);

    // Exam mode always enforces 0 regular XP, and daily cap clamps profile.xp at 400 XP/day (INV-PED-04)
    const examSessionRes = await attemptRepo.saveSession(
      {
        attempt: {
          gameId: 'l1',
          mode: 'exam',
          startedAt: now.getTime() - 300_000,
          endedAt: now.getTime() + 1000,
          score: 10,
          total: 10,
          xp: 99,
          items: [{ itemId: 'lep:p1_1:q2', correct: true }],
        },
      },
      testDb,
    );
    expect(examSessionRes.totalXp).toBe(120);

    const cappedRes = await attemptRepo.saveSession(
      {
        attempt: {
          gameId: 'v1',
          mode: 'training',
          startedAt: now.getTime() + 2000,
          endedAt: now.getTime() + 3000,
          score: 20,
          total: 20,
          xp: 500,
          items: [{ itemId: 'vocab:mitigate', correct: true }],
        },
      },
      testDb,
    );
    expect(cappedRes.totalXp).toBe(400);

    // Essays
    const essayId = await essayRepo.save(
      {
        taskType: 'task2',
        promptId: 'w2:op_001',
        text: 'Education plays a vital role...',
        wordCount: 280,
        createdAt: now.getTime(),
        updatedAt: now.getTime(),
      },
      testDb,
    );
    await essayRepo.update(essayId, { officialBand: 7.5 }, testDb);
    expect((await essayRepo.get(essayId, testDb))?.officialBand).toBe(7.5);
    expect((await essayRepo.list({ taskType: 'task2' }, testDb)).length).toBe(1);

    // Recordings & pruning old audio blobs while preserving transcripts
    const oldTs = now.getTime() - 90 * 86_400_000;
    const recId = await recordingRepo.save(
      {
        part: 2,
        promptId: 's2c:001',
        durationSec: 110,
        transcript: 'I would like to talk about a quiet library.',
        audioBlob: new Blob(['audio-bytes'], { type: 'audio/webm' }),
        audioBytes: 50_000,
        createdAt: oldTs,
      },
      testDb,
    );
    expect(await recordingRepo.getTotalAudioBytes(testDb)).toBe(50_000);
    const pruned = await recordingRepo.pruneOldAudioBlobs(60, now.getTime(), testDb);
    expect(pruned.prunedCount).toBe(1);
    expect(pruned.freedBytes).toBe(50_000);
    const afterPrune = await recordingRepo.get(recId, testDb);
    expect(afterPrune?.audioBlob).toBeNull();
    expect(afterPrune?.transcript).toContain('quiet library');

    // Daily plans
    const plan = buildTodayPlan({ profile: updatedProfile, dueCardsCount: 12, now });
    await planRepo.save(plan, testDb);
    const marked = await planRepo.markTaskCompleted(plan.date, plan.tasks[0].id, testDb);
    expect(marked?.tasks[0].completed).toBe(true);

    // Events
    await eventRepo.log('session_complete', { gameId: 'l1' }, now.getTime(), testDb);
    expect((await eventRepo.listRecent({ type: 'session_complete' }, testDb)).length).toBe(1);
    expect(await eventRepo.pruneBefore(now.getTime() + 1000, testDb)).toBe(1);

    // Additional repo helpers: bulkUpsert, getDue, getSince, save/remove, list recordings, get plan, reset profile
    await cardRepo.bulkUpsert([createNewCard('vocab:extra1', 'recog', { now })], testDb);
    expect((await cardRepo.getDue(now.getTime() + 1000, testDb)).length).toBeGreaterThanOrEqual(1);
    await attemptRepo.save(
      {
        gameId: 'r1',
        mode: 'training',
        startedAt: now.getTime(),
        endedAt: now.getTime() + 1000,
        score: 5,
        total: 5,
        xp: 50,
        items: [],
      },
      testDb,
    );
    expect((await attemptRepo.getSince(now.getTime() - 1000, 'r1', testDb)).length).toBe(1);
    expect((await recordingRepo.list({ part: 2, promptId: 's2c:001' }, testDb)).length).toBe(1);
    expect((await planRepo.get(plan.date, testDb))?.date).toBe(plan.date);
    await essayRepo.remove(essayId, testDb);
    expect(await essayRepo.get(essayId, testDb)).toBeUndefined();
    const resetProf = await profileRepo.reset(testDb);
    expect(resetProf.xp).toBe(0);
  });

  it('exports checksummed JSON backup, rejects tampered backups, and restores cleanly into a fresh DB', async () => {
    await profileRepo.update({ xp: 450, dailyGoalMin: 60 }, testDb);
    await cardRepo.upsert(createNewCard('vocab:alleviate', 'recog'), testDb);
    await bandRepo.add({ skill: 'R', mode: 'exam', ts: Date.now(), correct: 35, total: 40 }, testDb);

    const json = await exportBackupJson(testDb);
    const verified = verifyBackup(json);
    expect(verified.valid).toBe(true);

    // Tamper with payload -> checksum mismatch
    const tampered = json.replace('450', '99999');
    const badCheck = verifyBackup(tampered);
    expect(badCheck.valid).toBe(false);
    expect(badCheck.error).toMatch(/checksum/i);

    // Malformed JSON
    expect(verifyBackup('{not-json').valid).toBe(false);

    // Restore into a brand-new database
    const restoredDb = new LexiconV3DB(`LexiconRestore_${Math.random().toString(36).slice(2)}`);
    await restoredDb.open();
    try {
      const result = await importBackup(json, restoredDb);
      expect(result.restoredCounts.profile).toBe(1);
      expect(result.restoredCounts.cards).toBe(1);
      expect(result.restoredCounts.bandSnapshots).toBe(1);

      const restoredProfile = await profileRepo.get(restoredDb);
      expect(restoredProfile?.xp).toBe(450);
      expect(restoredProfile?.dailyGoalMin).toBe(60);
      expect((await cardRepo.getAll(restoredDb))[0].itemId).toBe('vocab:alleviate');

      await expect(importBackup(tampered, restoredDb)).rejects.toThrow(/checksum/i);
    } finally {
      await restoredDb.delete();
    }
  });

  it('supports Backup v3 roundtrip (n3Queue, n4Encounters, fsrsParams), excludes shardCache, and stays backward compatible with v2 backups', async () => {
    const now = Date.now();
    const customW = Array.from({ length: 21 }, (_, i) => Number((0.2 + i * 0.1).toFixed(2)));
    await profileRepo.update({ xp: 820, fsrsParams: customW }, testDb);

    // Seed card & test Day-0 mute/unmute via cardRepo
    const muteTarget = createNewCard('vocab:known_b2', 'recog', { now: new Date(now - 10_000) });
    await cardRepo.upsert(muteTarget, testDb);
    await cardRepo.muteDayZero(muteTarget.id, new Date(now), testDb);
    expect((await cardRepo.getDue(now + 1000, testDb)).some((c) => c.id === muteTarget.id)).toBe(false);
    await cardRepo.unmute(muteTarget.id, testDb);
    expect((await cardRepo.getDue(now + 1000, testDb)).some((c) => c.id === muteTarget.id)).toBe(true);

    // Seed v3 tables: n3Queue, n4Encounters, and temporary shardCache
    await testDb.n3Queue.put({
      id: 'n3:chunk_1',
      sourceText: 'make pollution less',
      targetText: 'curb environmental degradation',
      dueAt: now + 86_400_000,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    await testDb.n4Encounters.put({
      lemma: 'mitigate',
      count: 4,
      passageIds: ['garden:01', 'garden:02'],
      harvested: true,
      firstSeenAt: now - 5000,
      updatedAt: now,
    });
    await testDb.shardCache.put({
      id: 'lex-shard-000',
      domain: 'lex',
      payload: [{ id: 'vocab:heavy' }],
      updatedAt: now,
    });

    const env = await exportBackup(testDb, new Date(now));
    expect(env.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(env.schemaVersion).toBe(4);
    expect(env.data.n3Queue).toHaveLength(1);
    expect(env.data.n4Encounters).toHaveLength(1);
    // shardCache tạm không nằm trong payload backup
    expect('shardCache' in (env.data as unknown as Record<string, unknown>)).toBe(false);

    // Roundtrip restore (replace & merge)
    const freshDb = new LexiconV3DB(`LexiconV3Backup_${Math.random().toString(36).slice(2)}`);
    await freshDb.open();
    try {
      const json = JSON.stringify(env);
      const res = await importBackup(json, freshDb, { mode: 'replace' });
      expect(res.restoredCounts.n3Queue).toBe(1);
      expect(res.restoredCounts.n4Encounters).toBe(1);
      expect((await profileRepo.get(freshDb))?.fsrsParams).toEqual(customW);
      expect((await freshDb.n3Queue.get('n3:chunk_1'))?.targetText).toBe('curb environmental degradation');
      expect((await freshDb.n4Encounters.get('mitigate'))?.count).toBe(4);

      // Merge mode combines n4Encounters count & passageIds without losing local data
      await freshDb.n4Encounters.put({
        lemma: 'mitigate',
        count: 6,
        passageIds: ['garden:03'],
        harvested: false,
        firstSeenAt: now - 9000,
        updatedAt: now + 1000,
      });
      await importBackup(json, freshDb, { mode: 'merge' });
      const mergedEnc = await freshDb.n4Encounters.get('mitigate');
      expect(mergedEnc?.count).toBe(6);
      expect(mergedEnc?.harvested).toBe(true);
      expect(mergedEnc?.passageIds?.sort()).toEqual(['garden:01', 'garden:02', 'garden:03']);

      // Backward compatibility: v2 backup envelope (no n3Queue / n4Encounters) imports cleanly
      const v2Data = {
        profile: [],
        cards: [],
        reviews: [],
        attempts: [],
        essays: [],
        recordings: [],
        dailyPlans: [],
        bandSnapshots: [],
        events: [],
        kv: [{ key: 'legacy_v2', value: 'ok' }],
        userItems: [],
      };
      const v2Envelope = {
        schemaVersion: 2,
        appVersion: '3.4.0',
        exportedAt: new Date(now).toISOString(),
        checksum: computeChecksum(JSON.stringify(v2Data)),
        data: v2Data,
      };
      expect(verifyBackup(v2Envelope).valid).toBe(true);
      const v2Import = await importBackup(v2Envelope, freshDb, { mode: 'replace' });
      expect(v2Import.restoredCounts.n3Queue).toBe(0);
      expect(v2Import.restoredCounts.n4Encounters).toBe(0);
      expect((await freshDb.kv.get('legacy_v2'))?.value).toBe('ok');
    } finally {
      await freshDb.delete();
    }
  });

  it('rejects backup envelopes with schemaVersion newer than BACKUP_SCHEMA_VERSION (3)', () => {
    const futureData = {
      profile: [],
      cards: [],
      reviews: [],
      attempts: [],
      essays: [],
      recordings: [],
      dailyPlans: [],
      bandSnapshots: [],
      events: [],
      kv: [],
    };
    const futureEnvelope = {
      schemaVersion: BACKUP_SCHEMA_VERSION + 1,
      appVersion: '9.0.0',
      exportedAt: new Date().toISOString(),
      checksum: computeChecksum(JSON.stringify(futureData)),
      data: futureData,
    };
    const check = verifyBackup(futureEnvelope);
    expect(check.valid).toBe(false);
    expect(check.error).toContain(String(BACKUP_SCHEMA_VERSION + 1));
  });
});
