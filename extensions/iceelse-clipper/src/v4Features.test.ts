import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import manifestRaw from '../manifest.json?raw';
import {
  ensureFlushAlarm,
  FLUSH_ALARM_NAME,
  handleActionClicked,
  handleRuntimeMessage,
  LEMMAS_ALARM_NAME,
  refreshHighlightLemmas,
} from './background';
import {
  buildYouTubeTimestampUrl,
  extractSelectionContext,
  extractYouTubeCaptionContext,
  extractYouTubeVideoId,
} from './extractContext';
import {
  createWebHighlighter,
  getCaretTextOffsetAtPoint,
  HIGHLIGHT_CSS_RULES,
  HIGHLIGHT_NAME_PREFIX,
  HIGHLIGHTER_STYLE_ID,
  MUTATION_DEBOUNCE_MS,
  type HighlightLemmaItem,
} from './highlighter';
import { buildSense } from './instantTranslate';
import { IRREGULAR_LEMMAS, normalizeLemma, normalizeLemmaCandidates } from './lemmaNormalizer';
import { enqueueCapture, readQueue, type StorageLike } from './offlineQueue';
import { mountSidePanelUi, translateInSidePanel, type SidePanelBridge } from './sidepanel';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, unknown>();
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) {
        if (map.has(k)) out[k] = map.get(k);
      }
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) {
        map.set(k, v);
      }
    },
  };
}

class FakeHighlight {
  ranges = new Set<AbstractRange>();
  add(r: AbstractRange) {
    this.ranges.add(r);
    return this;
  }
  delete(r: AbstractRange) {
    return this.ranges.delete(r);
  }
  clear() {
    this.ranges.clear();
  }
  get size() {
    return this.ranges.size;
  }
}

describe('V4-1. Manifest & Side Panel synchronous open (BV-17)', () => {
  it('declares side_panel.default_path and minimum_chrome_version 116 in manifest.json', () => {
    const manifest = JSON.parse(manifestRaw) as {
      minimum_chrome_version?: string;
      permissions?: string[];
      side_panel?: { default_path?: string };
    };
    expect(manifest.minimum_chrome_version).toBe('116');
    expect(manifest.permissions).toContain('sidePanel');
    expect(manifest.side_panel?.default_path).toBe('sidepanel.html');
  });

  it('calls chrome.sidePanel.open({ tabId }) SYNCHRONOUSLY before any await or microtask (BV-17)', async () => {
    const order: string[] = [];
    const openSpy = vi.fn(({ tabId }: { tabId: number }) => {
      order.push(`sidePanel.open:${tabId}`);
      return Promise.resolve();
    });

    const opened = handleActionClicked({ id: 42 }, { open: openSpy as unknown as typeof chrome.sidePanel.open });
    order.push('after-sync-call');
    await Promise.resolve();
    order.push('after-microtask');

    expect(opened).toBe(true);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith({ tabId: 42 });
    // Must execute synchronously BEFORE returning from listener!
    expect(order[0]).toBe('sidePanel.open:42');
    expect(order[1]).toBe('after-sync-call');
  });

  it('recreates both flush-queue and refresh-lemmas alarms on SW boot and syncs /api/ext/lemmas', async () => {
    const createSpy = vi.fn();
    ensureFlushAlarm({ create: createSpy } as unknown as typeof chrome.alarms);
    expect(createSpy).toHaveBeenCalledWith(FLUSH_ALARM_NAME, { periodInMinutes: 1 });
    expect(createSpy).toHaveBeenCalledWith(LEMMAS_ALARM_NAME, { periodInMinutes: 15 });

    const storage = createMemoryStorage();
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          items: [
            { lemma: 'mitigate', id: 'pvocab:mitigate_111111', meaningVi: 'giảm nhẹ', ipaUs: '/ˈmɪt.ɪ.ɡeɪt/', status: 'active' },
          ],
          truncated: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await refreshHighlightLemmas({
      storage,
      fetchImpl: mockFetch as unknown as typeof fetch,
      now: 123456,
    });
    expect(res.ok).toBe(true);
    expect(res.items).toHaveLength(1);
    expect(res.items[0]!.lemma).toBe('mitigate');

    // Toggle highlighter ON returns cached lemmas
    const state = (await handleRuntimeMessage(
      { type: 'GET_HIGHLIGHTER_STATE' },
      mockFetch as unknown as typeof fetch,
      storage,
    )) as { enabled: boolean; lemmas: HighlightLemmaItem[] };
    expect(state.enabled).toBe(false); // Default OFF
    expect(state.lemmas).toHaveLength(1);
  });
});

