import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import type { MapSpec } from '../../core/content/schemas';

export interface AssignedMapSlotInfo {
  questionNumber: number;
  label?: string;
  status?: 'idle' | 'correct' | 'wrong';
}

export interface MapViewProps {
  spec: MapSpec;
  /** Currently highlighted slot letter (e.g. 'A'..'H') for the focused question. */
  selectedKey?: string | null;
  /** Map from slot letter -> assigned question info (for displaying badges and debrief results). */
  assignedSlots?: Readonly<Record<string, AssignedMapSlotInfo>>;
  /** Callback when learner clicks or activates a letter slot on the map. */
  onSelectSlot?: (slotKey: string) => void;
  interactive?: boolean;
  /** Show zoom controls in the header (default true). */
  showZoomControls?: boolean;
  /** Optional short badge shown next to the map title (e.g. year in Task 1 maps). */
  badge?: string;
  title?: string;
  className?: string;
}

/** Cỡ chữ nhỏ nhất trong hệ toạ độ SVG (mọi <text> >= 16 để luôn >= 12.5px sau co tỉ lệ trên 375px — D4). */
const MIN_SVG_FONT_UNITS = 16;
const TARGET_MIN_RENDERED_FONT_PX = 14.5;
const YOU_ARE_HERE_BADGE_W = 154;
const YOU_ARE_HERE_BADGE_H = 28;

interface RectBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function rectsOverlap(a: RectBox, b: RectBox, pad = 0): boolean {
  return (
    a.x1 < b.x2 + pad &&
    a.x2 > b.x1 - pad &&
    a.y1 < b.y2 + pad &&
    a.y2 > b.y1 - pad
  );
}

function rectOverlapArea(a: RectBox, b: RectBox): number {
  const ox = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
  const oy = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
  return ox * oy;
}

function parseViewBox(viewBox: string): { x: number; y: number; w: number; h: number } {
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
    return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
  }
  return { x: 0, y: 0, w: 600, h: 400 };
}

function shouldRotateVerticalLabel(shape: MapSpec['shapes'][number]): boolean {
  if (!shape.label || shape.w === undefined || shape.h === undefined) return false;
  if (shape.h < shape.w * 1.8) return false;
  return (
    shape.kind === 'road' ||
    shape.kind === 'path' ||
    shape.kind === 'water' ||
    shape.kind === 'entrance'
  );
}

function getShapeCenter(shape: MapSpec['shapes'][number]): { cx: number; cy: number } {
  const cx =
    shape.x !== undefined && shape.w !== undefined ? shape.x + shape.w / 2 : shape.x ?? 0;
  const cy =
    shape.y !== undefined && shape.h !== undefined ? shape.y + shape.h / 2 : shape.y ?? 0;
  return { cx, cy };
}

/**
 * SR-40 / REVIEW-A #3: Tự động dịch nhẹ toạ độ nhãn `shape.label` bên trong vùng `shape`
 * nếu tâm mặc định bị giao cắt hoặc cách các điểm `A..H` / toà nhà nhỏ hơn 34 đơn vị SVG
 * (ví dụ "Native Arboretum" ở p2_002, "Saltmarsh Meadow" ở p2_001, "Heritage Orchard" ở p2_005).
 */
