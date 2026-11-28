import React, { useEffect, useId, useRef } from 'react';
import { useFxTier } from '../fx/fxTier';
import { useMotionPref } from '../fx/motionPref';
import { CARD_FEEL_DEFAULTS, clampTilt, expDecayLerp, quantizeValue } from './feel';
import { sleepCard, wakeCard } from './ticker';

export interface CardTiltProps {
  maxTiltDeg?: number;
  maxTouchTiltDeg?: number;
  tiltK?: number;
  perspective?: number;
  quantizeDeg?: number;
  disabled?: boolean;
  calm?: boolean;
  examMode?: boolean;
  /** Bật nghiêng theo con quay hồi chuyển (mặc định TẮT, chỉ bật khi người dùng chọn). */
  gyroEnabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Lớp nghiêng 3D (rotX / rotY) tách riêng, chạy chung trên `cardTicker`.
 * - Tắt hoàn toàn khi `reducedMotion`, `calm`, `examMode` hoặc bậc thấp -> 0 transform, 0 rAF.
 * - Mobile: touch-tilt <= 6° với `touch-action: pan-y` để không chặn cuộn dọc.
 * - Gyroscope: tắt mặc định (opt-in).
 */
export const CardTilt: React.FC<CardTiltProps> = ({
  maxTiltDeg = CARD_FEEL_DEFAULTS.tiltMaxDesktop,
  maxTouchTiltDeg = CARD_FEEL_DEFAULTS.tiltMaxTouch,
  tiltK = CARD_FEEL_DEFAULTS.tiltK,
  perspective = CARD_FEEL_DEFAULTS.perspective,
  quantizeDeg,
  disabled = false,
  calm = false,
  examMode = false,
  gyroEnabled = false,
  className = '',
  children,
}) => {
  const { reducedMotion } = useMotionPref();
  const fx = useFxTier({ examMode });
  const id = useId();
  const elRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const curRef = useRef({ rx: 0, ry: 0 });
  const tgtRef = useRef({ rx: 0, ry: 0 });

  const canTilt =
    !reducedMotion &&
    !disabled &&
    !calm &&
    !examMode &&
    fx.tier !== 'exam' &&
    fx.tier !== 'reduced' &&
    fx.tier !== 'low';

  const startConvergence = () => {
    if (!canTilt) return;
    const el = elRef.current;
    if (!el) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    el.style.willChange = 'transform';

    wakeCard(`tilt:${id}`, (dtSec) => {
      const node = elRef.current;
      if (!node) return false;
      const c = curRef.current;
      const t = tgtRef.current;
      c.rx = expDecayLerp(c.rx, t.rx, tiltK, dtSec);
      c.ry = expDecayLerp(c.ry, t.ry, tiltK, dtSec);

      const settled =
        Math.abs(c.rx - t.rx) < CARD_FEEL_DEFAULTS.sleepEpsilon &&
        Math.abs(c.ry - t.ry) < CARD_FEEL_DEFAULTS.sleepEpsilon;
      if (settled) {
        c.rx = t.rx;
        c.ry = t.ry;
      }

      if (Math.abs(c.rx) < 0.03 && Math.abs(c.ry) < 0.03) {
        node.style.transform = '';
      } else {
        const qx = quantizeValue(c.rx, quantizeDeg);
        const qy = quantizeValue(c.ry, quantizeDeg);
        node.style.transform = `perspective(${perspective}px) rotateX(${qx.toFixed(2)}deg) rotateY(${qy.toFixed(2)}deg)`;
      }

      if (settled) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          if (elRef.current) elRef.current.style.willChange = 'auto';
        }, CARD_FEEL_DEFAULTS.willChangeReleaseMs);
        return false;
      }
      return true;
    });
  };

  useEffect(() => {
    if (!canTilt) {
      sleepCard(`tilt:${id}`);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      curRef.current = { rx: 0, ry: 0 };
      tgtRef.current = { rx: 0, ry: 0 };
      if (elRef.current) {
        elRef.current.style.transform = '';
        elRef.current.style.willChange = 'auto';
      }
    }
  }, [canTilt, id]);

  useEffect(() => {
    if (!canTilt || !gyroEnabled || typeof window === 'undefined') return;
    const touchCap = Math.min(6, Math.max(0, maxTouchTiltDeg));
    const onOrientation = (e: DeviceOrientationEvent) => {
      const beta = typeof e.beta === 'number' ? e.beta : 0;
      const gamma = typeof e.gamma === 'number' ? e.gamma : 0;
      tgtRef.current = {
        rx: clampTilt((beta - 45) * 0.15, touchCap),
        ry: clampTilt(gamma * 0.2, touchCap),
      };
      startConvergence();
    };
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canTilt, gyroEnabled, maxTouchTiltDeg]);

  useEffect(() => {
    return () => {
      sleepCard(`tilt:${id}`);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [id]);

  const applyPointerTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const cap = e.pointerType === 'touch' ? Math.min(6, Math.max(0, maxTouchTiltDeg)) : maxTiltDeg;
    tgtRef.current = {
      rx: clampTilt(-ny * cap * 2, cap),
      ry: clampTilt(nx * cap * 2, cap),
    };
    startConvergence();
  };

  const resetTilt = () => {
    if (!canTilt) return;
    tgtRef.current = { rx: 0, ry: 0 };
    startConvergence();
  };

  return (
    <div
      ref={elRef}
      data-skin-tilt="true"
      onPointerMove={applyPointerTilt}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') applyPointerTilt(e);
      }}
      onPointerUp={resetTilt}
      onPointerCancel={resetTilt}
      onPointerLeave={resetTilt}
      className={`h-full ${className}`}
      style={{ touchAction: 'pan-y' }}
    >
      {children}
    </div>
  );
};
