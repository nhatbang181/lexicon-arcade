import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureFlushAlarm, FLUSH_ALARM_NAME } from './background';
import { mountPopupHost } from './content';
import {
  extractSingleSentence,
  isHostBlocked,
  isSensitiveElement,
  MAX_SENTENCE_CHARS,
} from './extractContext';
import {
  buildSense,
  GTX_CIRCUIT_COOLDOWN_MS,
  parseGtxJson,
  resetGtxGuard,
  runInstantTranslate,
  translateWithChromeTranslator,
  translateWithGtx,
} from './instantTranslate';
import {
  enqueueCapture,
  flushQueue,
  MAX_QUEUE_ITEMS,
  MSG_ACCESS_EXPIRED,
  MSG_KEY_MISMATCH,
  MSG_OFFLINE_QUEUED,
  MSG_QUEUE_FULL,
  readQueue,
  sendAuthedRequest,
  type StorageLike,
} from './offlineQueue';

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

describe('7a. extractContext — sensitive fields, domain blocklist, 1 sentence <= 300 chars', () => {
  it('blocks mail.google.com, *.bank*, accounts.*, chrome://*, and user disabledHosts', () => {
    expect(isHostBlocked('https://mail.google.com/mail/u/0/#inbox')).toBe(true);
    expect(isHostBlocked('https://online.vietcombank.com.vn/transfer')).toBe(true);
    expect(isHostBlocked('https://my.bank.example/home')).toBe(true);
    expect(isHostBlocked('https://accounts.google.com/signin')).toBe(true);
    expect(isHostBlocked('chrome://extensions')).toBe(true);
    expect(isHostBlocked('chrome-extension://abc123/options.html')).toBe(true);
    expect(isHostBlocked('https://www.economist.com/article')).toBe(false);
    expect(isHostBlocked('https://docs.google.com/doc/1', ['docs.google.com'])).toBe(true);
  });

  it('skips input, textarea, [contenteditable], [type=password], [autocomplete*=cc-]', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const ce = document.createElement('div');
    ce.setAttribute('contenteditable', 'true');
    const ceChild = document.createElement('span');
    ce.appendChild(ceChild);
    const pwd = document.createElement('input');
    pwd.type = 'password';
    const cc = document.createElement('div');
    cc.setAttribute('autocomplete', 'cc-number');
    const normalP = document.createElement('p');

    expect(isSensitiveElement(input)).toBe(true);
    expect(isSensitiveElement(textarea)).toBe(true);
    expect(isSensitiveElement(ceChild)).toBe(true);
    expect(isSensitiveElement(pwd)).toBe(true);
    expect(isSensitiveElement(cc)).toBe(true);
    expect(isSensitiveElement(normalP)).toBe(false);
  });

  it('extracts strictly 1 sentence and clamps to <= 300 chars', () => {
    const paragraph =
      'First introductory sentence about economics. The government imposed strict economic sanctions on the regime yesterday. Another unrelated sentence follows afterwards.';
    const sentence = extractSingleSentence(paragraph, 'sanctions');
    expect(sentence).toBe(
      'The government imposed strict economic sanctions on the regime yesterday.',
    );
    expect(sentence.length).toBeLessThanOrEqual(MAX_SENTENCE_CHARS);

    const huge = `${'word '.repeat(80)}sanction ${'more '.repeat(80)}`;
    const clamped = extractSingleSentence(huge, 'sanction');
    expect(clamped.length).toBeLessThanOrEqual(MAX_SENTENCE_CHARS);
    expect(clamped.toLowerCase()).toContain('sanction');
  });
});