function resolveShapeLabelPos(
  shape: MapSpec['shapes'][number],
  allShapes: readonly MapSpec['shapes'][number][],
  slots: MapSpec['slots'],
): { cx: number; cy: number } {
  const base = getShapeCenter(shape);
  if (!shape.label || shape.x === undefined || shape.y === undefined || shape.w === undefined || shape.h === undefined) {
    return base;
  }
  const rotated = shouldRotateVerticalLabel(shape);
  const textW = Math.max(48, shape.label.length * 9.5 + 8);
  const textH = 20;
  const bw = rotated ? textH : textW;
  const bh = rotated ? textW : textH;

  // Các chướng ngại: vòng slot A..H (khoảng đệm 34 đơn vị SVG) và các toà nhà con nằm bên trong vùng park/water
  const slotBoxes: RectBox[] = slots.map((sl) => ({
    x1: sl.x - 34,
    y1: sl.y - 34,
    x2: sl.x + 34,
    y2: sl.y + 34,
  }));
  const buildingBoxes: RectBox[] = allShapes
    .filter(
      (other) =>
        other.id !== shape.id &&
        other.kind === 'building' &&
        other.x !== undefined &&
        other.y !== undefined &&
        other.w !== undefined &&
        other.h !== undefined,
    )
    .map((b) => ({
      x1: b.x! - 4,
      y1: b.y! - 4,
      x2: b.x! + b.w! + 4,
      y2: b.y! + b.h! + 4,
    }));

  const makeBox = (cx: number, cy: number): RectBox => ({
    x1: cx - bw / 2,
    y1: cy - bh / 2,
    x2: cx + bw / 2,
    y2: cy + bh / 2,
  });

  const hitsObstacle = (cx: number, cy: number): boolean => {
    const box = makeBox(cx, cy);
    return (
      slotBoxes.some((obs) => rectsOverlap(box, obs, 0)) ||
      buildingBoxes.some((obs) => rectsOverlap(box, obs, 0))
    );
  };

  if (!hitsObstacle(base.cx, base.cy)) return base;

  // Quét các vị trí thay thế bên trong vùng shape (trên / dưới / dịch dọc / dịch ngang)
  // Khi nhãn dài hơn chiều rộng/cao của shape (vd đường/lối đi hẹp xoay dọc), tránh đảo ngược [min, max]
  const rawMinY = shape.y + bh / 2 + 6;
  const rawMaxY = shape.y + shape.h - bh / 2 - 6;
  const minY = rawMinY <= rawMaxY ? rawMinY : Math.min(shape.y + 12, base.cy - 34);
  const maxY = rawMinY <= rawMaxY ? rawMaxY : Math.max(shape.y + shape.h - 12, base.cy + 34);
  const rawMinX = shape.x + Math.min(bw / 2 + 6, shape.w / 2);
  const rawMaxX = shape.x + Math.max(shape.w - bw / 2 - 6, shape.w / 2);
  const minX = rawMinX <= rawMaxX ? rawMinX : base.cx - 34;
  const maxX = rawMinX <= rawMaxX ? rawMaxX : base.cx + 34;

  const candidates: Array<{ cx: number; cy: number }> = [
    { cx: base.cx, cy: maxY },
    { cx: base.cx, cy: minY },
    { cx: base.cx, cy: base.cy - 26 },
    { cx: base.cx, cy: base.cy + 26 },
    { cx: base.cx, cy: base.cy + 42 },
    { cx: base.cx, cy: base.cy - 42 },
    { cx: base.cx, cy: base.cy + 62 },
    { cx: base.cx, cy: base.cy - 62 },
    { cx: minX, cy: maxY },
    { cx: maxX, cy: maxY },
    { cx: minX, cy: minY },
    { cx: maxX, cy: minY },
  ];

  // Quét dọc thêm bên trong vùng cho phép nếu vẫn vướng
  if (maxY > minY) {
    for (let gy = minY; gy <= maxY; gy += 12) {
      candidates.push({ cx: base.cx, cy: Math.round(gy) });
    }
  }

  let best: { cx: number; cy: number; penalty: number } | null = null;
  for (const cand of candidates) {
    const cx = Math.max(minX, Math.min(maxX, cand.cx));
    const cy = Math.max(minY, Math.min(maxY, cand.cy));
    const box = makeBox(cx, cy);
    let overlapArea = 0;
    for (const obs of slotBoxes) overlapArea += rectOverlapArea(box, obs) * 4;
    for (const obs of buildingBoxes) overlapArea += rectOverlapArea(box, obs) * 2;
    const dist = Math.hypot(cx - base.cx, cy - base.cy);
    const penalty = overlapArea * 100 + dist;
    if (!best || penalty < best.penalty) {
      best = { cx, cy, penalty };
    }
  }
  return best ? { cx: best.cx, cy: best.cy } : base;
}

/**
 * Tính điểm neo chấm đỏ "Vị trí xuất phát" ở rìa khung cổng (tránh đè lên chữ "Main Gate"/"West Gate"/"Main Entrance" và không chạm hộp nhãn).
 */
