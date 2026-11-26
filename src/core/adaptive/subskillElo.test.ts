import { afterEach, describe, expect, it } from 'vitest';
import { LexiconV3DB } from '../storage/db';
import {
  DEFAULT_SUBSKILL_ELO,
  bandToElo,
  createInitialSubskillEloStore,
  eloToEquivalentBand,
  getWeakestLrSubskills,
  levelToItemElo,
  readSubskillEloStore,
  updateSubskillElo,
  writeSubskillEloStore,
} from './subskillElo';

let tempDb: LexiconV3DB | null = null;

afterEach(async () => {
  if (tempDb) {
    await tempDb.delete();
    tempDb = null;
  }
});

describe('src/core/adaptive/subskillElo', () => {
  it('maps IELTS band <-> Elo cleanly and scales Elo gain by item difficulty', () => {
    expect(bandToElo(6.0)).toBe(1400);
    expect(bandToElo(8.0)).toBe(1800);
    expect(eloToEquivalentBand(1400)).toBe(6.0);
    expect(eloToEquivalentBand(1700)).toBe(7.5);
    expect(levelToItemElo(5)).toBe(1400);

    const init = createInitialSubskillEloStore();
    const easyWin = updateSubskillElo(init, {
      subskill: 'R_TFNG',
      correct: true,
      itemElo: 1200,
    });
    const hardWin = updateSubskillElo(init, {
      subskill: 'R_TFNG',
      correct: true,
      itemElo: 1700,
    });
    expect(hardWin.delta).toBeGreaterThan(easyWin.delta);
    expect(hardWin.nextElo).toBeGreaterThan(DEFAULT_SUBSKILL_ELO);
  });

  it('never alters Elo on Safe Redo / retry and ranks weakest L/R subskills accurately', () => {
    let store = createInitialSubskillEloStore();
    const loss = updateSubskillElo(store, {
      subskill: 'R_HEADINGS',
      correct: false,
      itemElo: 1400,
    });
    store = loss.store;
    expect(loss.delta).toBeLessThan(0);

    const retry = updateSubskillElo(store, {
      subskill: 'R_HEADINGS',
      correct: true,
      itemElo: 1800,
      isRetry: true,
    });
    expect(retry.skippedRetry).toBe(true);
    expect(retry.delta).toBe(0);
    expect(retry.nextElo).toBe(loss.nextElo);

    const weakestR = getWeakestLrSubskills(store, 'R_', 2);
    expect(weakestR[0].subskill).toBe('R_HEADINGS');
  });

  it('persists subskill Elo store in db.kv["subskill_elo"]', async () => {
    tempDb = new LexiconV3DB(`SubskillEloTest_${Date.now()}`);
    await tempDb.open();

    const updated = updateSubskillElo(createInitialSubskillEloStore(), {
      subskill: 'L_MAP_LABEL',
      correct: true,
      itemElo: 1500,
    });
    await writeSubskillEloStore(updated.store, tempDb);

    const loaded = await readSubskillEloStore(tempDb);
    expect(loaded.ratings.L_MAP_LABEL.elo).toBe(updated.nextElo);
    expect(loaded.ratings.L_MAP_LABEL.attempts).toBe(1);
  });
});
