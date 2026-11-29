import type { JuiceEvent, JuiceRecipe, ResolvedJuicePlan } from '../../skins/_contract/types';
import { isRankAtLeast } from '../../core/gamification/rank';

/**
 * Governor thuần 100% (INV-SK-02): thực thi các trần an toàn vật lý & chú ý.
 * - G5: Screen shake chỉ cho combo.milestone >= 10, session.rank >= S, level.up, boss.*; <= 4px, <= 250ms, cooldown 20s, 0 cho miss.
 * - G6: Flash <= 120ms, <= 1/s, toàn khung tối đa 1/phiên ở màn kết quả.
 * - G7: Hitstop trần 70ms (perfect) / 130ms (milestone/boss.hit) / 200ms (rank S+ / level.up / boss.defeat), 0 cho miss.
 * - G8: Hạt <= 24 thường / <= 60 kết quả, tổng hạt sống <= 150 (TTL 900ms).
 * - G9: Sự kiện lặp <= 3 kênh, sự kiện hiếm <= 5 kênh — chỉ đếm kênh giác quan motion/sound/vfx/copy
 *   (+ screen/stamp); `haptic` (Android, iOS bỏ qua) không thuộc danh sách nên không tính vào trần, không bị cắt.
 * - G11: Ăn mừng lớn <= 1 / 5 phút trừ các mốc combo 5, 10, 20, 50.
 */

export const SHAKE_MAX_PX = 4;
export const SHAKE_MAX_MS = 250;
export const SHAKE_COOLDOWN_MS = 20_000;

export const FLASH_MAX_MS = 120;
export const FLASH_COOLDOWN_MS = 1_000;

export const HITSTOP_PERFECT_MAX_MS = 70;
export const HITSTOP_MILESTONE_MAX_MS = 130;
export const HITSTOP_RANK_MAX_MS = 200;

export const PARTICLES_NORMAL_MAX = 24;
export const PARTICLES_RESULT_MAX = 60;
export const PARTICLES_LIVE_MAX = 150;
export const PARTICLE_TTL_MS = 900;

export const REPEATING_MAX_CHANNELS = 3;
export const RARE_MAX_CHANNELS = 5;

export const MAJOR_CELEBRATION_COOLDOWN_MS = 5 * 60 * 1000;
export const EXEMPT_COMBO_MILESTONES: ReadonlySet<number> = new Set([5, 10, 20, 50]);

const RARE_EVENTS: ReadonlySet<JuiceEvent> = new Set<JuiceEvent>([
  'combo.milestone',
  'session.end',
  'session.rank',
  'level.up',
  'unlock',
  'streak.day',
  'boss.enter',
  'boss.defeat',
]);

const RESULT_PARTICLE_EVENTS: ReadonlySet<JuiceEvent> = new Set<JuiceEvent>([
  'session.end',
  'session.rank',
  'level.up',
  'boss.defeat',
]);

const RESULT_FLASH_EVENTS: ReadonlySet<JuiceEvent> = new Set<JuiceEvent>(['session.end', 'session.rank']);

/** Kênh tính vào trần G9 — cố ý loại `haptic` (02 §G9: motion + sound + 1 trong vfx/copy). */
type ChannelKey = Exclude<keyof JuiceRecipe, 'haptic'>;

const REPEATING_CHANNEL_PRIORITY: readonly ChannelKey[] = [
  'motion',
  'sound',
  'vfx',
  'copy',
  'screen',
  'stamp',
];

const RARE_CHANNEL_PRIORITY: readonly ChannelKey[] = [
  'motion',
  'sound',
  'vfx',
  'stamp',
  'screen',
  'copy',
];

interface ParticleBatch {
  count: number;
  expiresAt: number;
}

export interface JuiceGovernorStats {
  liveParticles: number;
  lastShakeAt: number;
  lastFlashAt: number;
  sessionResultFlashUsed: boolean;
  lastMajorCelebrationAt: number;
}

export interface JuiceGovernor {
  admit(plan: ResolvedJuicePlan, nowMs: number): ResolvedJuicePlan;
  getStats(nowMs: number): JuiceGovernorStats;
  resetSession(): void;
  reset(): void;
}

function canShakeEvent(plan: ResolvedJuicePlan): boolean {
  const { event, context } = plan;
  if (event === 'answer.miss') return false;
  if (event === 'combo.milestone') return (context.combo ?? 0) >= 10;
  if (event === 'session.rank') return isRankAtLeast(context.rank, 'S');
  if (event === 'level.up') return true;
  if (event === 'boss.enter' || event === 'boss.hit' || event === 'boss.defeat') return true;
  return false;
}

