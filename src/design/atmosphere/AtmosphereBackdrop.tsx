import React from 'react';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import type { AtmosphereId } from './types';

export interface AtmosphereBackdropProps {
  atmosphere?: AtmosphereId;
}

/**
 * Lớp nền ánh sáng thuần CSS 0 KB (không dùng ảnh nền), cố định ở z-index: -2.
 * Ở Phòng thi (`standard`) không tạo thêm nút DOM nào.
 */
export const AtmosphereBackdrop: React.FC<AtmosphereBackdropProps> = ({
  atmosphere: atmosphereProp,
}) => {
  const ctx = useAtmosphere();
  const space = atmosphereProp ?? ctx.effectiveAtmosphere;

  if (space === 'standard') return null;

  return (
    <div
      aria-hidden="true"
      data-testid="atmosphere-backdrop"
      data-atmosphere-backdrop={space}
      className={`atmosphere-mesh-${space} fixed inset-0 pointer-events-none`}
      style={{ zIndex: -2 }}
    />
  );
};
