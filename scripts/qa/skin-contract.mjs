#!/usr/bin/env node
// GS0 + INV-SK-01..03, 05, 08, 12: kiểm hợp đồng Skin Studio trên toàn repo.
// Dùng: node scripts/qa/skin-contract.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, walk, stripComments, isTestFile } from './_lib.mjs';

const args = parseArgs();
const SKIN_IDS = ['standard', 'phonk', 'lofi', 'pixel'];

const REQUIRED_COLOR_TOKENS = [
  '--color-bg', '--color-surface', '--color-surface-2',
  '--color-text', '--color-text-dim', '--color-text-faint',
  '--color-border', '--color-border-strong',
  '--color-correct', '--color-wrong', '--color-partial', '--color-info', '--color-on-accent',
  '--color-vocab', '--color-listening', '--color-reading', '--color-writing', '--color-speaking',
  '--color-brand', '--color-reading-bg', '--color-reading-ink',
  '--color-judge-perfect', '--color-judge-great', '--color-judge-good', '--color-judge-miss',
];
const REQUIRED_MATERIAL_TOKENS = [
  '--radius-sm', '--radius-md', '--radius-lg',
  '--border-w', '--shadow-card', '--shadow-press', '--tilt-max', '--motion-scale',
];
const REQUIRED_LOFI_SCENE_TOKENS = [
  '--color-scene-bg', '--color-scene-1', '--color-text-on-scene',
  '--color-judge-perfect-on-scene', '--color-judge-miss-on-scene',
];
const CORE_JUICE_EVENTS = [
  'ui.tap', 'card.select', 'answer.perfect', 'answer.miss',
  'combo.milestone', 'session.rank', 'route.enter',
];

const violations = [];
const warnings = [];
const addViolation = (rule, file, detail) => violations.push({ rule, file, detail });
const addWarning = (rule, file, detail) => warnings.push({ rule, file, detail });

// 1. INV-SK-01: src/games/** và src/features/** KHÔNG import src/skins/**
for (const dir of ['src/games', 'src/features']) {
  if (!fs.existsSync(path.join(ROOT, dir))) continue;
  const files = walk(dir, (rel) => /\.tsx?$/.test(rel) && !isTestFile(rel));
  for (const rel of files) {
    const src = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    if (/from\s+['"][^'"]*\/skins(?:\/|['"])|import\s*\(\s*['"][^'"]*\/skins(?:\/|['"])/.test(src)) {
      addViolation('INV-SK-01', rel, 'Game/Feature không được import trực tiếp từ src/skins/**');
    }
  }
}

// 2. INV-SK-02: Các file lõi thuần không import React và không gọi DOM trực tiếp
const pureTargets = [
  'src/design/juice/resolve.ts',
  'src/design/juice/governor.ts',
  'src/core/gamification/judgement.ts',
  'src/core/gamification/sessionScore.ts',
  'src/core/gamification/rank.ts',
  'src/core/audio/beatClock.ts',
  'src/core/audio/sfxBank.ts',
];
if (fs.existsSync(path.join(ROOT, 'src/skins'))) {
  const skinTs = walk(
    'src/skins',
    (rel) =>
      rel.endsWith('.ts') &&
      !isTestFile(rel) &&
      !rel.includes('/slots/') &&
      !rel.includes('/sandbox/') &&
      rel !== 'src/skins/_contract/types.ts',
  );
  pureTargets.push(...skinTs);
}
for (const rel of pureTargets) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const src = stripComments(fs.readFileSync(full, 'utf8'));
  if (/from\s+['"]react(?:-dom)?['"]/.test(src)) {
    addViolation('INV-SK-02', rel, 'File lõi thuần không được import React/ReactDOM');
  }
  if (/\b(?:document|window)\s*\./.test(src)) {
    addViolation('INV-SK-02', rel, 'File lõi thuần không được truy cập DOM (window/document)');
  }
}

