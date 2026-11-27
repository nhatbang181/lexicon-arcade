import type { IeltsSkill } from '../../band/estimator';
import type {
  FullBandGateEvaluation,
  ProductiveGateAttempt,
} from '../../band/bandGate';
import { computeCalibratedBandRange } from '../../grading/calibration';
import { db as defaultDb, type BandSnapshotRecord, type LexiconV3DB } from '../db';

export interface BandRepoAddOptions {
  /** Explicit calibrated W/S BandGate evidence (INV-PED-02). */
  productiveGate?: Omit<ProductiveGateAttempt, 'skill' | 'ts' | 'attemptId'> & {
    attemptId?: string;
  };
  /** Skip automatic BandGate sync (e.g. placement or synthetic fixtures). */
  skipBandGateSync?: boolean;
}

export const bandRepo = {
  async add(
    snapshot: Omit<BandSnapshotRecord, 'id'>,
    database: LexiconV3DB = defaultDb,
    options: BandRepoAddOptions = {},
  ): Promise<number> {
    const id = (await database.bandSnapshots.add(snapshot)) ?? 0;

    if (
      !options.skipBandGateSync &&
      (snapshot.skill === 'W' || snapshot.skill === 'S') &&
      snapshot.mode !== 'placement'
    ) {
      const gateMeta = options.productiveGate;
      let lowerBound = gateMeta?.lowerBound;
      let upperBound = gateMeta?.upperBound;
      if (
        (lowerBound === undefined || upperBound === undefined) &&
        typeof snapshot.band === 'number' &&
        Number.isFinite(snapshot.band)
      ) {
        const range = computeCalibratedBandRange(snapshot.band);
        lowerBound = range.lowerBound;
        upperBound = range.upperBound;
      }

      if (lowerBound !== undefined && upperBound !== undefined) {
        try {
          const { recordProductiveGateAttemptInDb } = await import('../../band/bandGate');
          await recordProductiveGateAttemptInDb(
            {
              attemptId: gateMeta?.attemptId ?? `band-${snapshot.skill}-${id || snapshot.ts}`,
              skill: snapshot.skill,
              ts: snapshot.ts,
              lowerBound,
              upperBound,
              errorFreeSentenceRate: gateMeta?.errorFreeSentenceRate,
              midClausePausesPerMin: gateMeta?.midClausePausesPerMin,
              baselineMidClausePausesPerMin: gateMeta?.baselineMidClausePausesPerMin,
            },
            database,
            snapshot.ts,
          );
        } catch {
          // Keep snapshot persistence resilient in restricted environments
        }
      }
    }

    return id;
  },

  async addProductiveWithGate(
    snapshot: Omit<BandSnapshotRecord, 'id'> & { skill: 'W' | 'S' },
    gate: Omit<ProductiveGateAttempt, 'skill' | 'ts'>,
    database: LexiconV3DB = defaultDb,
  ): Promise<{ id: number; gateEvaluation: FullBandGateEvaluation }> {
    const id = await bandRepo.add(snapshot, database, { skipBandGateSync: true });
    const { recordProductiveGateAttemptInDb } = await import('../../band/bandGate');
    const gateEvaluation = await recordProductiveGateAttemptInDb(
      {
        ...gate,
        skill: snapshot.skill,
        ts: snapshot.ts,
      },
      database,
      snapshot.ts,
    );
    return { id, gateEvaluation };
  },

  async list(
    options: { skill?: IeltsSkill; limit?: number } = {},
    database: LexiconV3DB = defaultDb,
  ): Promise<BandSnapshotRecord[]> {
    const { skill, limit } = options;
    const rows = skill
      ? await database.bandSnapshots.where('skill').equals(skill).toArray()
      : await database.bandSnapshots.toArray();
    rows.sort((a, b) => b.ts - a.ts);
    return limit !== undefined ? rows.slice(0, limit) : rows;
  },

  async getLatest(
    skill: IeltsSkill,
    database: LexiconV3DB = defaultDb,
  ): Promise<BandSnapshotRecord | undefined> {
    const rows = await bandRepo.list({ skill, limit: 1 }, database);
    return rows[0];
  },
};
