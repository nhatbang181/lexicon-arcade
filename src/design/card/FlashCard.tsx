import React, { useRef } from 'react';
import { useFxTier } from '../fx/fxTier';
import { useMotionPref } from '../fx/motionPref';
import { juice } from '../juice';
import { CARD_FEEL_DEFAULTS } from './feel';

export interface FlashCardProps {
  front: React.ReactNode;
  back: React.ReactNode;
  flipped: boolean;
  onFlip?: () => void;
  examMode?: boolean;
  perspective?: number;
  ariaLabel?: string;
  className?: string;
}

/**
 * Thẻ lật 2 mặt an toàn Safari WebKit (BA-SK-06 / WebKit 249952):
 * - Phần tử `preserve-3d` tách riêng hoàn toàn, KHÔNG đặt `overflow`, `opacity<1`, `filter`, `mix-blend-mode`, `backdrop-filter`.
 * - Hai mặt `front` & `back` độc lập có `backfaceVisibility: hidden`, mặt sau xoay sẵn 180deg.
 * - Khi `reducedMotion` / `examMode` / bậc thấp: crossfade sạch với 0 transform.
 */
export const FlashCard: React.FC<FlashCardProps> = ({
  front,
  back,
  flipped,
  onFlip,
  examMode = false,
  perspective = CARD_FEEL_DEFAULTS.perspective,
  ariaLabel = 'Lật thẻ',
  className = '',
}) => {
  const { reducedMotion } = useMotionPref();
  const fx = useFxTier({ examMode });
  const rootRef = useRef<HTMLDivElement | null>(null);

  const can3D = !reducedMotion && !examMode && (fx.tier === 'full' || fx.tier === 'medium');

  const handleFlip = () => {
    if (!onFlip) return;
    juice('card.flip', { anchor: rootRef.current });
    onFlip();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onFlip || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleFlip();
    }
  };

  const interactiveProps = onFlip
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'aria-label': ariaLabel,
        'aria-pressed': flipped,
        onClick: handleFlip,
        onKeyDown: handleKeyDown,
      }
    : {};

  const faceBaseStyle: React.CSSProperties = {
    backgroundColor: 'var(--color-surface)',
    borderColor: 'var(--color-border)',
    boxShadow: 'var(--shadow-card)',
  };

  return (
    <div
      ref={rootRef}
      data-ui="card"
      data-flipped={flipped ? 'true' : 'false'}
      className={`relative ${onFlip ? 'cursor-pointer select-none' : ''} ${className}`}
      style={
        can3D
          ? { perspective: `${perspective}px`, touchAction: 'pan-y' }
          : { touchAction: 'pan-y' }
      }
      {...interactiveProps}
    >
      {can3D ? (
        <div
          data-live-card-flipper="3d"
          className="relative w-full h-full transition-transform duration-500"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          <div
            data-face="front"
            aria-hidden={flipped}
            className="w-full h-full rounded-[var(--radius-lg)] border p-5"
            style={{
              ...faceBaseStyle,
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(0deg)',
            }}
          >
            {front}
          </div>

          <div
            data-face="back"
            aria-hidden={!flipped}
            className="absolute inset-0 w-full h-full rounded-[var(--radius-lg)] border p-5"
            style={{
              ...faceBaseStyle,
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
          >
            {back}
          </div>
        </div>
      ) : (
        <div
          data-live-card-flipper="crossfade"
          className="relative w-full h-full rounded-[var(--radius-lg)] border p-5"
          style={faceBaseStyle}
        >
          <div data-face={flipped ? 'back' : 'front'} className="w-full h-full">
            {flipped ? back : front}
          </div>
        </div>
      )}
    </div>
  );
};
