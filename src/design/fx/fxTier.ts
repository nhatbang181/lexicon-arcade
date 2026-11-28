import { useSyncExternalStore } from 'react';
import { getMotionPrefSnapshot, isReducedMotionActive, useMotionPref } from './motionPref';

export type FxTier = 'full' | 'medium' | 'low' | 'reduced' | 'exam';

/**
 * 4 Mức Hiệu Năng Thích Ứng (02-CO-CHE §4.2):
 * - 3: Ultra Atelier ('full', PC/iPad cấu hình tốt)
 * - 2: Smooth 60fps ('medium', mặc định mobile)
 * - 1: Deep Focus ('low' | 'reduced')
 * - 0: Exam Room ('exam')
 */
export type FxTierLevel = 0 | 1 | 2 | 3;

export interface FxTierCapabilities {
  tier: FxTier;
  /** Bậc số chuẩn hoá 0..3 (Tier 0 = Exam, Tier 1 = Deep Focus, Tier 2 = Smooth, Tier 3 = Ultra Atelier). */
  tierLevel: FxTierLevel;
  /** E0: phản hồi học (màu, icon, đáp án đúng) — không bao giờ cắt trừ Exam. */
  allowE0: boolean;
  /** Rung ngang thẻ khi sai (tắt ở reduced/exam). */
  allowShake: boolean;
  /** E1 trượt/spring (ở low/reduced đổi sang fade 100 ms). */
  allowE1Slide: boolean;
  /** E2 trang trí sống (nghiêng/specular LiveCard, Lexi chuyển động đầy đủ). */
  allowE2Living: boolean;
  /** Hiệu ứng ánh nhũ đơn thẻ (chỉ bật ở Tier 3 'full'). */
  allowFoilSingleCard: boolean;
  /** Âm thanh Foley xúc giác siêu nhẹ (tắt ở Exam & Reduced). */
  allowFoleySfx: boolean;
  /** Cho phép backdrop-filter: blur() trên vùng cuộn (tắt từ Tier 2 trở xuống). */
  allowScrollBackdropBlur: boolean;
  /** Cho phép mix-blend-mode trên danh sách (tắt từ Tier 2 trở xuống). */
  allowListBlendMode: boolean;
  /** Bật canvas hạt Kenney. */
  allowParticles: boolean;
  maxParticles: number;
  /** E3 lễ hội (confetti, tia sáng mốc lớn). */
  allowE3: boolean;
  maxConfetti: number;
  canvasMaxDpr: number;
  /** Governor v2: cho phép lớp hạt nền AmbientCanvas (tắt ở Tier 0/1). */
  allowAmbientCanvas: boolean;
  /** Governor v2: giới hạn FPS cho AmbientCanvas (0 / 24 / 30). */
  ambientFpsCap: number;
  /** Governor v2: giới hạn DPR cho AmbientCanvas (khóa 1.0). */
  ambientDprCap: number;
}

interface FrameSample {
  ts: number;
  deltaMs: number;
}

const WINDOW_FPS_MS = 3_000;
const WINDOW_SPIKE_MS = 5_000;
const UPGRADE_COOLDOWN_MS = 30_000;
const MILD_SPIKE_MS = 28;
const SEVERE_SPIKE_MS = 50;

let samples: FrameSample[] = [];
let runtimeTier: 'full' | 'medium' | 'low' = detectInitialHardwareTier();
let lastTransitionTs = 0;
let interactionPausedUntil = 0;
const tierListeners = new Set<() => void>();

/**
 * Governor v2 (BA-14): tạm dừng vẽ AmbientCanvas trong `ms` (mặc định 120ms) khi người học
 * bấm phím / chạm đáp án để giữ Frame 1 < 16ms và INP <= 200ms.
 */
export function pauseForInteraction(ms = 120, now = Date.now()): void {
  if (!Number.isFinite(ms) || ms <= 0) return;
  interactionPausedUntil = Math.max(interactionPausedUntil, now + ms);
}

