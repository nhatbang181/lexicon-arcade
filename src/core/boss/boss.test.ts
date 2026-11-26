import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../storage/db';
import {
  BOSS_DEFEAT_MASTERY_XP,
  BOSS_FAMILIES,
  BOSS_MAX_HP,
  ERROR_BOSS_TAXONOMY,
  ERROR_BOSSES_KV_KEY,
  MAX_LIVE_BOSSES,
  applyArenaDamage,
  completeArenaThreeRounds,
  createInitialBossStore,
  getBossFamilyForCode,
  getTopActiveBosses,
  isValidErrorBossCode,
  parseBossStore,
  processRealOutputForBosses,
  readBossStore,
  recordRealOutputInDb,
  seedDiagnosticBosses,
  writeBossStore,
} from './index';

let tempDb: LexiconV3DB | null = null;

afterEach(async () => {
  if (tempDb) {
    await tempDb.delete();
    tempDb = null;
  }
});

describe('N1 Error Boss taxonomy, lifecycle (INV-PED-05), and KV repo', () => {
  it('exposes all 48 canonical error codes across 5 mascot families synced with vault taxonomy', () => {
    expect(ERROR_BOSS_TAXONOMY).toHaveLength(48);
    expect(Object.keys(BOSS_FAMILIES)).toEqual([
      'ART',
      'TENSE_SVA',
      'PREP_COL',
      'MORPH',
      'SYN_AWK',
    ]);
    expect(BOSS_FAMILIES.ART.mascotNameVi).toBe('Mèo Mạo Từ');
    expect(BOSS_FAMILIES.TENSE_SVA.mascotNameVi).toBe('Cáo Thì Động Từ');
    expect(BOSS_FAMILIES.PREP_COL.mascotNameVi).toBe('Cú Giới Từ');
    expect(BOSS_FAMILIES.MORPH.mascotNameVi).toBe('Nhím Số Nhiều');
    expect(BOSS_FAMILIES.SYN_AWK.mascotNameVi).toBe('Rùa Mệnh Đề');

    expect(isValidErrorBossCode('ART-ZERO-UNCOUNT')).toBe(true);
    expect(isValidErrorBossCode('FAKE-CODE')).toBe(false);
    expect(getBossFamilyForCode('SVA-NUMBER-OF')).toBe('TENSE_SVA');

    const vaultPath = 'D:\\English-vault\\03_canonical_db\\error_boss_taxonomy_45.json';
    if (fs.existsSync(vaultPath)) {
      const vaultItems = JSON.parse(fs.readFileSync(vaultPath, 'utf-8')) as Array<{
        code: string;
      }>;
      const localCodes = new Set(ERROR_BOSS_TAXONOMY.map((x) => x.code));
      for (const item of vaultItems) {
        expect(localCodes.has(item.code)).toBe(true);
      }
    }
  });

  it('spawns Boss on >= 2 hits in 1 output OR >= 2 consecutive outputs, and queues 6th+ into waitQueue', () => {
    let store = createInitialBossStore();

    // 1 hit of ART-MISSING-SG -> does NOT spawn yet; 2 hits of SVA-NUMBER-OF -> spawns immediately
    const r1 = processRealOutputForBosses(store, {
      attemptId: 'w1-01',
      kind: 'writing',
      detectedErrors: [
        { code: 'ART-MISSING-SG', quote: 'student should learn' },
        { code: 'SVA-NUMBER-OF', quote: 'The number of cars are rising' },
        { code: 'SVA-NUMBER-OF', quote: 'The number of students have grown' },
      ],
    });
    store = r1.store;
    expect(r1.spawnedCodes).toEqual(['SVA-NUMBER-OF']);
    expect(store.liveBosses).toHaveLength(1);

    // 2nd consecutive hit of ART-MISSING-SG -> now spawns!
    const r2 = processRealOutputForBosses(store, {
      attemptId: 'w1-02',
      kind: 'writing',
      detectedErrors: [{ code: 'ART-MISSING-SG', quote: 'city needs park' }],
    });
    store = r2.store;
    expect(r2.spawnedCodes).toEqual(['ART-MISSING-SG']);
    expect(store.liveBosses).toHaveLength(2);

    // Spawn 4 more in one essay (each >= 2 hits) -> total 6 -> 5 live + 1 in waitQueue!
    const r3 = processRealOutputForBosses(store, {
      attemptId: 'w1-03',
      kind: 'writing',
      detectedErrors: [
        { code: 'PREP-DISCUSS-TRANS' },
        { code: 'PREP-DISCUSS-TRANS' },
        { code: 'MORPH-UNCOUNT-S' },
        { code: 'MORPH-UNCOUNT-S' },
        { code: 'SYN-COMMA-SPLICE' },
        { code: 'SYN-COMMA-SPLICE' },
        { code: 'COL-MAKE-DO' },
        { code: 'COL-MAKE-DO' },
      ],
    });
    store = r3.store;
    expect(store.liveBosses).toHaveLength(MAX_LIVE_BOSSES);
    expect(r3.queuedCodes).toEqual(['COL-MAKE-DO']);
    expect(store.waitQueue).toEqual(['COL-MAKE-DO']);
  });

  it('seeds Day-0 diagnostic Bosses ("Boss mồi") prioritizing most missed codes up to 5 live + queue', () => {
    const store = createInitialBossStore();
    const res = seedDiagnosticBosses(store, [
      { errorCode: 'ART-ZERO-UNCOUNT', correct: false },
      { errorCode: 'ART-ZERO-UNCOUNT', correct: false },
      { errorCode: 'TENSE-TASK1-PAST', correct: false },
      { errorCode: 'PREP-DEPEND-ON', correct: false },
      { errorCode: 'MORPH-ADV-MOD-VERB', correct: false },
      { errorCode: 'SYN-ALTHOUGH-BUT', correct: false },
      { errorCode: 'AWK-VERY-CLICHE', correct: false },
      { errorCode: 'COL-MAKE-DO', correct: true }, // correct -> ignored
    ]);
    expect(res.spawnedCodes).toHaveLength(5);
    expect(res.spawnedCodes[0]).toBe('ART-ZERO-UNCOUNT');
    expect(res.queuedCodes).toEqual(['AWK-VERY-CLICHE']);
    expect(res.store.liveBosses.every((b) => b.source === 'diagnostic_seed')).toBe(true);
  });

  it('enforces full INV-PED-05 lifecycle: active -> 3 arena rounds stunned -> relapse heals 50% -> 3 clean outputs defeated (+150 XP) & promotes queue', () => {
    let store = createInitialBossStore();

    // Fill 5 live bosses + 1 queued boss
    const seeded = seedDiagnosticBosses(store, [
      { errorCode: 'ART-ZERO-UNCOUNT', correct: false },
      { errorCode: 'TENSE-PAST-NARRATIVE', correct: false },
      { errorCode: 'PREP-DISCUSS-TRANS', correct: false },
      { errorCode: 'MORPH-UNCOUNT-S', correct: false },
      { errorCode: 'SYN-COMMA-SPLICE', correct: false },
      { errorCode: 'COL-MAKE-DO', correct: false },
    ]);
    store = seeded.store;
    expect(store.waitQueue).toEqual(['COL-MAKE-DO']);

    // 1. Beat 3 rounds in N1 Arena -> HP drops to 0, status becomes 'stunned' (NEVER 'defeated'!)
    const hit1 = applyArenaDamage(store, 'ART-ZERO-UNCOUNT', 34);
    expect(hit1.boss?.hp).toBe(66);
    expect(hit1.boss?.status).toBe('active');
    const stunned = completeArenaThreeRounds(hit1.store, 'ART-ZERO-UNCOUNT');
    store = stunned.store;
    expect(stunned.becameStunned).toBe(true);
    expect(stunned.boss?.hp).toBe(0);
    expect(stunned.boss?.status).toBe('stunned');
    expect(store.defeatedBosses).toHaveLength(0);

    // 2. Real output #1 & #2 clean for ART-ZERO-UNCOUNT -> cleanOutputStreak = 2 (still stunned!)
    const keepOther4 = [
      { code: 'TENSE-PAST-NARRATIVE' },
      { code: 'PREP-DISCUSS-TRANS' },
      { code: 'MORPH-UNCOUNT-S' },
      { code: 'SYN-COMMA-SPLICE' },
    ];
    let step = processRealOutputForBosses(store, {
      attemptId: 'out-1',
      kind: 'writing',
      detectedErrors: keepOther4,
    });
    store = step.store;
    expect(store.liveBosses.find((b) => b.code === 'ART-ZERO-UNCOUNT')?.cleanOutputStreak).toBe(1);

    step = processRealOutputForBosses(store, {
      attemptId: 'out-2',
      kind: 'speaking',
      detectedErrors: keepOther4,
    });
    store = step.store;
    expect(store.liveBosses.find((b) => b.code === 'ART-ZERO-UNCOUNT')?.cleanOutputStreak).toBe(2);
    expect(store.liveBosses.find((b) => b.code === 'ART-ZERO-UNCOUNT')?.status).toBe('stunned');

    // 3. Relapse on output #3 -> heals 50% HP (0 -> 50), status back to 'active', cleanOutputStreak reset to 0!
    step = processRealOutputForBosses(store, {
      attemptId: 'out-3',
      kind: 'writing',
      detectedErrors: [...keepOther4, { code: 'ART-ZERO-UNCOUNT', quote: 'an important advice' }],
    });
    store = step.store;
    const relapsed = store.liveBosses.find((b) => b.code === 'ART-ZERO-UNCOUNT');
    expect(step.healedCodes).toContain('ART-ZERO-UNCOUNT');
    expect(relapsed?.hp).toBe(Math.round(BOSS_MAX_HP * 0.5));
    expect(relapsed?.status).toBe('active');
    expect(relapsed?.cleanOutputStreak).toBe(0);

    // 4. Re-stun in N1, then pass 3 consecutive clean real outputs -> officially 'defeated' + 150 XP + queue promoted!
    store = completeArenaThreeRounds(store, 'ART-ZERO-UNCOUNT').store;
    store = processRealOutputForBosses(store, {
      attemptId: 'out-4',
      kind: 'writing',
      detectedErrors: keepOther4,
    }).store;
    store = processRealOutputForBosses(store, {
      attemptId: 'out-5',
      kind: 'speaking',
      detectedErrors: keepOther4,
    }).store;
    const finalStep = processRealOutputForBosses(store, {
      attemptId: 'out-6',
      kind: 'writing',
      detectedErrors: keepOther4,
    });
    store = finalStep.store;

    expect(finalStep.defeatedCodes).toEqual(['ART-ZERO-UNCOUNT']);
    expect(finalStep.masteryXpEarned).toBe(BOSS_DEFEAT_MASTERY_XP);
    expect(finalStep.promotedCodes).toEqual(['COL-MAKE-DO']);
    expect(store.defeatedBosses.some((b) => b.code === 'ART-ZERO-UNCOUNT' && b.status === 'defeated')).toBe(true);
    expect(store.liveBosses.some((b) => b.code === 'COL-MAKE-DO')).toBe(true);
    expect(store.waitQueue).toHaveLength(0);

    // Top 3 helper for grading packet injection
    const top3 = getTopActiveBosses(store, 3);
    expect(top3).toHaveLength(3);
    expect(top3[0].mascotNameVi.length).toBeGreaterThan(0);

    // Duplicate attemptId is idempotent
    const dup = processRealOutputForBosses(store, {
      attemptId: 'out-6',
      kind: 'writing',
      detectedErrors: [],
    });
    expect(dup.skippedDuplicateAttempt).toBe(true);
  });

  it('persists cleanly in db.kv["error_bosses"] and recovers safely from corrupt KV via Zod safeParse', async () => {
    tempDb = new LexiconV3DB(`BossRepoTest_${Date.now()}`);
    await tempDb.open();

    // Corrupt KV entry should never throw and safely fall back to empty initial store
    await tempDb.kv.put({ key: ERROR_BOSSES_KV_KEY, value: { broken: true, liveBosses: 'not-array' } });
    const recovered = await readBossStore(tempDb);
    expect(recovered.liveBosses).toEqual([]);
    expect(parseBossStore(null).version).toBe(1);

    // Record real output -> persisted & re-readable
    const res = await recordRealOutputInDb(
      {
        attemptId: 'db-att-1',
        kind: 'writing',
        detectedErrors: [
          { code: 'PREP-IMPACT-ON', quote: 'affect on the economy' },
          { code: 'PREP-IMPACT-ON', quote: 'affect on education' },
        ],
      },
      tempDb,
    );
    expect(res.spawnedCodes).toEqual(['PREP-IMPACT-ON']);

    const loaded = await readBossStore(tempDb);
    expect(loaded.liveBosses).toHaveLength(1);
    expect(loaded.liveBosses[0].code).toBe('PREP-IMPACT-ON');

    await writeBossStore(createInitialBossStore(), tempDb);
    expect((await readBossStore(tempDb)).liveBosses).toHaveLength(0);
  });

  it('does NOT spawn a Boss when single-hit errors occur in non-consecutive outputs', () => {
    let store = createInitialBossStore();
    store = processRealOutputForBosses(store, {
      attemptId: 'nc-1',
      kind: 'writing',
      detectedErrors: [{ code: 'ART-SUPERLATIVE' }],
    }).store;
    // Output 2 is clean -> clears singleHitHistory
    store = processRealOutputForBosses(store, {
      attemptId: 'nc-2',
      kind: 'writing',
      detectedErrors: [],
    }).store;
    // Output 3 has 1 hit again -> NOT consecutive -> must not spawn
    const res3 = processRealOutputForBosses(store, {
      attemptId: 'nc-3',
      kind: 'writing',
      detectedErrors: [{ code: 'ART-SUPERLATIVE' }],
    });
    expect(res3.spawnedCodes).toEqual([]);
    expect(res3.store.liveBosses).toHaveLength(0);
  });

  it('caps Boss HP at 100 when an already high-HP active Boss recurs in real output', () => {
    let store = createInitialBossStore();
    store = processRealOutputForBosses(store, {
      attemptId: 'cap-1',
      kind: 'writing',
      detectedErrors: [{ code: 'SYN-BECAUSE-SO' }, { code: 'SYN-BECAUSE-SO' }],
    }).store;
    store = applyArenaDamage(store, 'SYN-BECAUSE-SO', 20).store; // HP = 80
    const relapsed = processRealOutputForBosses(store, {
      attemptId: 'cap-2',
      kind: 'speaking',
      detectedErrors: [{ code: 'SYN-BECAUSE-SO' }],
    });
    expect(relapsed.store.liveBosses[0].hp).toBe(BOSS_MAX_HP);
    expect(relapsed.store.liveBosses[0].cleanOutputStreak).toBe(0);
  });
});
