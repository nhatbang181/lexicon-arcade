import { afterEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../storage/db';
import { bandRepo } from '../storage/repos/bandRepo';
import { estimateAllBands, type BandEvidence } from './estimator';
import {
  BAND_GATE_MASTERY_XP,
  BAND_GATES_KV_KEY,
  createInitialBandGateStore,
  evaluateBandGates,
  isEligibleObjectiveGateAttempt,
  parseBandGateStore,
  readBandGateStore,
  recordProductiveGateAttemptInDb,
  syncBandGatesInDb,
  type BandGateAttempt,
} from './bandGate';

let tempDb: LexiconV3DB | null = null;

afterEach(async () => {
  if (tempDb) {
    await tempDb.delete();
    tempDb = null;
  }
});

describe('Band calibration intervals & Band Gates (6.5, 7.0, 7.5, 8.0)', () => {
  it('outputs calibrated [lowerBound, upperBound] & rangeDisplayVi and enforces strictGoldFirstAttempt option', () => {
    const now = new Date('2026-07-01T00:00:00Z');
    const evidence: BandEvidence[] = [
      {
        skill: 'R',
        ts: now.getTime() - 86_400_000,
        mode: 'exam',
        correct: 36,
        total: 40,
        provenanceTier: 'VERIFIED_OPEN',
        sourceGameId: 'r1',
        isFirstAttempt: true,
      },
      {
        skill: 'W',
        ts: now.getTime() - 86_400_000,
        mode: 'claude',
        band: 7.5,
        taskType: 'task2',
      },
      {
        skill: 'W',
        ts: now.getTime(),
        mode: 'claude',
        band: 7.5,
        taskType: 'task2',
      },
    ];

    const strictReport = estimateAllBands(evidence, {
      now,
      allowPlacementFallback: false,
      strictGoldFirstAttempt: true,
    });
    // Non-GOLD / non-X1 Reading item is excluded in strict mode (INV-PED-01)
    expect(strictReport.R.band).toBeNull();
    // Writing gets calibrated interval
    expect(strictReport.W.lowerBound).toBe(7.0);
    expect(strictReport.W.upperBound).toBe(8.0);
    expect(strictReport.W.rangeDisplayVi).toBe('7.0 – 8.0 · ước lượng');
  });

  it('rejects non-X1, non-GOLD_CAMBRIDGE, retry, and previously-viewed mocks for L/R Band Gates (INV-PED-01)', () => {
    expect(
      isEligibleObjectiveGateAttempt({
        attemptId: 'a1',
        skill: 'L',
        ts: 1,
        sourceGameId: 'l1', // not x1
        provenanceTier: 'GOLD_CAMBRIDGE',
        isFirstAttempt: true,
        correct: 38,
        total: 40,
      }),
    ).toBe(false);

    expect(
      isEligibleObjectiveGateAttempt({
        attemptId: 'a2',
        skill: 'R',
        ts: 2,
        sourceGameId: 'x1',
        provenanceTier: 'VERIFIED_OPEN', // not GOLD_CAMBRIDGE
        isFirstAttempt: true,
        correct: 38,
        total: 40,
      }),
    ).toBe(false);

    expect(
      isEligibleObjectiveGateAttempt({
        attemptId: 'a3',
        skill: 'R',
        ts: 3,
        sourceGameId: 'x1',
        provenanceTier: 'GOLD_CAMBRIDGE',
        isFirstAttempt: false, // retry
        correct: 39,
        total: 40,
      }),
    ).toBe(false);

    expect(
      isEligibleObjectiveGateAttempt({
        attemptId: 'a4',
        skill: 'L',
        ts: 4,
        sourceGameId: 'x1',
        provenanceTier: 'GOLD_CAMBRIDGE',
        isFirstAttempt: true,
        answersPreviouslyViewed: true,
        correct: 40,
        total: 40,
      }),
    ).toBe(false);
  });

  it('unlocks L/R Gates 6.5 -> 7.0 -> 7.5 -> 8.0 only on 2 consecutive GOLD_CAMBRIDGE X1 mocks meeting thresholds', () => {
    const store = createInitialBandGateStore();

    // Non-consecutive 27 -> 25 -> 27 must NOT unlock Gate 6.5
    const brokenStreak: BandGateAttempt[] = [
      { attemptId: 'l1', skill: 'L', ts: 100, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 27, total: 40 },
      { attemptId: 'l2', skill: 'L', ts: 200, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 25, total: 40 },
      { attemptId: 'l3', skill: 'L', ts: 300, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 28, total: 40 },
    ];
    const eval1 = evaluateBandGates(store, brokenStreak);
    expect(eval1.bySkill.L.gates[6.5].passed).toBe(false);
    expect(eval1.bySkill.L.gates[6.5].consecutiveStreak).toBe(1);

    // 2 consecutive 35/40 GOLD_CAMBRIDGE X1 mocks unlock all 4 gates (6.5, 7.0, 7.5, 8.0)
    const gold80: BandGateAttempt[] = [
      { attemptId: 'r1', skill: 'R', ts: 100, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 35, total: 40 },
      { attemptId: 'r2', skill: 'R', ts: 200, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 36, total: 40 },
    ];
    const eval2 = evaluateBandGates(store, gold80);
    expect(eval2.bySkill.R.highestUnlocked).toBe(8.0);
    expect(eval2.bySkill.R.newlyUnlockedLevels).toEqual([6.5, 7.0, 7.5, 8.0]);
    expect(eval2.masteryXpEarned).toBe(4 * BAND_GATE_MASTERY_XP);
  });

  it('evaluates W/S Band Gates using calibrated lowerBound (plus Gate 7.0 errorFreeRate, Gate 7.5 pause reduction, Gate 8.0 upper >= 8.0)', () => {
    const store = createInitialBandGateStore();

    const attempts: BandGateAttempt[] = [
      // Writing: lowerBound 7.0 & errorFreeSentenceRate 0.35 (< 0.40!) -> passes 6.5 but NOT 7.0
      { attemptId: 'w1', skill: 'W', ts: 100, lowerBound: 7.0, upperBound: 7.5, errorFreeSentenceRate: 0.35 },
      { attemptId: 'w2', skill: 'W', ts: 200, lowerBound: 7.0, upperBound: 7.5, errorFreeSentenceRate: 0.38 },
      // Speaking: lowerBound 7.5, upperBound 8.0, pause reduced from 10/min to 6/min (40% >= 30%) -> passes up to 8.0!
      { attemptId: 's1', skill: 'S', ts: 100, lowerBound: 7.5, upperBound: 8.0, midClausePausesPerMin: 6, baselineMidClausePausesPerMin: 10 },
      { attemptId: 's2', skill: 'S', ts: 200, lowerBound: 7.5, upperBound: 8.0, midClausePausesPerMin: 6.5, baselineMidClausePausesPerMin: 10 },
    ];

    const res = evaluateBandGates(store, attempts);
    expect(res.bySkill.W.gates[6.5].passed).toBe(true);
    expect(res.bySkill.W.gates[7.0].passed).toBe(false);
    expect(res.bySkill.S.highestUnlocked).toBe(8.0);
    // Weakest skill (L & R) still at none -> phase G-A
    expect(res.phase).toBe('G-A');

    // Now Writing hits lowerBound 7.5, upperBound 8.0, errorFreeRate 0.65 x2 -> passes 8.0
    const res2 = evaluateBandGates(res.store, [
      { attemptId: 'w3', skill: 'W', ts: 300, lowerBound: 7.5, upperBound: 8.0, errorFreeSentenceRate: 0.65 },
      { attemptId: 'w4', skill: 'W', ts: 400, lowerBound: 7.5, upperBound: 8.0, errorFreeSentenceRate: 0.70 },
    ]);
    expect(res2.bySkill.W.highestUnlocked).toBe(8.0);
  });

  it('persists BandGateStore in db.kv["band_gates"] and handles corrupt KV via Zod safeParse', async () => {
    tempDb = new LexiconV3DB(`BandGateTest_${Date.now()}`);
    await tempDb.open();

    await tempDb.kv.put({ key: BAND_GATES_KV_KEY, value: { bad: 'payload' } });
    expect((await readBandGateStore(tempDb)).skills.L.unlockedGates).toEqual([]);
    expect(parseBandGateStore(undefined).version).toBe(1);

    const synced = await syncBandGatesInDb(
      [
        { attemptId: 'x1-a', skill: 'L', ts: 100, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 28, total: 40 },
        { attemptId: 'x1-b', skill: 'L', ts: 200, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 29, total: 40 },
      ],
      tempDb,
    );
    expect(synced.bySkill.L.highestUnlocked).toBe(6.5);

    const reloaded = await readBandGateStore(tempDb);
    expect(reloaded.skills.L.unlockedGates).toEqual([6.5]);
  });

  it('requires Speaking pause reduction >= 30% for Gate 7.5 when baseline is recorded', () => {
    const store = {
      ...createInitialBandGateStore(),
      speakingPauseBaselinePerMin: 10,
    };
    // Only 20% reduction (10 -> 8) -> passes 7.0, fails 7.5
    const evalFail = evaluateBandGates(store, [
      { attemptId: 's1', skill: 'S', ts: 100, lowerBound: 7.5, upperBound: 8.0, midClausePausesPerMin: 8.0 },
      { attemptId: 's2', skill: 'S', ts: 200, lowerBound: 7.5, upperBound: 8.0, midClausePausesPerMin: 8.0 },
    ]);
    expect(evalFail.bySkill.S.gates[7.0].passed).toBe(true);
    expect(evalFail.bySkill.S.gates[7.5].passed).toBe(false);
  });

  it('computes study phase G-A..G-D from the weakest skill highest unlocked gate', () => {
    const store = createInitialBandGateStore();
    const all70: BandGateAttempt[] = [
      { attemptId: 'l1', skill: 'L', ts: 1, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 31, total: 40 },
      { attemptId: 'l2', skill: 'L', ts: 2, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 32, total: 40 },
      { attemptId: 'r1', skill: 'R', ts: 1, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 30, total: 40 },
      { attemptId: 'r2', skill: 'R', ts: 2, sourceGameId: 'x1', provenanceTier: 'GOLD_CAMBRIDGE', isFirstAttempt: true, correct: 31, total: 40 },
      { attemptId: 'w1', skill: 'W', ts: 1, lowerBound: 6.5, upperBound: 7.0 },
      { attemptId: 'w2', skill: 'W', ts: 2, lowerBound: 6.5, upperBound: 7.0 },
      { attemptId: 's1', skill: 'S', ts: 1, lowerBound: 7.0, upperBound: 7.5 },
      { attemptId: 's2', skill: 'S', ts: 2, lowerBound: 7.0, upperBound: 7.5 },
    ];
    const res = evaluateBandGates(store, all70);
    // Weakest skill is W at 6.5 -> phase G-B
    expect(res.phase).toBe('G-B');
  });

  it('unlocks W & S BandGate 6.5 and credits +500 XP (bypassing cap) after 2 calibrated attempts >= 6.5 via bandRepo', async () => {
    tempDb = new LexiconV3DB(`BandGateWS_${Date.now()}`);
    await tempDb.open();

    // 2 consecutive Writing essays with calibrated lowerBound >= 6.5
    await bandRepo.addProductiveWithGate(
      { skill: 'W', mode: 'training', ts: 1_700_000_001_000, band: 6.5, taskType: 'task2', sourceGameId: 'w1' },
      { attemptId: 'w-att-1', lowerBound: 6.5, upperBound: 7.0, errorFreeSentenceRate: 0.45 },
      tempDb,
    );
    const w2 = await bandRepo.addProductiveWithGate(
      { skill: 'W', mode: 'training', ts: 1_700_000_002_000, band: 6.5, taskType: 'task2', sourceGameId: 'w1' },
      { attemptId: 'w-att-2', lowerBound: 6.5, upperBound: 7.0, errorFreeSentenceRate: 0.5 },
      tempDb,
    );
    expect(w2.gateEvaluation.newlyUnlocked).toEqual([{ skill: 'W', level: 6.5 }]);
    expect((await readBandGateStore(tempDb)).skills.W.unlockedGates).toEqual([6.5]);
    expect((await tempDb.profile.get('me'))?.xp).toBe(500);

    // 2 consecutive Speaking mocks with calibrated lowerBound >= 6.5
    await recordProductiveGateAttemptInDb(
      { attemptId: 's-att-1', skill: 'S', ts: 1_700_000_003_000, lowerBound: 6.5, upperBound: 7.0, midClausePausesPerMin: 5 },
      tempDb,
      1_700_000_003_000,
    );
    const s2 = await recordProductiveGateAttemptInDb(
      { attemptId: 's-att-2', skill: 'S', ts: 1_700_000_004_000, lowerBound: 6.5, upperBound: 7.0, midClausePausesPerMin: 4 },
      tempDb,
      1_700_000_004_000,
    );
    expect(s2.newlyUnlocked).toEqual([{ skill: 'S', level: 6.5 }]);
    expect((await readBandGateStore(tempDb)).skills.S.unlockedGates).toEqual([6.5]);
    expect((await tempDb.profile.get('me'))?.xp).toBe(1000);
  });
});