function resolveYouAreHereAnchor(
  spec: MapSpec,
  badgePos: { bx: number; by: number },
): { ax: number; ay: number } {
  const yx = spec.youAreHere?.x ?? 0;
  const yy = spec.youAreHere?.y ?? 0;
  const enclosingEntrance = spec.shapes.find(
    (s) =>
      s.kind === 'entrance' &&
      s.x !== undefined &&
      s.y !== undefined &&
      s.w !== undefined &&
      s.h !== undefined &&
      yx >= s.x - 4 &&
      yx <= s.x + s.w + 4 &&
      yy >= s.y - 4 &&
      yy <= s.y + s.h + 4,
  );
  if (
    !enclosingEntrance ||
    enclosingEntrance.x === undefined ||
    enclosingEntrance.y === undefined ||
    enclosingEntrance.w === undefined ||
    enclosingEntrance.h === undefined
  ) {
    return { ax: yx, ay: yy };
  }

  const ex1 = enclosingEntrance.x;
  const ey1 = enclosingEntrance.y;
  const ex2 = enclosingEntrance.x + enclosingEntrance.w;
  const ey2 = enclosingEntrance.y + enclosingEntrance.h;

  // Bao gồm cả khung chữ nhãn cổng (nhãn dài như "Main Entrance" có thể tràn nhẹ ra ngoài khung hình chữ nhật cổng)
  let bx1 = ex1;
  let by1 = ey1;
  let bx2 = ex2;
  let by2 = ey2;
  if (enclosingEntrance.label) {
    const { cx, cy } = resolveShapeLabelPos(enclosingEntrance, spec.shapes, spec.slots);
    const rotated = shouldRotateVerticalLabel(enclosingEntrance);
    const textW = Math.max(48, enclosingEntrance.label.length * 10.6 + 14);
    const textH = 22;
    const bw = rotated ? textH : textW;
    const bh = rotated ? textW : textH;
    bx1 = Math.min(bx1, cx - bw / 2);
    by1 = Math.min(by1, cy - bh / 2);
    bx2 = Math.max(bx2, cx + bw / 2);
    by2 = Math.max(by2, cy + bh / 2);
  }

  const labelPadBox: RectBox = { x1: bx1 - 6, y1: by1 - 6, x2: bx2 + 6, y2: by2 + 6 };
  const badgeBox: RectBox = {
    x1: badgePos.bx - YOU_ARE_HERE_BADGE_W / 2 - 4,
    y1: badgePos.by - YOU_ARE_HERE_BADGE_H / 2 - 4,
    x2: badgePos.bx + YOU_ARE_HERE_BADGE_W / 2 + 4,
    y2: badgePos.by + YOU_ARE_HERE_BADGE_H / 2 + 4,
  };

  const dotHits = (ax: number, ay: number): boolean => {
    const dotBox: RectBox = { x1: ax - 6, y1: ay - 6, x2: ax + 6, y2: ay + 6 };
    return rectsOverlap(dotBox, labelPadBox, 0) || rectsOverlap(dotBox, badgeBox, 0);
  };

  const dx = badgePos.bx - yx;
  const dy = badgePos.by - yy;
  const len = Math.hypot(dx, dy);

  const candidates: Array<{ ax: number; ay: number }> = [];
  if (len >= 1) {
    const tx = dx > 0 ? (bx2 - yx) / dx : dx < 0 ? (bx1 - yx) / dx : Infinity;
    const ty = dy > 0 ? (by2 - yy) / dy : dy < 0 ? (by1 - yy) / dy : Infinity;
    const t = Math.max(0, Math.min(tx, ty));
    candidates.push({
      ax: Math.round(yx + dx * t + (dx / len) * 7),
      ay: Math.round(yy + dy * t + (dy / len) * 7),
    });
  }
  // Các mép trên/dưới/trái/phải của khung cổng để chấm đỏ luôn nằm ngay cửa mà 0 đè chữ cổng
  const rotated = shouldRotateVerticalLabel(enclosingEntrance);
  if (rotated) {
    candidates.push(
      { ax: Math.round(bx2 + 8), ay: Math.round(yy) },
      { ax: Math.round(bx1 - 8), ay: Math.round(yy) },
      { ax: Math.round(yx), ay: Math.round(by1 - 8) },
      { ax: Math.round(yx), ay: Math.round(by2 + 8) },
    );
  } else {
    candidates.push(
      { ax: Math.round(yx), ay: Math.round(by1 - 8) },
      { ax: Math.round(yx), ay: Math.round(by2 + 8) },
      { ax: Math.round(bx2 + 8), ay: Math.round(yy) },
      { ax: Math.round(bx1 - 8), ay: Math.round(yy) },
    );
  }

  for (const c of candidates) {
    if (!dotHits(c.ax, c.ay)) return c;
  }
  return candidates[0] ?? { ax: yx, ay: yy };
}

