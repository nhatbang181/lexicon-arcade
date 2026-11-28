#!/usr/bin/env node
// D2: tương phản WCAG 2.x của các cặp token trong src/design/tokens.css, theo từng theme (7 bảng màu).
// Đọc token thật (không tự ghi số), tính tỷ lệ, in bảng, thoát 1 nếu có cặp dưới ngưỡng.
//   chữ thường ≥ 4,5 · thành phần giao diện (viền, icon, vòng focus) ≥ 3,0
// Dùng: node scripts/qa/contrast.mjs [--theme dark,light,exam,ocean,lofi,brainwave,phonk] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs } from './_lib.mjs';

const args = parseArgs();
const css = fs.readFileSync(path.join(ROOT, 'src/design/tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function blockVars(selectorRe) {
  const vars = {};
  for (const m of css.matchAll(new RegExp(`(${selectorRe})\\s*\\{([^}]*)\\}`, 'g'))) {
    for (const v of m[2].matchAll(/--color-([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) vars[v[1]] = v[2];
  }
  return vars;
}

const base = { ...blockVars('@theme'), ...blockVars(':root') };
const ATMOSPHERE_THEMES = ['ocean', 'lofi', 'brainwave', 'phonk'];
const THEMES = {
  dark: { ...base, ...blockVars('\\[data-theme="dark"\\]') },
  light: { ...base, ...blockVars('\\[data-theme="light"\\]') },
  exam: { ...base, ...blockVars('\\[data-theme="exam"\\],\\s*\\[data-mode="exam"\\]') },
};

// Fail-fast nếu selector :root[data-atmosphere="<id>"] đọc thiếu (< 15 token màu)
for (const at of ATMOSPHERE_THEMES) {
  const own = blockVars(`:root\\[data-atmosphere="${at}"\\]`);
  const count = Object.keys(own).length;
  if (count < 15) {
    console.error(`[FAIL-FAST] :root[data-atmosphere="${at}"] chỉ đọc được ${count} token màu (cần >= 15). Kiểm tra tokens.css!`);
    process.exit(1);
  }
  THEMES[at] = { ...base, ...own };
}

function parseRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function mixHex(fgHex, bgHex, pct) {
  const f = parseRgb(fgHex);
  const b = parseRgb(bgHex);
  const t = pct / 100;
  return '#' + [0, 1, 2].map((i) => Math.round(f[i] * t + b[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
}
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function lum(hex) {
  const [r, g, b] = parseRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SURFACES = ['bg', 'surface', 'surface-2'];
const ACCENTS = ['vocab', 'listening', 'reading', 'writing', 'speaking', 'correct', 'wrong', 'partial', 'info'];
const pairs = []; // [fg, bg, ngưỡng, mô tả]
for (const bg of SURFACES) for (const fg of ['text', 'text-dim', 'text-faint']) pairs.push([fg, bg, 4.5, 'chữ']);
pairs.push(['text-reading', 'surface', 4.5, 'chữ bài đọc']);
for (const bg of ['bg', 'surface']) for (const fg of ACCENTS) pairs.push([fg, bg, 4.5, 'chữ màu nhấn']);
for (const bg of ACCENTS) pairs.push(['on-accent', bg, 4.5, 'chữ trên nút màu (on-accent)']);
// LUAT D2: viền thành phần tương tác & focus-visible ≥ 3:1 so với nền — luôn tính vào số lỗi.
for (const bg of SURFACES) pairs.push(['border', bg, 3.0, 'viền']);
for (const fg of ACCENTS) pairs.push([fg, 'bg', 3.0, 'icon/viền màu nhấn']);
pairs.push(['info', 'surface-2', 3.0, 'vòng focus-visible']);

const want = (args.theme ?? 'dark,light,exam,ocean,lofi,brainwave,phonk').split(',');
const rows = [];
for (const theme of want) {
  const t = THEMES[theme];
  if (!t) {
    console.error(`[ERROR] Unknown theme: ${theme}`);
    process.exit(1);
  }
  for (const [fg, bg, min, what] of pairs) {
    if (!t[fg] || !t[bg]) continue;
    const r = ratio(t[fg], t[bg]);
    rows.push({ theme, fg, bg, fgHex: t[fg], bgHex: t[bg], ratio: +r.toFixed(2), min, what, ok: r >= min });
  }
  // Với 4 bảng Atmosphere v2.1: kiểm bổ sung accent trên surface-2 và mô phỏng chip color-mix 16% (Pill/Hub/Stats)
  if (ATMOSPHERE_THEMES.includes(theme)) {
    for (const fg of ACCENTS) {
      if (!t[fg]) continue;
      for (const baseSurf of ['surface', 'surface-2']) {
        if (!t[baseSurf]) continue;
        if (baseSurf === 'surface-2') {
          const rSurf2 = ratio(t[fg], t[baseSurf]);
          rows.push({ theme, fg, bg: baseSurf, fgHex: t[fg], bgHex: t[baseSurf], ratio: +rSurf2.toFixed(2), min: 4.5, what: 'chữ màu nhấn trên surface-2', ok: rSurf2 >= 4.5 });
        }
        const mixedBg = mixHex(t[fg], t[baseSurf], 16);
        const rMix = ratio(t[fg], mixedBg);
        rows.push({ theme, fg, bg: `mix16(${fg},${baseSurf})`, fgHex: t[fg], bgHex: mixedBg, ratio: +rMix.toFixed(2), min: 4.5, what: `chip color-mix 16% trên ${baseSurf}`, ok: rMix >= 4.5 });
      }
    }
  }
}

const fails = rows.filter((r) => !r.ok);
if (args.json) console.log(JSON.stringify({ pairs: rows.length, fails: fails.length, rows }, null, 2));
else {
  for (const theme of want) {
    const mine = rows.filter((r) => r.theme === theme);
    const bad = mine.filter((r) => !r.ok);
    console.log(`\n[${theme}] ${mine.length} cặp, ${bad.length} dưới ngưỡng`);
    for (const r of bad) console.log(`  ${r.ratio.toFixed(2)} < ${r.min}  ${r.fg} ${r.fgHex} trên ${r.bg} ${r.bgHex}  (${r.what})`);
  }
  console.log(`\nTổng: ${rows.length} cặp, ${fails.length} dưới ngưỡng WCAG`);
}
process.exit(fails.length > 0 ? 1 : 0);
