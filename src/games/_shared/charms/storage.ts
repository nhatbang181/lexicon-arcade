import { xpToLevel } from '../../../core/gamification/xp';
import { db as defaultDb, type LexiconV3DB } from '../../../core/storage/db';
import { CHARMS_KV_KEY, FLAGS_KV_KEY, type CharmId } from './catalog';
import {
  computeUnlockedCharms,
  parseCharmState,
  parseCharmsEnabledFlag,
  toggleEquipCharm,
  type CharmState,
  type ToggleCharmReason,
} from './engine';

export const CHARMS_CHANGED_EVENT = 'lexicon:charms-changed';

function emitCharmsChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CHARMS_CHANGED_EVENT));
  }
}

export async function readCharmsEnabled(database: LexiconV3DB = defaultDb): Promise<boolean> {
  try {
    const row = await database.kv.get(FLAGS_KV_KEY);
    return parseCharmsEnabledFlag(row?.value);
  } catch {
    return true;
  }
}

export async function writeCharmsEnabled(
  enabled: boolean,
  database: LexiconV3DB = defaultDb,
): Promise<boolean> {
  const existing = await database.kv.get(FLAGS_KV_KEY);
  const baseObj =
    existing?.value && typeof existing.value === 'object' && !Array.isArray(existing.value)
      ? (existing.value as Record<string, unknown>)
      : {};
  await database.kv.put({
    key: FLAGS_KV_KEY,
    value: { ...baseObj, charmsEnabled: Boolean(enabled) },
  });
  emitCharmsChanged();
  return Boolean(enabled);
}

export async function readRawCharmState(database: LexiconV3DB = defaultDb): Promise<CharmState> {
  try {
    const row = await database.kv.get(CHARMS_KV_KEY);
    return parseCharmState(row?.value);
  } catch {
    return parseCharmState(undefined);
  }
}

export async function writeCharmState(
  state: CharmState,
  database: LexiconV3DB = defaultDb,
): Promise<CharmState> {
  const clean = parseCharmState(state);
  await database.kv.put({ key: CHARMS_KV_KEY, value: clean });
  emitCharmsChanged();
  return clean;
}

export interface SyncCharmUnlockOptions {
  level?: number;
  badges?: readonly string[];
  v1v3BestStreak?: number;
  essaysCount?: number;
}

/**
 * Đọc trạng thái Bùa từ `db.kv['charms']`, đồng thời tự động mở khoá Bùa mới
 * nếu người học đã đạt Cấp độ / Huy hiệu / chuỗi V1-V3 / bài viết W1.
 */
export async function syncCharmUnlocks(
  options: SyncCharmUnlockOptions = {},
  database: LexiconV3DB = defaultDb,
): Promise<{ state: CharmState; newlyUnlocked: CharmId[]; playerLevel: number }> {
  const [rawRow, profile, essaysCountDb] = await Promise.all([
    database.kv.get(CHARMS_KV_KEY).catch(() => undefined),
    database.profile.get('me').catch(() => undefined),
    options.essaysCount !== undefined
      ? Promise.resolve(options.essaysCount)
      : database.essays.count().catch(() => 0),
  ]);

  const current = parseCharmState(rawRow?.value);
  const playerLevel = options.level ?? xpToLevel(profile?.xp ?? 0).level;
  const badges = options.badges ?? profile?.badges ?? [];

  const nextUnlocked = computeUnlockedCharms({
    level: playerLevel,
    badges,
    existingUnlocked: current.unlockedIds,
    v1v3BestStreak: options.v1v3BestStreak,
    essaysCount: essaysCountDb,
  });

  const prevSet = new Set(current.unlockedIds);
  const newlyUnlocked = nextUnlocked.filter((id) => !prevSet.has(id));
  const nextState: CharmState = {
    equippedIds: current.equippedIds,
    unlockedIds: nextUnlocked,
  };

  if (newlyUnlocked.length > 0) {
    await writeCharmState(nextState, database);
  }

  return { state: nextState, newlyUnlocked, playerLevel };
}

export async function toggleCharmEquipped(
  charmId: CharmId,
  database: LexiconV3DB = defaultDb,
): Promise<{ state: CharmState; changed: boolean; reason: ToggleCharmReason }> {
  const { state: synced } = await syncCharmUnlocks({}, database);
  const res = toggleEquipCharm(synced, charmId);
  if (res.changed) {
    await writeCharmState(res.state, database);
  }
  return res;
}
