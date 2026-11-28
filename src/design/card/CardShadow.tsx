import React from 'react';
import { useMotionPref } from '../fx/motionPref';

export interface CardShadowProps {
  elevated?: boolean;
  pressed?: boolean;
  examMode?: boolean;
  className?: string;
}

/**
 * Lớp bóng tách biệt (chỉ dùng opacity/token tĩnh, không animate box-shadow — AP-10).
 * Khi giảm chuyển động: 0 transform.
 */
export const CardShadow: React.FC<CardShadowProps> = ({
  elevated = true,
  pressed = false,
  examMode = false,
  className = '',
}) => {
  const { reducedMotion } = useMotionPref();
  if (!elevated || examMode) return null;

  return (
    <span
      aria-hidden="true"
      data-card-shadow="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-150 ${className}`}
      style={{
        boxShadow: pressed ? 'var(--shadow-press)' : 'var(--shadow-card)',
        opacity: reducedMotion ? 0.85 : pressed ? 0.65 : 1,
      }}
    />
  );
};
