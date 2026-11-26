import { z } from 'zod';
import type { GameId } from '../../../core/planner/today';
import {
  CHARM_BY_ID,
  CHARM_CATALOG,
  MAX_EQUIPPED_CHARMS,
  STARTER_CHARM_IDS,
  type CharmId,
} from './catalog';

export const CharmIdSchema = z.enum([
  'tho-ren',
  'khong-cau-cuu',
  'tai-thinh',
  'tham-phan',
  'bac-thay-chinh-ta',
  'cay-but-vang',
]);

export const CharmStateSchema = z.object({
  equippedIds: z.array(CharmIdSchema),
  unlockedIds: z.array(CharmIdSchema),
});

export const FeatureFlagsSchema = z.object({
  charmsEnabled: z.boolean().optional(),
});

export interface CharmState {
  equippedIds: CharmId[];
  unlockedIds: CharmId[];
}

export interface CharmContextGate {
  gameId: GameId;
  examMode?: boolean;
  isRetry?: boolean;
  charmsEnabled: boolean;
  equippedIds: readonly CharmId[];
}

export interface TriggeredCharmBonus {
  charmId: CharmId;
  titleVi: string;
  bonusXp: number;
  reasonVi: string;
}

export interface CharmEvaluationResult {
  bonusXp: number;
  triggered: TriggeredCharmBonus[];
}

export interface TurnCharmInput {
  /** Luật cứng PP-C2: câu sai luôn 0 XP Bùa. */
  correct: boolean;
  /** XP gốc của lượt vừa làm (dùng cho `tho-ren` +50%). */
  baseTurnXp?: number;
  /** V2 / W2 gõ cụm từ hoặc câu sản xuất đúng ngay lần đầu không dùng gợi ý. */
  firstAttemptProductionNoHint?: boolean;
  /** L1 gắn nhãn bẫy đúng. */
  l1TrapLabeledCorrect?: boolean;
  /** L2 chép đúng ngay lượt phát đầu. */
  l2FirstPlayCorrect?: boolean;
  /** R1 vừa chạm mốc 3 dấu "CHUẨN" liên tiếp (3, 6, 9...). */
  r1PerfectStreakHit?: boolean;
  /** V1 listen_spell vừa chạm mốc đúng 5 câu liên tiếp (5, 10...). */
  v1ListenSpellStreakHit?: boolean;
  /** V3 đặt cược "Chắc" và trả lời đúng. */
  v3SureBetCorrect?: boolean;
}

export interface SessionCharmMetrics {
  /** Tổng XP phiên trước khi cộng Bùa (0 nếu Exam / Retry / không đạt yêu cầu). */
  baseSessionXp: number;
  /** Phải có ít nhất 1 hành động học đúng mới được cộng Bùa (PP-C2). */
  hasValidCorrectWork: boolean;
  /** Không mở gợi ý hay bỏ qua câu suốt phiên (`khong-cau-cuu`). */
  noHintsOrSkips?: boolean;
  /** Tổng XP gốc của các lượt gõ/sản xuất đúng lần đầu không gợi ý ở V2 / W2 (`tho-ren`). */
  firstAttemptProductionXp?: number;
  /** Số lượt L1 bắt nhãn bẫy đúng hoặc L2 chép đúng ở lượt phát đầu (`tai-thinh`, +5 XP/lượt). */
  sharpEarHits?: number;
  /** Số lần đạt 3 "CHUẨN" liền R1 hoặc 1 khi R2 đạt ≥ 80% đoạn đúng (`tham-phan`, +15 XP/lần). */
  sharpJudgeTriggers?: number;
  /** Số lần V1 listen_spell 5 liền hoặc số lượt V3 cược "Chắc" đúng (`bac-thay-chinh-ta`, +10 XP/lần). */
  vocabMasterTriggers?: number;
  /** W1 đạt đủ 3/3 ngôi sao mục tiêu nhỏ (`cay-but-vang`, +20 XP). */
  w1AllThreeStars?: boolean;
}

export function createDefaultCharmState(): CharmState {
  return {
    equippedIds: [...STARTER_CHARM_IDS],
    unlockedIds: [...STARTER_CHARM_IDS],
  };
}

