import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  PenTool,
  Trash2,
  X,
} from 'lucide-react';
import { resolveAssetUrl } from '../../core/content/loaders';
import {
  isWritingResult,
  type GradingPacketInput,
  type SrsFeedbackItem,
  type WritingCriteriaBands,
} from '../../core/grading';
import {
  db,
  type EssayRecord,
  type UserItemRecord,
  type UserProfile,
} from '../../core/storage/db';
import { bandRepo } from '../../core/storage/repos/bandRepo';
import { essayRepo, type EssayMetaRecord } from '../../core/storage/repos/essayRepo';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import {
  Button,
  Card,
  LiveCard,
  Mascot,
  Modal,
  Pill,
  Sheet,
  Skeleton,
} from '../../design/components';
import { useFxTier } from '../../design/fx';
import { GradingPanel, type GradingPanelGradedPayload } from '../../games/_shared';
import {
  applyBiasOffsetToBand,
  computeBiasCalibration,
  formatPromptCodeVi,
} from '../../games/w1-essay-lab/engine';

function makeSimpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36).slice(0, 8);
}

const BAND_OPTIONS = [
  3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0,
] as const;

const PROFILE_SUBTABS = [
  { path: '/stats', label: 'Thống kê & Cổng Band' },
  { path: '/library', label: 'Hồ sơ Boss & Sổ Độ Bền' },
  { path: '/portfolio', label: 'Hồ sơ Viết & Nói' },
] as const;

type PortfolioFilter = 'all' | 'task1' | 'task2' | 'awaiting' | 'graded';

function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Biểu tượng màu nhỏ (20×20) cho từng thẻ bài viết — tránh hộp chỉ chữ (M5) mà không đếm trùng M7. */
const EssayMarkSvg: React.FC<{ isTask1: boolean }> = ({ isTask1 }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 20 20"
    aria-hidden="true"
    className="w-5 h-5 shrink-0"
  >
    <rect
      x="1.5"
      y="1.5"
      width="17"
      height="17"
      rx="5"
      fill="color-mix(in srgb, var(--color-writing) 18%, var(--color-surface-2))"
      stroke="var(--color-writing)"
      strokeWidth="1.5"
    />
    {isTask1 ? (
      <>
        <rect x="5" y="10.5" width="2.4" height="4.5" rx="0.8" fill="var(--color-writing)" />
        <rect x="8.8" y="7.5" width="2.4" height="7.5" rx="0.8" fill="var(--color-info)" />
        <rect x="12.6" y="5" width="2.4" height="10" rx="0.8" fill="var(--color-correct)" />
      </>
    ) : (
      <>
        <line x1="5" y1="6.5" x2="15" y2="6.5" stroke="var(--color-writing)" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="5" y1="10" x2="15" y2="10" stroke="var(--color-info)" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="5" y1="13.5" x2="11.5" y2="13.5" stroke="var(--color-correct)" strokeWidth="1.6" strokeLinecap="round" />
      </>
    )}
  </svg>
);

