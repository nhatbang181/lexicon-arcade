import type {
  JuiceMotionSpec,
  JuiceSoundSpec,
  ResolvedJuicePlan,
  SoundKit,
} from '../../skins/_contract/types';
import type { PlaySfxOptions, SfxName } from '../../core/audio/sfx';
import { createSfxBank, type SfxBank } from '../../core/audio/sfxBank';
import { emit, type FxEmitKind } from '../fx/emit';
import { haptic } from '../fx/haptic';
import { numberPop } from '../fx/numberPop';
import { isReducedMotionActive } from '../fx/motionPref';
import { CALM_ZONE_SELECTOR } from './calm';

export interface SfxEngineAdapter {
  play: (name: SfxName, options?: PlaySfxOptions) => number | null;
}

export interface JuiceExecuteDeps {
  sfxEngine?: SfxEngineAdapter | null;
  emitFn?: typeof emit;
  numberPopFn?: typeof numberPop;
  hapticFn?: typeof haptic;
  getSoundKit?: () => SoundKit | null;
  isReducedMotion?: () => boolean;
}

const LIVE_REGION_ID = 'lexicon-juice-live';
const FLASH_OVERLAY_ID = 'lexicon-juice-flash';
const MAX_MOTION_DURATION_MS = 600;
const FAST_FORWARD_MAX_MS = 80;

const CANONICAL_SFX_NAMES: ReadonlySet<string> = new Set<string>([
  'tap',
  'correct',
  'wrong',
  'streak',
  'combo',
  'sessionDone',
  'goal',
  'levelUp',
  'levelup',
  'tick',
  'countdownEnd',
  'timeup',
  'flip',
  'page',
  'highlight',
  'reveal',
  'recordStart',
  'record_start',
  'recordStop',
  'record_stop',
]);

/** Sự kiện được phép nổi chữ "+N XP"/mốc khi game truyền `ctx.label` (không gồm ui.* như đổi skin). */
const POP_EVENTS: ReadonlySet<string> = new Set<string>([
  'answer.perfect',
  'answer.great',
  'answer.good',
  'answer.near',
  'score.tick',
  'combo.milestone',
  'level.up',
  'session.end',
  'session.rank',
  'unlock',
]);
/** Mốc quan trọng vẫn nổi chữ khi fxTier tự hạ 'low' (vẫn tắt ở Exam và reduced-motion). */
const MILESTONE_POP_EVENTS: ReadonlySet<string> = new Set<string>(['combo.milestone', 'level.up']);

/**
 * Governor G9 cắt kênh theo thứ tự ưu tiên nên haptic của answer.* bị rơi khi đã đủ motion + sound + vfx.
 * Xúc giác không chiếm thị giác/thính giác, nên executor tự bù lại đúng mức mặc định (03 §3: đúng = rung nhẹ)
 * — chỉ khi công thức không còn haptic, và vẫn bỏ qua nếu điểm neo nằm trong Calm Zone (G15).
 */
const ANSWER_HAPTIC_FALLBACK: Readonly<Record<string, number>> = {
  'answer.perfect': 14,
  'answer.great': 10,
  'answer.good': 8,
};

/**
 * Hạt nhẹ mặc định cho "gần đúng" (03 §3 dòng 5: 6 hạt spark trên HUD) khi công thức của skin không khai báo vfx.
 * Vẫn đi qua kiểm tra Calm Zone và reduced-motion như mọi hạt khác; Exam đã bị chặn từ resolve.
 */
const NEAR_FALLBACK_VFX = { preset: 'spark', count: [5, 6] as [number, number], from: 'anchor' as const };

const VFX_PRESET_MAP: Readonly<Record<string, FxEmitKind>> = {
  spark: 'spark',
  dot: 'circle' as FxEmitKind,
  star: 'star',
  burst: 'spark',
  confetti: 'confetti',
  ember: 'ember',
  smoke: 'smoke',
  magic: 'magic',
  flare: 'flare',
  twirl: 'twirl',
};

function mapVfxPreset(preset: string): FxEmitKind {
  if (preset === 'dot') return 'star';
  return VFX_PRESET_MAP[preset] ?? 'spark';
}

