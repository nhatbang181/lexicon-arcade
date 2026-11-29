import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CalendarClock,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileEdit,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import type { GameProps } from '../registry';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import type { N3QueueRecord } from '../../core/storage/db';
import { emitProfileUpdated } from '../_shared/charms';
import {
  Button,
  Card,
  EmptyState,
  Pill,
  RecapScreen,
  Skeleton,
} from '../../design/components';
import {
  awardN3MasteryXp,
  completeBackTranslationQueueItem,
  computeCalibrationSummary,
  computeChunkDiff,
  countWords,
  enqueueBackTranslation,
  extractRecommendedKeywords,
  harvestN3Chunks,
  listN3Queue,
  MAX_N3_HARVEST,
  N3_DEFAULT_DELAY_HOURS,
  parseCustomKeywords,
  splitN3QueueByDue,
  type N3ChunkDiffItem,
  type N3DiffResult,
  type SelfAssessmentVerdict,
} from './engine';
import {
  getN3TopicLabelVi,
  loadN3Passages,
  type N3HighlightChunk,
  type N3Passage,
} from './n3Loader';

type N3Path = 'path_a' | 'path_b';
type PathAStep = 'read' | 'keywords' | 'rewrite' | 'diff' | 'recap';
type PathBStep = 'queue' | 'translate_vi' | 'back_en' | 'diff' | 'recap';

function formatHoursRemaining(dueAt: number, nowMs: number): string {
  const diffMs = Math.max(0, dueAt - nowMs);
  const hours = Math.ceil(diffMs / 3_600_000);
  if (hours <= 1) return 'Còn dưới 1 giờ';
  if (hours < 24) return `Còn khoảng ${hours} giờ`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `Còn ${days} ngày ${remHours} giờ` : `Còn ${days} ngày`;
}

