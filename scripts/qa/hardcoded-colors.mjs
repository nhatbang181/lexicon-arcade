#!/usr/bin/env node
// KIEM-THU §2.2 mục 6 (D1) + INV-SK-04 + INV-SK-09:
// 1. Chặn màu cứng trong src/** (gồm cả src/skins/*/skin.css) — chỉ cho phép khai báo hex trong src/design/tokens.css.
// 2. Kiểm token đỏ flash/brand trong src/design/tokens.css không bão hoà R/(R+G+B) >= 0.8 (WCAG 2.3.1 / INV-SK-09).
// Dùng: node scripts/qa/hardcoded-colors.mjs [--json] ; thoát 1 nếu còn vi phạm.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, walk, stripComments, isTestFile } from './_lib.mjs';

const args = parseArgs();
const SKIP_FILES = new Set(['src/design/tokens.css']);
const CHART_RENDERER = 'src/games/_shared/ChartRenderer.tsx';
const files = walk(
  'src',
  (rel) => /\.(tsx?|css)$/.test(rel) && !SKIP_FILES.has(rel) && !isTestFile(rel),
  (rel) => rel === 'src/legacy',
);

// Chỉ miễn khối dữ liệu màu biểu đồ trong ChartRenderer (đánh dấu bằng comment hoặc hằng SERIES_COLORS/DATA_COLORS).
function maskChartDataColors(source) {
  return source
    .replace(/\/\*\s*chart-data-colors-start\s*\*\/[\s\S]*?\/\*\s*chart-data-colors-end\s*\*\//g, (m) =>
      m.replace(/[^\n]/g, ' '),
    )
    .replace(/const\s+(?:CHART|SERIES|DATA)_COLORS\s*(?::[^=]+)?=\s*\[[\s\S]*?\];/g, (m) =>
      m.replace(/[^\n]/g, ' '),
    );
}

const HEX = /(?<![\w&#/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g;
const FUNC = /\b(?:rgba?|hsla?)\(\s*\d/g;
const TW_RAW = /\b(?:bg|text|border)-(?:black|white|[a-z]+-\d{2,3})(?:\/\d{1,3})?\b/g;
const hits = [];
for (const rel of files) {
  const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const text = stripComments(rel === CHART_RENDERER ? maskChartDataColors(raw) : raw);
  text.split('\n').forEach((line, i) => {
    for (const re of [HEX, FUNC, TW_RAW]) {
      re.lastIndex = 0;
      for (const m of line.matchAll(re)) hits.push({ file: rel, line: i + 1, text: line.trim().slice(0, 120), match: m[0] });
    }
  });
}

// INV-SK-09: kiểm token đỏ trong tokens.css (flash/brand/stamp/wrong/judge) không đạt ngưỡng đỏ bão hoà R/(R+G+B) >= 0.8
function parseRgbHex(hex) {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((c) => c + c).join('');
  else if (h.length === 8) h = h.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

const redViolations = [];
const tokensPath = path.join(ROOT, 'src/design/tokens.css');
if (fs.existsSync(tokensPath)) {
  const tokensText = stripComments(fs.readFileSync(tokensPath, 'utf8'));
  const RED_TOKEN_RE = /(--color-(?:brand|flash|stamp|wrong|judge|speaking)[\w-]*)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g;
  tokensText.split('\n').forEach((line, i) => {
    RED_TOKEN_RE.lastIndex = 0;
    for (const m of line.matchAll(RED_TOKEN_RE)) {
      const [r, g, b] = parseRgbHex(m[2]);
      const sum = r + g + b;
      const ratio = sum > 0 ? r / sum : 0;
      if (r >= 128 && r > g && r > b && ratio >= 0.8) {
        redViolations.push({
          file: 'src/design/tokens.css',
          line: i + 1,
          token: m[1],
          hex: m[2],
          redRatio: +ratio.toFixed(3),
        });
      }
    }
  });
}

const byFile = new Map();
for (const h of hits) byFile.set(h.file, (byFile.get(h.file) ?? 0) + 1);
const totalViolations = hits.length + redViolations.length;
if (args.json) {
  console.log(JSON.stringify({ total: hits.length, files: byFile.size, hits, redViolations }, null, 2));
} else {
  for (const h of hits) console.log(`${h.file}:${h.line}  ${h.match}  ${h.text}`);
  for (const r of redViolations) {
    console.log(`${r.file}:${r.line}  [ĐỎ BÃO HOÀ R/(R+G+B)=${r.redRatio} >= 0.8]  ${r.token}: ${r.hex}`);
  }
  console.log(`\nMàu cứng: ${hits.length} chỗ / ${byFile.size} file · Đỏ bão hoà (INV-SK-09): ${redViolations.length} chỗ (quét ${files.length} file, gồm src/skins/*/skin.css)`);
}
process.exit(totalViolations > 0 ? 1 : 0);