function mapCueToSfxName(cue: string): SfxName {
  if (CANONICAL_SFX_NAMES.has(cue)) {
    return cue as SfxName;
  }
  const lower = cue.toLowerCase();
  if (lower.includes('wrong') || lower.includes('miss')) return 'wrong';
  if (lower.includes('correct') || lower.includes('perfect') || lower.includes('hit')) return 'correct';
  if (lower.includes('streak') || lower.includes('combo')) return 'streak';
  if (lower.includes('level') || lower.includes('unlock')) return 'levelUp';
  if (lower.includes('done') || lower.includes('rank') || lower.includes('total')) return 'sessionDone';
  if (lower.includes('flip') || lower.includes('deal') || lower.includes('page')) return 'flip';
  if (lower.includes('tick') || lower.includes('warn')) return 'tick';
  if (lower.includes('end') || lower.includes('time')) return 'countdownEnd';
  if (lower.includes('reveal') || lower.includes('highlight')) return 'highlight';
  return 'tap';
}

// Lazy cache of sfxEngine to keep entry JS bundle light while preserving e2e/juice.spec.ts spy
let cachedSfxEngine: SfxEngineAdapter | null = null;
let sfxEnginePromise: Promise<SfxEngineAdapter | null> | null = null;

export function warmJuiceSfxEngine(): Promise<SfxEngineAdapter | null> {
  if (cachedSfxEngine) return Promise.resolve(cachedSfxEngine);
  if (!sfxEnginePromise) {
    sfxEnginePromise = import('../../core/audio/sfx')
      .then((mod) => {
        cachedSfxEngine = mod.sfxEngine;
        return cachedSfxEngine;
      })
      .catch(() => null);
  }
  return sfxEnginePromise;
}

export function setJuiceSfxEngineForTests(adapter: SfxEngineAdapter | null): void {
  cachedSfxEngine = adapter;
  sfxEnginePromise = null;
}

// Per-skin SoundKit -> SfxBank cache (G12/G13/G14)
let cachedSoundKit: SoundKit | null = null;
let cachedSfxBank: SfxBank | null = null;

function getSfxBankForKit(kit: SoundKit | null): SfxBank | null {
  if (!kit) return null;
  if (kit === cachedSoundKit && cachedSfxBank) return cachedSfxBank;
  cachedSoundKit = kit;
  cachedSfxBank = createSfxBank(kit);
  return cachedSfxBank;
}

// Active WAAPI animation registry (G4: never block input; fast-forward on interruption)
const activeAnimations = new Set<Animation>();
const elementAnimations = new WeakMap<Element, Set<Animation>>();
const pendingTimers = new Set<ReturnType<typeof setTimeout>>();

function registerAnimation(el: Element, anim: Animation): void {
  activeAnimations.add(anim);
  let set = elementAnimations.get(el);
  if (!set) {
    set = new Set<Animation>();
    elementAnimations.set(el, set);
  }
  set.add(anim);

  const cleanup = () => {
    activeAnimations.delete(anim);
    set?.delete(anim);
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
}

function fastForwardElementAnimations(el: Element): void {
  const set = elementAnimations.get(el);
  if (!set || set.size === 0) return;
  for (const anim of Array.from(set)) {
    try {
      anim.finish();
    } catch {
      try {
        anim.cancel();
      } catch {
        // ignore
      }
    }
    activeAnimations.delete(anim);
    set.delete(anim);
  }
}

/**
 * G4: Khi người học chạm giữa chừng hiệu ứng, tua nhanh các animation đang chạy về trạng thái cuối (<= 80ms).
 */
export function fastForwardActiveJuice(): void {
  for (const anim of Array.from(activeAnimations)) {
    try {
      const timing = anim.effect?.getTiming?.();
      const dur = typeof timing?.duration === 'number' ? timing.duration : 0;
      const cur = typeof anim.currentTime === 'number' ? anim.currentTime : 0;
      if (dur - cur > FAST_FORWARD_MAX_MS) {
        anim.finish();
      }
    } catch {
      try {
        anim.cancel();
      } catch {
        // ignore
      }
    }
    activeAnimations.delete(anim);
  }
}

function isDomReducedMotion(): boolean {
  if (isReducedMotionActive()) return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    if (document.documentElement.getAttribute('data-reduced-motion') === 'true') {
      return true;
    }
  }
  return false;
}

