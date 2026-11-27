import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  Award,
  CheckCircle2,
  Clock,
  Layers,
  Snowflake,
  Star,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  Mascot,
  Pill,
  Skeleton,
  Toast,
} from '../../design/components';
import { getCardMastery, type MasteryStage } from '../../core/srs/faces';
import {
  getStabilityVaultTier,
  STABILITY_VAULT_TIERS,
  type SRSCard,
  type StabilityVaultTierId,
} from '../../core/srs/fsrsAdapter';
import {
  estimateAllBands,
  type BandEstimateReport,
  type BandEvidence,
  type IeltsSkill,
  type SourceProvenanceTier,
} from '../../core/band/estimator';
import {
  BAND_GATE_LEVELS,
  gateToPhase,
  readBandGateStore,
  type BandGateStore,
  type StudyPhase,
} from '../../core/band/bandGate';
import { bandRepo } from '../../core/storage/repos/bandRepo';
import {
  computeMasteryMetrics,
  type MasteryMetrics,
} from '../../core/gamification/mastery';
import {
  displayStreakCount,
  MAX_STREAK_FREEZES,
  type StreakEvent,
} from '../../core/gamification/streak';
import { xpToLevel } from '../../core/gamification/xp';
import {
  computeFourStrands,
  inferStudyPhaseFromProfile,
  type FourStrandsSummary,
  type StrandId,
} from '../../core/planner/today';
import {
  db,
  type AttemptRecord,
  type UserProfile,
} from '../../core/storage/db';
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { essayRepo } from '../../core/storage/repos/essayRepo';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import { recordingRepo } from '../../core/storage/repos/recordingRepo';
import { getGameById } from '../../games/registry';
import { MilestoneRituals } from '../../games/_shared/charms';
import { useAsyncData } from '../shared/useAsyncData';
import { ScreenErrorState } from '../shared/ScreenErrorState';

interface BadgeTileDef {
  id: string;
  file: string;
  titleVi: string;
  requirementVi: string;
  check: (ctx: {
    streakLongest: number;
    matureOrMastered: number;
    essaysCount: number;
    recordingsCount: number;
    overallBand: number | null;
    unlockedIds: ReadonlySet<string>;
  }) => boolean;
}

const BADGE_TILES: readonly BadgeTileDef[] = [
  {
    id: 'streak-7',
    file: 'streak-7.webp',
    titleVi: 'Nhịp 7 ngày',
    requirementVi: 'Chuỗi học 7 ngày liên tiếp',
    check: (c) => c.streakLongest >= 7 || c.unlockedIds.has('streak_7'),
  },
  {
    id: 'streak-30',
    file: 'streak-30.webp',
    titleVi: 'Thói quen 30 ngày',
    requirementVi: 'Chuỗi học 30 ngày liên tiếp',
    check: (c) => c.streakLongest >= 30 || c.unlockedIds.has('streak_30'),
  },
  {
    id: 'streak-100',
    file: 'streak-100.webp',
    titleVi: 'Kỷ luật 100 ngày',
    requirementVi: 'Chuỗi học 100 ngày liên tiếp',
    check: (c) => c.streakLongest >= 100,
  },
  {
    id: 'cards-100',
    file: 'cards-100.webp',
    titleVi: '100 thẻ vững',
    requirementVi: '100 thẻ đạt Khá vững trở lên',
    check: (c) => c.matureOrMastered >= 100 || c.unlockedIds.has('vocab_100_mature'),
  },
  {
    id: 'cards-500',
    file: 'cards-500.webp',
    titleVi: '500 thẻ vững',
    requirementVi: '500 thẻ đạt Khá vững trở lên',
    check: (c) => c.matureOrMastered >= 500,
  },
  {
    id: 'cards-1000',
    file: 'cards-1000.webp',
    titleVi: '1.000 thẻ học thuật',
    requirementVi: '1.000 thẻ đạt Khá vững trở lên',
    check: (c) => c.matureOrMastered >= 1000,
  },
  {
    id: 'first-essay',
    file: 'first-essay.webp',
    titleVi: 'Bài luận đầu tiên',
    requirementVi: 'Hoàn thành 1 bài Writing W1',
    check: (c) => c.essaysCount >= 1 || c.unlockedIds.has('essay_reviser'),
  },
  {
    id: 'first-speaking',
    file: 'first-speaking.webp',
    titleVi: 'Phiên nói đầu tiên',
    requirementVi: 'Hoàn thành 1 bản thu Speaking',
    check: (c) => c.recordingsCount >= 1,
  },
  {
    id: 'band-65',
    file: 'band-65.webp',
    titleVi: 'Cột mốc 6.5',
    requirementVi: 'Overall ước lượng ≥ 6.5',
    check: (c) => c.overallBand !== null && c.overallBand >= 6.5,
  },
  {
    id: 'band-70',
    file: 'band-70.webp',
    titleVi: 'Cột mốc 7.0',
    requirementVi: 'Overall ước lượng ≥ 7.0',
    check: (c) => (c.overallBand !== null && c.overallBand >= 7.0) || c.unlockedIds.has('band_7_0'),
  },
  {
    id: 'band-75',
    file: 'band-75.webp',
    titleVi: 'Cột mốc 7.5',
    requirementVi: 'Overall ước lượng ≥ 7.5',
    check: (c) => c.overallBand !== null && c.overallBand >= 7.5,
  },
  {
    id: 'band-80',
    file: 'band-80.webp',
    titleVi: 'Đích đến 8.0',
    requirementVi: 'Overall ước lượng ≥ 8.0 Academic',
    check: (c) => (c.overallBand !== null && c.overallBand >= 8.0) || c.unlockedIds.has('band_8_0'),
  },
];

