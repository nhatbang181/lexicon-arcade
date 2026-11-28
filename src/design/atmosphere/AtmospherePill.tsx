import React from 'react';
import { Play, Sparkles } from 'lucide-react';
import {
  useAtmosphere,
  type AtmosphereAudioStatus,
} from '../../app/providers/AtmosphereProvider';
import { ThemeAccentIcon } from './ThemeAccentIcon';
import { ATMOSPHERE_PRESETS } from './types';

export interface AtmospherePillProps {
  variant: 'mobile' | 'desktop';
}

const StatusBars: React.FC<{ status: AtmosphereAudioStatus }> = ({ status }) => {
  if (status === 'blocked') {
    return (
      <span className="relative inline-flex items-center justify-center" aria-hidden="true">
        <Play className="w-3.5 h-3.5" style={{ color: 'var(--color-partial)' }} />
        <span
          className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full"
          style={{ backgroundColor: 'var(--color-partial)' }}
        />
      </span>
    );
  }

  if (status === 'playing') {
    return (
      <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
        <span
          className="w-[3px] rounded-full"
          style={{ height: 8, backgroundColor: 'var(--color-info)' }}
        />
        <span
          className="w-[3px] rounded-full"
          style={{ height: 14, backgroundColor: 'var(--color-info)' }}
        />
        <span
          className="w-[3px] rounded-full"
          style={{ height: 10, backgroundColor: 'var(--color-info)' }}
        />
      </span>
    );
  }

  if (status === 'ducked') {
    return (
      <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
        <span
          className="w-[3px] rounded-full"
          style={{ height: 4, backgroundColor: 'var(--color-text-dim)' }}
        />
        <span
          className="w-[3px] rounded-full"
          style={{ height: 6, backgroundColor: 'var(--color-text-dim)' }}
        />
        <span
          className="w-[3px] rounded-full"
          style={{ height: 4, backgroundColor: 'var(--color-text-dim)' }}
        />
      </span>
    );
  }

  return null;
};

/**
 * Nút mở Không gian học:
 * - Di động: đúng 44×44 shrink-0 ngoài cùng bên phải thanh trên cùng (0px tràn ngang).
 * - Máy tính: thanh 44px phía trên thẻ Chuỗi/XP bên thanh bên, hiện huy hiệu 3D 20×20.
 */
export const AtmospherePill: React.FC<AtmospherePillProps> = ({ variant }) => {
  const { effectiveAtmosphere, audioStatus, drawerOpen, toggleDrawer, examLock } = useAtmosphere();
  const preset = ATMOSPHERE_PRESETS[effectiveAtmosphere];
  const isThemed = effectiveAtmosphere !== 'standard';

  const borderColor =
    audioStatus === 'blocked'
      ? 'var(--color-partial)'
      : isThemed
        ? 'var(--color-info)'
        : 'var(--color-border)';

  const bgColor = isThemed
    ? 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))'
    : 'var(--color-surface-2)';

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={toggleDrawer}
        disabled={examLock}
        aria-label={`Không gian học: ${preset.name}`}
        aria-expanded={drawerOpen}
        data-testid="atmosphere-pill-mobile"
        data-status={audioStatus}
        className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer transition-colors relative disabled:opacity-50"
        style={{
          backgroundColor: bgColor,
          borderColor,
          color: isThemed ? 'var(--color-info)' : 'var(--color-text-dim)',
        }}
      >
        {audioStatus === 'playing' || audioStatus === 'blocked' || audioStatus === 'ducked' ? (
          <StatusBars status={audioStatus} />
        ) : (
          <ThemeAccentIcon
            slot="emblem"
            size={20}
            fallback={<Sparkles className="w-4 h-4 shrink-0" />}
          />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleDrawer}
      disabled={examLock}
      aria-expanded={drawerOpen}
      data-testid="atmosphere-pill-desktop"
      data-status={audioStatus}
      className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors disabled:opacity-50"
      style={{
        backgroundColor: bgColor,
        borderColor,
        color: 'var(--color-text)',
      }}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        <ThemeAccentIcon
          slot="emblem"
          size={20}
          fallback={
            <Sparkles
              className="w-4 h-4 shrink-0"
              style={{ color: isThemed ? 'var(--color-info)' : 'var(--color-text-dim)' }}
            />
          }
        />
        <span className="min-w-0">
          <span className="block text-xs font-bold truncate leading-tight">
            {isThemed ? preset.name : 'Không gian học'}
          </span>
          {' '}
          <span
            className="block text-[11px] truncate leading-tight"
            style={{ color: 'var(--color-text-dim)' }}
          >
            {isThemed ? preset.tagline : preset.name}
          </span>
          {isThemed && <span className="sr-only"> — Không gian học</span>}
        </span>
      </span>

      <span className="shrink-0 flex items-center">
        <StatusBars status={audioStatus} />
      </span>
    </button>
  );
};
