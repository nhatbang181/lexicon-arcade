import type {
  JuiceContext,
  JuiceEnv,
  JuiceEvent,
  JuiceLevel,
  JuiceMotionSpec,
  JuiceRecipe,
  ResolvedJuicePlan,
  SkinModule,
} from '../../skins/_contract/types';
import { DEFAULT_JUICE } from '../../skins/_contract/defaults';

/**
 * Bộ giải quyết công thức phản hồi thuần 100% (INV-SK-02): không React, không DOM.
 * Thực thi: G2 (L1 không quantize, BT > 80ms tắt quantize âm), G10 (giảm cường độ sau 20 câu đúng),
 * G15 (calm zone), G16 (examLock), G17 (learningAudioActive), G18 (juiceLevel), G19 (reducedMotion), G20 (tabHidden).
 */

export const HABITUATION_THRESHOLD = 20;
export const HABITUATION_SCALE = 0.7;
export const LIGHT_PARTICLE_SCALE = 0.5;
export const BLUETOOTH_QUANTIZE_LATENCY_LIMIT_MS = 80;

const NEVER_QUANTIZE_EVENTS: ReadonlySet<JuiceEvent> = new Set<JuiceEvent>([
  'ui.tap',
  'ui.toggle',
  'ui.nav',
  'card.hover',
  'card.select',
  'card.deselect',
  'answer.miss',
]);

const POSITIVE_ANSWER_EVENTS: ReadonlySet<JuiceEvent> = new Set<JuiceEvent>([
  'answer.perfect',
  'answer.great',
  'answer.good',
]);

function cloneRecipe(src: JuiceRecipe): JuiceRecipe {
  const out: JuiceRecipe = {};
  if (src.motion) {
    out.motion = {
      ...src.motion,
      keyframes: src.motion.keyframes.map((k) => ({ ...k })),
    };
  }
  if (src.sound) {
    out.sound = { ...src.sound };
  }
  if (src.vfx) {
    out.vfx = {
      ...src.vfx,
      count: [src.vfx.count[0], src.vfx.count[1]],
    };
  }
  if (src.screen) {
    out.screen = { ...src.screen };
  }
  if (src.haptic !== undefined) {
    out.haptic = Array.isArray(src.haptic) ? [...src.haptic] : src.haptic;
  }
  if (src.copy) {
    out.copy = {
      ...src.copy,
      pool: [...src.copy.pool],
    };
  }
  if (src.stamp) {
    out.stamp = { ...src.stamp };
  }
  return out;
}

function stripMotionTransforms(motion: JuiceMotionSpec): JuiceMotionSpec | undefined {
  const cleanedFrames: Keyframe[] = [];
  for (const frame of motion.keyframes) {
    const next: Keyframe = {};
    for (const [k, v] of Object.entries(frame)) {
      if (k === 'transform') continue;
      next[k] = v;
    }
    if (Object.keys(next).length > 0) {
      cleanedFrames.push(next);
    }
  }
  if (cleanedFrames.length < 2) {
    return undefined;
  }
  return {
    ...motion,
    keyframes: cleanedFrames,
  };
}

function scaleParticleCount(count: [number, number], scale: number): [number, number] {
  const min = count[0] > 0 ? Math.max(1, Math.round(count[0] * scale)) : 0;
  const max = count[1] > 0 ? Math.max(min, Math.round(count[1] * scale)) : 0;
  return [min, max];
}

function isRecipeEmpty(recipe: JuiceRecipe): boolean {
  return (
    !recipe.motion &&
    !recipe.sound &&
    !recipe.vfx &&
    !recipe.screen &&
    recipe.haptic === undefined &&
    !recipe.copy &&
    !recipe.stamp
  );
}

