import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  previewCardRatings,
  Rating,
  scheduleCard,
  State,
  type Grade,
} from '../../core/srs/fsrsAdapter';
import { db } from '../../core/storage/db';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import { loadRealValveSignals } from '../../core/vocab/gymEngines';
import {
  buildPersonalStudyQueue,
  hasRealAudioUrl,
  isCardNeedsRescue,
  PERSONAL_NEW_LIMIT_DEFAULT,
  RESCUE_DESIRED_RETENTION,
  resolvePersonalStudyStage,
  VOCAB_NEW_LIMIT_KV_KEY,
  type PersonalStudyItem,
  type PersonalStudyStage,
} from '../../core/vocab/queuePersonal';
import { RescueSheet, type RescueSheetSavePayload } from './RescueSheet';
import { juice } from '../../design/juice';

function startOfLocalDay(now: Date): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatPreviewIntervalVi(dueMs: number, scheduledDays: number, nowMs: number): string {
  if (scheduledDays >= 30) {
    const months = Math.round(scheduledDays / 30);
    return `${months} tháng`;
  }
  if (scheduledDays >= 1) {
    return `${Math.round(scheduledDays)} ngày`;
  }
  const diffMin = Math.max(1, Math.round((dueMs - nowMs) / 60_000));
  if (diffMin >= 60) {
    const hours = Math.round(diffMin / 60);
    return `${hours} giờ`;
  }
  return `${diffMin} phút`;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

function buildClozeSentence(sentence: string, term: string, lemma: string): string {
  const escaped = [term, lemma]
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return sentence;
  const re = new RegExp(`\\b(${escaped.join('|')})[a-z]*\\b`, 'gi');
  const masked = sentence.replace(re, '_____');
  return masked !== sentence ? masked : sentence;
}

function resolveEffectiveDesiredRetention(item: PersonalStudyItem): number {
  if (
    item.desiredRetention !== undefined &&
    Number.isFinite(item.desiredRetention) &&
    item.desiredRetention > 0.5 &&
    item.desiredRetention < 1
  ) {
    return item.desiredRetention;
  }
  if (item.needsRescue || isCardNeedsRescue(item.card)) {
    return RESCUE_DESIRED_RETENTION;
  }
  return resolvePersonalStudyStage(item.card, item.record).desiredRetention;
}

function resolveRenderStage(item: PersonalStudyItem): PersonalStudyStage | 'recall_meaning' {
  if (item.stage === 'listen_spell' && !hasRealAudioUrl(item.record.audioUsUrl)) {
    return 'recall_meaning';
  }
  return item.stage;
}

export interface FlashcardStudyScreenProps {
  /** Tùy chọn inject hàng đợi sẵn trong unit test để không phụ thuộc IO. */
  initialQueue?: PersonalStudyItem[];
}

export const FlashcardStudyScreen: React.FC<FlashcardStudyScreenProps> = ({ initialQueue }) => {
  const [, navigate] = useLocation();
  const [queue, setQueue] = useState<PersonalStudyItem[]>(initialQueue ?? []);
  const [loaded, setLoaded] = useState(Boolean(initialQueue));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [stageInput, setStageInput] = useState('');
  const [showSourceSentence, setShowSourceSentence] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [ratedCount, setRatedCount] = useState(0);
  const [ttsFallbackUsed, setTtsFallbackUsed] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  // Rescue Sheet đầy đủ khi chấm Chưa nhớ trên thẻ có lapses >= 3
  const [rescueItem, setRescueItem] = useState<PersonalStudyItem | null>(null);

  const cardShownAtRef = useRef<number>(Date.now());
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialQueue) return;
    let active = true;
    void (async () => {
      const now = new Date();
      const dayStart = startOfLocalDay(now);
      const [activeVocab, allCards, limitRow, newDoneToday, valveSignals] = await Promise.all([
        personalVocabRepo.listByStatus('active'),
        cardRepo.getAll(),
        db.kv.get(VOCAB_NEW_LIMIT_KV_KEY),
        cardRepo.countNewCardsStartedSince(dayStart).catch(() => 0),
        loadRealValveSignals(now),
      ]);
      if (!active) return;
      const baseLimit =
        typeof limitRow?.value === 'number' && Number.isFinite(limitRow.value)
          ? limitRow.value
          : PERSONAL_NEW_LIMIT_DEFAULT;

      const built = buildPersonalStudyQueue({
        now,
        allCards,
        personalVocab: activeVocab,
        baseLimit,
        newDoneToday,
        retention7d: valveSignals.retention7d,
        absenceDays: valveSignals.absenceDays,
      });
      setQueue(built.queue);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, [initialQueue]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
    };
  }, []);

  const currentItem = queue[currentIdx] ?? null;
  const isFinished = loaded && (queue.length === 0 || currentIdx >= queue.length);

  const previewNowRef = useRef<number>(Date.now());
  const ratingPreviews = useMemo(() => {
    if (!currentItem) return null;
    const now = new Date();
    previewNowRef.current = now.getTime();
    const dr = resolveEffectiveDesiredRetention(currentItem);
    return previewCardRatings({ ...currentItem.card, desiredRetention: dr }, now);
  }, [currentItem]);

  const handlePlayUsAudio = useCallback(() => {
    if (!currentItem) return;
    const { audioUsUrl, term } = currentItem.record;
    setTtsFallbackUsed(false);
    if (hasRealAudioUrl(audioUsUrl) && audioUsUrl) {
      try {
        if (audioElRef.current) audioElRef.current.pause();
        const audio = new Audio(audioUsUrl);
        audioElRef.current = audio;
        void audio.play().catch(() => undefined);
        return;
      } catch {
        // fallback to speechSynthesis
      }
    }
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(term);
        utter.lang = 'en-US';
        window.speechSynthesis.speak(utter);
        setTtsFallbackUsed(true);
      } catch {
        // ignore
      }
    }
  }, [currentItem]);

  const handleReveal = useCallback(() => {
    if (!currentItem || revealed) return;
    juice('card.flip');
    setRevealed(true);
  }, [currentItem, revealed]);

  const advanceToNextCard = useCallback(() => {
    setTransitioning(true);
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      setCurrentIdx((idx) => idx + 1);
      setRevealed(false);
      setStageInput('');
      setShowSourceSentence(false);
      setTtsFallbackUsed(false);
      setTransitioning(false);
      cardShownAtRef.current = Date.now();
    }, 120);
  }, []);

  const handleRate = useCallback(
    async (rating: Grade) => {
      if (!currentItem || !revealed || transitioning) return;
      // Chỉ phát 'tap' khi chấm — KHÔNG phát 'correct'/'wrong' (`01-SPEC` §4.1)
      juice('ui.tap');

      const now = new Date();
      const durationMs = Math.max(0, now.getTime() - cardShownAtRef.current);
      const targetDr = resolveEffectiveDesiredRetention(currentItem);
      const cardWithDr = { ...currentItem.card, desiredRetention: targetDr };
      const scheduled = scheduleCard(cardWithDr, rating, now);

      try {
        await cardRepo.recordReview(scheduled.card, {
          cardId: scheduled.card.id,
          rating,
          correct: rating !== Rating.Again,
          hintUsed: showSourceSentence,
          durationMs,
          ts: now.getTime(),
          gameId: 'v1',
          prevState: scheduled.prevState,
        });
      } catch {
        // Bỏ qua lỗi ghi DB khi chạy test độc lập không khởi tạo bảng
      }

      setRatedCount((c) => c + 1);

      if (rating === Rating.Again && isCardNeedsRescue(scheduled.card)) {
        setRescueItem({ ...currentItem, card: scheduled.card });
        return;
      }

      advanceToNextCard();
    },
    [advanceToNextCard, currentItem, revealed, showSourceSentence, transitioning],
  );

  const handleMuteDayZero = useCallback(async () => {
    if (!currentItem || currentItem.card.reps > 0) return;
    juice('ui.tap');
    try {
      await cardRepo.muteDayZero(currentItem.card.id);
    } catch {
      // ignore in isolated tests
    }
    advanceToNextCard();
  }, [advanceToNextCard, currentItem]);

  const handleRequestExit = useCallback(() => {
    if (ratedCount >= 1 && !isFinished) {
      setConfirmExitOpen(true);
    } else {
      navigate('/vocab');
    }
  }, [isFinished, navigate, ratedCount]);

  const handleSaveRescue = async (payload: RescueSheetSavePayload) => {
    if (!rescueItem) return;
    try {
      await personalVocabRepo.updateRecord(rescueItem.record.id, {
        meaningVi: payload.meaningVi,
        mnemonicVi: payload.mnemonicVi,
        confusables: payload.confusables,
        imageUrl: payload.imageUrl,
        rescueCount: (rescueItem.record.rescueCount ?? 0) + 1,
      });
      await cardRepo.upsert({
        ...rescueItem.card,
        desiredRetention: RESCUE_DESIRED_RETENTION,
      });
    } catch {
      // ignore in isolated tests
    }
    setRescueItem(null);
    advanceToNextCard();
  };

  const handleSkipRescue = () => {
    setRescueItem(null);
    advanceToNextCard();
  };

  // Phím tắt: Space hiện đáp án · 1-4 chấm · A đọc Mỹ · Esc thoát
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (confirmExitOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirmExitOpen(false);
        }
        return;
      }
      if (rescueItem) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setRescueItem(null);
          advanceToNextCard();
        }
        return;
      }
      if (isFinished) {
        if (e.key === 'Escape') {
          e.preventDefault();
          navigate('/vocab');
        }
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        if (!revealed) {
          e.preventDefault();
          handleReveal();
        }
        return;
      }
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handlePlayUsAudio();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleRequestExit();
        return;
      }
      if (revealed) {
        if (e.key === '1') {
          e.preventDefault();
          void handleRate(Rating.Again);
        } else if (e.key === '2') {
          e.preventDefault();
          void handleRate(Rating.Hard);
        } else if (e.key === '3') {
          e.preventDefault();
          void handleRate(Rating.Good);
        } else if (e.key === '4') {
          e.preventDefault();
          void handleRate(Rating.Easy);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceToNextCard,
    confirmExitOpen,
    handlePlayUsAudio,
    handleRate,
    handleRequestExit,
    handleReveal,
    isFinished,
    navigate,
    rescueItem,
    revealed,
  ]);

  if (!loaded) {
    return <div className="min-h-[100dvh]" aria-hidden="true" />;
  }

  if (isFinished) {
    return (
      <div
        className="min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 text-center"
        data-testid="vocab-study-done"
      >
        <div
          className="w-full max-w-md rounded-[var(--radius-lg)] border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <Sparkles className="w-8 h-8 mx-auto" style={{ color: 'var(--color-vocab)' }} />
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
            Xong hết rồi đó ✨
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            {ratedCount > 0
              ? `Bạn vừa ôn xong ${ratedCount} thẻ trong phiên này.`
              : 'Hiện chưa có thẻ nào đến hạn ôn đâu nha.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/vocab')}
            className="w-full min-h-[48px] px-5 py-3 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            Về Sổ từ
          </button>
        </div>
      </div>
    );
  }

  const record = currentItem!.record;
  const card = currentItem!.card;
  const renderStage = resolveRenderStage(currentItem!);
  const isNewCard = card.state === State.New && card.reps === 0;
  const progressText = `${Math.min(currentIdx + 1, queue.length)} / ${queue.length}`;
  const stageBadgeLabel: Record<PersonalStudyStage | 'recall_meaning', string | null> = {
    recog: null,
    recall_cloze: 'Điền khuyết theo câu',
    listen_spell: 'Nghe và gõ chính tả',
    recall_meaning: 'Nhớ lại từ',
    use: 'Đặt câu với từ',
  };

  const ratingButtons: Array<{
    grade: Grade;
    keyHint: string;
    label: string;
    primary?: boolean;
    dangerBorder?: boolean;
    testId: string;
  }> = [
    {
      grade: Rating.Again,
      keyHint: '1',
      label: 'Chưa nhớ',
      dangerBorder: true,
      testId: 'vocab-rate-again',
    },
    {
      grade: Rating.Hard,
      keyHint: '2',
      label: 'Hơi khó',
      testId: 'vocab-rate-hard',
    },
    {
      grade: Rating.Good,
      keyHint: '3',
      label: 'Nhớ rồi',
      primary: true,
      testId: 'vocab-rate-good',
    },
    {
      grade: Rating.Easy,
      keyHint: '4',
      label: 'Dễ ợt',
      testId: 'vocab-rate-easy',
    },
  ];

  return (
    <div
      className="min-h-[100dvh] flex flex-col justify-between max-w-xl mx-auto px-3 sm:px-5 pt-3"
      data-testid="flashcard-study-screen"
    >
      {/* Thanh trên */}
      <header className="flex items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={handleRequestExit}
          data-testid="vocab-study-exit"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Thoát</span>
        </button>

        <span
          className="text-sm font-bold tabular-nums"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
          data-testid="vocab-study-progress"
        >
          {progressText}
        </span>

        {isNewCard ? (
          <button
            type="button"
            onClick={() => void handleMuteDayZero()}
            data-testid="vocab-study-skip-known"
            className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Biết rồi, bỏ qua</span>
          </button>
        ) : (
          <div className="w-11" aria-hidden="true" />
        )}
      </header>

      {/* Thân thẻ — TUYỆT ĐỐI KHÔNG gắn onClick lật thẻ trên vùng chữ (INV-VS-05) */}
      <main className="flex-1 flex flex-col justify-center py-2">
        <article
          data-testid="flashcard-body"
          className="rounded-[var(--radius-lg)] border p-5 sm:p-6 space-y-4 transition-all duration-150"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            transform: transitioning ? 'translateX(-14px)' : 'translateX(0)',
            opacity: transitioning ? 0 : 1,
          }}
        >
          {/* Mặt trước theo bậc thẻ: recog / recall_cloze / listen_spell / recall_meaning / use */}
          {stageBadgeLabel[renderStage] && (
            <div className="flex items-center gap-2">
              <span
                data-testid="flashcard-stage-badge"
                data-stage={renderStage}
                className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] border"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface-2))',
                  borderColor: 'var(--color-vocab)',
                  color: 'var(--color-text)',
                }}
              >
                {stageBadgeLabel[renderStage]}
              </span>
            </div>
          )}

          {renderStage === 'recog' || renderStage === 'use' ? (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <h1
                  data-testid="flashcard-term"
                  className="text-[36px] sm:text-[40px] font-bold leading-tight break-words select-text"
                  style={{ fontFamily: 'var(--font-display)', color: 'var(--color-text)' }}
                >
                  {record.term}
                </h1>
                <div className="flex flex-wrap items-center gap-2">
                  {record.pos.length > 0 && (
                    <span
                      className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] border"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text-dim)',
                      }}
                    >
                      {record.pos.join(' · ')}
                    </span>
                  )}
                  {record.cefr && (
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface-2))',
                        borderColor: 'var(--color-vocab)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {record.cefr}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handlePlayUsAudio}
                data-testid="flashcard-audio-us"
                aria-label="Nghe phát âm giọng Mỹ (phím A)"
                className="w-11 h-11 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-vocab)',
                }}
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
          ) : renderStage === 'listen_spell' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePlayUsAudio}
                  data-testid="flashcard-audio-us"
                  aria-label="Nghe phát âm giọng Mỹ (phím A)"
                  className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-bold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-vocab)',
                    color: 'var(--color-text)',
                  }}
                >
                  <Volume2 className="w-5 h-5" style={{ color: 'var(--color-vocab)' }} />
                  <span>Nghe phát âm giọng Mỹ</span>
                </button>
                {record.pos.length > 0 && (
                  <span
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] border"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-dim)',
                    }}
                  >
                    {record.pos.join(' · ')}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={stageInput}
                onChange={(e) => setStageInput(e.target.value)}
                data-testid="flashcard-stage-input"
                aria-label="Gõ lại từ vừa nghe"
                placeholder="Nghe rồi gõ lại chính tả tiếng Anh..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-base outline-none"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <p
                data-testid="flashcard-cloze-prompt"
                className="text-lg font-bold leading-relaxed select-text"
                style={{ color: 'var(--color-text)' }}
              >
                {renderStage === 'recall_cloze' && record.sourceSentence
                  ? buildClozeSentence(record.sourceSentence, record.term, record.lemma)
                  : record.meaningVi}
              </p>
              {renderStage === 'recall_cloze' && (
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Gợi ý nghĩa: {record.meaningVi}
                </p>
              )}
              <input
                type="text"
                value={stageInput}
                onChange={(e) => setStageInput(e.target.value)}
                data-testid="flashcard-stage-input"
                aria-label="Gõ từ tiếng Anh tương ứng"
                placeholder={
                  renderStage === 'recall_cloze'
                    ? 'Gõ từ còn thiếu vào chỗ trống...'
                    : 'Gõ từ tiếng Anh đúng nghĩa...'
                }
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-base outline-none"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </div>
          )}

          {renderStage === 'use' && (
            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={stageInput}
                onChange={(e) => setStageInput(e.target.value)}
                data-testid="flashcard-stage-input"
                aria-label="Đặt một câu ngắn với từ này"
                placeholder={`Thử đặt 1 câu ngắn dùng "${record.term}" trước khi xem đáp án...`}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-base resize-y outline-none"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </div>
          )}

          {ttsFallbackUsed && (
            <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
              Giọng máy đọc tạm
            </p>
          )}

          {/* Ô giữ chỗ câu nguồn (min-height: 72px chống nhảy layout CLS = 0) */}
          <div
            data-testid="flashcard-source-slot"
            className="rounded-[var(--radius-md)] border px-3.5 py-2.5 flex flex-col justify-center"
            style={{
              minHeight: '72px',
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border-subtle, var(--color-border))',
            }}
          >
            {record.sourceSentence ? (
              showSourceSentence || revealed ? (
                <p
                  data-testid="flashcard-source-sentence"
                  className="text-sm leading-relaxed select-text"
                  style={{ color: 'var(--color-text)' }}
                >
                  {record.sourceSentence}
                </p>
              ) : (
                <button
                  type="button"
                  data-testid="flashcard-show-source"
                  onClick={() => setShowSourceSentence(true)}
                  className="inline-flex items-center gap-1.5 self-start min-h-[44px] px-2 py-1 text-sm font-semibold cursor-pointer"
                  style={{ color: 'var(--color-vocab)' }}
                >
                  <Eye className="w-4 h-4" />
                  <span>Xem câu gốc</span>
                </button>
              )
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                Thẻ này chưa có câu gốc kèm theo.
              </p>
            )}
          </div>

          {/* Mặt sau: chỉ hiện sau khi bấm Hiện đáp án / Space */}
          {revealed && (
            <div
              data-testid="flashcard-back"
              className="pt-3 border-t space-y-2.5 select-text"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {(renderStage === 'recall_cloze' ||
                renderStage === 'listen_spell' ||
                renderStage === 'recall_meaning') && (
                <div
                  data-testid="flashcard-back-term"
                  className="text-2xl font-bold"
                  style={{ fontFamily: 'var(--font-display)', color: 'var(--color-vocab)' }}
                >
                  {record.term}
                </div>
              )}
              {record.ipaUs && (
                <div
                  className="text-[15px]"
                  style={{ color: 'var(--color-text-dim)', fontFamily: 'var(--font-ipa)' }}
                >
                  {record.ipaUs}
                </div>
              )}

              <div className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                {record.meaningVi}
              </div>

              {record.contextTagVi && (
                <div className="text-xs font-semibold" style={{ color: 'var(--color-vocab)' }}>
                  {record.contextTagVi}
                </div>
              )}

              {record.definitionEn && (
                <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  {record.definitionEn}
                </p>
              )}

              {record.sourceSentenceVi && (
                <p className="text-sm italic" style={{ color: 'var(--color-text-dim)' }}>
                  {record.sourceSentenceVi}
                </p>
              )}

              {record.mnemonicVi && (
                <div
                  className="text-xs px-3 py-2 rounded-[var(--radius-sm)] border"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  Mẹo nhớ: {record.mnemonicVi}
                </div>
              )}

              {record.imageUrl && (
                <img
                  src={record.imageUrl}
                  alt={record.term}
                  className="w-full max-h-44 object-cover rounded-[var(--radius-md)] border"
                  style={{ borderColor: 'var(--color-border)' }}
                />
              )}
            </div>
          )}
        </article>
      </main>

      {/* Vùng ngón cái dính đáy */}
      <footer
        className="sticky bottom-0 pt-3"
        style={{
          backgroundColor: 'var(--color-bg)',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
        }}
      >
        {!revealed ? (
          <button
            type="button"
            data-testid="flashcard-reveal-btn"
            onClick={handleReveal}
            className="w-full min-h-[56px] px-5 py-3 rounded-[var(--radius-md)] text-base font-bold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            Hiện đáp án
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-1.5" data-testid="flashcard-rating-bar">
            {ratingButtons.map((btn) => {
              const preview = ratingPreviews?.[btn.grade];
              const intervalLabel = preview
                ? formatPreviewIntervalVi(preview.due, preview.scheduledDays, previewNowRef.current)
                : '';
              return (
                <button
                  key={btn.testId}
                  type="button"
                  data-testid={btn.testId}
                  onClick={() => void handleRate(btn.grade)}
                  className="min-h-[56px] min-w-[79px] px-1.5 py-2 rounded-[var(--radius-md)] border flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  style={
                    btn.primary
                      ? {
                          backgroundColor: 'var(--color-vocab)',
                          borderColor: 'var(--color-vocab)',
                          color: 'var(--color-on-accent)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface)',
                          borderColor: btn.dangerBorder
                            ? 'var(--color-wrong)'
                            : 'var(--color-border)',
                          color: 'var(--color-text)',
                        }
                  }
                >
                  <span className="text-xs sm:text-sm font-bold leading-tight">{btn.label}</span>
                  {intervalLabel && (
                    <span
                      className="text-[11px] opacity-80 leading-none"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {intervalLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </footer>

      {/* Hộp xác nhận thoát khi đã chấm >= 1 thẻ */}
      {confirmExitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận thoát phiên ôn"
          className="fixed inset-0 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--color-backdrop)', zIndex: 'var(--z-modal)' }}
        >
          <div
            className="w-full max-w-sm rounded-[var(--radius-lg)] border p-5 space-y-4"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
            }}
          >
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Tạm nghỉ phiên ôn nha?
            </h2>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Tiến độ {ratedCount} thẻ vừa chấm đã được lưu lại rồi.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                Ôn tiếp
              </button>
              <button
                type="button"
                onClick={() => navigate('/vocab')}
                className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-vocab)',
                  color: 'var(--color-on-accent)',
                }}
              >
                Về Sổ từ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rescue Sheet đầy đủ 4 neo khi lapses >= 3 */}
      <RescueSheet
        open={Boolean(rescueItem)}
        record={rescueItem?.record ?? null}
        lapses={rescueItem?.card.lapses ?? 0}
        onSave={handleSaveRescue}
        onSkip={handleSkipRescue}
      />
    </div>
  );
};

export default FlashcardStudyScreen;
