import { afterEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../storage/db';
import { attemptRepo } from '../storage/repos/attemptRepo';
import { evaluateStep4Completion } from '../../games/n2-overview-forge/engine';
import { awardN3MasteryXp } from '../../games/n3-back-translation/engine';
import { recordN4KnownWordsAndAwardXp } from '../../games/n4-input-garden/engine';
import { recordS2FluencyAndAwardXp } from '../../games/s2-3-second-rule/engine';
import { awardS1MasteryXp } from '../../games/s1-mock-examiner/engine';
import {
  DAILY_MASTERY_XP_CAP,
  DAILY_MASTERY_XP_KV_KEY,
  awardMasteryXp,
  calculateSessionComboMultiplier,
  claimDailyMasteryXpInDb,
  dailyMasteryXpDateKvKey,
  masteryXpRequiredForLevel,
  readDailyMasteryXpEarnedInDb,
} from './xp';
import {
  checkStreakStatus,
  createInitialStreak,
  displayStreakCount,
  normalizePlannedRestDays,
  updateStreak,
} from './streak';
import { evaluateNewBadges, type BadgeStats } from './badges';

describe('Mastery XP Economy (D-MAX-06), Planned Rest Streak, and Mastery Badges', () => {
  it('enforces 400 XP/day cap on normal mastery events while allowing boss_defeated (150) & band_gate_passed (500) outside cap', () => {
    // Normal event awards full XP under cap; comboCount NEVER multiplies XP!
    const r1 = awardMasteryXp({
      event: 'writing_rewrite_delta',
      dailyXpEarnedSoFar: 0,
      comboCount: 25,
    });
    expect(r1.awardedXp).toBe(60);
    expect(r1.nextDailyCappedXp).toBe(60);
    expect(r1.bypassedDailyCap).toBe(false);

    // Partial fill near 400 cap
    const r2 = awardMasteryXp({
      event: 'writing_rewrite_delta', // 60 XP
      dailyXpEarnedSoFar: 370,
    });
    expect(r2.awardedXp).toBe(30);
    expect(r2.cappedByDailyLimit).toBe(true);
    expect(r2.remainingDailyCap).toBe(0);
    expect(r2.nextDailyCappedXp).toBe(DAILY_MASTERY_XP_CAP);

    // At 400/400 cap -> normal mastery event yields 0 XP
    const r3 = awardMasteryXp({
      event: 'card_mastered_first',
      dailyXpEarnedSoFar: 400,
    });
    expect(r3.awardedXp).toBe(0);
    expect(r3.reason).toBe('daily_cap_reached');

    // Boss defeated (150) & Band Gate passed (500) bypass the 400/day cap!
    const bossAward = awardMasteryXp({
      event: 'boss_defeated',
      dailyXpEarnedSoFar: 400,
    });
    expect(bossAward.awardedXp).toBe(150);
    expect(bossAward.bypassedDailyCap).toBe(true);
    expect(bossAward.nextDailyCappedXp).toBe(400);

    const gateAward = awardMasteryXp({
      event: 'band_gate_passed',
      dailyXpEarnedSoFar: 400,
    });
    expect(gateAward.awardedXp).toBe(500);
    expect(gateAward.bypassedDailyCap).toBe(true);
  });

  it('grants 0 Mastery XP for repeats, retries, emergency unlocks, and regular question counts', () => {
    expect(awardMasteryXp({ event: 'card_mastered_first', dailyXpEarnedSoFar: 0, isRepeat: true }).awardedXp).toBe(0);
    expect(awardMasteryXp({ event: 'writing_rewrite_delta', dailyXpEarnedSoFar: 0, isRetry: true }).awardedXp).toBe(0);
    expect(awardMasteryXp({ event: 'writing_rewrite_delta', dailyXpEarnedSoFar: 0, emergencyUnlocked: true }).awardedXp).toBe(0);
    expect(awardMasteryXp({ event: 'regular_question', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(0);
    expect(awardMasteryXp({ event: 'session_complete', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(0);
    expect(awardMasteryXp({ event: 'safe_redo', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(0);

    // Session combo multiplier is strictly separate (in-session score & pitch only)
    expect(calculateSessionComboMultiplier(0)).toBe(1);
    expect(calculateSessionComboMultiplier(5)).toBe(1.5);
    expect(calculateSessionComboMultiplier(10)).toBe(2);
    expect(masteryXpRequiredForLevel(1)).toBe(100);
    expect(masteryXpRequiredForLevel(2)).toBe(303);
  });

  it('protects streak automatically on up to 2 plannedRestDays/week without spending freezes', () => {
    // Cap at 2 valid weekdays
    expect(normalizePlannedRestDays([6, 0, 3, 6, 9])).toEqual([0, 6]);

    // 2026-11-27 is Friday; 2026-11-28 is Saturday (6); 2026-11-29 is Sunday (0); 2026-11-30 is Monday
    let st = createInitialStreak([0, 6]); // Sat & Sun planned rest days, freezes = 1
    st = updateStreak(st, '2026-11-27').state; // Friday
    expect(st.count).toBe(1);
    expect(st.freezes).toBe(1);

    // On Saturday (planned rest day), health is protected_by_rest and displayStreakCount keeps 1
    expect(checkStreakStatus(st, '2026-11-28').health).toBe('protected_by_rest');
    expect(displayStreakCount(st, new Date('2026-11-28T10:00:00Z'))).toBe(1);

    // Return on Monday -> Sat & Sun covered by plannedRestDays -> 0 freezes consumed!
    const monRes = updateStreak(st, '2026-11-30');
    st = monRes.state;
    expect(monRes.broken).toBe(false);
    expect(monRes.freezeUsed).toBe(false);
    expect(st.freezes).toBe(1); // freeze untouched!
    expect(st.count).toBe(2);
    expect(monRes.plannedRestUsedDates).toEqual(['2026-11-28', '2026-11-29']);

    // Now skip Sat(12/05), Sun(12/06) [planned] + Mon(12/07) [1 unplanned] -> return Tue(12/08)
    // Uses exactly 1 freeze for Monday; Sat & Sun still free!
    st = { ...st, lastActiveDay: '2026-12-04' }; // Friday
    const tueRes = updateStreak(st, '2026-12-08');
    expect(tueRes.broken).toBe(false);
    expect(tueRes.freezeUsed).toBe(true);
    expect(tueRes.state.freezes).toBe(0);
    expect(tueRes.state.freezeUsedDates).toEqual(['2026-12-07']);
  });

  it('unlocks mastery-grounded badges when defeating Error Bosses or passing Band Gates', () => {
    const stats: BadgeStats = {
      totalSessions: 2,
      streakCount: 3,
      matureItemsCount: 10,
      masteredItemsCount: 10,
      trapsCaughtCount: 0,
      essaysRevisedCount: 0,
      mockExamsCompleted: 0,
      rareCardsSolved: 0,
      bestTfngSessionAccuracy: 0.7,
      estimatedOverallBand: null,
      bossesDefeatedCount: 1,
      bandGatesPassedCount: 1,
      writingDraft2DeltaCount: 1,
    };
    const earned = evaluateNewBadges(stats, ['first_step']).map((b) => b.id);
    expect(earned).toContain('rare_hunter');
    expect(earned).toContain('first_mock');
    expect(earned).toContain('essay_reviser');
  });

  it('breaks streak when 2 unplanned days are missed even with plannedRestDays configured', () => {
    // Sat(6) & Sun(0) are planned rest days
    let st = createInitialStreak([0, 6]); // freezes = 1
    st = updateStreak(st, '2026-11-27').state; // Friday
    // Skip Sat, Sun [planned] + Mon, Tue [2 unplanned!] -> return Wed 2026-12-02 -> broken
    const wedRes = updateStreak(st, '2026-12-02');
    expect(wedRes.broken).toBe(true);
    expect(wedRes.state.count).toBe(1);
    expect(wedRes.state.freezes).toBe(1); // freeze not wasted on broken streak
  });

  it('awards exact Mastery XP values across all documented §4.4 mastery events', () => {
    expect(awardMasteryXp({ event: 'card_mastered_first', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(10);
    expect(awardMasteryXp({ event: 'card_stage4_sentence', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(5);
    expect(awardMasteryXp({ event: 'writing_error_free_record', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(40);
    expect(awardMasteryXp({ event: 'lr_section_tier3_budget', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(50);
    expect(awardMasteryXp({ event: 'lr_time_tier_unlock', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(40);
    expect(awardMasteryXp({ event: 'n2_overview_new_chart', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(30);
    expect(awardMasteryXp({ event: 's2_fluency_record', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(30);
    expect(awardMasteryXp({ event: 'harvested_chunk_used', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(10);
    expect(awardMasteryXp({ event: 'daily_paraphrase_perfect', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(10);
    expect(awardMasteryXp({ event: 'n4_known_words_500', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(50);
    expect(awardMasteryXp({ event: 'calibration_accurate', dailyXpEarnedSoFar: 0 }).awardedXp).toBe(20);
  });

  let tempDb: LexiconV3DB | null = null;
  afterEach(async () => {
    if (tempDb) {
      await tempDb.delete();
      tempDb = null;
    }
  });

  it('claimDailyMasteryXpInDb syncs daily_mastery_xp_v1 & mastery_xp_daily_<date>, enforces 400 XP/day cap & 0 XP in exam/retry', async () => {
    tempDb = new LexiconV3DB(`MasteryCapTest_${Date.now()}`);
    await tempDb.open();
    const fixedDate = new Date(2026, 10, 27, 10, 0, 0);

    // Exam & retry always earn 0 XP
    const examRes = await claimDailyMasteryXpInDb(tempDb, 80, fixedDate, { examMode: true });
    expect(examRes.awardedXp).toBe(0);
    const retryRes = await claimDailyMasteryXpInDb(tempDb, 80, fixedDate, { isRetry: true });
    expect(retryRes.awardedXp).toBe(0);

    // Normal claims cap at 400 XP/day and sync both KV keys
    const c1 = await claimDailyMasteryXpInDb(tempDb, 260, fixedDate);
    expect(c1.awardedXp).toBe(260);
    expect(c1.remainingDailyCap).toBe(140);

    const c2 = await claimDailyMasteryXpInDb(tempDb, 200, fixedDate);
    expect(c2.awardedXp).toBe(140);
    expect(c2.cappedByDailyLimit).toBe(true);
    expect(c2.nextDailyCappedXp).toBe(DAILY_MASTERY_XP_CAP);

    const v1Row = await tempDb.kv.get(DAILY_MASTERY_XP_KV_KEY);
    const datedRow = await tempDb.kv.get(dailyMasteryXpDateKvKey('2026-11-27'));
    expect(v1Row?.value).toEqual({ date: '2026-11-27', earned: 400 });
    expect(datedRow?.value).toBe(400);

    // Bypass events (boss_defeated +150, band_gate_passed +500) still award full XP above cap
    const bypassRes = await claimDailyMasteryXpInDb(tempDb, 500, fixedDate, { bypassDailyCap: true });
    expect(bypassRes.awardedXp).toBe(500);
    expect(bypassRes.bypassedDailyCap).toBe(true);
  });

  it('N2 Overview Forge persists attempts + profile.xp + unified KV ledger exactly 1×', async () => {
    tempDb = new LexiconV3DB(`N2LedgerSync_${Date.now()}`);
    await tempDb.open();
    const fixedDate = new Date(2026, 10, 27, 11, 0, 0);
    const fixedMs = fixedDate.getTime();

    const { earned: before } = await readDailyMasteryXpEarnedInDb(tempDb, fixedMs);
    expect(before).toBe(0);

    const step4 = evaluateStep4Completion({
      overviewText:
        'Overall, renewable energy rose steadily across all regions while coal declined sharply over the entire period shown in the chart, with solar becoming the dominant source.',
      checklist: {
        hasMainTrend: true,
        hasKeyComparison: true,
        noRawDetails: true,
      },
      chartKind: 'line',
      masteredKinds: [],
      dailyXpEarnedSoFar: before,
    });
    expect(step4.isNewChartKindMastered).toBe(true);
    expect(step4.xpAward?.awardedXp).toBe(30);

    await attemptRepo.saveSession(
      {
        attempt: {
          gameId: 'n2',
          mode: 'training',
          startedAt: fixedMs - 60_000,
          endedAt: fixedMs,
          score: step4.checklistScore,
          total: 3,
          xp: step4.xpAward?.awardedXp ?? 0,
          items: [{ itemId: 'n2-line-01', correct: true }],
          turnKind: 'production',
        },
      },
      tempDb,
    );

    const attempts = await tempDb.attempts.where('gameId').equals('n2').toArray();
    const profile = await tempDb.profile.get('me');
    const v1Row = await tempDb.kv.get(DAILY_MASTERY_XP_KV_KEY);
    const datedRow = await tempDb.kv.get(dailyMasteryXpDateKvKey('2026-11-27'));

    expect(attempts).toHaveLength(1);
    expect(attempts[0]?.xp).toBe(30);
    expect(profile?.xp).toBe(30);
    expect(v1Row?.value).toEqual({ date: '2026-11-27', earned: 30 });
    expect(datedRow?.value).toBe(30);
  });

  it('N3 / N4 / S2 runtime flow (persistDailyLedger: false + attemptRepo.saveSession) awards +20 XP at 380/400 without 2× debit', async () => {
    const fixedDate = new Date(2026, 10, 27, 12, 0, 0);
    const fixedMs = fixedDate.getTime();

    const runNearCapScenario = async (
      label: string,
      computeXp: (database: LexiconV3DB) => Promise<number>,
      gameId: 'n3' | 'n4' | 's2',
    ) => {
      const dbCase = new LexiconV3DB(`NearCap_${label}_${Date.now()}_${Math.random()}`);
      await dbCase.open();
      try {
        // Seed 380/400 earned today
        await claimDailyMasteryXpInDb(dbCase, 380, fixedMs);
        const xpToSave = await computeXp(dbCase);
        expect(xpToSave).toBe(20);

        // Ensure engine with persistDailyLedger: false did NOT pre-debit the daily KV ledger
        const midLedger = await readDailyMasteryXpEarnedInDb(dbCase, fixedMs);
        expect(midLedger.earned).toBe(380);

        await attemptRepo.saveSession(
          {
            attempt: {
              gameId,
              mode: 'training',
              startedAt: fixedMs - 60_000,
              endedAt: fixedMs,
              score: 1,
              total: 1,
              xp: xpToSave,
              items: [{ itemId: `${gameId}_item_1`, correct: true }],
              turnKind: 'production',
            },
          },
          dbCase,
        );

        const profile = await dbCase.profile.get('me');
        const v1Row = await dbCase.kv.get(DAILY_MASTERY_XP_KV_KEY);
        const datedRow = await dbCase.kv.get(dailyMasteryXpDateKvKey('2026-11-27'));

        expect(profile?.xp).toBe(20);
        expect(v1Row?.value).toEqual({ date: '2026-11-27', earned: 400 });
        expect(datedRow?.value).toBe(400);
      } finally {
        await dbCase.delete();
      }
    };

    await runNearCapScenario(
      'n3',
      async (database) =>
        (
          await awardN3MasteryXp({
            calibrationAccurate: false,
            rewriteImproved: true, // +60 raw -> capped to 20 at 380/400
            nowMs: fixedMs,
            database,
            persistDailyLedger: false,
          })
        ).totalAwarded,
      'n3',
    );

    await runNearCapScenario(
      'n4',
      async (database) =>
        (
          await recordN4KnownWordsAndAwardXp({
            knownWordsInSession: 500, // +50 raw -> capped to 20 at 380/400
            nowMs: fixedMs,
            database,
            persistDailyLedger: false,
          })
        ).totalAwardedXp,
      'n4',
    );

    await runNearCapScenario(
      's2',
      async (database) =>
        (
          await recordS2FluencyAndAwardXp(45, fixedMs, database, {
            persistDailyLedger: false,
          })
        ).xpResult.awardedXp,
      's2',
    );
  });

  it('S1 awardS1MasteryXp syncs both daily_mastery_xp_v1 and mastery_xp_daily_<date>', async () => {
    tempDb = new LexiconV3DB(`S1LedgerSync_${Date.now()}`);
    await tempDb.open();
    const fixedDate = new Date(2026, 10, 27, 14, 0, 0);

    const res = await awardS1MasteryXp('calibration_accurate', {
      database: tempDb,
      now: fixedDate,
    });
    expect(res.awardedXp).toBe(20);

    const v1Row = await tempDb.kv.get(DAILY_MASTERY_XP_KV_KEY);
    const datedRow = await tempDb.kv.get(dailyMasteryXpDateKvKey('2026-11-27'));
    const profile = await tempDb.profile.get('me');
    expect(profile?.xp).toBe(20);
    expect(v1Row?.value).toEqual({ date: '2026-11-27', earned: 20 });
    expect(datedRow?.value).toBe(20);
  });
});
