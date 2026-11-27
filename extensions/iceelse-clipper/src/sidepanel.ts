import {
  buildSense,
  translateWithChromeTranslator,
  type ClipperLookupResult,
  type ClipperSenseOption,
} from './instantTranslate';
import { createClientUuid, type QueuedCapturePayload } from './offlineQueue';

export interface RecentVocabItem {
  id: string;
  term: string;
  lemma: string;
  senseKey: string;
  senseSource?: 'vault' | 'dict' | 'ctx_fallback';
  pos?: string[];
  ipaUs?: string;
  meaningVi: string;
  contextTagVi?: string;
  definitionEn?: string;
  sourceSentence?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  status: 'inbox' | 'active' | 'snoozed' | 'archived';
  updatedAt: number;
}

export interface SidePanelState {
  recent: RecentVocabItem[];
  queue: QueuedCapturePayload[];
  highlighterEnabled: boolean;
  lemmaCount: number;
  currentHost: string;
  hostDisabled: boolean;
  loading: boolean;
  notice?: string;
  errorMessage?: string;
  lookupResult?: ClipperLookupResult | null;
  editingKey?: string | null;
}

export interface SidePanelBridge {
  fetchRecent(): Promise<{ ok: boolean; items?: RecentVocabItem[]; userMessage?: string }>;
  fetchQueue(): Promise<QueuedCapturePayload[]>;
  flushQueue(): Promise<{ flushed: number; remaining: number; lastErrorMessage?: string }>;
  getHighlighterState(): Promise<{ enabled: boolean; lemmaCount: number; disabledHosts: string[] }>;
  setHighlighterEnabled(enabled: boolean): Promise<{ enabled: boolean; lemmaCount: number }>;
  toggleHost(host: string): Promise<{ disabled: boolean }>;
  lookupGtx(term: string): Promise<{ ok: boolean; data?: ClipperLookupResult }>;
  saveWord(payload: Omit<QueuedCapturePayload, 'clientId'> & { clientId?: string }): Promise<{
    ok: boolean;
    queued?: boolean;
    userMessage?: string;
  }>;
  updateQueueMeaning(clientId: string, meaningVi: string): Promise<boolean>;
  getCurrentHost(): Promise<string>;
  openOptions(): void;
}

export interface SidePanelController {
  refresh(): Promise<void>;
  getState(): SidePanelState;
  destroy(): void;
}

const STATUS_VI: Record<string, string> = {
  inbox: 'Hộp chờ',
  active: 'Đang học',
  snoozed: 'Để sau',
  archived: 'Đã lưu trữ',
};

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

/**
 * Translates inside Side Panel window context: tries SW lookup, then falls back
 * directly to Chrome Translator (`window.Translator`, NEVER in SW — BV-23).
 */
export async function translateInSidePanel(
  term: string,
  lookupGtx: SidePanelBridge['lookupGtx'],
): Promise<ClipperLookupResult | null> {
  const clean = term.trim();
  if (!clean) return null;
  const gtx = await lookupGtx(clean);
  return gtx?.ok && gtx.data ? gtx.data : translateWithChromeTranslator(clean);
}

