#!/usr/bin/env node
// 10-TASTE-GATE §4 (GS5/GS6): đối chiếu computed style của 5 móc [data-ui]
// (hud, hub-item, choice, btn-primary, result) giữa app thật và parity-spec.json đã duyệt ở Taste Gate,
// kèm kiểm fold cardTop <= 80px ở 375x667.
// Dùng: node scripts/qa/skin-parity.mjs --skin <standard|phonk|lofi|pixel> [--url http://127.0.0.1:4460] [--spec <file>] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs } from './_lib.mjs';

const args = parseArgs();
const skin = args.skin || 'standard';
const specPath = args.spec
  ? path.resolve(ROOT, args.spec)
  : path.join(ROOT, 'docs/skin-studio/bao-cao/taste', skin, 'parity-spec.json');
const baseUrl = args.url || process.env.BASE_URL || '';

const HOOKS = ['hud', 'hub-item', 'choice', 'btn-primary', 'result'];
const PROPS = ['fontFamily', 'borderRadius', 'borderWidth', 'boxShadow', 'backgroundColor', 'color'];

if (!fs.existsSync(specPath)) {
  const msg = `Chưa có ${path.relative(ROOT, specPath)} (sẽ được sinh ở chặng Taste Gate của skin "${skin}").`;
  if (args.json) console.log(JSON.stringify({ ok: true, skipped: true, reason: msg }));
  else console.log(`[skin-parity] ${msg}`);
  process.exit(args.strict ? 1 : 0);
}

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));

if (!baseUrl) {
  console.error('[skin-parity] Cần truyền --url hoặc BASE_URL để đo computed style trên trình duyệt.');
  process.exit(2);
}

const { chromium } = await import('@playwright/test');
const browser = await chromium.launch({ headless: true });
const diffs = [];

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript((s) => {
    localStorage.setItem('lexicon:atmosphere', s);
  }, skin);

  const routesByHook = {
    hud: '/',
    'hub-item': '/#/hub',
    choice: '/#/play/v1',
    'btn-primary': '/',
    result: '/#/play/v1',
  };

  for (const hook of HOOKS) {
    const expected = spec.hooks?.[hook];
    if (!expected) continue;
    await page.goto(`${baseUrl.replace(/\/$/, '')}${routesByHook[hook] ?? '/'}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    const actual = await page.evaluate(
      ({ h, props }) => {
        const el = document.querySelector(`[data-ui="${h}"]`);
        if (!el) return null;
        const cs = getComputedStyle(el);
        const out = {};
        for (const p of props) out[p] = cs[p];
        return out;
      },
      { h: hook, props: PROPS },
    );

    if (!actual) {
      diffs.push({ hook, prop: '*', expected: 'present', actual: 'missing' });
      continue;
    }
    for (const p of PROPS) {
      if (expected[p] !== undefined && actual[p] !== expected[p]) {
        diffs.push({ hook, prop: p, expected: expected[p], actual: actual[p] });
      }
    }
  }

  // Kiểm fold 375x667: cardTop <= 80px
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${baseUrl.replace(/\/$/, '')}/#/play/v1`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const cardTop = await page.evaluate(() => {
    const el = document.querySelector('[data-ui="card"], [data-ui="stage"] > *');
    return el ? Math.round(el.getBoundingClientRect().top) : null;
  });
  if (cardTop !== null && cardTop > 80) {
    diffs.push({ hook: 'fold-375x667', prop: 'cardTop', expected: '<= 80px', actual: `${cardTop}px` });
  }
} finally {
  await browser.close();
}

if (args.json) {
  console.log(JSON.stringify({ ok: diffs.length === 0, skin, diffs }, null, 2));
} else {
  for (const d of diffs) {
    console.log(`✖ [${d.hook}] ${d.prop}: kỳ vọng "${d.expected}", thực tế "${d.actual}"`);
  }
  console.log(`\nSkin Parity QA (${skin}): ${diffs.length} sai lệch`);
}
process.exit(diffs.length > 0 ? 1 : 0);