/**
 * Tìm vị trí hộp nhãn "Vị trí xuất phát" gần `spec.youAreHere` nhất mà
 * KHÔNG giao cắt bất kỳ nhãn chữ, điểm A–H hay la bàn nào trên bản đồ (D4 / SR-85).
 */
function resolveYouAreHereBadgePos(
  spec: MapSpec,
  vb: { x: number; y: number; w: number; h: number },
  compassX: number,
  compassY: number,
): { bx: number; by: number } | null {
  if (!spec.youAreHere) return null;
  const { x: yx, y: yy } = spec.youAreHere;
  const hw = YOU_ARE_HERE_BADGE_W / 2;
  const hh = YOU_ARE_HERE_BADGE_H / 2;

  const hardObstacles: RectBox[] = [];
  const softObstacles: RectBox[] = [];

  for (const shape of spec.shapes) {
    if (shape.x !== undefined && shape.y !== undefined && shape.w !== undefined && shape.h !== undefined) {
      if (shape.kind !== 'label') {
        softObstacles.push({
          x1: shape.x,
          y1: shape.y,
          x2: shape.x + shape.w,
          y2: shape.y + shape.h,
        });
      }
    }
    if (shape.label) {
      const { cx, cy } = resolveShapeLabelPos(shape, spec.shapes, spec.slots);
      const textW = Math.max(48, shape.label.length * 9.8 + 10);
      const textH = 22;
      const rotated = shouldRotateVerticalLabel(shape);
      const bw = rotated ? textH : textW;
      const bh = rotated ? textW : textH;
      hardObstacles.push({
        x1: cx - bw / 2,
        y1: cy - bh / 2,
        x2: cx + bw / 2,
        y2: cy + bh / 2,
      });
    }
  }

  for (const slot of spec.slots) {
    hardObstacles.push({
      x1: slot.x - 28,
      y1: slot.y - 28,
      x2: slot.x + 28,
      y2: slot.y + 28,
    });
  }

  if (spec.compass) {
    hardObstacles.push({
      x1: compassX - 44,
      y1: compassY - 46,
      x2: compassX + 44,
      y2: compassY + 48,
    });
  }

  const candidates: Array<{ bx: number; by: number }> = [
    // Bên phải / trái cùng hàng (lý tưởng cho Main Gate, Ticket Barn, North Gatehouse, Main Entrance)
    { bx: yx + 138, by: yy },
    { bx: yx - 138, by: yy },
    { bx: yx + 168, by: yy },
    { bx: yx - 168, by: yy },
    { bx: yx + 150, by: yy },
    { bx: yx - 150, by: yy },
    { bx: yx + 115, by: yy },
    { bx: yx - 115, by: yy },
    // Chéo trên / dưới gần cổng (lý tưởng cho West Gate, East Entrance)
    { bx: yx + 112, by: yy - 42 },
    { bx: yx + 112, by: yy + 42 },
    { bx: yx - 112, by: yy - 42 },
    { bx: yx - 112, by: yy + 42 },
    { bx: yx + 130, by: yy - 52 },
    { bx: yx - 130, by: yy - 52 },
    { bx: yx + 130, by: yy + 52 },
    { bx: yx - 130, by: yy + 52 },
    { bx: yx - 102, by: yy },
    { bx: yx + 102, by: yy },
    // Trên / dưới thẳng đứng
    { bx: yx, by: yy - 46 },
    { bx: yx, by: yy + 46 },
    { bx: yx, by: yy - 66 },
    { bx: yx, by: yy + 66 },
    // Quét mở rộng thêm
    { bx: yx + 185, by: yy - 32 },
    { bx: yx - 185, by: yy - 32 },
    { bx: yx + 185, by: yy + 32 },
    { bx: yx - 185, by: yy + 32 },
  ];

  // Bổ sung lưới dự phòng trong viewBox phòng bản đồ đặc biệt
  for (let gx = vb.x + hw + 12; gx <= vb.x + vb.w - hw - 12; gx += 72) {
    for (let gy = vb.y + hh + 12; gy <= vb.y + vb.h - hh - 12; gy += 44) {
      candidates.push({ bx: Math.round(gx), by: Math.round(gy) });
    }
  }

  let best: { bx: number; by: number; score: number } | null = null;
  const minX = vb.x + 8;
  const maxX = vb.x + vb.w - 8;
  const minY = vb.y + 8;
  const maxY = vb.y + vb.h - 8;

  for (const cand of candidates) {
    const box: RectBox = {
      x1: cand.bx - hw,
      y1: cand.by - hh,
      x2: cand.bx + hw,
      y2: cand.by + hh,
    };
    if (box.x1 < minX || box.x2 > maxX || box.y1 < minY || box.y2 > maxY) continue;
    if (hardObstacles.some((obs) => rectsOverlap(box, obs, 8))) continue;

    let softArea = 0;
    for (const obs of softObstacles) {
      softArea += rectOverlapArea(box, obs);
    }
    const dist = Math.hypot(cand.bx - yx, cand.by - yy);
    const score = softArea * 0.25 + dist;
    if (!best || score < best.score) {
      best = { bx: cand.bx, by: cand.by, score };
    }
  }

  if (best) return { bx: best.bx, by: best.by };
  return {
    bx: Math.max(minX + hw, Math.min(maxX - hw, yx + 135)),
    by: Math.max(minY + hh, Math.min(maxY - hh, yy - 42)),
  };
}

