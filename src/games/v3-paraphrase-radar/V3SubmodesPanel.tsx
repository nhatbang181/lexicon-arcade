import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Lightbulb,
  RotateCw,
  Shuffle,
  Sparkles,
  Sprout,
  Waves,
} from 'lucide-react';
import { playSfx } from '../../core/audio/sfx';
import { awardMasteryXp, readDailyMasteryXpEarnedInDb } from '../../core/gamification/xp';
import { db, type UserItemRecord } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import { haptic } from '../../design/fx';
import { AnswerInput, Button, Card, EmptyState, Pill, Skeleton } from '../../design/components';
import { emitProfileUpdated } from '../_shared/charms';
import { HarvestSheet, saveHarvestCandidates, type HarvestCandidate } from '../_shared/HarvestSheet';
import { getV3Kv, loadV3DailyPuzzles, setV3Kv } from './loader';
import {
  buildPairPondDeck,
  getTodayPuzzleKey,
  scoreDailyPuzzle,
  selectDailyPuzzleForDate,
  type AxisVerdict,
  type DailyParaphrasePuzzle,
  type DailyPuzzleScoreSummary,
  type DailyPuzzleSlot,
  type PairPondEntry,
} from './dailyPuzzleEngine';

const V3_DAILY_HISTORY_KV = 'v3_daily_puzzle_history';

interface SavedDailyRecord {
  puzzleId: string;
  answers: [string, string, string];
  summary: DailyPuzzleScoreSummary;
}

function renderHighlightedSentence(sentence: string, highlightSpan: string): React.ReactNode {
  const lower = sentence.toLowerCase();
  const target = highlightSpan.toLowerCase();
  const idx = lower.indexOf(target);
  if (idx === -1) return sentence;
  const before = sentence.slice(0, idx);
  const match = sentence.slice(idx, idx + highlightSpan.length);
  const after = sentence.slice(idx + highlightSpan.length);
  return (
    <>
      {before}
      <mark
        className="px-1.5 py-0.5 rounded-[var(--radius-sm)] font-bold"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-writing) 22%, transparent)',
          color: 'var(--color-text)',
        }}
      >
        {match}
      </mark>
      {after}
    </>
  );
}

function axisTone(v: AxisVerdict): 'correct' | 'partial' | 'wrong' {
  if (v === 'pass') return 'correct';
  if (v === 'partial') return 'partial';
  return 'wrong';
}

function axisLabel(label: string, v: AxisVerdict): string {
  const icon = v === 'pass' ? '✓' : v === 'partial' ? '~' : '✗';
  return `${icon} ${label}`;
}

export interface V3SubmodesPanelProps {
  submode: 'daily' | 'pond';
  isExam?: boolean;
  onBackToRadar: () => void;
}

