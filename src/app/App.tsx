import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, Router, useLocation } from 'wouter';
import {
  CalendarCheck2,
  LayoutGrid,
  BarChart3,
  Settings,
  Flame,
  Star,
  GraduationCap,
  RefreshCw,
} from 'lucide-react';
import { ThemeProvider, AudioProvider, AtmosphereProvider, useAtmosphere } from './providers';
import { AppRoutes } from './routes';
import { useAppHashLocation, useAppHashSearch } from './hashRouter';
import { useShellStats } from './useShellStats';
import {
  AtmosphereBackdrop,
  AtmospherePill,
  ThemeAccentIcon,
  clearAtmosphereCache,
} from '../design/atmosphere';
import { RouteTransition } from '../design/shell/RouteTransition';
import { SlotHost } from '../design/shell/SlotHost';
import { juice } from '../design/juice';

const LazyQuickLookupModal = lazy(() =>
  import('../features/vocab/QuickLookupModal').then((m) => ({ default: m.QuickLookupModal })),
);

const LazyAmbientCanvas = lazy(() =>
  import('../design/atmosphere/AmbientCanvas').then((m) => ({ default: m.AmbientCanvas })),
);

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    path: '/',
    label: 'Hôm nay',
    shortLabel: 'Hôm nay',
    icon: <CalendarCheck2 className="w-5 h-5" />,
  },
  {
    path: '/hub',
    label: 'Sảnh 6 Khu',
    shortLabel: 'Sảnh 6 Khu',
    icon: <LayoutGrid className="w-5 h-5" />,
  },
  {
    path: '/stats',
    label: 'Hồ sơ & Boss',
    shortLabel: 'Hồ sơ',
    icon: <BarChart3 className="w-5 h-5" />,
  },
  {
    path: '/settings',
    label: 'Kho & Cài đặt',
    shortLabel: 'Cài đặt',
    icon: <Settings className="w-5 h-5" />,
  },
];