const MASTERY_META: ReadonlyArray<{
  stage: MasteryStage;
  label: string;
  color: string;
}> = [
  { stage: 'new', label: 'Mới', color: 'var(--color-text-faint)' },
  { stage: 'learning', label: 'Đang học', color: 'var(--color-partial)' },
  { stage: 'young', label: 'Mới quen', color: 'var(--color-listening)' },
  { stage: 'mature', label: 'Khá vững', color: 'var(--color-reading)' },
  { stage: 'mastered', label: 'Rất vững', color: 'var(--color-vocab)' },
];

const STRAND_COLORS: Record<StrandId, string> = {
  input: 'var(--color-listening)',
  output: 'var(--color-writing)',
  language: 'var(--color-vocab)',
  fluency: 'var(--color-reading)',
};

const STRAND_ICONS: Record<StrandId, string> = {
  input: 'assets/icons/fluent/ui/compass.webp',
  output: 'assets/icons/fluent/ui/lightbulb.webp',
  language: 'assets/icons/fluent/ui/bookmark.webp',
  fluency: 'assets/icons/fluent/ui/clock.webp',
};

const STABILITY_TIER_COLORS: Record<StabilityVaultTierId, string> = {
  seed: 'var(--color-text-faint)',
  rooting: 'var(--color-partial)',
  steady: 'var(--color-listening)',
  fluent: 'var(--color-reading)',
  diamond: 'var(--color-vocab)',
};

const STABILITY_TIER_ICONS: Record<StabilityVaultTierId, string> = {
  seed: 'assets/icons/vault/tier_1_seedling.webp',
  rooting: 'assets/icons/vault/tier_2_potted_plant.webp',
  steady: 'assets/icons/vault/tier_3_deciduous_tree.webp',
  fluent: 'assets/icons/vault/tier_4_cherry_blossom.webp',
  diamond: 'assets/icons/vault/tier_5_gem_stone.webp',
};

const SKILL_META_LIST: ReadonlyArray<{
  id: IeltsSkill;
  label: string;
  colorVar: string;
  iconPath: string;
}> = [
  { id: 'L', label: 'Listening', colorVar: 'var(--color-listening)', iconPath: 'assets/icons/zones/zone_3_listening.webp' },
  { id: 'R', label: 'Reading', colorVar: 'var(--color-reading)', iconPath: 'assets/icons/zones/zone_2_reading.webp' },
  { id: 'W', label: 'Writing', colorVar: 'var(--color-writing)', iconPath: 'assets/icons/zones/zone_4_writing.webp' },
  { id: 'S', label: 'Speaking', colorVar: 'var(--color-speaking)', iconPath: 'assets/icons/zones/zone_5_speaking.webp' },
];

