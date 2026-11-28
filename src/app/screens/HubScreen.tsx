import React, { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { Clock, Compass, FileText, Mic, Play, Repeat, ShieldAlert } from 'lucide-react';
import { Button } from '../../design/components/Button';
import { Mascot } from '../../design/components/Mascot';
import { Pill } from '../../design/components/Pill';
import { HubCard } from '../../design/card/HubCard';
import { SlotHost } from '../../design/shell/SlotHost';
import { useAtmosphere } from '../providers';
import {
  CHARM_BY_ID,
  MAX_EQUIPPED_CHARMS,
  type CharmDefinition,
} from '../../games/_shared/charms/catalog';
import {
  GAME_REGISTRY,
  type GameDefinition,
  type GameId,
  type GameSkill,
} from '../../games/registry';
import { levelToBand, modeLabelVi } from '../../core/adaptive/sessionLevel';
import type { BandGateLevel, BandGateStore } from '../../core/band/bandGate';

const HUB_BAND_GATE_LEVELS: readonly BandGateLevel[] = [6.5, 7.0, 7.5, 8.0];
const HUB_GATE_ICON_PATHS: Record<BandGateLevel, string> = {
  6.5: 'assets/icons/vault/tier_2_potted_plant.webp',
  7.0: 'assets/icons/vault/tier_3_deciduous_tree.webp',
  7.5: 'assets/icons/vault/tier_4_cherry_blossom.webp',
  8.0: 'assets/icons/vault/tier_5_gem_stone.webp',
};
import { attemptRepo } from '../../core/storage/repos/attemptRepo';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import { useAsyncData } from '../../features/shared/useAsyncData';
import { ScreenErrorState } from '../../features/shared/ScreenErrorState';

const LazySheet = lazy(() =>
  Promise.all([import('../MotionScope'), import('../../design/components/Sheet')]).then(
    ([{ MotionScope }, { Sheet }]) => ({
      default: (props: React.ComponentProps<typeof Sheet>) => (
        <MotionScope>
          <Sheet {...props} />
        </MotionScope>
      ),
    }),
  ),
);

const LazyCharmsSheet = lazy(() =>
  Promise.all([import('../MotionScope'), import('../../games/_shared/charms/CharmsSheet')]).then(
    ([{ MotionScope }, { CharmsSheet }]) => ({
      default: (props: React.ComponentProps<typeof CharmsSheet>) => (
        <MotionScope>
          <CharmsSheet {...props} />
        </MotionScope>
      ),
    }),
  ),
);

type ZoneId = 'vocab' | 'reading' | 'listening' | 'writing' | 'speaking' | 'arena';
type FilterZone = 'all' | ZoneId;

interface ArcadeZoneDef {
  id: ZoneId;
  order: number;
  titleVi: string;
  shortLabelVi: string;
  subtitleVi: string;
  accentSkill: GameSkill;
  gameIds: readonly GameId[];
  iconPath: string;
}

const ARCADE_ZONES: readonly ArcadeZoneDef[] = [
  {
    id: 'vocab',
    order: 1,
    titleVi: 'Khu 1 · Kho Từ & Cụm',
    shortLabelVi: 'Kho Từ',
    subtitleVi: 'Ôn thẻ thông minh, rèn collocation học thuật và quét paraphrase',
    accentSkill: 'vocab',
    gameIds: ['v1', 'v2', 'v3'],
    iconPath: 'assets/icons/zones/zone_1_vocab.webp',
  },
  {
    id: 'reading',
    order: 2,
    titleVi: 'Khu 2 · Phòng Đọc',
    shortLabelVi: 'Phòng Đọc',
    subtitleVi: 'Phán quyết TFNG/MCQ, ghép tiêu đề–đoạn và điền từ chuẩn giới hạn',
    accentSkill: 'reading',
    gameIds: ['r1', 'r2', 'r3'],
    iconPath: 'assets/icons/zones/zone_2_reading.webp',
  },
  {
    id: 'listening',
    order: 3,
    titleVi: 'Khu 3 · Phòng Nghe',
    shortLabelVi: 'Phòng Nghe',
    subtitleVi: 'Bắt bẫy Part 1–4 đa giọng và bậc thang chép chính tả–nhại',
    accentSkill: 'listening',
    gameIds: ['l1', 'l2'],
    iconPath: 'assets/icons/zones/zone_3_listening.webp',
  },
  {
    id: 'writing',
    order: 4,
    titleVi: 'Khu 4 · Xưởng Viết',
    shortLabelVi: 'Xưởng Viết',
    subtitleVi: 'Chuỗi Task 1 (N2 → W2 → W1), Essay Lab chấm 2 bước và Xưởng Tái tạo',
    accentSkill: 'writing',
    gameIds: ['n2', 'w2', 'w1', 'n3'],
    iconPath: 'assets/icons/zones/zone_4_writing.webp',
  },
  {
    id: 'speaking',
    order: 5,
    titleVi: 'Khu 5 · Phòng Nói',
    shortLabelVi: 'Phòng Nói',
    subtitleVi: 'Phản xạ 3 giây, thi thử Mock Examiner Part 1–3 và Prosody Lab',
    accentSkill: 'speaking',
    gameIds: ['s2', 's1', 'n5'],
    iconPath: 'assets/icons/zones/zone_5_speaking.webp',
  },
  {
    id: 'arena',
    order: 6,
    titleVi: 'Khu 6 · Đấu Trường & Thi Thử',
    shortLabelVi: 'Đấu Trường',
    subtitleVi: 'Diệt Boss lỗi N1, Vườn Input mở rộng từ và Phòng thi X1 chuẩn máy tính',
    accentSkill: 'exam',
    gameIds: ['n1', 'n4', 'x1'],
    iconPath: 'assets/icons/zones/zone_6_arena_exam.webp',
  },
];

const REVERSE_SUPPORTED_GAMES: ReadonlySet<GameId> = new Set<GameId>(['l1', 'r1', 'r2', 'r3', 's1']);

const REVERSE_LABEL_VI: Partial<Record<GameId, string>> = {
  s1: 'Học từ mẫu',
};

const GAME_BY_ID = new Map<GameId, GameDefinition>(GAME_REGISTRY.map((g) => [g.id, g]));

const FILTER_TABS: Array<{ id: FilterZone; label: string }> = [
  { id: 'all', label: `Tất cả (${GAME_REGISTRY.length})` },
  ...ARCADE_ZONES.map((z) => ({
    id: z.id as FilterZone,
    label: `${z.shortLabelVi} (${z.gameIds.length})`,
  })),
];

const MODE_DESC_VI: Record<'training' | 'exam' | 'sprint', string> = {
  training: 'Có giải thích ngay, bằng chứng bấm được, không áp lực đồng hồ.',
  exam: 'Đúng nhịp phòng thi thật, không gợi ý hay hiệu ứng trong lúc làm.',
  sprint: 'Phiên ngắn 5–10 phút tập trung tốc độ và phản xạ.',
};

interface HubStatsData {
  skillLevels: Partial<Record<GameId, number>>;
  sessionsByGame: Partial<Record<GameId, number>>;
  bandGates: BandGateStore | null;
  liveBossCount: number;
  topBossTitle: string | null;
}

export const HubScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const { prefs: atmospherePrefs } = useAtmosphere();
  const [selectedZone, setSelectedZone] = useState<FilterZone>('all');
  const [activeGame, setActiveGame] = useState<GameDefinition | null>(null);
  const [sheetEverOpened, setSheetEverOpened] = useState(false);
  const [charmsSheetOpen, setCharmsSheetOpen] = useState(false);
  const [charmsEverOpened, setCharmsEverOpened] = useState(false);
  const [charmsSummary, setCharmsSummary] = useState<{
    charmsEnabledFlag: boolean;
    rawEquippedCount: number;
    equippedCharms: CharmDefinition[];
  }>({
    charmsEnabledFlag: true,
    rawEquippedCount: 0,
    equippedCharms: [],
  });

  // Nạp lười storage Bùa (có zod) chỉ khi HubScreen thực sự mount, giữ `#/` nhẹ.
  useEffect(() => {
    let active = true;
    let cleanupListener: (() => void) | undefined;
    void import('../../games/_shared/charms/storage')
      .then((mod) => {
        if (!active) return;
        const refresh = () => {
          void Promise.all([mod.readCharmsEnabled(), mod.syncCharmUnlocks()])
            .then(([flag, synced]) => {
              if (!active) return;
              const ids = synced.state.equippedIds;
              setCharmsSummary({
                charmsEnabledFlag: flag,
                rawEquippedCount: ids.length,
                equippedCharms: ids
                  .map((id) => CHARM_BY_ID[id])
                  .filter((c): c is CharmDefinition => Boolean(c)),
              });
            })
            .catch(() => undefined);
        };
        refresh();
        if (typeof window !== 'undefined') {
          window.addEventListener(mod.CHARMS_CHANGED_EVENT, refresh);
          cleanupListener = () => window.removeEventListener(mod.CHARMS_CHANGED_EVENT, refresh);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
      cleanupListener?.();
    };
  }, []);

  const openGameSheet = useCallback((game: GameDefinition) => {
    setSheetEverOpened(true);
    setActiveGame(game);
  }, []);

  const openCharmsSheet = useCallback(() => {
    setCharmsEverOpened(true);
    setCharmsSheetOpen(true);
  }, []);
  const baseUrl = import.meta.env.BASE_URL;

  const loadHubStats = useCallback(async (): Promise<HubStatsData> => {
    const [profile, recent, bandGates, bossStore] = await Promise.all([
      profileRepo.getOrCreate(),
      attemptRepo.getRecent({ limit: 120 }),
      import('../../core/band/bandGate')
        .then((m) => m.readBandGateStore())
        .catch(() => null),
      import('../../core/boss/bossRepo')
        .then((m) => m.readBossStore())
        .catch(() => null),
    ]);
    const sessionsByGame: Partial<Record<GameId, number>> = {};
    for (const a of recent) {
      sessionsByGame[a.gameId] = (sessionsByGame[a.gameId] ?? 0) + 1;
    }
    const aliveBosses = (bossStore?.liveBosses ?? []).filter(
      (b) => b.status !== 'defeated' && b.hp > 0,
    );
    return {
      skillLevels: profile.skillLevels,
      sessionsByGame,
      bandGates,
      liveBossCount: aliveBosses.length,
      topBossTitle: aliveBosses[0]?.code ?? null,
    };
  }, []);

  const { data: hubStats, error, reload } = useAsyncData(loadHubStats, [loadHubStats]);

  const deferredZone = useDeferredValue(selectedZone);

  const visibleZones = useMemo(() => {
    return deferredZone === 'all'
      ? ARCADE_ZONES
      : ARCADE_ZONES.filter((z) => z.id === deferredZone);
  }, [deferredZone]);

  const { readyGames, comingSoonGames, totalReadyCount } = useMemo(() => {
    const zoneGameIds = new Set(visibleZones.flatMap((z) => z.gameIds));
    const filtered = GAME_REGISTRY.filter((g) => zoneGameIds.has(g.id));
    return {
      readyGames: filtered.filter((g) => g.status === 'ready'),
      comingSoonGames: filtered.filter((g) => g.status !== 'ready'),
      totalReadyCount: GAME_REGISTRY.filter((g) => g.status === 'ready').length,
    };
  }, [visibleZones]);

  const unlockedGateBadges = useMemo(() => {
    const store = hubStats?.bandGates;
    const result: Record<BandGateLevel, number> = { 6.5: 0, 7.0: 0, 7.5: 0, 8.0: 0 };
    if (!store) return result;
    for (const sk of ['L', 'R', 'W', 'S'] as const) {
      for (const lvl of store.skills[sk].unlockedGates) {
        result[lvl] = (result[lvl] ?? 0) + 1;
      }
    }
    return result;
  }, [hubStats?.bandGates]);

  const recommendedGame = useMemo(() => {
    const pool = readyGames.length > 0 ? readyGames : GAME_REGISTRY.filter((g) => g.status === 'ready');
    if (pool.length === 0) return GAME_REGISTRY[0];
    if (!hubStats) return pool[0];
    return [...pool].sort(
      (a, b) => (hubStats.sessionsByGame[a.id] ?? 0) - (hubStats.sessionsByGame[b.id] ?? 0),
    )[0];
  }, [readyGames, hubStats]);

  const launchGame = (
    game: GameDefinition,
    mode: 'training' | 'exam' | 'sprint',
    opts: { reverse?: boolean } = {},
  ) => {
    setActiveGame(null);
    const params = new URLSearchParams();
    if (mode !== 'training') params.set('mode', mode);
    if (opts.reverse) params.set('reverse', '1');
    const query = params.toString();
    navigate(`/play/${game.id}${query ? `?${query}` : ''}`);
  };

  if (error) {
    return (
      <ScreenErrorState
        title="Không tải được danh sách chế độ"
        error={error}
        code="ERR-HUB-LOAD"
        onRetry={() => void reload()}
      />
    );
  }

  const renderGameCard = (game: GameDefinition, comingSoon = false) => {
    const level = hubStats?.skillLevels[game.id] ?? 1;
    const bandEst = levelToBand(level);
    const sessions = hubStats?.sessionsByGame[game.id] ?? 0;
    const hasReverse = REVERSE_SUPPORTED_GAMES.has(game.id);
    const isBossArena = game.id === 'n1';
    const liveBossCount = hubStats?.liveBossCount ?? 0;

    return (
      <HubCard
        key={game.id}
        skill={game.skill}
        comingSoon={comingSoon}
        gyroEnabled={atmospherePrefs.gyroTilt}
        onClick={() => openGameSheet(game)}
      >
        <div
          className="flex flex-col justify-between gap-4 h-full"
          data-testid={`hub-card-${game.id}`}
        >
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              {/* Icon Fluent 3D riêng cho từng game */}
              <div
                className="w-14 h-14 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 p-1.5"
                style={{
                  backgroundColor: `color-mix(in srgb, var(--color-${game.skill}) 14%, var(--color-surface-2))`,
                  borderColor: `color-mix(in srgb, var(--color-${game.skill}) 35%, var(--color-border))`,
                }}
              >
                <img
                  src={`${baseUrl}assets/icons/fluent/games/${game.id}.webp`}
                  alt=""
                  width={44}
                  height={44}
                  loading="eager"
                  decoding="async"
                  className="w-11 h-11 object-contain"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={game.skill}>
                    {game.code} · {game.skillLabelVi}
                  </Pill>
                  {comingSoon && <Pill tone="neutral">Sắp có</Pill>}
                  {isBossArena && liveBossCount > 0 && (
                    <Pill
                      tone="wrong"
                      icon={<ShieldAlert className="w-3.5 h-3.5" />}
                      data-testid="hub-n1-boss-badge"
                    >
                      {liveBossCount} Boss đang sống
                    </Pill>
                  )}
                </div>
                <span
                  className="inline-flex items-center gap-1 text-xs tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {game.estMinutes[0]}–{game.estMinutes[1]} phút
                  {!comingSoon && ` · Band ≈ ${bandEst.toFixed(1)}`}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                {game.title}
              </h3>
              <p
                className="text-sm mt-1 leading-relaxed min-h-[3.75rem] line-clamp-3"
                style={{ color: 'var(--color-text-dim)' }}
              >
                {game.subtitleVi}
              </p>
            </div>
          </div>

          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {hasReverse && !comingSoon && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    launchGame(game, 'training', { reverse: true });
                  }}
                  data-testid={`hub-reverse-${game.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))',
                    borderColor: 'color-mix(in srgb, var(--color-info) 40%, var(--color-border))',
                    color: 'var(--color-text)',
                  }}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>{REVERSE_LABEL_VI[game.id] ?? 'Ngược'}</span>
                </button>
              )}
              {!hasReverse && game.requires.ai && (
                <Pill tone="neutral" icon={<FileText className="w-3.5 h-3.5" />}>
                  Chấm qua Claude
                </Pill>
              )}
              {!hasReverse && game.requires.mic && (
                <Pill tone="neutral" icon={<Mic className="w-3.5 h-3.5" />}>
                  Cần micro
                </Pill>
              )}
              {!hasReverse && !game.requires.ai && !game.requires.mic && (
                <Pill tone="neutral">
                  {sessions > 0
                    ? `${sessions} phiên đã luyện`
                    : game.modes.map(modeLabelVi).join(' · ')}
                </Pill>
              )}
            </div>

            {(() => {
              const actionLabel = comingSoon
                ? 'Xem trước'
                : game.modes.length > 1
                  ? 'Chọn chế độ'
                  : 'Vào luyện';
              return (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openGameSheet(game);
                  }}
                  aria-label={`${actionLabel} — ${game.code} ${game.title}`}
                  className="inline-flex items-center gap-1 min-h-[44px] px-2 rounded-[var(--radius-sm)] text-xs font-semibold shrink-0 cursor-pointer"
                  style={{ color: comingSoon ? 'var(--color-text-dim)' : `var(--color-${game.skill})` }}
                >
                  {actionLabel}
                  <Play className="w-3.5 h-3.5" />
                </button>
              );
            })()}
          </div>
        </div>
      </HubCard>
    );
  };

  const defaultHub = (
    <div className="space-y-4 sm:space-y-6 pb-8">
      {/* Hero Sảnh 6 Khu */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-lg)] border p-3.5 sm:p-5 min-h-[140px] md:min-h-[205px] flex flex-col justify-between gap-2.5 sm:gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--color-vocab) 12%, transparent), color-mix(in srgb, var(--color-reading) 10%, transparent)), url(${baseUrl}assets/illustrations/goals.svg)`,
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
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="info">
                {totalReadyCount}/{GAME_REGISTRY.length} chế độ sẵn sàng · 6 Khu Arcade
              </Pill>
              {(hubStats?.liveBossCount ?? 0) > 0 && (
                <Pill tone="wrong" icon={<ShieldAlert className="w-3.5 h-3.5" />}>
                  {hubStats?.liveBossCount} Boss N1 đang sống
                </Pill>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Sảnh 6 Khu · 18 Chế độ luyện IELTS 8.0
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Đầy đủ 6 khu kỹ năng từ Từ vựng đến Phòng thi X1. Bấm thẻ để chọn Luyện tập, Thi thử
              hoặc bật nhanh chế độ Ngược.
            </p>

            {/* Huy hiệu 4 Cổng Band Gate (6.5 / 7.0 / 7.5 / 8.0) */}
            <div
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
              aria-label="Huy hiệu Cổng Band"
              data-testid="hub-band-gates"
            >
              {HUB_BAND_GATE_LEVELS.map((lvl) => {
                const count = unlockedGateBadges[lvl];
                const unlocked = count > 0;
                return (
                  <span
                    key={lvl}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold tabular-nums"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      backgroundColor: unlocked
                        ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: unlocked ? 'var(--color-correct)' : 'var(--color-border)',
                      color: unlocked ? 'var(--color-correct)' : 'var(--color-text-dim)',
                    }}
                  >
                    <img
                      src={`${baseUrl}${HUB_GATE_ICON_PATHS[lvl]}`}
                      alt=""
                      width={32}
                      height={32}
                      loading="eager"
                      decoding="async"
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <span>Gate {lvl.toFixed(1)}</span>
                    <span>({count}/4)</span>
                  </span>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="primary"
                skill={recommendedGame.skill}
                size="md"
                rightIcon={<Play className="w-4 h-4" />}
                onClick={() => launchGame(recommendedGame, recommendedGame.modes[0] ?? 'training')}
                data-testid="hub-quick-start-btn"
              >
                Vào nhanh · {recommendedGame.code} {recommendedGame.title}
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={openCharmsSheet}
                data-testid="open-charms-sheet-btn"
                leftIcon={
                  <img
                    src={`${baseUrl}assets/icons/fluent/ui/xp.webp`}
                    alt=""
                    width={32}
                    height={32}
                    loading="eager"
                    decoding="async"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                }
              >
                <span className="inline-flex items-center gap-2">
                  <span>
                    {charmsSummary.charmsEnabledFlag
                      ? `Bộ Bùa Học Tập · ${charmsSummary.rawEquippedCount}/${MAX_EQUIPPED_CHARMS}`
                      : 'Bộ Bùa Học Tập (Đang tắt)'}
                  </span>
                  {charmsSummary.charmsEnabledFlag && charmsSummary.equippedCharms.length > 0 && (
                    <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
                      {charmsSummary.equippedCharms.slice(0, MAX_EQUIPPED_CHARMS).map((c) => (
                        <img
                          key={c.id}
                          src={`${baseUrl}${c.iconPath}`}
                          alt=""
                          width={20}
                          height={20}
                          loading="eager"
                          decoding="async"
                          className="w-5 h-5 object-contain"
                        />
                      ))}
                    </span>
                  )}
                </span>
              </Button>
            </div>
          </div>
          <Mascot
            state="co-vu"
            size={76}
            say="Đủ 18 chế độ rồi!"
            className="shrink-0"
          />
        </div>
      </div>

      {/* Bộ lọc 6 Khu Arcade */}
      <div
        className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        role="tablist"
        aria-label="Lọc theo 6 Khu Arcade"
      >
        {FILTER_TABS.map((tab) => {
          const active = selectedZone === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedZone(tab.id)}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[44px] rounded-[var(--radius-md)] border text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: active
                  ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))'
                  : 'var(--color-surface)',
                borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Hiển thị theo 6 Khu Arcade */}
      <div className="space-y-6">
        {visibleZones.map((zone) => {
          const zoneReadyGames = zone.gameIds
            .map((id) => GAME_BY_ID.get(id))
            .filter((g): g is GameDefinition => Boolean(g && g.status === 'ready'));
          if (zoneReadyGames.length === 0) return null;
          return (
            <section
              key={zone.id}
              className="space-y-3"
              aria-label={zone.titleVi}
              data-testid={`hub-zone-${zone.id}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={`${baseUrl}${zone.iconPath}`}
                    alt=""
                    width={36}
                    height={36}
                    loading="eager"
                    decoding="async"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                      {zone.titleVi} ({zoneReadyGames.length})
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                      {zone.subtitleVi}
                    </p>
                  </div>
                </div>
                {zone.id === 'vocab' && (
                  <button
                    type="button"
                    data-testid="hub-open-vocab-studio"
                    onClick={() => navigate('/vocab')}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-xs sm:text-sm font-semibold shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-vocab) 12%, var(--color-surface))',
                      borderColor: 'var(--color-vocab)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <span>Sổ từ & Phòng tập</span>
                    <Play className="w-3.5 h-3.5" style={{ color: 'var(--color-vocab)' }} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {zoneReadyGames.map((g) => renderGameCard(g, false))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Nhóm Sắp có (chỉ hiển thị nếu còn chế độ chưa sẵn sàng) */}
      {comingSoonGames.length > 0 && (
        <section
          className="space-y-3 pt-4 border-t"
          style={{ borderColor: 'var(--color-border)' }}
          aria-label="Chế độ sắp có"
          data-testid="hub-coming-soon-section"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4" style={{ color: 'var(--color-text-dim)' }} />
              <h2 className="text-base font-bold" style={{ color: 'var(--color-text-dim)' }}>
                Sắp có ({comingSoonGames.length})
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {comingSoonGames.map((g) => renderGameCard(g, true))}
          </div>
        </section>
      )}

      {/* Sheet chọn chế độ Luyện / Thi / Tăng tốc / Ngược */}
      {sheetEverOpened && (
        <Suspense fallback={null}>
          <LazySheet
            open={activeGame !== null}
            onClose={() => setActiveGame(null)}
            title={activeGame ? `${activeGame.code} · ${activeGame.title}` : ''}
            subtitle={activeGame?.subtitleVi}
            side="bottom"
          >
            {activeGame && (
              <div className="space-y-4" data-testid="hub-mode-sheet">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={activeGame.skill}>{activeGame.skillLabelVi}</Pill>
                  <Pill tone="neutral" icon={<Clock className="w-3.5 h-3.5" />}>
                    {activeGame.estMinutes[0]}–{activeGame.estMinutes[1]} phút
                  </Pill>
                  {activeGame.status === 'ready' && (
                    <Pill tone="info">
                      Band ≈ {levelToBand(hubStats?.skillLevels[activeGame.id] ?? 1).toFixed(1)}
                    </Pill>
                  )}
                  {activeGame.status !== 'ready' && <Pill tone="neutral">Sắp có</Pill>}
                </div>

                {activeGame.status === 'ready' ? (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                      Chọn chế độ bắt đầu:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeGame.modes.map((mode, idx) => (
                        <div
                          key={mode}
                          className="p-3.5 rounded-[var(--radius-md)] border flex flex-col justify-between gap-3"
                          style={{
                            backgroundColor: 'var(--color-surface-2)',
                            borderColor:
                              idx === 0 ? `var(--color-${activeGame.skill})` : 'var(--color-border)',
                          }}
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                              {modeLabelVi(mode)}
                            </div>
                            <p
                              className="text-xs leading-relaxed"
                              style={{ color: 'var(--color-text-dim)' }}
                            >
                              {MODE_DESC_VI[mode]}
                            </p>
                          </div>
                          <Button
                            variant={idx === 0 ? 'primary' : 'secondary'}
                            skill={activeGame.skill}
                            rightIcon={<Play className="w-4 h-4" />}
                            onClick={() => launchGame(activeGame, mode)}
                            data-testid={`hub-launch-${activeGame.id}-${mode}`}
                            className="w-full"
                          >
                            Bắt đầu · {modeLabelVi(mode)}
                          </Button>
                        </div>
                      ))}

                      {REVERSE_SUPPORTED_GAMES.has(activeGame.id) && (
                        <div
                          className="p-3.5 rounded-[var(--radius-md)] border flex flex-col justify-between gap-3"
                          style={{
                            backgroundColor:
                              'color-mix(in srgb, var(--color-info) 10%, var(--color-surface-2))',
                            borderColor:
                              'color-mix(in srgb, var(--color-info) 45%, var(--color-border))',
                          }}
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--color-text)' }}>
                              <Repeat className="w-4 h-4" style={{ color: 'var(--color-info)' }} />
                              <span>Biến thể {REVERSE_LABEL_VI[activeGame.id] ?? 'Học ngược'}</span>
                            </div>
                            <p
                              className="text-xs leading-relaxed"
                              style={{ color: 'var(--color-text-dim)' }}
                            >
                              Đảo góc nhìn đề thi: phân tích cấu trúc bẫy, nối cặp paraphrase hoặc
                              bóc tách bài mẫu Band 8.
                            </p>
                          </div>
                          <Button
                            variant="secondary"
                            skill="info"
                            rightIcon={<Repeat className="w-4 h-4" />}
                            onClick={() => launchGame(activeGame, 'training', { reverse: true })}
                            data-testid={`hub-launch-${activeGame.id}-reverse`}
                            className="w-full"
                          >
                            Mở chế độ {REVERSE_LABEL_VI[activeGame.id] ?? 'Ngược'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
                      Chế độ này đang trong lộ trình phát triển tiếp theo. Bạn có thể xem trước mô tả
                      hoặc chọn các chế độ đã sẵn sàng ở trên.
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => launchGame(activeGame, activeGame.modes[0] ?? 'training')}
                      data-testid={`hub-preview-${activeGame.id}`}
                    >
                      Xem màn giới thiệu
                    </Button>
                  </div>
                )}
              </div>
            )}
          </LazySheet>
        </Suspense>
      )}

      {/* Hệ Bùa Học Tập */}
      {charmsEverOpened && (
        <Suspense fallback={null}>
          <LazyCharmsSheet
            open={charmsSheetOpen}
            onClose={() => setCharmsSheetOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );

  return (
    <SlotHost
      name="HubLayout"
      slotProps={{
        selectedZone,
        onSelectZone: setSelectedZone,
        visibleZones,
        recommendedGame,
        openCharmsSheet,
        onOpenVocab: () => navigate('/vocab'),
        unlockedGateBadges,
      }}
      fallback={defaultHub}
    />
  );
};
