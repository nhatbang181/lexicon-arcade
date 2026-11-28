import React, { useState } from 'react';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import { getAtmosphereAssetBaseUrl } from './cache';
import { ATMOSPHERE_PRESETS, type AtmosphereId } from './types';

export type ThemeAccentSlot = 'streak' | 'xp' | 'focus' | 'emblem';

export interface ThemeAccentIconProps {
  slot: ThemeAccentSlot;
  /** Cố định chiều rộng & chiều cao tính bằng pixel để không nhảy bố cục. */
  size: number;
  /** Icon phẳng gốc (dùng ở Bản 0 hoặc khi ảnh chưa tải được). */
  fallback: React.ReactNode;
  /** Ghi đè chủ đề khi cần hiển thị trước trong ngăn chọn. */
  atmosphere?: AtmosphereId;
  className?: string;
}

export const ThemeAccentIcon: React.FC<ThemeAccentIconProps> = ({
  slot,
  size,
  fallback,
  atmosphere: atmosphereProp,
  className,
}) => {
  const ctx = useAtmosphere();
  const space = atmosphereProp ?? ctx.effectiveAtmosphere;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (space === 'standard') {
    return <>{fallback}</>;
  }

  const preset = ATMOSPHERE_PRESETS[space];
  const relPath = slot === 'emblem' ? preset.emblemPath : preset.uiIcons?.[slot] ?? null;
  if (!relPath) {
    return <>{fallback}</>;
  }

  const src = `${getAtmosphereAssetBaseUrl()}vault/atmosphere/${relPath}`;
  if (failedSrc === src) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`object-contain shrink-0 ${className ?? ''}`.trim()}
      style={{ width: size, height: size }}
    />
  );
};
