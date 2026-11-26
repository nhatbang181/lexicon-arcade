import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  XCircle,
} from 'lucide-react';
import { playSfx } from '../../core/audio/sfx';
import { haptic } from '../../design/fx';
import { Button, Card, EmptyState, Pill, Skeleton } from '../../design/components';
import { HarvestSheet, type HarvestCandidate } from '../_shared/HarvestSheet';
import { loadV2PrecisionDuels, loadV2RegisterTriples } from './loader';
import {
  REGISTER_TIERS,
  assignRegisterSlot,
  clearRegisterSlot,
  createPrecisionDuelSession,
  createRegisterSliderSession,
  nextDuelRound,
  nextRegisterRound,
  selectDuelReason,
  selectDuelWord,
  submitRegisterRound,
  type PrecisionDuelItem,
  type PrecisionDuelSession,
  type RegisterSliderSession,
  type RegisterTier,
  type RegisterTripleItem,
} from './submodesEngine';

const REASON_TYPE_LABEL_VI: Record<PrecisionDuelItem['reasonType'], string> = {
  nuance: 'Sắc thái nghĩa',
  collocation: 'Kết hợp từ C1',
  grammar_pos: 'Từ loại & ngữ pháp',
  preposition: 'Giới từ đi kèm',
};

export interface V2SubmodesPanelProps {
  submode: 'duel' | 'register';
  isExam?: boolean;
  onBackToForge: () => void;
}