export function isInteractionPaused(now = Date.now()): boolean {
  return now < interactionPausedUntil;
}

export function detectInitialHardwareTier(): 'full' | 'medium' {
  if (typeof navigator === 'undefined') return 'full';
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
  const mem =
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory!
      : 8;
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'full';
}

function notifyTier(): void {
  for (const fn of tierListeners) fn();
}

export function subscribeFxTier(listener: () => void): () => void {
  tierListeners.add(listener);
  return () => tierListeners.delete(listener);
}

/**
 * Ghi nhận một mẫu thời gian khung hình (ms) từ vòng rAF khi đang có animation.
 * Theo 02-CO-CHE §4.2 & 13-ANIMATION §3:
 * - ≥ 3 frame > 50 ms trong 5 s HOẶC FPS < 40 trong 3 s -> hạ ngay xuống 'low' (Tier 1)
 * - Ở 'full' (Tier 3): ≥ 3 frame > 28 ms trong 5 s HOẶC FPS < 50 trong 3 s -> hạ ngay xuống 'medium' (Tier 2)
 * - Chỉ nâng bậc lại sau cooldown 30 s ổn định (tránh nhảy qua lại).
 */
export function reportFrameSample(deltaMs: number, now = performance.now()): void {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
  samples.push({ ts: now, deltaMs });

  const cutoffSpike = now - WINDOW_SPIKE_MS;
  while (samples.length > 0 && samples[0].ts < cutoffSpike) {
    samples.shift();
  }

  let severeSpikeCount = 0;
  let mildSpikeCount = 0;
  for (const s of samples) {
    if (s.deltaMs > SEVERE_SPIKE_MS) severeSpikeCount++;
    if (s.deltaMs > MILD_SPIKE_MS) mildSpikeCount++;
  }

  const recent3s = samples.filter((s) => s.ts >= now - WINDOW_FPS_MS);
  const avgDelta =
    recent3s.length >= 6 ? recent3s.reduce((acc, s) => acc + s.deltaMs, 0) / recent3s.length : 16.6;
  const avgFps = avgDelta > 0 ? 1000 / avgDelta : 60;

  let next = runtimeTier;
  if (severeSpikeCount >= 3 || (recent3s.length >= 6 && avgFps < 40)) {
    next = 'low';
  } else if (
    runtimeTier === 'full' &&
    (mildSpikeCount >= 3 || (recent3s.length >= 6 && avgFps < 50))
  ) {
    next = 'medium';
  } else if (recent3s.length >= 12 && avgFps >= 55 && severeSpikeCount === 0 && mildSpikeCount === 0) {
    const hwCap = detectInitialHardwareTier();
    if (now - lastTransitionTs >= UPGRADE_COOLDOWN_MS) {
      if (runtimeTier === 'low') next = 'medium';
      else if (runtimeTier === 'medium' && hwCap === 'full') next = 'full';
    }
  }

  if (next !== runtimeTier) {
    lastTransitionTs = now;
    runtimeTier = next;
    notifyTier();
  }
}

export function getRuntimeFxTier(): 'full' | 'medium' | 'low' {
  return runtimeTier;
}

export function resolveFxTier(options?: {
  examMode?: boolean;
  reducedMotion?: boolean;
  disableParticles?: boolean;
  runtime?: 'full' | 'medium' | 'low';
}): FxTier {
  if (options?.examMode) return 'exam';
  const reduced = options?.reducedMotion ?? isReducedMotionActive();
  if (reduced) return 'reduced';
  const noParticles = options?.disableParticles ?? getMotionPrefSnapshot().disableParticles;
  if (noParticles) return 'low';
  return options?.runtime ?? runtimeTier;
}