describe('7b. instantTranslate — gtx dj=1, token bucket <= 1/300ms, 10m circuit breaker after 2x429, Chrome Translator fallback', () => {
  beforeEach(() => {
    resetGtxGuard();
  });

  afterEach(() => {
    delete (window as unknown as { Translator?: unknown }).Translator;
  });

  it('rejects untranslated echo (trans === q) and enforces 300ms token bucket + 10m circuit breaker after 2x 429', async () => {
    const echo = parseGtxJson('mitigate', { sentences: [{ trans: 'Mitigate', orig: 'mitigate' }] });
    expect(echo.senses).toHaveLength(0);

    let now = 10_000;
    const mockOkFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          sentences: [{ trans: 'giảm nhẹ', orig: 'mitigate' }],
          dict: [{ pos: 'verb', entry: [{ word: 'giảm nhẹ', reverse_translation: ['alleviate'] }] }],
        }),
        { status: 200 },
      ),
    );

    const first = await translateWithGtx('mitigate', {
      fetchImpl: mockOkFetch as unknown as typeof fetch,
      now: () => now,
    });
    expect(first.ok).toBe(true);

    // 100ms later -> blocked by 300ms token bucket
    now += 100;
    const tooFast = await translateWithGtx('mitigate', {
      fetchImpl: mockOkFetch as unknown as typeof fetch,
      now: () => now,
    });
    expect(tooFast.ok).toBe(false);
    if (!tooFast.ok) expect(tooFast.reason).toBe('rate_limited');
    expect(mockOkFetch).toHaveBeenCalledTimes(1);

    // 2 consecutive 429s open 10-minute circuit breaker
    const mock429 = vi.fn(async () => new Response('too many', { status: 429 }));
    now += 400;
    await translateWithGtx('sanction', { fetchImpl: mock429 as unknown as typeof fetch, now: () => now });
    now += 400;
    await translateWithGtx('sanction', { fetchImpl: mock429 as unknown as typeof fetch, now: () => now });

    // Next call inside 10-minute window fails fast with circuit_open (0 network calls)
    now += 5000;
    const blocked = await translateWithGtx('sanction', {
      fetchImpl: mock429 as unknown as typeof fetch,
      now: () => now,
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe('circuit_open');
    expect(mock429).toHaveBeenCalledTimes(2);

    // After 10 minutes + 1s, breaker closes again
    now += GTX_CIRCUIT_COOLDOWN_MS + 1000;
    const reopened = await translateWithGtx('mitigate', {
      fetchImpl: mockOkFetch as unknown as typeof fetch,
      now: () => now,
    });
    expect(reopened.ok).toBe(true);
  });

  it('falls back to window.Translator in popup/content context when gtx fails (BV-23)', async () => {
    (window as unknown as { Translator: unknown }).Translator = {
      async availability() {
        return 'available';
      },
      async create() {
        return {
          async translate(text: string) {
            return text.toLowerCase() === 'mitigate' ? 'làm dịu nhẹ' : 'Chính sách giúp làm dịu rủi ro.';
          },
        };
      },
    };

    const failFetch = vi.fn(async () => {
      throw new Error('offline');
    });

    const result = await runInstantTranslate('mitigate', {
      sourceSentence: 'Policies mitigate risks.',
      fetchImpl: failFetch as unknown as typeof fetch,
      now: () => 50_000,
    });
    expect(result).not.toBeNull();
    expect(result!.providerUsed).toBe('chrome_translator');
    expect(result!.senses[0]!.meaningVi).toBe('làm dịu nhẹ');
    expect(result!.sourceSentenceVi).toBe('Chính sách giúp làm dịu rủi ro.');

    // Direct call works in window context
    const direct = await translateWithChromeTranslator('mitigate');
    expect(direct?.providerUsed).toBe('chrome_translator');
  });
});

