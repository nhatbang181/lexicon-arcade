import React from 'react';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import { useMotionPref } from '../fx/motionPref';
import type { AtmosphereId } from './types';

export interface AtmosphereBackdropProps {
  atmosphere?: AtmosphereId;
  ultraSmooth?: boolean;
  reducedMotion?: boolean;
}

/**
 * Lớp nền ánh sáng thuần CSS 0 KB (không dùng ảnh nền), cố định ở z-index: -2.
 * Ở Bản 0 (`standard`) không tạo thêm nút DOM nào.
 */
export const AtmosphereBackdrop: React.FC<AtmosphereBackdropProps> = ({
  atmosphere: atmosphereProp,
  ultraSmooth: ultraSmoothProp,
  reducedMotion: reducedMotionProp,
}) => {
  const ctx = useAtmosphere();
  const motion = useMotionPref();

  const space = atmosphereProp ?? ctx.effectiveAtmosphere;
  const ultraSmooth = ultraSmoothProp ?? ctx.prefs.ultraSmooth;
  const reducedMotion = reducedMotionProp ?? motion.reducedMotion;

  if (space === 'standard') return null;

  const showBreatheRing = space === 'brainwave' && !ultraSmooth && !reducedMotion;

  return (
    <div
      aria-hidden="true"
      data-testid="atmosphere-backdrop"
      data-atmosphere-backdrop={space}
      className={`atmosphere-mesh-${space} fixed inset-0 pointer-events-none`}
      style={{ zIndex: -2 }}
    >
      {showBreatheRing && (
        <div
          data-testid="atmosphere-breathe-ring"
          className="atmosphere-breathe-ring absolute inset-0 m-auto w-[480px] h-[480px] max-w-[88vw] max-h-[88vw] rounded-full pointer-events-none"
          style={{
            border: '1px solid var(--color-info)',
            boxShadow: 'inset 0 0 80px color-mix(in srgb, var(--color-info) 30%, transparent)',
          }}
        />
      )}
    </div>
  );
};
