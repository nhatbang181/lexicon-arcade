import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Home, Sparkles, AlertCircle, ArrowRight, FastForward } from 'lucide-react';
import { motion } from 'motion/react';
import { Card } from './Card';
import { Button } from './Button';
import { Pill } from './Pill';
import { Mascot } from './Mascot';
import type { MascotState } from '../../content/mascotLines';
import { dur, spring } from '../motion';
import { useFxTier } from '../fx/fxTier';
import { juice } from '../juice';
import { evaluateSessionRank, type JudgementCounts } from '../../core/gamification/rank';
import { computeSessionTarget, type SessionScoreState } from '../../core/gamification/sessionScore';
import { DEFAULT_VOICE } from '../../skins/_contract/defaults';
import type { Rank } from '../../skins/_contract/types';
import { CHARM_BY_ID } from '../../games/_shared/charms/catalog';
import type { TriggeredCharmBonus } from '../../games/_shared/charms/engine';

const LazyMilestoneRituals = React.lazy(() =>
  import('../../games/_shared/charms/MilestoneRituals').then((m) => ({
    default: m.MilestoneRituals,
  })),
);

export interface RecapMistakeItem {
  id: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  note?: string;
}

export interface RecapNextTask {
  taskId?: string;
  gameId?: string;
  title: string;
  path?: string;
}

export interface RecapScreenProps {
  scoreLabel: string; // e.g. '8/10' or '7.5'
  xpEarned: number;
  winStatement: string;
  /** Bỏ mặc định giả (A5): chỉ hiển thị khi có số liệu thật từ phiên. */
  accuracyPercent?: number;
  durationSec?: number;
  /** Thống kê lý do đếm điểm kiểu Balatro (03-ANIMATION §3 dòng 16). */
  correctCount?: number;
  baseXp?: number;
  /** Nhãn tuỳ chỉnh cho phần XP gốc (vd W1: "Hoàn thành bài viết (50 XP)" thay vì "Đúng 1 câu"). */
  baseSummaryLabel?: string;
  comboMultiplier?: number;
  /** Nhãn thưởng cộng thêm ngoài base × combo (vd "+50 Boss · +20 phiên") để phép tính minh bạch. */
  bonusLabel?: string;
  /** Danh sách Bùa đã kích hoạt thưởng XP trong phiên (tự ẩn ở Exam mode). */
  charmBonuses?: readonly TriggeredCharmBonus[];
  mistakes?: RecapMistakeItem[];
  onRetryMistakes?: () => void;
  /** F5 (HANDOFF T1-B #4): nhiệm vụ tiếp theo từ Hôm nay. */
  nextTask?: RecapNextTask | null;
  onNextTask?: () => void;
  onGoToday: () => void;
  mascotState?: MascotState;
  /** Câu thoại riêng của Lexi trên màn Recap (tránh lặp câu mở đầu màn Hôm nay). */
  mascotSay?: string;
  examMode?: boolean;
  /** Tự bắn hiệu ứng chúc mừng 1 lần khi độ chính xác >= 80% (mặc định true). */
  autoCelebrate?: boolean;
  /** Điểm phiên trình diễn kiểu chip × mult (chỉ trình diễn, không ghi SRS/XP — INV-SK-05). */
  sessionScore?: number | SessionScoreState;
  /** Mục tiêu điểm phiên trình diễn (tuỳ chọn). */
  sessionTarget?: number;
  /** Phân bố judgement để tính Rank cuối phiên (>= 5 câu, chỉ trình diễn). */
  judgementCounts?: JudgementCounts;
  /** Xếp hạng cuối phiên truyền thẳng (nếu đã tính trước). */
  rank?: Rank | null;
  className?: string;
}

function resolveMascotState(accuracyPercent?: number, explicit?: MascotState): MascotState {
  if (explicit) return explicit;
  if (typeof accuracyPercent !== 'number') return 'vui';
  if (accuracyPercent >= 85) return 'an-mung';
  if (accuracyPercent >= 70) return 'vui';
  if (accuracyPercent < 50) return 'dong-vien';
  return 'co-vu';
}