export const N3BackTranslation: React.FC<GameProps> = ({
  level,
  onExit,
  nextTask,
  onNextTask,
}) => {
  const [passages, setPassages] = useState<N3Passage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  const [activePath, setActivePath] = useState<N3Path>('path_a');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [passageIdx, setPassageIdx] = useState(0);

  // Đường A state
  const [pathAStep, setPathAStep] = useState<PathAStep>('read');
  const [selectedKeywords, setSelectedKeywords] = useState<string[]>([]);
  const [customKeywordInput, setCustomKeywordInput] = useState('');
  const [rewriteText, setRewriteText] = useState('');
  const [firstPassMatched, setFirstPassMatched] = useState<number | null>(null);
  const [isSecondPass, setIsSecondPass] = useState(false);

  // Đường B state
  const [pathBStep, setPathBStep] = useState<PathBStep>('queue');
  const [queueRecords, setQueueRecords] = useState<N3QueueRecord[]>([]);
  const [activeQueueItem, setActiveQueueItem] = useState<N3QueueRecord | null>(null);
  const [viTranslationDraft, setViTranslationDraft] = useState('');
  const [showViReference, setShowViReference] = useState(level <= 3);
  const [delayHours, setDelayHours] = useState<number>(N3_DEFAULT_DELAY_HOURS);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);

  // Shared diff, calibration & harvest state
  const [diffResult, setDiffResult] = useState<N3DiffResult | null>(null);
  const [chunkItems, setChunkItems] = useState<N3ChunkDiffItem[]>([]);
  const [harvestSelectedIds, setHarvestSelectedIds] = useState<string[]>([]);
  const [harvestSavedCount, setHarvestSavedCount] = useState<number>(0);
  const [harvestSaving, setHarvestSaving] = useState(false);

  // Session metrics & recap
  const startedAtRef = useRef<number>(Date.now());
  const [recapData, setRecapData] = useState<{
    scoreLabel: string;
    xpEarned: number;
    winStatement: string;
    accuracyPercent: number;
    durationSec: number;
  } | null>(null);

  // Đồng bộ cuộn 2 khối dọc Diff (Bản viết / Bản mẫu) trên iPhone 390
  const userScrollRef = useRef<HTMLDivElement | null>(null);
  const modelScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingScrollRef = useRef(false);

  const syncScroll = useCallback((source: 'user' | 'model') => {
    if (syncingScrollRef.current) return;
    const from = source === 'user' ? userScrollRef.current : modelScrollRef.current;
    const to = source === 'user' ? modelScrollRef.current : userScrollRef.current;
    if (!from || !to) return;
    const maxFrom = from.scrollHeight - from.clientHeight;
    const maxTo = to.scrollHeight - to.clientHeight;
    if (maxFrom <= 0 || maxTo <= 0) return;
    syncingScrollRef.current = true;
    to.scrollTop = (from.scrollTop / maxFrom) * maxTo;
    window.requestAnimationFrame(() => {
      syncingScrollRef.current = false;
    });
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [loadedPassages, queue] = await Promise.all([loadN3Passages(), listN3Queue()]);
      setPassages(loadedPassages);
      setQueueRecords(queue);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu Back-Translation.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const topics = useMemo(() => {
    const set = new Set<string>();
    for (const p of passages) set.add(p.topic);
    return Array.from(set).sort();
  }, [passages]);

  const filteredPassages = useMemo(() => {
    if (selectedTopic === 'all') return passages;
    return passages.filter((p) => p.topic === selectedTopic);
  }, [passages, selectedTopic]);

  const currentPassage: N3Passage | null = useMemo(() => {
    if (filteredPassages.length === 0) return null;
    return filteredPassages[passageIdx % filteredPassages.length] ?? filteredPassages[0];
  }, [filteredPassages, passageIdx]);

  // Nếu đang dịch ngược Đường B từ queue, tìm passage gốc tương ứng
  const activeBackTranslationPassage: N3Passage | null = useMemo(() => {
    if (!activeQueueItem) return currentPassage;
    const found = passages.find((p) => p.id === activeQueueItem.sourceId);
    if (found) return found;
    return {
      id: activeQueueItem.sourceId ?? activeQueueItem.id,
      taskType: 'task2',
      topic: 'education',
      band: 8,
      wordCount: countWords(activeQueueItem.targetText),
      source: 'n3_queue',
      englishModel: activeQueueItem.targetText,
      keywordsSuggest: [],
      viReference: activeQueueItem.sourceText,
      highlightChunks: [],
    };
  }, [activeQueueItem, currentPassage, passages]);

  const queueSplit = useMemo(() => splitN3QueueByDue(queueRecords), [queueRecords]);

  // Khởi tạo từ khoá gợi ý khi đổi đoạn
  useEffect(() => {
    if (!currentPassage) return;
    setSelectedKeywords(extractRecommendedKeywords(currentPassage, level));
  }, [currentPassage, level]);

  const handleNextPassage = () => {
    setPassageIdx((i) => i + 1);
    setPathAStep('read');
    setRewriteText('');
    setDiffResult(null);
    setChunkItems([]);
    setHarvestSelectedIds([]);
    setHarvestSavedCount(0);
    setFirstPassMatched(null);
    setIsSecondPass(false);
    startedAtRef.current = Date.now();
  };

  const toggleKeyword = (kw: string) => {
    setSelectedKeywords((prev) =>
      prev.includes(kw) ? prev.filter((item) => item !== kw) : [...prev, kw],
    );
  };

  const handleAddCustomKeywords = () => {
    const parsed = parseCustomKeywords(customKeywordInput);
    if (parsed.length === 0) return;
    setSelectedKeywords((prev) => {
      const seen = new Set(prev.map((k) => k.toLowerCase()));
      const next = [...prev];
      for (const kw of parsed) {
        if (!seen.has(kw.toLowerCase()) && next.length < 12) {
          seen.add(kw.toLowerCase());
          next.push(kw);
        }
      }
      return next;
    });
    setCustomKeywordInput('');
  };

  const runChunkComparison = (passage: N3Passage, text: string, targetPath: N3Path) => {
    const res = computeChunkDiff(text, passage);
    setDiffResult(res);
    setChunkItems(res.chunkItems);
    // Tự gợi ý tối đa 3 cụm còn thiếu để người học xem xét thu hoạch
    const defaultHarvest = res.chunkItems
      .filter((c) => c.status === 'missing_chunk')
      .slice(0, Math.min(3, MAX_N3_HARVEST))
      .map((c) => c.id);
    setHarvestSelectedIds(defaultHarvest);
    setHarvestSavedCount(0);
    if (targetPath === 'path_a') {
      if (firstPassMatched === null) {
        setFirstPassMatched(res.matchedCount);
      }
      setPathAStep('diff');
    } else {
      setPathBStep('diff');
    }
  };

  const handleRateChunk = (chunkId: string, rating: SelfAssessmentVerdict) => {
    setChunkItems((prev) =>
      prev.map((item) => (item.id === chunkId ? { ...item, selfRating: rating } : item)),
    );
  };

  const toggleHarvestChunk = (chunkId: string) => {
    setHarvestSavedCount(0);
    setHarvestSelectedIds((prev) => {
      if (prev.includes(chunkId)) return prev.filter((id) => id !== chunkId);
      if (prev.length >= MAX_N3_HARVEST) return prev;
      return [...prev, chunkId];
    });
  };

  const handleSaveHarvest = async (passage: N3Passage) => {
    if (harvestSaving || harvestSelectedIds.length === 0) return;
    setHarvestSaving(true);
    try {
      const selectedChunks: N3HighlightChunk[] = chunkItems
        .filter((c) => harvestSelectedIds.includes(c.id))
        .slice(0, MAX_N3_HARVEST)
        .map((c) => ({
          chunk: c.chunk,
          meaningVi: c.meaningVi,
          functionVi: c.functionVi,
        }));
      const res = await harvestN3Chunks(selectedChunks, passage);
      setHarvestSavedCount(res.count);
    } finally {
      setHarvestSaving(false);
    }
  };

  const handleStartSecondPass = () => {
    setIsSecondPass(true);
    setRewriteText('');
    setPathAStep('rewrite');
  };

  const handleEnqueuePathB = async () => {
    if (!currentPassage || !viTranslationDraft.trim()) return;
    const saved = await enqueueBackTranslation({
      passage: currentPassage,
      viText: viTranslationDraft,
      delayHours,
    });
    const updatedQueue = await listN3Queue();
    setQueueRecords(updatedQueue);
    setViTranslationDraft('');
    setQueueNotice(
      `Đã xếp bài vào hàng đợi dịch ngược sau ${delayHours} giờ (${formatHoursRemaining(saved.dueAt, Date.now())}).`,
    );
    setPathBStep('queue');
  };

  const handleOpenQueueItem = (item: N3QueueRecord) => {
    setActiveQueueItem(item);
    setRewriteText('');
    setDiffResult(null);
    setChunkItems([]);
    setHarvestSelectedIds([]);
    setHarvestSavedCount(0);
    setQueueNotice(null);
    startedAtRef.current = Date.now();
    setPathBStep('back_en');
  };

  const handleFinalizeSession = async (targetPath: N3Path) => {
    const nowMs = Date.now();
    const durationSec = Math.max(1, Math.round((nowMs - startedAtRef.current) / 1000));
    const calibration = computeCalibrationSummary(chunkItems);
    const rewriteImproved =
      isSecondPass &&
      firstPassMatched !== null &&
      diffResult !== null &&
      diffResult.matchedCount > firstPassMatched;

    const xpOutcome = await awardN3MasteryXp({
      calibrationAccurate: calibration.isAccurate,
      rewriteImproved,
      nowMs,
      persistDailyLedger: false,
    });

    if (targetPath === 'path_b' && activeQueueItem) {
      const status = (diffResult?.coveragePct ?? 0) >= 80 ? 'mastered' : 'practiced';
      await completeBackTranslationQueueItem({
        id: activeQueueItem.id,
        status,
        nowMs,
      });
      setQueueRecords(await listN3Queue());
    }

    const totalChunks = Math.max(1, chunkItems.length);
    const scoreCount = (diffResult?.matchedCount ?? 0) + (diffResult?.acceptableCount ?? 0);

    await attemptRepo.saveSession({
      attempt: {
        gameId: 'n3',
        mode: 'training',
        startedAt: startedAtRef.current,
        endedAt: nowMs,
        score: scoreCount,
        total: totalChunks,
        xp: xpOutcome.totalAwarded,
        items: chunkItems.map((c) => ({
          itemId: c.id,
          correct: c.status !== 'missing_chunk',
        })),
      },
    });
    emitProfileUpdated();

    const accuracyPercent = diffResult?.coveragePct ?? 0;
    const winParts: string[] = [];
    if (diffResult) {
      winParts.push(
        `Giữ được ${diffResult.matchedCount}/${totalChunks} cụm Band 8 và ${diffResult.acceptableCount} diễn đạt tương đương`,
      );
    }
    if (harvestSavedCount > 0) {
      winParts.push(`đã thu hoạch ${harvestSavedCount} cụm vào thẻ V1`);
    }
    if (calibration.isAccurate) {
      winParts.push('tự đánh giá chuẩn xác');
    }
    if (rewriteImproved) {
      winParts.push('bản viết lại lần 2 cải thiện rõ rệt');
    }

    setRecapData({
      scoreLabel: `${scoreCount}/${totalChunks} cụm`,
      xpEarned: xpOutcome.totalAwarded,
      winStatement:
        winParts.length > 0
          ? `${winParts.join(' · ')}.`
          : 'Bạn đã hoàn thành vòng tái tạo đoạn mẫu học thuật.',
      accuracyPercent,
      durationSec,
    });

    if (targetPath === 'path_a') setPathAStep('recap');
    else setPathBStep('recap');
  };

  const calibration = useMemo(() => computeCalibrationSummary(chunkItems), [chunkItems]);

  const renderDiffView = (passage: N3Passage, targetPath: N3Path) => {
    if (!diffResult) return null;
    const harvestLimitReached = harvestSelectedIds.length >= MAX_N3_HARVEST;

    return (
      <div className="space-y-4" data-testid="n3-diff-view">
        {/* Tóm tắt độ phủ cụm & cảnh báo chống học vẹt */}
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                Đối chiếu theo cụm học thuật
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Chạm vào cụm tô màu trên đoạn mẫu hoặc danh sách bên dưới để thu hoạch tối đa {MAX_N3_HARVEST} cụm vào V1.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone="correct">Khớp: {diffResult.matchedCount}</Pill>
              <Pill tone="partial">Khác nhưng ổn: {diffResult.acceptableCount}</Pill>
              <Pill tone="writing">Thiếu cụm hay: {diffResult.missingCount}</Pill>
            </div>
          </div>

          {diffResult.isLikelyRote && (
            <div
              role="status"
              data-testid="n3-rote-warning"
              className="rounded-[var(--radius-md)] border px-3 py-2 text-xs leading-relaxed"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))',
                borderColor: 'var(--color-partial)',
                color: 'var(--color-text)',
              }}
            >
              <strong>Lưu ý chống học vẹt:</strong> Bản viết của bạn trùng gần như nguyên văn đoạn mẫu. Mục tiêu của Back-Translation là làm chủ cụm từ và cấu trúc diễn đạt, không phải chép thuộc lòng 100%.
            </div>
          )}
        </Card>

        {/* 2 khối dọc cuộn đồng bộ (tối ưu iPhone 390, 0 tràn ngang) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <Card padding="md" className="space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-info)' }}>
                Bản viết của bạn ({diffResult.userWordCount} từ)
              </span>
              <Pill tone="info">Cuộn đồng bộ</Pill>
            </div>
            <div
              ref={userScrollRef}
              onScroll={() => syncScroll('user')}
              data-testid="n3-diff-user-block"
              className="max-h-56 overflow-y-auto rounded-[var(--radius-md)] border p-3 reading-prose text-sm leading-relaxed break-words"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {diffResult.userSegments.map((seg, i) => {
                if (seg.tone === 'neutral') return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                const colorVar = seg.tone === 'matched' ? 'var(--color-correct)' : 'var(--color-partial)';
                return (
                  <span
                    key={i}
                    className="rounded px-0.5"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${colorVar} 18%, transparent)`,
                      color: 'var(--color-text)',
                    }}
                  >
                    {seg.text}
                  </span>
                );
              })}
            </div>
          </Card>

          <Card padding="md" className="space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-writing)' }}>
                Đoạn mẫu Band {passage.band} ({diffResult.modelWordCount} từ)
              </span>
              <Pill tone="writing">Chạm cụm để nhặt</Pill>
            </div>
            <div
              ref={modelScrollRef}
              onScroll={() => syncScroll('model')}
              data-testid="n3-diff-model-block"
              className="max-h-56 overflow-y-auto rounded-[var(--radius-md)] border p-3 reading-prose text-sm leading-relaxed break-words"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {diffResult.modelSegments.map((seg, i) => {
                if (!seg.chunkId) return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                const isSelected = harvestSelectedIds.includes(seg.chunkId);
                const toneColor =
                  seg.tone === 'matched'
                    ? 'var(--color-correct)'
                    : seg.tone === 'acceptable'
                      ? 'var(--color-partial)'
                      : 'var(--color-writing)';
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleHarvestChunk(seg.chunkId!)}
                    className="inline rounded px-1 py-0.5 font-semibold cursor-pointer border transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? `color-mix(in srgb, var(--color-vocab) 24%, var(--color-surface))`
                        : `color-mix(in srgb, ${toneColor} 18%, transparent)`,
                      borderColor: isSelected ? 'var(--color-vocab)' : 'transparent',
                      color: 'var(--color-text)',
                    }}
                  >
                    {seg.text}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Danh sách cụm + Tự đánh giá hiệu chuẩn + Thu hoạch ≤ 5 cụm */}
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Scale className="w-4 h-4 shrink-0" style={{ color: 'var(--color-vocab)' }} aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Tự đánh giá khoảng cách diễn đạt & Thu hoạch cụm
                </h3>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Đánh dấu từng cụm là “Tốt ngang” hay “Kém hơn” để hiệu chuẩn cảm giác Band 6 ↔ 8.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone={harvestLimitReached ? 'writing' : 'vocab'}>
                Thu hoạch: {harvestSelectedIds.length}/{MAX_N3_HARVEST}
              </Pill>
              {calibration.accuracyPct !== null && (
                <Pill tone={calibration.isAccurate ? 'correct' : 'partial'}>
                  Hiệu chuẩn: {calibration.accuracyPct}%
                </Pill>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {chunkItems.map((item) => {
              const isHarvested = harvestSelectedIds.includes(item.id);
              const canSelectHarvest = isHarvested || !harvestLimitReached;
              const statusTone =
                item.status === 'matched'
                  ? 'correct'
                  : item.status === 'acceptable_diff'
                    ? 'partial'
                    : 'writing';
              const statusLabel =
                item.status === 'matched'
                  ? 'Khớp cụm'
                  : item.status === 'acceptable_diff'
                    ? 'Khác nhưng ổn'
                    : 'Thiếu cụm hay';

              return (
                <div
                  key={item.id}
                  data-testid={`n3-chunk-row-${item.id}`}
                  className="rounded-[var(--radius-md)] border p-3 space-y-2.5"
                  style={{
                    backgroundColor: isHarvested
                      ? 'color-mix(in srgb, var(--color-vocab) 10%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: isHarvested ? 'var(--color-vocab)' : 'var(--color-border)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                          {item.chunk}
                        </span>
                        <Pill tone={statusTone}>{statusLabel}</Pill>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                        {item.meaningVi} · <span>{item.functionVi}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canSelectHarvest}
                      aria-pressed={isHarvested}
                      data-testid={`n3-harvest-toggle-${item.id}`}
                      onClick={() => toggleHarvestChunk(item.id)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                      style={{
                        backgroundColor: isHarvested
                          ? 'var(--color-vocab)'
                          : 'var(--color-surface)',
                        borderColor: isHarvested ? 'var(--color-vocab)' : 'var(--color-border)',
                        color: isHarvested ? 'var(--color-on-accent)' : 'var(--color-text)',
                      }}
                    >
                      {isHarvested ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isHarvested ? 'Đã chọn' : 'Nhặt thẻ'}</span>
                    </button>
                  </div>

                  {/* Tự đánh giá Calibration */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      Bản viết của bạn so với cụm này:
                    </span>
                    <button
                      type="button"
                      aria-pressed={item.selfRating === 'equal'}
                      data-testid={`n3-rate-equal-${item.id}`}
                      onClick={() => handleRateChunk(item.id, 'equal')}
                      className="min-h-[44px] px-3 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor:
                          item.selfRating === 'equal'
                            ? 'color-mix(in srgb, var(--color-correct) 18%, var(--color-surface))'
                            : 'var(--color-surface)',
                        borderColor:
                          item.selfRating === 'equal'
                            ? 'var(--color-correct)'
                            : 'var(--color-border)',
                        color:
                          item.selfRating === 'equal'
                            ? 'var(--color-correct)'
                            : 'var(--color-text-dim)',
                      }}
                    >
                      Tốt ngang
                    </button>
                    <button
                      type="button"
                      aria-pressed={item.selfRating === 'weaker'}
                      data-testid={`n3-rate-weaker-${item.id}`}
                      onClick={() => handleRateChunk(item.id, 'weaker')}
                      className="min-h-[44px] px-3 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor:
                          item.selfRating === 'weaker'
                            ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                            : 'var(--color-surface)',
                        borderColor:
                          item.selfRating === 'weaker'
                            ? 'var(--color-writing)'
                            : 'var(--color-border)',
                        color:
                          item.selfRating === 'weaker'
                            ? 'var(--color-writing)'
                            : 'var(--color-text-dim)',
                      }}
                    >
                      Kém hơn
                    </button>
                    {item.selfRating && (
                      <span className="text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
                        {item.selfRating === item.referenceVerdict
                          ? 'Khớp nhận định tham chiếu'
                          : `Tham chiếu đánh giá: ${item.referenceVerdict === 'equal' ? 'Tốt ngang' : 'Cần nâng cấp'}`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {harvestSavedCount > 0 && (
            <div
              role="status"
              data-testid="n3-harvest-saved-banner"
              className="rounded-[var(--radius-md)] border px-3 py-2 text-xs font-semibold flex items-center gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))',
                borderColor: 'var(--color-correct)',
                color: 'var(--color-correct)',
              }}
            >
              <BookmarkCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đã đưa {harvestSavedCount} cụm vào hàng đợi ôn tập V1!</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                skill="vocab"
                loading={harvestSaving}
                disabled={harvestSelectedIds.length === 0}
                leftIcon={<BookmarkPlus className="w-4 h-4" />}
                onClick={() => void handleSaveHarvest(passage)}
                data-testid="n3-save-harvest-btn"
              >
                Lưu {harvestSelectedIds.length} cụm vào V1
              </Button>

              {targetPath === 'path_a' && !isSecondPass && (
                <Button
                  variant="ghost"
                  leftIcon={<RotateCcw className="w-4 h-4" />}
                  onClick={handleStartSecondPass}
                  data-testid="n3-second-pass-btn"
                >
                  Viết lại lần 2 (tuỳ chọn)
                </Button>
              )}
            </div>

            <Button
              variant="primary"
              skill="writing"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => void handleFinalizeSession(targetPath)}
              data-testid="n3-finish-session-btn"
            >
              Hoàn thành phiên
            </Button>
          </div>
        </Card>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 p-3 sm:p-4" data-testid="n3-loading">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto p-3 sm:p-4">
        <EmptyState
          title="Chưa nạp được kho đoạn mẫu N3"
          description={loadError}
          action={
            <Button
              variant="primary"
              skill="writing"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => void refreshData()}
            >
              Thử tải lại
            </Button>
          }
        />
      </div>
    );
  }

  if (!currentPassage) {
    return (
      <div className="max-w-3xl mx-auto p-3 sm:p-4">
        <EmptyState
          title="Chưa có đoạn mẫu phù hợp"
          description="Thử chuyển sang chủ đề khác để bắt đầu tái tạo đoạn mẫu Band 8–9."
          action={
            <Button variant="primary" skill="writing" onClick={() => setSelectedTopic('all')}>
              Xem tất cả chủ đề
            </Button>
          }
        />
      </div>
    );
  }

  if ((activePath === 'path_a' && pathAStep === 'recap') || (activePath === 'path_b' && pathBStep === 'recap')) {
    return (
      <div className="p-3 sm:p-4">
        <RecapScreen
          scoreLabel={recapData?.scoreLabel ?? 'Hoàn thành'}
          xpEarned={recapData?.xpEarned ?? 0}
          winStatement={
            recapData?.winStatement ?? 'Bạn đã hoàn thành vòng luyện Back-Translation.'
          }
          accuracyPercent={recapData?.accuracyPercent}
          durationSec={recapData?.durationSec}
          nextTask={nextTask}
          onNextTask={onNextTask}
          onGoToday={() => onExit(recapData)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 p-3 sm:p-4 overflow-x-hidden" data-testid="n3-game-root">
      {isOffline && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border px-3 py-2 text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Đang chạy ngoại tuyến · Toàn bộ kho 120+ đoạn mẫu N3 vẫn hoạt động đầy đủ.</span>
        </div>
      )}

      {/* Thanh chọn Đường A / Đường B */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Pill tone="writing">N3 · Back-Translation</Pill>
            <span className="text-xs truncate" style={{ color: 'var(--color-text-dim)' }}>
              Lấp khoảng cách diễn đạt Band 6 ↔ 8
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={handleNextPassage}
          >
            Đổi đoạn mẫu
          </Button>
        </div>

        <div
          role="tablist"
          aria-label="Chọn đường luyện N3"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePath === 'path_a'}
            data-testid="n3-tab-path-a"
            onClick={() => setActivePath('path_a')}
            className="min-h-[48px] px-3.5 py-2.5 rounded-[var(--radius-md)] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
            style={{
              backgroundColor:
                activePath === 'path_a'
                  ? 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))'
                  : 'var(--color-surface-2)',
              borderColor: activePath === 'path_a' ? 'var(--color-writing)' : 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold flex items-center gap-1.5">
                <FileEdit className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Đường A · Tái tạo từ khoá</span>
              </div>
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Cùng ngày · 10–15 phút
              </div>
            </div>
            <Pill tone={activePath === 'path_a' ? 'writing' : 'neutral'}>4 bước</Pill>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePath === 'path_b'}
            data-testid="n3-tab-path-b"
            onClick={() => {
              setActivePath('path_b');
              setPathBStep('queue');
            }}
            className="min-h-[48px] px-3.5 py-2.5 rounded-[var(--radius-md)] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
            style={{
              backgroundColor:
                activePath === 'path_b'
                  ? 'color-mix(in srgb, var(--color-vocab) 14%, var(--color-surface-2))'
                  : 'var(--color-surface-2)',
              borderColor: activePath === 'path_b' ? 'var(--color-vocab)' : 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold flex items-center gap-1.5">
                <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Đường B · Dịch ngược 24–72h</span>
              </div>
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                2 phiên · Hẹn lịch tự động
              </div>
            </div>
            <Pill tone={queueSplit.due.length > 0 ? 'correct' : 'neutral'}>
              {queueSplit.due.length > 0
                ? `${queueSplit.due.length} đến hạn`
                : `${queueSplit.upcoming.length} đang ủ`}
            </Pill>
          </button>
        </div>
      </Card>

      {/* ==================== ĐƯỜNG A: TÁI TẠO TỪ KHOÁ ==================== */}
      {activePath === 'path_a' && (
        <div className="space-y-4">
          {/* Bước 1: Đọc đoạn mẫu */}
          {pathAStep === 'read' && (
            <Card padding="lg" className="space-y-4" data-testid="n3-path-a-read">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone="writing">Bước 1/4 · Đọc mẫu (2 phút)</Pill>
                  <Pill tone="neutral">{currentPassage.taskType.toUpperCase()}</Pill>
                  <Pill tone="info">Band {currentPassage.band}</Pill>
                  <Pill tone="neutral">{getN3TopicLabelVi(currentPassage.topic)}</Pill>
                  <Pill tone="neutral">{currentPassage.wordCount} từ</Pill>
                </div>

                <select
                  aria-label="Lọc theo chủ đề"
                  value={selectedTopic}
                  onChange={(e) => {
                    setSelectedTopic(e.target.value);
                    setPassageIdx(0);
                  }}
                  className="min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-sm"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <option value="all">Tất cả chủ đề ({passages.length})</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {getN3TopicLabelVi(t)}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className="p-4 rounded-[var(--radius-md)] border reading-prose leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {currentPassage.englishModel}
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Hãy đọc kỹ mạch lập luận và chú ý cách tác giả dùng các cụm danh từ, động từ học thuật thay vì từ đơn giản. Sau bước chọn từ khoá, đoạn mẫu sẽ được gấp lại.
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="primary"
                  skill="writing"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => setPathAStep('keywords')}
                  data-testid="n3-to-keywords-btn"
                >
                  Sang Bước 2 · Chọn từ khoá
                </Button>
              </div>
            </Card>
          )}

          {/* Bước 2: Tóm 3–5 từ khoá */}
          {pathAStep === 'keywords' && (
            <Card padding="lg" className="space-y-4" data-testid="n3-path-a-keywords">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Pill tone="writing">Bước 2/4 · Chốt 3–5 từ khoá neo ý</Pill>
                <Pill tone={selectedKeywords.length <= 4 ? 'correct' : 'partial'}>
                  {selectedKeywords.length} từ khoá ·{' '}
                  {selectedKeywords.length <= 3
                    ? 'Độ khó cao'
                    : selectedKeywords.length <= 5
                      ? 'Chuẩn khuyến nghị'
                      : 'Nhiều gợi ý'}
                </Pill>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Giữ ít từ khoá hơn giúp não phải tự dựng lại cấu trúc câu mạnh mẽ hơn. Chạm để bật/tắt hoặc tự thêm từ khoá riêng của bạn.
              </p>

              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...currentPassage.keywordsSuggest, ...selectedKeywords])).map(
                  (kw) => {
                    const active = selectedKeywords.includes(kw);
                    return (
                      <button
                        key={kw}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleKeyword(kw)}
                        className="min-h-[44px] px-3 py-1.5 rounded-full border text-sm font-medium cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface-2))'
                            : 'var(--color-surface-2)',
                          borderColor: active ? 'var(--color-writing)' : 'var(--color-border)',
                          color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                        }}
                      >
                        {active ? '✓ ' : '+ '}
                        {kw}
                      </button>
                    );
                  },
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={customKeywordInput}
                  onChange={(e) => setCustomKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomKeywords();
                    }
                  }}
                  placeholder="Thêm từ khoá của bạn (ngăn cách bằng dấu phẩy)..."
                  className="flex-1 min-w-[200px] min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
                <Button
                  variant="secondary"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={handleAddCustomKeywords}
                >
                  Thêm
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button variant="ghost" onClick={() => setPathAStep('read')}>
                  Xem lại mẫu
                </Button>
                <Button
                  variant="primary"
                  skill="writing"
                  disabled={selectedKeywords.length === 0}
                  rightIcon={<EyeOff className="w-4 h-4" />}
                  onClick={() => setPathAStep('rewrite')}
                  data-testid="n3-fold-and-write-btn"
                >
                  Gấp mẫu & Viết lại
                </Button>
              </div>
            </Card>
          )}

          {/* Bước 3: Gấp mẫu, viết lại từ từ khoá (sticky chips trên + ô gõ) */}
          {pathAStep === 'rewrite' && (
            <div className="space-y-3" data-testid="n3-path-a-rewrite">
              <div
                className="sticky top-0 z-10 rounded-[var(--radius-md)] border p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-writing)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-writing)' }}>
                    {isSecondPass ? 'Lần viết lại 2 · ' : ''}Từ khoá neo ý (đoạn mẫu đã gấp)
                  </span>
                  <span className="text-xs tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
                    {countWords(rewriteText)} / ~{currentPassage.wordCount} từ
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedKeywords.map((kw) => (
                    <Pill key={kw} tone="writing">
                      {kw}
                    </Pill>
                  ))}
                </div>
              </div>

              <Card padding="md" className="space-y-3">
                <label
                  htmlFor="n3-rewrite-textarea"
                  className="block text-sm font-semibold"
                  style={{ color: 'var(--color-text)' }}
                >
                  Tái tạo lại đoạn văn bằng tiếng Anh (5–8 phút)
                </label>
                <textarea
                  id="n3-rewrite-textarea"
                  data-ui="passage"
                  data-testid="n3-rewrite-textarea"
                  rows={8}
                  value={rewriteText}
                  onChange={(e) => setRewriteText(e.target.value)}
                  placeholder="Viết lại đoạn văn từ các từ khoá ở trên theo mạch ý bạn nhớ..."
                  className="w-full rounded-[var(--radius-md)] border p-3 leading-relaxed resize-y"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button variant="ghost" onClick={() => setPathAStep('keywords')}>
                    Sửa từ khoá
                  </Button>
                  <Button
                    variant="primary"
                    skill="writing"
                    disabled={countWords(rewriteText) < 5}
                    rightIcon={<Sparkles className="w-4 h-4" />}
                    onClick={() => runChunkComparison(currentPassage, rewriteText, 'path_a')}
                    data-testid="n3-compare-btn"
                  >
                    So sánh theo cụm
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* Bước 4: Diff màu & Thu hoạch */}
          {pathAStep === 'diff' && renderDiffView(currentPassage, 'path_a')}
        </div>
      )}

      {/* ==================== ĐƯỜNG B: DỊCH NGƯỢC 24–72H ==================== */}
      {activePath === 'path_b' && (
        <div className="space-y-4">
          {queueNotice && (
            <div
              role="status"
              data-testid="n3-queue-notice"
              className="rounded-[var(--radius-md)] border px-3.5 py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))',
                borderColor: 'var(--color-correct)',
                color: 'var(--color-correct)',
              }}
            >
              <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{queueNotice}</span>
            </div>
          )}

          {pathBStep === 'queue' && (
            <>
              {queueRecords.length === 0 ? (
                <EmptyState
                  title="Hàng đợi dịch ngược đang trống"
                  description="Phiên 1: dịch 1 đoạn mẫu Band 8 sang tiếng Việt (5 phút). Sau 24–72 giờ, app nhắc bạn dịch ngược sang tiếng Anh để lộ rõ khoảng cách collocation."
                  icon={<CalendarClock className="w-7 h-7" />}
                  action={
                    <Button
                      variant="primary"
                      skill="vocab"
                      leftIcon={<ArrowLeftRight className="w-4 h-4" />}
                      onClick={() => {
                        setQueueNotice(null);
                        setPathBStep('translate_vi');
                      }}
                      data-testid="n3-path-b-start-empty-cta"
                    >
                      Dịch mở màn 1 đoạn mẫu
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-4" data-testid="n3-queue-list">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                      Hàng đợi dịch ngược ({queueSplit.due.length} đến hạn · {queueSplit.upcoming.length} đang ủ)
                    </h2>
                    <Button
                      variant="primary"
                      skill="vocab"
                      leftIcon={<Plus className="w-4 h-4" />}
                      onClick={() => {
                        setQueueNotice(null);
                        setPathBStep('translate_vi');
                      }}
                      data-testid="n3-path-b-new-btn"
                    >
                      Dịch thêm đoạn mới
                    </Button>
                  </div>

                  {queueSplit.due.length > 0 && (
                    <Card padding="md" className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Pill tone="correct">Đến hạn dịch ngược ({queueSplit.due.length})</Pill>
                      </div>
                      <div className="space-y-2.5">
                        {queueSplit.due.map((item) => (
                          <div
                            key={item.id}
                            data-testid={`n3-due-item-${item.id}`}
                            className="rounded-[var(--radius-md)] border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderColor: 'var(--color-correct)',
                            }}
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-medium line-clamp-2" style={{ color: 'var(--color-text)' }}>
                                {item.sourceText}
                              </p>
                              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                                {item.noteVi ?? 'Đã đến hạn luyện dịch ngược'}
                              </p>
                            </div>
                            <Button
                              variant="primary"
                              skill="writing"
                              onClick={() => handleOpenQueueItem(item)}
                              data-testid={`n3-practice-due-${item.id}`}
                            >
                              Luyện bài đến hạn
                            </Button>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}

                  {queueSplit.upcoming.length > 0 && (
                    <Card padding="md" className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
                        <span className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                          Đang ủ trí nhớ 24–72h ({queueSplit.upcoming.length})
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {queueSplit.upcoming.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-[var(--radius-md)] border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderColor: 'var(--color-border)',
                            }}
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm line-clamp-2" style={{ color: 'var(--color-text)' }}>
                                {item.sourceText}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
                                <Pill tone="info">{formatHoursRemaining(item.dueAt, Date.now())}</Pill>
                                <span>{item.noteVi}</span>
                              </div>
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleOpenQueueItem(item)}
                              data-testid={`n3-preview-upcoming-${item.id}`}
                            >
                              Dịch thử sớm
                            </Button>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </>
          )}

          {/* Phiên 1 Đường B: Dịch đoạn mẫu sang tiếng Việt */}
          {pathBStep === 'translate_vi' && (
            <Card padding="lg" className="space-y-4" data-testid="n3-path-b-translate">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone="vocab">Đường B · Phiên 1 (5 phút)</Pill>
                  <Pill tone="info">Band {currentPassage.band}</Pill>
                  <Pill tone="neutral">{getN3TopicLabelVi(currentPassage.topic)}</Pill>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={showViReference ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  onClick={() => setShowViReference((v) => !v)}
                >
                  {showViReference ? 'Ẩn gợi ý Việt' : 'Xem gợi ý Việt'}
                </Button>
              </div>

              <div
                className="p-4 rounded-[var(--radius-md)] border reading-prose leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {currentPassage.englishModel}
              </div>

              {showViReference && (
                <div
                  className="p-3 rounded-[var(--radius-md)] border text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface-2))',
                    borderColor: 'var(--color-info)',
                    color: 'var(--color-text)',
                  }}
                >
                  <strong>Gợi ý dàn ý tiếng Việt:</strong> {currentPassage.viReference}
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="n3-vi-draft"
                  className="block text-sm font-semibold"
                  style={{ color: 'var(--color-text)' }}
                >
                  Bản dịch tiếng Việt của bạn (sẽ dùng để dịch ngược sau 24–72h)
                </label>
                <textarea
                  id="n3-vi-draft"
                  data-testid="n3-vi-draft"
                  rows={6}
                  value={viTranslationDraft}
                  onChange={(e) => setViTranslationDraft(e.target.value)}
                  placeholder="Dịch ý đoạn tiếng Anh trên sang tiếng Việt tự nhiên, đủ luận điểm chính..."
                  className="w-full rounded-[var(--radius-md)] border p-3 leading-relaxed resize-y"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                    Hẹn dịch ngược sau:
                  </span>
                  {[24, 48, 72].map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-pressed={delayHours === h}
                      onClick={() => setDelayHours(h)}
                      className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor:
                          delayHours === h
                            ? 'color-mix(in srgb, var(--color-vocab) 18%, var(--color-surface-2))'
                            : 'var(--color-surface-2)',
                        borderColor: delayHours === h ? 'var(--color-vocab)' : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      {h} giờ
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="ghost" onClick={() => setPathBStep('queue')}>
                    Quay lại hàng đợi
                  </Button>
                  <Button
                    variant="primary"
                    skill="vocab"
                    disabled={countWords(viTranslationDraft) < 5}
                    leftIcon={<CalendarClock className="w-4 h-4" />}
                    onClick={() => void handleEnqueuePathB()}
                    data-testid="n3-enqueue-btn"
                  >
                    Lưu lịch {delayHours}h
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {/* Phiên 2 Đường B: Dịch ngược bản tiếng Việt sang tiếng Anh */}
          {pathBStep === 'back_en' && activeQueueItem && activeBackTranslationPassage && (
            <Card padding="lg" className="space-y-4" data-testid="n3-path-b-back-en">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Pill tone="vocab">Đường B · Phiên 2 · Dịch ngược sang tiếng Anh (8 phút)</Pill>
                <span className="text-xs tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
                  {countWords(rewriteText)} từ
                </span>
              </div>

              <div
                className="p-4 rounded-[var(--radius-md)] border space-y-1.5"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-vocab)',
                }}
              >
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-vocab)' }}>
                  Bản dịch tiếng Việt bạn đã viết
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                  {activeQueueItem.sourceText}
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="n3-back-en-textarea"
                  className="block text-sm font-semibold"
                  style={{ color: 'var(--color-text)' }}
                >
                  Dịch ngược sang tiếng Anh học thuật (bản gốc đang ẩn)
                </label>
                <textarea
                  id="n3-back-en-textarea"
                  data-testid="n3-back-en-textarea"
                  rows={8}
                  value={rewriteText}
                  onChange={(e) => setRewriteText(e.target.value)}
                  placeholder="Viết lại đoạn tiếng Anh học thuật tương ứng với bản tiếng Việt ở trên..."
                  className="w-full rounded-[var(--radius-md)] border p-3 leading-relaxed resize-y"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="ghost" onClick={() => setPathBStep('queue')}>
                  Để sau
                </Button>
                <Button
                  variant="primary"
                  skill="writing"
                  disabled={countWords(rewriteText) < 5}
                  rightIcon={<Sparkles className="w-4 h-4" />}
                  onClick={() =>
                    runChunkComparison(activeBackTranslationPassage, rewriteText, 'path_b')
                  }
                  data-testid="n3-back-compare-btn"
                >
                  Đối chiếu với bản gốc
                </Button>
              </div>
            </Card>
          )}

          {/* Diff Đường B */}
          {pathBStep === 'diff' &&
            activeBackTranslationPassage &&
            renderDiffView(activeBackTranslationPassage, 'path_b')}
        </div>
      )}
    </div>
  );
};

export default N3BackTranslation;