export const PortfolioScreen: React.FC = () => {
  const fx = useFxTier();
  const allowMotion = fx.allowE2Living;

  const [loading, setLoading] = useState(true);
  const [essays, setEssays] = useState<EssayRecord[]>([]);
  const [writingCards, setWritingCards] = useState<UserItemRecord[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeBiasOffset, setActiveBiasOffset] = useState<number>(0);

  const [filter, setFilter] = useState<PortfolioFilter>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [gradingEssayId, setGradingEssayId] = useState<number | null>(null);
  const [essayMetaMap, setEssayMetaMap] = useState<Record<number, EssayMetaRecord>>({});
  const [confirmDeleteEssay, setConfirmDeleteEssay] = useState<EssayRecord | null>(null);
  const [officialSheetEssay, setOfficialSheetEssay] = useState<EssayRecord | null>(null);
  const [officialInput, setOfficialInput] = useState<number>(6.5);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, prof, kvBias, allUserItems] = await Promise.all([
        essayRepo.list(),
        profileRepo.getOrCreate(),
        db.kv.get('grading.biasOffset'),
        db.userItems.toArray().catch(() => [] as UserItemRecord[]),
      ]);
      const metaEntries = await Promise.all(
        list
          .filter((e): e is EssayRecord & { id: number } => e.id !== undefined)
          .map(async (e) => [e.id, await essayRepo.getMeta(e.id)] as const),
      );
      const nextMeta: Record<number, EssayMetaRecord> = {};
      for (const [id, m] of metaEntries) {
        if (m) nextMeta[id] = m;
      }
      const extracted = allUserItems
        .filter((it) => it.source === 'w1' || it.source === 'w2')
        .sort((a, b) => b.createdAt - a.createdAt);

      setEssays(list);
      setWritingCards(extracted);
      setEssayMetaMap(nextMeta);
      setProfile(prof);
      const savedOffset =
        typeof kvBias?.value === 'number'
          ? kvBias.value
          : (prof.writingBiasOffset ?? 0);
      setActiveBiasOffset(savedOffset);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const calibration = useMemo(() => computeBiasCalibration(essays), [essays]);

  const gradedEssays = useMemo(
    () => essays.filter((e) => e.claudeResult !== undefined),
    [essays],
  );

  const awaitingCount = essays.length - gradedEssays.length;

  const avgCriteria = useMemo(() => {
    if (gradedEssays.length === 0) return null;
    const sum = { TR_TA: 0, CC: 0, LR: 0, GRA: 0 };
    for (const e of gradedEssays) {
      const c = e.claudeResult!.criteria;
      sum.TR_TA += c.TR_TA;
      sum.CC += c.CC;
      sum.LR += c.LR;
      sum.GRA += c.GRA;
    }
    const n = gradedEssays.length;
    return {
      TR_TA: Number((sum.TR_TA / n).toFixed(1)),
      CC: Number((sum.CC / n).toFixed(1)),
      LR: Number((sum.LR / n).toFixed(1)),
      GRA: Number((sum.GRA / n).toFixed(1)),
    };
  }, [gradedEssays]);

  const progressionPoints = useMemo(() => {
    return [...gradedEssays]
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(-12)
      .map((e, idx) => ({
        id: e.id ?? idx,
        label: `${e.taskType === 'task1' ? 'T1' : 'T2'} #${idx + 1}`,
        claudeBand: e.claudeResult!.overallBand,
        adjustedBand: applyBiasOffsetToBand(e.claudeResult!.overallBand, activeBiasOffset),
        officialBand: e.officialBand,
      }));
  }, [gradedEssays, activeBiasOffset]);

  const filteredEssays = useMemo(() => {
    return essays.filter((e) => {
      if (filter === 'task1') return e.taskType === 'task1';
      if (filter === 'task2') return e.taskType === 'task2';
      if (filter === 'awaiting') return e.claudeResult === undefined;
      if (filter === 'graded') return e.claudeResult !== undefined;
      return true;
    });
  }, [essays, filter]);

  const handleSaveOfficialBand = useCallback(async () => {
    const essay = officialSheetEssay;
    if (!essay?.id) return;
    if (!Number.isFinite(officialInput) || officialInput < 3 || officialInput > 9) return;

    await essayRepo.update(essay.id, { officialBand: officialInput });
    await bandRepo.add({
      skill: 'W',
      mode: 'exam',
      ts: Date.now(),
      band: officialInput,
      taskType: essay.taskType,
      sourceGameId: 'w1',
    });
    setOfficialSheetEssay(null);
    setToastMsg(
      `Đã lưu điểm thật Band ${officialInput.toFixed(1)} cho ${formatPromptCodeVi(essay.taskType, essay.promptId)}.`,
    );
    await loadData();
  }, [officialSheetEssay, officialInput, loadData]);

  const handleApplyBiasOffset = useCallback(async (offset: number) => {
    await db.kv.put({ key: 'grading.biasOffset', value: offset });
    await profileRepo.update({ writingBiasOffset: offset });
    setActiveBiasOffset(offset);
    setToastMsg(
      offset === 0
        ? 'Đã đặt lại mức hiệu chỉnh về 0.0.'
        : `Đã áp dụng mức hiệu chỉnh ${offset > 0 ? `+${offset.toFixed(1)}` : offset.toFixed(1)} cho Band ước lượng.`,
    );
  }, []);

  const upsertPortfolioSrsItem = useCallback(async (item: SrsFeedbackItem) => {
    const isError = item.kind === 'error';
    const prefix = isError ? 'err' : 'col';
    const face = isError ? 'err_fix' : 'col_gap';
    const itemId = `${prefix}:user_${makeSimpleHash(item.front + item.back)}`;
    await userItemRepo.upsertWithCard(
      {
        id: itemId,
        kind: isError ? 'error' : 'collocation',
        front: item.front,
        back: item.back,
        noteVi: item.noteVi ?? 'Lỗi Writing rút từ Kho bài viết',
        source: 'w1',
      },
      face,
      {
        unlocked: true,
        cardSource: 'essay_feedback',
      },
    );
  }, []);

  const handleGradeAwaitingEssay = useCallback(
    async (essay: EssayRecord, payload: GradingPanelGradedPayload) => {
      if (!essay.id) return;
      const result = payload.postcheck.cleanedResult;
      if (!isWritingResult(result)) return;

      const criteriaBands: WritingCriteriaBands = {
        TR_TA: result.criteria.TR_TA.band,
        CC: result.criteria.CC.band,
        LR: result.criteria.LR.band,
        GRA: result.criteria.GRA.band,
      };
      const overallBand = payload.postcheck.computedOverallBand ?? 6.0;
      const meta = essayMetaMap[essay.id];

      await essayRepo.update(essay.id, {
        claudeResult: {
          overallBand,
          criteria: criteriaBands,
          promptVersion: result.promptVersion,
          rawJson: JSON.stringify(result),
        },
      });

      const canRecordBand =
        !meta?.pasted &&
        !essay.revisionOfId &&
        !meta?.gradedFirstTime &&
        payload.postcheck.allowBandEvidence;

      if (canRecordBand) {
        await bandRepo.add({
          skill: 'W',
          mode: meta?.mode === 'exam' ? 'exam' : 'training',
          ts: Date.now(),
          band: overallBand,
          taskType: essay.taskType,
          sourceGameId: 'w1',
        });
        await essayRepo.saveMeta({
          essayId: essay.id,
          attemptId: meta?.attemptId ?? `att-${essay.promptId.replace(':', '-')}-${essay.id}`,
          pasted: Boolean(meta?.pasted),
          mode: meta?.mode ?? 'training',
          durationSec: meta?.durationSec ?? 0,
          gradedFirstTime: true,
        });
      }

      for (const errItem of result.srsItems.filter((it) => it.kind === 'error')) {
        await upsertPortfolioSrsItem(errItem);
      }

      setGradingEssayId(null);
      setToastMsg(
        `Đã lưu Band ước lượng ${overallBand.toFixed(1)} cho ${formatPromptCodeVi(essay.taskType, essay.promptId)}.`,
      );
      await loadData();
    },
    [essayMetaMap, upsertPortfolioSrsItem, loadData],
  );

  const handleDeleteEssay = useCallback(
    async (id: number) => {
      await essayRepo.remove(id);
      setConfirmDeleteEssay(null);
      setToastMsg('Đã xoá bài viết khỏi Kho bài viết.');
      await loadData();
    },
    [loadData],
  );

  const latestBand = gradedEssays[0]?.claudeResult
    ? applyBiasOffsetToBand(gradedEssays[0].claudeResult.overallBand, activeBiasOffset)
    : null;

  const extractedErrorCount = useMemo(
    () => writingCards.filter((card) => card.kind === 'error').length,
    [writingCards],
  );
  const extractedCollocationCount = useMemo(
    () => writingCards.length - extractedErrorCount,
    [writingCards.length, extractedErrorCount],
  );

  const mascotSay =
    essays.length === 0
      ? 'Viết bài đầu, mở biểu đồ Band!'
      : latestBand !== null
        ? `Band ${latestBand.toFixed(1)} · ${gradedEssays.length} bài đã chấm!`
        : `Đã lưu ${essays.length} bài — chấm ngay nhé!`;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2 sm:py-6 space-y-2.5 sm:space-y-5 pb-10" data-testid="portfolio-screen">
      <style>{`
        @keyframes portfolio-emblem-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        .portfolio-emblem-live {
          animation: portfolio-emblem-float 2.8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .portfolio-emblem-live { animation: none !important; }
        }
        [data-reduced-motion="true"] .portfolio-emblem-live {
          animation: none !important;
        }
      `}</style>

      {/* Thanh chuyển nhanh 3 phân khu Hồ sơ (02-CO-CHE §3.2 #4) */}
      <nav
        aria-label="Phân khu hồ sơ"
        data-testid="profile-subtabs"
        className="flex flex-wrap items-center gap-2"
      >
        {PROFILE_SUBTABS.map((tab) => {
          const active = tab.path === '/portfolio';
          return (
            <Link
              key={tab.path}
              href={tab.path}
              aria-current={active ? 'page' : undefined}
              className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-xs sm:text-sm font-semibold transition-colors"
              style={{
                backgroundColor: active
                  ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))'
                  : 'var(--color-surface)',
                borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Hero Kho bài viết — luôn render ngay (M1 ≥ 15% diện tích khung nhìn, M3 Lexi 72px, M4 sống, D6 1 primary) */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-lg)] border p-2.5 sm:p-5 min-h-[144px] sm:min-h-[195px] md:min-h-[215px] flex flex-col justify-between gap-1.5 sm:gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--color-writing) 14%, transparent), color-mix(in srgb, var(--color-info) 10%, transparent)), url(${resolveAssetUrl('assets/illustrations/welcome.svg')})`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right -10px bottom -10px',
          backgroundSize: 'cover',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, var(--color-surface) 0%, color-mix(in srgb, var(--color-surface) 92%, transparent) 68%, color-mix(in srgb, var(--color-surface) 76%, transparent) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
          <div className="space-y-1.5 sm:space-y-2 min-w-0 flex-1">
            <div className="flex items-center justify-between md:justify-start gap-2 sm:gap-3">
              <Link
                href="/hub"
                className="design-btn min-h-[44px] px-2.5 py-2 -ml-1 rounded-[var(--radius-md)] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold shrink-0 whitespace-nowrap"
                style={{ color: 'var(--color-text-dim)' }}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>18 chế độ</span>
              </Link>
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 ${
                    allowMotion ? 'portfolio-emblem-live' : ''
                  }`}
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-writing) 20%, var(--color-surface-2))',
                    borderColor:
                      'color-mix(in srgb, var(--color-writing) 52%, var(--color-border))',
                  }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/games/w1.webp')}
                    alt=""
                    aria-hidden="true"
                    width={36}
                    height={36}
                    loading="eager"
                    decoding="async"
                    className="w-9 h-9 object-contain"
                  />
                </div>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))',
                    borderColor:
                      'color-mix(in srgb, var(--color-writing) 40%, var(--color-border))',
                    color: 'var(--color-text)',
                  }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/ui/check.webp')}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    loading="eager"
                    decoding="async"
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <span className="truncate">
                    {gradedEssays.length > 0 ? `${gradedEssays.length} đã chấm` : 'Kho bài viết'}
                  </span>
                </span>
              </div>
            </div>

            <div className="space-y-0.5">
              <h1
                className="font-display text-lg sm:text-2xl font-extrabold leading-tight"
                style={{ color: 'var(--color-text)' }}
              >
                Kho bài viết & Tiến bộ Band
              </h1>
              <p className="text-xs sm:text-sm leading-snug" style={{ color: 'var(--color-text-dim)' }}>
                Lưu bài luận, theo dõi tiến bộ Band ước lượng và đối chiếu điểm thật.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-2 sm:gap-2.5 shrink-0">
            <Mascot
              state={essays.length > 0 ? 'vui' : 'co-vu'}
              size={72}
              showBubble={true}
              say={mascotSay}
            />
            <Link
              href="/play/w1"
              data-testid="portfolio-new-essay-btn"
              data-variant="primary"
              className="design-btn min-h-[44px] px-5 py-2.5 rounded-[var(--radius-md)] inline-flex items-center justify-center gap-2 text-sm font-semibold w-full sm:w-auto whitespace-nowrap"
              style={{
                backgroundColor: 'var(--color-writing)',
                color: 'var(--color-on-accent)',
                boxShadow: '0 2px 10px color-mix(in srgb, var(--color-writing) 30%, transparent)',
              }}
            >
              <PenTool className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Viết bài mới</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Thông báo trạng thái trong luồng — không dùng Toast cố định đè thanh điều hướng đáy */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          data-testid="portfolio-status-banner"
          className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface))',
            borderColor: 'color-mix(in srgb, var(--color-correct) 45%, var(--color-border))',
            color: 'var(--color-text)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--color-correct)' }}
              aria-hidden="true"
            />
            <span className="leading-snug">{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Đóng thông báo"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 -my-1 rounded-[var(--radius-sm)] cursor-pointer shrink-0"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 Thẻ KPI (mỗi thẻ có 1 icon Fluent 3D 32×32 ĐỘC NHẤT -> M2 >= 6 trong fold 375x667, M5 = 0, M7 = 0) */}
      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <Skeleton className="h-48" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
            <LiveCard skill="writing" breathing={false} tilt={allowMotion} className="p-2.5 sm:p-4">
              <div className="space-y-0.5 sm:space-y-1">
                <div className="flex items-center justify-between gap-1 text-xs leading-tight" style={{ color: 'var(--color-text-dim)' }}>
                  <span className="font-medium">Tổng bài viết</span>
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/badges/first-essay.webp')}
                    alt=""
                    aria-hidden="true"
                    width={36}
                    height={36}
                    loading="eager"
                    decoding="async"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums leading-tight" style={{ color: 'var(--color-text)' }}>
                  {essays.length}
                </div>
                <div className="text-xs leading-snug break-words" style={{ color: 'var(--color-text-dim)' }}>
                  {gradedEssays.length} chấm · {awaitingCount} chờ
                </div>
              </div>
            </LiveCard>

            <LiveCard skill="info" breathing={false} tilt={allowMotion} className="p-2.5 sm:p-4">
              <div className="space-y-0.5 sm:space-y-1">
                <div className="flex items-center justify-between gap-1 text-xs leading-tight" style={{ color: 'var(--color-text-dim)' }}>
                  <span className="font-medium">Band ước lượng</span>
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/ui/goal.webp')}
                    alt=""
                    aria-hidden="true"
                    width={36}
                    height={36}
                    loading="eager"
                    decoding="async"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums leading-tight" style={{ color: 'var(--color-writing)' }}>
                  {latestBand !== null ? latestBand.toFixed(1) : '—'}
                </div>
                <div className="text-xs leading-snug break-words" style={{ color: 'var(--color-text-dim)' }}>
                  Mục tiêu: {profile?.targetBands.W.toFixed(1) ?? '7.5'}
                </div>
              </div>
            </LiveCard>

            <LiveCard skill="reading" breathing={false} tilt={allowMotion} className="p-2.5 sm:p-4">
              <div className="space-y-0.5 sm:space-y-1">
                <div className="flex items-center justify-between gap-1 text-xs leading-tight" style={{ color: 'var(--color-text-dim)' }}>
                  <span className="font-medium">4 tiêu chí TB</span>
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/ui/chart.webp')}
                    alt=""
                    aria-hidden="true"
                    width={36}
                    height={36}
                    loading="eager"
                    decoding="async"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                </div>
                {avgCriteria ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-xs font-mono pt-0.5">
                    <span className="flex items-center justify-between gap-1 whitespace-nowrap" style={{ color: 'var(--color-text)' }}>
                      <span style={{ color: 'var(--color-text-dim)' }}>TR/TA</span>
                      <strong>{avgCriteria.TR_TA}</strong>
                    </span>
                    <span className="flex items-center justify-between gap-1 whitespace-nowrap" style={{ color: 'var(--color-text)' }}>
                      <span style={{ color: 'var(--color-text-dim)' }}>CC</span>
                      <strong>{avgCriteria.CC}</strong>
                    </span>
                    <span className="flex items-center justify-between gap-1 whitespace-nowrap" style={{ color: 'var(--color-text)' }}>
                      <span style={{ color: 'var(--color-text-dim)' }}>LR</span>
                      <strong>{avgCriteria.LR}</strong>
                    </span>
                    <span className="flex items-center justify-between gap-1 whitespace-nowrap" style={{ color: 'var(--color-text)' }}>
                      <span style={{ color: 'var(--color-text-dim)' }}>GRA</span>
                      <strong>{avgCriteria.GRA}</strong>
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="font-display text-xl sm:text-2xl font-extrabold leading-tight" style={{ color: 'var(--color-text-faint)' }}>
                      —
                    </div>
                    <div className="text-xs leading-snug break-words" style={{ color: 'var(--color-text-dim)' }}>
                      Chưa có bài chấm
                    </div>
                  </>
                )}
              </div>
            </LiveCard>

            <LiveCard skill="vocab" breathing={false} tilt={allowMotion} className="p-2.5 sm:p-4">
              <div className="space-y-0.5 sm:space-y-1">
                <div className="flex items-center justify-between gap-1 text-xs leading-tight" style={{ color: 'var(--color-text-dim)' }}>
                  <span className="font-medium">Thẻ từ & lỗi rút</span>
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/ui/bookmark.webp')}
                    alt=""
                    aria-hidden="true"
                    width={36}
                    height={36}
                    loading="eager"
                    decoding="async"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums leading-tight" style={{ color: 'var(--color-vocab)' }}>
                  {writingCards.length}
                </div>
                <div className="text-xs leading-snug break-words" style={{ color: 'var(--color-text-dim)' }}>
                  {extractedErrorCount} lỗi · {extractedCollocationCount} cụm từ
                </div>
              </div>
            </LiveCard>
          </div>

          {/* Biểu đồ tiến bộ Band ước lượng (khi có bài đã chấm) */}
          {progressionPoints.length > 0 && (
            <Card padding="md" className="space-y-3" data-testid="portfolio-band-chart">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/badges/band-75.webp')}
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    loading="eager"
                    decoding="async"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div>
                    <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                      Biểu đồ tiến bộ Band ước lượng ({progressionPoints.length} bài gần nhất)
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      Cột cam: Band ước lượng · Cột xanh: Đã đối chiếu điểm thật
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
                  Thang 3.0 – 9.0
                </span>
              </div>

              <div className="flex items-end gap-2.5 pt-2 px-1">
                {progressionPoints.map((pt) => {
                  const hasOfficial = pt.officialBand !== undefined;
                  const barBand = hasOfficial ? pt.officialBand! : pt.adjustedBand;
                  const pct = Math.max(14, Math.min(100, ((barBand - 3) / 6) * 100));
                  const showEstCaption = hasOfficial && pt.officialBand !== pt.adjustedBand;
                  return (
                    <div
                      key={pt.id}
                      className="flex-1 flex flex-col items-center justify-end gap-1 min-w-0"
                    >
                      <div className="min-h-[32px] flex flex-col items-center justify-end shrink-0 leading-tight">
                        <span
                          data-testid={`portfolio-band-val-${pt.id}`}
                          className="font-mono text-xs font-bold tabular-nums"
                          style={{
                            color: hasOfficial ? 'var(--color-correct)' : 'var(--color-writing)',
                          }}
                        >
                          {barBand.toFixed(1)}
                        </span>
                        {showEstCaption && (
                          <span
                            className="font-mono text-xs tabular-nums whitespace-nowrap"
                            style={{ color: 'var(--color-text-dim)' }}
                          >
                            ước {pt.adjustedBand.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-[104px] flex items-end justify-center">
                        <div
                          data-testid={`portfolio-band-bar-${pt.id}`}
                          className="w-full max-w-[40px] rounded-t-[var(--radius-sm)] transition-all"
                          style={{
                            height: `${pct}%`,
                            minHeight: '10px',
                            backgroundColor: hasOfficial
                              ? 'var(--color-correct)'
                              : 'var(--color-writing)',
                          }}
                          title={`${pt.label}: Band ước lượng ${pt.claudeBand.toFixed(1)}${
                            hasOfficial ? ` · Điểm thật ${pt.officialBand!.toFixed(1)}` : ''
                          }`}
                        />
                      </div>
                      <span
                        className="text-xs font-mono truncate w-full text-center shrink-0"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        {pt.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Thẻ từ & lỗi đã rút từ W1 / W2 */}
          {writingCards.length > 0 && (
            <Card padding="md" className="space-y-3" data-testid="portfolio-extracted-cards">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/ui/lightbulb.webp')}
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    loading="eager"
                    decoding="async"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div>
                    <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                      Thẻ từ & lỗi đã rút từ bài viết ({writingCards.length})
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      Tự động đưa vào hàng đợi ôn tập hằng ngày để không lặp lỗi cũ
                    </p>
                  </div>
                </div>
                <Link
                  href="/play/v1"
                  className="design-btn min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <span>Ôn thẻ ngay</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {writingCards.slice(0, 6).map((card) => (
                  <div
                    key={card.id}
                    className="rounded-[var(--radius-sm)] border p-3 flex items-start gap-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                    }}
                  >
                    <EssayMarkSvg isTask1={card.kind !== 'error'} />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone={card.kind === 'error' ? 'wrong' : 'vocab'} size="sm">
                          {card.kind === 'error' ? 'Lỗi cần tránh' : 'Cụm từ hay'}
                        </Pill>
                        <span className="font-mono font-semibold" style={{ color: 'var(--color-correct)' }}>
                          {card.back}
                        </span>
                      </div>
                      <p style={{ color: 'var(--color-text-dim)' }}>{card.noteVi}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Bảng đối chiếu điểm ước lượng với Điểm thật (thuần Việt, không lộ docs/07 §6 hay Bias Offset) */}
          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={resolveAssetUrl('assets/icons/fluent/ui/shield.webp')}
                  alt=""
                  aria-hidden="true"
                  width={32}
                  height={32}
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <h2 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Đối chiếu điểm ước lượng với Điểm thật
                </h2>
              </div>
              <Pill tone={calibration.canShowStats ? 'info' : 'neutral'} size="sm">
                {calibration.sampleCount}/5 mẫu đối chiếu
              </Pill>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              {calibration.directionVi}
            </p>

            {calibration.canShowStats && (
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                <span style={{ color: 'var(--color-text)' }}>
                  Chênh lệch trung bình (Điểm thật − Ước lượng):{' '}
                  <strong style={{ color: 'var(--color-info)' }}>
                    {calibration.meanDiff > 0
                      ? `+${calibration.meanDiff.toFixed(2)}`
                      : calibration.meanDiff.toFixed(2)}
                  </strong>
                </span>
                <span style={{ color: 'var(--color-text-dim)' }}>
                  (Task 1: {calibration.task1Count} · Task 2: {calibration.task2Count})
                </span>
              </div>
            )}

            {calibration.shouldSuggestOffset && activeBiasOffset !== calibration.suggestedOffset && (
              <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--color-border)' }}>
                <div className="text-xs" style={{ color: 'var(--color-text)' }}>
                  Đề xuất áp dụng mức hiệu chỉnh{' '}
                  <strong className="font-mono">
                    {calibration.suggestedOffset > 0
                      ? `+${calibration.suggestedOffset.toFixed(1)}`
                      : calibration.suggestedOffset.toFixed(1)}
                  </strong>{' '}
                  cho Band ước lượng (giữ nguyên điểm gốc của từng bài).
                </div>
                <Button
                  variant="secondary"
                  skill="writing"
                  size="sm"
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => void handleApplyBiasOffset(calibration.suggestedOffset)}
                >
                  Xác nhận bật hiệu chỉnh
                </Button>
              </div>
            )}

            {activeBiasOffset !== 0 && (
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleApplyBiasOffset(0)}
                >
                  Đặt lại mức hiệu chỉnh về 0.0
                </Button>
              </div>
            )}
          </Card>

          {/* Bộ lọc bài viết (0 màu cứng D1) */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `Tất cả (${essays.length})`],
                ['task2', 'Bài luận · Task 2'],
                ['task1', 'Biểu đồ · Task 1'],
                ['graded', `Đã chấm (${gradedEssays.length})`],
                ['awaiting', `Chờ chấm (${awaitingCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    filter === key
                      ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                      : 'var(--color-surface)',
                  border:
                    filter === key
                      ? '2px solid var(--color-writing)'
                      : '1px solid var(--color-border)',
                  color: filter === key ? 'var(--color-text)' : 'var(--color-text-dim)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Danh sách bài viết hoặc Trạng thái trống giàu hình ảnh (M5 = 0, D6 = 1 primary) */}
          {filteredEssays.length === 0 ? (
            <Card padding="lg" className="flex flex-col items-center text-center gap-4">
              <img
                src={resolveAssetUrl('assets/illustrations/empty-cards.svg')}
                alt=""
                aria-hidden="true"
                width={156}
                height={108}
                loading="eager"
                decoding="async"
                className="w-36 h-24 object-contain"
              />
              <div className="space-y-1 max-w-md">
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  {essays.length === 0
                    ? 'Chưa có bài viết nào trong Kho bài viết'
                    : 'Không có bài viết nào khớp bộ lọc đang chọn'}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {essays.length === 0
                    ? 'Bắt đầu viết bài Task 1 hoặc Task 2 để lưu trữ, chấm 4 tiêu chí và mở biểu đồ tiến bộ Band.'
                    : 'Hãy chuyển sang bộ lọc Tất cả để xem lại toàn bộ bài viết đã lưu.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/play/w1"
                  className="design-btn min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'color-mix(in srgb, var(--color-writing) 45%, var(--color-border))',
                    color: 'var(--color-text)',
                  }}
                >
                  Mở Phòng luyện viết (W1)
                </Link>
                <Link
                  href="/play/w2"
                  className="design-btn min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  <img
                    src={resolveAssetUrl('assets/icons/fluent/games/w2.webp')}
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    loading="eager"
                    decoding="async"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <span>Luyện viết tốc độ (W2)</span>
                </Link>
              </div>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredEssays.map((essay) => {
                const isExpanded = expandedId === essay.id;
                return (
                  <Card key={essay.id} padding="md" className="space-y-3" data-testid={`portfolio-essay-${essay.id}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <EssayMarkSvg isTask1={essay.taskType === 'task1'} />
                          <Pill tone="writing" size="sm">
                            {essay.taskType === 'task1' ? 'Biểu đồ · Task 1' : 'Bài luận · Task 2'}
                          </Pill>
                          <span className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                            {formatPromptCodeVi(essay.taskType, essay.promptId)}
                          </span>
                          <span className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
                            {formatShortDate(essay.createdAt)} · {essay.wordCount} từ
                          </span>
                          {essay.revisionOfId && (
                            <Pill tone="vocab" size="sm">
                              Bản sửa
                            </Pill>
                          )}
                          {essay.claudeResult ? (
                            <Pill tone="info" size="sm">
                              Band ước lượng: {essay.claudeResult.overallBand.toFixed(1)}
                            </Pill>
                          ) : (
                            <Pill tone="partial" size="sm">
                              Chờ chấm
                            </Pill>
                          )}
                          {essay.officialBand !== undefined && (
                            <Pill tone="correct" size="sm">
                              Điểm thật: {essay.officialBand.toFixed(1)}
                            </Pill>
                          )}
                        </div>

                        {essay.claudeResult && (
                          <div
                            className="flex flex-wrap items-center gap-3 text-xs font-mono"
                            style={{ color: 'var(--color-text-dim)' }}
                          >
                            <span>
                              {essay.taskType === 'task1' ? 'TA' : 'TR'}:{' '}
                              <strong style={{ color: 'var(--color-text)' }}>
                                {essay.claudeResult.criteria.TR_TA.toFixed(1)}
                              </strong>
                            </span>
                            <span>
                              CC:{' '}
                              <strong style={{ color: 'var(--color-text)' }}>
                                {essay.claudeResult.criteria.CC.toFixed(1)}
                              </strong>
                            </span>
                            <span>
                              LR:{' '}
                              <strong style={{ color: 'var(--color-text)' }}>
                                {essay.claudeResult.criteria.LR.toFixed(1)}
                              </strong>
                            </span>
                            <span>
                              GRA:{' '}
                              <strong style={{ color: 'var(--color-text)' }}>
                                {essay.claudeResult.criteria.GRA.toFixed(1)}
                              </strong>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!essay.claudeResult && essay.id !== undefined && (
                          <Button
                            variant="secondary"
                            skill="writing"
                            size="sm"
                            onClick={() =>
                              setGradingEssayId(gradingEssayId === essay.id ? null : essay.id!)
                            }
                          >
                            {gradingEssayId === essay.id ? 'Đóng khung chấm' : 'Chấm với Claude'}
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Award className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setOfficialSheetEssay(essay);
                            setOfficialInput(
                              essay.officialBand ?? essay.claudeResult?.overallBand ?? 6.5,
                            );
                          }}
                          data-testid={`portfolio-official-btn-${essay.id}`}
                        >
                          {essay.officialBand !== undefined ? 'Sửa điểm thật' : 'Nhập điểm thật'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedId(isExpanded ? null : (essay.id ?? null))}
                          rightIcon={
                            isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )
                          }
                        >
                          Xem bài
                        </Button>
                        {essay.id !== undefined && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEssay(essay)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[var(--radius-sm)] border cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-surface-2)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text-dim)',
                            }}
                            aria-label="Xoá bài viết"
                            title="Xoá bài viết"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Khung chấm inline cho bài đang chờ chấm (W1-06) */}
                    {!essay.claudeResult &&
                      essay.id !== undefined &&
                      gradingEssayId === essay.id &&
                      (() => {
                        const meta = essayMetaMap[essay.id];
                        const packetInput: GradingPacketInput = {
                          kind: essay.taskType,
                          attemptId:
                            meta?.attemptId ??
                            `att-${essay.promptId.replace(':', '-')}-${essay.id}`,
                          promptText: `${formatPromptCodeVi(essay.taskType, essay.promptId)}`,
                          essayText: essay.text,
                          durationSec: meta?.durationSec ?? 0,
                          mode: meta?.mode ?? 'training',
                        };
                        return (
                          <GradingPanel
                            key={packetInput.attemptId}
                            packetInput={packetInput}
                            sourceText={essay.text}
                            skill="writing"
                            hidePrimaryVariant={true}
                            onGraded={(payload) => void handleGradeAwaitingEssay(essay, payload)}
                            onAddSrsItem={(item) => void upsertPortfolioSrsItem(item)}
                          />
                        );
                      })()}

                    {/* Nội dung đầy đủ bài viết */}
                    {isExpanded && (
                      <div
                        className="pt-3 border-t space-y-2"
                        style={{ borderColor: 'var(--color-border)' }}
                      >
                        <div
                          className="flex items-center gap-1.5 text-xs font-semibold"
                          style={{ color: 'var(--color-text-dim)' }}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Nội dung bài làm</span>
                        </div>
                        <p
                          className="reading-prose text-sm sm:text-base leading-relaxed whitespace-pre-line"
                          style={{ color: 'var(--color-text)' }}
                        >
                          {essay.text}
                        </p>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Sheet chọn điểm thi thật thay cho <select> gốc (D10) */}
      <Sheet
        open={officialSheetEssay !== null}
        onClose={() => setOfficialSheetEssay(null)}
        title="Nhập điểm thi thật / giám khảo chấm"
        subtitle={
          officialSheetEssay
            ? `${formatPromptCodeVi(officialSheetEssay.taskType, officialSheetEssay.promptId)} · dùng để hiệu chỉnh độ sát của Band ước lượng`
            : undefined
        }
        side="bottom"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOfficialSheetEssay(null)}>
              Huỷ
            </Button>
            <Button
              variant="secondary"
              skill="writing"
              size="sm"
              onClick={() => void handleSaveOfficialBand()}
              data-testid="portfolio-save-official-btn"
            >
              Lưu điểm thật ({officialInput.toFixed(1)})
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap gap-2">
          {BAND_OPTIONS.map((b) => {
            const selected = officialInput === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={selected}
                onClick={() => setOfficialInput(b)}
                className="min-h-[44px] min-w-[68px] px-3 py-2 rounded-full text-sm font-mono font-bold border cursor-pointer"
                style={{
                  backgroundColor: selected ? 'var(--color-writing)' : 'var(--color-surface-2)',
                  borderColor: selected ? 'var(--color-writing)' : 'var(--color-border)',
                  color: selected ? 'var(--color-on-accent)' : 'var(--color-text)',
                }}
              >
                {b.toFixed(1)}
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* Modal xác nhận xoá bài viết */}
      <Modal
        open={confirmDeleteEssay !== null}
        onClose={() => setConfirmDeleteEssay(null)}
        title="Xoá bài viết này?"
      >
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            Bài viết{' '}
            <strong style={{ color: 'var(--color-text)' }}>
              {confirmDeleteEssay
                ? formatPromptCodeVi(confirmDeleteEssay.taskType, confirmDeleteEssay.promptId)
                : ''}
            </strong>{' '}
            ({confirmDeleteEssay?.wordCount ?? 0} từ) sẽ bị xoá vĩnh viễn khỏi Kho bài viết.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteEssay(null)}>
              Huỷ
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (confirmDeleteEssay?.id !== undefined) {
                  void handleDeleteEssay(confirmDeleteEssay.id);
                }
              }}
            >
              Xoá bài viết
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default PortfolioScreen;
