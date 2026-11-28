import React from 'react';
import type { SkillColor } from '../components/Button';
import { CardMotion } from './CardMotion';
import { CardShadow } from './CardShadow';
import { CardSlot } from './CardSlot';
import { CardTilt } from './CardTilt';

export interface GameCardProps extends React.HTMLAttributes<HTMLDivElement> {
  skill?: SkillColor;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  elevated?: boolean;
  tilt?: boolean;
  maxTiltDeg?: number;
  calm?: boolean;
  examMode?: boolean;
  gyroEnabled?: boolean;
  uiHook?: string;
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

export const GameCard: React.FC<GameCardProps> = ({
  skill,
  padding = 'md',
  interactive = false,
  elevated = true,
  tilt = false,
  maxTiltDeg = 6,
  calm = false,
  examMode = false,
  gyroEnabled = false,
  uiHook = 'card',
  className = '',
  style,
  children,
  onClick,
  ...rest
}) => {
  const padClass = {
    none: 'p-0',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  }[padding];

  const accent = skill ? SKILL_VAR[skill] : undefined;
  const isInteractive = interactive || typeof onClick === 'function';

  const face = (
    <div
      className={`relative h-full rounded-[var(--radius-lg)] border ${padClass}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: accent
          ? `color-mix(in srgb, ${accent} 38%, var(--color-border))`
          : 'var(--color-border)',
        borderLeftWidth: accent ? '3px' : 'var(--border-w, 1px)',
        borderLeftColor: accent ?? 'var(--color-border)',
      }}
    >
      <CardShadow elevated={elevated} examMode={examMode} />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );

  return (
    <CardSlot
      uiHook={uiHook}
      interactive={isInteractive}
      calm={calm}
      onClick={onClick}
      className={`rounded-[var(--radius-lg)] ${className}`}
      style={style}
      {...rest}
    >
      {tilt ? (
        <CardTilt
          maxTiltDeg={maxTiltDeg}
          calm={calm}
          examMode={examMode}
          gyroEnabled={gyroEnabled}
        >
          <CardMotion calm={calm || examMode}>{face}</CardMotion>
        </CardTilt>
      ) : (
        face
      )}
    </CardSlot>
  );
};