function getShapeStyle(kind: MapSpec['shapes'][number]['kind']): {
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
} {
  switch (kind) {
    case 'park':
      return {
        fill: 'color-mix(in srgb, var(--color-reading) 12%, var(--color-surface))',
        stroke: 'color-mix(in srgb, var(--color-reading) 42%, var(--color-border))',
        strokeWidth: 1.5,
        strokeDasharray: '4 3',
      };
    case 'water':
      return {
        fill: 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))',
        stroke: 'color-mix(in srgb, var(--color-info) 48%, var(--color-border))',
        strokeWidth: 1.5,
      };
    case 'road':
      return {
        fill: 'var(--color-surface-2)',
        stroke: 'var(--color-border)',
        strokeWidth: 2,
      };
    case 'path':
      return {
        fill: 'none',
        stroke: 'var(--color-text-dim)',
        strokeWidth: 2,
        strokeDasharray: '6 4',
      };
    case 'parking':
      return {
        fill: 'color-mix(in srgb, var(--color-text-faint) 12%, var(--color-surface))',
        stroke: 'var(--color-border)',
        strokeWidth: 1.5,
      };
    case 'entrance':
      return {
        fill: 'color-mix(in srgb, var(--color-listening) 18%, var(--color-surface))',
        stroke: 'var(--color-listening)',
        strokeWidth: 2,
      };
    case 'building':
      return {
        fill: 'var(--color-surface-2)',
        stroke: 'var(--color-text-dim)',
        strokeWidth: 1.5,
      };
    case 'label':
    default:
      return {
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
      };
  }
}