export function mountSidePanelUi(container: HTMLElement, bridge: SidePanelBridge): SidePanelController {
  const s: SidePanelState = {
    recent: [],
    queue: [],
    highlighterEnabled: false,
    lemmaCount: 0,
    currentHost: '',
    hostDisabled: false,
    loading: true,
    lookupResult: null,
    editingKey: null,
  };

  container.innerHTML =
    '<main class="sp-shell">' +
    '<header class="sp-row"><span class="sp-title">Sổ từ nhanh</span>' +
    '<div class="sp-row"><button type="button" class="sp-btn" data-r="ref">Làm mới</button>' +
    '<button type="button" class="sp-btn" data-r="opt">Cài đặt</button></div></header>' +
    '<section class="sp-box">' +
    '<div class="sp-row"><div><strong>Gạch chân từ đang học</strong><div class="sp-sub" data-r="hl-s"></div></div>' +
    '<button type="button" class="sp-btn" data-r="hl-t" aria-pressed="false">Tắt</button></div>' +
    '<div class="sp-row"><div><strong>Trang hiện tại</strong><div class="sp-sub" data-r="host-l"></div></div>' +
    '<button type="button" class="sp-btn" data-r="host-t" aria-pressed="false">Tắt trang này</button></div></section>' +
    '<section class="sp-box"><form class="sp-row" data-r="lf">' +
    '<input type="text" class="sp-input" data-r="li" placeholder="Tra nhanh từ tiếng Anh…"/>' +
    '<button type="submit" class="sp-btn">Tra</button></form><div class="sp-res" data-r="lr" hidden></div></section>' +
    '<div class="sp-msg" data-r="msg" hidden></div>' +
    '<section data-r="qs" hidden><div class="sp-sec"><span data-r="qt"></span>' +
    '<button type="button" class="sp-btn" data-r="fl">Gửi ngay</button></div><div class="sp-list" data-r="ql"></div></section>' +
    '<section><div class="sp-sec"><span>15 từ vừa lưu</span><span data-r="rc"></span></div><div class="sp-list" data-r="rl"></div></section>' +
    '</main>';

  const q = <T extends HTMLElement>(r: string) => container.querySelector<T>(`[data-r="${r}"]`)!;
  const hlSub = q('hl-s');
  const hlBtn = q<HTMLButtonElement>('hl-t');
  const hostLbl = q('host-l');
  const hostBtn = q<HTMLButtonElement>('host-t');
  const input = q<HTMLInputElement>('li');
  const resBox = q('lr');
  const msgEl = q('msg');
  const qSec = q('qs');
  const qTitle = q('qt');
  const qList = q('ql');
  const rCount = q('rc');
  const rList = q('rl');

  function makeCard(cls: string, word: string, ipa: string | undefined, pill: string, key: string, meaning: string, onSave: (v: string) => Promise<void>): HTMLElement {
    const card = mk('article', cls);
    const top = mk('div', 'sp-row');
    const left = mk('div');
    left.append(mk('span', 'sp-word', word));
    if (ipa) left.append(mk('span', 'sp-ipa', ipa));
    top.append(left, mk('span', 'sp-pill', pill));
    card.append(top);

    const row = mk('div', 'sp-row');
    if (s.editingKey === key) {
      const inp = mk('input', 'sp-input');
      inp.value = meaning;
      const btn = mk('button', 'sp-btn', 'Lưu');
      btn.type = 'button';
      const commit = () => {
        const v = inp.value.trim();
        if (v) void onSave(v);
      };
      btn.addEventListener('click', commit);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        } else if (e.key === 'Escape') {
          s.editingKey = null;
          render();
        }
      });
      row.append(inp, btn);
      setTimeout(() => inp.focus(), 0);
    } else {
      const edit = mk('button', 'sp-edit-btn', 'Sửa');
      edit.type = 'button';
      edit.addEventListener('click', () => {
        s.editingKey = key;
        render();
      });
      row.append(mk('span', 'sp-val', meaning), edit);
    }
    card.append(row);
    return card;
  }

  function render(): void {
    hlBtn.setAttribute('aria-pressed', String(s.highlighterEnabled));
    hlBtn.textContent = s.highlighterEnabled ? 'Đang bật' : 'Tắt';
    hlSub.textContent = s.highlighterEnabled
      ? s.lemmaCount > 0 ? `Đang theo dõi ${s.lemmaCount} từ` : 'Chưa có từ đang học'
      : 'Mặc định tắt · bấm 1 chạm';

    hostLbl.textContent = s.currentHost || 'Trang không hỗ trợ';
    hostBtn.disabled = !s.currentHost;
    hostBtn.setAttribute('aria-pressed', String(s.hostDisabled));
    hostBtn.textContent = s.hostDisabled ? 'Bật lại' : 'Tắt trang này';

    const banner = s.errorMessage || s.notice;
    msgEl.hidden = !banner;
    if (banner) {
      msgEl.textContent = banner;
      msgEl.classList.toggle('err', Boolean(s.errorMessage));
    }

    resBox.innerHTML = '';
    const top = s.lookupResult?.senses[0];
    resBox.hidden = !top;
    if (s.lookupResult && top) {
      const info = mk('div');
      info.append(mk('strong', '', s.lookupResult.term), document.createTextNode(`: ${top.meaningVi}`));
      if (s.lookupResult.providerUsed === 'chrome_translator') {
        info.append(mk('div', 'sp-sub', 'Dịch trực tiếp trên máy'));
      }
      const saveBtn = mk('button', 'sp-btn', 'Lưu lại');
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', async () => {
        const res = await bridge.saveWord({
          clientId: createClientUuid(),
          term: s.lookupResult!.term,
          lemma: s.lookupResult!.lemma,
          selectedSenses: [top],
          captureOrigin: 'extension_sidepanel',
        });
        s.notice = res.ok ? `Lưu rồi nha · ${s.lookupResult!.term}` : res.userMessage || 'Mất mạng rồi, lưu tạm trước nha';
        s.errorMessage = undefined;
        s.lookupResult = null;
        input.value = '';
        await refresh();
      });
      resBox.append(info, saveBtn);
    }

    qSec.hidden = s.queue.length === 0;
    qTitle.textContent = `Chờ gửi (${s.queue.length})`;
    qList.innerHTML = '';
    for (const qi of s.queue) {
      qList.append(
        makeCard('sp-item q', qi.term, qi.ipaUs, 'Chờ gửi', `q:${qi.clientId}`, qi.selectedSenses[0]?.meaningVi ?? qi.term, async (v) => {
          if (await bridge.updateQueueMeaning(qi.clientId, v)) {
            s.editingKey = null;
            s.notice = 'Đã cập nhật nghĩa rồi nha';
            await refresh();
          }
        }),
      );
    }

    rCount.textContent = s.recent.length > 0 ? `${s.recent.length} từ` : '';
    rList.innerHTML = '';
    if (s.loading && s.recent.length === 0) {
      rList.append(mk('div', 'sp-empty', 'Đang tải sổ từ…'));
      return;
    }
    if (s.recent.length === 0) {
      rList.append(mk('div', 'sp-empty', 'Chưa có từ nào hết trơn. Tra thử một từ nha'));
      return;
    }

    for (const item of s.recent.slice(0, 15)) {
      const card = makeCard('sp-item', item.term, item.ipaUs, STATUS_VI[item.status] ?? 'Hộp chờ', `r:${item.id}`, item.meaningVi, async (v) => {
        const sense: ClipperSenseOption = {
          ...buildSense(
            item.lemma || item.term,
            (item.pos?.[0] as ClipperSenseOption['pos']) || 'other',
            v,
            v,
            item.definitionEn || '',
            item.sourceSentence || '',
            item.contextTagVi || '',
            item.senseSource === 'ctx_fallback' ? 'ctx_fallback' : 'dict',
          ),
          senseKey: item.senseKey,
          senseSource: item.senseSource ?? 'dict',
        };
        const res = await bridge.saveWord({
          clientId: createClientUuid(),
          term: item.term,
          lemma: item.lemma,
          selectedSenses: [sense],
          sourceSentence: item.sourceSentence,
          sourceUrl: item.sourceUrl,
          sourceTitle: item.sourceTitle,
          ipaUs: item.ipaUs,
          captureOrigin: 'extension_sidepanel',
          learnImmediately: item.status === 'active',
        });
        s.editingKey = null;
        if (res.ok) {
          item.meaningVi = v;
          s.notice = 'Đã cập nhật nghĩa rồi nha';
          s.errorMessage = undefined;
        } else {
          s.notice = res.userMessage || 'Mất mạng rồi, lưu tạm trước nha';
        }
        render();
      });
      if (item.sourceUrl) {
        const a = mk('a', 'sp-link', item.sourceTitle || item.sourceUrl);
        a.href = item.sourceUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        card.append(a);
      }
      rList.append(card);
    }
  }

  async function refresh(): Promise<void> {
    s.loading = true;
    render();
    const [recentRes, queue, hlState, host] = await Promise.all([
      bridge.fetchRecent(),
      bridge.fetchQueue(),
      bridge.getHighlighterState(),
      bridge.getCurrentHost(),
    ]);
    s.loading = false;
    s.queue = queue;
    s.highlighterEnabled = hlState.enabled;
    s.lemmaCount = hlState.lemmaCount;
    s.currentHost = host;
    s.hostDisabled = Boolean(host && hlState.disabledHosts.includes(host));
    if (recentRes.ok && Array.isArray(recentRes.items)) {
      s.recent = recentRes.items;
      s.errorMessage = undefined;
    } else if (recentRes.userMessage) {
      s.errorMessage = recentRes.userMessage;
    }
    render();
  }

  q('ref').addEventListener('click', () => {
    s.notice = undefined;
    void refresh();
  });
  q('opt').addEventListener('click', () => bridge.openOptions());
  hlBtn.addEventListener('click', async () => {
    const next = await bridge.setHighlighterEnabled(!s.highlighterEnabled);
    s.highlighterEnabled = next.enabled;
    s.lemmaCount = next.lemmaCount;
    s.notice = next.enabled ? 'Đã bật gạch chân từ đang học' : 'Đã tắt gạch chân từ đang học';
    render();
  });
  hostBtn.addEventListener('click', async () => {
    if (!s.currentHost) return;
    const res = await bridge.toggleHost(s.currentHost);
    s.hostDisabled = res.disabled;
    s.notice = res.disabled ? `Đã tắt trên ${s.currentHost}` : `Đã bật lại trên ${s.currentHost}`;
    render();
  });
  q('fl').addEventListener('click', async () => {
    const res = await bridge.flushQueue();
    s.notice = res.lastErrorMessage || (res.flushed > 0 ? `Đã gửi ${res.flushed} từ rồi nha` : 'Không có từ cần gửi');
    await refresh();
  });
  q<HTMLFormElement>('lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const term = input.value.trim();
    if (!term) return;
    s.notice = 'Đang tra nhanh…';
    s.errorMessage = undefined;
    render();
    const res = await translateInSidePanel(term, bridge.lookupGtx);
    s.lookupResult = res;
    s.notice = undefined;
    s.errorMessage = res ? undefined : 'Mất mạng rồi, lưu tạm trước nha';
    render();
  });

  void refresh();

  return {
    refresh,
    getState: () => ({ ...s }),
    destroy() {
      container.innerHTML = '';
    },
  };
}

