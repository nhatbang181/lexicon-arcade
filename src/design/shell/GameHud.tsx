import React from 'react';
import { SlotHost } from './SlotHost';

export interface GameHudProps {
  left: React.ReactNode;
  right?: React.ReactNode;
  center?: React.ReactNode;
  className?: string;
  slotMeta?: Record<string, unknown>;
}

/**
 * Thanh đầu phiên luyện chuẩn 56px (`h-14`, `data-ui="hud"`).
 * Bảo toàn ngưỡng `cardTop <= 80px` trên 375×667 (BA-SK-23) và cho phép skin trang trí qua `HudSkin`.
 */
export const GameHud: React.FC<GameHudProps> = ({
  left,
  right,
  center,
  className = '',
  slotMeta,
}) => {
  const defaultHud = (
    <header
      data-ui="hud"
      className={`h-14 px-3 sm:px-4 border-b flex items-center justify-between gap-2 sm:gap-3 shrink-0 ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">{left}</div>
      {center && <div className="hidden md:flex items-center gap-2 min-w-0">{center}</div>}
      {right && <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">{right}</div>}
    </header>
  );

  return (
    <SlotHost
      name="HudSkin"
      slotProps={{ left, center, right, ...(slotMeta ?? {}) }}
      fallback={defaultHud}
    />
  );
};
