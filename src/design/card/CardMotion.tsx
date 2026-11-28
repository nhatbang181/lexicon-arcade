import React, { useEffect, useId, useRef } from 'react';
import { useMotionPref } from '../fx/motionPref';
import { CARD_FEEL_DEFAULTS, expDecayLerp, quantizeValue } from './feel';
import { sleepCard, wakeCard } from './ticker';

export interface CardMotionProps {
  x?: number;
  y?: number;
  rotZ?: number;
  scale?: number;
  followK?: number;
  quantizePx?: number;
  quantizeDeg?: number;
  disabled?: boolean;
  calm?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Lớp chuyển động vị trí / xoay phẳng / tỉ lệ đuổi theo slot bằng một ticker rAF chung.
 * Khi về trạng thái nghỉ (0, 0, 0, 1) sẽ xoá `transform` và gỡ `will-change` sau 300 ms.
 */
export const CardMotion: React.FC<CardMotionProps> = ({
  x = 0,
  y = 0,
  rotZ = 0,
  scale = 1,
  followK = CARD_FEEL_DEFAULTS.followK,
  quantizePx,
  quantizeDeg,
  disabled = false,
  calm = false,
  className = '',
  children,
}) => {
  const { reducedMotion } = useMotionPref();
  const id = useId();
  const elRef = useRef<HTMLDivElement | null>(null);
  const willChangeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRef = useRef({ x: 0, y: 0, rotZ: 0, scale: 1 });
  const targetRef = useRef({ x, y, rotZ, scale });
  targetRef.current = { x, y, rotZ, scale };

  const active = !reducedMotion && !disabled && !calm;

  useEffect(() => {
    const el = elRef.current;
    if (!active) {
      sleepCard(`motion:${id}`);
      if (willChangeTimerRef.current) {
        clearTimeout(willChangeTimerRef.current);
        willChangeTimerRef.current = null;
      }
      currentRef.current = { x: 0, y: 0, rotZ: 0, scale: 1 };
      if (el) {
        el.style.transform = '';
        el.style.willChange = 'auto';
      }
      return;
    }

    const cur = currentRef.current;
    const tgt = targetRef.current;
    const isAlreadyAtRest =
      Math.abs(cur.x - tgt.x) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
      Math.abs(cur.y - tgt.y) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
      Math.abs(cur.rotZ - tgt.rotZ) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
      Math.abs(cur.scale - tgt.scale) < 0.002;

    if (isAlreadyAtRest) return;

    if (willChangeTimerRef.current) {
      clearTimeout(willChangeTimerRef.current);
      willChangeTimerRef.current = null;
    }
    if (el) {
      el.style.willChange = 'transform';
    }

    wakeCard(`motion:${id}`, (dtSec) => {
      const node = elRef.current;
      if (!node) return false;
      const c = currentRef.current;
      const t = targetRef.current;

      c.x = expDecayLerp(c.x, t.x, followK, dtSec);
      c.y = expDecayLerp(c.y, t.y, followK, dtSec);
      c.rotZ = expDecayLerp(c.rotZ, t.rotZ, followK, dtSec);
      c.scale = expDecayLerp(c.scale, t.scale, followK, dtSec);

      const settled =
        Math.abs(c.x - t.x) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
        Math.abs(c.y - t.y) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
        Math.abs(c.rotZ - t.rotZ) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
        Math.abs(c.scale - t.scale) < 0.002;

      if (settled) {
        c.x = t.x;
        c.y = t.y;
        c.rotZ = t.rotZ;
        c.scale = t.scale;
      }

      const isIdentity =
        Math.abs(c.x) < 0.05 &&
        Math.abs(c.y) < 0.05 &&
        Math.abs(c.rotZ) < 0.05 &&
        Math.abs(c.scale - 1) < 0.002;

      if (isIdentity) {
        node.style.transform = '';
      } else {
        const qx = quantizeValue(c.x, quantizePx);
        const qy = quantizeValue(c.y, quantizePx);
        const qr = quantizeValue(c.rotZ, quantizeDeg);
        node.style.transform = `translate3d(${qx.toFixed(2)}px, ${qy.toFixed(2)}px, 0) rotate(${qr.toFixed(2)}deg) scale(${c.scale.toFixed(4)})`;
      }

      if (settled) {
        willChangeTimerRef.current = setTimeout(() => {
          willChangeTimerRef.current = null;
          if (elRef.current) elRef.current.style.willChange = 'auto';
        }, CARD_FEEL_DEFAULTS.willChangeReleaseMs);
        return false;
      }
      return true;
    });
  }, [active, x, y, rotZ, scale, followK, quantizePx, quantizeDeg, id]);

  useEffect(() => {
    return () => {
      sleepCard(`motion:${id}`);
      if (willChangeTimerRef.current) {
        clearTimeout(willChangeTimerRef.current);
      }
    };
  }, [id]);

  return (
    <div ref={elRef} data-card-motion="true" className={`h-full ${className}`}>
      {children}
    </div>
  );
};