describe('V4-2. YouTube caption (.ytp-caption-segment) & ?t= timestamp extraction', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('builds https://youtu.be/<id>?t=<sec> with Math.floor(currentTime)', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=abc')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.economist.com/watch?v=abc')).toBeNull();
    expect(buildYouTubeTimestampUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 125.89)).toBe(
      'https://youtu.be/dQw4w9WgXcQ?t=125',
    );
    expect(buildYouTubeTimestampUrl('https://m.youtube.com/watch?v=abc_12345', 0.4)).toBe(
      'https://youtu.be/abc_12345?t=0',
    );
  });

  it('extracts joined .ytp-caption-segment text and timestamped URL inside extractSelectionContext', () => {
    const fakeWin = {
      location: { href: 'https://www.youtube.com/watch?v=IELTS_vid99&t=10s' },
      getSelection: () => null,
    } as unknown as Window;

    document.body.innerHTML = `
      <video></video>
      <div class="ytp-caption-window-container">
        <span class="ytp-caption-segment">Governments must mitigate</span>
        <span class="ytp-caption-segment">climate risks immediately.</span>
      </div>
    `;
    const video = document.querySelector('video')!;
    Object.defineProperty(video, 'currentTime', { value: 87.9, configurable: true });

    const yt = extractYouTubeCaptionContext(document, fakeWin);
    expect(yt).not.toBeNull();
    expect(yt!.timestampSec).toBe(87);
    expect(yt!.timestampUrl).toBe('https://youtu.be/IELTS_vid99?t=87');
    expect(yt!.captionText).toBe('Governments must mitigate climate risks immediately.');

    // Simulate selection inside the first caption segment
    const firstSegText = document.querySelector('.ytp-caption-segment')!.firstChild!;
    const range = document.createRange();
    range.setStart(firstSegText, 17);
    range.setEnd(firstSegText, 25); // "mitigate"
    range.getBoundingClientRect = () =>
      ({ top: 50, left: 60, bottom: 70, right: 120, width: 60, height: 20 } as DOMRect);

    const selWin = {
      location: { href: 'https://www.youtube.com/watch?v=IELTS_vid99' },
      getSelection: () => ({
        rangeCount: 1,
        isCollapsed: false,
        anchorNode: firstSegText,
        focusNode: firstSegText,
        toString: () => 'mitigate',
        getRangeAt: () => range,
      }),
    } as unknown as Window;

    const ctx = extractSelectionContext(document, selWin, []);
    expect(ctx).not.toBeNull();
    expect(ctx!.term).toBe('mitigate');
    expect(ctx!.sourceUrl).toBe('https://youtu.be/IELTS_vid99?t=87');
    expect(ctx!.sourceSentence).toBe('Governments must mitigate climate risks immediately.');
    expect(ctx!.youtubeTimestampSec).toBe(87);
  });
});

describe('V4-3. lemmaNormalizer — regular inflections & >= 150 irregular IELTS forms', () => {
  it('includes >= 150 irregular entries and resolves irregular verbs, adjectives, and academic plurals', () => {
    expect(Object.keys(IRREGULAR_LEMMAS).length).toBeGreaterThanOrEqual(150);

    expect(normalizeLemma('went')).toBe('go');
    expect(normalizeLemma('gone')).toBe('go');
    expect(normalizeLemma('understood')).toBe('understand');
    expect(normalizeLemma('withdrawn')).toBe('withdraw');
    expect(normalizeLemma('underwent')).toBe('undergo');
    expect(normalizeLemma('sought')).toBe('seek');
    expect(normalizeLemma('arisen')).toBe('arise');
    expect(normalizeLemma('upheld')).toBe('uphold');
    expect(normalizeLemma('worse')).toBe('bad');
    expect(normalizeLemma('further')).toBe('far');
    expect(normalizeLemma('criteria')).toBe('criterion');
    expect(normalizeLemma('phenomena')).toBe('phenomenon');
    expect(normalizeLemma('analyses')).toBe('analysis');
    expect(normalizeLemma('hypotheses')).toBe('hypothesis');
  });

  it('normalizes regular -s/-es/-ies/-ed/-ied/-ing, doubled consonants, and silent-e stems', () => {
    expect(normalizeLemma('sanctions')).toBe('sanction');
    expect(normalizeLemma('policies')).toBe('policy');
    expect(normalizeLemma('watches')).toBe('watch');
    expect(normalizeLemma('shelves')).toBe('shelf');
    expect(normalizeLemma('studied')).toBe('study');
    expect(normalizeLemma('mitigated')).toBe('mitigate');
    expect(normalizeLemma('mitigating')).toBe('mitigate');
    expect(normalizeLemma('stopped')).toBe('stop');
    expect(normalizeLemma('running')).toBe('run');
    expect(normalizeLemma('lying')).toBe('lie');
    expect(normalizeLemma('easier')).toBe('easy');

    const known = new Set(['mitigate', 'alleviate', 'policy', 'undergo', 'sanction']);
    expect(normalizeLemma('mitigating', known)).toBe('mitigate');
    expect(normalizeLemma('Alleviated', known)).toBe('alleviate');
    expect(normalizeLemma('policies', known)).toBe('policy');
    expect(normalizeLemma('undergone', known)).toBe('undergo');
    expect(normalizeLemma('sanctions', known)).toBe('sanction');
    expect(normalizeLemmaCandidates('mitigating')).toContain('mitigate');
  });
});

