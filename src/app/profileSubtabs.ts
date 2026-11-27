/**
 * Hằng dùng chung cho thanh subtab dưới nhánh Hồ sơ (BV-18).
 * Được chia sẻ giữa StatsScreen, VocabStudioScreen, PlaceholderScreens (/library) và PortfolioScreen.
 */
export interface ProfileSubtab {
  readonly path: '/stats' | '/vocab' | '/library' | '/portfolio';
  readonly label: string;
}

export const PROFILE_SUBTABS: readonly ProfileSubtab[] = [
  { path: '/stats', label: 'Thống kê & Cổng Band' },
  { path: '/vocab', label: 'Sổ từ' },
  { path: '/library', label: 'Hồ sơ Boss & Sổ Độ Bền' },
  { path: '/portfolio', label: 'Hồ sơ Viết & Nói' },
] as const;
