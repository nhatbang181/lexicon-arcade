import type { GameId } from '../../../core/planner/today';
import type { SkillColor } from '../../../design/components/Button';

export type CharmId =
  | 'tho-ren'
  | 'khong-cau-cuu'
  | 'tai-thinh'
  | 'tham-phan'
  | 'bac-thay-chinh-ta'
  | 'cay-but-vang';

export const CHARM_IDS: readonly CharmId[] = [
  'tho-ren',
  'khong-cau-cuu',
  'tai-thinh',
  'tham-phan',
  'bac-thay-chinh-ta',
  'cay-but-vang',
] as const;

export const MAX_EQUIPPED_CHARMS = 3;
export const CHARMS_KV_KEY = 'charms';
export const FLAGS_KV_KEY = 'flags';

/** 2 Bùa mở sẵn ngay ở Cấp 1 để người mới dùng luôn (01-GAME.md §6.2). */
export const STARTER_CHARM_IDS: readonly CharmId[] = ['tho-ren', 'khong-cau-cuu'] as const;

export interface CharmDefinition {
  id: CharmId;
  titleVi: string;
  /** Đường dẫn tương đối tới asset Fluent 3D đã duyệt trong `public/assets/CREDITS.md`. */
  iconPath: string;
  skill: SkillColor;
  applicableGames: readonly GameId[];
  scopeLabelVi: string;
  unlockLevel: number;
  unlockBadgeIds: readonly string[];
  unlockHintVi: string;
  effectShortVi: string;
  descriptionVi: string;
  pedagogyFocusVi: string;
}

export const CHARM_CATALOG: readonly CharmDefinition[] = [
  {
    id: 'tho-ren',
    titleVi: 'Thợ Rèn Học Thuật',
    iconPath: 'assets/icons/fluent/games/v2.webp',
    skill: 'writing',
    applicableGames: ['v2', 'w2'],
    scopeLabelVi: 'V2 · W2',
    unlockLevel: 1,
    unlockBadgeIds: [],
    unlockHintVi: 'Mở sẵn từ Cấp 1',
    effectShortVi: '+50% XP lượt tự gõ đúng ngay lần đầu',
    descriptionVi:
      'V2 hoặc W2 gõ cụm từ hay câu sản xuất đúng ngay lần đầu không dùng gợi ý → +50% XP lượt đó (×1,5).',
    pedagogyFocusVi: 'Tự sản xuất ngôn ngữ',
  },
  {
    id: 'khong-cau-cuu',
    titleVi: 'Tự Lực Cánh Sinh',
    iconPath: 'assets/icons/fluent/ui/shield.webp',
    skill: 'info',
    applicableGames: ['v1', 'v2', 'v3', 'r1', 'r2', 'l1', 'l2', 'w1', 'w2'],
    scopeLabelVi: '9 chế độ',
    unlockLevel: 1,
    unlockBadgeIds: [],
    unlockHintVi: 'Mở sẵn từ Cấp 1',
    effectShortVi: '+20% XP tổng kết khi không gợi ý / bỏ qua',
    descriptionVi:
      'Hoàn thành phiên luyện bất kỳ mà không mở gợi ý hoặc bỏ qua câu → +20% XP tổng kết phiên (×1,2, làm tròn).',
    pedagogyFocusVi: 'Tự gợi nhớ chủ động',
  },
  {
    id: 'tai-thinh',
    titleVi: 'Tai Thính Nhạy Bẫy',
    iconPath: 'assets/icons/fluent/games/l1.webp',
    skill: 'listening',
    applicableGames: ['l1', 'l2'],
    scopeLabelVi: 'L1 · L2',
    unlockLevel: 2,
    unlockBadgeIds: ['trap_hunter'],
    unlockHintVi: 'Mở ở Cấp 2 hoặc huy hiệu Thợ săn bẫy nghe',
    effectShortVi: '+5 XP khi bắt đúng bẫy L1 / chép đúng lượt 1 L2',
    descriptionVi:
      'L1 gắn nhãn bẫy chính xác hoặc L2 chép đúng ngay lượt phát đầu tiên → +5 XP mỗi lượt đạt.',
    pedagogyFocusVi: 'Nghe kỹ ngay lượt đầu',
  },
  {
    id: 'tham-phan',
    titleVi: 'Thẩm Phán Sắc Bén',
    iconPath: 'assets/icons/fluent/games/r1.webp',
    skill: 'reading',
    applicableGames: ['r1', 'r2'],
    scopeLabelVi: 'R1 · R2',
    unlockLevel: 2,
    unlockBadgeIds: ['tfng_sharp'],
    unlockHintVi: 'Mở ở Cấp 2 hoặc huy hiệu Thẩm phán TFNG',
    effectShortVi: '+15 XP khi 3 dấu CHUẨN liền R1 hoặc ≥ 80% R2',
    descriptionVi:
      'R1 đóng dấu "CHUẨN" 3 lần liên tiếp hoặc R2 ghép đúng từ 80% số đoạn trở lên → +15 XP.',
    pedagogyFocusVi: 'Đọc bằng chứng chính xác',
  },
  {
    id: 'bac-thay-chinh-ta',
    titleVi: 'Bậc Thầy Từ Vựng',
    iconPath: 'assets/icons/fluent/badges/cards-1000.webp',
    skill: 'vocab',
    applicableGames: ['v1', 'v3'],
    scopeLabelVi: 'V1 · V3',
    unlockLevel: 3,
    unlockBadgeIds: ['vocab_100_mature', 'rare_hunter'],
    unlockHintVi: 'Mở ở Cấp 3 hoặc đạt chuỗi 5 đúng liên tiếp V1/V3',
    effectShortVi: '+10 XP khi V1 nghe-gõ 5 liền hoặc V3 cược Chắc đúng',
    descriptionVi:
      'V1 thẻ nghe-gõ chính tả đúng 5 câu liên tiếp hoặc V3 đặt cược "Chắc" đúng → +10 XP.',
    pedagogyFocusVi: 'Chính tả & tự tin nhận diện',
  },
  {
    id: 'cay-but-vang',
    titleVi: 'Cây Bút Vững Vàng',
    iconPath: 'assets/icons/fluent/games/w1.webp',
    skill: 'writing',
    applicableGames: ['w1'],
    scopeLabelVi: 'W1',
    unlockLevel: 3,
    unlockBadgeIds: ['essay_reviser', 'first-essay'],
    unlockHintVi: 'Mở ở Cấp 3 hoặc huy hiệu Bài luận đầu tiên',
    effectShortVi: '+20 XP khi W1 đạt đủ 3/3 ngôi sao mục tiêu nhỏ',
    descriptionVi:
      'W1 hoàn thành bài viết đạt trọn 3/3 ngôi sao mục tiêu nhỏ (không sáo rỗng, đủ cụm học thuật, đủ từ đúng giờ) → +20 XP.',
    pedagogyFocusVi: 'Kỷ luật viết học thuật',
  },
] as const;

export const CHARM_BY_ID: Readonly<Record<CharmId, CharmDefinition>> = Object.fromEntries(
  CHARM_CATALOG.map((c) => [c.id, c]),
) as Record<CharmId, CharmDefinition>;

export function getCharmById(id: CharmId): CharmDefinition {
  return CHARM_BY_ID[id];
}

export function isCharmApplicableToGame(charmId: CharmId, gameId: GameId): boolean {
  return CHARM_BY_ID[charmId].applicableGames.includes(gameId);
}