function getHitstopCapMs(plan: ResolvedJuicePlan): number {
  const { event, context } = plan;
  if (event === 'answer.miss') return 0;
  if (event === 'answer.perfect') return HITSTOP_PERFECT_MAX_MS;
  if (event === 'combo.milestone' || event === 'boss.hit') return HITSTOP_MILESTONE_MAX_MS;
  if (event === 'session.rank') return isRankAtLeast(context.rank, 'S') ? HITSTOP_RANK_MAX_MS : 0;
  if (event === 'level.up' || event === 'boss.defeat') return HITSTOP_RANK_MAX_MS;
  return 0;
}

function clonePlan(plan: ResolvedJuicePlan): ResolvedJuicePlan {
  const src = plan.recipe;
  const recipe: JuiceRecipe = {};
  if (src.motion) recipe.motion = { ...src.motion, keyframes: src.motion.keyframes.map((k) => ({ ...k })) };
  if (src.sound) recipe.sound = { ...src.sound };
  if (src.vfx) recipe.vfx = { ...src.vfx, count: [src.vfx.count[0], src.vfx.count[1]] };
  if (src.screen) recipe.screen = { ...src.screen };
  if (src.haptic !== undefined) recipe.haptic = Array.isArray(src.haptic) ? [...src.haptic] : src.haptic;
  if (src.copy) recipe.copy = { ...src.copy, pool: [...src.copy.pool] };
  if (src.stamp) recipe.stamp = { ...src.stamp };
  return {
    ...plan,
    context: { ...plan.context },
    recipe,
  };
}

function isExemptMilestone(plan: ResolvedJuicePlan): boolean {
  return plan.event === 'combo.milestone' && EXEMPT_COMBO_MILESTONES.has(plan.context.combo ?? -1);
}

function isMajorCelebrationRequest(plan: ResolvedJuicePlan): boolean {
  const hasTakeoverStamp = plan.recipe.stamp?.slot === 'stage';
  const hasFullScreenFlash = Boolean(plan.recipe.screen?.flashMs && plan.recipe.screen.flashMs > 0);
  const hasMajorShake = Boolean(plan.recipe.screen?.shakePx && plan.recipe.screen.shakePx > 0);
  return RARE_EVENTS.has(plan.event) && (hasTakeoverStamp || hasFullScreenFlash || hasMajorShake);
}

function trimChannels(recipe: JuiceRecipe, maxChannels: number, priority: readonly ChannelKey[]): void {
  const active = priority.filter((k) => recipe[k] !== undefined);
  if (active.length <= maxChannels) return;
  for (let i = maxChannels; i < active.length; i++) {
    delete recipe[active[i]];
  }
}

