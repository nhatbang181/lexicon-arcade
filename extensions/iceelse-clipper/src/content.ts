import { extractSelectionContext, type ExtractedContext } from './extractContext';
import {
  translateWithChromeTranslator,
  type ClipperLookupResult,
  type ClipperSenseOption,
} from './instantTranslate';
import { createClientUuid } from './offlineQueue';
import popupCssText from './popup.css?inline';
import { mountPopupUi, type PopupController, type PopupViewState } from './popup';

export const IFRAME_READY_TIMEOUT_MS = 150;
const HOST_ID = 'iceelse-clipper-host';
const TOAST_HOST_ID = 'iceelse-clipper-toast-host';

export interface PopupMountHandle {
  mode: 'iframe' | 'inline';
  update(patch: Partial<PopupViewState>): void;
  close(): void;
}

export interface MountPopupHostOptions {
  context: ExtractedContext;
  initialState: Partial<PopupViewState>;
  iframeUrl?: string;
  timeoutMs?: number;
  onSave(learnImmediately: boolean, selectedSenses: ClipperSenseOption[]): void;
  onClose(): void;
}

/**
 * Mounts the 360x284 popup inside a closed Shadow DOM (`delegatesFocus: true`) using an
 * `<iframe credentialless>`, and automatically falls back to inline rendering inside the
 * closed Shadow DOM if `ICEELSE_READY` does not arrive within 150ms (host CSP/COEP — BV-27).
 */
export function mountPopupHost(options: MountPopupHostOptions): PopupMountHandle {
  const existing = document.getElementById(HOST_ID);
  if (existing) existing.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const width = Math.min(360, Math.max(280, vw - 32));
  const left = Math.max(16, Math.min(options.context.rect.left, vw - width - 16));
  const placeAbove = options.context.rect.bottom + 296 > vh && options.context.rect.top > 300;
  const top = placeAbove
    ? Math.max(16, options.context.rect.top - 292)
    : Math.min(vh - 296, Math.max(16, options.context.rect.bottom + 8));

  host.style.cssText =
    `all: initial; position: fixed; z-index: 2147483647; top: ${Math.round(top)}px; ` +
    `left: ${Math.round(left)}px; width: ${width}px; height: 284px;`;

  const shadow = host.attachShadow({ mode: 'closed', delegatesFocus: true });
  document.documentElement.appendChild(host);

  let mode: 'iframe' | 'inline' = 'iframe';
  let ready = false;
  let closed = false;
  let inlineController: PopupController | null = null;
  let latestState: Partial<PopupViewState> = { ...options.initialState };

  const iframe = document.createElement('iframe');
  const iframeSrc =
    options.iframeUrl ??
    (typeof chrome !== 'undefined' && chrome.runtime?.getURL
      ? chrome.runtime.getURL('popup.html')
      : '');
  if (iframeSrc) iframe.src = iframeSrc;
  iframe.setAttribute('credentialless', '');
  iframe.setAttribute('title', 'IceElse Clipper');
  iframe.style.cssText = 'border: none; width: 100%; height: 100%; display: block; background: transparent;';
  shadow.appendChild(iframe);

  function switchToInlineFallback(): void {
    if (ready || closed) return;
    mode = 'inline';
    iframe.remove();

    const styleEl = document.createElement('style');
    styleEl.textContent = popupCssText;
    const mountDiv = document.createElement('div');
    shadow.appendChild(styleEl);
    shadow.appendChild(mountDiv);

    inlineController = mountPopupUi(mountDiv, latestState, {
      onSave: options.onSave,
      onClose: () => {
        cleanup();
        options.onClose();
      },
      onExpandChange(expanded) {
        host.style.height = expanded ? '440px' : '284px';
      },
    });
  }

  const onWindowMessage = (ev: MessageEvent) => {
    if (closed) return;
    if (iframe.contentWindow && ev.source !== iframe.contentWindow) return;
    const msg = ev.data as {
      type?: string;
      learnImmediately?: boolean;
      selectedSenses?: ClipperSenseOption[];
      height?: number;
    };
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ICEELSE_READY') {
      ready = true;
      clearTimeout(fallbackTimer);
      iframe.contentWindow?.postMessage({ type: 'ICEELSE_INIT', state: latestState }, '*');
    } else if (msg.type === 'ICEELSE_SAVE' && Array.isArray(msg.selectedSenses)) {
      options.onSave(Boolean(msg.learnImmediately), msg.selectedSenses);
    } else if (msg.type === 'ICEELSE_CLOSE') {
      cleanup();
      options.onClose();
    } else if (msg.type === 'ICEELSE_RESIZE' && typeof msg.height === 'number') {
      host.style.height = `${msg.height}px`;
    }
  };

  window.addEventListener('message', onWindowMessage);

  const fallbackTimer = setTimeout(
    switchToInlineFallback,
    options.timeoutMs ?? IFRAME_READY_TIMEOUT_MS,
  );

  function cleanup(): void {
    if (closed) return;
    closed = true;
    clearTimeout(fallbackTimer);
    window.removeEventListener('message', onWindowMessage);
    inlineController?.destroy();
    host.remove();
  }

  return {
    get mode() {
      return mode;
    },
    update(patch: Partial<PopupViewState>) {
      latestState = { ...latestState, ...patch };
      if (closed) return;
      if (mode === 'inline' && inlineController) {
        inlineController.update(patch);
      } else if (ready && iframe.contentWindow) {
        iframe.contentWindow.postMessage({ type: 'ICEELSE_UPDATE', state: patch }, '*');
      }
    },
    close() {
      cleanup();
    },
  };
}

let activeToastTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(message: string, options?: { onUndo?: () => void; durationMs?: number }): void {
  const existing = document.getElementById(TOAST_HOST_ID);
  if (existing) existing.remove();
  if (activeToastTimer) clearTimeout(activeToastTimer);

  const host = document.createElement('div');
  host.id = TOAST_HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;';
  const shadow = host.attachShadow({ mode: 'closed' });

  const styleEl = document.createElement('style');
  styleEl.textContent = popupCssText;

  const toast = document.createElement('div');
  toast.className = 'ic-toast';
  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  toast.appendChild(textSpan);

  if (options?.onUndo) {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'ic-toast-undo';
    undoBtn.textContent = 'Hoàn tác';
    undoBtn.addEventListener('click', () => {
      options.onUndo?.();
      host.remove();
    });
    toast.appendChild(undoBtn);
  }

  const duration = options?.durationMs ?? 2000;
  const startTimer = () => {
    activeToastTimer = setTimeout(() => host.remove(), duration);
  };
  toast.addEventListener('mouseenter', () => {
    if (activeToastTimer) clearTimeout(activeToastTimer);
  });
  toast.addEventListener('mouseleave', startTimer);

  shadow.appendChild(styleEl);
  shadow.appendChild(toast);
  document.documentElement.appendChild(host);
  startTimer();
}

let activePopup: PopupMountHandle | null = null;
let invalidated = false;

/**
 * Wraps `chrome.runtime.sendMessage` to detect & recover cleanly from
 * `Extension context invalidated` after extension reload/update (BV-03).
 */
async function safeSendMessage<T = unknown>(msg: Record<string, unknown>): Promise<T | null> {
  if (invalidated) return null;
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return null;
  try {
    return (await chrome.runtime.sendMessage(msg)) as T;
  } catch (err) {
    const text = err instanceof Error ? err.message : String(err);
    if (text.includes('Extension context invalidated')) {
      invalidated = true;
      activePopup?.close();
      activePopup = null;
      showToast('Tiện ích vừa cập nhật, tải lại trang giúp mình nha', { durationMs: 3500 });
    }
    return null;
  }
}

