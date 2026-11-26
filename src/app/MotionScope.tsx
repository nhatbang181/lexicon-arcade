import React from 'react';
import { MotionConfig } from 'motion/react';
import { useMotionPref } from '../design/fx/motionPref';

/** Bọc `MotionConfig` riêng cho các route nạp lười để `#/` không phải kéo `motion/react` vào entry bundle. */
export const MotionScope: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { reducedMotion } = useMotionPref();
  return <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>;
};