export const RecapScreen: React.FC<RecapScreenProps> = ({
  scoreLabel,
  xpEarned,
  winStatement,
  accuracyPercent,
  durationSec,
  correctCount,
  baseXp,
  baseSummaryLabel,
  comboMultiplier,
  bonusLabel,
  charmBonuses,
  mistakes = [],
  onRetryMistakes,
  nextTask,
  onNextTask,
  onGoToday,
  mascotState,
  mascotSay,
  examMode = false,
  autoCelebrate = true,
  sessionScore,
  sessionTarget,
  judgementCounts,
  rank,
  className = '',
}) => {
  const fx = useFxTier({ examMode });
  const shouldAnimateTally = !examMode && fx.allowE1Slide && xpEarned > 0;
  const [displayXp, setDisplayXp] = useState<number>(shouldAnimateTally ? 0 : xpEarned);
  const [tallyDone, setTallyDone] = useState<boolean>(!shouldAnimateTally);
  const celebratedRef = useRef(false);

  const sessionState = typeof sessionScore === 'object' && sessionScore !== null ? sessionScore : null;
  const resolvedSessionPoints = examMode
    ? 0
    : typeof sessionScore === 'number'
      ? Math.max(0, Math.round(sessionScore))
      : sessionState?.totalScore ?? 0;
  const resolvedSessionTarget = examMode
    ? 0
    : typeof sessionTarget === 'number'
      ? Math.max(0, Math.round(sessionTarget))
      : sessionState
        ? sessionState.target || computeSessionTarget(sessionState.totalQuestions)
        : 0;
  const resolvedRank: Rank | null = examMode
    ? null
    : rank !== undefined
      ? rank
      : judgementCounts
        ? evaluateSessionRank(judgementCounts).rank
        : sessionState
          ? evaluateSessionRank(sessionState.counts).rank
          : null;

  const skipTally = useCallback(() => {
    setDisplayXp(xpEarned);
    setTallyDone(true);
  }, [xpEarned]);

  // Đếm điểm kiểu Balatro (≤ 1,1 s, có thể tua nhanh bằng nút hoặc Enter)
  useEffect(() => {
    if (!shouldAnimateTally) {
      setDisplayXp(xpEarned);
      setTallyDone(true);
      if (!examMode) {
        juice('session.end');
      }
      return;
    }
    setDisplayXp(0);
    setTallyDone(false);

    const totalMs = Math.min(1100, Math.max(450, xpEarned * 14));
    const start = performance.now();
    let lastTickStep = -1;
    let rafId = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / totalMs);
      const eased = 1 - (1 - t) * (1 - t);
      const val = Math.round(xpEarned * eased);
      setDisplayXp(val);

      const step = Math.floor(t * 6);
      if (step > lastTickStep && step < 6) {
        lastTickStep = step;
        juice('score.tick', { magnitude: t });
      }

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        setDisplayXp(xpEarned);
        setTallyDone(true);
        juice('session.end');
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [xpEarned, shouldAnimateTally, examMode]);

  // Chúc mừng 1 lần khi độ chính xác ≥ 80% hoặc có Rank phiên và không ở Exam
  useEffect(() => {
    if (!autoCelebrate || celebratedRef.current || examMode) return;
    if (resolvedRank) {
      celebratedRef.current = true;
      juice('session.rank', { rank: resolvedRank });
      return;
    }
    if (typeof accuracyPercent === 'number' && accuracyPercent >= 80 && fx.allowE3) {
      celebratedRef.current = true;
      juice('session.end');
    }
  }, [autoCelebrate, accuracyPercent, examMode, fx.allowE3, resolvedRank]);

  const hasNextTask = Boolean(nextTask && onNextTask);
  const triggerPrimary = useCallback(() => {
    if (!tallyDone) {
      skipTally();
      return;
    }
    if (hasNextTask && onNextTask) {
      onNextTask();
    } else {
      onGoToday();
    }
  }, [tallyDone, skipTally, hasNextTask, onNextTask, onGoToday]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
        return;
      }
      e.preventDefault();
      triggerPrimary();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerPrimary]);

  const resolvedMascot = resolveMascotState(accuracyPercent, mascotState);
  const resolvedBaseXp = baseXp ?? (comboMultiplier && comboMultiplier > 1 ? Math.round(xpEarned / comboMultiplier) : xpEarned);
  const activeCharmBonuses = examMode ? [] : (charmBonuses ?? []).filter((c) => c.bonusXp > 0);
  const totalCharmXp = activeCharmBonuses.reduce((sum, c) => sum + c.bonusXp, 0);
  const showBreakdown =
    !examMode &&
    xpEarned > 0 &&
    (Boolean(baseSummaryLabel) ||
      correctCount !== undefined ||
      totalCharmXp > 0 ||
      (comboMultiplier !== undefined && comboMultiplier > 1));
  const baseUrl = import.meta.env.BASE_URL;

  return (
    <div data-mascot-ok="true" className={`max-w-2xl mx-auto space-y-4 ${className}`}>
      {/* Nghi thức lên cấp & mở khoá huy hiệu mới (≥ 3 kênh, tự ẩn ở Exam mode) */}
      {!examMode && (
        <Suspense fallback={null}>
          <LazyMilestoneRituals examMode={examMode} baselineWhenMissing="fresh" triggerKey={xpEarned} />
        </Suspense>
      )}

      <Card data-ui="result" padding="lg" className="space-y-6">
        {!examMode && (resolvedRank || resolvedSessionPoints > 0) && (
          <div
            data-testid="recap-rank-strip"
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-md)] border"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            {resolvedRank && (
              <div className="flex items-center gap-3">
                <span
                  data-testid="recap-rank-badge"
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-[var(--radius-sm)] border font-display text-xl font-extrabold tabular-nums"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-brand) 16%, var(--color-surface))',
                    borderColor: 'var(--color-brand)',
                    color: 'var(--color-brand)',
                  }}
                >
                  {resolvedRank}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                    Hạng phiên này
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    {DEFAULT_VOICE.rankLabel[resolvedRank]}
                  </div>
                </div>
              </div>
            )}
            {resolvedSessionPoints > 0 && (
              <div className="text-right tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                  Điểm phiên
                </div>
                <div className="text-base font-extrabold" style={{ color: 'var(--color-text)' }}>
                  {resolvedSessionPoints.toLocaleString('vi-VN')}
                  {resolvedSessionTarget > 0 && (
                    <span className="text-xs font-medium ml-1" style={{ color: 'var(--color-text-dim)' }}>
                      / {resolvedSessionTarget.toLocaleString('vi-VN')}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="space-y-2.5 min-w-0">
            <Pill tone="correct" icon={<Sparkles className="w-3.5 h-3.5" />}>
              {examMode ? 'Hoàn thành bài thi' : 'Hoàn thành phiên luyện'}
            </Pill>

            <motion.div
              initial={fx.allowE1Slide ? { opacity: 0, y: -10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={fx.allowE1Slide ? spring.bouncy : { duration: dur.fast }}
              className="flex flex-wrap items-baseline gap-3"
            >
              <span
                className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums"
                style={{ color: 'var(--color-text)' }}
              >
                {scoreLabel}
              </span>
              {!examMode && (
                <span
                  data-testid="recap-xp-counter"
                  className="text-lg font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-correct)' }}
                >
                  +{displayXp.toLocaleString('vi-VN')} XP
                </span>
              )}
              {!tallyDone && (
                <button
                  type="button"
                  onClick={skipTally}
                  className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs font-medium rounded-[var(--radius-sm)] border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                >
                  <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tua nhanh</span>
                </button>
              )}
            </motion.div>

            {/* Lý do đếm điểm kiểu Balatro */}
            {showBreakdown && (
              <div
                className="flex flex-wrap items-center gap-1.5 text-xs font-medium tabular-nums"
                style={{ color: 'var(--color-text-dim)' }}
              >
                {baseSummaryLabel ? (
                  <span>{baseSummaryLabel}</span>
                ) : correctCount !== undefined ? (
                  <span>
                    Đúng {correctCount} câu
                    {baseXp !== undefined && baseXp > 0 ? ` (${baseXp} XP)` : ''}
                  </span>
                ) : (
                  <span>Gốc +{resolvedBaseXp} XP</span>
                )}
                {comboMultiplier !== undefined && comboMultiplier > 1 && (
                  <>
                    <span aria-hidden="true">×</span>
                    <span style={{ color: 'var(--color-writing)' }}>
                      Thưởng chuỗi ×{comboMultiplier.toFixed(1)}
                    </span>
                  </>
                )}
                {bonusLabel && (
                  <>
                    <span aria-hidden="true">+</span>
                    <span style={{ color: 'var(--color-info)' }}>{bonusLabel}</span>
                  </>
                )}
                {totalCharmXp > 0 && (
                  <>
                    <span aria-hidden="true">+</span>
                    <span style={{ color: 'var(--color-partial)' }}>
                      {totalCharmXp} XP Bùa
                    </span>
                  </>
                )}
                <span aria-hidden="true">=</span>
                <strong style={{ color: 'var(--color-correct)' }}>+{xpEarned} XP</strong>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {typeof accuracyPercent === 'number' && (
              <div
                className="px-4 py-2.5 rounded-[var(--radius-md)] border text-center min-w-24"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Chính xác
                </div>
                <div
                  className="text-lg font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
                >
                  {Math.round(accuracyPercent)}%
                </div>
              </div>
            )}

            {typeof durationSec === 'number' && (
              <div
                className="px-4 py-2.5 rounded-[var(--radius-md)] border text-center min-w-24"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Thời gian
                </div>
                <div
                  className="text-lg font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
                >
                  {Math.floor(durationSec / 60)}p {durationSec % 60}s
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Nhân vật Lexi trong khung data-mascot-ok (ẩn khi Exam) */}
        {!examMode && (
          <Mascot
            state={resolvedMascot}
            say={
              mascotSay ??
              (typeof accuracyPercent === 'number'
                ? accuracyPercent >= 85
                  ? `Xuất sắc! ${Math.round(accuracyPercent)}% lượt đầu (+${xpEarned} XP)!`
                  : accuracyPercent >= 50
                    ? `Xong phiên ${Math.round(accuracyPercent)}% lượt đầu (+${xpEarned} XP), giữ đà nhé!`
                    : `Đã xong phiên (+${xpEarned} XP) — ôn lại câu sai là bật lên ngay!`
                : `Hoàn thành phiên luyện (+${xpEarned} XP)!`)
            }
            context={{ accuracyPct: accuracyPercent }}
            size={88}
            examMode={examMode}
          />
        )}

        {/* Thưởng từ Hệ Bùa Học Tập (tự ẩn ở Exam mode hoặc khi không có Bùa kích hoạt) */}
        {activeCharmBonuses.length > 0 && (
          <div
            data-testid="recap-charms-bonus"
            className="p-3.5 rounded-[var(--radius-md)] border space-y-2"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 10%, var(--color-surface-2))',
              borderColor: 'color-mix(in srgb, var(--color-partial) 45%, var(--color-border))',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span style={{ color: 'var(--color-partial)' }}>
                Thưởng Bùa Học Tập
              </span>
              <span
                className="tabular-nums"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-correct)' }}
              >
                +{totalCharmXp} XP
              </span>
            </div>
            <div className="space-y-1.5">
              {activeCharmBonuses.map((cb) => {
                const def = CHARM_BY_ID[cb.charmId];
                return (
                  <div
                    key={cb.charmId}
                    data-testid={`recap-charm-${cb.charmId}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={`${baseUrl}${def.iconPath}`}
                        alt=""
                        width={22}
                        height={22}
                        loading="eager"
                        decoding="async"
                        className="w-[22px] h-[22px] object-contain shrink-0"
                      />
                      <span className="font-semibold truncate" style={{ color: 'var(--color-text)' }}>
                        {cb.titleVi}
                      </span>
                      <span className="hidden sm:inline truncate" style={{ color: 'var(--color-text-dim)' }}>
                        · {cb.reasonVi}
                      </span>
                    </div>
                    <span
                      className="font-bold tabular-nums shrink-0"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-correct)' }}
                    >
                      +{cb.bonusXp} XP Bùa
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Câu thắng */}
        <div
          className="p-4 rounded-[var(--radius-md)] border"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface-2))',
            borderColor: 'color-mix(in srgb, var(--color-info) 35%, var(--color-border))',
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-info)' }}>
            Điểm sáng phiên này
          </p>
          <p className="text-sm font-medium mt-1" style={{ color: 'var(--color-text)' }}>
            {winStatement}
          </p>
        </div>

        {/* Danh sách câu sai */}
        {mistakes.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
              <AlertCircle className="w-4 h-4" style={{ color: 'var(--color-wrong)' }} aria-hidden="true" />
              <span>Cần xem lại ({mistakes.length} câu)</span>
            </div>
            <div className="space-y-2">
              {mistakes.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-[var(--radius-md)] border text-sm space-y-1"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="font-medium" style={{ color: 'var(--color-text)' }}>
                    {m.prompt}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
                    <span style={{ color: 'var(--color-wrong)' }}>Bạn gõ: {m.userAnswer}</span>
                    <span style={{ color: 'var(--color-correct)' }}>Đúng: {m.correctAnswer}</span>
                  </div>
                  {m.note && (
                    <p className="text-xs pt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                      {m.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {mistakes.length > 0 && onRetryMistakes && (
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={onRetryMistakes}
            >
              Ôn ngay {mistakes.length} câu sai
            </Button>
          )}

          {hasNextTask && nextTask && onNextTask ? (
            <>
              <Button
                variant="secondary"
                leftIcon={<Home className="w-4 h-4" />}
                onClick={onGoToday}
              >
                Về Hôm nay
              </Button>
              <Button
                variant="primary"
                hotkey="Enter"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={onNextTask}
              >
                Tiếp: {nextTask.title}
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              hotkey="Enter"
              leftIcon={<Home className="w-4 h-4" />}
              onClick={onGoToday}
            >
              Về Hôm nay
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};
