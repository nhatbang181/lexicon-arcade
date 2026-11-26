import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkgJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
  version?: string;
};
const APP_VERSION = pkgJson.version ?? '3.4.0';
const GIT_SHA = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || 'dev';
  } catch {
    return 'dev';
  }
})();
const BUILD_DATE = (() => {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${now.getFullYear()}`;
})();

const realNodeModules = (() => {
  try {
    return fs.realpathSync(path.resolve(process.cwd(), 'node_modules'));
  } catch {
    return path.resolve(process.cwd(), 'node_modules');
  }
})();

// X8: fontsource kèm cả bản .woff cho trình duyệt cũ. Chỉ giữ woff2 để dist nhỏ và không có font thừa.
const fontsourceWoff2Only = (): Plugin => ({
  name: 'fontsource-woff2-only',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@fontsource') || !id.endsWith('.css')) return null;
    return code.replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '');
  },
});

// X13: CSP chỉ chèn vào bản build (dev cần script nội tuyến của React Refresh và websocket HMR).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const cspMeta = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
});

// Nạp trước 4 file font cốt lõi của Hero Hôm nay song song với JS để triệt tiêu trễ font-swap làm nhảy LCP trên mạng Fast 4G.
const preloadHeroFonts = (): Plugin => ({
  name: 'preload-hero-fonts',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_html, ctx) {
      if (!ctx.bundle) return [];
      return Object.keys(ctx.bundle)
        .filter((f) => /be-vietnam-pro-(vietnamese|latin)-(400|700)-normal-.*\.woff2$/.test(f))
        .map((f) => ({
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'font',
            type: 'font/woff2',
            crossorigin: '',
            href: `./${f}`,
          },
          injectTo: 'head' as const,
        }));
    },
  },
});

// Chunk nạp lười: 9 game, Placement, màn phụ, ChartRenderer/GradingPanel/Highlighter/MapView/PassageView, kho legacy, fixture test.
const LAZY_CHUNK_GLOBS = [
  'assets/{v1,v2,v3,r1,r2,l1,l2,w1,w2}-*.js',
  'assets/{PlacementScreen,ChartRenderer,GradingPanel,PortfolioScreen,OnboardingScreen,SettingsScreen,StatsScreen,CreditsScreen,Highlighter,MapView,PassageView,listeningAnswer,legacyEntry,log,integrity,sfx,RecapScreen}-*.{js,css}',
  'assets/*_fixtures-*.js',
];
export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/lexicon-arcade/' : '/',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __GIT_SHA__: JSON.stringify(GIT_SHA),
    __BUILD_DATE__: JSON.stringify(BUILD_DATE),
  },
  plugins: [
    fontsourceWoff2Only(),
    cspMeta(),
    preloadHeroFonts(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // favicon.ico đã được quét bởi globPatterns (*.ico); không lặp lại ở includeAssets để sw.js không trùng precache.
      includeAssets: [],
      // Icon manifest do trình duyệt tự tải khi cài; không cần nằm trong precache (≤ 1,5 MB).
      includeManifestIcons: false,
      manifest: {
        name: 'Lexicon Arcade V3 · Lộ trình 8.0',
        short_name: 'Lexicon 8.0',
        description: 'Ứng dụng luyện IELTS Academic 6.0 → 8.0 dạng Focus Arcade',
        lang: 'vi',
        theme_color: '#0B0F1A',
        background_color: '#0B0F1A',
        display: 'standalone',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Precache chỉ giữ vỏ app (entry, vendor, CSS, font, màn khung). Chunk game, kho legacy và fixture
        // nạp lười, được cache lúc chạy (runtimeCaching bên dưới) để precache ≤ 1,5 MB.
        globIgnores: [
          '**/soul_knight/**',
          'assets/ui/**',
          'roguelike_sheet.png',
          'dungeon_tilemap.png',
          'app_icon.png',
          'app_icon.ico',
          'pwa-*.png',
          'maskable-*.png',
          'apple-touch-icon.png',
          '**/*-cyrillic-*',
          '**/*-greek-*',
          '**/*.woff',
          LAZY_CHUNK_GLOBS,
        ].flat(),
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Workbox chỉ chép thân hàm vào sw.js nên regex phải nằm trong hàm (biến ngoài → ReferenceError trong SW).
            urlPattern: ({ url }) =>
              /\/assets\/((v[123]|r[12]|l[12]|w[12])-|PlacementScreen-|ChartRenderer-|GradingPanel-|PortfolioScreen-|OnboardingScreen-|SettingsScreen-|StatsScreen-|CreditsScreen-|Highlighter-|MapView-|PassageView-|listeningAnswer-|legacyEntry-|log-|integrity-|sfx-|RecapScreen-|[a-z0-9]+_fixtures-)/.test(
                url.pathname,
              ),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-chunks',
              expiration: { maxEntries: 80, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/') && url.pathname.endsWith('.json'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'lexicon-data',
              expiration: { maxEntries: 200, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/audio/') && /\.(mp3|webm|ogg)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-audio',
              expiration: { maxEntries: 1500, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
              rangeRequests: true,
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    // X14: không mở dev server ra LAN. Cần LAN thì `npm run dev -- --host`.
    host: '127.0.0.1',
    watch: {
      ignored: ['**/out/**', '**/test-results/**', '**/dist-e2e/**', '**/docs/**'],
    },
    fs: {
      allow: [process.cwd(), realNodeModules],
    },
  },
}));