// 3. INV-SK-03: Token bắt buộc trong tokens.css + đủ 4 file skin.css + kiểm core juice events nếu có juice.ts
const tokensRel = 'src/design/tokens.css';
const tokensCss = fs.readFileSync(path.join(ROOT, tokensRel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
for (const id of SKIN_IDS) {
  const re = new RegExp(`:root\\[data-atmosphere="${id}"\\]\\s*\\{([^}]*)\\}`);
  const match = re.exec(tokensCss);
  if (!match) {
    addViolation('INV-SK-03', tokensRel, `Thiếu khối :root[data-atmosphere="${id}"]`);
  } else {
    const body = match[1];
    const required = [
      ...REQUIRED_COLOR_TOKENS,
      ...REQUIRED_MATERIAL_TOKENS,
      ...(id === 'lofi' ? REQUIRED_LOFI_SCENE_TOKENS : []),
    ];
    for (const tok of required) {
      if (!new RegExp(`${tok.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*:`).test(body)) {
        addViolation('INV-SK-03', tokensRel, `Khối ${id} thiếu token bắt buộc ${tok}`);
      }
    }
  }

  const cssRel = `src/skins/${id}/skin.css`;
  if (!fs.existsSync(path.join(ROOT, cssRel))) {
    addViolation('INV-SK-03', cssRel, 'Thiếu stylesheet skin.css');
  }

  const juiceRel = `src/skins/${id}/juice.ts`;
  if (fs.existsSync(path.join(ROOT, juiceRel))) {
    const jSrc = stripComments(fs.readFileSync(path.join(ROOT, juiceRel), 'utf8'));
    const missing = CORE_JUICE_EVENTS.filter((ev) => !jSrc.includes(`'${ev}'`) && !jSrc.includes(`"${ev}"`));
    if (missing.length > 5) {
      addViolation('INV-SK-03', juiceRel, `Thiếu ${missing.length}/7 sự kiện lõi: ${missing.join(', ')}`);
    } else if (missing.length > 0) {
      addWarning('INV-SK-03', juiceRel, `Thiếu ${missing.length}/7 sự kiện lõi (rơi về DEFAULT_JUICE): ${missing.join(', ')}`);
    }
  }
}

// 4. INV-SK-05: sessionScore không được import vào SRS/storage/XP
for (const dir of ['src/core/srs', 'src/core/storage']) {
  if (!fs.existsSync(path.join(ROOT, dir))) continue;
  const files = walk(dir, (rel) => /\.tsx?$/.test(rel) && !isTestFile(rel));
  for (const rel of files) {
    const src = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    if (/sessionScore/.test(src)) {
      addViolation('INV-SK-05', rel, 'Không được nối sessionScore vào SRS/storage học');
    }
  }
}

// 5. INV-SK-08: không await animation.finished trong juice/skins
for (const dir of ['src/design/juice', 'src/skins']) {
  if (!fs.existsSync(path.join(ROOT, dir))) continue;
  const files = walk(dir, (rel) => /\.tsx?$/.test(rel) && !isTestFile(rel));
  for (const rel of files) {
    const src = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    if (/await\s+[\w$.]+\.finished\b/.test(src)) {
      addViolation('INV-SK-08', rel, 'Cấm await animation.finished chặn input');
    }
  }
}

// 6. INV-SK-12: cấm backdrop-filter, feTurbulence live, blur > 8px, video/GIF nền trong skin CSS
const cssFiles = walk(
  'src',
  (rel) => rel.endsWith('.css') && (rel.startsWith('src/skins/') || rel === 'src/design/tokens.css'),
);
for (const rel of cssFiles) {
  const src = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  if (/backdrop-filter\s*:/i.test(src)) {
    addViolation('INV-SK-12', rel, 'Cấm backdrop-filter');
  }
  if (/feTurbulence/i.test(src)) {
    addViolation('INV-SK-12', rel, 'Cấm SVG filter feTurbulence live');
  }
  for (const m of src.matchAll(/blur\(\s*(\d+(?:\.\d+)?)px\s*\)/gi)) {
    if (Number(m[1]) > 8) {
      addViolation('INV-SK-12', rel, `Cấm filter: blur(${m[1]}px) > 8px`);
    }
  }
  if (/url\([^)]*\.gif(?:\?[^)]*)?\)/i.test(src)) {
    addViolation('INV-SK-12', rel, 'Cấm ảnh nền GIF');
  }
}

// Kiểm cấm rò 'pixelated' trong tokens.css (entry CSS)
if (tokensCss.includes('pixelated')) {
  addViolation('BA-SK-21', tokensRel, 'Không được đặt "pixelated" trong entry CSS tokens.css');
}

if (args.json) {
  console.log(JSON.stringify({ ok: violations.length === 0, violations, warnings }, null, 2));
} else {
  for (const v of violations) console.log(`✖ [${v.rule}] ${v.file}: ${v.detail}`);
  for (const w of warnings) console.log(`⚠ [${w.rule}] ${w.file}: ${w.detail}`);
  console.log(`\nSkin Contract QA: ${violations.length} lỗi, ${warnings.length} cảnh báo`);
}
process.exit(violations.length > 0 ? 1 : 0);
