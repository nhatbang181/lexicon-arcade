export interface BadgeStats {
  totalSessions: number;
  streakCount: number;
  matureItemsCount: number;
  masteredItemsCount: number;
  trapsCaughtCount: number;
  essaysRevisedCount: number;
  mockExamsCompleted: number;
  rareCardsSolved: number;
  bestTfngSessionAccuracy: number; // 0..1
  estimatedOverallBand: number | null;
  /** Optional Level-Max mastery stats (20-DANH-MUC-GAME.md §4.4). */
  bossesDefeatedCount?: number;
  bandGatesPassedCount?: number;
  writingDraft2DeltaCount?: number;
}

export interface BadgeDefinition {
  id: string;
  titleVi: string;
  descriptionVi: string;
  category: 'habit' | 'vocab' | 'listening' | 'reading' | 'writing' | 'exam';
  /** True when the badge tracks a mastery milestone (D-MAX-06). */
  masteryGrounded?: boolean;
  check: (stats: BadgeStats) => boolean;
}

/**
 * 12 canonical badges (aligned with MilestoneRituals icon map),
 * upgraded to accept mastery milestones (Boss defeats, Draft 2 rewrites, Band Gates)
 * while remaining 100% backward compatible with existing profile stats.
 */
export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    id: 'first_step',
    titleVi: 'Khởi hành',
    descriptionVi: 'Hoàn thành phiên học đầu tiên.',
    category: 'habit',
    masteryGrounded: false,
    check: (s) => s.totalSessions >= 1,
  },
  {
    id: 'streak_7',
    titleVi: 'Nhịp 7 ngày',
    descriptionVi: 'Duy trì chuỗi học 7 ngày liên tiếp (có hỗ trợ ngày nghỉ kế hoạch).',
    category: 'habit',
    masteryGrounded: false,
    check: (s) => s.streakCount >= 7,
  },
  {
    id: 'streak_30',
    titleVi: 'Thói quen bền bỉ',
    descriptionVi: 'Duy trì chuỗi học 30 ngày liên tiếp.',
    category: 'habit',
    masteryGrounded: false,
    check: (s) => s.streakCount >= 30,
  },
  {
    id: 'vocab_100_mature',
    titleVi: '100 từ chắc gốc',
    descriptionVi: 'Đưa 100 thẻ từ lên mức Vững (nhớ bền trên 21 ngày).',
    category: 'vocab',
    masteryGrounded: true,
    check: (s) => s.matureItemsCount >= 100 || s.masteredItemsCount >= 100,
  },
  {
    id: 'vocab_600_mature',
    titleVi: 'Nền tảng 600 từ',
    descriptionVi: 'Đạt 600 thẻ từ mức Vững — hoàn thành cột mốc nền tảng học thuật.',
    category: 'vocab',
    masteryGrounded: true,
    check: (s) => s.matureItemsCount >= 600 || s.masteredItemsCount >= 600,
  },
  {
    id: 'rare_hunter',
    titleVi: 'Săn thẻ hiếm',
    descriptionVi: 'Giải đúng 5 thẻ hiếm ở mức Thuần thục hoặc hạ gục 1 Boss lỗi N1.',
    category: 'vocab',
    masteryGrounded: true,
    check: (s) => s.rareCardsSolved >= 5 || (s.bossesDefeatedCount ?? 0) >= 1,
  },
  {
    id: 'trap_hunter',
    titleVi: 'Thợ săn bẫy nghe',
    descriptionVi: 'Bắt trúng 20 bẫy Listening (tự sửa lời, thông tin gây nhiễu…).',
    category: 'listening',
    masteryGrounded: true,
    check: (s) => s.trapsCaughtCount >= 20,
  },
  {
    id: 'tfng_sharp',
    titleVi: 'Thẩm phán TFNG',
    descriptionVi: 'Đạt độ chính xác ≥ 90% trong một phiên TFNG Judge.',
    category: 'reading',
    masteryGrounded: true,
    check: (s) => s.bestTfngSessionAccuracy >= 0.9,
  },
  {
    id: 'essay_reviser',
    titleVi: 'Sửa bài lên band',
    descriptionVi: 'Hoàn thành vòng sửa bài Draft 2 Writing sau khi nhận góp ý.',
    category: 'writing',
    masteryGrounded: true,
    check: (s) => s.essaysRevisedCount >= 1 || (s.writingDraft2DeltaCount ?? 0) >= 1,
  },
  {
    id: 'first_mock',
    titleVi: 'Phòng thi thật',
    descriptionVi: 'Hoàn thành bài thi thử đầu tiên ở Exam Room (X1) hoặc vượt Cổng Band đầu tiên.',
    category: 'exam',
    masteryGrounded: true,
    check: (s) => s.mockExamsCompleted >= 1 || (s.bandGatesPassedCount ?? 0) >= 1,
  },
  {
    id: 'band_7_0',
    titleVi: 'Cột mốc 7.0',
    descriptionVi: 'Band ước lượng Overall đạt từ 7.0 trở lên.',
    category: 'exam',
    masteryGrounded: true,
    check: (s) => s.estimatedOverallBand !== null && s.estimatedOverallBand >= 7.0,
  },
  {
    id: 'band_8_0',
    titleVi: 'Đích đến 8.0',
    descriptionVi: 'Band ước lượng Overall chạm mốc 8.0 Academic.',
    category: 'exam',
    masteryGrounded: true,
    check: (s) => s.estimatedOverallBand !== null && s.estimatedOverallBand >= 8.0,
  },
];

/**
 * Evaluate which badges are newly earned given current stats and already unlocked badge IDs.
 */
export function evaluateNewBadges(
  stats: BadgeStats,
  alreadyUnlockedIds: readonly string[],
): BadgeDefinition[] {
  const unlocked = new Set(alreadyUnlockedIds);
  return BADGE_DEFINITIONS.filter((b) => !unlocked.has(b.id) && b.check(stats));
}
