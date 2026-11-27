import React, { useCallback, useMemo } from 'react';
import { Link, useLocation } from 'wouter';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Compass,
  Play,
  Repeat,
  Trophy,
} from 'lucide-react';
import { Button, Card, EmptyState, Mascot, Pill, Skeleton } from '../../design/components';
import { readBossStore } from '../../core/boss/bossRepo';
import { BOSS_FAMILIES, getTaxonomyItem } from '../../core/boss/taxonomy';
import { type ErrorBossStore } from '../../core/boss/engine';
import {
  getStabilityVaultTier,
  STABILITY_VAULT_TIERS,
  type SRSCard,
  type StabilityVaultTierId,
} from '../../core/srs/fsrsAdapter';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { essayRepo } from '../../core/storage/repos/essayRepo';
import { ByodManagerCard } from '../../features/byod/ByodManagerCard';
import { useAsyncData } from '../../features/shared/useAsyncData';

const STABILITY_COLORS: Record<StabilityVaultTierId, string> = {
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

const PROFILE_SUBTABS = [
  { path: '/stats', label: 'Thống kê & Cổng Band' },
  { path: '/library', label: 'Hồ sơ Boss & Sổ Độ Bền' },
  { path: '/portfolio', label: 'Hồ sơ Viết & Nói' },
] as const;

const BossCardEmblemSvg: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="w-5 h-5 shrink-0">
    <path
      d="M10 2L17 5V10C17 14.2 13.9 17.5 10 18.5C6.1 17.5 3 14.2 3 10V5L10 2Z"
      fill="color-mix(in srgb, var(--color-wrong) 18%, var(--color-surface))"
      stroke="var(--color-wrong)"
      strokeWidth="1.5"
    />
    <circle cx="10" cy="10" r="2.5" fill="var(--color-wrong)" />
  </svg>
);

const REVERSE_MODES: ReadonlyArray<{
  gameId: string;
  code: string;
  labelVi: string;
  descVi: string;
  skill: 'listening' | 'reading' | 'speaking';
}> = [
  {
    gameId: 'l1',
    code: 'L1',
    labelVi: 'Nghe ngược · Phân tích bẫy',
    descVi: 'Nghe kèm đánh dấu bẫy đổi ý và nối paraphrase câu hỏi ↔ transcript.',
    skill: 'listening',
  },
  {
    gameId: 'r1',
    code: 'R1',
    labelVi: 'Đọc ngược · TFNG/MCQ',
    descVi: 'Lật cấu trúc câu chứng cứ và tự nối cặp paraphrase statement ↔ đoạn văn.',
    skill: 'reading',
  },
  {
    gameId: 'r2',
    code: 'R2',
    labelVi: 'Đọc ngược · Chức năng đoạn',
    descVi: 'Bóc tách vai trò từng đoạn (IMRaD) để diệt bẫy trùng từ khoá.',
    skill: 'reading',
  },
  {
    gameId: 'r3',
    code: 'R3',
    labelVi: 'Đọc ngược · Điền từ & POS',
    descVi: 'Suy ngược loại từ cần điền và thu hoạch cụm C1 trong ngữ cảnh.',
    skill: 'reading',
  },
  {
    gameId: 's1',
    code: 'S1',
    labelVi: 'Nói ngược · Học từ mẫu',
    descVi: 'Nghe bài mẫu Band 8, nhặt cụm hay và luyện nói lại bằng ý của chính mình.',
    skill: 'speaking',
  },
];

interface LibraryPayload {
  bossStore: ErrorBossStore;
  cards: SRSCard[];
  essaysCount: number;
}

export const StatsPlaceholderScreen: React.FC = () => {
  const [, navigate] = useLocation();
  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
          Thống kê & Tiến độ Band
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-dim)' }}>
          Biểu đồ Band 4 kỹ năng theo thời gian, Heatmap 26 tuần và phân tích bẫy hay sai.
        </p>
      </div>
      <EmptyState
        icon={<BarChart3 className="w-7 h-7" />}
        title="Chưa có dữ liệu phiên học"
        description="Sau khi bạn hoàn thành các phiên luyện đầu tiên, biểu đồ Band ước lượng, dự báo thẻ ôn 7 ngày tới và top lỗi thường gặp sẽ hiển thị tại đây."
        action={
          <Button variant="primary" onClick={() => navigate('/hub')}>
            Bắt đầu phiên luyện đầu tiên
          </Button>
        }
      />
    </div>
  );
};

/**
 * Màn `/library`: Trung tâm Hồ sơ Boss `N1` + Kho Đề Cá Nhân (`.lexpack` BYOD)
 * + Lối tắt Hồ sơ Bài viết (`/portfolio`), Sổ tay 5 Cấp Độ Bền và Lớp Học ngược.
 */
