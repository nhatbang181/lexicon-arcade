import { isHostBlocked, isSensitiveElement } from './extractContext';
import { normalizeLemma } from './lemmaNormalizer';

export const HIGHLIGHTER_STYLE_ID = 'iceelse-hl-style';
export const HIGHLIGHT_NAME_PREFIX = 'iceelse-';
export const HIGHLIGHTER_BUDGET_MS = 7.5;
export const MUTATION_DEBOUNCE_MS = 250;
export const MAX_HIGHLIGHT_RANGES = 1500;

export const HIGHLIGHTER_SKIP_TAGS: ReadonlySet<string> = new Set([
  'SCRIPT', 'STYLE', 'CODE', 'PRE', 'INPUT', 'TEXTAREA',
  'NOSCRIPT', 'SVG', 'CANVAS', 'IFRAME', 'SELECT', 'OPTION',
]);

export const EXTENSION_HOST_IDS: ReadonlySet<string> = new Set([
  'iceelse-clipper-host',
  'iceelse-clipper-toast-host',
  'iceelse-hl-tip-host',
]);

export interface HighlightLemmaItem {
  lemma: string;
  id: string;
  meaningVi: string;
  ipaUs?: string;
  status: string;
}

export interface TrackedHighlightRange {
  range: Range;
  node: Text;
  item: HighlightLemmaItem;
  surface: string;
  status: string;
}

export interface CaretOffsetPoint {
  node: Node;
  offset: number;
}

interface HighlightLike {
  add(r: AbstractRange): unknown;
  delete(r: AbstractRange): boolean;
  clear(): void;
  readonly size: number;
}

interface HighlightRegistryLike {
  set(name: string, hl: HighlightLike): unknown;
  delete(name: string): boolean;
}

