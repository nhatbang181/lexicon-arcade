import { describe, expect, it } from 'vitest';
import {
  createBaselineCursor,
  detectMilestoneTransitions,
  parseMilestoneCursor,
} from './milestones';

describe('src/core/gamification/milestones', () => {
  it('phát hiện lên cấp và huy hiệu mới từ con trỏ trước đó', () => {
    const cursor = createBaselineCursor({ xp: 85, badges: [] });
    expect(cursor).toEqual({ lastSeenLevel: 1, lastSeenBadges: [] });

    const transition = detectMilestoneTransitions(
      { xp: 130, badges: ['first_step'] },
      cursor,
    );
    expect(transition.levelUp).toEqual({ from: 1, to: 2 });
    expect(transition.newBadges.map((b) => b.id)).toEqual(['first_step']);
    expect(transition.nextCursor).toEqual({
      lastSeenLevel: 2,
      lastSeenBadges: ['first_step'],
    });

    // Kiểm tra lại với nextCursor -> không lặp lại thông báo
    const repeat = detectMilestoneTransitions(
      { xp: 130, badges: ['first_step'] },
      transition.nextCursor,
    );
    expect(repeat.levelUp).toBeNull();
    expect(repeat.newBadges).toEqual([]);
  });

  it('phục hồi an toàn trước dữ liệu kv hỏng bằng Zod safeParse', () => {
    expect(parseMilestoneCursor(undefined)).toBeNull();
    expect(parseMilestoneCursor({ lastSeenLevel: 0, lastSeenBadges: [] })).toBeNull();
    expect(parseMilestoneCursor({ lastSeenLevel: '2', lastSeenBadges: 'bad' })).toBeNull();
    expect(
      parseMilestoneCursor({ lastSeenLevel: 2, lastSeenBadges: ['first_step', 'first_step'] }),
    ).toEqual({
      lastSeenLevel: 2,
      lastSeenBadges: ['first_step'],
    });
  });
});
