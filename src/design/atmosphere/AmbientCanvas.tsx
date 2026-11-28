import React, { useEffect, useRef } from 'react';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import {
  isInteractionPaused,
  pauseForInteraction,
  reportFrameSample,
  useFxTier,
} from '../fx/fxTier';
import { useMotionPref } from '../fx/motionPref';
import { getAtmosphereAssetBaseUrl } from './cache';
import { ATMOSPHERE_PRESETS, type AtmosphereId } from './types';

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  spriteIdx: 0 | 1;
  phase: number;
}

const EDITABLE_SELECTOR = 'input, textarea, [contenteditable=""], [contenteditable="true"]';
const SCROLL_FREEZE_MS = 180;

interface SpaceParticleConfig {
  countFull: number;
  countMedium: number;
  fpsFull: number;
  fpsMedium: number;
  colorVars: [string, string];
}

const SPACE_CONFIGS: Record<Exclude<AtmosphereId, 'standard'>, SpaceParticleConfig> = {
  ocean: {
    countFull: 16,
    countMedium: 10,
    fpsFull: 30,
    fpsMedium: 24,
    colorVars: ['--color-info', '--color-reading'],
  },
  lofi: {
    countFull: 20,
    countMedium: 12,
    fpsFull: 30,
    fpsMedium: 24,
    colorVars: ['--color-writing', '--color-partial'],
  },
  brainwave: {
    countFull: 10,
    countMedium: 6,
    fpsFull: 24,
    fpsMedium: 20,
    colorVars: ['--color-info', '--color-listening'],
  },
  phonk: {
    countFull: 14,
    countMedium: 8,
    fpsFull: 30,
    fpsMedium: 24,
    colorVars: ['--color-speaking', '--color-info'],
  },
};

function spawnParticle(
  space: Exclude<AtmosphereId, 'standard'>,
  w: number,
  h: number,
  index: number,
): AmbientParticle {
  const spriteIdx: 0 | 1 = index % 2 === 0 ? 0 : 1;
  // Giữ hạt tập trung vùng biên để vùng đọc ở giữa thoáng sạch
  const edgeX = Math.random() < 0.5 ? Math.random() * w * 0.24 : w * (0.76 + Math.random() * 0.24);

  if (space === 'ocean') {
    return {
      x: edgeX,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 8,
      vy: spriteIdx === 1 ? -(10 + Math.random() * 14) : 4 + Math.random() * 8,
      size: spriteIdx === 1 ? 16 + Math.random() * 14 : 18 + Math.random() * 14,
      alpha: 0.18 + Math.random() * 0.2,
      spriteIdx,
      phase: Math.random() * Math.PI * 2,
    };
  }
  if (space === 'lofi') {
    if (spriteIdx === 0) {
      // Hạt mưa nghiêng nhẹ 12 độ
      const speed = 75 + Math.random() * 55;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: -speed * 0.21,
        vy: speed,
        size: 16 + Math.random() * 12,
        alpha: 0.14 + Math.random() * 0.14,
        spriteIdx: 0,
        phase: Math.random() * Math.PI * 2,
      };
    }
    return {
      x: edgeX,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 6,
      vy: -4 - Math.random() * 6,
      size: 22 + Math.random() * 18,
      alpha: 0.12 + Math.random() * 0.14,
      spriteIdx: 1,
      phase: Math.random() * Math.PI * 2,
    };
  }
  if (space === 'brainwave') {
    return {
      x: edgeX,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 5,
      vy: -3 - Math.random() * 5,
      size: 24 + Math.random() * 20,
      alpha: 0.12 + Math.random() * 0.14,
      spriteIdx,
      phase: Math.random() * Math.PI * 2,
    };
  }
  // phonk: vệt ánh sáng ngang & tia nhỏ ở hai biên
  return {
    x: spriteIdx === 0 ? Math.random() * w : edgeX,
    y: Math.random() * h,
    vx: spriteIdx === 0 ? 90 + Math.random() * 80 : (Math.random() - 0.5) * 28,
    vy: spriteIdx === 0 ? 0 : -14 - Math.random() * 18,
    size: spriteIdx === 0 ? 28 + Math.random() * 20 : 14 + Math.random() * 12,
    alpha: 0.18 + Math.random() * 0.2,
    spriteIdx,
    phase: Math.random() * Math.PI * 2,
  };
}