describe('V4-4. highlighter — TreeWalker skip, CSS.highlights 1px dotted 0.5, detached prune, caretPositionFromPoint + fallback', () => {
  let highlightRegistry: Map<string, FakeHighlight>;

  beforeEach(() => {
    highlightRegistry = new Map();
    (globalThis as unknown as { CSS: unknown }).CSS = { highlights: highlightRegistry };
    (globalThis as unknown as { Highlight: unknown }).Highlight = FakeHighlight;
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    delete (globalThis as unknown as { CSS?: unknown }).CSS;
    delete (globalThis as unknown as { Highlight?: unknown }).Highlight;
    vi.useRealTimers();
  });

  it('injects ultra-thin 1px dotted underline opacity 0.5 CSS (NO solid background), skips code/pre/input/textarea/contenteditable/password, and matches inflections', () => {
    expect(HIGHLIGHT_CSS_RULES).toContain('underline dotted 1px');
    expect(HIGHLIGHT_CSS_RULES).toContain('opacity:0.5');
    expect(HIGHLIGHT_CSS_RULES).not.toContain('background');

    document.body.innerHTML = `
      <article>
        <p id="p1">Governments are mitigating economic sanctions while criteria evolved.</p>
        <code>mitigating sanctions</code>
        <pre>mitigating</pre>
        <script>const mitigate = true;</script>
        <style>.mitigate { color: red; }</style>
        <input value="mitigate" />
        <textarea>mitigate</textarea>
        <div contenteditable="true">mitigating inside editor</div>
        <div type="password">mitigating secret</div>
      </article>
    `;

    const lemmas: HighlightLemmaItem[] = [
      { lemma: 'mitigate', id: 'pvocab:mitigate_1', meaningVi: 'giảm nhẹ', status: 'active' },
      { lemma: 'sanction', id: 'pvocab:sanction_1', meaningVi: 'lệnh trừng phạt', status: 'active' },
      { lemma: 'criterion', id: 'pvocab:criterion_1', meaningVi: 'tiêu chí', status: 'active' },
    ];

    const fakeWin = { location: { href: 'https://www.economist.com/article' } } as unknown as Window;
    const hl = createWebHighlighter({ doc: document, win: fakeWin });
    expect(hl.isRunning()).toBe(false); // Default OFF

    hl.start(lemmas);
    expect(hl.isRunning()).toBe(true);
    expect(document.getElementById(HIGHLIGHTER_STYLE_ID)?.textContent).toBe(HIGHLIGHT_CSS_RULES);

    // Only the 3 matches inside <p id="p1"> should be highlighted; code/pre/script/style/input/textarea/contenteditable/password MUST be skipped
    const tracked = hl.getTrackedRanges();
    expect(tracked.map((t) => `${t.surface}->${t.item.lemma}`)).toEqual([
      'mitigating->mitigate',
      'sanctions->sanction',
      'criteria->criterion',
    ]);
    const activeHl = highlightRegistry.get(`${HIGHLIGHT_NAME_PREFIX}active`);
    expect(activeHl?.size).toBe(3);

    // Blocked domain never starts
    const blockedHl = createWebHighlighter({
      doc: document,
      win: { location: { href: 'https://mail.google.com/mail/u/0' } } as unknown as Window,
    });
    blockedHl.start(lemmas);
    expect(blockedHl.isRunning()).toBe(false);

    hl.stop();
    expect(hl.isRunning()).toBe(false);
    expect(highlightRegistry.has(`${HIGHLIGHT_NAME_PREFIX}active`)).toBe(false);
    expect(document.getElementById(HIGHLIGHTER_STYLE_ID)).toBeNull();
  });

  it('prunes detached ranges (!isConnected), debounces MutationObserver 250ms, and enforces < 8ms budget', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<div id="wrap"><p id="p1">They are mitigating risks.</p><p id="p2">New policies helped.</p></div>`;

    let clock = 0;
    const fakeNow = () => {
      clock += 5; // After 2nd step exceeds 7.5ms budget -> yields to timer
      return clock;
    };

    const lemmas: HighlightLemmaItem[] = [
      { lemma: 'mitigate', id: 'pvocab:mitigate_1', meaningVi: 'giảm nhẹ', status: 'active' },
      { lemma: 'policy', id: 'pvocab:policy_1', meaningVi: 'chính sách', status: 'active' },
    ];

    const hl = createWebHighlighter({
      doc: document,
      win: { location: { href: 'https://example.com/read' } } as unknown as Window,
      budgetMs: 7.5,
      debounceMs: MUTATION_DEBOUNCE_MS,
      now: fakeNow,
    });

    hl.start(lemmas);
    // Resume yielded chunk
    vi.advanceTimersByTime(50);
    expect(hl.getTrackedRanges().map((r) => r.item.lemma)).toEqual(['mitigate', 'policy']);

    // Detach #p1 -> pruneDetachedRanges removes disconnected range from Highlight
    document.getElementById('p1')!.remove();
    const removed = hl.pruneDetachedRanges();
    expect(removed).toBe(1);
    expect(hl.getTrackedRanges()).toHaveLength(1);
    expect(highlightRegistry.get(`${HIGHLIGHT_NAME_PREFIX}active`)?.size).toBe(1);

    // Append new DOM node -> debounced MutationObserver scans after 250ms
    const p3 = document.createElement('p');
    p3.textContent = 'Further mitigating action.';
    document.getElementById('wrap')!.appendChild(p3);
    // Allow microtask MutationObserver delivery
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    // Before 250ms debounce fires, not yet scanned
    expect(hl.getTrackedRanges()).toHaveLength(1);

    vi.advanceTimersByTime(220);
    expect(hl.getTrackedRanges().map((r) => r.item.lemma)).toContain('mitigate');
    expect(hl.getTrackedRanges()).toHaveLength(2);

    hl.stop();
  });

  it('hit-tests via caretPositionFromPoint and falls back to caretRangeFromPoint for Chrome < 128', () => {
    document.body.innerHTML = `<p id="p1">We mitigate risks daily.</p>`;
    const textNode = document.getElementById('p1')!.firstChild!;

    const lemmas: HighlightLemmaItem[] = [
      { lemma: 'mitigate', id: 'pvocab:mitigate_1', meaningVi: 'giảm nhẹ', status: 'active' },
    ];
    const hl = createWebHighlighter({
      doc: document,
      win: { location: { href: 'https://example.com/a' } } as unknown as Window,
    });
    hl.start(lemmas);

    // 1. Modern Chrome 128+: caretPositionFromPoint
    const mockDoc = document as unknown as {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    mockDoc.caretPositionFromPoint = vi.fn(() => ({ offsetNode: textNode, offset: 5 }));
    mockDoc.caretRangeFromPoint = vi.fn(() => null);

    const posHit = hl.hitTestPoint(100, 50);
    expect(posHit?.item.lemma).toBe('mitigate');
    expect(mockDoc.caretPositionFromPoint).toHaveBeenCalledWith(100, 50);
    expect(mockDoc.caretRangeFromPoint).not.toHaveBeenCalled();

    // 2. Fallback Chrome < 128: no caretPositionFromPoint -> uses caretRangeFromPoint
    delete mockDoc.caretPositionFromPoint;
    const fallbackRange = document.createRange();
    fallbackRange.setStart(textNode, 4);
    fallbackRange.setEnd(textNode, 4);
    mockDoc.caretRangeFromPoint = vi.fn(() => fallbackRange);

    const caretPt = getCaretTextOffsetAtPoint(document, 102, 52);
    expect(caretPt).toEqual({ node: textNode, offset: 4 });
    const rangeHit = hl.hitTestPoint(102, 52);
    expect(rangeHit?.item.lemma).toBe('mitigate');

    delete mockDoc.caretRangeFromPoint;
    hl.stop();
  });
});

describe('V4-5. sidepanel.ts — recent 15 + queue, 1-tap edit, highlighter/host toggle, window.Translator offline fallback', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    delete (window as unknown as { Translator?: unknown }).Translator;
  });

  it('uses window.Translator directly inside sidepanel context when offline (BV-23)', async () => {
    (window as unknown as { Translator: unknown }).Translator = {
      async availability() {
        return 'available';
      },
      async create() {
        return {
          async translate() {
            return 'giảm thiểu';
          },
        };
      },
    };

    const result = await translateInSidePanel('mitigate', async () => ({ ok: false }));
    expect(result).not.toBeNull();
    expect(result!.providerUsed).toBe('chrome_translator');
    expect(result!.senses[0]!.meaningVi).toBe('giảm thiểu');
  });

  it('renders recent + offline queue, toggles highlighter & current host, and supports 1-tap meaning edit', async () => {
    const storage = createMemoryStorage();
    const sense = buildSense('sanction', 'n', 'lệnh trừng phạt', 'penalty');
    await enqueueCapture(
      {
        clientId: 'q-1',
        term: 'sanction',
        selectedSenses: [sense],
        captureOrigin: 'extension_quick',
      },
      storage,
    );

    const saveWordSpy = vi.fn(async () => ({ ok: true }));
    const toggleHostSpy = vi.fn(async () => ({ disabled: true }));
    const setHlSpy = vi.fn(async (enabled: boolean) => ({ enabled, lemmaCount: 3 }));
    const updateQueueSpy = vi.fn(async (clientId: string, meaningVi: string) => {
      const res = (await handleRuntimeMessage(
        { type: 'UPDATE_QUEUE_ITEM', clientId, meaningVi },
        fetch,
        storage,
      )) as { ok: boolean };
      return res.ok;
    });

    const bridge: SidePanelBridge = {
      async fetchRecent() {
        return {
          ok: true,
          items: [
            {
              id: 'pvocab:mitigate_123456',
              term: 'mitigate',
              lemma: 'mitigate',
              senseKey: 'dict:mitigate:v:alleviate',
              pos: ['v'],
              ipaUs: '/ˈmɪt.ɪ.ɡeɪt/',
              meaningVi: 'giảm nhẹ',
              sourceUrl: 'https://youtu.be/abc12345?t=42',
              sourceTitle: 'IELTS Talk',
              status: 'active',
              updatedAt: Date.now(),
            },
          ],
        };
      },
      async fetchQueue() {
        return readQueue(storage);
      },
      async flushQueue() {
        return { flushed: 0, remaining: 1 };
      },
      async getHighlighterState() {
        return { enabled: false, lemmaCount: 3, disabledHosts: [] };
      },
      setHighlighterEnabled: setHlSpy,
      toggleHost: toggleHostSpy,
      async lookupGtx() {
        return { ok: false };
      },
      saveWord: saveWordSpy,
      updateQueueMeaning: updateQueueSpy,
      async getCurrentHost() {
        return 'www.economist.com';
      },
      openOptions: vi.fn(),
    };

    const root = document.createElement('div');
    document.body.appendChild(root);
    const controller = mountSidePanelUi(root, bridge);
    await controller.refresh();

    // Renders both queued and recent items
    expect(root.textContent).toContain('sanction');
    expect(root.textContent).toContain('mitigate');
    expect(root.textContent).toContain('www.economist.com');

    // Toggle Web Highlighter (1 tap)
    root.querySelector<HTMLButtonElement>('[data-r="hl-t"]')!.click();
    await Promise.resolve();
    expect(setHlSpy).toHaveBeenCalledWith(true);

    // Toggle disable current host (1 tap)
    root.querySelector<HTMLButtonElement>('[data-r="host-t"]')!.click();
    await Promise.resolve();
    expect(toggleHostSpy).toHaveBeenCalledWith('www.economist.com');

    // 1-tap edit meaning on recent item
    const editButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.sp-edit-btn'));
    expect(editButtons.length).toBeGreaterThanOrEqual(2);
    editButtons[1]!.click(); // recent item
    const editInput = root.querySelector<HTMLInputElement>('[data-r="rl"] input')!;
    editInput.value = 'làm dịu tác động';
    root.querySelector<HTMLButtonElement>('[data-r="rl"] .sp-btn')!.click();
    await Promise.resolve();
    expect(saveWordSpy).toHaveBeenCalled();

    // 1-tap edit meaning on queued item
    const queueEditBtn = root.querySelector<HTMLButtonElement>('[data-r="ql"] .sp-edit-btn')!;
    queueEditBtn.click();
    const qInput = root.querySelector<HTMLInputElement>('[data-r="ql"] input')!;
    qInput.value = 'trừng phạt kinh tế';
    root.querySelector<HTMLButtonElement>('[data-r="ql"] .sp-btn')!.click();
    await new Promise((r) => setTimeout(r, 10));
    expect(updateQueueSpy).toHaveBeenCalledWith('q-1', 'trừng phạt kinh tế');
    const updatedQ = await readQueue(storage);
    expect(updatedQ[0]!.selectedSenses[0]!.meaningVi).toBe('trừng phạt kinh tế');

    controller.destroy();
  });
});