describe('7c. offlineQueue & background — redirect:manual (302/401/offline), 500 cap, alarms', () => {
  it('uses redirect:manual and distinguishes 302 Access, 401 key mismatch, and network offline', async () => {
    const settings = {
      baseUrl: 'https://iceelse.pages.dev',
      extKey: 'k1',
      cfAccessClientId: '',
      cfAccessClientSecret: '',
    };

    let capturedRedirect: RequestRedirect | undefined;
    const res302 = await sendAuthedRequest(
      '/api/ext/capture',
      { method: 'POST', body: {} },
      settings,
      (async (_u: RequestInfo | URL, init?: RequestInit) => {
        capturedRedirect = init?.redirect;
        return new Response('', { status: 302 });
      }) as typeof fetch,
    );
    expect(capturedRedirect).toBe('manual');
    expect(res302.ok).toBe(false);
    if (!res302.ok) {
      expect(res302.errorKind).toBe('auth_session');
      expect(res302.userMessage).toBe(MSG_ACCESS_EXPIRED);
    }

    const res401 = await sendAuthedRequest(
      '/api/ext/capture',
      { method: 'POST', body: {} },
      settings,
      (async () => new Response('{"error":"unauthorized"}', { status: 401, headers: { 'Content-Type': 'application/json' } })) as typeof fetch,
    );
    expect(res401.ok).toBe(false);
    if (!res401.ok) {
      expect(res401.errorKind).toBe('invalid_key');
      expect(res401.userMessage).toBe(MSG_KEY_MISMATCH);
    }

    const resOffline = await sendAuthedRequest(
      '/api/ext/capture',
      { method: 'POST', body: {} },
      settings,
      (async () => {
        throw new Error('Failed to fetch');
      }) as typeof fetch,
    );
    expect(resOffline.ok).toBe(false);
    if (!resOffline.ok) {
      expect(resOffline.errorKind).toBe('network');
      expect(resOffline.userMessage).toBe(MSG_OFFLINE_QUEUED);
    }
  });

  it('persists queue in storage (max 500), flushes on recovery, and recreates chrome.alarms', async () => {
    const storage = createMemoryStorage();
    const sense = buildSense('sanction', 'n', 'lệnh trừng phạt', 'penalty');

    // Fill 500 items
    const seed = Array.from({ length: MAX_QUEUE_ITEMS }, (_, i) => ({
      clientId: `cid-${i}`,
      term: 'sanction',
      selectedSenses: [sense],
      captureOrigin: 'extension_quick' as const,
    }));
    await storage.set({ iceelse_offline_queue: seed });

    const overflow = await enqueueCapture(
      {
        clientId: 'cid-overflow',
        term: 'mitigate',
        selectedSenses: [sense],
        captureOrigin: 'extension_quick',
      },
      storage,
    );
    expect(overflow.ok).toBe(false);
    if (!overflow.ok) expect(overflow.userMessage).toBe(MSG_QUEUE_FULL);

    // Flush 1-item queue successfully
    const st2 = createMemoryStorage();
    await enqueueCapture(
      {
        clientId: 'cid-a',
        term: 'sanction',
        selectedSenses: [sense],
        captureOrigin: 'extension_quick',
      },
      st2,
    );
    const flushed = await flushQueue({
      storage: st2,
      fetchImpl: (async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch,
    });
    expect(flushed.flushed).toBe(1);
    expect(flushed.remaining).toBe(0);
    expect(await readQueue(st2)).toHaveLength(0);

    // Recreate flush alarm on startup (BV-03)
    const createSpy = vi.fn();
    ensureFlushAlarm({ create: createSpy } as unknown as typeof chrome.alarms);
    expect(createSpy).toHaveBeenCalledWith(FLUSH_ALARM_NAME, { periodInMinutes: 1 });
  });
});

describe('7d. content.ts — closed Shadow DOM iframe + 150ms inline fallback (BV-27)', () => {
  it('falls back to inline closed Shadow DOM UI after 150ms when host CSP blocks iframe READY', async () => {
    vi.useFakeTimers();
    const onSave = vi.fn();
    const onClose = vi.fn();

    const handle = mountPopupHost({
      context: {
        term: 'sanction',
        sourceSentence: 'The council imposed economic sanctions.',
        sourceUrl: 'https://example.com/news',
        sourceTitle: 'News',
        rect: { top: 100, left: 100, bottom: 120, right: 180, width: 80, height: 20 },
      },
      initialState: {
        term: 'sanction',
        phase: 'phase1',
      },
      iframeUrl: 'chrome-extension://test/popup.html',
      timeoutMs: 150,
      onSave,
      onClose,
    });

    // Starts in iframe mode inside closed shadow root (`host.shadowRoot` is null!)
    const host = document.getElementById('iceelse-clipper-host');
    expect(host).not.toBeNull();
    expect(host!.shadowRoot).toBeNull();
    expect(handle.mode).toBe('iframe');

    // After 150ms with no ICEELSE_READY -> switches to inline closed Shadow DOM fallback
    vi.advanceTimersByTime(160);
    expect(handle.mode).toBe('inline');

    handle.close();
    expect(document.getElementById('iceelse-clipper-host')).toBeNull();
    vi.useRealTimers();
  });
});
