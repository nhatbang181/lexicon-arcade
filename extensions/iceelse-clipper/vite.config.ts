import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');

function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function extensionBundlePlugin(): Plugin {
  return {
    name: 'iceelse-extension-bundle',
    async closeBundle() {
      // Build content script as standalone IIFE (non-lib so unused test-only exports tree-shake cleanly)
      await build({
        configFile: false,
        logLevel: 'silent',
        esbuild: {
          legalComments: 'none',
          minifyIdentifiers: true,
          minifySyntax: true,
          minifyWhitespace: true,
          drop: ['debugger'],
        },
        build: {
          outDir: DIST_DIR,
          emptyOutDir: false,
          target: 'chrome116',
          minify: 'esbuild',
          sourcemap: false,
          rollupOptions: {
            input: path.resolve(__dirname, 'src/content.ts'),
            output: {
              format: 'iife',
              entryFileNames: 'content.js',
              inlineDynamicImports: true,
            },
          },
        },
      });

      const staticCopies: Array<[string, string]> = [
        ['manifest.json', 'manifest.json'],
        ['src/popup.html', 'popup.html'],
        ['src/popup.css', 'popup.css'],
        ['src/sidepanel.html', 'sidepanel.html'],
        ['src/sidepanel.css', 'sidepanel.css'],
        ['src/options.html', 'options.html'],
      ];
      for (const [srcRel, destRel] of staticCopies) {
        const srcPath = path.resolve(__dirname, srcRel);
        const destPath = path.resolve(DIST_DIR, destRel);
        if (destRel.endsWith('.css')) {
          fs.writeFileSync(destPath, minifyCss(fs.readFileSync(srcPath, 'utf8')), 'utf8');
        } else if (destRel.endsWith('.json')) {
          fs.writeFileSync(destPath, JSON.stringify(JSON.parse(fs.readFileSync(srcPath, 'utf8'))), 'utf8');
        } else if (destRel.endsWith('.html')) {
          const html = fs
            .readFileSync(srcPath, 'utf8')
            .replace(/>\s+</g, '><')
            .replace(/\s{2,}/g, ' ')
            .trim();
          fs.writeFileSync(destPath, html, 'utf8');
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
      }
    },
  };
}

export default defineConfig({
  esbuild: {
    legalComments: 'none',
    minifyIdentifiers: true,
    minifySyntax: true,
    minifyWhitespace: true,
    drop: ['debugger'],
  },
  build: {
    outDir: DIST_DIR,
    emptyOutDir: true,
    target: 'chrome116',
    minify: 'esbuild',
    sourcemap: false,
    rollupOptions: {
      input: {
        background: path.resolve(__dirname, 'src/background.ts'),
        popup: path.resolve(__dirname, 'src/popup.ts'),
        sidepanel: path.resolve(__dirname, 'src/sidepanel.ts'),
        options: path.resolve(__dirname, 'src/options.ts'),
      },
      output: {
        format: 'es',
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
  plugins: [extensionBundlePlugin()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
