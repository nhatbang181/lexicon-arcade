import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createNewCard } from '../srs/fsrsAdapter';
import { LexiconV3DB } from './db';
import {
  INTEGRITY_INTERVAL_MS,
  STALE_ATTEMPT_AGE_MS,
  runWeeklyDataIntegrityCheck,
} from './integrity';
import { getDiagnosticErrors } from '../diagnostics/log';

describe('PB-18 · tự kiểm toàn vẹn dữ liệu học hằng tuần (không xoá dữ liệu người dùng)', () => {
  let testDb: LexiconV3DB;
  let dbName: string;

  beforeEach(async () => {
    dbName = `IntegrityTest_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    testDb = new LexiconV3DB(dbName);
    await testDb.open();
  });

  afterEach(async () => {
    testDb.close();
    await Dexie.delete(dbName);
  });

  it('gắn cờ suspended cho thẻ due NaN & thẻ mồ côi, đóng attempt treo > 24h mà không xoá bản ghi nào', async () => {
    const now = new Date('2026-11-26T04:00:00.000Z');
    const validCard = createNewCard('vocab:ubiquitous', 'recog', { now, unlocked: true });
    const badDueCard = {
      ...createNewCard('vocab:mitigate', 'recog', { now, unlocked: true }),
      due: Number.NaN,
    };
    const orphanUserCard = createNewCard('err:user_missing99', 'err_fix', { now, unlocked: true });

    await testDb.cards.bulkPut([validCard, badDueCard, orphanUserCard]);

    const staleId = await testDb.attempts.add({
      gameId: 'v1',
      mode: 'training',
      startedAt: now.getTime() - STALE_ATTEMPT_AGE_MS - 60_000,
      endedAt: now.getTime() - STALE_ATTEMPT_AGE_MS - 30_000,
      score: 3,
      total: 10,
      xp: 15,
      items: [],
      status: 'in_progress',
    });

    const recentId = await testDb.attempts.add({
      gameId: 'r1',
      mode: 'training',
      startedAt: now.getTime() - 3_600_000,
      endedAt: now.getTime() - 1_800_000,
      score: 2,
      total: 5,
      xp: 10,
      items: [],
      status: 'in_progress',
    });

    const summary = await runWeeklyDataIntegrityCheck({ now }, testDb);
    expect(summary.skipped).toBe(false);
    expect(summary.suspendedInvalidDue).toBe(1);
    expect(summary.suspendedOrphanCards).toBe(1);
    expect(summary.closedStaleAttempts).toBe(1);

    // Không xoá bất kỳ thẻ hoặc attempt nào
    expect(await testDb.cards.count()).toBe(3);
    expect(await testDb.attempts.count()).toBe(2);

    const [cValid, cBadDue, cOrphan] = await Promise.all([
      testDb.cards.get(validCard.id),
      testDb.cards.get(badDueCard.id),
      testDb.cards.get(orphanUserCard.id),
    ]);
    expect(cValid?.suspended).toBeFalsy();
    expect(cBadDue?.suspended).toBe(true);
    expect(Number.isFinite(cBadDue?.due)).toBe(true);
    expect(cOrphan?.suspended).toBe(true);

    expect((await testDb.attempts.get(staleId!))?.status).toBe('final');
    expect((await testDb.attempts.get(recentId!))?.status).toBe('in_progress');

    // Ghi nhận tóm tắt vào nhật ký chẩn đoán cục bộ
    const diag = await getDiagnosticErrors(testDb);
    expect(diag.some((e) => e.kind === 'integrity')).toBe(true);

    // Chạy lại trong cùng tuần → bỏ qua (tối đa 1 lần/tuần)
    const secondRun = await runWeeklyDataIntegrityCheck(
      { now: new Date(now.getTime() + 2 * 86_400_000) },
      testDb,
    );
    expect(secondRun.skipped).toBe(true);

    // Sau 7 ngày → chạy lại bình thường
    const nextWeek = await runWeeklyDataIntegrityCheck(
      { now: new Date(now.getTime() + INTEGRITY_INTERVAL_MS + 1000) },
      testDb,
    );
    expect(nextWeek.skipped).toBe(false);
  });
});