if (typeof document !== 'undefined') {
  const rootEl = document.getElementById('iceelse-sidepanel-root');
  if (rootEl && typeof chrome !== 'undefined' && typeof chrome.runtime?.sendMessage === 'function') {
    const send = <T>(m: Record<string, unknown>) => chrome.runtime.sendMessage(m) as Promise<T>;
    mountSidePanelUi(rootEl, {
      async fetchRecent() {
        const r = await send<{ ok?: boolean; data?: { items?: RecentVocabItem[] }; userMessage?: string }>({ type: 'GET_RECENT' });
        return { ok: Boolean(r?.ok), items: r?.data?.items, userMessage: r?.userMessage };
      },
      async fetchQueue() {
        const r = await send<{ items?: QueuedCapturePayload[] }>({ type: 'GET_QUEUE' });
        return Array.isArray(r?.items) ? r.items : [];
      },
      flushQueue: () => send({ type: 'FLUSH_QUEUE' }),
      async getHighlighterState() {
        const r = await send<{ enabled?: boolean; lemmas?: unknown[]; disabledHosts?: string[] }>({ type: 'GET_HIGHLIGHTER_STATE' });
        return {
          enabled: r?.enabled === true,
          lemmaCount: Array.isArray(r?.lemmas) ? r.lemmas.length : 0,
          disabledHosts: Array.isArray(r?.disabledHosts) ? r.disabledHosts : [],
        };
      },
      async setHighlighterEnabled(enabled) {
        const r = await send<{ enabled?: boolean; lemmas?: unknown[] }>({ type: 'SET_HIGHLIGHTER_ENABLED', enabled });
        return { enabled: r?.enabled === true, lemmaCount: Array.isArray(r?.lemmas) ? r.lemmas.length : 0 };
      },
      toggleHost: (host) => send({ type: 'TOGGLE_HOST', host }),
      lookupGtx: (term) => send({ type: 'PHASE1_GTX', term }),
      saveWord: (payload) => send({ type: 'CAPTURE_WORD', payload }),
      async updateQueueMeaning(clientId, meaningVi) {
        return Boolean((await send<{ ok?: boolean }>({ type: 'UPDATE_QUEUE_ITEM', clientId, meaningVi }))?.ok);
      },
      async getCurrentHost() {
        try {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const u = new URL(tabs[0]?.url ?? '');
          return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname.toLowerCase() : '';
        } catch {
          return '';
        }
      },
      openOptions: () => chrome.runtime.openOptionsPage?.(),
    });
  }
}