export function resolveJuice(
  event: JuiceEvent,
  ctx: JuiceContext = {},
  env: JuiceEnv,
  skinModule?: Pick<SkinModule, 'juice'> | null,
): ResolvedJuicePlan {
  const context: JuiceContext = { ...ctx };

  // G20: tab ẩn -> dừng hoàn toàn
  if (env.tabHidden === true) {
    return {
      event,
      recipe: {},
      context,
      accentDelayMs: 0,
      intensityScale: 0,
      suppressed: true,
      suppressReason: 'tab-hidden',
    };
  }

  const baseRecipe = skinModule?.juice?.[event] ?? DEFAULT_JUICE[event];
  const recipe = cloneRecipe(baseRecipe);

  // G16: examLock -> chỉ giữ ui.tap (hình) + timer.*; chặn toàn bộ answer.* và sự kiện ăn mừng
  const isExam = env.examLock === true || env.fxTier === 'exam';
  if (isExam) {
    if (event === 'ui.tap') {
      const visualOnly: JuiceRecipe = recipe.motion ? { motion: recipe.motion } : {};
      if (env.reducedMotion && visualOnly.motion) {
        visualOnly.motion = stripMotionTransforms(visualOnly.motion);
      }
      const empty = isRecipeEmpty(visualOnly);
      return {
        event,
        recipe: visualOnly,
        context,
        accentDelayMs: 0,
        intensityScale: empty ? 0 : 1,
        suppressed: empty,
        suppressReason: empty ? 'exam-lock' : undefined,
      };
    }
    if (event === 'timer.warn' || event === 'timer.end') {
      if (env.learningAudioActive) {
        delete recipe.sound;
      }
      if (env.reducedMotion && recipe.motion) {
        recipe.motion = stripMotionTransforms(recipe.motion);
      }
      return {
        event,
        recipe,
        context,
        accentDelayMs: 0,
        intensityScale: 1,
        suppressed: isRecipeEmpty(recipe),
      };
    }
    return {
      event,
      recipe: {},
      context,
      accentDelayMs: 0,
      intensityScale: 0,
      suppressed: true,
      suppressReason: 'exam-lock',
    };
  }

  // G17: audio học đang phát / mic mở -> tắt toàn bộ sound
  if (env.learningAudioActive) {
    delete recipe.sound;
  }

  // G15: calm zone -> chỉ giữ đổi màu/viền (CSS) + âm thanh & chữ hỗ trợ, bỏ chuyển động/hạt/rung/tem
  if (env.calm) {
    delete recipe.motion;
    delete recipe.vfx;
    delete recipe.screen;
    delete recipe.haptic;
    delete recipe.stamp;
    if (recipe.sound) {
      recipe.sound.quantize = 'none';
    }
    const empty = isRecipeEmpty(recipe);
    return {
      event,
      recipe,
      context,
      accentDelayMs: 0,
      intensityScale: empty ? 0 : 1,
      suppressed: empty,
      suppressReason: empty ? 'calm-zone' : undefined,
    };
  }

  // G18 + G19: mức hiệu ứng và reducedMotion
  const effectiveReducedMotion = env.reducedMotion || env.fxTier === 'reduced';
  const effectiveLevel: JuiceLevel =
    env.juiceLevel === 'off'
      ? 'off'
      : effectiveReducedMotion && env.juiceLevel === 'full'
        ? 'light'
        : env.juiceLevel;

  let intensityScale = 1;

  if (effectiveLevel === 'off') {
    delete recipe.motion;
    delete recipe.vfx;
    delete recipe.screen;
    delete recipe.haptic;
    delete recipe.stamp;
    if (recipe.sound) {
      recipe.sound.quantize = 'none';
    }
    const empty = isRecipeEmpty(recipe);
    return {
      event,
      recipe,
      context,
      accentDelayMs: 0,
      intensityScale: 0,
      suppressed: empty,
      suppressReason: empty ? 'juice-off' : undefined,
    };
  }

  if (effectiveLevel === 'light') {
    delete recipe.screen;
    if (recipe.vfx) {
      recipe.vfx.count = scaleParticleCount(recipe.vfx.count, LIGHT_PARTICLE_SCALE);
    }
    intensityScale *= LIGHT_PARTICLE_SCALE;
  }

  if (effectiveReducedMotion) {
    delete recipe.screen;
    if (recipe.motion) {
      recipe.motion = stripMotionTransforms(recipe.motion);
    }
  }

  // G10: sau 20 câu đúng liên tiếp, cường độ & hạt của answer.* còn 70%; reset ở milestone
  const consecutive = env.consecutiveCorrect ?? 0;
  if (event !== 'combo.milestone' && POSITIVE_ANSWER_EVENTS.has(event) && consecutive >= HABITUATION_THRESHOLD) {
    intensityScale = Number((intensityScale * HABITUATION_SCALE).toFixed(4));
    if (recipe.vfx) {
      recipe.vfx.count = scaleParticleCount(recipe.vfx.count, HABITUATION_SCALE);
    }
  }

  // G2: tiếng chạm L1 không bao giờ quantize; chỉ quantize âm đuôi/tem khi trong cửa sổ 1/8 và latency <= 80ms
  const latencyMs = env.outputLatencyMs ?? 0;
  const highLatency = !Number.isFinite(latencyMs) || latencyMs > BLUETOOTH_QUANTIZE_LATENCY_LIMIT_MS;
  if (highLatency && recipe.sound?.quantize === 'eighth') {
    recipe.sound.quantize = 'none';
  }

  let accentDelayMs = 0;
  const wantsQuantize = recipe.sound?.quantize === 'eighth' || Boolean(recipe.stamp);
  if (
    !NEVER_QUANTIZE_EVENTS.has(event) &&
    wantsQuantize &&
    env.bgmPlaying &&
    !effectiveReducedMotion &&
    !highLatency &&
    typeof env.beatDistanceMs === 'number' &&
    Number.isFinite(env.beatDistanceMs) &&
    env.beatDistanceMs >= 0 &&
    typeof env.beatEighthMs === 'number' &&
    Number.isFinite(env.beatEighthMs) &&
    env.beatEighthMs > 0 &&
    env.beatDistanceMs <= env.beatEighthMs
  ) {
    accentDelayMs = Math.round(env.beatDistanceMs);
  }

  return {
    event,
    recipe,
    context,
    accentDelayMs,
    intensityScale,
    suppressed: isRecipeEmpty(recipe),
  };
}
