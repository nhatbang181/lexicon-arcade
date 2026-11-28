/**
 * Helper thuần nhận diện vùng đọc tĩnh / nhập liệu (Calm Zone — G15 / INV-SK-07).
 * Không phụ thuộc DOM global (dùng duck-typing) để chạy thuần trong Node/Vitest lẫn trình duyệt.
 */

export interface CalmTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

export const CALM_ZONE_SELECTOR =
  '[data-ui="passage"], [data-calm-zone="true"], input, textarea, [contenteditable="true"], [contenteditable=""]';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function isEditableTarget(target: CalmTargetLike | null | undefined): boolean {
  if (!target) return false;
  if (typeof target.tagName === 'string' && EDITABLE_TAGS.has(target.tagName.toUpperCase())) {
    return true;
  }
  if (target.isContentEditable === true) {
    return true;
  }
  const attr = target.getAttribute?.('contenteditable');
  return attr === '' || attr === 'true';
}

export interface CalmCheckInput {
  target?: CalmTargetLike | null;
  examLock?: boolean;
  explicitCalm?: boolean;
}

export function isInCalmZone(input: CalmCheckInput): boolean {
  if (input.examLock === true || input.explicitCalm === true) {
    return true;
  }
  const target = input.target;
  if (!target) return false;
  if (isEditableTarget(target)) return true;
  if (target.getAttribute?.('data-ui') === 'passage') return true;
  if (target.getAttribute?.('data-calm-zone') === 'true') return true;
  if (typeof target.closest === 'function') {
    return Boolean(target.closest(CALM_ZONE_SELECTOR));
  }
  return false;
}
