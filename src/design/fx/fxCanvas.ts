import { getCurrentFxCapabilities, reportFrameSample } from './fxTier';

export type ParticleTextureName =
  | 'spark'
  | 'star'
  | 'circle'
  | 'flare'
  | 'smoke'
  | 'flame'
  | 'magic'
  | 'twirl';

export interface ActiveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  rotation: number;
  vRot: number;
  lifeMs: number;
  maxLifeMs: number;
  color: string;
  texture: ParticleTextureName;
}

const MAX_DURATION_MS = 1_500;
const CANVAS_ID = 'lexicon-fx-canvas';

let canvasEl: HTMLCanvasElement | null = null;
let ctx2d: CanvasRenderingContext2D | null = null;
let canvasDpr = 1;
let canvasCssW = 0;
let canvasCssH = 0;
let canvasDirty = false;
let dirtyMinX = 0;
let dirtyMinY = 0;
let dirtyMaxX = 0;
let dirtyMaxY = 0;
let resizeBound = false;
let particles: ActiveParticle[] = [];
let rafId: number | null = null;
let lastFrameTs = 0;

const MAX_FX_CANVAS_DPR = 1.5;
const TINT_SPRITE_SIZE = 32;

const textureCache = new Map<ParticleTextureName, HTMLImageElement | null>();
const tintedCache = new Map<string, HTMLCanvasElement>();
const pendingTints = new Set<string>();

function getBaseUrl(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

function getTexture(name: ParticleTextureName): HTMLImageElement | null {
  if (textureCache.has(name)) return textureCache.get(name) ?? null;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  img.src = `${getBaseUrl()}assets/fx/${name}.png`;
  textureCache.set(name, img);
  return img;
}

function scheduleTintCreation(name: ParticleTextureName, color: string): void {
  const key = `${name}:${color}`;
  if (tintedCache.has(key) || pendingTints.has(key)) return;
  if (typeof document === 'undefined' || typeof setTimeout !== 'function') return;
  pendingTints.add(key);
  setTimeout(() => {
    pendingTints.delete(key);
    if (tintedCache.has(key)) return;
    const img = getTexture(name);
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const off = document.createElement('canvas');
    off.width = TINT_SPRITE_SIZE;
    off.height = TINT_SPRITE_SIZE;
    const octx = off.getContext('2d');
    if (!octx) return;
    octx.drawImage(img, 0, 0, TINT_SPRITE_SIZE, TINT_SPRITE_SIZE);
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = color;
    octx.fillRect(0, 0, TINT_SPRITE_SIZE, TINT_SPRITE_SIZE);
    if (tintedCache.size > 48) tintedCache.clear();
    tintedCache.set(key, off);
  }, 0);
}

function getTintedSprite(name: ParticleTextureName, color: string): HTMLCanvasElement | null {
  const key = `${name}:${color}`;
  const existing = tintedCache.get(key);
  if (existing) return existing;
  const img = getTexture(name);
  if (img && img.complete && img.naturalWidth > 0) {
    scheduleTintCreation(name, color);
  }
  return null;
}

function syncCanvasSize(maxDpr: number): void {
  if (!canvasEl || typeof window === 'undefined') return;
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr, MAX_FX_CANVAS_DPR);
  const cssW = Math.max(1, window.innerWidth);
  const cssH = Math.max(1, window.innerHeight);
  const w = Math.max(1, Math.floor(cssW * dpr));
  const h = Math.max(1, Math.floor(cssH * dpr));
  canvasDpr = dpr;
  canvasCssW = cssW;
  canvasCssH = cssH;
  if (canvasEl.width !== w || canvasEl.height !== h) {
    canvasEl.width = w;
    canvasEl.height = h;
    canvasDirty = false;
  }
  if (ctx2d) {
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

function bindResizeListener(): void {
  if (resizeBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return;
  }
  resizeBound = true;
  window.addEventListener(
    'resize',
    () => {
      if (canvasEl && canvasEl.isConnected) {
        syncCanvasSize(getCurrentFxCapabilities(false).canvasMaxDpr);
      }
    },
    { passive: true },
  );
}

function ensureCanvas(maxDpr: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  if (!canvasEl || !canvasEl.isConnected) {
    const existing = document.getElementById(CANVAS_ID) as HTMLCanvasElement | null;
    canvasEl = existing ?? document.createElement('canvas');
    canvasEl.id = CANVAS_ID;
    canvasEl.setAttribute('aria-hidden', 'true');
    canvasEl.style.position = 'fixed';
    canvasEl.style.inset = '0';
    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    canvasEl.style.pointerEvents = 'none';
    canvasEl.style.zIndex = 'var(--z-fx, 20)';
    if (!canvasEl.isConnected) {
      document.body.appendChild(canvasEl);
    }
    ctx2d = canvasEl.getContext('2d');
    bindResizeListener();
  }
  syncCanvasSize(maxDpr);
  return ctx2d;
}

function clearDirtyRegion(ctx: CanvasRenderingContext2D): void {
  if (!canvasDirty) return;
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  const x = Math.max(0, Math.floor(dirtyMinX) - 2);
  const y = Math.max(0, Math.floor(dirtyMinY) - 2);
  const x2 = Math.min(canvasCssW, Math.ceil(dirtyMaxX) + 2);
  const y2 = Math.min(canvasCssH, Math.ceil(dirtyMaxY) + 2);
  if (x2 > x && y2 > y) {
    ctx.clearRect(x, y, x2 - x, y2 - y);
  }
  canvasDirty = false;
}

function tick(ts: number): void {
  const caps = getCurrentFxCapabilities(false);
  if (!caps.allowParticles || particles.length === 0) {
    clearFxCanvas();
    return;
  }

  const dt = lastFrameTs > 0 ? Math.min(64, Math.max(1, ts - lastFrameTs)) : 16.6;
  if (lastFrameTs > 0) {
    reportFrameSample(ts - lastFrameTs, ts);
  }
  lastFrameTs = ts;

  const ctx = ctx2d;
  if (!ctx || !canvasEl || !canvasEl.isConnected) {
    rafId = null;
    particles = [];
    return;
  }

  clearDirtyRegion(ctx);

  const next: ActiveParticle[] = [];
  const dtSec = dt / 1000;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.lifeMs += dt;
    if (p.lifeMs >= p.maxLifeMs) continue;
    p.vy += p.gravity * dtSec;
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.rotation += p.vRot * dtSec;

    const progress = p.lifeMs / p.maxLifeMs;
    const alpha = Math.max(0, 1 - progress * progress);
    const drawSize = p.size * (0.7 + 0.3 * (1 - progress));
    const half = drawSize * 0.75;
    if (p.x - half < minX) minX = p.x - half;
    if (p.y - half < minY) minY = p.y - half;
    if (p.x + half > maxX) maxX = p.x + half;
    if (p.y + half > maxY) maxY = p.y + half;

    const sprite = getTintedSprite(p.texture, p.color);

    ctx.globalAlpha = alpha;
    if (sprite) {
      const cos = Math.cos(p.rotation) * canvasDpr;
      const sin = Math.sin(p.rotation) * canvasDpr;
      ctx.setTransform(cos, sin, -sin, cos, p.x * canvasDpr, p.y * canvasDpr);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    } else {
      ctx.setTransform(canvasDpr, 0, 0, canvasDpr, p.x * canvasDpr, p.y * canvasDpr);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, drawSize / 3, 0, Math.PI * 2);
      ctx.fill();
    }
    next.push(p);
  }

  ctx.globalAlpha = 1;
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);

  if (next.length > 0 && minX < maxX && minY < maxY) {
    dirtyMinX = minX;
    dirtyMinY = minY;
    dirtyMaxX = maxX;
    dirtyMaxY = maxY;
    canvasDirty = true;
  }

  particles = next;
  if (particles.length > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    clearDirtyRegion(ctx);
    rafId = null;
    lastFrameTs = 0;
  }
}

