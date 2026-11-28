import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { TodayScreen } from './screens/TodayScreen';
import { HubScreen } from './screens/HubScreen';
import { ErrorBoundary } from './ErrorBoundary';
import { Skeleton } from '../design/components/Skeleton';

// X5: mọi route nặng (game, Thống kê, Cài đặt, Legacy...) tải theo nhu cầu để JS ở `#/` nhỏ;
// HubScreen chỉ ~4,7 KB gzip (Sheet & CharmsSheet vẫn nạp lười bên trong) nên render đồng bộ tức thì.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithMotion<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return lazy(() =>
    Promise.all([import('./MotionScope'), loader()]).then(([{ MotionScope }, { default: Comp }]) => {
      const Wrapped = ((props: React.ComponentProps<T>) => (
        <MotionScope>
          <Comp {...props} />
        </MotionScope>
      )) as unknown as T;
      return { default: Wrapped };
    }),
  );
}

const PlayScreen = lazyWithMotion(() =>
  import('./screens/PlayScreen').then((m) => ({ default: m.PlayScreen })),
);
const LibraryPlaceholderScreen = lazyWithMotion(() =>
  import('./screens/PlaceholderScreens').then((m) => ({ default: m.LibraryPlaceholderScreen })),
);
const OnboardingScreen = lazyWithMotion(() =>
  import('../features/onboarding/OnboardingScreen').then((m) => ({ default: m.OnboardingScreen })),
);
const PlacementScreen = lazyWithMotion(() =>
  import('../features/placement/PlacementScreen').then((m) => ({ default: m.PlacementScreen })),
);
const StatsScreen = lazyWithMotion(() =>
  import('../features/stats/StatsScreen').then((m) => ({ default: m.StatsScreen })),
);
const SettingsScreen = lazyWithMotion(() =>
  import('../features/settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
);
const CreditsScreen = lazyWithMotion(() =>
  import('../features/settings/CreditsScreen').then((m) => ({ default: m.CreditsScreen })),
);
const PortfolioScreen = lazyWithMotion(() =>
  import('../features/portfolio/PortfolioScreen').then((m) => ({ default: m.PortfolioScreen })),
);
const VocabStudioScreen = lazyWithMotion(() =>
  import('../features/vocab/VocabStudioScreen').then((m) => ({ default: m.VocabStudioScreen })),
);
const FlashcardStudyScreen = lazyWithMotion(() =>
  import('../features/vocab/FlashcardStudyScreen').then((m) => ({ default: m.FlashcardStudyScreen })),
);
const VocabGymScreen = lazyWithMotion(() =>
  import('../features/vocab/VocabGymScreen').then((m) => ({ default: m.VocabGymScreen })),
);
const LegacyScreen = lazy(() =>
  import('./screens/LegacyScreen').then((m) => ({ default: m.LegacyScreen })),
);

// X6: route dev chỉ tồn tại khi chạy `vite` (DEV); bản build không chứa các màn này.
const DevComponentsScreen = import.meta.env.DEV
  ? lazy(() =>
      import('./screens/DevComponentsScreen').then((m) => ({ default: m.DevComponentsScreen })),
    )
  : null;
const SpeechDevScreen = import.meta.env.DEV
  ? lazy(() =>
      import('../features/dev/SpeechDevScreen').then((m) => ({ default: m.SpeechDevScreen })),
    )
  : null;
const SkinSandboxScreens = import.meta.env.DEV
  ? {
      standard: lazy(() => import('../skins/standard/sandbox')),
      phonk: lazy(() => import('../skins/phonk/sandbox')),
      lofi: lazy(() => import('../skins/lofi/sandbox')),
      pixel: lazy(() => import('../skins/pixel/sandbox')),
    }
  : null;

/** B7: giữ khung trong suốt trong 150ms đầu để chuyển route nhanh không loé Skeleton. */
export const DelayedFallback: React.FC<{ delayMs?: number; className?: string }> = ({
  delayMs = 150,
  className = 'max-w-xl mx-auto p-6 space-y-4',
}) => {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSkeleton(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!showSkeleton) {
    return <div className="min-h-[65vh]" aria-hidden="true" />;
  }

  return (
    <div className={className} role="status" aria-label="Đang tải màn hình">
      <Skeleton className="h-10 w-1/2" />
      <Skeleton lines={4} />
    </div>
  );
};

export const AppRoutes: React.FC = () => {
  const [location] = useLocation();

  // B7: tải trước nhẹ các màn khung lúc trình duyệt rảnh trên trang Hôm nay (sau 1800ms để không chạm LCP).
  useEffect(() => {
    if (typeof window === 'undefined' || location !== '/') return;
    let cancelled = false;
    let idleId: number | null = null;
    let stepTimer: number | null = null;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const preloadQueue: Array<() => Promise<unknown>> = [
      () => import('../features/stats/StatsScreen'),
      () => import('./screens/PlaceholderScreens'),
      () => import('../features/portfolio/PortfolioScreen'),
      () => import('../features/settings/SettingsScreen'),
      () => import('../features/placement/PlacementScreen'),
      () => import('../features/onboarding/OnboardingScreen'),
      () => import('./screens/PlayScreen'),
    ];

    const runNext = (idx: number) => {
      if (cancelled || idx >= preloadQueue.length) return;
      const fire = () => {
        if (cancelled) return;
        void preloadQueue[idx]()
          .catch(() => undefined)
          .finally(() => {
            if (!cancelled && idx + 1 < preloadQueue.length) {
              stepTimer = window.setTimeout(() => runNext(idx + 1), 120);
            }
          });
      };
      if (typeof w.requestIdleCallback === 'function') {
        idleId = w.requestIdleCallback(fire, { timeout: 3500 });
      } else {
        stepTimer = window.setTimeout(fire, 180);
      }
    };

    const startTimer = window.setTimeout(() => runNext(0), 1800);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (stepTimer !== null) window.clearTimeout(stepTimer);
      if (idleId !== null && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
    };
  }, [location]);

  return (
    // X10: đổi route thì ErrorBoundary được dựng lại, lỗi ở màn này không kẹt sang màn khác.
    <ErrorBoundary key={location}>
      <Suspense fallback={<DelayedFallback delayMs={150} />}>
        <Switch>
          <Route path="/" component={TodayScreen} />
          <Route path="/hub" component={HubScreen} />
          <Route path="/practice" component={HubScreen} />
          <Route path="/play/:gameId">
            {(params) => <PlayScreen gameId={params.gameId} />}
          </Route>
          <Route path="/exam">{() => <PlayScreen gameId="x1" />}</Route>
          <Route path="/stats" component={StatsScreen} />
          <Route path="/vocab/study">{() => <FlashcardStudyScreen />}</Route>
          <Route path="/vocab/gym/:mode">
            {(params) => <VocabGymScreen mode={params.mode} />}
          </Route>
          <Route path="/vocab" component={VocabStudioScreen} />
          <Route path="/portfolio" component={PortfolioScreen} />
          <Route path="/writing/portfolio" component={PortfolioScreen} />
          <Route path="/library" component={LibraryPlaceholderScreen} />
          <Route path="/placement" component={PlacementScreen} />
          <Route path="/onboarding" component={OnboardingScreen} />
          <Route path="/settings" component={SettingsScreen} />
          <Route path="/credits" component={CreditsScreen} />
          {DevComponentsScreen && <Route path="/dev/components" component={DevComponentsScreen} />}
          {SpeechDevScreen && <Route path="/dev/speech" component={SpeechDevScreen} />}
          {SkinSandboxScreens && (
            <Route path="/dev/skin-sandbox/:skin">
              {(params) => {
                const key = params.skin as keyof typeof SkinSandboxScreens;
                const SandboxComp = SkinSandboxScreens[key] ?? SkinSandboxScreens.standard;
                return <SandboxComp />;
              }}
            </Route>
          )}
          <Route path="/legacy" component={LegacyScreen} />
          <Route>{() => <TodayScreen />}</Route>
        </Switch>
      </Suspense>
    </ErrorBoundary>
  );
};
