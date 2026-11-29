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

// Phục vụ kho asset ngoài Git (D:\English-assets\{skins,atmosphere}) cho DEV sandbox (#/dev/skin-sandbox/:skin)
const devLocalVaultSkins = (): Plugin => ({
  name: 'dev-local-vault-skins',
  apply: 'serve',
  configureServer(server) {
    const MIME: Record<string, string> = {
      '.woff2': 'font/woff2',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
      '.json': 'application/json; charset=utf-8',
      '.m4a': 'audio/mp4',
      '.mp3': 'audio/mpeg',
    };
    const roots: Array<[string, string]> = [
      ['/vault/skins/', path.resolve('D:/English-assets/skins')],
      ['/vault/atmosphere/', path.resolve('D:/English-assets/atmosphere')],
    ];
    server.middlewares.use((req, res, next) => {
      const urlPath = (req.url || '').split('?')[0];
      const match = roots.find(([prefix]) => urlPath.startsWith(prefix));
      if (!match) return next();
      const [prefix, baseDir] = match;
      const rel = decodeURIComponent(urlPath.slice(prefix.length));
      if (rel.includes('..')) {
        res.statusCode = 400;
        return res.end('Bad path');
      }
      const fullPath = path.resolve(baseDir, rel);
      if (!fullPath.startsWith(baseDir) || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        return next();
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      const stat = fs.statSync(fullPath);
      const range = req.headers.range;
      if (range && range.startsWith('bytes=')) {
        const [s, e] = range.slice(6).split('-');
        const start = parseInt(s, 10) || 0;
        const end = e ? Math.min(parseInt(e, 10), stat.size - 1) : stat.size - 1;
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', String(stat.size));
      fs.createReadStream(fullPath).pipe(res);
    });
  },
});

// Chunk nạp lười: đủ 18 chế độ (v1..v3, r1..r3, l1..l2, w1..w2, s1..s2, x1, n1..n5), Placement, màn phụ,
// ChartRenderer/GradingPanel/Highlighter/MapView/PassageView/schemas/BYOD/Shadow/Reverse, kho legacy, fixture test.
const LAZY_CHUNK_GLOBS = [
  'assets/{v1,v2,v3,r1,r2,r3,l1,l2,w1,w2,s1,s2,x1,n1,n2,n3,n4,n5}-*.js',
  'assets/{skin-standard,skin-phonk,skin-lofi,skin-pixel,SkinPicker,RainWindow,PlacementScreen,ChartRenderer,GradingPanel,PortfolioScreen,OnboardingScreen,SettingsScreen,StatsScreen,CreditsScreen,PlaceholderScreens,VocabStudioScreen,FlashcardStudyScreen,VocabGymScreen,QuickLookupModal,VocabDetailPanel,RescueSheet,ImagePickerSheet,BulkImportModal,VocabStatsPanel,gymEngines,bulkCodec,Highlighter,MapView,PassageView,listeningAnswer,legacyEntry,log,integrity,sfx,AtmosphereDrawer,AmbientCanvas,bgmEngine,ambientSynth,RecapScreen,schemas,recorder,taxonomy,ReverseReadingFlow,ByodManagerCard,lexpackImporter,SafeRedo,surfaceLint,ShadowPlayer,ShadowEngine,PostMortem,TrackPlayer,HarvestSheet,SyntacticCardList,MasterStories,MultimodalExportCard,Take2Hud,VerbatimGate,PlanGate,ConnectorDiet,ExplanationV2Card,V2SprintRunner,N1ErrorBoss,N2OverviewForge,N3BackTranslation,N4InputGarden,N5ProsodyLab,S2ThreeSecondRule,R3GapFiller,X1ExamRoom}-*.{js,css}',
  'assets/*_fixtures-*.js',
];
export default defineConfig(() => ({
  base: process.env.VITE_BASE_PATH ?? '/',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __GIT_SHA__: JSON.stringify(GIT_SHA),
    __BUILD_DATE__: JSON.stringify(BUILD_DATE),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('/node_modules/react/') ||
            norm.includes('/node_modules/react-dom/') ||
            norm.includes('/node_modules/wouter/')
          ) {
            return 'vendor';
          }
          if (norm.includes('/node_modules/dexie/')) {
            return 'dexie';
          }
          const skinMatch = /\/src\/skins\/(standard|phonk|lofi|pixel)\//.exec(norm);
          if (skinMatch && !norm.includes('/sandbox/')) {
            return `skin-${skinMatch[1]}`;
          }
          return undefined;
        },
      },
    },
  },
  plugins: [
    fontsourceWoff2Only(),
    devLocalVaultSkins(),
    cspMeta(),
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
        name: 'IceElse · Lộ trình IELTS 8.0',
        short_name: 'IceElse',
        description: 'Ứng dụng luyện IELTS Academic 6.0 → 8.0 dạng Focus Arcade',
        lang: 'vi',
        theme_color: '#F7F8FB',
        background_color: '#F7F8FB',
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
          'assets/icons/games/**',
          'assets/icons/badges/**',
          'assets/icons/vault/**',
          'assets/icons/zones/**',
          'assets/illustrations/**',
          'roguelike_sheet.png',
          'dungeon_tilemap.png',
          'app_icon.png',
          'app_icon.ico',
          'pwa-*.png',
          'maskable-*.png',
          'apple-touch-icon.png',
          'fonts/skins/**',
          '**/*-cyrillic-*',
          '**/*-greek-*',
          '**/*.woff',
          LAZY_CHUNK_GLOBS,
        ].flat(),
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Workbox chỉ chép thân hàm vào sw.js nên regex và plugin phải tự chứa hoàn toàn bên trong (Bẫy B2 & B5).
            urlPattern: ({ url }) =>
              /\/assets\/((v[123]|r[123]|l[12]|w[12]|s[12]|x1|n[12345])-|skin-(standard|phonk|lofi|pixel)-|SkinPicker-|RainWindow-|PlacementScreen-|ChartRenderer-|GradingPanel-|PortfolioScreen-|OnboardingScreen-|SettingsScreen-|StatsScreen-|CreditsScreen-|PlaceholderScreens-|VocabStudioScreen-|FlashcardStudyScreen-|VocabGymScreen-|QuickLookupModal-|VocabDetailPanel-|RescueSheet-|ImagePickerSheet-|BulkImportModal-|VocabStatsPanel-|gymEngines-|bulkCodec-|Highlighter-|MapView-|PassageView-|listeningAnswer-|legacyEntry-|log-|integrity-|sfx-|AtmosphereDrawer-|AmbientCanvas-|bgmEngine-|ambientSynth-|RecapScreen-|schemas-|recorder-|taxonomy-|ReverseReadingFlow-|ByodManagerCard-|lexpackImporter-|SafeRedo-|surfaceLint-|ShadowPlayer-|ShadowEngine-|PostMortem-|TrackPlayer-|HarvestSheet-|SyntacticCardList-|MasterStories-|MultimodalExportCard-|Take2Hud-|VerbatimGate-|PlanGate-|ConnectorDiet-|ExplanationV2Card-|V2SprintRunner-|N1ErrorBoss-|N2OverviewForge-|N3BackTranslation-|N4InputGarden-|N5ProsodyLab-|S2ThreeSecondRule-|R3GapFiller-|X1ExamRoom-|[a-z0-9]+_fixtures-)/.test(
                url.pathname,
              ),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-chunks',
              expiration: { maxEntries: 150, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/') && url.pathname.endsWith('.json'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'lexicon-data',
              expiration: { maxEntries: 250, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) =>
              /\/vault\/skins\/.*\/fonts\/.*\.woff2$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-skin-fonts',
              expiration: {
                maxEntries: 24,
                maxAgeSeconds: 90 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) =>
              /\/vault\/skins\/.*\.(webp|png|svg|json|m4a)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-skin-assets',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 90 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) =>
              /\/vault\/atmosphere\/(icons|vfx|sfx)\/.*\.(webp|m4a|json)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-atmosphere-ui',
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 90 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) =>
              /\/vault\/atmosphere\/bgm\/.*\.(m4a|mp3)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-atmosphere-bgm',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 90 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            // OPT-4: manifest luôn thử mạng trước (3 s) để thấy bản dữ liệu mới; mất mạng thì dùng bản đệm.
            urlPattern: ({ url }) => /\/vault\/shard-manifest\.json$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'lexicon-manifest',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 10 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) =>
              url.pathname.includes('/vault/') && /\.(json|gz|lexpack)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-vault-shards',
              expiration: { maxEntries: 300, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes('/api/vocab/media/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-vocab-media',
              expiration: { maxEntries: 500, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) =>
              // OPT-5: chỉ audio lõi. Audio vault có route + cache riêng bên dưới.
              url.pathname.includes('/audio/') &&
              !url.pathname.includes('/vault/') &&
              /\.(mp3|m4a|webm|ogg|opus)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-audio',
              expiration: { maxEntries: 1500, maxAgeSeconds: 90 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) =>
              // OPT-5: audio vault (D-MAX-11) — không ExpirationPlugin, chỉ xoá khi người dùng bấm.
              url.pathname.includes('/vault/') &&
              /\.(mp3|m4a|webm|ogg|opus)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexicon-vault-audio',
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
              plugins: [
                {
                  cacheWillUpdate: async ({ response }) => {
                    if (
                      !response ||
                      response.status !== 200 ||
                      response.redirected ||
                      response.type === 'opaqueredirect'
                    ) {
                      return null;
                    }
                    const ct = response.headers.get('content-type') || '';
                    if (ct.includes('text/html')) return null;
                    return response;
                  },
                },
              ],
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