export const LibraryPlaceholderScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const baseUrl = import.meta.env.BASE_URL;

  const loadLibrary = useCallback(async (): Promise<LibraryPayload> => {
    const [bossStore, cards, essays] = await Promise.all([
      readBossStore(),
      cardRepo.getAll(),
      essayRepo.list(),
    ]);
    return {
      bossStore,
      cards,
      essaysCount: essays.length,
    };
  }, []);

  const { data, loading } = useAsyncData(loadLibrary, [loadLibrary]);

  const vaultCounts = useMemo(() => {
    const counts: Record<StabilityVaultTierId, number> = {
      seed: 0,
      rooting: 0,
      steady: 0,
      fluent: 0,
      diamond: 0,
    };
    for (const c of data?.cards ?? []) {
      counts[getStabilityVaultTier(c.stability).id] += 1;
    }
    return counts;
  }, [data?.cards]);

  const liveBosses = data?.bossStore.liveBosses ?? [];
  const defeatedBosses = data?.bossStore.defeatedBosses ?? [];
  const waitQueueCount = data?.bossStore.waitQueue.length ?? 0;
  const totalCards = data?.cards.length ?? 0;

  return (
    <div className="space-y-4 sm:space-y-5 pb-10" data-testid="library-hub-screen">
      {/* Thanh chuyển nhanh 3 phân khu Hồ sơ (02-CO-CHE §3.2 #4) */}
      <nav
        aria-label="Phân khu hồ sơ"
        data-testid="profile-subtabs"
        className="flex flex-wrap items-center gap-2"
      >
        {PROFILE_SUBTABS.map((tab) => {
          const active = tab.path === '/library';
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

      {/* Hero Hồ sơ & Kho Đề */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-lg)] border p-3 sm:p-5 min-h-[155px] flex flex-col justify-between gap-2.5 sm:gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--color-writing) 12%, transparent), color-mix(in srgb, var(--color-vocab) 10%, transparent)), url(${baseUrl}assets/illustrations/goals.svg)`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right -12px bottom -12px',
          backgroundSize: 'cover',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, var(--color-surface) 0%, color-mix(in srgb, var(--color-surface) 92%, transparent) 72%, color-mix(in srgb, var(--color-surface) 78%, transparent) 100%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
          <div className="space-y-1.5 sm:space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <img
                  src={`${baseUrl}assets/icons/zones/zone_6_arena_exam.webp`}
                  alt=""
                  width={32}
                  height={32}
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <span>{liveBosses.length} Boss sống</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <img
                  src={`${baseUrl}assets/icons/fluent/ui/rocket.webp`}
                  alt=""
                  width={32}
                  height={32}
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <span>{totalCards} thẻ bền</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <img
                  src={`${baseUrl}assets/icons/fluent/games/w1.webp`}
                  alt=""
                  width={32}
                  height={32}
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <span>{data?.essaysCount ?? 0} bài viết</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Hồ sơ Boss & Kho Đề Cá Nhân
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Theo dõi Boss lỗi ngữ pháp N1, nạp gói đề Chuẩn Vàng (.lexpack), xem Sổ tay 5 cấp độ
              bền và truy cập nhanh Hồ sơ Bài viết.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="primary"
                skill="writing"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => navigate('/portfolio')}
                data-testid="library-open-portfolio"
              >
                Mở Hồ sơ Bài viết ({data?.essaysCount ?? 0})
              </Button>
              <Button
                variant="secondary"
                skill="exam"
                rightIcon={<Play className="w-4 h-4" />}
                onClick={() => navigate('/exam')}
                data-testid="library-open-exam"
              >
                Vào Phòng thi X1
              </Button>
            </div>
          </div>
          <Mascot
            state="co-vu"
            size={76}
            say="Săn Boss & giữ thẻ bền nhé!"
            className="shrink-0"
          />
        </div>
      </div>

      {/* 1. Sổ tay 5 Cấp Độ Bền (5 icon cấp độ 36×36 riêng biệt ngay màn đầu → M2=0, M5=0, M7=0) */}
      <Card padding="lg" className="space-y-4" data-testid="library-stability-vault">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/chart.webp`}
              alt=""
              width={36}
              height={36}
              loading="eager"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Sổ tay 5 Cấp Độ Bền từ vựng
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Phân bậc toàn bộ thẻ ôn của bạn từ Mầm mới tới Kho Kim Cương (&gt; 120 ngày nhớ bền).
              </p>
            </div>
          </div>
          <Button
            size="md"
            variant="secondary"
            skill="vocab"
            rightIcon={<Play className="w-3.5 h-3.5" />}
            onClick={() => navigate('/play/v1')}
          >
            Ôn thẻ V1 ngay
          </Button>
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
                    style={{ backgroundColor: STABILITY_COLORS[tier.id] }}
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
                  loading="eager"
                  decoding="async"
                  className="w-9 h-9 object-contain shrink-0"
                />
              </div>
              <div
                className="text-xl font-bold tabular-nums"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
              >
                {vaultCounts[tier.id]}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 2. Hồ sơ Boss Lỗi N1 */}
      <Card padding="lg" className="space-y-4" data-testid="library-boss-dossier">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/games/n1.webp`}
              alt=""
              width={36}
              height={36}
              loading="eager"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Hồ sơ Boss Lỗi N1
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Lỗi lặp lại trong Writing/Speaking sinh thành Boss sống — sạch lỗi 3 bài thật liên
                tiếp để tiêu diệt hoàn toàn (+150 XP).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="correct" icon={<Trophy className="w-3.5 h-3.5" />}>
              Đã diệt: {defeatedBosses.length}
            </Pill>
            {waitQueueCount > 0 && <Pill tone="neutral">Hàng chờ: {waitQueueCount}</Pill>}
          </div>
        </div>

        {loading ? (
          <Skeleton lines={3} />
        ) : liveBosses.length === 0 ? (
          <div
            className="p-4 rounded-[var(--radius-md)] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="flex items-start gap-3">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/shield.webp`}
                alt=""
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-9 h-9 object-contain shrink-0 mt-0.5"
              />
              <div className="space-y-1">
                <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Chưa có Boss nào đang hoạt động
                </div>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Làm nhanh bài chẩn đoán 15 câu trong đấu trường N1 Error Boss hoặc nộp bài Writing
                  W1 để phát hiện các lỗi hệ thống cần diệt.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              skill="writing"
              rightIcon={<Play className="w-4 h-4" />}
              onClick={() => navigate('/play/n1')}
              data-testid="library-start-n1"
              className="shrink-0"
            >
              Mở Đấu trường N1
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveBosses.map((boss) => {
              const tax = getTaxonomyItem(boss.code);
              const fam = BOSS_FAMILIES[boss.family];
              const isStunned = boss.status === 'stunned';
              return (
                <div
                  key={boss.code}
                  className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: isStunned
                      ? 'var(--color-partial)'
                      : 'color-mix(in srgb, var(--color-wrong) 45%, var(--color-border))',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BossCardEmblemSvg />
                        <Pill tone={isStunned ? 'partial' : 'wrong'}>
                          {isStunned ? 'Choáng · Chờ kiểm chứng' : `Đang sống · ${boss.hp}% máu`}
                        </Pill>
                        <span
                          className="text-xs font-mono"
                          style={{ color: 'var(--color-text-dim)' }}
                        >
                          {fam.mascotNameVi}
                        </span>
                      </div>
                      <div className="text-sm font-bold mt-1" style={{ color: 'var(--color-text)' }}>
                        {tax?.titleVi ?? boss.code}
                      </div>
                    </div>
                    <Button
                      size="md"
                      variant="secondary"
                      skill="writing"
                      onClick={() => navigate('/play/n1')}
                    >
                      Đánh Boss
                    </Button>
                  </div>
                  <div
                    className="h-2 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--color-surface)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, boss.hp))}%`,
                        backgroundColor: isStunned ? 'var(--color-partial)' : 'var(--color-wrong)',
                      }}
                    />
                  </div>
                  <div
                    className="flex items-center justify-between text-xs"
                    style={{ color: 'var(--color-text-dim)' }}
                  >
                    <span>Xuất hiện {boss.occurrenceCount} lần</span>
                    <span>Chuỗi bài sạch: {boss.cleanOutputStreak}/3</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* 3. Kho Đề Cá Nhân (.lexpack BYOD + Đồng bộ R2) */}
      <ByodManagerCard />

      {/* 4. Trung tâm Học ngược (5 biến thể) */}
      <Card padding="lg" className="space-y-4" data-testid="library-reverse-hub">
        <div className="flex items-center gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/compass.webp`}
            alt=""
            width={36}
            height={36}
            loading="lazy"
            decoding="async"
            className="w-9 h-9 object-contain shrink-0"
          />
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Lối tắt Học ngược (5 biến thể)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Mở thẳng lớp Học ngược để bóc tách bẫy, nối cặp paraphrase và học từ bài mẫu Band 8.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {REVERSE_MODES.map((item) => (
            <div
              key={item.gameId}
              className="p-3.5 rounded-[var(--radius-md)] border flex flex-col justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Pill tone={item.skill}>{item.code} · Học ngược</Pill>
                  <img
                    src={`${baseUrl}assets/icons/fluent/games/${item.gameId}.webp`}
                    alt=""
                    width={36}
                    height={36}
                    loading="lazy"
                    decoding="async"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  {item.labelVi}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {item.descVi}
                </p>
              </div>
              <Button
                size="md"
                variant="secondary"
                skill={item.skill}
                rightIcon={<Repeat className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/play/${item.gameId}?reverse=1`)}
              >
                Mở {item.code} Ngược
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const PlacementPlaceholderScreen: React.FC = () => {
  const [, navigate] = useLocation();
  return (
    <div className="space-y-6 pb-8">
      <EmptyState
        icon={<Compass className="w-7 h-7" />}
        title="Bài kiểm tra định vị đầu vào (Định vị ~25 phút)"
        description="Gồm 20 câu từ vựng/collocation theo dải tần suất, 1 mini-section Listening, 1 đoạn Reading TFNG và 1 câu tự đánh giá Writing/Speaking. Sắp mở ở mốc tiếp theo."
        action={
          <Button
            variant="secondary"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/')}
          >
            Quay về Hôm nay
          </Button>
        }
      />
    </div>
  );
};
