import React from 'react';
import type { SkillColor } from '../components/Button';
import { CardTilt } from './CardTilt';

export interface HubCardProps extends React.HTMLAttributes<HTMLDivElement> {
  skill?: SkillColor;
  comingSoon?: boolean;
  tilt?: boolean;
  gyroEnabled?: boolean;
}

const SKILL_VAR: Record<SkillColor, string> = {
  vocab: 'var(--color-vocab)',
  listening: 'var(--color-listening)',
  reading: 'var(--color-reading)',
  writing: 'var(--color-writing)',
  speaking: 'var(--color-speaking)',
  exam: 'var(--color-exam)',
  info: 'var(--color-info)',
};

/**
 * Thẻ chế độ luyện trong Sảnh 6 Khu (`data-ui="hub-item"`).
 * Bọc `CardTilt` nhẹ (tự ngủ 0 rAF khi yên, tắt hoàn toàn khi reduced-motion) và giữ nguyên nút con bên trong.
 */
export const HubCard: React.FC<HubCardProps> = ({
  skill = 'info',
  comingSoon = false,
  tilt = true,
  gyroEnabled = false,
  className = '',
  style,
  children,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  ...rest
}) => {
  const accent = SKILL_VAR[skill];

  const clearPressed = (el: HTMLDivElement) => {
    if (el.hasAttribute('data-pressed')) el.removeAttribute('data-pressed');
  };

  const inner = (
    <div
      data-ui="hub-item"
      onClick={onClick}
      onPointerDown={(e) => {
        e.currentTarget.setAttribute('data-pressed', 'true');
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        clearPressed(e.currentTarget);
        onPointerUp?.(e);
      }}
      onPointerCancel={(e) => {
        clearPressed(e.currentTarget);
        onPointerCancel?.(e);
      }}
      onPointerLeave={(e) => {
        clearPressed(e.currentTarget);
        onPointerLeave?.(e);
      }}
      className={`h-full rounded-[var(--radius-lg)] border p-4 sm:p-5 cursor-pointer transition-colors duration-150 ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: comingSoon
          ? 'var(--color-border)'
          : `color-mix(in srgb, ${accent} 38%, var(--color-border))`,
        borderStyle: comingSoon ? 'dashed' : 'solid',
        borderLeftWidth: '3px',
        borderLeftColor: accent,
        boxShadow: 'var(--shadow-card)',
        touchAction: 'pan-y',
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );

  if (!tilt || comingSoon) return inner;

  return (
    <CardTilt maxTiltDeg={5} maxTouchTiltDeg={4} gyroEnabled={gyroEnabled}>
      {inner}
    </CardTilt>
  );
};