function dedupeCharmIds(ids: readonly CharmId[]): CharmId[] {
  const seen = new Set<CharmId>();
  const out: CharmId[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Đọc & chuẩn hoá trạng thái Bùa từ `db.kv['charms']` bằng `zod.safeParse` (SR-34).
 * Luôn đảm bảo 2 Bùa khởi đầu mở khoá, chỉ đeo Bùa đã mở, và trần cứng tối đa 3 Bùa.
 */
export function parseCharmState(raw: unknown): CharmState {
  if (raw === undefined || raw === null) {
    return createDefaultCharmState();
  }
  const parsed = CharmStateSchema.safeParse(raw);
  if (!parsed.success) {
    return createDefaultCharmState();
  }
  const unlockedIds = dedupeCharmIds([...STARTER_CHARM_IDS, ...parsed.data.unlockedIds]);
  const unlockedSet = new Set<CharmId>(unlockedIds);
  const equippedIds = dedupeCharmIds(parsed.data.equippedIds)
    .filter((id) => unlockedSet.has(id))
    .slice(0, MAX_EQUIPPED_CHARMS);
  return { equippedIds, unlockedIds };
}

/** Đọc cờ tính năng cục bộ `PB-16` từ `db.kv['flags']` (mặc định `true`). */
export function parseCharmsEnabledFlag(raw: unknown): boolean {
  if (raw === undefined || raw === null) return true;
  const parsed = FeatureFlagsSchema.safeParse(raw);
  if (!parsed.success) return true;
  return parsed.data.charmsEnabled !== false;
}

export interface CharmUnlockContext {
  level: number;
  badges: readonly string[];
  existingUnlocked?: readonly CharmId[];
  v1v3BestStreak?: number;
  essaysCount?: number;
}

/**
 * Tính danh sách Bùa được mở khoá theo Cấp độ người chơi, Huy hiệu `badges.ts`,
 * chuỗi đúng V1/V3 (≥ 5) hoặc bài viết W1 đầu tiên. Không bao giờ thu hồi Bùa đã mở.
 */
export function computeUnlockedCharms(ctx: CharmUnlockContext): CharmId[] {
  const badgeSet = new Set(ctx.badges);
  const unlocked: CharmId[] = [...STARTER_CHARM_IDS, ...(ctx.existingUnlocked ?? [])];

  for (const charm of CHARM_CATALOG) {
    const byLevel = ctx.level >= charm.unlockLevel;
    const byBadge = charm.unlockBadgeIds.some((bid) => badgeSet.has(bid));
    const byV1V3Streak = charm.id === 'bac-thay-chinh-ta' && (ctx.v1v3BestStreak ?? 0) >= 5;
    const byFirstEssay = charm.id === 'cay-but-vang' && (ctx.essaysCount ?? 0) >= 1;

    if (byLevel || byBadge || byV1V3Streak || byFirstEssay) {
      unlocked.push(charm.id);
    }
  }

  return dedupeCharmIds(unlocked);
}

/** Tìm các Bùa mới được mở khi người học lên từ `prevLevel` sang `nextLevel`. */
export function getCharmsUnlockedBetweenLevels(
  prevLevel: number,
  nextLevel: number,
): CharmId[] {
  if (nextLevel <= prevLevel) return [];
  return CHARM_CATALOG.filter(
    (c) => c.unlockLevel > prevLevel && c.unlockLevel <= nextLevel,
  ).map((c) => c.id);
}

export type ToggleCharmReason = 'equipped' | 'unequipped' | 'locked' | 'max_equipped';

export function toggleEquipCharm(
  state: CharmState,
  charmId: CharmId,
): { state: CharmState; changed: boolean; reason: ToggleCharmReason } {
  const normalized = parseCharmState(state);
  if (!normalized.unlockedIds.includes(charmId)) {
    return { state: normalized, changed: false, reason: 'locked' };
  }
  if (normalized.equippedIds.includes(charmId)) {
    return {
      state: {
        ...normalized,
        equippedIds: normalized.equippedIds.filter((id) => id !== charmId),
      },
      changed: true,
      reason: 'unequipped',
    };
  }
  if (normalized.equippedIds.length >= MAX_EQUIPPED_CHARMS) {
    return { state: normalized, changed: false, reason: 'max_equipped' };
  }
  return {
    state: {
      ...normalized,
      equippedIds: [...normalized.equippedIds, charmId],
    },
    changed: true,
    reason: 'equipped',
  };
}

function isGateActive(gate: CharmContextGate): boolean {
  if (gate.examMode) return false;
  if (gate.isRetry) return false;
  if (!gate.charmsEnabled) return false;
  return gate.equippedIds.length > 0;
}

/**
 * Đánh giá thưởng Bùa ngay trong một lượt trả lời (dùng để hiển thị phản hồi tức thì).
 * Luật cứng: 0 XP khi Exam, Retry, tắt cờ `PB-16`, hoặc câu sai (`!turn.correct`).
 */
export function evaluateTurnCharmBonus(
  gate: CharmContextGate,
  turn: TurnCharmInput,
): CharmEvaluationResult {
  if (!isGateActive(gate) || !turn.correct) {
    return { bonusXp: 0, triggered: [] };
  }

  const equipped = new Set(gate.equippedIds.slice(0, MAX_EQUIPPED_CHARMS));
  const triggered: TriggeredCharmBonus[] = [];

  if (
    equipped.has('tho-ren') &&
    (gate.gameId === 'v2' || gate.gameId === 'w2') &&
    turn.firstAttemptProductionNoHint &&
    (turn.baseTurnXp ?? 0) > 0
  ) {
    const bonus = Math.max(1, Math.round((turn.baseTurnXp ?? 0) * 0.5));
    triggered.push({
      charmId: 'tho-ren',
      titleVi: CHARM_BY_ID['tho-ren'].titleVi,
      bonusXp: bonus,
      reasonVi: 'Gõ đúng ngay lần đầu không gợi ý (+50% XP)',
    });
  }

  if (equipped.has('tai-thinh')) {
    if (gate.gameId === 'l1' && turn.l1TrapLabeledCorrect) {
      triggered.push({
        charmId: 'tai-thinh',
        titleVi: CHARM_BY_ID['tai-thinh'].titleVi,
        bonusXp: 5,
        reasonVi: 'Gắn nhãn bẫy chính xác (+5 XP)',
      });
    } else if (gate.gameId === 'l2' && turn.l2FirstPlayCorrect) {
      triggered.push({
        charmId: 'tai-thinh',
        titleVi: CHARM_BY_ID['tai-thinh'].titleVi,
        bonusXp: 5,
        reasonVi: 'Chép đúng ngay lượt nghe đầu (+5 XP)',
      });
    }
  }

  if (equipped.has('tham-phan') && gate.gameId === 'r1' && turn.r1PerfectStreakHit) {
    triggered.push({
      charmId: 'tham-phan',
      titleVi: CHARM_BY_ID['tham-phan'].titleVi,
      bonusXp: 15,
      reasonVi: '3 phán quyết CHUẨN liên tiếp (+15 XP)',
    });
  }

  if (equipped.has('bac-thay-chinh-ta')) {
    if (gate.gameId === 'v1' && turn.v1ListenSpellStreakHit) {
      triggered.push({
        charmId: 'bac-thay-chinh-ta',
        titleVi: CHARM_BY_ID['bac-thay-chinh-ta'].titleVi,
        bonusXp: 10,
        reasonVi: 'Nghe-gõ chính tả đúng 5 liền (+10 XP)',
      });
    } else if (gate.gameId === 'v3' && turn.v3SureBetCorrect) {
      triggered.push({
        charmId: 'bac-thay-chinh-ta',
        titleVi: CHARM_BY_ID['bac-thay-chinh-ta'].titleVi,
        bonusXp: 10,
        reasonVi: 'Đặt cược "Chắc" chính xác (+10 XP)',
      });
    }
  }

  const bonusXp = triggered.reduce((sum, item) => sum + item.bonusXp, 0);
  return { bonusXp, triggered };
}

/**
 * Đánh giá thưởng Bùa cho toàn phiên (thuần khiết, bất biến — đảm bảo `RecapScreen`
 * và `attemptRepo`/`profileRepo` khớp nhau 100%).
 * Luật cứng: 0 XP khi Exam, Retry, tắt `PB-16`, hoặc không có câu/bài làm đúng.
 */
export function evaluateSessionCharmBonus(
  gate: CharmContextGate,
  metrics: SessionCharmMetrics,
): CharmEvaluationResult {
  if (
    !isGateActive(gate) ||
    !metrics.hasValidCorrectWork ||
    !Number.isFinite(metrics.baseSessionXp) ||
    metrics.baseSessionXp <= 0
  ) {
    return { bonusXp: 0, triggered: [] };
  }

  const equipped = new Set(gate.equippedIds.slice(0, MAX_EQUIPPED_CHARMS));
  const triggered: TriggeredCharmBonus[] = [];

  // 1. Thợ Rèn Học Thuật (V2 / W2): +50% XP các lượt tự gõ đúng ngay lần đầu không gợi ý
  if (
    equipped.has('tho-ren') &&
    (gate.gameId === 'v2' || gate.gameId === 'w2') &&
    (metrics.firstAttemptProductionXp ?? 0) > 0
  ) {
    const prodXp = Math.max(0, Math.round(metrics.firstAttemptProductionXp ?? 0));
    const bonus = Math.max(1, Math.round(prodXp * 0.5));
    triggered.push({
      charmId: 'tho-ren',
      titleVi: CHARM_BY_ID['tho-ren'].titleVi,
      bonusXp: bonus,
      reasonVi: 'Tự gõ sản xuất đúng lần đầu không gợi ý (+50%)',
    });
  }

  // 2. Tai Thính Nhạy Bẫy (L1 / L2): +5 XP mỗi lượt bắt nhãn bẫy đúng hoặc chép đúng lượt nghe đầu
  if (
    equipped.has('tai-thinh') &&
    (gate.gameId === 'l1' || gate.gameId === 'l2') &&
    (metrics.sharpEarHits ?? 0) > 0
  ) {
    const hits = Math.max(0, Math.floor(metrics.sharpEarHits ?? 0));
    if (hits > 0) {
      triggered.push({
        charmId: 'tai-thinh',
        titleVi: CHARM_BY_ID['tai-thinh'].titleVi,
        bonusXp: hits * 5,
        reasonVi:
          gate.gameId === 'l1'
            ? `Gắn đúng ${hits} nhãn bẫy Listening`
            : `Chép đúng ngay lượt nghe đầu (${hits} câu)`,
      });
    }
  }

  // 3. Thẩm Phán Sắc Bén (R1 / R2): +15 XP cho mỗi chuỗi 3 "CHUẨN" R1 hoặc R2 ≥ 80% đúng
  if (
    equipped.has('tham-phan') &&
    (gate.gameId === 'r1' || gate.gameId === 'r2') &&
    (metrics.sharpJudgeTriggers ?? 0) > 0
  ) {
    const count = Math.max(0, Math.floor(metrics.sharpJudgeTriggers ?? 0));
    if (count > 0) {
      triggered.push({
        charmId: 'tham-phan',
        titleVi: CHARM_BY_ID['tham-phan'].titleVi,
        bonusXp: count * 15,
        reasonVi:
          gate.gameId === 'r1'
            ? `Đóng dấu CHUẨN 3 lần liên tiếp (×${count})`
            : 'Ghép đúng từ 80% số đoạn trở lên',
      });
    }
  }

  // 4. Bậc Thầy Từ Vựng (V1 / V3): +10 XP cho chuỗi 5 listen_spell V1 hoặc mỗi lượt V3 cược "Chắc" đúng
  if (
    equipped.has('bac-thay-chinh-ta') &&
    (gate.gameId === 'v1' || gate.gameId === 'v3') &&
    (metrics.vocabMasterTriggers ?? 0) > 0
  ) {
    const count = Math.max(0, Math.floor(metrics.vocabMasterTriggers ?? 0));
    if (count > 0) {
      triggered.push({
        charmId: 'bac-thay-chinh-ta',
        titleVi: CHARM_BY_ID['bac-thay-chinh-ta'].titleVi,
        bonusXp: count * 10,
        reasonVi:
          gate.gameId === 'v1'
            ? `Nghe-gõ chính tả đúng 5 câu liên tiếp (×${count})`
            : `Đặt cược "Chắc" trúng ${count} lượt`,
      });
    }
  }

  // 5. Cây Bút Vững Vàng (W1): +20 XP khi đạt đủ 3/3 ngôi sao mục tiêu nhỏ
  if (equipped.has('cay-but-vang') && gate.gameId === 'w1' && metrics.w1AllThreeStars) {
    triggered.push({
      charmId: 'cay-but-vang',
      titleVi: CHARM_BY_ID['cay-but-vang'].titleVi,
      bonusXp: 20,
      reasonVi: 'Đạt trọn 3/3 ngôi sao mục tiêu nhỏ',
    });
  }

  // 6. Tự Lực Cánh Sinh (9 game): +20% XP tổng kết phiên khi không dùng gợi ý / bỏ qua
  if (equipped.has('khong-cau-cuu') && metrics.noHintsOrSkips) {
    const bonus = Math.max(1, Math.round(metrics.baseSessionXp * 0.2));
    triggered.push({
      charmId: 'khong-cau-cuu',
      titleVi: CHARM_BY_ID['khong-cau-cuu'].titleVi,
      bonusXp: bonus,
      reasonVi: 'Không dùng gợi ý hay bỏ qua (+20% XP phiên)',
    });
  }

  const bonusXp = triggered.reduce((sum, item) => sum + item.bonusXp, 0);
  return { bonusXp, triggered };
}

/** Đếm số chuỗi độ dài `streakLen` hoàn chỉnh trong mảng boolean (vd R1 3 CHUẨN liền, V1 5 listen_spell liền). */
export function countCompletedStreaks(flags: readonly boolean[], streakLen: number): number {
  if (streakLen <= 0) return 0;
  let cur = 0;
  let completed = 0;
  for (const ok of flags) {
    if (ok) {
      cur += 1;
      if (cur % streakLen === 0) completed += 1;
    } else {
      cur = 0;
    }
  }
  return completed;
}

export function formatCharmBonusLabel(triggered: readonly TriggeredCharmBonus[]): string | undefined {
  if (triggered.length === 0) return undefined;
  return triggered.map((t) => `${t.bonusXp} XP Bùa ${t.titleVi}`).join(' + ');
}