function sanitizeKeyframes(frames: Keyframe[], reducedMotion: boolean): Keyframe[] {
  const out: Keyframe[] = [];
  for (const frame of frames) {
    const clean: Keyframe = {};
    for (const [key, value] of Object.entries(frame)) {
      if (key === 'offset') {
        clean.offset = typeof value === 'number' ? value : null;
        continue;
      }
      if (key === 'easing' && typeof value === 'string') {
        clean.easing = value;
        continue;
      }
      if (key === 'composite' && typeof value === 'string') {
        clean.composite = value as CompositeOperationOrAuto;
        continue;
      }
      if (key === 'opacity') {
        clean.opacity = value;
        continue;
      }
      if (!reducedMotion && (key === 'transform' || key === 'clipPath')) {
        clean[key] = value;
      }
    }
    const animKeys = Object.keys(clean).filter(
      (k) => k !== 'offset' && k !== 'easing' && k !== 'composite',
    );
    if (animKeys.length > 0) {
      out.push(clean);
    }
  }
  return out;
}

function resolveTargetElement(
  target: JuiceMotionSpec['target'],
  anchor: ResolvedJuicePlan['context']['anchor'],
): Element | null {
  if (typeof document === 'undefined') return null;
  if (target === 'anchor' && typeof Element !== 'undefined' && anchor instanceof Element) {
    return anchor;
  }
  if (target === 'stage') {
    return document.querySelector('[data-ui="stage"]');
  }
  if (target === 'hud') {
    return document.querySelector('[data-ui="hud"]');
  }
  if (target === 'combo') {
    return document.querySelector('[data-testid="v1-combo-badge"], [data-ui="combo"]');
  }
  return null;
}

function runMotion(
  motion: JuiceMotionSpec,
  anchor: ResolvedJuicePlan['context']['anchor'],
  reducedMotion: boolean,
): void {
  const el = resolveTargetElement(motion.target, anchor);
  if (!el || typeof (el as HTMLElement).animate !== 'function') return;
  if (el === document.body || el === document.documentElement) return;

  const frames = sanitizeKeyframes(motion.keyframes, reducedMotion);
  if (frames.length < 2) return;

  fastForwardElementAnimations(el);
  const duration = Math.max(16, Math.min(MAX_MOTION_DURATION_MS, Math.round(motion.durationMs)));
  const easing = motion.easing ?? 'cubic-bezier(0.22, 1, 0.36, 1)';
  try {
    const anim = (el as HTMLElement).animate(frames, {
      duration,
      easing,
      iterations: 1,
      fill: 'none',
    });
    if (anim) {
      registerAnimation(el, anim);
    }
  } catch {
    // An toàn trong môi trường không hỗ trợ đầy đủ WAAPI
  }
}