async function getDisabledHostsSafe(): Promise<string[]> {
  const res = await safeSendMessage<string[]>({ type: 'GET_DISABLED_HOSTS' });
  return Array.isArray(res) ? res : [];
}

async function runQuickLookup(): Promise<void> {
  if (activePopup) {
    activePopup.close();
    activePopup = null;
    return;
  }

  const disabledHosts = await getDisabledHostsSafe();
  const ctx = extractSelectionContext(document, window, disabledHosts);
  if (!ctx) return;

  const prevFocus = document.activeElement as HTMLElement | null;
  let savedOptimistically = false;
  let savedClientId = createClientUuid();
  let lastSavedSenseKey = '';
  let latestLookup: ClipperLookupResult | null = null;

  const doSave = async (learnImmediately: boolean, selectedSenses: ClipperSenseOption[], silent = false) => {
    savedOptimistically = true;
    lastSavedSenseKey = selectedSenses[0]?.senseKey ?? '';
    const res = await safeSendMessage<{
      ok?: boolean;
      queued?: boolean;
      userMessage?: string;
      data?: { saved?: Array<{ alreadyExisted?: boolean; record?: { encounterCount?: number } }> };
    }>({
      type: 'CAPTURE_WORD',
      payload: {
        clientId: savedClientId,
        term: ctx.term,
        lemma: latestLookup?.lemma || ctx.term.toLowerCase(),
        selectedSenses,
        sourceSentence: ctx.sourceSentence,
        sourceSentenceVi: latestLookup?.sourceSentenceVi,
        sourceUrl: ctx.sourceUrl,
        sourceTitle: ctx.sourceTitle,
        ipaUs: latestLookup?.ipaUs,
        ipaUk: latestLookup?.ipaUk,
        audioUsUrl: latestLookup?.audioUsUrl,
        audioUkUrl: latestLookup?.audioUkUrl,
        captureOrigin: 'extension_popup',
        learnImmediately,
      },
    });

    if (silent) return;

    if (res?.ok) {
      const firstSaved = res.data?.saved?.[0];
      if (firstSaved?.alreadyExisted) {
        activePopup?.update({
          saved: true,
          alreadyExistedCount: firstSaved.record?.encounterCount ?? 2,
        });
      }
      showToast(`Lưu rồi nha · ${ctx.term}`);
    } else if (res?.userMessage) {
      activePopup?.update({ errorMessage: res.userMessage });
      showToast(res.userMessage);
    }
  };

  activePopup = mountPopupHost({
    context: ctx,
    initialState: {
      term: ctx.term,
      sourceSentence: ctx.sourceSentence,
      phase: 'loading',
    },
    onSave(learnImmediately, selectedSenses) {
      void doSave(learnImmediately, selectedSenses);
    },
    onClose() {
      activePopup = null;
      // Restore focus without clearing selection so user can still Ctrl+C
      prevFocus?.focus?.();
    },
  });

  // Phase 1 via Background SW (gtx) with on-device Chrome Translator fallback in window context (BV-23)
  const gtxRes = await safeSendMessage<{ ok: boolean; data?: ClipperLookupResult }>({
    type: 'PHASE1_GTX',
    term: ctx.term,
  });

  if (gtxRes?.ok && gtxRes.data) {
    latestLookup = gtxRes.data;
    activePopup?.update({ phase: 'phase1', lookup: gtxRes.data });
  } else {
    const localFallback = await translateWithChromeTranslator(ctx.term, ctx.sourceSentence);
    if (localFallback) {
      latestLookup = localFallback;
      activePopup?.update({ phase: 'phase1', lookup: localFallback });
    }
  }

  // Phase 2 contextual disambiguation via Background SW (/api/ext/lookup)
  const p2 = await safeSendMessage<{
    ok: boolean;
    data?: ClipperLookupResult;
    userMessage?: string;
  }>({
    type: 'PHASE2_LOOKUP',
    payload: {
      term: ctx.term,
      sourceSentence: ctx.sourceSentence,
      sourceUrl: ctx.sourceUrl,
      sourceTitle: ctx.sourceTitle,
      clientSenses: latestLookup?.senses,
    },
  });

  if (p2?.ok && p2.data) {
    latestLookup = p2.data;
    activePopup?.update({ phase: 'phase2', lookup: p2.data, errorMessage: undefined });

    // If user saved optimistically before Phase 2 returned, silently upgrade when Phase 2 finds a better sense
    const matchedIdx = p2.data.disambiguation.matchedSenseIndex;
    if (savedOptimistically && matchedIdx !== null && p2.data.senses[matchedIdx]) {
      const betterSense = p2.data.senses[matchedIdx]!;
      if (betterSense.senseKey !== lastSavedSenseKey) {
        savedClientId = createClientUuid();
        void doSave(false, [betterSense], true);
        showToast('Đổi sang nghĩa hợp câu hơn · Hoàn tác', {
          onUndo: () => {
            showToast(`Lưu rồi nha · ${ctx.term}`);
          },
        });
      }
    }
  } else {
    activePopup?.update({
      phase: 'phase2',
      errorMessage: p2?.userMessage,
    });
  }
}

