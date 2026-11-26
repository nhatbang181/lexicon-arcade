import { z } from 'zod';
import { BADGE_DEFINITIONS, type BadgeDefinition } from './badges';
import { xpToLevel } from './xp';

export const GAMIFICATION_MILESTONES_KV_KEY = 'gamification.milestones';

export const MilestoneCursorSchema = z.object({
  lastSeenLevel: z.number().int().min(1),
  lastSeenBadges: z.array(z.string()),
});

export interface MilestoneCursor {
  lastSeenLevel: number;
  lastSeenBadges: string[];
}

export interface MilestoneProfileSnapshot {
  xp: number;
  badges: readonly string[];
}

export interface MilestoneTransition {
  levelUp: { from: number; to: number } | null;
  newBadges: BadgeDefinition[];
  nextCursor: MilestoneCursor;
}

const BADGE_BY_ID = new Map<string, BadgeDefinition>(
  BADGE_DEFINITIONS.map((b) => [b.id, b]),
);

export function parseMilestoneCursor(raw: unknown): MilestoneCursor | null {
  if (raw === undefined || raw === null) return null;
  const parsed = MilestoneCursorSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    lastSeenLevel: parsed.data.lastSeenLevel,
    lastSeenBadges: Array.from(new Set(parsed.data.lastSeenBadges)),
  };
}

export function createBaselineCursor(profile: MilestoneProfileSnapshot): MilestoneCursor {
  return {
    lastSeenLevel: xpToLevel(profile.xp).level,
    lastSeenBadges: Array.from(new Set(profile.badges)),
  };
}

/**
 * So sánh hồ sơ hiện tại với con trỏ mốc đã ăn mừng (`kv['gamification.milestones']`).
 * Nếu chưa từng lưu con trỏ (`cursor === null`):
 * - Nếu `baselineWhenMissing === 'profile'`, chỉ tạo mốc nền hiện tại (không ăn mừng lại lịch sử cũ).
 * - Nếu `baselineWhenMissing === 'fresh'`, coi như xuất phát từ Cấp 1 và 0 huy hiệu (phù hợp ngay sau phiên đầu).
 */
export function detectMilestoneTransitions(
  profile: MilestoneProfileSnapshot,
  cursor: MilestoneCursor | null,
  baselineWhenMissing: 'profile' | 'fresh' = 'fresh',
): MilestoneTransition {
  const currentLevel = xpToLevel(profile.xp).level;
  const currentBadges = Array.from(new Set(profile.badges));

  if (cursor === null && baselineWhenMissing === 'profile') {
    return {
      levelUp: null,
      newBadges: [],
      nextCursor: {
        lastSeenLevel: currentLevel,
        lastSeenBadges: currentBadges,
      },
    };
  }

  const prevLevel = cursor?.lastSeenLevel ?? 1;
  const seenBadges = new Set(cursor?.lastSeenBadges ?? []);

  const levelUp =
    currentLevel > prevLevel ? { from: prevLevel, to: currentLevel } : null;

  const newBadges: BadgeDefinition[] = [];
  for (const id of currentBadges) {
    if (seenBadges.has(id)) continue;
    const def = BADGE_BY_ID.get(id);
    if (def) {
      newBadges.push(def);
    } else {
      newBadges.push({
        id,
        titleVi: id,
        descriptionVi: 'Đã mở khoá huy hiệu mới.',
        category: 'habit',
        check: () => true,
      });
    }
  }

  return {
    levelUp,
    newBadges,
    nextCursor: {
      lastSeenLevel: Math.max(prevLevel, currentLevel),
      lastSeenBadges: Array.from(new Set([...seenBadges, ...currentBadges])),
    },
  };
}