function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof Element)) return false;
  return Boolean(el.closest(EDITABLE_SELECTOR));
}

function hasVisibleReadingProse(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.querySelector('.reading-prose');
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export interface AmbientCanvasProps {
  atmosphere?: AtmosphereId;
}

/**
 * Lớp hiệu ứng hạt nền nạp lười ở z-index: -1, khoá tỉ lệ điểm ảnh 1.0, tối đa 20 hạt,
 * tự đóng băng hoàn toàn khi cuộn, nhập chữ, đọc bài dài, ẩn tab hoặc bật Siêu mượt.
 */
export const AmbientCanvas: React.FC<AmbientCanvasProps> = ({ atmosphere: atmosphereProp }) => {
  const ctx = useAtmosphere();
  const motion = useMotionPref();
  const fx = useFxTier({ examMode: ctx.examLock });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const space = atmosphereProp ?? ctx.effectiveAtmosphere;
  const disabled =
    space === 'standard' ||
    ctx.examLock ||
    ctx.prefs.ultraSmooth ||
    motion.reducedMotion ||
    !fx.allowAmbientCanvas ||
    fx.ambientFpsCap <= 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || disabled) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const cfg = SPACE_CONFIGS[space];
    const isFullTier = fx.tierLevel >= 3;
    const count = Math.min(20, isFullTier ? cfg.countFull : cfg.countMedium);
    const fpsCap = Math.min(fx.ambientFpsCap, isFullTier ? cfg.fpsFull : cfg.fpsMedium);
    const frameIntervalMs = 1000 / Math.max(1, fpsCap);

    // Nạp lười 2 ảnh hạt cho chủ đề hiện tại kèm mã huỷ khi đổi chủ đề / gỡ component
    let cancelled = false;
    const sprites: Array<HTMLImageElement | null> = [null, null];
    const spriteRelPaths = ATMOSPHERE_PRESETS[space].particleSprites;
    if (spriteRelPaths && typeof Image !== 'undefined') {
      const base = getAtmosphereAssetBaseUrl();
      spriteRelPaths.forEach((rel, idx) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = `${base}vault/atmosphere/${rel}`;
        const onReady = () => {
          if (cancelled) return;
          sprites[idx] = img;
        };
        if (typeof img.decode === 'function') {
          void img
            .decode()
            .then(onReady)
            .catch(() => {
              // Rơi về hình khối vẽ tay từ màu chủ đề khi chưa có ảnh
            });
        } else {
          img.onload = onReady;
        }
      });
    }

    // Đọc 2 màu vẽ dự phòng từ biến CSS hiện tại (0 màu cứng)
    const readPalette = (): [string, string] => {
      try {
        const cs = getComputedStyle(document.documentElement);
        const c0 = cs.getPropertyValue(cfg.colorVars[0]).trim() || 'currentColor';
        const c1 = cs.getPropertyValue(cfg.colorVars[1]).trim() || c0;
        return [c0, c1];
      } catch {
        return ['currentColor', 'currentColor'];
      }
    };
    let palette = readPalette();

    const resize = () => {
      const w = Math.max(1, Math.floor(window.innerWidth));
      const h = Math.max(1, Math.floor(window.innerHeight));
      // Khóa tỉ lệ vẽ 1.0 cho nền hạt nhẹ pin
      canvas.width = w;
      canvas.height = h;
      palette = readPalette();
    };
    resize();

    const particles: AmbientParticle[] = Array.from({ length: count }, (_, i) =>
      spawnParticle(space, canvas.width, canvas.height, i),
    );

    let rafId: number | null = null;
    let scrollTimer: number | null = null;
    let isScrolling = false;
    let isInputFocused = isEditableTarget(document.activeElement);
    let isHidden = document.hidden;
    let isReadingProse = ctx.isReadingRoute || hasVisibleReadingProse();
    let lastDrawTs = 0;
    let lastRafTs = 0;

    const shouldFreeze = () =>
      cancelled || isScrolling || isInputFocused || isHidden || isReadingProse;

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastRafTs = 0;
    };

    const drawVectorFallback = (p: AmbientParticle) => {
      context.fillStyle = palette[p.spriteIdx];
      context.strokeStyle = palette[p.spriteIdx];
      if (space === 'lofi' && p.spriteIdx === 0) {
        context.lineWidth = 1.25;
        context.beginPath();
        context.moveTo(p.x, p.y);
        context.lineTo(p.x - p.size * 0.21, p.y + p.size);
        context.stroke();
      } else if (space === 'phonk' && p.spriteIdx === 0) {
        context.fillRect(p.x, p.y, p.size * 1.4, 2);
      } else {
        context.beginPath();
        context.arc(p.x, p.y, Math.max(2, p.size * 0.22), 0, Math.PI * 2);
        context.fill();
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (shouldFreeze()) return;

      if (lastRafTs > 0) {
        const rawDelta = now - lastRafTs;
        if (rawDelta > 0 && rawDelta < 250) {
          reportFrameSample(rawDelta, now);
        }
      }
      lastRafTs = now;

      if (!isInteractionPaused() && now - lastDrawTs >= frameIntervalMs) {
        const dtSec = lastDrawTs > 0 ? Math.min(0.1, (now - lastDrawTs) / 1000) : 1 / fpsCap;
        lastDrawTs = now;
        const w = canvas.width;
        const h = canvas.height;
        context.clearRect(0, 0, w, h);

        for (const p of particles) {
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          if (space === 'ocean' || space === 'brainwave') {
            p.x += Math.sin(now * 0.0008 + p.phase) * 0.15;
          }

          if (p.y < -p.size) p.y = h + p.size;
          else if (p.y > h + p.size) p.y = -p.size;
          if (p.x < -p.size) p.x = w + p.size;
          else if (p.x > w + p.size) p.x = -p.size;

          context.save();
          context.globalAlpha = p.alpha;
          const img = sprites[p.spriteIdx];
          if (img && img.complete && img.naturalWidth > 0) {
            context.drawImage(img, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
          } else {
            drawVectorFallback(p);
          }
          context.restore();
        }
      }

      if (!shouldFreeze()) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoopIfActive = () => {
      if (shouldFreeze() || rafId !== null) return;
      lastDrawTs = 0;
      lastRafTs = 0;
      rafId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      isScrolling = true;
      stopLoop();
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        scrollTimer = null;
        isScrolling = false;
        isReadingProse = ctx.isReadingRoute || hasVisibleReadingProse();
        startLoopIfActive();
      }, SCROLL_FREEZE_MS);
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditableTarget(e.target)) {
        isInputFocused = true;
        stopLoop();
      }
    };

    const onFocusOut = () => {
      window.setTimeout(() => {
        isInputFocused = isEditableTarget(document.activeElement);
        if (!isInputFocused) startLoopIfActive();
      }, 0);
    };

    const onVisibility = () => {
      isHidden = document.hidden;
      if (isHidden) {
        stopLoop();
      } else {
        isReadingProse = ctx.isReadingRoute || hasVisibleReadingProse();
        startLoopIfActive();
      }
    };

    const onInteraction = () => {
      pauseForInteraction(120);
    };

    const onHashChange = () => {
      window.setTimeout(() => {
        isReadingProse = ctx.isReadingRoute || hasVisibleReadingProse();
        if (isReadingProse) stopLoop();
        else startLoopIfActive();
      }, 120);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('pointerdown', onInteraction, { passive: true, capture: true });
    window.addEventListener('keydown', onInteraction, { passive: true, capture: true });
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('visibilitychange', onVisibility);

    startLoopIfActive();

    return () => {
      cancelled = true;
      stopLoop();
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      sprites[0] = null;
      sprites[1] = null;
      context.clearRect(0, 0, canvas.width, canvas.height);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('pointerdown', onInteraction, true);
      window.removeEventListener('keydown', onInteraction, true);
      window.removeEventListener('hashchange', onHashChange);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [space, disabled, fx.tierLevel, fx.ambientFpsCap, ctx.isReadingRoute]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="ambient-canvas"
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: -1 }}
    />
  );
};