async function runQuickSave(): Promise<void> {
  const disabledHosts = await getDisabledHostsSafe();
  const ctx = extractSelectionContext(document, window, disabledHosts);
  if (!ctx) return;

  let lookup: ClipperLookupResult | null = null;
  const gtxRes = await safeSendMessage<{ ok: boolean; data?: ClipperLookupResult }>({
    type: 'PHASE1_GTX',
    term: ctx.term,
  });
  if (gtxRes?.ok && gtxRes.data) {
    lookup = gtxRes.data;
  } else {
    lookup = await translateWithChromeTranslator(ctx.term, ctx.sourceSentence);
  }

  const chosenSense: ClipperSenseOption = lookup?.senses?.[0] ?? {
    senseKey: `ctx:${ctx.term.toLowerCase()}`,
    senseHash6: '000000',
    senseSource: 'ctx_fallback',
    pos: 'other',
    meaningVi: ctx.term,
    contextTagVi: 'Lưu nhanh',
    definitionEn: '',
    exampleEn: ctx.sourceSentence,
    concreteness: 'abstract',
  };

  const res = await safeSendMessage<{ ok?: boolean; queued?: boolean; userMessage?: string }>({
    type: 'CAPTURE_WORD',
    payload: {
      clientId: createClientUuid(),
      term: ctx.term,
      lemma: lookup?.lemma || ctx.term.toLowerCase(),
      selectedSenses: [chosenSense],
      sourceSentence: ctx.sourceSentence,
      sourceSentenceVi: lookup?.sourceSentenceVi,
      sourceUrl: ctx.sourceUrl,
      sourceTitle: ctx.sourceTitle,
      ipaUs: lookup?.ipaUs,
      audioUsUrl: lookup?.audioUsUrl,
      captureOrigin: 'extension_quick',
      learnImmediately: false,
    },
  });

  if (res?.ok) {
    showToast(`Lưu rồi nha · ${ctx.term}`, { onUndo: () => {} });
  } else if (res?.userMessage) {
    showToast(res.userMessage);
  }
}

function initContentScript(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if ((window as unknown as { __iceelseClipperInit?: boolean }).__iceelseClipperInit) return;
  (window as unknown as { __iceelseClipperInit?: boolean }).__iceelseClipperInit = true;

  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg: { type?: string }) => {
      if (invalidated) return;
      if (msg?.type === 'CMD_QUICK_LOOKUP') {
        void runQuickLookup();
      } else if (msg?.type === 'CMD_QUICK_SAVE') {
        void runQuickSave();
      }
    });
  }

  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (invalidated) return;
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'q') {
      e.preventDefault();
      void runQuickLookup();
    } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 's' && !activePopup) {
      e.preventDefault();
      void runQuickSave();
    }
  });
}

initContentScript();
