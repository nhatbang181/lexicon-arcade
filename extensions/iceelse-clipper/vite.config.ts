import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');

function extensionBundlePlugin(): Plugin {
  return {
    name: 'iceelse-extension-bundle',
    async closeBundle() {
      // Build content script as standalone IIFE so MV3 host pages need zero module chunk imports
      await build({
        configFile: false,
        logLevel: 'silent',
        build: {
          outDir: DIST_DIR,
          emptyOutDir: false,
          target: 'chrome116',
          minify: 'esbuild',
          sourcemap: false,
          lib: {
            entry: path.resolve(__dirname, 'src/content.ts'),
            name: 'IceElseClipperContent',
            formats: ['iife'],
            fileName: () => 'content.js',
          },
        },
      });

      const staticCopies: Array<[string, string]> = [
        ['manifest.json', 'manifest.json'],
        ['src/popup.html', 'popup.html'],
        ['src/popup.css', 'popup.css'],
        ['src/options.html', 'options.html'],
      ];
      for (const [srcRel, destRel] of staticCopies) {
        fs.copyFileSync(path.resolve(__dirname, srcRel), path.resolve(DIST_DIR, destRel));
      }
    },
  };
}

export default defineConfig({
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