const WORD_RE = /[A-Za-z]+(?:['-][A-Za-z]+)*/g;

// Ultra-subtle dotted underline only; NEVER solid background fill (INV-VS-13)
export const HIGHLIGHT_CSS_RULES =
  `::highlight(${HIGHLIGHT_NAME_PREFIX}active),::highlight(${HIGHLIGHT_NAME_PREFIX}inbox){` +
  'text-decoration:underline dotted 1px;text-underline-offset:2px;opacity:0.5;}';

export function shouldSkipTextNode(node: Node): boolean {
  let cur: Node | null = node.parentNode;
  while (cur) {
    if (cur.nodeType === 1) {
      const el = cur as HTMLElement;
      if (HIGHLIGHTER_SKIP_TAGS.has(el.tagName.toUpperCase()) || EXTENSION_HOST_IDS.has(el.id) || isSensitiveElement(el)) {
        return true;
      }
    }
    cur = cur.parentNode;
  }
  return false;
}

export function getCaretTextOffsetAtPoint(doc: Document, x: number, y: number): CaretOffsetPoint | null {
  const d = doc as unknown as {
    caretPositionFromPoint?: (a: number, b: number) => { offsetNode: Node | null; offset: number } | null;
    caretRangeFromPoint?: (a: number, b: number) => Range | null;
  };
  if (typeof d.caretPositionFromPoint === 'function') {
    const pos = d.caretPositionFromPoint(x, y);
    return pos?.offsetNode ? { node: pos.offsetNode, offset: pos.offset } : null;
  }
  if (typeof d.caretRangeFromPoint === 'function') {
    const r = d.caretRangeFromPoint(x, y);
    return r?.startContainer ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

export interface HighlighterOptions {
  doc?: Document;
  win?: Window;
  budgetMs?: number;
  debounceMs?: number;
  now?: () => number;
  disabledHosts?: readonly string[];
  onInspect?(hit: TrackedHighlightRange, point: { x: number; y: number }): void;
}

export interface HighlighterController {
  start(lemmas: readonly HighlightLemmaItem[]): void;
  updateDisabledHosts(disabledHosts: readonly string[]): void;
  pruneDetachedRanges(): number;
  scanSubtreeSync(root: Node): number;
  hitTestPoint(x: number, y: number): TrackedHighlightRange | null;
  getTrackedRanges(): readonly TrackedHighlightRange[];
  isRunning(): boolean;
  stop(): void;
}

export function createWebHighlighter(options?: HighlighterOptions): HighlighterController {
  const doc = options?.doc ?? document;
  const win = options?.win ?? window;
  const budgetMs = options?.budgetMs ?? HIGHLIGHTER_BUDGET_MS;
  const debounceMs = options?.debounceMs ?? MUTATION_DEBOUNCE_MS;
  const nowFn = options?.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

  let disabledHosts: readonly string[] = options?.disabledHosts ?? [];
  let running = false;
  let lemmaMap = new Map<string, HighlightLemmaItem>();
  let lemmaSet = new Set<string>();
  const hlByStatus = new Map<string, HighlightLike>();
  let tracked: TrackedHighlightRange[] = [];
  let scanned = new WeakSet<Text>();
  let observer: MutationObserver | null = null;
  const pending = new Set<Node>();
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let resumeTimer: ReturnType<typeof setTimeout> | null = null;
  let hoverTimer: ReturnType<typeof setTimeout> | null = null;
  let lastHoverKey = '';

  const getRegistry = () => (globalThis as unknown as { CSS?: { highlights?: HighlightRegistryLike } }).CSS?.highlights ?? null;

  function statusHl(status: string): HighlightLike | null {
    const reg = getRegistry();
    const Ctor = (globalThis as unknown as { Highlight?: new () => HighlightLike }).Highlight;
    if (!reg || typeof Ctor !== 'function') return null;
    const key = status === 'inbox' ? 'inbox' : 'active';
    let hl = hlByStatus.get(key);
    if (!hl) {
      hl = new Ctor();
      hlByStatus.set(key, hl);
      reg.set(`${HIGHLIGHT_NAME_PREFIX}${key}`, hl);
    }
    return hl;
  }

  function pruneDetachedRanges(): number {
    let removed = 0;
    const kept: TrackedHighlightRange[] = [];
    for (const e of tracked) {
      if (!e.range.startContainer.isConnected || !e.range.endContainer.isConnected || !e.node.isConnected || e.range.collapsed) {
        hlByStatus.get(e.status)?.delete(e.range);
        removed += 1;
      } else {
        kept.push(e);
      }
    }
    tracked = kept;
    return removed;
  }

  function scanText(node: Text): number {
    if (tracked.length >= MAX_HIGHLIGHT_RANGES || scanned.has(node) || !node.isConnected || shouldSkipTextNode(node)) return 0;
    const text = node.nodeValue;
    if (!text || text.length < 2) return 0;
    scanned.add(node);

    let added = 0;
    WORD_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = WORD_RE.exec(text)) !== null) {
      if (tracked.length >= MAX_HIGHLIGHT_RANGES) break;
      const surface = m[0];
      if (surface.length < 2) continue;
      const item = lemmaMap.get(normalizeLemma(surface, lemmaSet));
      if (!item) continue;

      const range = doc.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + surface.length);
      const status = item.status === 'inbox' ? 'inbox' : 'active';
      statusHl(status)?.add(range);
      tracked.push({ range, node, item, surface, status });
      added += 1;
    }
    return added;
  }

  function walkBudgeted(walker: TreeWalker): number {
    let added = 0;
    const startMs = nowFn();
    let cur = walker.nextNode();
    while (cur && running) {
      if (cur.nodeType === 3) added += scanText(cur as Text);
      if (tracked.length >= MAX_HIGHLIGHT_RANGES) break;
      if (nowFn() - startMs >= budgetMs) {
        resumeTimer = setTimeout(() => {
          resumeTimer = null;
          walkBudgeted(walker);
        }, 16);
        break;
      }
      cur = walker.nextNode();
    }
    return added;
  }

  const makeWalker = (root: Node) => doc.createTreeWalker(root, typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4);

  function scanSubtreeSync(root: Node): number {
    if (!root || lemmaSet.size === 0) return 0;
    return root.nodeType === 3 ? scanText(root as Text) : walkBudgeted(makeWalker(root));
  }

  function hitTestPoint(x: number, y: number): TrackedHighlightRange | null {
    if (!running || tracked.length === 0) return null;
    pruneDetachedRanges();
    const pt = getCaretTextOffsetAtPoint(doc, x, y);
    if (!pt) return null;
    return tracked.find((e) => e.range.startContainer === pt.node && pt.offset >= e.range.startOffset && pt.offset <= e.range.endOffset) ?? null;
  }

  const onMove = (ev: MouseEvent) => {
    if (!running || !options?.onInspect) return;
    if (hoverTimer) clearTimeout(hoverTimer);
    const { clientX: x, clientY: y } = ev;
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      const hit = hitTestPoint(x, y);
      if (!hit) {
        lastHoverKey = '';
        return;
      }
      const key = `${hit.item.id}:${hit.range.startOffset}`;
      if (key !== lastHoverKey) {
        lastHoverKey = key;
        options.onInspect?.(hit, { x, y });
      }
    }, 180);
  };

  const onClick = (ev: MouseEvent) => {
    if (!running || !options?.onInspect) return;
    const hit = hitTestPoint(ev.clientX, ev.clientY);
    if (hit) options.onInspect(hit, { x: ev.clientX, y: ev.clientY });
  };

  function start(lemmas: readonly HighlightLemmaItem[]): void {
    stop();
    if (!doc.body || lemmas.length === 0 || isHostBlocked(win.location?.href ?? '', disabledHosts)) return;

    lemmaMap = new Map();
    lemmaSet = new Set();
    for (const item of lemmas) {
      const k = item.lemma.trim().toLowerCase();
      if (k) {
        lemmaMap.set(k, item);
        lemmaSet.add(k);
      }
    }
    if (lemmaSet.size === 0) return;

    running = true;
    if (!doc.getElementById(HIGHLIGHTER_STYLE_ID)) {
      const s = doc.createElement('style');
      s.id = HIGHLIGHTER_STYLE_ID;
      s.textContent = HIGHLIGHT_CSS_RULES;
      (doc.head ?? doc.documentElement)?.appendChild(s);
    }

    walkBudgeted(makeWalker(doc.body));

    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver((records) => {
        if (!running) return;
        let dirty = false;
        for (const r of records) {
          if (r.type === 'characterData' && r.target && !shouldSkipTextNode(r.target)) {
            pending.add(r.target);
            dirty = true;
          } else if (r.type === 'childList') {
            for (const n of Array.from(r.addedNodes)) {
              if (n.nodeType === 1 && EXTENSION_HOST_IDS.has((n as HTMLElement).id)) continue;
              pending.add(n);
              dirty = true;
            }
            if (r.removedNodes.length > 0) dirty = true;
          }
        }
        if (dirty) {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            debounceTimer = null;
            if (!running) return;
            pruneDetachedRanges();
            const roots = Array.from(pending);
            pending.clear();
            for (const root of roots) {
              if (!root.isConnected) continue;
              if (root.nodeType === 3) {
                scanned.delete(root as Text);
                scanText(root as Text);
              } else {
                walkBudgeted(makeWalker(root));
              }
            }
          }, debounceMs);
        }
      });
      observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
    }

    doc.addEventListener('mousemove', onMove, { passive: true });
    doc.addEventListener('click', onClick, { passive: true });
  }

  function stop(): void {
    running = false;
    if (debounceTimer) clearTimeout(debounceTimer);
    if (resumeTimer) clearTimeout(resumeTimer);
    if (hoverTimer) clearTimeout(hoverTimer);
    debounceTimer = resumeTimer = hoverTimer = null;
    pending.clear();
    observer?.disconnect();
    observer = null;
    doc.removeEventListener('mousemove', onMove);
    doc.removeEventListener('click', onClick);
    const reg = getRegistry();
    for (const [k, hl] of hlByStatus.entries()) {
      hl.clear();
      reg?.delete(`${HIGHLIGHT_NAME_PREFIX}${k}`);
    }
    hlByStatus.clear();
    tracked = [];
    scanned = new WeakSet<Text>();
    doc.getElementById(HIGHLIGHTER_STYLE_ID)?.remove();
    lastHoverKey = '';
  }

  return {
    start,
    updateDisabledHosts(next) {
      disabledHosts = next;
      if (running && isHostBlocked(win.location?.href ?? '', disabledHosts)) stop();
    },
    pruneDetachedRanges,
    scanSubtreeSync,
    hitTestPoint,
    getTrackedRanges: () => tracked,
    isRunning: () => running,
    stop,
  };
}