export const MapView: React.FC<MapViewProps> = ({
  spec,
  selectedKey = null,
  assignedSlots = {},
  onSelectSlot,
  interactive = true,
  showZoomControls = true,
  badge,
  title,
  className = '',
}) => {
  const [zoom, setZoom] = useState(1);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const vb = useMemo(() => parseViewBox(spec.viewBox), [spec.viewBox]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const update = () => {
      // Trừ padding ngang p-2.5 (20px) để tính chiều rộng vùng vẽ SVG thực
      setContainerWidth(Math.max(0, el.clientWidth - 20));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // D4 / SR-80 / SR-44: tính chiều rộng cơ sở theo viewBox để ở zoom=1 mọi <text> >= 14.5px (và >= 12.3px ngay cả ở 85%),
  // đồng thời nút -/+ phóng to/thu nhỏ thật (không dùng minWidth cứng chặn zoom và không transition: width)
  const minReadableWidthPx = Math.ceil(vb.w * (TARGET_MIN_RENDERED_FONT_PX / MIN_SVG_FONT_UNITS));
  const baseWidthPx = Math.max(containerWidth, minReadableWidthPx);
  const scaledWidthPx = Math.round(baseWidthPx * zoom);

  const compassX = vb.x + vb.w - 50;
  const compassY = vb.y + 52;

  const badgePos = useMemo(
    () => resolveYouAreHereBadgePos(spec, vb, compassX, compassY),
    [spec, vb, compassX, compassY],
  );

  // Neo chấm đỏ ở mép cổng (không đè lên chữ "Main Gate" / "West Gate")
  const youAreHereAnchor = useMemo(
    () => (spec.youAreHere && badgePos ? resolveYouAreHereAnchor(spec, badgePos) : null),
    [spec, badgePos],
  );

  // Tính đường chỉ dẫn nối từ mép hộp "Vị trí xuất phát" tới chấm đỏ ở rìa cổng
  const leaderCoords = useMemo(() => {
    if (!youAreHereAnchor || !badgePos) return null;
    const { ax, ay } = youAreHereAnchor;
    const { bx, by } = badgePos;
    const dx = ax - bx;
    const dy = ay - by;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return null;
    const hw = YOU_ARE_HERE_BADGE_W / 2;
    const hh = YOU_ARE_HERE_BADGE_H / 2;
    const tx = dx !== 0 ? hw / Math.abs(dx) : Infinity;
    const ty = dy !== 0 ? hh / Math.abs(dy) : Infinity;
    const tEdge = Math.min(tx, ty);
    const x1 = bx + dx * tEdge;
    const y1 = by + dy * tEdge;
    const stopRatio = Math.max(0, (dist - 7) / dist);
    const x2 = bx + dx * stopRatio;
    const y2 = by + dy * stopRatio;
    return { x1, y1, x2, y2 };
  }, [youAreHereAnchor, badgePos]);

  return (
    <div
      className={`rounded-[var(--radius-md)] border overflow-hidden ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
      }}
      data-testid="map-view"
    >
      {/* Header + zoom controls */}
      <div
        className="px-3 py-2 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-surface-2)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold truncate" style={{ color: 'var(--color-text)' }}>
            {title ?? 'Bản đồ khu vực'}
          </span>
          {badge && (
            <span
              className="text-xs font-bold px-2 py-0.5 rounded-[var(--radius-sm)] border shrink-0 tabular-nums"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {badge}
            </span>
          )}
        </div>
        {showZoomControls && (
          <div className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
              aria-label="Thu nhỏ bản đồ"
              data-testid="map-zoom-out"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[var(--radius-sm)] border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span
              className="text-xs font-semibold tabular-nums px-1"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
              data-testid="map-zoom-pct"
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              aria-label="Phóng to bản đồ"
              data-testid="map-zoom-in"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[var(--radius-sm)] border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Đặt lại thu phóng"
                data-testid="map-zoom-reset"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[var(--radius-sm)] border cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-dim)',
                }}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Gợi ý kéo ngang / thu phóng trên mobile (< sm), cỡ chữ >= 12px */}
      <div
        className="sm:hidden px-3 py-1.5 border-b text-xs"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text-dim)',
        }}
        data-testid="map-scroll-hint"
      >
        ↔ Kéo ngang hoặc bấm +/− để xem toàn bản đồ
      </div>

      {/* Scrollable zoom container — width tính toán học theo viewBox & zoom, không khóa minWidth và không transition: width */}
      <div
        ref={scrollContainerRef}
        className="overflow-auto p-2.5"
        style={{ backgroundColor: 'var(--color-bg)' }}
      >
        <div style={{ width: `${scaledWidthPx}px` }}>
          <svg
            viewBox={spec.viewBox}
            className="w-full h-auto block rounded-[var(--radius-sm)]"
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
            role="img"
            aria-label={title ?? 'Bản đồ IELTS Listening'}
          >
            {/* Base map shapes */}
            {spec.shapes.map((shape) => {
              const st = getShapeStyle(shape.kind);
              const { cx: centerX, cy: centerY } = resolveShapeLabelPos(shape, spec.shapes, spec.slots);
              const rotated = shouldRotateVerticalLabel(shape);

              return (
                <g key={shape.id}>
                  {shape.d ? (
                    <path
                      d={shape.d}
                      fill={shape.kind === 'path' ? 'none' : st.fill}
                      stroke={st.stroke}
                      strokeWidth={st.strokeWidth}
                      strokeDasharray={st.strokeDasharray}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : shape.kind !== 'label' &&
                    shape.x !== undefined &&
                    shape.y !== undefined &&
                    shape.w !== undefined &&
                    shape.h !== undefined ? (
                    <rect
                      x={shape.x}
                      y={shape.y}
                      width={shape.w}
                      height={shape.h}
                      rx={shape.kind === 'building' || shape.kind === 'parking' ? 6 : 3}
                      fill={st.fill}
                      stroke={st.stroke}
                      strokeWidth={st.strokeWidth}
                      strokeDasharray={st.strokeDasharray}
                    />
                  ) : null}

                  {shape.label && (
                    <text
                      x={centerX}
                      y={centerY}
                      transform={rotated ? `rotate(-90, ${centerX}, ${centerY})` : undefined}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={16}
                      fontWeight={shape.kind === 'building' || shape.kind === 'entrance' ? 600 : 500}
                      style={{
                        fill:
                          shape.kind === 'entrance'
                            ? 'var(--color-listening)'
                            : 'var(--color-text-dim)',
                        fontFamily: 'var(--font-ui)',
                        pointerEvents: 'none',
                      }}
                    >
                      {shape.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Compass rose (chữ N/E/W/S >= 16 SVG units) */}
            {spec.compass && (
              <g transform={`translate(${compassX}, ${compassY})`} aria-label="La bàn phương hướng">
                <circle
                  cx={0}
                  cy={0}
                  r={20}
                  fill="var(--color-surface-2)"
                  stroke="var(--color-border)"
                  strokeWidth={1.5}
                />
                <polygon
                  points="0,-14 4,-2 0,-5 -4,-2"
                  fill="var(--color-listening)"
                />
                <polygon
                  points="0,14 4,2 0,5 -4,2"
                  fill="var(--color-text-faint)"
                />
                <text
                  x={0}
                  y={-28}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={16}
                  fontWeight={700}
                  style={{ fill: 'var(--color-text)', fontFamily: 'var(--font-mono)' }}
                >
                  N
                </text>
                <text
                  x={31}
                  y={0}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={16}
                  fontWeight={600}
                  style={{ fill: 'var(--color-text-dim)', fontFamily: 'var(--font-mono)' }}
                >
                  E
                </text>
                <text
                  x={-31}
                  y={0}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={16}
                  fontWeight={600}
                  style={{ fill: 'var(--color-text-dim)', fontFamily: 'var(--font-mono)' }}
                >
                  W
                </text>
                <text
                  x={0}
                  y={31}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={16}
                  fontWeight={600}
                  style={{ fill: 'var(--color-text-dim)', fontFamily: 'var(--font-mono)' }}
                >
                  S
                </text>
              </g>
            )}

            {/* "Vị trí xuất phát" — tách hộp nhãn & chấm neo rìa cổng để 0 đè bất kỳ nhãn địa danh/cổng nào */}
            {spec.youAreHere && badgePos && youAreHereAnchor && (
              <g aria-label="Vị trí xuất phát" data-testid="map-you-are-here">
                {leaderCoords && (
                  <line
                    x1={leaderCoords.x1}
                    y1={leaderCoords.y1}
                    x2={leaderCoords.x2}
                    y2={leaderCoords.y2}
                    stroke="var(--color-wrong)"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                )}
                <circle
                  cx={youAreHereAnchor.ax}
                  cy={youAreHereAnchor.ay}
                  r={5.5}
                  fill="var(--color-wrong)"
                  stroke="var(--color-surface)"
                  strokeWidth={2}
                />
                <g transform={`translate(${badgePos.bx}, ${badgePos.by})`}>
                  <rect
                    x={-YOU_ARE_HERE_BADGE_W / 2}
                    y={-YOU_ARE_HERE_BADGE_H / 2}
                    width={YOU_ARE_HERE_BADGE_W}
                    height={YOU_ARE_HERE_BADGE_H}
                    rx={6}
                    fill="var(--color-surface-2)"
                    stroke="var(--color-wrong)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={-YOU_ARE_HERE_BADGE_W / 2 + 12}
                    cy={0}
                    r={4.5}
                    fill="var(--color-wrong)"
                  />
                  <text
                    x={7}
                    y={0}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={16}
                    fontWeight={700}
                    style={{ fill: 'var(--color-text)', fontFamily: 'var(--font-ui)' }}
                  >
                    Vị trí xuất phát
                  </text>
                </g>
              </g>
            )}

            {/* Interactive A-H / A-I slots */}
            {spec.slots.map((slot) => {
              const keyUpper = slot.key.toUpperCase();
              const isSelected = selectedKey?.toUpperCase() === keyUpper;
              const isHovered = hoveredKey === keyUpper;
              const isFocused = focusedKey === keyUpper;
              const assigned = assignedSlots[keyUpper] ?? assignedSlots[slot.key];

              let fill = 'var(--color-surface)';
              let stroke = 'var(--color-listening)';
              let textFill = 'var(--color-text)';

              if (assigned?.status === 'correct') {
                fill = 'color-mix(in srgb, var(--color-correct) 22%, var(--color-surface))';
                stroke = 'var(--color-correct)';
              } else if (assigned?.status === 'wrong') {
                fill = 'color-mix(in srgb, var(--color-wrong) 22%, var(--color-surface))';
                stroke = 'var(--color-wrong)';
              } else if (isSelected) {
                fill = 'var(--color-listening)';
                stroke = 'var(--color-listening)';
                textFill = 'var(--color-bg)';
              } else if (assigned) {
                fill = 'color-mix(in srgb, var(--color-info) 20%, var(--color-surface))';
                stroke = 'var(--color-info)';
              }

              // REVIEW-A #3: giữ scale nhẹ 1.04 & vẽ vòng focus tròn SVG thay outline vuông ôm r=32
              const scale = isHovered || isSelected ? 1.04 : 1;

              return (
                <g
                  key={slot.key}
                  transform={`translate(${slot.x}, ${slot.y}) scale(${scale})`}
                  className="focus:outline-none"
                  style={{
                    cursor: interactive ? 'pointer' : 'default',
                    transition: 'transform 140ms ease-out',
                    outline: 'none',
                  }}
                  role={interactive ? 'button' : undefined}
                  tabIndex={interactive ? 0 : undefined}
                  aria-label={`Vị trí ${keyUpper}${
                    assigned ? `, đã gán câu ${assigned.questionNumber}` : ''
                  }`}
                  data-testid={`map-slot-${keyUpper}`}
                  onMouseEnter={() => setHoveredKey(keyUpper)}
                  onMouseLeave={() => setHoveredKey((cur) => (cur === keyUpper ? null : cur))}
                  onFocus={() => setFocusedKey(keyUpper)}
                  onBlur={() => setFocusedKey((cur) => (cur === keyUpper ? null : cur))}
                  onClick={() => {
                    if (interactive) onSelectSlot?.(keyUpper);
                  }}
                  onKeyDown={(e) => {
                    if (!interactive) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSlot?.(keyUpper);
                    }
                  }}
                >
                  {/* Invisible hit-box circle: r=32 SVG units >= 49 px ngay cả ở zoom 85% (D3) */}
                  <circle
                    cx={0}
                    cy={0}
                    r={32}
                    fill="transparent"
                    stroke="none"
                    aria-hidden="true"
                  />
                  {isFocused && (
                    <circle
                      cx={0}
                      cy={0}
                      r={24}
                      fill="none"
                      stroke="var(--color-listening)"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                      aria-hidden="true"
                    />
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={20}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  <text
                    x={0}
                    y={1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={18}
                    fontWeight={800}
                    style={{
                      fill: textFill,
                      fontFamily: 'var(--font-mono)',
                      pointerEvents: 'none',
                    }}
                  >
                    {keyUpper}
                  </text>

                  {assigned && (
                    <g transform="translate(18, -18)">
                      <rect
                        x={-14}
                        y={-11}
                        width={28}
                        height={22}
                        rx={9}
                        fill={
                          assigned.status === 'correct'
                            ? 'var(--color-correct)'
                            : assigned.status === 'wrong'
                              ? 'var(--color-wrong)'
                              : 'var(--color-info)'
                        }
                      />
                      <text
                        x={0}
                        y={0}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={16}
                        fontWeight={800}
                        style={{
                          fill: 'var(--color-bg)',
                          fontFamily: 'var(--font-mono)',
                          pointerEvents: 'none',
                        }}
                      >
                        {assigned.questionNumber}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};
