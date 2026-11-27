export const MAX_SENTENCE_CHARS = 300;
export const MAX_TERM_CHARS = 80;

export const DEFAULT_BLOCKED_HOSTS: readonly string[] = [
  'mail.google.com',
  '*.bank*',
  'accounts.*',
  'chrome://*',
  'chrome-extension://*',
];

export interface SelectionRect {
  top: number;
  left: number;
  bottom: number;
  right: number;
  width: number;
  height: number;
}

export interface ExtractedContext {
  term: string;
  sourceSentence: string;
  sourceUrl: string;
  sourceTitle: string;
  rect: SelectionRect;
}

function wildcardToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i');
}

/**
 * Checks default privacy blocklist (`mail.google.com`, `*.bank*`, `accounts.*`, `chrome://*`)
 * plus user-disabled hosts stored in `chrome.storage.local` (INV-VS-12, BV-07).
 */
export function isHostBlocked(urlOrHost: string, disabledHosts: readonly string[] = []): boolean {
  const raw = (urlOrHost || '').trim();
  if (!raw) return true;

  const lower = raw.toLowerCase();
  if (
    lower.startsWith('chrome://') ||
    lower.startsWith('chrome-extension://') ||
    lower.startsWith('edge://') ||
    lower.startsWith('about:')
  ) {
    return true;
  }

  let hostname = lower;
  try {
    const parsed = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return true;
    }
    hostname = parsed.hostname.toLowerCase();
  } catch {
    hostname = lower.split('/')[0] ?? lower;
  }

  if (hostname === 'mail.google.com' || hostname.endsWith('.mail.google.com')) {
    return true;
  }
  if (hostname.startsWith('accounts.')) {
    return true;
  }
  if (/(^|\.)[^.]*bank[^.]*(\.|$)/i.test(hostname)) {
    return true;
  }

  for (const entry of disabledHosts) {
    const clean = entry.trim().toLowerCase();
    if (!clean) continue;
    if (clean.includes('*')) {
      if (wildcardToRegex(clean).test(hostname) || wildcardToRegex(clean).test(lower)) {
        return true;
      }
    } else if (hostname === clean || hostname.endsWith(`.${clean}`)) {
      return true;
    }
  }

  return false;
}

/**
 * Skips editable, password, and credit-card inputs so clipper never reads sensitive fields (BV-07).
 */
export function isSensitiveElement(node: Node | null | undefined): boolean {
  let current: Node | null | undefined = node;
  while (current) {
    if (current.nodeType === 1) {
      const el = current as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        return true;
      }
      if (el.isContentEditable) {
        return true;
      }
      const ce = el.getAttribute('contenteditable');
      if (ce !== null && ce.toLowerCase() !== 'false') {
        return true;
      }
      const typeAttr = (el.getAttribute('type') ?? '').toLowerCase();
      if (typeAttr === 'password') {
        return true;
      }
      const autoComplete = (el.getAttribute('autocomplete') ?? '').toLowerCase();
      if (autoComplete.includes('cc-')) {
        return true;
      }
    }
    current = current.parentNode;
  }
  return false;
}

function clampAroundTerm(sentence: string, term: string, maxLen: number): string {
  const clean = sentence.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const idx = clean.toLowerCase().indexOf(term.trim().toLowerCase());
  if (idx === -1) return clean.slice(0, maxLen).trim();
  const half = Math.floor((maxLen - term.length) / 2);
  let start = Math.max(0, idx - half);
  let end = Math.min(clean.length, start + maxLen);
  if (end - start < maxLen) {
    start = Math.max(0, end - maxLen);
  }
  return clean.slice(start, end).trim();
}

/**
 * Extracts strictly 1 sentence containing `term` using `Intl.Segmenter`, clamped to `<= 300` chars (BV-07).
 */
export function extractSingleSentence(
  blockText: string,
  term: string,
  maxLen = MAX_SENTENCE_CHARS,
): string {
  const normalizedBlock = (blockText || '').replace(/\s+/g, ' ').trim();
  if (!normalizedBlock) return '';

  const targetLower = term.trim().toLowerCase();
  const segments: string[] = [];

  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
    for (const part of segmenter.segment(normalizedBlock)) {
      const s = part.segment.trim();
      if (s) segments.push(s);
    }
  } else {
    for (const part of normalizedBlock.split(/(?<=[.!?])\s+/)) {
      const s = part.trim();
      if (s) segments.push(s);
    }
  }

  const matched =
    segments.find((seg) => seg.toLowerCase().includes(targetLower)) ??
    segments[0] ??
    normalizedBlock;

  return clampAroundTerm(matched, term, maxLen);
}

function findEnclosingBlockText(node: Node | null): string {
  let current: Node | null = node;
  while (current && current.nodeType !== 1) {
    current = current.parentNode;
  }
  let el = current as HTMLElement | null;
  const blockTags = new Set(['P', 'LI', 'DD', 'DT', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'TD', 'ARTICLE', 'SECTION', 'DIV']);
  while (el && el.parentElement && !blockTags.has(el.tagName.toUpperCase())) {
    el = el.parentElement;
  }
  return (el?.textContent ?? node?.textContent ?? '').trim();
}

export function extractSelectionContext(
  doc: Document = document,
  win: Window = window,
  disabledHosts: readonly string[] = [],
): ExtractedContext | null {
  const href = win.location?.href ?? '';
  if (isHostBlocked(href, disabledHosts)) {
    return null;
  }
  if (isSensitiveElement(doc.activeElement)) {
    return null;
  }

  const sel = win.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
    return null;
  }
  if (isSensitiveElement(sel.anchorNode) || isSensitiveElement(sel.focusNode)) {
    return null;
  }

  const rawTerm = sel.toString().replace(/\s+/g, ' ').trim();
  if (!rawTerm || rawTerm.length > MAX_TERM_CHARS) {
    return null;
  }

  const range = sel.getRangeAt(0);
  const rawRect = range.getBoundingClientRect();
  const blockText = findEnclosingBlockText(range.commonAncestorContainer);
  const sourceSentence = extractSingleSentence(blockText, rawTerm, MAX_SENTENCE_CHARS);

  return {
    term: rawTerm,
    sourceSentence,
    sourceUrl: href,
    sourceTitle: (doc.title ?? '').slice(0, 200),
    rect: {
      top: rawRect.top,
      left: rawRect.left,
      bottom: rawRect.bottom,
      right: rawRect.right,
      width: rawRect.width,
      height: rawRect.height,
    },
  };
}