export const V3SubmodesPanel: React.FC<V3SubmodesPanelProps> = ({
  submode,
  isExam = false,
  onBackToRadar,
}) => {
  const todayKey = useMemo(() => getTodayPuzzleKey(), []);
  const [loading, setLoading] = useState(true);
  const [puzzles, setPuzzles] = useState<DailyParaphrasePuzzle[]>([]);
  const [harvestedItems, setHarvestedItems] = useState<UserItemRecord[]>([]);

  // Daily Puzzle state
  const [activePuzzle, setActivePuzzle] = useState<DailyParaphrasePuzzle | null>(null);
  const [isBonusPuzzle, setIsBonusPuzzle] = useState(false);
  const [answers, setAnswers] = useState<[string, string, string]>(['', '', '']);
  const [revealedHints, setRevealedHints] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [summary, setSummary] = useState<DailyPuzzleScoreSummary | null>(null);
  const [copiedGrid, setCopiedGrid] = useState(false);
  const [harvestOpen, setHarvestOpen] = useState(false);

  // Pair Pond state
  const [pondFilter, setPondFilter] = useState<'all' | 'harvested' | 'core_538'>('all');
  const [pondDrillMode, setPondDrillMode] = useState(false);
  const [pondIndex, setPondIndex] = useState(0);
  const [pondFlipped, setPondFlipped] = useState(false);
  const [pondReversed, setPondReversed] = useState(false);
  const [pondRemembered, setPondRemembered] = useState(0);
  const [savingCoreId, setSavingCoreId] = useState<string | null>(null);

  const reloadHarvested = useCallback(async () => {
    const items = await userItemRepo.listByKind('paraphrase').catch(() => [] as UserItemRecord[]);
    setHarvestedItems(items);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      const [loadedPuzzles, harvested, history] = await Promise.all([
        loadV3DailyPuzzles(),
        userItemRepo.listByKind('paraphrase').catch(() => [] as UserItemRecord[]),
        getV3Kv<Record<string, SavedDailyRecord>>(V3_DAILY_HISTORY_KV, {}),
      ]);
      if (!active) return;

      setPuzzles(loadedPuzzles);
      setHarvestedItems(harvested);

      const todayPuzzle = selectDailyPuzzleForDate(loadedPuzzles, todayKey);
      setActivePuzzle(todayPuzzle);
      setIsBonusPuzzle(false);

      const saved = history?.[todayKey];
      if (saved && todayPuzzle && saved.puzzleId === todayPuzzle.id) {
        setAnswers(saved.answers);
        setSummary(saved.summary);
      }
      setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [todayKey]);

  const pondEntries = useMemo(
    () => buildPairPondDeck(harvestedItems, puzzles, 90),
    [harvestedItems, puzzles],
  );

  const filteredPondEntries = useMemo(() => {
    if (pondFilter === 'all') return pondEntries;
    return pondEntries.filter((e) => e.origin === pondFilter);
  }, [pondEntries, pondFilter]);

  const dailyHarvestCandidates = useMemo<HarvestCandidate[]>(() => {
    if (!activePuzzle) return [];
    return activePuzzle.slots.map((slot: DailyPuzzleSlot) => ({
      id: `para:daily_${slot.slotId.replace(/[^a-z0-9]+/gi, '_')}`,
      front: slot.highlightSpan,
      back: slot.band8Ref,
      noteVi: slot.nuanceVi || `Nâng diễn đạt học thuật Band 8: "${slot.highlightSpan}" ↔ "${slot.band8Ref}".`,
      kind: 'paraphrase',
      contextHint: slot.promptSentence,
      source: 'v3_daily_puzzle',
    }));
  }, [activePuzzle]);

  const handleSubmitDaily = async () => {
    if (!activePuzzle || summary) return;
    const scored = scoreDailyPuzzle(activePuzzle, answers, todayKey);
    setSummary(scored);
    playSfx(scored.totalAxesPassed >= 6 ? 'correct' : 'highlight', { examMode: isExam });
    haptic(scored.totalAxesPassed >= 6 ? 'correct' : 'tap', { examMode: isExam });

    if (!isBonusPuzzle) {
      const history = await getV3Kv<Record<string, SavedDailyRecord>>(V3_DAILY_HISTORY_KV, {});
      const alreadySolvedToday = Boolean(history?.[todayKey]);
      await setV3Kv(V3_DAILY_HISTORY_KV, {
        ...history,
        [todayKey]: {
          puzzleId: activePuzzle.id,
          answers,
          summary: scored,
        },
      });
      // INV-PED-04: +10 Mastery XP (`daily_paraphrase_perfect`) lần đầu trong ngày đạt 3/3 ô
      if (!alreadySolvedToday && !isExam) {
        const nowMs = Date.now();
        let masteryXp = 0;
        if (scored.perfectSlots === 3) {
          const { earned: dailyBefore } = await readDailyMasteryXpEarnedInDb(db, nowMs);
          masteryXp = awardMasteryXp({
            event: 'daily_paraphrase_perfect',
            dailyXpEarnedSoFar: dailyBefore,
          }).awardedXp;
        }
        await attemptRepo
          .saveSession({
            attempt: {
              gameId: 'v3',
              mode: 'sprint',
              startedAt: nowMs - 60_000,
              endedAt: nowMs,
              score: scored.perfectSlots,
              total: 3,
              xp: masteryXp,
              items: scored.slotResults.map((s) => ({
                itemId: s.slotId,
                correct: s.passedAxes === 3,
              })),
              turnKind: 'production',
            },
          })
          .catch(() => undefined);
        emitProfileUpdated();
      }
    }
  };

  const handleOpenBonusPuzzle = () => {
    if (puzzles.length <= 1 || !activePuzzle) return;
    const nextIdx = (activePuzzle.dayIndex + 1 + Math.floor(Math.random() * (puzzles.length - 1))) % puzzles.length;
    setActivePuzzle(puzzles[nextIdx]);
    setIsBonusPuzzle(true);
    setAnswers(['', '', '']);
    setRevealedHints([false, false, false]);
    setSummary(null);
    setCopiedGrid(false);
    playSfx('flip', { examMode: isExam });
  };

  const handleCopyShareGrid = async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary.shareGrid);
      setCopiedGrid(true);
      window.setTimeout(() => setCopiedGrid(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleSaveCoreToPond = async (entry: PairPondEntry) => {
    if (savingCoreId) return;
    setSavingCoreId(entry.id);
    try {
      await saveHarvestCandidates(
        [
          {
            front: entry.sourcePhrase,
            back: entry.targetPhrase,
            noteVi: entry.noteVi,
            kind: 'paraphrase',
            contextHint: entry.contextEn,
            source: 'v3_pair_pond_core538',
          },
        ],
        'v3_pair_pond_core538',
        1,
      );
      await reloadHarvested();
      playSfx('correct', { examMode: isExam });
    } finally {
      setSavingCoreId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // MODE A: DAILY PARAPHRASE PUZZLE (Câu Đố Paraphrase Hôm Nay ~1,5 phút)
  // -------------------------------------------------------------------------
  if (submode === 'daily') {
    if (!activePuzzle) {
      return (
        <EmptyState
          title="Chưa có Câu đố Paraphrase hôm nay"
          description="Không tải được kho câu đố paraphrase cục bộ."
          action={
            <Button variant="primary" skill="vocab" onClick={onBackToRadar}>
              Về Paraphrase Radar
            </Button>
          }
        />
      );
    }

    const canSubmit = answers.some((a) => a.trim().length > 0);

    return (
      <div className="space-y-3" data-testid="v3-daily-puzzle">
        <div
          className="rounded-[var(--radius-md)] border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="vocab" icon={<Calendar className="w-3.5 h-3.5" />}>
              {isBonusPuzzle ? 'Câu đố luyện thêm' : `Hôm nay · ${todayKey}`}
            </Pill>
            <Pill tone="info">{activePuzzle.topicLabelVi}</Pill>
          </div>
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
            ~1,5 phút · Chấm cục bộ 3 trục
          </span>
        </div>

        <Card padding="lg" skillAccent="vocab" className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg sm:text-xl font-extrabold" style={{ color: 'var(--color-text)' }}>
              {activePuzzle.titleVi}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Thay 3 cụm được tô nổi sang diễn đạt Band 8 học thuật (chấm 3 trục: Giữ nghĩa · Tự nhiên học thuật · Đúng ngữ pháp).
            </p>
          </div>

          <div className="space-y-3.5">
            {activePuzzle.slots.map((slot, idx) => {
              const slotRes = summary?.slotResults[idx] ?? null;
              const hintShown = revealedHints[idx];

              return (
                <div
                  key={slot.slotId}
                  data-testid={`v3-daily-slot-${idx}`}
                  className="rounded-[var(--radius-md)] border p-3.5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: slotRes
                      ? slotRes.passedAxes === 3
                        ? 'var(--color-correct)'
                        : slotRes.passedAxes >= 2
                        ? 'var(--color-partial)'
                        : 'var(--color-wrong)'
                      : 'var(--color-border)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: 'var(--color-vocab)' }}>
                      Ô {idx + 1}/3 · Thay cụm “{slot.highlightSpan}”
                    </span>
                    {!summary && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedHints((prev) => {
                            const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
                            next[idx] = !next[idx];
                            return next;
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold min-h-[44px] px-2.5 rounded-[var(--radius-sm)] cursor-pointer"
                        style={{ color: 'var(--color-info)' }}
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>{hintShown ? 'Ẩn gợi ý' : 'Gợi ý chữ đầu'}</span>
                      </button>
                    )}
                  </div>

                  <p className="reading-prose text-sm sm:text-base leading-relaxed" style={{ color: 'var(--color-text)' }}>
                    {renderHighlightedSentence(slot.promptSentence, slot.highlightSpan)}
                  </p>

                  {hintShown && !summary && (
                    <p className="text-xs font-medium" style={{ color: 'var(--color-info)' }}>
                      Gợi ý: bắt đầu bằng “{slot.band8Ref.slice(0, Math.min(3, slot.band8Ref.length))}…” ({slot.band8Ref.split(/\s+/).length} từ). {slot.nuanceVi}
                    </p>
                  )}

                  <AnswerInput
                    value={answers[idx]}
                    onChange={(val) =>
                      setAnswers((prev) => {
                        const next: [string, string, string] = [...prev] as [string, string, string];
                        next[idx] = val;
                        return next;
                      })
                    }
                    placeholder={`Gõ cụm Band 8 thay cho "${slot.highlightSpan}"...`}
                    disabled={Boolean(summary)}
                    status={
                      slotRes
                        ? slotRes.passedAxes === 3
                          ? 'correct'
                          : slotRes.passedAxes >= 2
                          ? 'partial'
                          : 'wrong'
                        : 'idle'
                    }
                    aria-label={`Ô ${idx + 1}: Thay thế cụm ${slot.highlightSpan}`}
                  />

                  {slotRes && (
                    <div className="space-y-1.5 pt-1" data-testid={`v3-daily-result-${idx}`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone={axisTone(slotRes.meaning)}>
                          {axisLabel('Giữ nghĩa', slotRes.meaning)}
                        </Pill>
                        <Pill tone={axisTone(slotRes.academic)}>
                          {axisLabel('Tự nhiên học thuật', slotRes.academic)}
                        </Pill>
                        <Pill tone={axisTone(slotRes.grammar)}>
                          {axisLabel('Đúng ngữ pháp', slotRes.grammar)}
                        </Pill>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text)' }}>
                        {slotRes.feedbackVi}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                        Tham chiếu Band 8:{' '}
                        <strong style={{ color: 'var(--color-correct)' }}>
                          {slot.acceptedParaphrases.slice(0, 3).join(' · ')}
                        </strong>
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!summary ? (
            <div className="flex justify-end pt-1">
              <Button
                variant="primary"
                skill="vocab"
                disabled={!canSubmit}
                onClick={() => void handleSubmitDaily()}
                data-testid="v3-daily-submit-btn"
              >
                Chấm cục bộ 3 ô
              </Button>
            </div>
          ) : (
            <div
              role="region"
              aria-live="polite"
              data-testid="v3-daily-summary"
              className="rounded-[var(--radius-md)] border-2 p-4 space-y-3"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-vocab) 10%, var(--color-surface))',
                borderColor: 'var(--color-vocab)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--color-vocab)' }} />
                  <span>
                    Kết quả: {summary.totalAxesPassed}/{summary.maxAxes} trục đạt ({summary.perfectSlots}/3 ô trọn vẹn)
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={copiedGrid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  onClick={() => void handleCopyShareGrid()}
                >
                  {copiedGrid ? 'Đã chép lưới' : 'Chép lưới kết quả'}
                </Button>
              </div>
              <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
                {summary.summaryVi}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  variant="secondary"
                  leftIcon={<Sprout className="w-4 h-4" />}
                  onClick={() => setHarvestOpen(true)}
                  data-testid="v3-daily-harvest-btn"
                >
                  Lưu vào Ao cặp
                </Button>
                <Button
                  variant="primary"
                  skill="vocab"
                  leftIcon={<Shuffle className="w-4 h-4" />}
                  onClick={handleOpenBonusPuzzle}
                >
                  Luyện thêm câu đố khác
                </Button>
              </div>
            </div>
          )}
        </Card>

        <HarvestSheet
          open={harvestOpen}
          onClose={() => setHarvestOpen(false)}
          candidates={dailyHarvestCandidates}
          defaultSource="v3_daily_puzzle"
          title="Thu hoạch cặp Paraphrase hôm nay"
          onHarvested={() => {
            void reloadHarvested();
          }}
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // MODE B: PAIR POND (Ao Cặp — Đã thu hoạch + Kho core_538 nổi bật)
  // -------------------------------------------------------------------------
  const harvestedCount = pondEntries.filter((e) => e.origin === 'harvested').length;
  const coreCount = pondEntries.filter((e) => e.origin === 'core_538').length;
  const currentPondCard =
    filteredPondEntries.length > 0
      ? filteredPondEntries[pondIndex % filteredPondEntries.length]
      : null;

  return (
    <div className="space-y-3" data-testid="v3-pair-pond">
      <div
        className="rounded-[var(--radius-md)] border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="reading" icon={<Waves className="w-3.5 h-3.5" />}>
            Ao Cặp ({pondEntries.length})
          </Pill>
          <Pill tone="vocab">Đã thu hoạch: {harvestedCount}</Pill>
          <Pill tone="info">Kho 538 cốt lõi: {coreCount}</Pill>
        </div>

        <Button
          variant={pondDrillMode ? 'secondary' : 'primary'}
          size="sm"
          skill="vocab"
          disabled={filteredPondEntries.length === 0}
          leftIcon={<RotateCw className="w-3.5 h-3.5" />}
          onClick={() => {
            setPondDrillMode((v) => !v);
            setPondIndex(0);
            setPondFlipped(false);
            setPondRemembered(0);
          }}
          data-testid="v3-pond-drill-toggle"
        >
          {pondDrillMode ? 'Xem danh sách' : 'Ôn nhanh 2 chiều'}
        </Button>
      </div>

      {/* Bộ lọc nguồn Ao Cặp */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `Tất cả (${pondEntries.length})` },
            { id: 'harvested', label: `Đã thu hoạch (${harvestedCount})` },
            { id: 'core_538', label: `Kho 538 cốt lõi (${coreCount})` },
          ] as const
        ).map((tab) => {
          const active = pondFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPondFilter(tab.id);
                setPondIndex(0);
                setPondFlipped(false);
              }}
              data-testid={`v3-pond-filter-${tab.id}`}
              className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: active
                  ? 'color-mix(in srgb, var(--color-vocab) 18%, var(--color-surface-2))'
                  : 'var(--color-surface)',
                borderColor: active ? 'var(--color-vocab)' : 'var(--color-border)',
                color: active ? 'var(--color-vocab)' : 'var(--color-text-dim)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filteredPondEntries.length === 0 ? (
        <EmptyState
          title="Chưa có cặp nào trong mục này"
          description="Thu hoạch các cặp paraphrase hay sau lượt Radar, Câu đố hôm nay hoặc các bài Đọc/Nghe — hoặc chuyển sang Kho 538 cốt lõi để ôn ngay."
          action={
            <Button
              variant="primary"
              skill="vocab"
              onClick={() => setPondFilter('core_538')}
            >
              Mở Kho 538 cốt lõi
            </Button>
          }
        />
      ) : pondDrillMode && currentPondCard ? (
        /* Thẻ lật ôn nhanh 2 chiều trong Ao cặp */
        <Card padding="lg" skillAccent="reading" className="space-y-4" data-testid="v3-pond-flashcard">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold tabular-nums" style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}>
              Thẻ {(pondIndex % filteredPondEntries.length) + 1}/{filteredPondEntries.length} · Đã nhớ {pondRemembered}
            </span>
            <button
              type="button"
              onClick={() => {
                setPondReversed((r) => !r);
                setPondFlipped(false);
              }}
              className="inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{pondReversed ? 'Chiều: Đích → Gốc' : 'Chiều: Gốc → Đích'}</span>
            </button>
          </div>

          <div
            className="rounded-[var(--radius-md)] border p-5 text-center space-y-3"
            style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}
          >
            <Pill tone={currentPondCard.origin === 'harvested' ? 'vocab' : 'info'}>
              {currentPondCard.origin === 'harvested' ? 'Cặp đã thu hoạch' : 'Kho Reading 538'}
            </Pill>
            <div className="font-display text-2xl font-extrabold" style={{ color: 'var(--color-text)' }}>
              “{pondReversed ? currentPondCard.targetPhrase : currentPondCard.sourcePhrase}”
            </div>
            {pondFlipped ? (
              <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <div className="text-xl font-extrabold" style={{ color: 'var(--color-correct)' }}>
                  ↔ “{pondReversed ? currentPondCard.sourcePhrase : currentPondCard.targetPhrase}”
                </div>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
                  {currentPondCard.noteVi}
                </p>
                {currentPondCard.contextEn && (
                  <p className="text-xs italic reading-prose" style={{ color: 'var(--color-text-faint)' }}>
                    “{currentPondCard.contextEn}”
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Thử nghĩ ra cụm paraphrase tương đương rồi bấm Lật đáp án.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {!pondFlipped ? (
              <Button
                variant="primary"
                skill="vocab"
                onClick={() => {
                  playSfx('flip', { examMode: isExam });
                  setPondFlipped(true);
                }}
              >
                Lật đáp án
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    playSfx('tap', { examMode: isExam });
                    setPondFlipped(false);
                    setPondIndex((i) => i + 1);
                  }}
                >
                  Cần ôn lại
                </Button>
                <Button
                  variant="primary"
                  skill="reading"
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => {
                    playSfx('correct', { examMode: isExam });
                    setPondRemembered((c) => c + 1);
                    setPondFlipped(false);
                    setPondIndex((i) => i + 1);
                  }}
                >
                  Đã nhớ vững
                </Button>
              </>
            )}
          </div>
        </Card>
      ) : (
        /* Danh sách Ao Cặp gọn, dễ quét trên mobile 375px */
        <div className="grid grid-cols-1 gap-2" data-testid="v3-pond-list">
          {filteredPondEntries.slice(0, 40).map((entry) => (
            <div
              key={entry.id}
              className="rounded-[var(--radius-md)] border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor:
                  entry.origin === 'harvested'
                    ? 'color-mix(in srgb, var(--color-vocab) 50%, var(--color-border))'
                    : 'var(--color-border)',
              }}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                    {entry.sourcePhrase}
                  </span>
                  <span className="text-xs font-bold" style={{ color: 'var(--color-vocab)' }}>
                    ↔
                  </span>
                  <span className="font-bold text-sm" style={{ color: 'var(--color-correct)' }}>
                    {entry.targetPhrase}
                  </span>
                  <Pill tone={entry.origin === 'harvested' ? 'vocab' : 'info'}>
                    {entry.origin === 'harvested' ? 'Đã lưu' : '538 cốt lõi'}
                  </Pill>
                </div>
                <p className="text-xs leading-snug" style={{ color: 'var(--color-text-dim)' }}>
                  {entry.noteVi}
                </p>
              </div>

              {entry.origin === 'core_538' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                  loading={savingCoreId === entry.id}
                  leftIcon={<BookmarkPlus className="w-3.5 h-3.5" />}
                  onClick={() => void handleSaveCoreToPond(entry)}
                >
                  Gieo hạt
                </Button>
              ) : (
                <span
                  className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                  style={{ color: 'var(--color-vocab)' }}
                >
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  <span>Trong sổ ôn</span>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
