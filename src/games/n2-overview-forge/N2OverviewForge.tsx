import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Eye,
  Filter,
  Layers,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ChartKind } from '../../core/content/schemas';
import { readDailyMasteryXpEarnedInDb } from '../../core/gamification/xp';
import { db } from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { Button, Card, EmptyState, Pill, Skeleton } from '../../design/components';
import { emitProfileUpdated } from '../_shared/charms';
import { ChartRenderer } from '../_shared/ChartRenderer';
import type { GameProps } from '../registry';
import {
  buildStep1Checks,
  buildStep3Candidates,
  detectSpecificNumbersInOverview,
  EMPTY_N2_CHECKLIST,
  evaluateGroupingPartition,
  evaluateStep3Selection,
  evaluateStep4Completion,
  extractGroupingItems,
  N2_CHART_KIND_META,
  N2_MASTERED_KINDS_KV_KEY,
  type GroupingEvaluation,
  type N2OverviewChecklist,
  type Step3Evaluation,
  type Step4CompletionResult,
} from './engine';
import { loadN2OverviewForge, type N2ForgeItem } from './n2Loader';
import { juice, reportAnswer } from '../../design/juice';

const ALL_CHART_KINDS: readonly ChartKind[] = [
  'bar',
  'line',
  'pie',
  'table',
  'mixed',
  'process',
  'map',
];

type ForgePhase = 'lobby' | 'step1' | 'step2' | 'step3' | 'step4';

