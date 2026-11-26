import React, { Suspense, lazy } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { TodayScreen } from './screens/TodayScreen';
import { ErrorBoundary } from './ErrorBoundary';
import { Skeleton } from '../design/components/Skeleton';

// X5: mọi route trừ Hôm nay tải theo nhu cầu để JS ở `#/` nhỏ.
// Tải song song `MotionScope` + chunk màn hình trong cùng 1 Suspense để không có thác nước 2 nhịp.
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

const HubScreen = lazyWithMotion(() =>
  import('./screens/HubScreen').then((m) => ({ default: m.HubScreen })),
);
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

const RouteFallback: React.FC = () => (
  <div className="max-w-xl mx-auto p-6 space-y-4" role="status" aria-label="Đang tải màn hình">
    <Skeleton className="h-10 w-1/2" />
    <Skeleton lines={4} />
  </div>
);

export const AppRoutes: React.FC = () => {
  const [location] = useLocation();

  return (
    // X10: đổi route thì ErrorBoundary được dựng lại, lỗi ở màn này không kẹt sang màn khác.
    <ErrorBoundary key={location}>
      <Suspense fallback={<RouteFallback />}>
        <Switch>
          <Route path="/" component={TodayScreen} />
          <Route path="/hub" component={HubScreen} />
          <Route path="/practice" component={HubScreen} />
          <Route path="/play/:gameId">
            {(params) => <PlayScreen gameId={params.gameId} />}
          </Route>
          <Route path="/exam">{() => <PlayScreen gameId="x1" />}</Route>
          <Route path="/stats" component={StatsScreen} />
          <Route path="/portfolio" component={PortfolioScreen} />
          <Route path="/writing/portfolio" component={PortfolioScreen} />
          <Route path="/library" component={LibraryPlaceholderScreen} />
          <Route path="/placement" component={PlacementScreen} />
          <Route path="/onboarding" component={OnboardingScreen} />
          <Route path="/settings" component={SettingsScreen} />
          <Route path="/credits" component={CreditsScreen} />
          {DevComponentsScreen && <Route path="/dev/components" component={DevComponentsScreen} />}
          {SpeechDevScreen && <Route path="/dev/speech" component={SpeechDevScreen} />}
          <Route path="/legacy" component={LegacyScreen} />
          <Route>{() => <TodayScreen />}</Route>
        </Switch>
      </Suspense>
    </ErrorBoundary>
  );
};