export function enqueueParticles(newParticles: ActiveParticle[], examMode = false): number {
  const caps = getCurrentFxCapabilities(examMode);
  if (!caps.allowParticles || caps.maxParticles <= 0) return 0;

  const budget = Math.max(0, caps.maxParticles - particles.length);
  if (budget <= 0) return 0;

  const accepted = newParticles.slice(0, budget).map((p) => ({
    ...p,
    maxLifeMs: Math.min(MAX_DURATION_MS, Math.max(120, p.maxLifeMs)),
  }));
  if (accepted.length === 0) return 0;

  ensureCanvas(caps.canvasMaxDpr);
  // Khởi tạo tải ảnh nền texture không đồng bộ nếu chưa có
  getTexture(accepted[0].texture);
  particles.push(...accepted);

  if (rafId === null && typeof requestAnimationFrame === 'function') {
    lastFrameTs = 0;
    rafId = requestAnimationFrame(tick);
  }
  return accepted.length;
}

export function clearFxCanvas(): void {
  particles = [];
  lastFrameTs = 0;
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
  }
  rafId = null;
  if (ctx2d && canvasEl) {
    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.clearRect(0, 0, canvasEl.width, canvasEl.height);
    ctx2d.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  }
  canvasDirty = false;
}

export function destroyFxCanvasForTest(): void {
  clearFxCanvas();
  if (canvasEl && canvasEl.isConnected) {
    canvasEl.remove();
  }
  canvasEl = null;
  ctx2d = null;
  tintedCache.clear();
}

export function getActiveParticleCount(): number {
  return particles.length;
}