export const N2OverviewForge: React.FC<GameProps> = ({ level, onExit }) => {
  const sessionStartedAtRef = useRef<number>(Date.now());
  const step4SavedRef = useRef(false);
  const [items, setItems] = useState<N2ForgeItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [masteredKinds, setMasteredKinds] = useState<ChartKind[]>([]);

  // Lobby state
  const [kindFilter, setKindFilter] = useState<ChartKind | 'all'>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [phase, setPhase] = useState<ForgePhase>('lobby');

  // Step 1 state
  const [step1Answers, setStep1Answers] = useState<Record<string, number>>({});
  const [step1Checked, setStep1Checked] = useState(false);

  // Step 2 state (tap item -> tap bucket)
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [buckets, setBuckets] = useState<[string[], string[], string[]]>([[], [], []]);
  const [step2Eval, setStep2Eval] = useState<GroupingEvaluation | null>(null);

  // Step 3 state
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<string[]>([]);
  const [step3Eval, setStep3Eval] = useState<Step3Evaluation | null>(null);

  // Step 4 state
  const [overviewText, setOverviewText] = useState('');
  const [showClozeHint, setShowClozeHint] = useState(level <= 4);
  const [checklist, setChecklist] = useState<N2OverviewChecklist>(EMPTY_N2_CHECKLIST);
  const [step4Result, setStep4Result] = useState<Step4CompletionResult | null>(null);
  const [showBand8Model, setShowBand8Model] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadN2OverviewForge(),
      db.kv.get(N2_MASTERED_KINDS_KV_KEY).catch(() => undefined),
    ])
      .then(([loadedItems, kvRow]) => {
        if (cancelled) return;
        setItems(loadedItems);
        setSelectedItemId(loadedItems[0]?.id ?? null);
        if (Array.isArray(kvRow?.value)) {
          setMasteredKinds(kvRow.value as ChartKind[]);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu Overview Forge.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredItems = useMemo(() => {
    if (!items) return [];
    if (kindFilter === 'all') return items;
    return items.filter((it) => it.kind === kindFilter);
  }, [items, kindFilter]);

  const activeItem = useMemo(() => {
    if (!items || items.length === 0) return null;
    return items.find((i) => i.id === selectedItemId) ?? filteredItems[0] ?? items[0];
  }, [items, selectedItemId, filteredItems]);

  const step1Checks = useMemo(
    () => (activeItem ? buildStep1Checks(activeItem) : []),
    [activeItem],
  );

  const groupingItems = useMemo(
    () => (activeItem ? extractGroupingItems(activeItem) : []),
    [activeItem],
  );

  const unplacedItems = useMemo(() => {
    const placed = new Set(buckets.flat());
    return groupingItems.filter((it) => !placed.has(it));
  }, [groupingItems, buckets]);

  const step3Candidates = useMemo(
    () => (activeItem ? buildStep3Candidates(activeItem) : []),
    [activeItem],
  );

  const liveNumberWarning = useMemo(
    () => detectSpecificNumbersInOverview(overviewText),
    [overviewText],
  );

  const startForgeItem = (item: N2ForgeItem) => {
    sessionStartedAtRef.current = Date.now();
    step4SavedRef.current = false;
    setSelectedItemId(item.id);
    setStep1Answers({});
    setStep1Checked(false);
    setActiveChip(null);
    setBuckets([[], [], []]);
    setStep2Eval(null);
    setSelectedFeatureIds([]);
    setStep3Eval(null);
    setOverviewText('');
    setShowClozeHint(level <= 4);
    setChecklist(EMPTY_N2_CHECKLIST);
    setStep4Result(null);
    setShowBand8Model(false);
    setPhase('step1');
  };

  // Step 2 bucket assignment (2-tap mobile friendly)
  const assignToBucket = (bucketIdx: 0 | 1 | 2) => {
    if (!activeChip) return;
    setBuckets((prev) => {
      const next: [string[], string[], string[]] = [
        prev[0].filter((x) => x !== activeChip),
        prev[1].filter((x) => x !== activeChip),
        prev[2].filter((x) => x !== activeChip),
      ];
      next[bucketIdx] = [...next[bucketIdx], activeChip];
      return next;
    });
    setActiveChip(null);
    setStep2Eval(null);
    juice('ui.tap');
  };

  const removeFromBucket = (label: string) => {
    setBuckets((prev) => [
      prev[0].filter((x) => x !== label),
      prev[1].filter((x) => x !== label),
      prev[2].filter((x) => x !== label),
    ]);
    setStep2Eval(null);
  };

  const handleCheckStep2 = () => {
    if (!activeItem) return;
    const res = evaluateGroupingPartition(buckets, activeItem);
    setStep2Eval(res);
    reportAnswer({ correct: res.passed, skill: 'writing' });
  };

  const handleToggleFeature = (id: string) => {
    if (step3Eval) return;
    setSelectedFeatureIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleCheckStep3 = () => {
    const res = evaluateStep3Selection(selectedFeatureIds, step3Candidates);
    setStep3Eval(res);
    reportAnswer({ correct: res.passed, skill: 'writing' });
  };

  const handleConfirmStep4 = async () => {
    if (!activeItem) return;
    const { earned: dailyXpEarnedSoFar } = await readDailyMasteryXpEarnedInDb(db);

    const result = evaluateStep4Completion({
      overviewText,
      checklist,
      chartKind: activeItem.kind,
      masteredKinds,
      dailyXpEarnedSoFar,
    });
    setStep4Result(result);

    if (result.isNewChartKindMastered) {
      const nextKinds = Array.from(new Set([...masteredKinds, activeItem.kind]));
      setMasteredKinds(nextKinds);
      await db.kv
        .put({ key: N2_MASTERED_KINDS_KV_KEY, value: nextKinds })
        .catch(() => undefined);
      juice('level.up');
    } else {
      reportAnswer({
        correct: result.perfect3of3,
        partial: !result.perfect3of3 && result.checklistScore >= 2 ? 0.66 : 0,
        skill: 'writing',
      });
    }

    if (!step4SavedRef.current || result.isNewChartKindMastered) {
      step4SavedRef.current = true;
      await attemptRepo
        .saveSession({
          attempt: {
            gameId: 'n2',
            mode: 'training',
            startedAt: sessionStartedAtRef.current,
            endedAt: Date.now(),
            score: result.checklistScore,
            total: 3,
            xp: result.xpAward?.awardedXp ?? 0,
            items: [{ itemId: activeItem.id, correct: result.checklistScore === 3 }],
            turnKind: 'production',
          },
        })
        .catch(() => undefined);
      emitProfileUpdated();
    }
  };

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto p-4" data-testid="n2-error-state">
        <EmptyState
          title="Không tải được Overview Forge"
          description={loadError}
          action={
            <Button variant="secondary" onClick={() => onExit()}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }

  if (!items || !activeItem) {
    return (
      <div className="max-w-3xl mx-auto p-4 space-y-4" data-testid="n2-loading">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Lobby View (7 Chart Kinds + Single Primary CTA)
  // -------------------------------------------------------------------------
  if (phase === 'lobby') {
    return (
      <div className="max-w-4xl mx-auto p-4 space-y-5" data-testid="n2-lobby">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border shrink-0 lexi-idle-breathe"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))',
                borderColor: 'color-mix(in srgb, var(--color-writing) 40%, var(--color-border))',
                color: 'var(--color-writing)',
              }}
            >
              <Layers className="w-4 h-4" />
            </span>
            <Pill tone="writing" size="sm">N2 · Overview Forge</Pill>
            <Pill tone="correct" size="sm">
              Đã chuẩn 3/3: {masteredKinds.length}/{ALL_CHART_KINDS.length} dạng biểu đồ
            </Pill>
          </div>
          <h1 className="text-2xl font-display font-extrabold" style={{ color: 'var(--color-text)' }}>
            Lò Rèn Overview Task 1 · Chuẩn Band 8
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            Đi qua 4 bước (Đọc trục → Gom nhóm → Lọc 3 xu hướng chính → Viết Overview 2 câu không dính số lẻ) trên {items.length} đề đủ 7 dạng biểu đồ.
          </p>
        </div>

        {/* 7 chart kind filter pills */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo dạng biểu đồ">
          <button
            type="button"
            onClick={() => {
              setKindFilter('all');
              setSelectedItemId(items[0]?.id ?? null);
            }}
            className="min-h-[44px] min-w-[44px] px-3 py-1 rounded-full border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor:
                kindFilter === 'all'
                  ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                  : 'var(--color-surface-2)',
              borderColor: kindFilter === 'all' ? 'var(--color-writing)' : 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            Tất cả ({items.length})
          </button>
          {ALL_CHART_KINDS.map((k) => {
            const active = kindFilter === k;
            const mastered = masteredKinds.includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKindFilter(k);
                  const first = items.find((i) => i.kind === k);
                  if (first) setSelectedItemId(first.id);
                }}
                data-testid={`n2-filter-${k}`}
                className="min-h-[44px] min-w-[44px] px-3 py-1 rounded-full border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                  borderColor: active ? 'var(--color-writing)' : 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {mastered && <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-correct)' }} />}
                <span>{N2_CHART_KIND_META[k].shortVi}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Hero Prompt Card with 1 Primary CTA */}
        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="writing" size="sm">{N2_CHART_KIND_META[activeItem.kind].labelVi}</Pill>
              <Pill tone="neutral" size="sm">Độ khó L{activeItem.difficulty}</Pill>
            </div>
            <span className="text-xs font-mono" style={{ color: 'var(--color-text-faint)' }}>
              {activeItem.id}
            </span>
          </div>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
            {activeItem.prompt}
          </p>

          <ChartRenderer visual={activeItem} kind={activeItem.kind} compact />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              variant="primary"
              skill="writing"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => startForgeItem(activeItem)}
              data-testid="n2-start-forge-btn"
            >
              Bắt đầu rèn 4 bước (6–10′)
            </Button>
            <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Đạt 3/3 dạng mới nhận +30 XP Mastery
            </span>
          </div>
        </Card>

        {/* Prompt Picker List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredItems.slice(0, 12).map((it) => {
            const selected = it.id === activeItem.id;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setSelectedItemId(it.id)}
                data-testid={`n2-item-${it.id}`}
                className="text-left rounded-[var(--radius-md)] border p-3 space-y-1 cursor-pointer transition-colors"
                style={{
                  backgroundColor: selected
                    ? 'color-mix(in srgb, var(--color-writing) 12%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: selected ? 'var(--color-writing)' : 'var(--color-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold" style={{ color: 'var(--color-writing)' }}>
                    {N2_CHART_KIND_META[it.kind].shortVi} · {it.id}
                  </span>
                  <span className="font-mono" style={{ color: 'var(--color-text-faint)' }}>
                    L{it.difficulty}
                  </span>
                </div>
                <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {it.prompt}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 4-Step Guided Forge Shell
  // -------------------------------------------------------------------------
  const stepNum = phase === 'step1' ? 1 : phase === 'step2' ? 2 : phase === 'step3' ? 3 : 4;
  const stepLabels = [
    [1, '1. Đọc trục (20s)'],
    [2, '2. Gom nhóm (60s)'],
    [3, '3. Lọc 3 ý chính (45s)'],
    [4, '4. Viết Overview (90s)'],
  ] as const;

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4" data-testid={`n2-forge-${phase}`}>
      {/* Header & Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => setPhase('lobby')}
        >
          Chọn biểu đồ khác
        </Button>
        <div className="flex flex-wrap items-center gap-1.5">
          {stepLabels.map(([n, label]) => (
            <span
              key={n}
              className="px-2.5 py-1 rounded-full border text-xs font-semibold"
              style={{
                backgroundColor:
                  stepNum === n
                    ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                    : stepNum > n
                      ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface))'
                      : 'var(--color-surface-2)',
                borderColor:
                  stepNum === n
                    ? 'var(--color-writing)'
                    : stepNum > n
                      ? 'var(--color-correct)'
                      : 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Persistent Visual Chart */}
      <Card padding="md" className="space-y-2.5">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
          {activeItem.prompt}
        </p>
        <ChartRenderer visual={activeItem} kind={activeItem.kind} compact />
      </Card>

      {/* STEP 1: Read Axis, Unit, Time, Tense */}
      {phase === 'step1' && (
        <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n2-step1-card">
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
              Bước 1 · Soi trục, đơn vị & thì động từ (20 giây)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Trả lời nhanh 3 câu chốt nền trước khi phân tích số liệu.
            </p>
          </div>

          <div className="space-y-4">
            {step1Checks.map((q) => {
              const picked = step1Answers[q.id];
              return (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                    {q.labelVi}
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt, idx) => {
                      const isSel = picked === idx;
                      const isRight = idx === q.correctIndex;
                      let border = isSel ? 'var(--color-writing)' : 'var(--color-border)';
                      if (step1Checked) {
                        border = isRight
                          ? 'var(--color-correct)'
                          : isSel
                            ? 'var(--color-wrong)'
                            : 'var(--color-border)';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          data-ui="choice"
                          disabled={step1Checked}
                          onClick={() => setStep1Answers((p) => ({ ...p, [q.id]: idx }))}
                          data-testid={`n2-s1-${q.id}-${idx}`}
                          className="min-h-[44px] text-left px-3.5 py-2 rounded-[var(--radius-sm)] border text-sm cursor-pointer"
                          style={{
                            backgroundColor: isSel
                              ? 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))'
                              : 'var(--color-surface-2)',
                            borderColor: border,
                            color: 'var(--color-text)',
                          }}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {step1Checked && (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {q.explainVi}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {!step1Checked ? (
              <Button
                variant="primary"
                skill="writing"
                disabled={Object.keys(step1Answers).length < step1Checks.length}
                onClick={() => {
                  setStep1Checked(true);
                  const correctCount = step1Checks.filter((q) => step1Answers[q.id] === q.correctIndex).length;
                  const allOk = correctCount === step1Checks.length;
                  reportAnswer({
                    correct: allOk,
                    partial: step1Checks.length > 0 ? correctCount / step1Checks.length : 0,
                    skill: 'writing',
                  });
                }}
                data-testid="n2-s1-check-btn"
              >
                Kiểm tra Bước 1
              </Button>
            ) : (
              <Button
                variant="primary"
                skill="writing"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setPhase('step2')}
                data-testid="n2-s1-next-btn"
              >
                Sang Bước 2 · Gom nhóm số liệu
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* STEP 2: Flexible Grouping into 2-3 Buckets */}
      {phase === 'step2' && (
        <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n2-step2-card">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
              <Layers className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
              Bước 2 · Gom nhóm số liệu (60 giây)
            </h2>
            <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              {N2_CHART_KIND_META[activeItem.kind].step2PromptVi} Chạm một thẻ bên dưới rồi chạm vào rổ nhóm muốn đặt (chấp nhận mọi cách gom hợp lệ).
            </p>
          </div>

          {/* Unplaced item chips */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              Kho hạng mục chưa gom ({unplacedItems.length}/{groupingItems.length}):
            </p>
            <div className="flex flex-wrap gap-2" data-testid="n2-unplaced-chips">
              {unplacedItems.map((label) => {
                const selected = activeChip === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setActiveChip(selected ? null : label)}
                    data-testid={`n2-chip-${label}`}
                    className="min-h-[40px] px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selected
                        ? 'color-mix(in srgb, var(--color-writing) 24%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: selected ? 'var(--color-writing)' : 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
              {unplacedItems.length === 0 && (
                <span className="text-xs font-medium" style={{ color: 'var(--color-correct)' }}>
                  ✓ Đã gom hết tất cả hạng mục vào rổ!
                </span>
              )}
            </div>
          </div>

          {/* 3 Grouping Buckets */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {([0, 1, 2] as const).map((bIdx) => {
              const bLabel =
                bIdx === 0
                  ? 'Nhóm A (Thân bài 1)'
                  : bIdx === 1
                    ? 'Nhóm B (Thân bài 2)'
                    : 'Nhóm C (Tuỳ chọn)';
              return (
                <div
                  key={bIdx}
                  onClick={() => assignToBucket(bIdx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      assignToBucket(bIdx);
                    }
                  }}
                  data-testid={`n2-bucket-${bIdx}`}
                  className="rounded-[var(--radius-md)] border p-3 space-y-2 min-h-[104px] cursor-pointer transition-colors"
                  style={{
                    backgroundColor: activeChip
                      ? 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: activeChip ? 'var(--color-info)' : 'var(--color-border)',
                  }}
                >
                  <p className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                    {bLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {buckets[bIdx].map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={(e) => {
                          if (activeChip) return;
                          e.stopPropagation();
                          removeFromBucket(label);
                        }}
                        aria-label={`Gỡ ${label} khỏi nhóm`}
                        title={activeChip ? `Thả "${activeChip}" vào nhóm này` : 'Chạm để gỡ khỏi nhóm'}
                        className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderColor: 'var(--color-writing)',
                          color: 'var(--color-text)',
                        }}
                      >
                        <span>{label}</span>
                        <span aria-hidden="true" className="text-xs leading-none" style={{ color: 'var(--color-text-dim)' }}>
                          ×
                        </span>
                      </button>
                    ))}
                    {buckets[bIdx].length === 0 && (
                      <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                        {activeChip ? `Chạm để thả "${activeChip}" vào đây` : 'Trống'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {step2Eval && (
            <div
              data-testid="n2-s2-feedback"
              className="rounded-[var(--radius-md)] border p-3.5 space-y-2 text-xs"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: step2Eval.passed ? 'var(--color-correct)' : 'var(--color-partial)',
              }}
            >
              <p className="font-bold text-sm" style={{ color: step2Eval.passed ? 'var(--color-correct)' : 'var(--color-partial)' }}>
                {step2Eval.feedbackVi}
              </p>
              {activeItem.groups.length > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                    Các cách gom Band 8 gợi ý cho đề này:
                  </p>
                  {activeItem.groups.map((g) => (
                    <p key={g.id} style={{ color: 'var(--color-text-dim)' }}>
                      • <strong>{g.strategyVi}:</strong>{' '}
                      {g.buckets.map((b) => `${b.label} (${b.items.join(', ')})`).join(' | ')}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              skill="writing"
              onClick={handleCheckStep2}
              data-testid="n2-s2-check-btn"
            >
              Kiểm tra cách gom
            </Button>
            {step2Eval?.passed && (
              <Button
                variant="secondary"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setPhase('step3')}
                data-testid="n2-s2-next-btn"
              >
                Sang Bước 3 · Lọc 3 xu hướng chính
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* STEP 3: Filter 3 Key Features vs 2 Distractors */}
      {phase === 'step3' && (
        <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n2-step3-card">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
              <Filter className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
              Bước 3 · Lọc đúng 3 Xu hướng chính khỏi 2 Chi tiết nhiễu (45 giây)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Đã chọn {selectedFeatureIds.length}/3 xu hướng cốt lõi đáng đưa vào Overview.
            </p>
          </div>

          <div className="space-y-2">
            {step3Candidates.map((cand, idx) => {
              const selected = selectedFeatureIds.includes(cand.id);
              let border = selected ? 'var(--color-writing)' : 'var(--color-border)';
              if (step3Eval) {
                border = cand.isKeyFeature
                  ? 'var(--color-correct)'
                  : selected
                    ? 'var(--color-wrong)'
                    : 'var(--color-border)';
              }
              return (
                <button
                  key={cand.id}
                  type="button"
                  disabled={Boolean(step3Eval)}
                  onClick={() => handleToggleFeature(cand.id)}
                  data-testid={`n2-s3-cand-${idx}`}
                  className="w-full min-h-[48px] text-left rounded-[var(--radius-md)] border p-3.5 space-y-1.5 cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: border,
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 w-5 h-5 rounded-[var(--radius-sm)] border inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: selected ? 'var(--color-writing)' : 'var(--color-surface)',
                        borderColor: selected ? 'var(--color-writing)' : 'var(--color-border)',
                        color: 'var(--color-on-accent)',
                      }}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                      {cand.textEn}
                    </span>
                  </div>

                  {step3Eval && !cand.isKeyFeature && cand.whyWrongVi && (
                    <p
                      className="text-xs pl-7 flex items-start gap-1.5"
                      style={{ color: 'var(--color-wrong)' }}
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>Chi tiết nhiễu / sai trọng tâm: {cand.whyWrongVi}</span>
                    </p>
                  )}
                  {step3Eval && cand.isKeyFeature && (
                    <p
                      className="text-xs pl-7 flex items-center gap-1"
                      style={{ color: 'var(--color-correct)' }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Xu hướng cốt lõi cần nêu ({cand.kind ?? 'key feature'})</span>
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {!step3Eval ? (
              <Button
                variant="primary"
                skill="writing"
                disabled={selectedFeatureIds.length !== 3}
                onClick={handleCheckStep3}
                data-testid="n2-s3-check-btn"
              >
                Chốt 3 xu hướng chính
              </Button>
            ) : (
              <Button
                variant="primary"
                skill="writing"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setPhase('step4')}
                data-testid="n2-s3-next-btn"
              >
                Sang Bước 4 · Viết Overview 2 câu
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* STEP 4: Write 2-Sentence Overview + Live Number Warning + Checklist + Fading */}
      {phase === 'step4' && (
        <Card padding="lg" skillAccent="writing" className="space-y-4" data-testid="n2-step4-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                Bước 4 · Viết Overview 2 câu (90 giây · Không nhồi số lẻ)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Mở đầu bằng <em>&ldquo;Overall,&rdquo;</em>, nêu xu hướng chung và đối tượng nổi bật nhất.
              </p>
            </div>
            {activeItem.clozeTemplate && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Sparkles className="w-4 h-4" />}
                onClick={() => setShowClozeHint((v) => !v)}
              >
                {showClozeHint ? 'Ẩn khung gợi ý (Fading)' : 'Mở khung đục lỗ'}
              </Button>
            )}
          </div>

          {showClozeHint && activeItem.clozeTemplate && (
            <div
              className="rounded-[var(--radius-sm)] border p-3 text-xs font-mono leading-relaxed"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-info)',
                color: 'var(--color-text-dim)',
              }}
            >
              Khung Fading: {activeItem.clozeTemplate}
            </div>
          )}

          <textarea
            value={overviewText}
            onChange={(e) => setOverviewText(e.target.value)}
            rows={4}
            placeholder="Overall, ... In addition, ..."
            aria-label="Viết đoạn Overview 2 câu"
            data-testid="n2-overview-textarea"
            className="w-full rounded-[var(--radius-md)] border p-3.5 text-base sm:text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: liveNumberWarning.hasSpecificNumbers
                ? 'var(--color-partial)'
                : 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          {liveNumberWarning.hasSpecificNumbers && (
            <div
              data-testid="n2-number-warning"
              className="rounded-[var(--radius-sm)] border p-3 text-xs flex items-start gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface))',
                borderColor: 'var(--color-partial)',
                color: 'var(--color-text)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-partial)' }} />
              <span>
                Phát hiện số liệu cụ thể ({liveNumberWarning.flaggedTokens.join(', ')})! Hãy bỏ số liệu chi tiết khỏi Overview — chỉ giữ lại năm và xu hướng khái quát.
              </span>
            </div>
          )}

          {/* 3-Item Self-Check Checklist */}
          <div className="space-y-2" data-testid="n2-selfcheck-list">
            <p className="text-xs font-bold" style={{ color: 'var(--color-text-dim)' }}>
              Tự chấm 3 mục trước khi mở Overview tham chiếu & Bài mẫu Band 8:
            </p>
            {(
              [
                ['hasMainTrend', 'Có nêu xu hướng tổng quát rõ ràng của toàn biểu đồ'],
                ['hasKeyComparison', 'Có so sánh nổi bật (nhóm dẫn đầu / thấp nhất / tương phản chính)'],
                ['noRawDetails', 'Không dính số liệu chi tiết vụn (để dành số liệu cho thân bài)'],
              ] as const
            ).map(([key, label]) => {
              const checked = checklist[key];
              return (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  disabled={Boolean(step4Result)}
                  onClick={() => setChecklist((c) => ({ ...c, [key]: !c[key] }))}
                  data-testid={`n2-check-${key}`}
                  className="w-full min-h-[44px] flex items-center gap-3 p-3 rounded-[var(--radius-sm)] border text-left text-xs cursor-pointer"
                  style={{
                    backgroundColor: checked
                      ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: checked ? 'var(--color-correct)' : 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-[var(--radius-sm)] border inline-flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: checked ? 'var(--color-correct)' : 'var(--color-surface)',
                      borderColor: checked ? 'var(--color-correct)' : 'var(--color-border)',
                      color: 'var(--color-on-accent)',
                    }}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {!step4Result ? (
            <Button
              variant="primary"
              skill="writing"
              disabled={overviewText.trim().length < 25}
              onClick={() => void handleConfirmStep4()}
              data-testid="n2-confirm-overview-btn"
            >
              Chốt tự chấm & Mở Overview tham chiếu
            </Button>
          ) : (
            <div className="space-y-4" data-testid="n2-reference-reveal">
              <div
                className="rounded-[var(--radius-md)] border p-4 space-y-2"
                style={{
                  backgroundColor: step4Result.perfect3of3
                    ? 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: step4Result.perfect3of3 ? 'var(--color-correct)' : 'var(--color-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--color-text)' }}>
                    <Award className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
                    Kết quả Overview: {step4Result.checklistScore}/3 mục ({step4Result.wordCount} từ)
                  </span>
                  {step4Result.xpAward && step4Result.xpAward.awardedXp > 0 && (
                    <Pill tone="correct" size="sm" data-testid="n2-mastery-xp-badge">
                      +{step4Result.xpAward.awardedXp} XP Mastery · Dạng biểu đồ mới!
                    </Pill>
                  )}
                </div>

                <div className="space-y-1 pt-1">
                  <p className="text-xs font-bold" style={{ color: 'var(--color-writing)' }}>
                    Overview tham chiếu Band 8:
                  </p>
                  <p className="text-sm leading-relaxed font-reading" style={{ color: 'var(--color-text)' }}>
                    {activeItem.overviewReference}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Eye className="w-4 h-4" />}
                  onClick={() => setShowBand8Model((v) => !v)}
                  data-testid="n2-toggle-model8-btn"
                >
                  {showBand8Model ? 'Ẩn bài mẫu Band 8 đầy đủ' : 'Xem toàn văn bài mẫu Band 8'}
                </Button>
                <Button
                  variant="primary"
                  skill="writing"
                  size="sm"
                  onClick={() => setPhase('lobby')}
                  data-testid="n2-next-chart-btn"
                >
                  Rèn biểu đồ tiếp theo
                </Button>
              </div>

              {showBand8Model && (
                <div
                  data-testid="n2-model-band8"
                  className="rounded-[var(--radius-md)] border p-4 space-y-2 text-sm leading-relaxed whitespace-pre-line font-reading"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  {activeItem.modelBand8}
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default N2OverviewForge;