export function createJuiceGovernor(): JuiceGovernor {
  let lastShakeAt = -Infinity;
  let lastFlashAt = -Infinity;
  let sessionResultFlashUsed = false;
  let lastMajorCelebrationAt = -Infinity;
  let liveBatches: ParticleBatch[] = [];

  function pruneParticles(nowMs: number): number {
    liveBatches = liveBatches.filter((b) => b.expiresAt > nowMs);
    let total = 0;
    for (const b of liveBatches) total += b.count;
    return total;
  }

  return {
    admit(inputPlan: ResolvedJuicePlan, nowMs: number): ResolvedJuicePlan {
      if (inputPlan.suppressed) {
        return inputPlan;
      }

      const plan = clonePlan(inputPlan);
      const { recipe } = plan;

      // G11: Ăn mừng lớn <= 1 / 5 phút trừ mốc 5/10/20/50
      let majorCelebrationAdmitted = false;
      const exempt = isExemptMilestone(plan);
      if (isMajorCelebrationRequest(plan)) {
        if (!exempt && nowMs - lastMajorCelebrationAt < MAJOR_CELEBRATION_COOLDOWN_MS) {
          delete recipe.stamp;
          delete recipe.screen;
        } else if (!exempt) {
          majorCelebrationAdmitted = true;
        }
      }

      // G5 + G6 + G7: kiểm soát screen (shake, flash, hitstop)
      let admittedShake = false;
      let admittedFlash = false;
      let admittedResultFlash = false;

      if (recipe.screen) {
        const nextScreen: NonNullable<JuiceRecipe['screen']> = {};

        // G5: Shake
        if (recipe.screen.shakePx !== undefined || recipe.screen.shakeMs !== undefined) {
          const reqPx = recipe.screen.shakePx ?? 0;
          const reqMs = recipe.screen.shakeMs ?? 0;
          const cooldownOk = nowMs - lastShakeAt >= SHAKE_COOLDOWN_MS;
          if (reqPx > 0 && reqMs > 0 && canShakeEvent(plan) && cooldownOk) {
            nextScreen.shakePx = Math.min(SHAKE_MAX_PX, reqPx);
            nextScreen.shakeMs = Math.min(SHAKE_MAX_MS, reqMs);
            admittedShake = true;
          }
        }

        // G6: Flash
        if (recipe.screen.flashMs !== undefined && recipe.screen.flashMs > 0) {
          const rateOk = nowMs - lastFlashAt >= FLASH_COOLDOWN_MS;
          const isResultFlash = RESULT_FLASH_EVENTS.has(plan.event);
          const sessionOk = !isResultFlash || !sessionResultFlashUsed;
          if (rateOk && sessionOk) {
            nextScreen.flashMs = Math.min(FLASH_MAX_MS, recipe.screen.flashMs);
            admittedFlash = true;
            if (isResultFlash) admittedResultFlash = true;
          }
        }

        // G7: Hitstop
        if (recipe.screen.hitstopMs !== undefined && recipe.screen.hitstopMs > 0) {
          const cap = getHitstopCapMs(plan);
          if (cap > 0) {
            nextScreen.hitstopMs = Math.min(cap, recipe.screen.hitstopMs);
          }
        }

        if (
          nextScreen.shakePx === undefined &&
          nextScreen.shakeMs === undefined &&
          nextScreen.flashMs === undefined &&
          nextScreen.hitstopMs === undefined
        ) {
          delete recipe.screen;
        } else {
          recipe.screen = nextScreen;
        }
      }

      // G9: Giới hạn số kênh đồng thời (lặp <= 3, hiếm <= 5).
      // Thông báo trợ năng (`copy.aria`, vùng sr-only aria-live) KHÔNG phải kênh giác quan → không bao giờ bị cắt.
      const isRare = RARE_EVENTS.has(plan.event);
      const a11yCopy = recipe.copy?.aria ? recipe.copy : undefined;
      if (a11yCopy) delete recipe.copy;
      trimChannels(recipe, isRare ? RARE_MAX_CHANNELS : REPEATING_MAX_CHANNELS, isRare ? RARE_CHANNEL_PRIORITY : REPEATING_CHANNEL_PRIORITY);
      if (a11yCopy) recipe.copy = a11yCopy;

      // G8: Giới hạn hạt (<= 24 thường / <= 60 kết quả, tổng sống <= 150, TTL 900ms)
      const liveCount = pruneParticles(nowMs);
      if (recipe.vfx) {
        const burstCap = RESULT_PARTICLE_EVENTS.has(plan.event) ? PARTICLES_RESULT_MAX : PARTICLES_NORMAL_MAX;
        const available = Math.max(0, PARTICLES_LIVE_MAX - liveCount);
        const maxCount = Math.min(Math.max(0, Math.floor(recipe.vfx.count[1])), burstCap, available);
        const minCount = Math.min(Math.max(0, Math.floor(recipe.vfx.count[0])), maxCount);
        if (maxCount <= 0) {
          delete recipe.vfx;
        } else {
          recipe.vfx.count = [minCount, maxCount];
          liveBatches.push({ count: maxCount, expiresAt: nowMs + PARTICLE_TTL_MS });
        }
      }

      // Chỉ ghi nhận cooldown nếu kênh thực sự sống sót qua G9
      if (recipe.screen) {
        if (admittedShake && recipe.screen.shakePx) lastShakeAt = nowMs;
        if (admittedFlash && recipe.screen.flashMs) {
          lastFlashAt = nowMs;
          if (admittedResultFlash) sessionResultFlashUsed = true;
        }
      }
      if (majorCelebrationAdmitted && (recipe.stamp || recipe.screen)) {
        lastMajorCelebrationAt = nowMs;
      }

      return plan;
    },

    getStats(nowMs: number): JuiceGovernorStats {
      return {
        liveParticles: pruneParticles(nowMs),
        lastShakeAt,
        lastFlashAt,
        sessionResultFlashUsed,
        lastMajorCelebrationAt,
      };
    },

    resetSession(): void {
      sessionResultFlashUsed = false;
    },

    reset(): void {
      lastShakeAt = -Infinity;
      lastFlashAt = -Infinity;
      sessionResultFlashUsed = false;
      lastMajorCelebrationAt = -Infinity;
      liveBatches = [];
    },
  };
}