export const V2SubmodesPanel: React.FC<V2SubmodesPanelProps> = ({
  submode,
  isExam = false,
  onBackToForge,
}) => {
  const [loading, setLoading] = useState(true);
  const [duelPool, setDuelPool] = useState<PrecisionDuelItem[]>([]);
  const [regPool, setRegPool] = useState<RegisterTripleItem[]>([]);
  const [duelSession, setDuelSession] = useState<PrecisionDuelSession | null>(null);
  const [regSession, setRegSession] = useState<RegisterSliderSession | null>(null);
  const [activeRegChip, setActiveRegChip] = useState<string | null>(null);
  const [harvestOpen, setHarvestOpen] = useState(false);
  const [harvestCount, setHarvestCount] = useState<number>(0);

  const startFreshDuel = useCallback((pool: readonly PrecisionDuelItem[]) => {
    if (pool.length === 0) return;
    setDuelSession(createPrecisionDuelSession(pool, { seed: `duel:${Date.now()}` }));
    setHarvestCount(0);
  }, []);

  const startFreshRegister = useCallback((pool: readonly RegisterTripleItem[]) => {
    if (pool.length === 0) return;
    setRegSession(createRegisterSliderSession(pool, { seed: `reg:${Date.now()}` }));
    setActiveRegChip(null);
    setHarvestCount(0);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      if (submode === 'duel') {
        const items = duelPool.length > 0 ? duelPool : await loadV2PrecisionDuels();
        if (!active) return;
        setDuelPool(items);
        if (!duelSession && items.length > 0) {
          startFreshDuel(items);
        }
      } else {
        const items = regPool.length > 0 ? regPool : await loadV2RegisterTriples();
        if (!active) return;
        setRegPool(items);
        if (!regSession && items.length > 0) {
          startFreshRegister(items);
        }
      }
      if (active) setLoading(false);
    }
    void loadData();
    return () => {
      active = false;
    };
  }, [submode, duelPool, regPool, duelSession, regSession, startFreshDuel, startFreshRegister]);

  const duelHarvestCandidates = useMemo<HarvestCandidate[]>(() => {
    if (!duelSession) return [];
    return duelSession.items.map((item) => ({
      id: `col:duel_${item.id.replace(/[^a-z0-9]+/gi, '_')}`,
      front: item.options.join(' vs '),
      back: item.correctAnswer,
      noteVi: item.reasonVi,
      kind: 'collocation',
      contextHint: item.fullSentence,
      source: 'v2_precision_duel',
    }));
  }, [duelSession]);

  const registerHarvestCandidates = useMemo<HarvestCandidate[]>(() => {
    if (!regSession) return [];
    return regSession.rounds.map((r) => ({
      id: `para:reg_${r.item.id.replace(/[^a-z0-9]+/gi, '_')}`,
      front: `${r.item.informal} → ${r.item.neutral}`,
      back: r.item.academic,
      noteVi: r.item.tipVi || `Nâng bậc trang trọng cho "${r.item.conceptVi}" (${r.item.bandGain}).`,
      kind: 'paraphrase',
      contextHint: r.item.exampleAcademic,
      source: 'v2_register_slider',
    }));
  }, [regSession]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // MODE A: PRECISION DUEL (Đấu Cặp Tinh Vi)
  // -------------------------------------------------------------------------
  if (submode === 'duel') {
    if (!duelSession || duelPool.length === 0) {
      return (
        <EmptyState
          title="Chưa có dữ liệu Đấu Cặp Tinh Vi"
          description="Không tải được gói từ gần nghĩa cho chế độ này."
          action={
            <Button variant="primary" skill="vocab" onClick={onBackToForge}>
              Về Lò rèn Collocation
            </Button>
          }
        />
      );
    }

    if (duelSession.stage === 'recap') {
      const total = Math.max(1, duelSession.items.length);
      const perfectPct = Math.round((duelSession.perfectCount / total) * 100);
      return (
        <Card padding="lg" skillAccent="vocab" className="space-y-4" data-testid="v2-duel-recap">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Pill tone="vocab" icon={<Scale className="w-3.5 h-3.5" />}>
              Tổng kết Đấu Cặp Tinh Vi
            </Pill>
            <Pill tone="correct">{duelSession.points} điểm ván</Pill>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div
              className="rounded-[var(--radius-md)] border p-3"
              style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
            >
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>Chuẩn cả 2 bước</div>
              <div className="font-display text-2xl font-extrabold tabular-nums" style={{ color: 'var(--color-correct)' }}>
                {duelSession.perfectCount}/{total}
              </div>
            </div>
            <div
              className="rounded-[var(--radius-md)] border p-3"
              style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
            >
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>Gần đúng</div>
              <div className="font-display text-2xl font-extrabold tabular-nums" style={{ color: 'var(--color-partial)' }}>
                {duelSession.partialCount}
              </div>
            </div>
            <div
              className="rounded-[var(--radius-md)] border p-3"
              style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
            >
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>Độ tinh tường</div>
              <div className="font-display text-2xl font-extrabold tabular-nums" style={{ color: 'var(--color-vocab)' }}>
                {perfectPct}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <Button
              variant="secondary"
              leftIcon={<Sprout className="w-4 h-4" />}
              onClick={() => setHarvestOpen(true)}
              data-testid="v2-duel-harvest-btn"
            >
              {harvestCount > 0 ? `Đã lưu ${harvestCount} hạt giống` : 'Thu hoạch ≤ 5 cụm hay'}
            </Button>
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <Button variant="secondary" onClick={onBackToForge}>
                Về Lò rèn
              </Button>
              <Button
                variant="primary"
                skill="vocab"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={() => startFreshDuel(duelPool)}
              >
                Đấu lượt mới
              </Button>
            </div>
          </div>

          <HarvestSheet
            open={harvestOpen}
            onClose={() => setHarvestOpen(false)}
            candidates={duelHarvestCandidates}
            defaultSource="v2_precision_duel"
            title="Thu hoạch cặp từ tinh vi"
            onHarvested={(count) => setHarvestCount(count)}
          />
        </Card>
      );
    }

    const item = duelSession.items[duelSession.currentIndex];
    if (!item) return null;

    const parts = item.prompt.split('___');
    const filledWord = duelSession.selectedWord ?? '______';
    const isFeedback = duelSession.step === 'feedback';

    return (
      <div className="space-y-3" data-testid="v2-precision-duel">
        <div
          className="rounded-[var(--radius-md)] border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="vocab" icon={<Scale className="w-3.5 h-3.5" />}>
              Đấu Cặp Tinh Vi
            </Pill>
            <span
              className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-[var(--radius-sm)] border"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {duelSession.currentIndex + 1}/{duelSession.items.length}
            </span>
            <Pill tone="info">{item.cefr}</Pill>
            <Pill tone="neutral">{REASON_TYPE_LABEL_VI[item.reasonType]}</Pill>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
            {duelSession.combo >= 2 && (
              <Pill tone="writing" icon={<Flame className="w-3.5 h-3.5" />}>
                x{duelSession.combo}
              </Pill>
            )}
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-correct)' }}>
              {duelSession.points} điểm
            </span>
          </div>
        </div>

        <Card padding="lg" skillAccent="vocab" className="space-y-4">
          {/* Câu học thuật khuyết 1 từ */}
          <div
            className="rounded-[var(--radius-md)] border p-4 space-y-2"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
              {duelSession.step === 'pick_word'
                ? 'Bước 1/2 · Chọn từ chính xác nhất cho ngữ cảnh'
                : duelSession.step === 'pick_reason'
                ? 'Bước 2/2 · Chọn đúng lý do sắc thái / giới từ để ăn trọn điểm'
                : 'Kết quả đối chiếu'}
            </div>
            <p className="reading-prose text-lg sm:text-xl leading-relaxed" style={{ color: 'var(--color-text)' }}>
              {parts[0]}
              <span
                className="inline-block px-2 py-0.5 mx-1 rounded-[var(--radius-sm)] border-2 font-bold"
                style={{
                  borderColor: isFeedback
                    ? duelSession.lastResult?.wordCorrect
                      ? 'var(--color-correct)'
                      : 'var(--color-wrong)'
                    : duelSession.selectedWord
                    ? 'var(--color-vocab)'
                    : 'var(--color-writing)',
                  backgroundColor: duelSession.selectedWord
                    ? 'color-mix(in srgb, var(--color-vocab) 16%, transparent)'
                    : 'color-mix(in srgb, var(--color-writing) 14%, transparent)',
                  color: 'var(--color-text)',
                }}
              >
                {isFeedback ? item.correctAnswer : filledWord}
              </span>
              {parts.slice(1).join('___')}
            </p>
          </div>

          {/* Bước 1: Chọn từ gần nghĩa */}
          <div className="space-y-2">
            <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              1. Chọn từ điền vào chỗ trống:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {item.options.map((opt) => {
                const isSelected = duelSession.selectedWord === opt;
                const isRight = opt === item.correctAnswer;
                const borderColor = isFeedback
                  ? isRight
                    ? 'var(--color-correct)'
                    : isSelected
                    ? 'var(--color-wrong)'
                    : 'var(--color-border)'
                  : isSelected
                  ? 'var(--color-vocab)'
                  : 'var(--color-border)';
                const bgColor = isFeedback
                  ? isRight
                    ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface-2))'
                    : isSelected
                    ? 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface-2))'
                    : 'var(--color-surface-2)'
                  : isSelected
                  ? 'color-mix(in srgb, var(--color-vocab) 18%, var(--color-surface-2))'
                  : 'var(--color-surface-2)';

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isFeedback}
                    data-testid={`duel-word-${opt}`}
                    onClick={() => {
                      playSfx('tap', { examMode: isExam });
                      haptic('tap', { examMode: isExam });
                      setDuelSession((prev) => (prev ? selectDuelWord(prev, opt) : prev));
                    }}
                    className="min-h-[48px] px-3 py-2.5 rounded-[var(--radius-md)] border-2 font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:cursor-default text-center break-words"
                    style={{ backgroundColor: bgColor, borderColor, color: 'var(--color-text)' }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bước 2: Chọn đúng lý do sắc thái / giới từ */}
          {(duelSession.step === 'pick_reason' || isFeedback) && (
            <div className="space-y-2 pt-1 border-t" style={{ borderColor: 'var(--color-border)' }}>
              <div className="text-xs font-semibold" style={{ color: 'var(--color-vocab)' }}>
                2. Vì sao chọn “{duelSession.selectedWord}”? (Đúng cả 2 bước mới đạt điểm tối đa)
              </div>
              <div className="grid grid-cols-1 gap-2">
                {item.reasonOptions.map((ro) => {
                  const isSelected = duelSession.selectedReasonId === ro.id;
                  const isCorrectReason = ro.id === item.correctReasonId;
                  const borderColor = isFeedback
                    ? isCorrectReason
                      ? 'var(--color-correct)'
                      : isSelected
                      ? 'var(--color-wrong)'
                      : 'var(--color-border)'
                    : 'var(--color-border)';
                  const bgColor = isFeedback
                    ? isCorrectReason
                      ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface-2))'
                      : isSelected
                      ? 'color-mix(in srgb, var(--color-wrong) 12%, var(--color-surface-2))'
                      : 'var(--color-surface-2)'
                    : 'var(--color-surface-2)';

                  return (
                    <button
                      key={ro.id}
                      type="button"
                      disabled={isFeedback}
                      data-testid={`duel-reason-${ro.id}`}
                      onClick={() => {
                        setDuelSession((prev) => {
                          if (!prev) return prev;
                          const next = selectDuelReason(prev, ro.id);
                          const outcome = next.lastResult?.outcome;
                          if (outcome === 'perfect') {
                            playSfx('correct', { examMode: isExam });
                            haptic('correct', { examMode: isExam });
                          } else if (outcome === 'partial') {
                            playSfx('highlight', { examMode: isExam });
                            haptic('tap', { examMode: isExam });
                          } else {
                            playSfx('wrong', { examMode: isExam });
                            haptic('wrong', { examMode: isExam });
                          }
                          return next;
                        });
                      }}
                      className="min-h-[48px] w-full text-left px-3.5 py-2.5 rounded-[var(--radius-md)] border text-xs sm:text-sm leading-relaxed transition-colors cursor-pointer disabled:cursor-default"
                      style={{ backgroundColor: bgColor, borderColor, color: 'var(--color-text)' }}
                    >
                      {ro.labelVi}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Phản hồi sau khi chốt Bước 2 */}
          {isFeedback && duelSession.lastResult && (
            <div
              role="region"
              aria-live="polite"
              data-testid="v2-duel-feedback"
              className="rounded-[var(--radius-md)] border-2 p-3.5 space-y-2"
              style={{
                backgroundColor:
                  duelSession.lastResult.outcome === 'perfect'
                    ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                    : duelSession.lastResult.outcome === 'partial'
                    ? 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface))'
                    : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface))',
                borderColor:
                  duelSession.lastResult.outcome === 'perfect'
                    ? 'var(--color-correct)'
                    : duelSession.lastResult.outcome === 'partial'
                    ? 'var(--color-partial)'
                    : 'var(--color-wrong)',
              }}
            >
              <div
                className="flex items-center gap-2 font-bold text-sm"
                style={{
                  color:
                    duelSession.lastResult.outcome === 'perfect'
                      ? 'var(--color-correct)'
                      : duelSession.lastResult.outcome === 'partial'
                      ? 'var(--color-partial)'
                      : 'var(--color-wrong)',
                }}
              >
                {duelSession.lastResult.outcome === 'perfect' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : duelSession.lastResult.outcome === 'partial' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{duelSession.lastResult.headlineVi}</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                {duelSession.lastResult.explanationVi}
              </p>
              <div className="flex justify-end pt-1">
                <Button
                  variant="primary"
                  skill="vocab"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    playSfx('flip', { examMode: isExam });
                    setDuelSession((prev) => (prev ? nextDuelRound(prev) : prev));
                  }}
                  data-testid="v2-duel-next-btn"
                >
                  {duelSession.currentIndex + 1 < duelSession.items.length
                    ? 'Câu tiếp theo'
                    : 'Xem tổng kết'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // MODE B: REGISTER SLIDER (Thang Trang Trọng)
  // -------------------------------------------------------------------------
  if (!regSession || regPool.length === 0) {
    return (
      <EmptyState
        title="Chưa có dữ liệu Thang Trang Trọng"
        description="Không tải được bộ 3 bậc diễn đạt cho chế độ này."
        action={
          <Button variant="primary" skill="vocab" onClick={onBackToForge}>
            Về Lò rèn Collocation
          </Button>
        }
      />
    );
  }

  if (regSession.stage === 'recap') {
    const total = Math.max(1, regSession.rounds.length);
    return (
      <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="v2-register-recap">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Pill tone="writing" icon={<SlidersHorizontal className="w-3.5 h-3.5" />}>
            Tổng kết Thang Trang Trọng
          </Pill>
          <Pill tone="correct">{regSession.points} điểm ván</Pill>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center">
          <div
            className="rounded-[var(--radius-md)] border p-3"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>Xếp chuẩn 3/3 bậc</div>
            <div className="font-display text-2xl font-extrabold tabular-nums" style={{ color: 'var(--color-correct)' }}>
              {regSession.perfectRounds}/{total}
            </div>
          </div>
          <div
            className="rounded-[var(--radius-md)] border p-3"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>Chuỗi chuẩn dài nhất</div>
            <div className="font-display text-2xl font-extrabold tabular-nums" style={{ color: 'var(--color-writing)' }}>
              {regSession.maxCombo}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <Button
            variant="secondary"
            leftIcon={<Sprout className="w-4 h-4" />}
            onClick={() => setHarvestOpen(true)}
            data-testid="v2-register-harvest-btn"
          >
            {harvestCount > 0 ? `Đã lưu ${harvestCount} hạt giống` : 'Thu hoạch ≤ 5 cụm C1'}
          </Button>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <Button variant="secondary" onClick={onBackToForge}>
              Về Lò rèn
            </Button>
            <Button
              variant="primary"
              skill="writing"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => startFreshRegister(regPool)}
            >
              Xếp thang mới
            </Button>
          </div>
        </div>

        <HarvestSheet
          open={harvestOpen}
          onClose={() => setHarvestOpen(false)}
          candidates={registerHarvestCandidates}
          defaultSource="v2_register_slider"
          title="Thu hoạch diễn đạt học thuật C1"
          onHarvested={(count) => setHarvestCount(count)}
        />
      </Card>
    );
  }

  const round = regSession.rounds[regSession.currentIndex];
  if (!round) return null;

  const assignedValues = new Set(
    Object.values(round.assigned).filter((v): v is string => v !== null),
  );
  const unassignedChips = round.shuffledPhrases.filter((p) => !assignedValues.has(p));
  const allPlaced = Boolean(round.assigned.informal && round.assigned.neutral && round.assigned.academic);

  const handleAssignToTier = (tier: RegisterTier, phrase: string) => {
    playSfx('tap', { examMode: isExam });
    haptic('tap', { examMode: isExam });
    setRegSession((prev) => (prev ? assignRegisterSlot(prev, tier, phrase) : prev));
    setActiveRegChip(null);
  };

  return (
    <div className="space-y-3" data-testid="v2-register-slider">
      <div
        className="rounded-[var(--radius-md)] border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="writing" icon={<SlidersHorizontal className="w-3.5 h-3.5" />}>
            Thang Trang Trọng
          </Pill>
          <span
            className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-[var(--radius-sm)] border"
            style={{
              fontFamily: 'var(--font-mono)',
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            {regSession.currentIndex + 1}/{regSession.rounds.length}
          </span>
          <Pill tone="vocab">{round.item.bandGain}</Pill>
        </div>
        <span
          className="text-xs font-bold tabular-nums"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-correct)' }}
        >
          {regSession.points} điểm
        </span>
      </div>

      <Card padding="lg" skillAccent="writing" className="space-y-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
            Xếp 3 cách diễn đạt vào đúng bậc trang trọng
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold" style={{ color: 'var(--color-text)' }}>
            Nghĩa: “{round.item.conceptVi}”{' '}
            <span className="text-sm font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              ({round.item.pos}.)
            </span>
          </h2>
        </div>

        {/* Kho thẻ cụm từ để chạm hoặc kéo thả */}
        {!regSession.answered && (
          <div className="space-y-1.5">
            <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Chạm 1 cụm bên dưới rồi chạm bậc tương ứng (hoặc kéo thả trên máy tính):
            </div>
            <div className="flex flex-wrap gap-2">
              {unassignedChips.length === 0 ? (
                <span className="text-xs font-medium" style={{ color: 'var(--color-correct)' }}>
                  Đã xếp đủ 3 cụm — bấm Kiểm tra hoặc chạm vào bậc để đổi vị trí.
                </span>
              ) : (
                unassignedChips.map((phrase) => {
                  const isPicked = activeRegChip === phrase;
                  return (
                    <button
                      key={phrase}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', phrase);
                        setActiveRegChip(phrase);
                      }}
                      onClick={() => {
                        playSfx('tap', { examMode: isExam });
                        setActiveRegChip(isPicked ? null : phrase);
                      }}
                      data-testid={`reg-chip-${phrase}`}
                      className="min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border-2 font-bold text-sm cursor-grab active:cursor-grabbing transition-colors"
                      style={{
                        backgroundColor: isPicked
                          ? 'color-mix(in srgb, var(--color-writing) 20%, var(--color-surface-2))'
                          : 'var(--color-surface-2)',
                        borderColor: isPicked ? 'var(--color-writing)' : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {phrase}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 3 bậc thang: Đời thường -> Trung tính -> Học thuật C1 */}
        <div className="space-y-2.5">
          {REGISTER_TIERS.map((tier) => {
            const placed = round.assigned[tier.id];
            const isSlotRight = regSession.lastResult?.slotCorrectness[tier.id];
            const correctPhrase = round.item[tier.id];
            const borderColor = regSession.answered
              ? isSlotRight
                ? 'var(--color-correct)'
                : 'var(--color-wrong)'
              : activeRegChip
              ? 'var(--color-writing)'
              : placed
              ? 'var(--color-vocab)'
              : 'var(--color-border)';

            return (
              <div
                key={tier.id}
                onDragOver={(e) => {
                  if (!regSession.answered) e.preventDefault();
                }}
                onDrop={(e) => {
                  if (regSession.answered) return;
                  e.preventDefault();
                  const phrase = e.dataTransfer.getData('text/plain') || activeRegChip;
                  if (phrase) handleAssignToTier(tier.id, phrase);
                }}
                onClick={() => {
                  if (regSession.answered) return;
                  if (activeRegChip) {
                    handleAssignToTier(tier.id, activeRegChip);
                  } else if (placed) {
                    playSfx('tap', { examMode: isExam });
                    setRegSession((prev) => (prev ? clearRegisterSlot(prev, tier.id) : prev));
                  } else if (unassignedChips.length === 1) {
                    handleAssignToTier(tier.id, unassignedChips[0]);
                  }
                }}
                role="button"
                tabIndex={regSession.answered ? -1 : 0}
                onKeyDown={(e) => {
                  if (regSession.answered) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (activeRegChip) handleAssignToTier(tier.id, activeRegChip);
                    else if (placed) setRegSession((prev) => (prev ? clearRegisterSlot(prev, tier.id) : prev));
                  }
                }}
                data-testid={`reg-slot-${tier.id}`}
                className="min-h-[56px] rounded-[var(--radius-md)] border-2 p-3 flex flex-wrap items-center justify-between gap-2 transition-colors cursor-pointer"
                style={{
                  backgroundColor: regSession.answered
                    ? isSlotRight
                      ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                      : 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor,
                  borderStyle: placed || regSession.answered ? 'solid' : 'dashed',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                    Bậc {tier.stepNum} · {tier.labelVi}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    {tier.contextVi}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {placed ? (
                    <span
                      className="px-3 py-1.5 rounded-[var(--radius-sm)] font-bold text-sm"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: regSession.answered
                          ? isSlotRight
                            ? 'var(--color-correct)'
                            : 'var(--color-wrong)'
                          : 'var(--color-vocab)',
                      }}
                    >
                      {placed}
                    </span>
                  ) : (
                    <span className="text-xs italic" style={{ color: 'var(--color-text-faint)' }}>
                      {activeRegChip ? `Thả “${activeRegChip}” vào đây` : 'Chạm để đặt cụm'}
                    </span>
                  )}

                  {regSession.answered && !isSlotRight && (
                    <span className="text-xs font-bold" style={{ color: 'var(--color-correct)' }}>
                      → {correctPhrase}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!regSession.answered ? (
          <div className="flex justify-end pt-1">
            <Button
              variant="primary"
              skill="writing"
              disabled={!allPlaced}
              onClick={() => {
                setRegSession((prev) => {
                  if (!prev) return prev;
                  const next = submitRegisterRound(prev);
                  if (next.lastResult?.allCorrect) {
                    playSfx('correct', { examMode: isExam });
                    haptic('correct', { examMode: isExam });
                  } else {
                    playSfx('wrong', { examMode: isExam });
                    haptic('wrong', { examMode: isExam });
                  }
                  return next;
                });
              }}
              data-testid="v2-register-submit-btn"
            >
              Kiểm tra 3 bậc
            </Button>
          </div>
        ) : (
          regSession.lastResult && (
            <div
              role="region"
              aria-live="polite"
              data-testid="v2-register-feedback"
              className="rounded-[var(--radius-md)] border-2 p-3.5 space-y-2"
              style={{
                backgroundColor: regSession.lastResult.allCorrect
                  ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface))'
                  : 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface))',
                borderColor: regSession.lastResult.allCorrect
                  ? 'var(--color-correct)'
                  : 'var(--color-partial)',
              }}
            >
              <div
                className="flex items-center gap-2 font-bold text-sm"
                style={{
                  color: regSession.lastResult.allCorrect
                    ? 'var(--color-correct)'
                    : 'var(--color-partial)',
                }}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{regSession.lastResult.headlineVi}</span>
              </div>
              {round.item.tipVi && (
                <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text)' }}>
                  {round.item.tipVi}
                </p>
              )}
              {(round.item.exampleInformal || round.item.exampleAcademic) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                  {round.item.exampleInformal && (
                    <div
                      className="rounded-[var(--radius-sm)] border p-2.5"
                      style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
                    >
                      <div className="font-bold mb-0.5" style={{ color: 'var(--color-text-dim)' }}>
                        Đời thường (Speaking P1)
                      </div>
                      <p className="italic" style={{ color: 'var(--color-text)' }}>
                        “{round.item.exampleInformal}”
                      </p>
                    </div>
                  )}
                  {round.item.exampleAcademic && (
                    <div
                      className="rounded-[var(--radius-sm)] border p-2.5"
                      style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-correct)' }}
                    >
                      <div className="font-bold mb-0.5" style={{ color: 'var(--color-correct)' }}>
                        Học thuật C1 (Writing Task 2)
                      </div>
                      <p className="italic" style={{ color: 'var(--color-text)' }}>
                        “{round.item.exampleAcademic}”
                      </p>
                    </div>
                  )}
                </div>
              )}
              <div className="flex justify-end pt-1">
                <Button
                  variant="primary"
                  skill="writing"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    playSfx('flip', { examMode: isExam });
                    setActiveRegChip(null);
                    setRegSession((prev) => (prev ? nextRegisterRound(prev) : prev));
                  }}
                  data-testid="v2-register-next-btn"
                >
                  {regSession.currentIndex + 1 < regSession.rounds.length
                    ? 'Bộ tiếp theo'
                    : 'Xem tổng kết'}
                </Button>
              </div>
            </div>
          )
        )}
      </Card>
    </div>
  );
};
