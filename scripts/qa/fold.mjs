#!/usr/bin/env node
// KIEM-THU.md §2.2 #7 (B5, SR-42): kiểm câu hỏi / thẻ chơi đầu tiên và lựa chọn/CTA chính nằm trong màn đầu
// trên cả iPhone 390x844 và iPhone SE 375x667 ở trạng thái đang chơi của V1, V2, V3, R1, L2, W2.
//
// Dùng:
//   BASE_URL=http://127.0.0.1:5264 node scripts/qa/fold.mjs
//   node scripts/qa/fold.mjs --url http://127.0.0.1:5264 --vp 390x844,375x667 --games v1,v2,v3,r1,l2,w2 [--json]

import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { parseArgs, ROOT } from './_lib.mjs';

const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');

const args = parseArgs();
const BASE = (args.url ?? process.env.BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
const MAX_TOP = Number(args.maxTop ?? 80);

const VIEWPORTS = (args.vp ?? '390x844,375x667')
  .split(',')
  .filter(Boolean)
  .map((s) => {
    const [w, h] = s.split('x').map(Number);
    return { label: `${w}x${h}`, width: w, height: h };
  });

const GAMES = (args.games ?? 'v1,v2,v3,r1,l2,w2')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

async function launchBrowser() {
  const channel = process.env.PW_CHANNEL || undefined;
  try {
    return await chromium.launch({ channel, headless: true });
  } catch (err) {
    if (!channel) {
      return await chromium.launch({ channel: 'chrome', headless: true });
    }
    throw err;
  }
}

async function waitStable(page, ms = 450) {
  await page.waitForTimeout(ms);
}

/**
 * Điều hướng và đưa từng game vào trạng thái đang chơi thực sự, rồi trả về bộ selector đo:
 * - cardSelector: thẻ câu hỏi / vùng chơi chính (top <= 80 px)
 * - choiceSelector: các lựa chọn trả lời (cần >= 2 nằm trong màn đầu) hoặc nút CTA chính
 * - minInFold: số lựa chọn/CTA tối thiểu trong màn đầu (mặc định 2 cho MCQ/multi-action, 1 nếu nút CTA đơn)
 */
const GAME_FLOWS = {
  v1: {
    name: 'V1 Daily Run',
    enter: async (page) => {
      await page.goto(`${BASE}/#/play/v1`, { waitUntil: 'domcontentloaded' });
      const starterBtn = page.getByRole('button', { name: /Bắt đầu với 15 từ khởi động/i });
      const mapStartBtn = page.getByRole('button', { name: /^Bắt đầu \(Enter\)/i });
      const v1Node = page.locator('[data-testid="v1-node"]');
      await Promise.race([
        starterBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
        mapStartBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
        v1Node.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
      ]);
      if (await starterBtn.isVisible().catch(() => false)) {
        await starterBtn.click();
      }
      if (!(await v1Node.isVisible().catch(() => false))) {
        await mapStartBtn.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
        if (await mapStartBtn.isVisible().catch(() => false)) {
          await mapStartBtn.click();
        }
      }
      await v1Node.waitFor({ state: 'visible', timeout: 15_000 });
      await waitStable(page, 400);
    },
    measure: () => ({
      cardSelector: '[data-testid="v1-node"]',
      choiceSelector: '[data-testid="v1-node"] button, [data-testid="v1-intro-flip-btn"]',
      ctaSelector: '[data-testid="v1-intro-flip-btn"], [data-testid="v1-node"] button[data-variant="primary"], [data-testid="v1-node"] button',
      requireTwoChoices: false,
    }),
  },

  v2: {
    name: 'V2 Collocation Forge',
    enter: async (page) => {
      await page.goto(`${BASE}/#/play/v2`, { waitUntil: 'domcontentloaded' });
      const enterQuizBtn = page.getByRole('button', { name: /Vào kiểm tra nhận diện/i });
      const submitBtn = page.locator('[data-testid="v2-nung-submit-btn"]');
      await Promise.race([
        enterQuizBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
        submitBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
      ]);
      if (await enterQuizBtn.isVisible().catch(() => false)) {
        await enterQuizBtn.click();
      }
      await submitBtn.waitFor({ state: 'visible', timeout: 15_000 });
      await waitStable(page, 400);
    },
    measure: () => ({
      cardSelector: 'main [class*="rounded-"][class*="border"]',
      choiceSelector: 'main button[class*="w-full text-left"]',
      ctaSelector: '[data-testid="v2-nung-submit-btn"]',
      requireTwoChoices: true,
    }),
  },

  v3: {
    name: 'V3 Paraphrase Radar',
    enter: async (page) => {
      await page.goto(`${BASE}/#/play/v3`, { waitUntil: 'domcontentloaded' });
      await page.locator('[role="listbox"]').waitFor({ state: 'visible', timeout: 15_000 });
      await waitStable(page, 500);
    },
    measure: () => ({
      cardSelector: 'main > div > div',
      choiceSelector: 'main button',
      ctaSelector: 'main button[data-variant="primary"], main button',
      requireTwoChoices: true,
    }),
  },

  r1: {
    name: 'R1 TFNG Judge (tab Lời khai)',
    enter: async (page) => {
      await page.goto(`${BASE}/#/play/r1`, { waitUntil: 'domcontentloaded' });
      const verdictBtn = page.locator('[data-testid^="r1-verdict-"]').first();
      const tabBtn = page.getByRole('tab', { name: /Lời khai/i });
      const tuyenAnBtn = page.getByRole('button', { name: /Tuyên án/i });
      await Promise.race([
        verdictBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
        tabBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
        tuyenAnBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
      ]);
      if (!(await verdictBtn.isVisible().catch(() => false))) {
        if (await tabBtn.isVisible().catch(() => false)) {
          await tabBtn.click();
        } else if (await tuyenAnBtn.isVisible().catch(() => false)) {
          await tuyenAnBtn.click();
        }
      }
      await verdictBtn.waitFor({ state: 'visible', timeout: 15_000 });
      await waitStable(page, 400);
    },
    measure: () => ({
      cardSelector: '[data-testid="r1-mode-judge"], [data-testid="r1-judge-statement"]',
      choiceSelector: '[data-testid^="r1-verdict-"]',
      ctaSelector: '[data-testid^="r1-verdict-"]',
      requireTwoChoices: true,
    }),
  },

  l2: {
    name: 'L2 Dictation Ladder',
    enter: async (page) => {
      await page.goto(`${BASE}/#/play/l2`, { waitUntil: 'domcontentloaded' });
      const startBtn = page.locator('[data-testid="l2-start-btn"]');
      const playCard = page.locator('[data-testid="l2-play-card"]');
      await Promise.race([
        startBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
        playCard.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined),
      ]);
      if (await startBtn.isVisible().catch(() => false)) {
        await startBtn.click();
      }
      await playCard.waitFor({ state: 'visible', timeout: 15_000 });
      await waitStable(page, 400);
    },
    measure: () => ({
      cardSelector: '[data-testid="l2-play-card"]',
      choiceSelector: '[data-testid="l2-play-btn"], [data-testid="l2-slow-play-btn"], [data-testid="l2-submit-btn"], [data-testid="l2-play-card"] button',
      ctaSelector: '[data-testid="l2-play-btn"], [data-testid="l2-play-card"] button[data-variant="primary"]',
      requireTwoChoices: true,
    }),
  },

  w2: {
    name: 'W2 Writing Sprints',
    enter: async (page) => {
      await page.goto(`${BASE}/#/play/w2`, { waitUntil: 'domcontentloaded' });
      const selectCliche = page.locator('[data-testid="w2-select-cliche"]');
      const startBtn = page.locator('[data-testid="w2-start-selected-btn"]');
      await startBtn.waitFor({ state: 'visible', timeout: 15_000 });
      if (await selectCliche.isVisible().catch(() => false)) {
        await selectCliche.click();
      }
      await startBtn.click();
      await page.locator('[data-testid="w2-question-card"]').waitFor({ state: 'visible', timeout: 15_000 });
      await waitStable(page, 400);
    },
    measure: () => ({
      cardSelector: '[data-testid="w2-question-card"]',
      choiceSelector: '[data-testid="w2-question-card"] button',
      ctaSelector: '[data-testid="w2-question-card"] button',
      requireTwoChoices: true,
    }),
  },
};

