import {
  translateWithChromeTranslator,
  type ClipperLookupResult,
  type ClipperSenseOption,
} from './instantTranslate';

export interface PopupViewState {
  term: string;
  sourceSentence?: string;
  phase: 'loading' | 'phase1' | 'phase2';
  lookup?: ClipperLookupResult | null;
  selectedIndex: number;
  markedIndices: number[];
  expanded: boolean;
  saved: boolean;
  alreadyExistedCount?: number;
  errorMessage?: string;
  customMeaningVi?: string;
  usingMachineVoice?: boolean;
}

export interface PopupCallbacks {
  onSave(learnImmediately: boolean, selectedSenses: ClipperSenseOption[]): void;
  onClose(): void;
  onExpandChange?(expanded: boolean): void;
}

export interface PopupController {
  update(patch: Partial<PopupViewState>): void;
  getState(): PopupViewState;
  destroy(): void;
}

function speakMachineVoice(text: string, lang: 'en-US' | 'en-GB'): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

function playPronunciation(
  term: string,
  audioUrl: string | undefined,
  lang: 'en-US' | 'en-GB',
  onMachineVoice: () => void,
): void {
  if (audioUrl && typeof Audio !== 'undefined') {
    try {
      const audio = new Audio(audioUrl);
      audio.play().catch(() => {
        if (speakMachineVoice(term, lang)) onMachineVoice();
      });
      return;
    } catch {
      // Fall through to machine voice
    }
  }
  if (speakMachineVoice(term, lang)) {
    onMachineVoice();
  }
}

