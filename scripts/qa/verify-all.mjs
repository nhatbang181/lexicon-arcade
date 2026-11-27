#!/usr/bin/env node
// Cổng kiểm chứng tổng G7 (`03-LUAT`): chạy tuần tự toàn bộ kiểm tra tĩnh, unit test, dữ liệu, build, QA và E2E cốt lõi.
// Tương thích 100% Windows + Linux; gọi trực tiếp các CLI bằng `process.execPath` (không dùng shell:true) và tự dựng server tạm cho `qa:taps`.
// Dùng: npm run verify:all [--skip-e2e] [--skip-taps]
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { ROOT, parseArgs } from './_lib.mjs';

const args = parseArgs();
const isWin = process.platform === 'win32';
const tscBin = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
const vitestBin = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const pwBin = path.join(ROOT, 'node_modules', '@playwright', 'test', 'cli.js');

const baseEnv = {
  ...process.env,
  PW_CHANNEL: process.env.PW_CHANNEL ?? (isWin ? 'chrome' : ''),
};

function runNodeStep(label, scriptArgs, extraEnv = {}) {
  const t0 = Date.now();
  console.log(`\n━━━ [verify:all] ${label} ━━━`);
  const res = spawnSync(process.execPath, scriptArgs, {
    cwd: ROOT,
    env: { ...baseEnv, ...extraEnv },
    stdio: 'inherit',
  });
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  if (res.status !== 0) {
    console.error(`✖ THẤT BẠI: ${label} (exit=${res.status ?? 1}, ${sec}s)`);
    process.exit(res.status ?? 1);
  }
  console.log(`✓ ĐẠT: ${label} (${sec}s)`);
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4421;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForUrl(url, timeoutMs = 30_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* đang khởi động */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server không sẵn sàng sau ${timeoutMs} ms: ${url}`);
}

async function runTapTargetsGate() {
  if (process.env.BASE_URL) {
    runNodeStep('qa:taps (360×800 mobile, server có sẵn)', ['scripts/qa/tap-targets.mjs']);
    runNodeStep('qa:taps (1280×800 desktop, server có sẵn)', [
      'scripts/qa/tap-targets.mjs',
      '--vp',
      '1280x800',
    ]);
    runNodeStep('qa:fold (390×844 & 375×667, server có sẵn)', ['scripts/qa/fold.mjs']);
    return;
  }

  const port = await getFreePort();
  const basePath = (process.env.VITE_BASE_PATH ?? '/').replace(/\/?$/, '/');
  const url = `http://127.0.0.1:${port}${basePath}`;
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--outDir', 'dist', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT, env: baseEnv, stdio: 'ignore' },
  );

  try {
    await waitForUrl(url, 30_000);
    const baseUrlEnv = { BASE_URL: url.replace(/\/$/, '') };
    runNodeStep('qa:taps (360×800 mobile)', ['scripts/qa/tap-targets.mjs'], baseUrlEnv);
    runNodeStep(
      'qa:taps (1280×800 desktop)',
      ['scripts/qa/tap-targets.mjs', '--vp', '1280x800'],
      baseUrlEnv,
    );
    runNodeStep('qa:fold (390×844 & 375×667)', ['scripts/qa/fold.mjs'], baseUrlEnv);
  } finally {
    child.kill();
  }
}

const startedAt = Date.now();

runNodeStep('TypeScript (tsc --noEmit)', [tscBin, '--noEmit', '-p', '.']);
runNodeStep('Unit tests (vitest run)', [vitestBin, 'run']);
runNodeStep('Validate dữ liệu release', ['scripts/validate/run_all.mjs', '--require-audio', '--require-blind']);
runNodeStep('Build production (tsc -b)', [tscBin, '-b']);
runNodeStep('Build production (vite build + PWA)', [viteBin, 'build']);
runNodeStep('Ngân sách bundle & Precache (strict-leaks)', [
  'scripts/qa/size-budget.mjs',
  '--strict-leaks',
]);
runNodeStep('QA màu hardcode (qa:colors)', ['scripts/qa/hardcoded-colors.mjs']);
runNodeStep('QA tương phản (qa:contrast)', ['scripts/qa/contrast.mjs']);
runNodeStep('QA thuật ngữ nội bộ (qa:jargon)', ['scripts/qa/internal-jargon.mjs']);

if (!args['skip-taps']) {
  await runTapTargetsGate();
}

if (!args['skip-e2e']) {
  const e2ePort = process.env.PW_PORT ?? String(await getFreePort());
  const coreSpecs = [
    'e2e/perf.spec.ts',
    'e2e/offline.spec.ts',
    'e2e/a11y.spec.ts',
    'e2e/motion.spec.ts',
    'e2e/daily-loop.spec.ts',
    'e2e/shell-flow.spec.ts',
    'e2e/exam-and-planner.spec.ts',
    'e2e/modes-batch4.spec.ts',
    'e2e/speaking-suite.spec.ts',
    'e2e/juice.spec.ts',
    'e2e/juice-listening.spec.ts',
    'e2e/juice-writing.spec.ts',
  ];
  runNodeStep('Playwright E2E đầy đủ (12 spec, PERF_STRICT=1)', [pwBin, 'test', ...coreSpecs], {
    PW_PORT: e2ePort,
    PERF_STRICT: '1',
  });
}

const totalSec = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log(`\n✅ [verify:all] TOÀN BỘ CỔNG G7 ĐẠT 100% trong ${totalSec}s.`);
