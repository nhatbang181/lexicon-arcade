import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { db } from '../../core/storage/db';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import { loadRealValveSignals } from '../../core/vocab/gymEngines';
import {
  buildPersonalStudyQueue,
  hasRealAudioUrl,
  PERSONAL_NEW_LIMIT_DEFAULT,
  VOCAB_NEW_LIMIT_KV_KEY,
} from '../../core/vocab/queuePersonal';
import { lookupContextualTerm, lookupVaultTier0 } from '../../core/vocab/syncClient';
import type { ContextualLookupResponse, VocabSenseOption } from '../../core/vocab/types';

function startOfLocalDay(now: Date): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export const VOCAB_UPDATED_EVENT = 'lexicon:vocab-updated';

export interface QuickLookupModalProps {
  open: boolean;
  onClose: () => void;
  initialTerm?: string;
  initialSentence?: string;
  onSaved?: (term: string, learnImmediately: boolean) => void;
}

function playUsPronunciation(audioUsUrl?: string, term?: string): 'audio' | 'tts' | 'none' {
  if (hasRealAudioUrl(audioUsUrl) && audioUsUrl) {
    try {
      const a = new Audio(audioUsUrl);
      void a.play().catch(() => undefined);
      return 'audio';
    } catch {
      // fallback to speechSynthesis
    }
  }
  if (
    term &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  ) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(term);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
      return 'tts';
    } catch {
      return 'none';
    }
  }
  return 'none';
}

/**
 * Thanh tra nhanh toàn cục mở bằng `Ctrl+K` (`01-SPEC` §5.2 & V3):
 * - Tra 2 pha: Pha 1 tức thì từ kho nội bộ, Pha 2 dò theo câu nguồn giữ `CLS = 0` (ô nghĩa cố định `44px`).
 * - Hiện song song toàn bộ nghĩa từ điển (`N nghĩa khác`) + sửa nghĩa 1 chạm.
 * - 1 nút chính duy nhất `Lưu lại` + nút phụ `Học luôn`.
 */