function runScreenEffects(
  screen: NonNullable<ResolvedJuicePlan['recipe']['screen']>,
  reducedMotion: boolean,
): void {
  if (reducedMotion || typeof document === 'undefined') return;

  // G5: Shake tối đa 4px, <= 250ms, CHỈ trên vùng stage (không bao giờ trên body/html)
  if (screen.shakePx && screen.shakePx > 0 && screen.shakeMs && screen.shakeMs > 0) {
    const stage = document.querySelector('[data-ui="stage"]') as HTMLElement | null;
    if (stage && typeof stage.animate === 'function') {
      const px = Math.min(4, Math.max(1, screen.shakePx));
      const ms = Math.min(250, Math.max(60, Math.round(screen.shakeMs)));
      try {
        const anim = stage.animate(
          [
            { transform: 'translate3d(0, 0, 0)' },
            { transform: `translate3d(-${px}px, 0, 0)` },
            { transform: `translate3d(${px}px, 0, 0)` },
            { transform: `translate3d(-${Math.max(1, Math.round(px * 0.5))}px, 0, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: ms, easing: 'ease-out', iterations: 1, fill: 'none' },
        );
        if (anim) registerAnimation(stage, anim);
      } catch {
        // ignore
      }
    }
  }

  // G6: Flash <= 120ms, <= 15% diện tích (viền sáng mảnh ở mép trên), 0 màu cứng
  if (screen.flashMs && screen.flashMs > 0 && document.body) {
    const ms = Math.min(120, Math.max(40, Math.round(screen.flashMs)));
    let overlay = document.getElementById(FLASH_OVERLAY_ID) as HTMLDivElement | null;
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = FLASH_OVERLAY_ID;
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.position = 'fixed';
      overlay.style.top = '0';
      overlay.style.left = '0';
      overlay.style.right = '0';
      overlay.style.height = '10vh';
      overlay.style.pointerEvents = 'none';
      overlay.style.opacity = '0';
      overlay.style.zIndex = 'var(--z-fx, 20)';
      overlay.style.background =
        'linear-gradient(180deg, color-mix(in srgb, var(--color-brand) 28%, transparent) 0%, transparent 100%)';
      document.body.appendChild(overlay);
    }
    if (typeof overlay.animate === 'function') {
      try {
        const anim = overlay.animate(
          [{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0 }],
          { duration: ms, easing: 'ease-out', iterations: 1, fill: 'none' },
        );
        if (anim) registerAnimation(overlay, anim);
      } catch {
        // ignore
      }
    }
  }
}

function playSoundPlan(
  plan: ResolvedJuicePlan,
  sound: JuiceSoundSpec,
  deps: JuiceExecuteDeps,
): void {
  const bank = getSfxBankForKit(deps.getSoundKit?.() ?? null);
  const resolved = bank?.resolvePlayParams({
    event: plan.event,
    cue: sound.cue,
    pitch: sound.pitch,
    gainDb: sound.gainDb,
    combo: plan.context.combo,
  });

  const sfxName = mapCueToSfxName(resolved?.cue ?? sound.cue);
  const playOpts: PlaySfxOptions = {};
  if (resolved) {
    playOpts.rate = resolved.rate;
    playOpts.jitter = false;
  } else {
    if (sound.pitch === 'combo-pentatonic' && typeof plan.context.combo === 'number') {
      playOpts.combo = plan.context.combo;
      playOpts.scale = 'pentatonic';
      playOpts.jitter = false;
    } else if (sound.pitch === 'fixed') {
      playOpts.jitter = false;
    } else if (sound.pitch === 'random-small') {
      playOpts.jitter = true;
    }
  }

  const dispatch = (adapter: SfxEngineAdapter | null) => {
    if (!adapter) return;
    try {
      adapter.play(sfxName, playOpts);
    } catch {
      // ignore
    }
  };

  const triggerNow = () => {
    if (deps.sfxEngine) {
      dispatch(deps.sfxEngine);
      return;
    }
    if (cachedSfxEngine) {
      dispatch(cachedSfxEngine);
      return;
    }
    void warmJuiceSfxEngine().then(dispatch);
  };

  // G2: Chỉ âm đuôi có quantize === 'eighth' mới nhận accentDelayMs; tiếng chạm L1 luôn 0ms
  const delayMs = sound.quantize === 'eighth' && plan.accentDelayMs > 0 ? plan.accentDelayMs : 0;
  if (delayMs > 0) {
    const timer = setTimeout(() => {
      pendingTimers.delete(timer);
      triggerNow();
    }, delayMs);
    pendingTimers.add(timer);
  } else {
    triggerNow();
  }
}

function isPointInsideCalmZone(x: number, y: number): boolean {
  if (typeof document === 'undefined') return false;
  const zones = document.querySelectorAll(CALM_ZONE_SELECTOR);
  for (let i = 0; i < zones.length; i++) {
    const rect = zones[i].getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      return true;
    }
  }
  return false;
}

function resolveVfxPoint(plan: ResolvedJuicePlan): { x: number; y: number } | null {
  if (plan.context.point) {
    return plan.context.point;
  }
  const anchor = plan.context.anchor;
  if (anchor) {
    const rect =
      typeof Element !== 'undefined' && anchor instanceof Element
        ? anchor.getBoundingClientRect()
        : (anchor as DOMRect);
    if (rect && rect.width > 0 && rect.height > 0) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }
  if (typeof document !== 'undefined') {
    const stage = document.querySelector('[data-ui="stage"]');
    if (stage) {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return { x: rect.left + rect.width / 2, y: rect.top + Math.min(180, rect.height / 3) };
      }
    }
  }
  if (typeof window !== 'undefined' && window.innerWidth > 0) {
    return { x: window.innerWidth / 2, y: Math.round(window.innerHeight * 0.35) };
  }
  return null;
}

function announceLiveCopy(plan: ResolvedJuicePlan): void {
  if (typeof document === 'undefined' || !document.body) return;
  const copy = plan.recipe.copy;
  if (!copy || !copy.aria) return;
  const pool = copy.pool;
  const text = plan.context.label ?? (pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : '');
  if (!text) return;

  let region = document.getElementById(LIVE_REGION_ID);
  if (!region) {
    region = document.createElement('div');
    region.id = LIVE_REGION_ID;
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    region.className = 'sr-only';
    document.body.appendChild(region);
  }
  if (region.textContent !== text) {
    region.textContent = text;
  }
}

/**
 * Thực thi kế hoạch phản hồi đã được giải quyết & duyệt bởi Governor.
 * - WAAPI chỉ dùng transform/opacity, không chặn input (G4), tự tôn trọng reduced-motion (G19).
 * - Âm thanh luôn đi qua sfxEngine + sfxBank.
 * - Hạt qua fxCanvas (emit), tránh chồng vùng đọc tĩnh (INV-SK-07).
 */
export function executeJuicePlan(plan: ResolvedJuicePlan, deps: JuiceExecuteDeps = {}): void {
  if (plan.suppressed) return;

  const reducedMotion = deps.isReducedMotion ? deps.isReducedMotion() : isDomReducedMotion();
  const { recipe } = plan;

  // Đọc layout (getBoundingClientRect) TRƯỚC mọi thao tác ghi DOM / animate để tránh forced synchronous layout
  const popLabel =
    typeof plan.context.label === 'string' && plan.context.label.trim().length > 0 && POP_EVENTS.has(plan.event)
      ? plan.context.label.trim()
      : null;
  const vfx = recipe.vfx ?? (plan.event === 'answer.near' ? NEAR_FALLBACK_VFX : undefined);
  const hapticFallback = recipe.haptic === undefined ? ANSWER_HAPTIC_FALLBACK[plan.event] : undefined;
  let vfxPoint: { x: number; y: number } | null = null;
  let popPoint: { x: number; y: number } | null = null;
  let hapticAllowed = false;
  if ((vfx || popLabel || hapticFallback !== undefined) && !reducedMotion) {
    const pt = resolveVfxPoint(plan);
    if (pt && !isPointInsideCalmZone(pt.x, pt.y)) {
      if (vfx) vfxPoint = pt;
      if (popLabel) popPoint = pt;
      hapticAllowed = hapticFallback !== undefined;
    }
  }

  if (recipe.motion) {
    runMotion(recipe.motion, plan.context.anchor, reducedMotion);
  }

  if (recipe.screen) {
    runScreenEffects(recipe.screen, reducedMotion);
  }

  if (recipe.sound) {
    playSoundPlan(plan, recipe.sound, deps);
  }

  if (vfx && vfxPoint) {
    const [minCount, maxCount] = vfx.count;
    const count =
      maxCount <= minCount
        ? maxCount
        : minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
    if (count > 0) {
      const emitFn = deps.emitFn ?? emit;
      emitFn(mapVfxPreset(vfx.preset), {
        x: vfxPoint.x,
        y: vfxPoint.y,
        count,
      });
    }
  }

  if (popLabel && popPoint) {
    const popFn = deps.numberPopFn ?? numberPop;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
    const estWidth = Math.round(popLabel.length * 10);
    const halfW = Math.round(estWidth / 2);
    const x =
      vw > 0
        ? Math.max(24, Math.min(vw - 24 - estWidth, Math.round(popPoint.x - halfW)))
        : Math.round(popPoint.x - halfW);
    const isMilestone = MILESTONE_POP_EVENTS.has(plan.event);
    popFn(popLabel, {
      x,
      y: Math.max(48, Math.round(popPoint.y - 12)),
      durationMs: isMilestone ? 900 : undefined,
      forceMilestone: isMilestone,
    });
  }

  if (recipe.haptic !== undefined) {
    const hapticFn = deps.hapticFn ?? haptic;
    hapticFn(recipe.haptic);
  } else if (hapticAllowed && hapticFallback !== undefined) {
    const hapticFn = deps.hapticFn ?? haptic;
    hapticFn(hapticFallback);
  }

  if (recipe.copy?.aria) {
    announceLiveCopy(plan);
  }
}

export function resetJuiceExecutorForTests(): void {
  for (const timer of pendingTimers) {
    clearTimeout(timer);
  }
  pendingTimers.clear();
  for (const anim of Array.from(activeAnimations)) {
    try {
      anim.cancel();
    } catch {
      // ignore
    }
  }
  activeAnimations.clear();
  cachedSoundKit = null;
  cachedSfxBank = null;
  cachedSfxEngine = null;
  sfxEnginePromise = null;
  if (typeof document !== 'undefined') {
    document.getElementById(LIVE_REGION_ID)?.remove();
    document.getElementById(FLASH_OVERLAY_ID)?.remove();
  }
}
