import React, { useEffect, useRef } from 'react';
import { useMotionPref } from '../fx/motionPref';
import { juice } from '../juice';
import { useSkin } from './useSkin';

export interface RouteTransitionProps {
  routeKey: string;
  className?: string;
  children: React.ReactNode;
}

function isIosStandalonePwa(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);
  return isIos && standalone;
}

/**
 * Chuyển màn nhẹ nhàng chỉ gắn trên vùng `<main>` (BA-SK-15):
 * - Không chụp cả `<html>` để tránh chớp trắng trên iPhone PWA.
 * - Fallback chuyển động mượt khi trình duyệt chưa có View Transitions hoặc đang giảm chuyển động.
 */
export const RouteTransition: React.FC<RouteTransitionProps> = ({
  routeKey,
  className = '',
  children,
}) => {
  const { reducedMotion } = useMotionPref();
  const { motion } = useSkin();
  const prevRouteRef = useRef<string>(routeKey);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;
    if (reducedMotion) return;

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished?: Promise<void> };
    };
    const canViewTransition =
      typeof doc.startViewTransition === 'function' && !isIosStandalonePwa();

    if (canViewTransition) {
      try {
        doc.startViewTransition(() => {
          // Vùng <main> tự chuyển mềm với view-transition-name riêng
        });
      } catch {
        // Fallback sang hiệu ứng bình thường
      }
    }

    juice('route.enter', { anchor: containerRef.current });
  }, [routeKey, reducedMotion]);

  return (
    <div
      ref={containerRef}
      key={routeKey}
      data-route-style={motion.routeStyle}
      className={`${reducedMotion ? '' : 'shell-route-in'} ${className}`.trim()}
      style={
        reducedMotion || isIosStandalonePwa()
          ? undefined
          : ({ viewTransitionName: 'lexicon-main' } as React.CSSProperties)
      }
    >
      {children}
    </div>
  );
};