export const QuickLookupModal: React.FC<QuickLookupModalProps> = ({
  open,
  onClose,
  initialTerm = '',
  initialSentence = '',
  onSaved,
}) => {
  const [term, setTerm] = useState(initialTerm);
  const [sentence, setSentence] = useState(initialSentence);
  const [phase2Pending, setPhase2Pending] = useState(false);
  const [result, setResult] = useState<ContextualLookupResponse | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showOtherSenses, setShowOtherSenses] = useState(false);
  const [editingMeaning, setEditingMeaning] = useState(false);
  const [customMeaning, setCustomMeaning] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState(false);
  const [saving, setSaving] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    setTerm(initialTerm);
    setSentence(initialSentence);
    setStatusNotice(null);
    setTtsNotice(false);
    setEditingMeaning(false);
    setCustomMeaning('');
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(t);
  }, [open, initialTerm, initialSentence]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const runLookup = useCallback(async (rawTerm: string, rawSentence: string) => {
    const cleaned = rawTerm.trim();
    if (!cleaned) return;
    const reqId = ++reqIdRef.current;
    setStatusNotice(null);
    setTtsNotice(false);
    setEditingMeaning(false);
    setCustomMeaning('');
    setShowOtherSenses(false);

    // Pha 1: tra nhanh Tầng 0 từ kho cục bộ (0-20ms)
    const tier0 = await lookupVaultTier0(cleaned);
    if (reqId !== reqIdRef.current) return;
    if (tier0) {
      setResult(tier0);
      setSelectedIdx(tier0.disambiguation.matchedSenseIndex ?? 0);
    }

    // Pha 2: nếu có câu ngữ cảnh hoặc chưa khớp Pha 1, gọi phân giải ngữ cảnh
    if (rawSentence.trim() || !tier0) {
      setPhase2Pending(true);
      try {
        const res = await lookupContextualTerm({
          term: cleaned,
          sourceSentence: rawSentence.trim().slice(0, 300) || undefined,
          clientSenses: tier0?.senses,
        });
        if (reqId !== reqIdRef.current) return;
        setResult(res);
        setSelectedIdx(res.disambiguation.matchedSenseIndex ?? 0);
      } catch {
        if (reqId === reqIdRef.current) {
          setStatusNotice('Mất mạng rồi, lưu tạm trước nha');
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setPhase2Pending(false);
        }
      }
    }
  }, []);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(term, sentence);
  };

  const activeSense: VocabSenseOption | undefined =
    result?.senses[selectedIdx] ?? result?.senses[0];
  const displayedMeaning = customMeaning.trim() || activeSense?.meaningVi || '';
  const isContextMatched =
    !phase2Pending &&
    result?.disambiguation.mode === 'matched_context' &&
    result.disambiguation.matchedSenseIndex === selectedIdx;
  const otherSensesCount = result ? Math.max(0, result.senses.length - 1) : 0;

  const handleSave = async (learnImmediately: boolean) => {
    if (!result || !activeSense || saving) return;
    setSaving(true);
    try {
      let canActivateImmediately = false;
      if (learnImmediately) {
        const now = new Date();
        const dayStart = startOfLocalDay(now);
        const [activeVocab, allCards, limitRow, newDoneToday, valveSignals] = await Promise.all([
          personalVocabRepo.listByStatus('active'),
          cardRepo.getAll(),
          db.kv.get(VOCAB_NEW_LIMIT_KV_KEY),
          cardRepo.countNewCardsStartedSince(dayStart).catch(() => 0),
          loadRealValveSignals(now),
        ]);
        const baseLimit =
          typeof limitRow?.value === 'number' && Number.isFinite(limitRow.value)
            ? limitRow.value
            : PERSONAL_NEW_LIMIT_DEFAULT;
        const { valve } = buildPersonalStudyQueue({
          now,
          allCards,
          personalVocab: activeVocab,
          baseLimit,
          newDoneToday,
          retention7d: valveSignals.retention7d,
          absenceDays: valveSignals.absenceDays,
        });
        canActivateImmediately = valve.remainingToday > 0;
      }

      const senseToSave: VocabSenseOption = {
        ...activeSense,
        meaningVi: displayedMeaning || activeSense.meaningVi,
      };
      const saved = await personalVocabRepo.upsertSenses(
        {
          clientId: `ctrlk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          term: result.term,
          lemma: result.lemma,
          selectedSenses: [senseToSave],
          sourceSentence: sentence.trim().slice(0, 300) || undefined,
          sourceSentenceVi: result.sourceSentenceVi,
          ipaUs: result.ipaUs,
          ipaUk: result.ipaUk,
          audioUsUrl: result.audioUsUrl,
          audioUkUrl: result.audioUkUrl,
          captureOrigin: 'web_ctrl_k',
          learnImmediately: canActivateImmediately,
        },
        { canActivateImmediately },
      );

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(VOCAB_UPDATED_EVENT));
      }

      if (saved.bumpedIds.length > 0) {
        const rec = saved.records[0];
        setStatusNotice(`Có trong sổ rồi · Gặp lại lần ${rec?.encounterCount ?? 2}`);
      } else if (learnImmediately && !canActivateImmediately) {
        setStatusNotice('Hôm nay đủ lượt nhận từ mới rồi, mình cất vào Hộp chờ nha');
      } else {
        setStatusNotice(`Lưu rồi nha · ${result.term}`);
      }
      onSaved?.(result.term, canActivateImmediately);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tra nhanh từ vựng"
      data-testid="quick-lookup-modal"
      className="fixed inset-0 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ backgroundColor: 'var(--color-backdrop)', zIndex: 'var(--z-modal)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-[var(--radius-lg)] border p-4 sm:p-5 space-y-3 my-auto"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Tiêu đề & đóng */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--color-vocab)' }} />
            <h2 className="text-base font-bold truncate" style={{ color: 'var(--color-text)' }}>
              Tra nhanh từ vựng
            </h2>
            <span
              className="hidden sm:inline-block text-[11px] px-1.5 py-0.5 rounded-[var(--radius-sm)] border"
              style={{
                fontFamily: 'var(--font-mono)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-faint)',
              }}
            >
              Ctrl+K
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung tra nhanh"
            data-testid="quick-lookup-close"
            className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form tra từ + câu nguồn tùy chọn */}
        <form onSubmit={handleSubmitSearch} className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Gõ từ hoặc cụm tiếng Anh..."
              aria-label="Từ cần tra"
              data-testid="quick-lookup-term-input"
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-base outline-none"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
            <button
              type="submit"
              disabled={!term.trim() || phase2Pending}
              data-testid="quick-lookup-search-btn"
              className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-vocab)',
                color: 'var(--color-text)',
              }}
            >
              Tra
            </button>
          </div>
          <input
            type="text"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            maxLength={300}
            placeholder="Dán thêm 1 câu ngữ cảnh (tùy chọn, tối đa 300 ký tự)..."
            aria-label="Câu ngữ cảnh tùy chọn"
            data-testid="quick-lookup-sentence-input"
            className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-base outline-none"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
        </form>

        {/* Kết quả tra 2 pha — giữ CLS = 0 bằng các ô chiều cao cố định */}
        <div
          data-testid="quick-lookup-card"
          className="rounded-[var(--radius-md)] border p-3.5 space-y-2.5"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            borderLeft: isContextMatched ? '3px solid var(--color-vocab)' : '3px solid var(--color-border)',
            minHeight: '196px',
          }}
        >
          {result && activeSense ? (
            <>
              {/* Hàng 1: Từ + từ loại + phát âm Mỹ */}
              <div className="flex items-center justify-between gap-2 min-h-[32px]">
                <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                  <span
                    className="text-xl font-bold truncate"
                    style={{ fontFamily: 'var(--font-display)', color: 'var(--color-text)' }}
                  >
                    {result.term}
                  </span>
                  <span
                    className="text-xs px-2 py-0.5 rounded-[var(--radius-pill)] border"
                    style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-dim)' }}
                  >
                    {activeSense.pos}
                  </span>
                  {result.ipaUs && (
                    <span
                      className="text-[15px]"
                      style={{ fontFamily: 'var(--font-ipa)', color: 'var(--color-text-dim)' }}
                    >
                      {result.ipaUs}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Nghe giọng Mỹ"
                  onClick={() => {
                    const kind = playUsPronunciation(result.audioUsUrl, result.term);
                    setTtsNotice(kind === 'tts');
                  }}
                  className="w-11 h-11 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-vocab)',
                  }}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {ttsNotice && (
                <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                  Giọng máy đọc tạm
                </p>
              )}

              {/* Ô NGHĨA cố định min-height 44px chống nhảy layout (CLS = 0) */}
              <div
                data-testid="quick-lookup-meaning-slot"
                className="flex items-center justify-between gap-2"
                style={{ minHeight: '44px' }}
              >
                {editingMeaning ? (
                  <div className="flex items-center gap-1.5 w-full">
                    <input
                      type="text"
                      value={customMeaning}
                      onChange={(e) => setCustomMeaning(e.target.value)}
                      data-testid="quick-lookup-edit-meaning-input"
                      className="flex-1 min-w-0 min-h-[40px] px-2.5 py-1 rounded-[var(--radius-sm)] border text-base"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-vocab)',
                        color: 'var(--color-text)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setEditingMeaning(false)}
                      aria-label="Xong sửa nghĩa"
                      className="w-11 h-11 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--color-vocab)' }}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <p
                      className="text-sm font-semibold line-clamp-2 flex-1"
                      style={{ color: phase2Pending ? 'var(--color-text-dim)' : 'var(--color-text)' }}
                    >
                      {displayedMeaning}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {phase2Pending ? (
                        <span
                          data-testid="quick-lookup-phase2-badge"
                          className="inline-flex items-center gap-1.5 text-xs"
                          style={{ color: 'var(--color-text-dim)' }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: 'var(--color-vocab)' }}
                          />
                          Đang dò theo câu
                        </span>
                      ) : isContextMatched ? (
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-pill)]"
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface))',
                            color: 'var(--color-vocab)',
                          }}
                        >
                          ✓ Hợp câu
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setCustomMeaning(displayedMeaning);
                          setEditingMeaning(true);
                        }}
                        aria-label="Sửa nghĩa một chạm"
                        data-testid="quick-lookup-edit-btn"
                        className="w-11 h-11 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Ô câu dịch cố định 36px */}
              <div style={{ minHeight: '36px' }}>
                {result.sourceSentenceVi ? (
                  <p className="text-xs line-clamp-2" style={{ color: 'var(--color-text-dim)' }}>
                    {result.sourceSentenceVi}
                  </p>
                ) : activeSense.definitionEn ? (
                  <p className="text-xs line-clamp-2" style={{ color: 'var(--color-text-dim)' }}>
                    {activeSense.definitionEn}
                  </p>
                ) : null}
              </div>

              {/* Hàng mở rộng nghĩa từ điển song song */}
              {otherSensesCount > 0 && (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowOtherSenses((v) => !v)}
                    data-testid="quick-lookup-other-senses-btn"
                    className="inline-flex items-center gap-1 min-h-[44px] px-1 text-xs font-semibold cursor-pointer"
                    style={{ color: 'var(--color-text-dim)' }}
                  >
                    {showOtherSenses ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>{otherSensesCount} nghĩa khác</span>
                  </button>
                  {showOtherSenses && (
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {result.senses.map((s, idx) => (
                        <button
                          key={s.senseKey}
                          type="button"
                          onClick={() => {
                            setSelectedIdx(idx);
                            setCustomMeaning('');
                            setEditingMeaning(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-[var(--radius-sm)] border text-xs cursor-pointer"
                          style={{
                            backgroundColor:
                              idx === selectedIdx ? 'var(--color-surface)' : 'transparent',
                            borderColor:
                              idx === selectedIdx ? 'var(--color-vocab)' : 'var(--color-border)',
                            color: 'var(--color-text)',
                          }}
                        >
                          <span className="font-semibold">({s.pos})</span> {s.meaningVi}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 1 nút chính Lưu lại + nút chữ phụ Học luôn */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave(false)}
                    data-testid="quick-lookup-save-btn"
                    className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--color-vocab)',
                      color: 'var(--color-on-accent)',
                    }}
                  >
                    Lưu lại
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave(true)}
                    data-testid="quick-lookup-learn-btn"
                    className="min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] text-sm font-semibold cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--color-vocab)' }}
                  >
                    Học luôn
                  </button>
                </div>
                <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                  Esc để đóng
                </span>
              </div>
            </>
          ) : (
            <div className="h-full min-h-[168px] flex flex-col items-center justify-center text-center gap-1.5">
              <p className="text-sm font-medium" style={{ color: 'var(--color-text-dim)' }}>
                {phase2Pending
                  ? 'Đang dò theo câu...'
                  : 'Nhập từ tiếng Anh rồi nhấn Enter để tra nhanh.'}
              </p>
              <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                Có câu ngữ cảnh thì dán thêm ở ô dưới để chọn đúng nghĩa nha.
              </p>
            </div>
          )}
        </div>

        {statusNotice && (
          <div
            role="status"
            data-testid="quick-lookup-status"
            className="text-xs sm:text-sm font-medium px-3 py-2 rounded-[var(--radius-sm)] border"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-vocab)',
              color: 'var(--color-text)',
            }}
          >
            {statusNotice}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuickLookupModal;