const browser = await launchBrowser();
const rows = [];

try {
  for (const vp of VIEWPORTS) {
    for (const gameId of GAMES) {
      const flow = GAME_FLOWS[gameId];
      if (!flow) {
        rows.push({
          vp: vp.label,
          game: gameId.toUpperCase(),
          ok: false,
          error: `Chưa hỗ trợ game "${gameId}"`,
        });
        continue;
      }

      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: true,
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));

      try {
        await flow.enter(page);
        const cfg = flow.measure();

        const metrics = await page.evaluate(
          ({ cardSelector, choiceSelector, ctaSelector }) => {
            const isVisible = (el) => {
              const r = el.getBoundingClientRect();
              if (r.width < 8 || r.height < 8) return false;
              for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
                const cs = getComputedStyle(cur);
                if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) {
                  return false;
                }
              }
              return true;
            };

            const vh = window.innerHeight;
            const vw = window.innerWidth;
            const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));

            // Chọn phần tử hiển thị đầu tiên khớp cardSelector
            let cardTop = null;
            for (const el of document.querySelectorAll(cardSelector)) {
              if (!isVisible(el)) continue;
              const top = Math.round(el.getBoundingClientRect().top);
              if (top >= 0) {
                cardTop = cardTop === null ? top : Math.min(cardTop, top);
              }
            }

            // Đếm các lựa chọn / nút tương tác nằm trọn trong màn đầu (bottom <= vh)
            const choiceEls = [...document.querySelectorAll(choiceSelector)].filter(isVisible);
            const uniqueChoiceRects = [];
            for (const el of choiceEls) {
              const r = el.getBoundingClientRect();
              if (r.top >= 0 && r.bottom <= vh) {
                uniqueChoiceRects.push({
                  top: Math.round(r.top),
                  bottom: Math.round(r.bottom),
                  label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28),
                });
              }
            }

            // Kiểm tra nút CTA chính nằm trong màn đầu
            const ctaEls = [...document.querySelectorAll(ctaSelector)].filter(isVisible);
            let bestCtaBottom = null;
            let anyCtaInFold = false;
            for (const el of ctaEls) {
              const r = el.getBoundingClientRect();
              if (r.top >= 0) {
                const b = Math.round(r.bottom);
                if (bestCtaBottom === null || b < bestCtaBottom) bestCtaBottom = b;
                if (r.bottom <= vh) anyCtaInFold = true;
              }
            }

            return {
              vh,
              overflowX,
              cardTop,
              totalChoices: choiceEls.length,
              inFoldChoices: uniqueChoiceRects.length,
              secondChoiceBottom: uniqueChoiceRects[1]?.bottom ?? uniqueChoiceRects[0]?.bottom ?? bestCtaBottom,
              anyCtaInFold,
            };
          },
          cfg,
        );

        const topOk = metrics.cardTop !== null && metrics.cardTop <= MAX_TOP;
        const overflowOk = metrics.overflowX === 0;
        const minExpected = cfg.requireTwoChoices ? 2 : 1;
        const foldChoicesOk =
          metrics.inFoldChoices >= minExpected && metrics.anyCtaInFold;
        const ok = topOk && overflowOk && foldChoicesOk && pageErrors.length === 0;

        rows.push({
          vp: vp.label,
          game: gameId.toUpperCase(),
          name: flow.name,
          cardTop: metrics.cardTop,
          inFoldChoices: metrics.inFoldChoices,
          totalChoices: metrics.totalChoices,
          secondChoiceBottom: metrics.secondChoiceBottom,
          vh: metrics.vh,
          overflowX: metrics.overflowX,
          pageErrors,
          topOk,
          foldChoicesOk,
          overflowOk,
          ok,
        });
      } catch (err) {
        rows.push({
          vp: vp.label,
          game: gameId.toUpperCase(),
          name: flow.name,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

const failed = rows.filter((r) => !r.ok);

if (args.json) {
  console.log(JSON.stringify({ baseUrl: BASE, maxTop: MAX_TOP, total: rows.length, failed: failed.length, rows }, null, 2));
} else {
  console.log(`\n=== KIỂM ĐẦU MÀN HÌNH (FOLD · KIEM-THU §2.2 #7) — ${BASE} ===`);
  console.log(
    `${'Khung'.padEnd(9)} | ${'Game'.padEnd(5)} | ${'top<=80'.padEnd(9)} | ${'Trong màn'.padEnd(10)} | ${'bottom<=vh'.padEnd(12)} | ${'overflowX'.padEnd(9)} | Kết quả`,
  );
  console.log('-'.repeat(78));
  for (const r of rows) {
    if (r.error) {
      console.log(`${r.vp.padEnd(9)} | ${r.game.padEnd(5)} | ERROR: ${r.error}`);
      continue;
    }
    const topStr = `${r.cardTop ?? '-'}px`;
    const chStr = `${r.inFoldChoices}/${r.totalChoices}`;
    const botStr = `${r.secondChoiceBottom ?? '-'}/${r.vh}`;
    const ovStr = `${r.overflowX}px`;
    const status = r.ok ? 'PASS' : 'FAIL';
    console.log(
      `${r.vp.padEnd(9)} | ${r.game.padEnd(5)} | ${topStr.padEnd(9)} | ${chStr.padEnd(10)} | ${botStr.padEnd(12)} | ${ovStr.padEnd(9)} | ${status}`,
    );
    if (r.pageErrors?.length) {
      console.log(`    pageerror: ${r.pageErrors.join(' ; ')}`);
    }
  }
  console.log('-'.repeat(78));
  console.log(`Tổng: ${rows.length - failed.length}/${rows.length} PASS (${failed.length} FAIL).\n`);
}

process.exit(failed.length === 0 ? 0 : 1);