const ShellLayout: React.FC = () => {
  const [location] = useLocation();
  const stats = useShellStats();
  const { effectiveAtmosphere, examLock } = useAtmosphere();
  const xpText = `${stats.xp >= 1000 ? stats.xp.toLocaleString('vi-VN') : stats.xp} XP`;
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const [quotaWarning, setQuotaWarning] = useState(false);
  const [quotaUsagePct, setQuotaUsagePct] = useState<number | null>(null);
  const [quickLookupOpen, setQuickLookupOpen] = useState(false);
  const [quickLookupEverOpened, setQuickLookupEverOpened] = useState(false);

  // Phím tắt toàn cục Ctrl+K / Cmd+K mở thanh tra nhanh từ vựng (tải lười khi mở lần đầu)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickLookupEverOpened(true);
        setQuickLookupOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  // X9: lắng nghe sự kiện có bản Service Worker mới; PB-17: lắng nghe QuotaExceededError toàn cục.
  useEffect(() => {
    const onSwUpdate = () => setSwUpdateAvailable(true);
    const onQuota = () => setQuotaWarning(true);
    window.addEventListener('lexicon:sw-update', onSwUpdate);
    window.addEventListener('lexicon:quota-exceeded', onQuota);
    return () => {
      window.removeEventListener('lexicon:sw-update', onSwUpdate);
      window.removeEventListener('lexicon:quota-exceeded', onQuota);
    };
  }, []);

  // A:NẶNG-08: chủ động cảnh báo khi bộ nhớ trình duyệt đạt ngưỡng >= 80% quota.
  useEffect(() => {
    let active = true;
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then(({ usage, quota }) => {
          if (!active) return;
          if (
            typeof usage === 'number' &&
            typeof quota === 'number' &&
            quota > 0 &&
            usage / quota >= 0.8
          ) {
            setQuotaUsagePct(Math.min(100, Math.round((usage / quota) * 100)));
            setQuotaWarning(true);
          }
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, []);

  // PB-09: tự xin quyền lưu trữ bền vững khi mở dưới dạng PWA trên màn hình chính.
  useEffect(() => {
    const isStandalone =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone && typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => undefined);
    }
  }, []);

  const handleApplySwUpdate = () => {
    const apply = (window as Window & { __lexiconApplyUpdate?: () => void }).__lexiconApplyUpdate;
    if (typeof apply === 'function') {
      apply();
    } else {
      window.location.reload();
    }
  };

  // Ẩn shell khi đang ở trong phiên game, phòng ôn thẻ từ vựng hoặc màn legacy
  const isFullscreenRoute =
    location.startsWith('/play/') ||
    location === '/legacy' ||
    location.startsWith('/exam') ||
    location.startsWith('/vocab/study') ||
    location.startsWith('/vocab/gym/');

  const isExamOrLegacyRoute = location === '/legacy' || location.startsWith('/exam');
  const showAtmosphereStage = effectiveAtmosphere !== 'standard' && !examLock && !isExamOrLegacyRoute;

  if (isFullscreenRoute) {
    return (
      <div
        className="min-h-screen"
        style={{
          backgroundColor: showAtmosphereStage ? 'transparent' : 'var(--color-bg)',
          color: 'var(--color-text)',
        }}
      >
        <SlotHost name="Backdrop" fallback={showAtmosphereStage ? <AtmosphereBackdrop /> : null} />
        {showAtmosphereStage && (
          <Suspense fallback={null}>
            <LazyAmbientCanvas />
          </Suspense>
        )}
        <AppRoutes />
        {quickLookupEverOpened && (
          <Suspense fallback={null}>
            <LazyQuickLookupModal open={quickLookupOpen} onClose={() => setQuickLookupOpen(false)} />
          </Suspense>
        )}
      </div>
    );
  }

  const isNavActive = (itemPath: string) => {
    if (itemPath === '/') return location === '/' || location === '';
    if (itemPath === '/hub') return location.startsWith('/hub') || location.startsWith('/practice');
    if (itemPath === '/stats') {
      return (
        location.startsWith('/stats') ||
        location.startsWith('/vocab') ||
        location.startsWith('/library') ||
        location.startsWith('/portfolio') ||
        location.startsWith('/writing/portfolio')
      );
    }
    if (itemPath === '/settings') {
      return location.startsWith('/settings') || location.startsWith('/credits');
    }
    return location.startsWith(itemPath);
  };

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row"
      style={{
        backgroundColor: showAtmosphereStage ? 'transparent' : 'var(--color-bg)',
        color: 'var(--color-text)',
      }}
    >
      <SlotHost name="Backdrop" fallback={showAtmosphereStage ? <AtmosphereBackdrop /> : null} />
      {showAtmosphereStage && (
        <Suspense fallback={null}>
          <LazyAmbientCanvas />
        </Suspense>
      )}
      {/* Sidebar Desktop (>= 1024px, rộng 240px chuẩn 08 §4) */}
      <aside
        className="hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col lg:justify-between border-r p-4 sticky top-0 h-screen"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
        aria-label="Điều hướng chính"
      >
        <div className="space-y-6">
          {/* Logo */}
          <Link
            href="/"
            className="w-full flex items-center gap-3 px-2 py-1.5 min-h-[44px] rounded-[var(--radius-md)] text-left cursor-pointer"
          >
            <div
              className="w-10 h-10 rounded-[var(--radius-md)] flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface-2))',
                borderColor: 'var(--color-info)',
                color: 'var(--color-info)',
              }}
            >
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight truncate" style={{ color: 'var(--color-text)' }}>
                IceElse
              </div>
              <div className="text-xs font-medium" style={{ color: 'var(--color-text-dim)' }}>
                IELTS Academic 8.0
              </div>
            </div>
            <span className="sr-only"> — Về Hôm nay</span>
          </Link>

          {/* Menu 4 mục */}
          <nav className="space-y-1" data-ui="nav">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item.path);
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => juice('ui.nav')}
                  aria-current={active ? 'page' : undefined}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-[var(--radius-md)] flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--color-info) 14%, var(--color-surface-2))'
                      : 'transparent',
                    color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                    borderLeft: active ? '3px solid var(--color-info)' : '3px solid transparent',
                  }}
                >
                  <span style={{ color: active ? 'var(--color-info)' : 'var(--color-text-dim)' }}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Nút Không gian học + Streak & XP ở đáy sidebar */}
        <div className="space-y-2.5">
          <AtmospherePill variant="desktop" />
          <div
            className="p-3.5 rounded-[var(--radius-md)] border space-y-2"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-text)' }}>
                <ThemeAccentIcon
                  slot="streak"
                  size={16}
                  fallback={<Flame className="w-4 h-4 shrink-0" style={{ color: 'var(--color-writing)' }} />}
                />
                Chuỗi ngày học
              </span>
              <span
                className="font-bold tabular-nums"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
                data-testid="shell-streak"
              >
                {stats.streak} ngày
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-text)' }}>
                <ThemeAccentIcon
                  slot="xp"
                  size={16}
                  fallback={<Star className="w-4 h-4 shrink-0" style={{ color: 'var(--color-partial)' }} />}
                />
                Tổng kinh nghiệm
              </span>
              <span
                className="font-bold tabular-nums"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
                data-testid="shell-xp"
              >
                {xpText}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Header nhỏ cho Mobile/Tablet (<1024px) */}
      <header
        data-ui="hud"
        className="flex lg:hidden items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b sticky top-0 z-30"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <Link
          href="/"
          className="flex items-center gap-2 min-w-0 min-h-[44px] text-left cursor-pointer"
        >
          <div
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface-2))',
              borderColor: 'var(--color-info)',
              color: 'var(--color-info)',
            }}
          >
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-sm font-bold block leading-none truncate" style={{ color: 'var(--color-text)' }}>
              IceElse
            </span>
            <span className="text-xs block truncate" style={{ color: 'var(--color-text-dim)' }}>
              IELTS 8.0
            </span>
          </div>
          <span className="sr-only"> — Về Hôm nay</span>
        </Link>

        <div
          className="flex items-center gap-2 text-xs font-semibold tabular-nums shrink-0"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <span className="inline-flex items-center gap-1" data-testid="shell-streak-mobile">
            <ThemeAccentIcon
              slot="streak"
              size={14}
              fallback={<Flame className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-writing)' }} />}
            />
            {stats.streak}
          </span>
          <span className="inline-flex items-center gap-1" data-testid="shell-xp-mobile">
            <ThemeAccentIcon
              slot="xp"
              size={14}
              fallback={<Star className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-partial)' }} />}
            />
            {xpText}
          </span>
          <AtmospherePill variant="mobile" />
        </div>
      </header>

      {/* Vùng nội dung chính (tối đa 1200px chuẩn 08 §4) */}
      <main data-ui="stage" className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8">
        <RouteTransition routeKey={location} className="max-w-[1200px] mx-auto">
          {quotaWarning && !isFullscreenRoute && (
            <div
              role="alert"
              data-testid="quota-exceeded-banner"
              className="mb-4 px-4 py-3 rounded-[var(--radius-md)] border flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-wrong) 14%, var(--color-surface))',
                borderColor: 'var(--color-wrong)',
                color: 'var(--color-text)',
              }}
            >
              <span className="text-sm font-semibold">
                {quotaUsagePct !== null
                  ? `Bộ nhớ đã dùng ${quotaUsagePct}% rồi, dọn bớt nhạc cũ để lưu bài nha.`
                  : 'Bộ nhớ sắp đầy rồi, dọn bớt nhạc và hiệu ứng cũ để lưu bài nha.'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void clearAtmosphereCache().finally(() => {
                      setQuotaWarning(false);
                      setQuotaUsagePct(null);
                    });
                  }}
                  className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-wrong)',
                    color: 'var(--color-text)',
                  }}
                >
                  Dọn nhạc và hiệu ứng đã tải
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuotaWarning(false);
                    setQuotaUsagePct(null);
                  }}
                  className="inline-flex items-center min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                >
                  Đóng
                </button>
              </div>
            </div>
          )}
          {swUpdateAvailable && !isFullscreenRoute && (
            <div
              role="status"
              aria-live="polite"
              data-testid="sw-update-toast"
              className="mb-4 px-4 py-3 rounded-[var(--radius-md)] border flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface))',
                borderColor: 'var(--color-info)',
                color: 'var(--color-text)',
              }}
            >
              <span className="text-sm font-semibold">
                Có bản mới của IceElse. Tải lại để áp dụng?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplySwUpdate}
                  data-testid="sw-update-reload"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-info)',
                    color: 'var(--color-on-accent, var(--color-bg))',
                  }}
                >
                  <RefreshCw className="w-4 h-4" />
                  Tải lại
                </button>
                <button
                  type="button"
                  onClick={() => setSwUpdateAvailable(false)}
                  className="inline-flex items-center min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                >
                  Để sau
                </button>
              </div>
            </div>
          )}
          <AppRoutes />
        </RouteTransition>
      </main>

      {/* Bottom Tab Bar cho Mobile & Tablet (<1024px) */}
      <nav
        data-ui="nav"
        className="flex lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t justify-around items-center px-1 py-1.5"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
        aria-label="Điều hướng di động"
      >
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(item.path);
          return (
            <Link
              key={item.path}
              href={item.path}
              onClick={() => juice('ui.nav')}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center flex-1 min-w-0 min-h-[44px] px-1 py-1 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer"
              style={{
                color: active ? 'var(--color-info)' : 'var(--color-text-dim)',
              }}
            >
              {item.icon}
              <span className="mt-0.5 truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
      {/* Thanh tra nhanh toàn cục Ctrl+K (nạp lười chỉ khi mở lần đầu) */}
      {quickLookupEverOpened && (
        <Suspense fallback={null}>
          <LazyQuickLookupModal open={quickLookupOpen} onClose={() => setQuickLookupOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AtmosphereProvider>
        <AudioProvider>
          <Router hook={useAppHashLocation} searchHook={useAppHashSearch}>
            <ShellLayout />
          </Router>
        </AudioProvider>
      </AtmosphereProvider>
    </ThemeProvider>
  );
};

export default App;