const PROFILE_SUBTABS = [
  { path: '/stats', label: 'Thống kê & Cổng Band' },
  { path: '/library', label: 'Hồ sơ Boss & Sổ Độ Bền' },
  { path: '/portfolio', label: 'Hồ sơ Viết & Nói' },
] as const;

interface StatsPayload {
  profile: UserProfile;
  cards: SRSCard[];
  attempts: AttemptRecord[];
  essaysCount: number;
  recordingsCount: number;
  masteryMetrics: MasteryMetrics;
  fourStrands: FourStrandsSummary;
  activeTurnRatio: number | null;
  pendingStreak: StreakEvent | null;
  strictBandReport: BandEstimateReport;
  bandGates: BandGateStore;
  studyPhase: StudyPhase;
}

export const StatsScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const [streakToast, setStreakToast] = useState<StreakEvent | null>(null);
  const baseUrl = import.meta.env.BASE_URL;

  const loadStats = useCallback(async (): Promise<StatsPayload> => {
    const now = new Date();
    const [
      profile,
      cards,
      reviews,
      allRecentAttempts,
      essays,
      recordings,
      turnSummary,
      pendingStreak,
      bandSnapshots,
      bandGates,
    ] = await Promise.all([
      profileRepo.getOrCreate(),
      cardRepo.getAll(),
      db.reviews.toArray(),
      attemptRepo.getRecent({ limit: 80 }),
      essayRepo.list(),
      recordingRepo.list(),
      attemptRepo.getTurnKindSummary(now.getTime() - 7 * 86_400_000),
      attemptRepo.consumePendingStreakEvent(),
      bandRepo.list({ limit: 200 }),
      readBandGateStore(),
    ]);

    const masteryMetrics = computeMasteryMetrics(cards, reviews);
    const fourStrands = computeFourStrands(
      allRecentAttempts.map((a) => ({
        gameId: a.gameId,
        startedAt: a.startedAt,
        endedAt: a.endedAt,
        mode: a.mode,
      })),
      now,
      7,
    );

    const evidence: BandEvidence[] = bandSnapshots.map((snap) => {
      const ext = snap as unknown as {
        provenanceTier?: SourceProvenanceTier;
        isFirstAttempt?: boolean;
      };
      const isProductiveGraded =
        (snap.skill === 'W' || snap.skill === 'S') &&
        typeof snap.band === 'number' &&
        (snap.sourceGameId === 'w1' || snap.sourceGameId === 's1' || snap.mode === 'claude' || snap.mode === 'official');
      const normalizedMode = isProductiveGraded
        ? snap.mode === 'official'
          ? 'official'
          : 'claude'
        : snap.mode;
      return {
        skill: snap.skill,
        ts: snap.ts,
        mode: normalizedMode,
        correct: snap.correct,
        total: snap.total,
        band: snap.band,
        taskType: snap.taskType,
        sourceGameId: snap.sourceGameId,
        provenanceTier: ext.provenanceTier,
        isFirstAttempt: ext.isFirstAttempt,
      };
    });

    const strictBandReport = estimateAllBands(evidence, {
      now,
      writingBiasOffset: profile.writingBiasOffset ?? 0,
      strictGoldFirstAttempt: true,
      allowPlacementFallback: false,
    });

    const phaseOrder: Record<StudyPhase, number> = { 'G-A': 0, 'G-B': 1, 'G-C': 2, 'G-D': 3 };
    const profilePhase = inferStudyPhaseFromProfile({
      targetBands: profile.targetBands,
      estimatedBands: {
        L: profile.estimatedBands.L,
        R: profile.estimatedBands.R,
        W: profile.estimatedBands.W,
        S: profile.estimatedBands.S,
      },
    });
    const unlockedPhases: StudyPhase[] = [];
    for (const sk of ['L', 'R', 'W', 'S'] as const) {
      const unlocked = bandGates.skills[sk].unlockedGates;
      if (unlocked.length > 0) {
        unlockedPhases.push(gateToPhase(unlocked[unlocked.length - 1]));
      }
    }
    let studyPhase: StudyPhase = profilePhase;
    if (unlockedPhases.length === 4) {
      studyPhase = unlockedPhases.reduce(
        (acc, p) => (phaseOrder[p] < phaseOrder[acc] ? p : acc),
        'G-D' as StudyPhase,
      );
    } else if (unlockedPhases.length > 0) {
      const gateLowest = unlockedPhases.reduce(
        (acc, p) => (phaseOrder[p] < phaseOrder[acc] ? p : acc),
        'G-D' as StudyPhase,
      );
      studyPhase = phaseOrder[gateLowest] >= phaseOrder[profilePhase] ? gateLowest : profilePhase;
    }

    return {
      profile,
      cards,
      attempts: allRecentAttempts.slice(0, 15),
      essaysCount: essays.length,
      recordingsCount: recordings.length,
      masteryMetrics,
      fourStrands,
      activeTurnRatio: turnSummary.activeRatio,
      pendingStreak,
      strictBandReport,
      bandGates,
      studyPhase,
    };
  }, []);

  const { data, loading, error, reload } = useAsyncData(loadStats, [loadStats]);

  useEffect(() => {
    if (data?.pendingStreak) {
      setStreakToast(data.pendingStreak);
    }
  }, [data?.pendingStreak]);

  const masteryCounts = useMemo(() => {
    const counts: Record<MasteryStage, number> = {
      new: 0,
      learning: 0,
      young: 0,
      mature: 0,
      mastered: 0,
    };
    for (const card of data?.cards ?? []) {
      counts[getCardMastery(card)] += 1;
    }
    return counts;
  }, [data?.cards]);

  const stabilityVaultCounts = useMemo(() => {
    const counts: Record<StabilityVaultTierId, number> = {
      seed: 0,
      rooting: 0,
      steady: 0,
      fluent: 0,
      diamond: 0,
    };
    for (const card of data?.cards ?? []) {
      const tier = getStabilityVaultTier(card.stability);
      counts[tier.id] += 1;
    }
    return counts;
  }, [data?.cards]);

  const badgeContext = useMemo(() => {
    const unlockedIds = new Set(data?.profile.badges ?? []);
    return {
      streakLongest: Math.max(
        data?.profile.streak.count ?? 0,
        data?.profile.streak.longest ?? 0,
      ),
      matureOrMastered: masteryCounts.mature + masteryCounts.mastered,
      essaysCount: data?.essaysCount ?? 0,
      recordingsCount: data?.recordingsCount ?? 0,
      overallBand: data?.strictBandReport.overall ?? data?.profile.estimatedBands.overall ?? null,
      unlockedIds,
    };
  }, [data, masteryCounts.mastered, masteryCounts.mature]);

  if (error) {
    return (
      <ScreenErrorState
        title="Không tải được trang Thống kê"
        error={error}
        code="ERR-STATS-LOAD"
        onRetry={() => void reload()}
      />
    );
  }

  const profile = data?.profile;
  const cards = data?.cards ?? [];
  const attempts = data?.attempts ?? [];
  const masteryMetrics = data?.masteryMetrics;
  const fourStrands = data?.fourStrands;
  const activeTurnRatio = data?.activeTurnRatio ?? null;
  const totalCards = cards.length;
  const levelInfo = xpToLevel(profile?.xp ?? 0);
  const currentStreak = profile ? displayStreakCount(profile.streak) : 0;
  const unlockedBadgesCount = BADGE_TILES.filter((b) => b.check(badgeContext)).length;
  const delayedRatePct =
    masteryMetrics && masteryMetrics.delayedRetention.rate !== null
      ? Math.round(masteryMetrics.delayedRetention.rate * 100)
      : null;
  const mascotSay = data
    ? `${data.profile.xp.toLocaleString('vi-VN')} XP · ${unlockedBadgesCount}/12 huy hiệu!`
    : 'Xem tiến độ học nào!';

  return (
    <div className="space-y-4 sm:space-y-6 pb-10">
      {streakToast && (
        <Toast
          tone="info"
          title={
            streakToast.freezeUsed
              ? `Đóng băng đã cứu chuỗi ${streakToast.count} ngày của bạn!`
              : `Nhận thêm +1 lượt đóng băng chuỗi (${streakToast.freezes}/${MAX_STREAK_FREEZES})`
          }
          description={
            streakToast.freezeUsed
              ? `Ngày ${streakToast.protectedDate ?? 'hôm qua'} đã được bảo vệ tự động.`
              : 'Mỗi 7 ngày học đều sẽ tích thêm 1 lượt bảo vệ chuỗi.'
          }
          onDismiss={() => setStreakToast(null)}
        />
      )}

      {/* Nghi thức lên cấp & mở khoá huy hiệu mới (≥ 3 kênh) */}
      <MilestoneRituals baselineWhenMissing="profile" triggerKey={profile?.xp ?? 0} />

      {/* Thanh chuyển nhanh 3 phân khu Hồ sơ (02-CO-CHE §3.2 #4) */}
      <nav
        aria-label="Phân khu hồ sơ"
        data-testid="profile-subtabs"
        className="flex flex-wrap items-center gap-2"
      >
        {PROFILE_SUBTABS.map((tab) => {
          const active = tab.path === '/stats';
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

      {/* Hero Thống kê (render ngay cả khi đang tải KPI để Lexi không bị mount trễ/cắt chữ) */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-lg)] border p-3.5 sm:p-5 min-h-[155px] md:min-h-[205px] flex flex-col justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--color-listening) 12%, transparent), color-mix(in srgb, var(--color-vocab) 10%, transparent)), url(${baseUrl}assets/illustrations/placement.svg)`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right -12px bottom -12px',
          backgroundSize: 'cover',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, var(--color-surface) 0%, color-mix(in srgb, var(--color-surface) 92%, transparent) 70%, color-mix(in srgb, var(--color-surface) 78%, transparent) 100%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/check.webp`}
                alt=""
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <Pill tone="info" icon={<Star className="w-3.5 h-3.5" />}>
                Cấp {levelInfo.level}
              </Pill>
              <Pill tone="vocab" icon={<Award className="w-3.5 h-3.5" />}>
                {unlockedBadgesCount} / {BADGE_TILES.length} huy hiệu
              </Pill>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Thống kê & Tiến độ
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Theo dõi chuỗi ngày học, cấp độ XP, số từ vững sau 7 ngày, cân bằng 4 mạch và 12 huy
              hiệu.
            </p>
          </div>
          <Mascot
            state={currentStreak >= 7 ? 'an-mung' : 'co-vu'}
            size={76}
            say={mascotSay}
            className="shrink-0"
          />
        </div>
      </div>

      {loading || !profile || !masteryMetrics || !fourStrands ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <Skeleton lines={5} />
        </div>
      ) : (
        <>

      {/* 4 KPI tổng quan (mỗi thẻ 1 icon Fluent 3D riêng biệt) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
            <span>Chuỗi hiện tại</span>
            <img
              src={`${baseUrl}assets/icons/fluent/ui/rocket.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
          </div>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
          >
            {currentStreak} ngày
          </div>
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--color-listening)' }}>
            <Snowflake className="w-3.5 h-3.5 shrink-0" />
            <span>
              {profile.streak.freezes}/{MAX_STREAK_FREEZES} đóng băng
            </span>
          </div>
        </Card>

        <Card padding="md" className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
            <span>Kỷ lục chuỗi</span>
            <img
              src={`${baseUrl}assets/icons/fluent/ui/party.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
          </div>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
          >
            {Math.max(profile.streak.count, profile.streak.longest)} ngày
          </div>
          <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
            {profile.streak.freezeUsedDates.length > 0
              ? `Đã cứu ${profile.streak.freezeUsedDates.length} lần`
              : 'Chuỗi dài nhất từng đạt'}
          </div>
        </Card>

        <Card padding="md" className="space-y-1.5" data-testid="stats-level-card">
          <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
            <span>Cấp {levelInfo.level} · Tổng XP</span>
            <img
              src={`${baseUrl}assets/icons/fluent/ui/xp.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
          </div>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
          >
            {profile.xp.toLocaleString('vi-VN')}
          </div>
          <div className="space-y-1">
            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface-2)' }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round(levelInfo.progress * 100)}%`,
                  backgroundColor: 'var(--color-partial)',
                }}
              />
            </div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
              {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP lên cấp {levelInfo.level + 1}
            </div>
          </div>
        </Card>

        <Card padding="md" className="space-y-1.5" data-testid="stats-mastered-card">
          <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--color-text-dim)' }}>
            <span>Từ vững (≥ 21 ngày)</span>
            <img
              src={`${baseUrl}assets/icons/fluent/ui/shield.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
          </div>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
          >
            {masteryMetrics.masteredCount}
          </div>
          <div className="text-xs" style={{ color: 'var(--color-reading)' }}>
            {delayedRatePct !== null
              ? `Giữ nhớ ≥ 7 ngày: ${delayedRatePct}% (${masteryMetrics.delayedRetention.correct}/${masteryMetrics.delayedRetention.total})`
              : `${totalCards} thẻ đang theo dõi`}
          </div>
        </Card>
      </div>

      {/* Tiến độ 4 Cổng Band (6.5 → 8.0) & Band chuẩn từ X1 Chuẩn Vàng lần đầu */}
      <Card padding="lg" className="space-y-4" data-testid="stats-band-gates">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/zones/zone_6_arena_exam.webp`}
              alt=""
              width={36}
              height={36}
              loading="eager"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Tiến độ 4 Cổng Band (6.5 → 8.0)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Band Nghe/Đọc chuẩn chỉ tính từ lần thi đầu tiên ở Phòng thi X1 (đề Chuẩn Vàng).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="info">Giai đoạn {data.studyPhase}</Pill>
            <Pill tone="vocab">
              Overall chuẩn:{' '}
              {data.strictBandReport.overall !== null
                ? `Band ${data.strictBandReport.overall.toFixed(1)}`
                : 'Chưa đủ dữ liệu'}
            </Pill>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SKILL_META_LIST.map((sk) => {
            const est = data.strictBandReport[sk.id];
            const unlocked = new Set(data.bandGates.skills[sk.id].unlockedGates);
            return (
              <div
                key={sk.id}
                data-testid={`stats-band-gate-${sk.id}`}
                className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={`${baseUrl}${sk.iconPath}`}
                      alt=""
                      width={36}
                      height={36}
                      loading="eager"
                      decoding="async"
                      className="w-9 h-9 object-contain shrink-0"
                    />
                    <span className="text-sm font-bold truncate" style={{ color: 'var(--color-text)' }}>
                      {sk.label} ({sk.id})
                    </span>
                  </div>
                  <span
                    className="text-sm font-bold tabular-nums shrink-0"
                    style={{ fontFamily: 'var(--font-mono)', color: sk.colorVar }}
                  >
                    {est.band !== null ? est.band.toFixed(1) : '—'}
                  </span>
                </div>
                <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  {est.rangeDisplayVi ??
                    (sk.id === 'L' || sk.id === 'R'
                      ? 'Cần thi X1 Chuẩn Vàng lần đầu'
                      : 'Cần bài chấm gần nhất')}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BAND_GATE_LEVELS.map((lvl) => {
                    const passed = unlocked.has(lvl);
                    return (
                      <span
                        key={lvl}
                        className="px-2 py-0.5 rounded text-xs font-semibold tabular-nums border"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          backgroundColor: passed
                            ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface))'
                            : 'var(--color-surface)',
                          borderColor: passed ? 'var(--color-correct)' : 'var(--color-border)',
                          color: passed ? 'var(--color-correct)' : 'var(--color-text-dim)',
                        }}
                      >
                        {lvl.toFixed(1)}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* PP-06: Cân bằng 4 mạch học Paul Nation (7 ngày) */}
      <Card padding="lg" className="space-y-4" data-testid="stats-four-strands">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/brain.webp`}
              alt=""
              width={36}
              height={36}
              loading="lazy"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Cân bằng 4 mạch học (7 ngày gần nhất)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Cân bằng ~25% mỗi mạch giúp tăng tốc độ đọc-nghe và khả năng dùng từ chủ động. Mạch
                dưới 15% sẽ được Hôm nay đề xuất bù.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeTurnRatio !== null && (
              <Pill tone="info">
                Gợi nhớ/Sản xuất: {Math.round(activeTurnRatio * 100)}%
              </Pill>
            )}
            <Pill tone="neutral">{fourStrands.totalMinutes} phút</Pill>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(['input', 'output', 'language', 'fluency'] as const).map((id) => {
            const st = fourStrands.strands[id];
            return (
              <div
                key={id}
                className="p-3.5 rounded-[var(--radius-md)] border space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: st.underrepresented ? 'var(--color-partial)' : 'var(--color-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-2 min-w-0" style={{ color: 'var(--color-text)' }}>
                    <img
                      src={`${baseUrl}${STRAND_ICONS[id]}`}
                      alt=""
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <span className="truncate">{st.labelVi}</span>
                  </span>
                  <span
                    className="font-bold tabular-nums shrink-0"
                    style={{ fontFamily: 'var(--font-mono)', color: STRAND_COLORS[id] }}
                  >
                    {st.pct}%
                  </span>
                </div>
                <div
                  className="h-2 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-surface)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, st.pct)}%`,
                      backgroundColor: STRAND_COLORS[id],
                    }}
                  />
                </div>
                <div
                  className="flex items-center justify-between text-xs"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  <span>{st.minutes} phút</span>
                  {st.underrepresented && (
                    <span style={{ color: 'var(--color-partial)' }}>Cần bù</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Sổ tay 5 Cấp Độ Bền (5-Tier Stability Vault) */}
      <Card padding="lg" className="space-y-4" data-testid="stats-stability-vault">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/chart.webp`}
              alt=""
              width={36}
              height={36}
              loading="lazy"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Sổ tay 5 Cấp Độ Bền thẻ từ vựng
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Mầm mới (&lt;3 ngày) → Đang bén rễ (3–14 ngày) → Vững vàng (15–45 ngày) → Thuần thục
                (46–120 ngày) → Kho Kim Cương (&gt;120 ngày)
              </p>
            </div>
          </div>
          <Pill tone="neutral" icon={<Layers className="w-3.5 h-3.5" />}>
            {totalCards} thẻ
          </Pill>
        </div>

        <div
          className="h-4 w-full rounded-full overflow-hidden flex"
          style={{ backgroundColor: 'var(--color-surface-2)' }}
          aria-label="Phân bố 5 cấp độ bền thẻ ôn"
        >
          {totalCards > 0 &&
            STABILITY_VAULT_TIERS.map((tier) => {
              const count = stabilityVaultCounts[tier.id];
              if (count === 0) return null;
              const pct = (count / totalCards) * 100;
              return (
                <div
                  key={tier.id}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: STABILITY_TIER_COLORS[tier.id],
                  }}
                  title={`${tier.labelVi}: ${count} thẻ (${Math.round(pct)}%)`}
                />
              );
            })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {STABILITY_VAULT_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="p-3 rounded-[var(--radius-md)] border space-y-1.5"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: STABILITY_TIER_COLORS[tier.id] }}
                  />
                  <span className="truncate" style={{ color: 'var(--color-text-dim)' }}>
                    {tier.labelVi}
                  </span>
                </div>
                <img
                  src={`${baseUrl}${STABILITY_TIER_ICONS[tier.id]}`}
                  alt=""
                  width={36}
                  height={36}
                  loading="lazy"
                  decoding="async"
                  className="w-9 h-9 object-contain shrink-0"
                />
              </div>
              <div
                className="text-xl font-bold tabular-nums"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
              >
                {stabilityVaultCounts[tier.id]}
              </div>
              <div className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {tier.maxDays === null
                  ? `> ${tier.minDays} ngày`
                  : tier.minDays === 0
                    ? `< ${tier.maxDays} ngày`
                    : `${tier.minDays}–${tier.maxDays} ngày`}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs" style={{ color: 'var(--color-text-dim)' }}>
          {MASTERY_META.map((m) => (
            <span
              key={m.stage}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
              <span>
                {m.label}: {masteryCounts[m.stage]}
              </span>
            </span>
          ))}
        </div>
      </Card>

      {/* Danh sách phiên học gần nhất */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/calendar.webp`}
            alt=""
            width={36}
            height={36}
            loading="lazy"
            decoding="async"
            className="w-9 h-9 object-contain shrink-0"
          />
          <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Phiên học gần nhất
          </h2>
        </div>

        {attempts.length === 0 ? (
          <EmptyState
            icon={
              <img
                src={`${baseUrl}assets/icons/fluent/ui/zzz.webp`}
                alt=""
                width={44}
                height={44}
                loading="lazy"
                decoding="async"
                className="w-11 h-11 object-contain"
              />
            }
            title="Chưa có phiên học nào được ghi nhận"
            description="Hoàn thành phiên Daily Run (V1), Collocation Forge (V2) hoặc Paraphrase Radar (V3) để thấy lịch sử tiến bộ tại đây."
            action={
              <Button variant="primary" skill="vocab" onClick={() => navigate('/play/v1')}>
                Chơi V1 Daily Run ngay
              </Button>
            }
          />
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
            {attempts.map((a) => {
              const game = getGameById(a.gameId);
              const durationMin = Math.max(1, Math.round((a.endedAt - a.startedAt) / 60_000));
              const dateStr = new Date(a.endedAt).toLocaleString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={a.id ?? `${a.gameId}-${a.startedAt}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Pill tone={game?.skill ?? 'info'}>
                      {game?.code ?? a.gameId.toUpperCase()}
                    </Pill>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                        {game?.title ?? a.gameId}
                      </div>
                      <div
                        className="text-xs flex items-center gap-2"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        <span>{dateStr}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {durationMin}p
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-3 text-sm font-bold tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    <span style={{ color: 'var(--color-text)' }}>
                      {a.score}/{a.total}
                    </span>
                    <span style={{ color: 'var(--color-correct)' }}>+{a.xp} XP</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Lưới 12 huy hiệu Fluent 3D */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/goal.webp`}
              alt=""
              width={36}
              height={36}
              loading="lazy"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Bộ sưu tập 12 Huy hiệu
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Tự động mở khoá theo kỷ luật chuỗi ngày, số thẻ vững, bài viết/nói và cột mốc Band.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {BADGE_TILES.map((badge) => {
            const unlocked = badge.check(badgeContext);
            return (
              <div
                key={badge.id}
                className={`p-3.5 rounded-[var(--radius-md)] border flex flex-col items-center text-center gap-2 transition-opacity ${
                  unlocked ? '' : 'opacity-65'
                }`}
                style={{
                  backgroundColor: unlocked
                    ? 'color-mix(in srgb, var(--color-vocab) 10%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: unlocked ? 'var(--color-vocab)' : 'var(--color-border)',
                }}
              >
                <img
                  src={`${baseUrl}assets/icons/fluent/badges/${badge.file}`}
                  alt={badge.titleVi}
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className={`w-12 h-12 object-contain ${unlocked ? '' : 'grayscale'}`}
                />
                <div className="space-y-1">
                  <div
                    className="text-xs font-bold flex items-center justify-center gap-1"
                    style={{ color: 'var(--color-text)' }}
                  >
                    {unlocked && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--color-correct)' }}
                      />
                    )}
                    <span>{badge.titleVi}</span>
                  </div>
                  <div className="text-xs leading-snug" style={{ color: 'var(--color-text-dim)' }}>
                    {badge.requirementVi}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
        </>
      )}
    </div>
  );
};
