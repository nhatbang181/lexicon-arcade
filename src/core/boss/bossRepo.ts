import { db as defaultDb, type LexiconV3DB } from '../storage/db';
import {
  applyArenaDamage,
  BOSS_ARENA_ROUND_DAMAGE,
  completeArenaThreeRounds,
  ERROR_BOSSES_KV_KEY,
  getTopActiveBosses,
  parseBossStore,
  processRealOutputForBosses,
  seedDiagnosticBosses,
  type ActiveBossSummary,
  type ArenaHitResult,
  type DiagnosticAnswerInput,
  type DiagnosticSeedResult,
  type ErrorBossStore,
  type RealOutputBossInput,
  type RealOutputBossTransition,
} from './engine';

// ---------------------------------------------------------------------------
// KV Persistence for N1 Error Bosses (`db.kv['error_bosses']` + Zod safeParse)
// Does NOT modify `src/core/storage/db.ts`.
// ---------------------------------------------------------------------------

export const BOSS_STORE_CHANGED_EVENT = 'lexicon:error-bosses-changed';

function emitBossStoreChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(BOSS_STORE_CHANGED_EVENT));
  }
}

export async function readBossStore(
  database: LexiconV3DB = defaultDb,
): Promise<ErrorBossStore> {
  try {
    const row = await database.kv.get(ERROR_BOSSES_KV_KEY);
    return parseBossStore(row?.value);
  } catch {
    return parseBossStore(undefined);
  }
}

export async function writeBossStore(
  store: ErrorBossStore,
  database: LexiconV3DB = defaultDb,
): Promise<ErrorBossStore> {
  const clean = parseBossStore(store);
  await database.kv.put({ key: ERROR_BOSSES_KV_KEY, value: clean });
  emitBossStoreChanged();
  return clean;
}

export async function seedDiagnosticBossesInDb(
  answers: readonly DiagnosticAnswerInput[],
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<DiagnosticSeedResult> {
  const current = await readBossStore(database);
  const res = seedDiagnosticBosses(current, answers, now);
  if (res.spawnedCodes.length > 0 || res.queuedCodes.length > 0) {
    res.store = await writeBossStore(res.store, database);
  }
  return res;
}

export async function applyArenaDamageInDb(
  code: string,
  damage: number = BOSS_ARENA_ROUND_DAMAGE,
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<ArenaHitResult> {
  const current = await readBossStore(database);
  const res = applyArenaDamage(current, code, damage, now);
  if (res.boss) {
    res.store = await writeBossStore(res.store, database);
  }
  return res;
}

export async function completeArenaThreeRoundsInDb(
  code: string,
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<ArenaHitResult> {
  const current = await readBossStore(database);
  const res = completeArenaThreeRounds(current, code, now);
  if (res.boss) {
    res.store = await writeBossStore(res.store, database);
  }
  return res;
}

export async function recordRealOutputInDb(
  input: RealOutputBossInput,
  database: LexiconV3DB = defaultDb,
): Promise<RealOutputBossTransition> {
  const current = await readBossStore(database);
  const res = processRealOutputForBosses(current, input);
  if (!res.skippedDuplicateAttempt) {
    res.store = await writeBossStore(res.store, database);
  }
  return res;
}

export async function getTopActiveBossesFromDb(
  limit = 3,
  database: LexiconV3DB = defaultDb,
): Promise<ActiveBossSummary[]> {
  const store = await readBossStore(database);
  return getTopActiveBosses(store, limit);
}