export function getFxCapabilities(tier: FxTier): FxTierCapabilities {
  switch (tier) {
    case 'exam':
      return {
        tier,
        tierLevel: 0,
        allowE0: false,
        allowShake: false,
        allowE1Slide: false,
        allowE2Living: false,
        allowFoilSingleCard: false,
        allowFoleySfx: false,
        allowScrollBackdropBlur: false,
        allowListBlendMode: false,
        allowParticles: false,
        maxParticles: 0,
        allowE3: false,
        maxConfetti: 0,
        canvasMaxDpr: 1,
        allowAmbientCanvas: false,
        ambientFpsCap: 0,
        ambientDprCap: 1.0,
      };
    case 'reduced':
      return {
        tier,
        tierLevel: 1,
        allowE0: true,
        allowShake: false,
        allowE1Slide: false,
        allowE2Living: false,
        allowFoilSingleCard: false,
        allowFoleySfx: false,
        allowScrollBackdropBlur: false,
        allowListBlendMode: false,
        allowParticles: false,
        maxParticles: 0,
        allowE3: false,
        maxConfetti: 0,
        canvasMaxDpr: 1,
        allowAmbientCanvas: false,
        ambientFpsCap: 0,
        ambientDprCap: 1.0,
      };
    case 'low':
      return {
        tier,
        tierLevel: 1,
        allowE0: true,
        allowShake: true,
        allowE1Slide: false,
        allowE2Living: false,
        allowFoilSingleCard: false,
        allowFoleySfx: true,
        allowScrollBackdropBlur: false,
        allowListBlendMode: false,
        allowParticles: false,
        maxParticles: 0,
        allowE3: false,
        maxConfetti: 0,
        canvasMaxDpr: 1,
        allowAmbientCanvas: false,
        ambientFpsCap: 0,
        ambientDprCap: 1.0,
      };
    case 'medium':
      return {
        tier,
        tierLevel: 2,
        allowE0: true,
        allowShake: true,
        allowE1Slide: true,
        allowE2Living: false,
        allowFoilSingleCard: false,
        allowFoleySfx: true,
        allowScrollBackdropBlur: false,
        allowListBlendMode: false,
        allowParticles: true,
        maxParticles: 18,
        allowE3: true,
        maxConfetti: 40,
        canvasMaxDpr: 1.5,
        allowAmbientCanvas: true,
        ambientFpsCap: 24,
        ambientDprCap: 1.0,
      };
    case 'full':
    default:
      return {
        tier: 'full',
        tierLevel: 3,
        allowE0: true,
        allowShake: true,
        allowE1Slide: true,
        allowE2Living: true,
        allowFoilSingleCard: true,
        allowFoleySfx: true,
        allowScrollBackdropBlur: true,
        allowListBlendMode: true,
        allowParticles: true,
        maxParticles: 40,
        allowE3: true,
        maxConfetti: 120,
        canvasMaxDpr: 2,
        allowAmbientCanvas: true,
        ambientFpsCap: 30,
        ambientDprCap: 1.0,
      };
  }
}

export function getCurrentFxCapabilities(examMode = false): FxTierCapabilities {
  return getFxCapabilities(resolveFxTier({ examMode }));
}

/** Dành cho unit test đặt lại bộ đo FPS & bậc FX (02-CO-CHE §4.2). */
export function resetFxTierForTests(initial: 'full' | 'medium' | 'low' = 'full'): void {
  samples = [];
  runtimeTier = initial;
  lastTransitionTs = 0;
  interactionPausedUntil = 0;
  notifyTier();
}

/** Alias giữ tương thích ngược với các bài test trước Phase 7. */
export function resetFxTierForTest(initial: 'full' | 'medium' | 'low' = 'full'): void {
  resetFxTierForTests(initial);
}

export function useFxTier(options?: { examMode?: boolean }): FxTierCapabilities {
  const { reducedMotion, disableParticles } = useMotionPref();
  const rt = useSyncExternalStore<'full' | 'medium' | 'low'>(
    subscribeFxTier,
    getRuntimeFxTier,
    () => 'full',
  );
  const tier = resolveFxTier({
    examMode: options?.examMode,
    reducedMotion,
    disableParticles,
    runtime: rt,
  });
  return getFxCapabilities(tier);
}