export function mountPopupUi(
  container: HTMLElement,
  initial: Partial<PopupViewState>,
  callbacks: PopupCallbacks,
): PopupController {
  const state: PopupViewState = {
    term: initial.term ?? '',
    sourceSentence: initial.sourceSentence,
    phase: initial.phase ?? 'loading',
    lookup: initial.lookup ?? null,
    selectedIndex: initial.selectedIndex ?? 0,
    markedIndices: initial.markedIndices ?? [0],
    expanded: initial.expanded ?? false,
    saved: initial.saved ?? false,
    alreadyExistedCount: initial.alreadyExistedCount,
    errorMessage: initial.errorMessage,
    customMeaningVi: initial.customMeaningVi,
    usingMachineVoice: false,
  };

  container.innerHTML = `
    <section class="ic-card" role="dialog" aria-label="Tra từ nhanh" tabindex="-1">
      <div class="ic-row-head">
        <div class="ic-head-left">
          <span class="ic-term" data-role="term"></span>
          <span class="ic-pos" data-role="pos"></span>
        </div>
        <button type="button" class="ic-close" data-role="close" aria-label="Đóng">✕</button>
      </div>
      <div class="ic-row-ipa">
        <span class="ic-ipa" data-role="ipa"></span>
        <button type="button" class="ic-btn-audio" data-role="play-us" aria-label="Nghe giọng Mỹ">▶ Mỹ</button>
        <button type="button" class="ic-btn-uk" data-role="play-uk" aria-label="Nghe giọng Anh">Anh</button>
        <span class="ic-tts-tag" data-role="tts-tag" hidden>Giọng máy đọc tạm</span>
      </div>
      <div class="ic-meaning-box" data-role="meaning-box">
        <div class="ic-meaning-top">
          <span class="ic-meaning-text" data-role="meaning-text"></span>
          <span class="ic-badge-ctx" data-role="ctx-badge" hidden>✓ Hợp câu</span>
          <span class="ic-probing" data-role="probing" hidden>
            <span class="ic-dot"></span>Đang dò theo câu
          </span>
        </div>
        <div class="ic-status-line" data-role="status-line" hidden></div>
      </div>
      <div class="ic-sentence-box" data-role="sentence-vi"></div>
      <button type="button" class="ic-more-btn" data-role="more-btn" aria-expanded="false">
        <span data-role="more-label">▸ 0 nghĩa khác</span>
        <span>↑↓</span>
      </button>
      <div class="ic-sense-list" data-role="sense-list"></div>
      <div class="ic-actions">
        <button type="button" class="ic-btn-primary" data-role="save-btn">Lưu lại</button>
        <button type="button" class="ic-btn-secondary" data-role="learn-btn">Học luôn</button>
        <span class="ic-esc-hint">Esc để đóng</span>
      </div>
    </section>
  `;

  const card = container.querySelector<HTMLElement>('.ic-card')!;
  const termEl = container.querySelector<HTMLElement>('[data-role="term"]')!;
  const posEl = container.querySelector<HTMLElement>('[data-role="pos"]')!;
  const ipaEl = container.querySelector<HTMLElement>('[data-role="ipa"]')!;
  const ttsTagEl = container.querySelector<HTMLElement>('[data-role="tts-tag"]')!;
  const meaningBox = container.querySelector<HTMLElement>('[data-role="meaning-box"]')!;
  const meaningText = container.querySelector<HTMLElement>('[data-role="meaning-text"]')!;
  const ctxBadge = container.querySelector<HTMLElement>('[data-role="ctx-badge"]')!;
  const probingEl = container.querySelector<HTMLElement>('[data-role="probing"]')!;
  const statusLine = container.querySelector<HTMLElement>('[data-role="status-line"]')!;
  const sentenceViEl = container.querySelector<HTMLElement>('[data-role="sentence-vi"]')!;
  const moreBtn = container.querySelector<HTMLButtonElement>('[data-role="more-btn"]')!;
  const moreLabel = container.querySelector<HTMLElement>('[data-role="more-label"]')!;
  const senseList = container.querySelector<HTMLElement>('[data-role="sense-list"]')!;
  const saveBtn = container.querySelector<HTMLButtonElement>('[data-role="save-btn"]')!;
  const learnBtn = container.querySelector<HTMLButtonElement>('[data-role="learn-btn"]')!;
  const closeBtn = container.querySelector<HTMLButtonElement>('[data-role="close"]')!;
  const playUsBtn = container.querySelector<HTMLButtonElement>('[data-role="play-us"]')!;
  const playUkBtn = container.querySelector<HTMLButtonElement>('[data-role="play-uk"]')!;

  function getSelectedSenses(): ClipperSenseOption[] {
    const senses = state.lookup?.senses ?? [];
    if (senses.length === 0) {
      const custom = (state.customMeaningVi || state.term).trim();
      return [
        {
          senseKey: `ctx:${state.term.toLowerCase()}`,
          senseHash6: '000000',
          senseSource: 'ctx_fallback',
          pos: 'other',
          meaningVi: custom,
          contextTagVi: 'Tự nhập',
          definitionEn: '',
          exampleEn: state.sourceSentence ?? '',
          concreteness: 'abstract',
        },
      ];
    }
    const indices = state.markedIndices.length > 0 ? state.markedIndices : [state.selectedIndex];
    const picked: ClipperSenseOption[] = [];
    for (const idx of indices) {
      const item = senses[idx];
      if (!item) continue;
      picked.push(
        idx === state.selectedIndex && state.customMeaningVi
          ? { ...item, meaningVi: state.customMeaningVi.trim() }
          : item,
      );
    }
    return picked.length > 0 ? picked : [senses[0]!];
  }

  function render(): void {
    const senses = state.lookup?.senses ?? [];
    const activeSense = senses[state.selectedIndex] ?? senses[0];
    const dis = state.lookup?.disambiguation;
    const isMatched =
      state.phase === 'phase2' &&
      dis?.mode === 'matched_context' &&
      dis.matchedSenseIndex !== null &&
      dis.matchedSenseIndex === state.selectedIndex;

    card.classList.toggle('expanded', state.expanded);
    moreBtn.setAttribute('aria-expanded', String(state.expanded));

    termEl.textContent = state.term || '…';
    posEl.textContent = activeSense?.pos ?? '';
    posEl.hidden = !activeSense?.pos;
    ipaEl.textContent = state.lookup?.ipaUs || state.lookup?.ipaUk || '';
    ttsTagEl.hidden = !state.usingMachineVoice;

    meaningBox.classList.toggle('matched', isMatched);
    const displayMeaning =
      state.customMeaningVi ||
      activeSense?.meaningVi ||
      (state.phase === 'loading' ? 'Đang tra nhanh…' : state.term);
    meaningText.textContent = displayMeaning;
    meaningText.classList.toggle('dim', state.phase !== 'phase2' && !state.customMeaningVi);

    ctxBadge.hidden = !isMatched;
    probingEl.hidden = state.phase !== 'phase1' && state.phase !== 'loading';

    if (state.errorMessage) {
      statusLine.textContent = state.errorMessage;
      statusLine.classList.add('err');
      statusLine.hidden = false;
    } else if (state.alreadyExistedCount && state.alreadyExistedCount > 1) {
      statusLine.textContent = `Có trong sổ rồi · Gặp lại lần ${state.alreadyExistedCount}`;
      statusLine.classList.remove('err');
      statusLine.hidden = false;
    } else if (state.phase === 'phase2' && (!dis || dis.confidence === 'low' || dis.matchedSenseIndex === null)) {
      statusLine.textContent = 'Chưa dò được theo câu, chọn giúp nha';
      statusLine.classList.remove('err');
      statusLine.hidden = false;
    } else {
      statusLine.hidden = true;
    }

    sentenceViEl.textContent = state.lookup?.sourceSentenceVi || state.sourceSentence || '';

    const otherCount = Math.max(0, senses.length - 1);
    moreLabel.textContent = `${state.expanded ? '▾' : '▸'} ${otherCount} nghĩa khác`;

    senseList.innerHTML = '';
    senses.forEach((s, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ic-sense-item${idx === state.selectedIndex ? ' active' : ''}`;
      const marked = state.markedIndices.includes(idx);
      btn.innerHTML = `<span>${marked ? '✓ ' : ''}${escapeHtml(s.meaningVi)}</span><span class="ic-sense-tag">${escapeHtml(s.contextTagVi || s.pos)}</span>`;
      btn.addEventListener('click', () => {
        state.selectedIndex = idx;
        state.markedIndices = [idx];
        state.customMeaningVi = undefined;
        render();
      });
      senseList.appendChild(btn);
    });

    // 1-tap inline meaning edit input inside expanded drawer (C-VS-13)
    const editInput = document.createElement('input');
    editInput.type = 'text';
    editInput.className = 'ic-edit-input';
    editInput.placeholder = 'Sửa nhanh nghĩa nếu muốn…';
    editInput.value = state.customMeaningVi ?? '';
    editInput.addEventListener('input', () => {
      state.customMeaningVi = editInput.value;
      meaningText.textContent = editInput.value.trim() || activeSense?.meaningVi || state.term;
    });
    senseList.appendChild(editInput);

    saveBtn.textContent = state.saved ? 'Lưu rồi ✓' : 'Lưu lại';
  }

  function onKeyDown(e: KeyboardEvent): void {
    const senses = state.lookup?.senses ?? [];
    const targetTag = (e.target as HTMLElement | null)?.tagName?.toUpperCase();
    const isTyping = targetTag === 'INPUT' || targetTag === 'TEXTAREA';

    if (e.key === 'Escape') {
      e.preventDefault();
      callbacks.onClose();
      return;
    }

    if (e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      state.saved = true;
      render();
      callbacks.onSave(false, getSelectedSenses());
      return;
    }

    if (e.key === 'Enter' && !isTyping) {
      e.preventDefault();
      state.saved = true;
      render();
      callbacks.onSave(false, getSelectedSenses());
      return;
    }

    if (e.key === 'ArrowDown' && senses.length > 0) {
      e.preventDefault();
      if (!state.expanded) {
        state.expanded = true;
        callbacks.onExpandChange?.(true);
      } else {
        state.selectedIndex = (state.selectedIndex + 1) % senses.length;
      }
      render();
      return;
    }

    if (e.key === 'ArrowUp' && senses.length > 0) {
      e.preventDefault();
      if (!state.expanded) {
        state.expanded = true;
        callbacks.onExpandChange?.(true);
      } else {
        state.selectedIndex = (state.selectedIndex - 1 + senses.length) % senses.length;
      }
      render();
      return;
    }

    if (e.key === ' ' && !isTyping && senses.length > 0) {
      e.preventDefault();
      const idx = state.selectedIndex;
      if (state.markedIndices.includes(idx) && state.markedIndices.length > 1) {
        state.markedIndices = state.markedIndices.filter((i) => i !== idx);
      } else if (!state.markedIndices.includes(idx)) {
        state.markedIndices = [...state.markedIndices, idx];
      }
      render();
      return;
    }

    if (!isTyping && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      if (e.shiftKey) {
        playPronunciation(state.term, state.lookup?.audioUkUrl, 'en-GB', () => {
          state.usingMachineVoice = true;
          render();
        });
      } else {
        playPronunciation(state.term, state.lookup?.audioUsUrl, 'en-US', () => {
          state.usingMachineVoice = true;
          render();
        });
      }
      return;
    }

    if (e.key === 'Tab') {
      const focusables = Array.from(
        card.querySelectorAll<HTMLElement>('button:not([hidden]), input:not([hidden])'),
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = (container.getRootNode() as Document | ShadowRoot).activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  moreBtn.addEventListener('click', () => {
    state.expanded = !state.expanded;
    callbacks.onExpandChange?.(state.expanded);
    render();
  });

  saveBtn.addEventListener('click', () => {
    state.saved = true;
    render();
    callbacks.onSave(false, getSelectedSenses());
  });

  learnBtn.addEventListener('click', () => {
    state.saved = true;
    render();
    callbacks.onSave(true, getSelectedSenses());
  });

  closeBtn.addEventListener('click', () => callbacks.onClose());

  playUsBtn.addEventListener('click', () => {
    playPronunciation(state.term, state.lookup?.audioUsUrl, 'en-US', () => {
      state.usingMachineVoice = true;
      render();
    });
  });

  playUkBtn.addEventListener('click', () => {
    playPronunciation(state.term, state.lookup?.audioUkUrl, 'en-GB', () => {
      state.usingMachineVoice = true;
      render();
    });
  });

  card.addEventListener('keydown', onKeyDown);
  render();

  return {
    update(patch: Partial<PopupViewState>) {
      const prevMeaning = state.lookup?.senses?.[state.selectedIndex]?.meaningVi;
      Object.assign(state, patch);
      if (patch.lookup?.disambiguation?.matchedSenseIndex !== undefined) {
        const matchedIdx = patch.lookup.disambiguation.matchedSenseIndex;
        if (matchedIdx !== null && matchedIdx >= 0 && matchedIdx < (patch.lookup.senses?.length ?? 0)) {
          state.selectedIndex = matchedIdx;
          state.markedIndices = [matchedIdx];
        }
      }
      const nextMeaning = state.lookup?.senses?.[state.selectedIndex]?.meaningVi;
      if (prevMeaning && nextMeaning && prevMeaning !== nextMeaning) {
        meaningBox.classList.add('swapping');
        setTimeout(() => {
          render();
          meaningBox.classList.remove('swapping');
        }, 80);
      } else {
        render();
      }
    },
    getState() {
      return { ...state };
    },
    destroy() {
      card.removeEventListener('keydown', onKeyDown);
      container.innerHTML = '';
    },
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Auto-boot when loaded inside the `popup.html` iframe (BV-27).
 * Also handles on-device Chrome Translator fallback in iframe window context (BV-23).
 */
if (typeof document !== 'undefined') {
  const rootEl = document.getElementById('iceelse-popup-root');
  if (rootEl) {
    let controller: PopupController | null = null;
    window.addEventListener('message', async (ev: MessageEvent) => {
      const msg = ev.data as {
        type?: string;
        state?: Partial<PopupViewState>;
        term?: string;
        sourceSentence?: string;
      };
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ICEELSE_INIT' && msg.state) {
        controller?.destroy();
        controller = mountPopupUi(rootEl, msg.state, {
          onSave(learnImmediately, selectedSenses) {
            window.parent.postMessage(
              { type: 'ICEELSE_SAVE', learnImmediately, selectedSenses },
              '*',
            );
          },
          onClose() {
            window.parent.postMessage({ type: 'ICEELSE_CLOSE' }, '*');
          },
          onExpandChange(expanded) {
            window.parent.postMessage({ type: 'ICEELSE_RESIZE', height: expanded ? 440 : 284 }, '*');
          },
        });
      } else if (msg.type === 'ICEELSE_UPDATE' && msg.state) {
        controller?.update(msg.state);
      } else if (msg.type === 'ICEELSE_CHROME_TRANSLATE' && msg.term) {
        const res = await translateWithChromeTranslator(msg.term, msg.sourceSentence);
        if (res) {
          controller?.update({ phase: 'phase1', lookup: res });
          window.parent.postMessage({ type: 'ICEELSE_CHROME_TRANSLATE_RESULT', result: res }, '*');
        }
      }
    });

    window.parent.postMessage({ type: 'ICEELSE_READY' }, '*');
  }
}
