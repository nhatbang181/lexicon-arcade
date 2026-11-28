import type { MotionGrammar } from '../../skins/_contract/types';
import { DEFAULT_MOTION } from '../../skins/_contract/defaults';

export interface CardFeelConfig {
  followK: number;
  tiltK: number;
  perspective: number;
  tiltMaxDesktop: number;
  tiltMaxTouch: number;
  willChangeReleaseMs: number;
  sleepEpsilon: number;
  maxIdleCards: number;
  quantizePx?: number;
  quantizeDeg?: number;
}

export const CARD_FEEL_DEFAULTS: Readonly<CardFeelConfig> = {
  followK: DEFAULT_MOTION.card.followK,
  tiltK: DEFAULT_MOTION.card.tiltK,
  perspective: DEFAULT_MOTION.card.perspective,
  tiltMaxDesktop: DEFAULT_MOTION.card.tiltMax,
  tiltMaxTouch: 6,
  willChangeReleaseMs: 300,
  sleepEpsilon: 0.02,
  maxIdleCards: 6,
};

export function cardFeelFromMotion(motion?: MotionGrammar | null): CardFeelConfig {
  if (!motion) return { ...CARD_FEEL_DEFAULTS };
  return {
    followK: motion.card.followK,
    tiltK: motion.card.tiltK,
    perspective: motion.card.perspective,
    tiltMaxDesktop: Math.max(0, Math.min(15, motion.card.tiltMax)),
    tiltMaxTouch: Math.max(0, Math.min(6, motion.card.tiltMax)),
    willChangeReleaseMs: CARD_FEEL_DEFAULTS.willChangeReleaseMs,
    sleepEpsilon: CARD_FEEL_DEFAULTS.sleepEpsilon,
    maxIdleCards: CARD_FEEL_DEFAULTS.maxIdleCards,
    quantizePx: motion.quantizePx,
    quantizeDeg: motion.quantizeDeg,
  };
}

export function clampTilt(deg: number, maxDeg: number): number {
  const cap = Math.max(0, maxDeg);
  return Math.max(-cap, Math.min(cap, deg));
}

export function quantizeValue(value: number, step?: number): number {
  if (!step || !Number.isFinite(step) || step <= 0) return value;
  return Math.round(value / step) * step;
}

export function expDecayLerp(current: number, target: number, k: number, dtSec: number): number {
  if (dtSec <= 0) return current;
  const alpha = 1 - Math.exp(-Math.max(1, k) * Math.min(0.05, dtSec));
  return current + (target - current) * alpha;
}

export async function requestCardGyroPermission(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const DevOri = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
    | undefined;
  if (!DevOri) return false;
  if (typeof DevOri.requestPermission === 'function') {
    try {
      const result = await DevOri.requestPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}
