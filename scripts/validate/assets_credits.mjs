#!/usr/bin/env node
// scripts/validate/assets_credits.mjs
// Gate validator for public/assets, public/assets/CREDITS.md, and scripts/assets/assets.manifest.json
// (KIEM-THU.md §2.2 #18, LUAT.md K2/K6/K8, SR-60).
//
// Checks:
// 1. 100% of files in public/assets (except CREDITS.md) are listed in public/assets/CREDITS.md
// 2. scripts/assets/assets.manifest.json exists, covers 100% of public/assets/** (except CREDITS.md),
//    every entry has all 10 required SR-60/K2/K8 fields, and actual file SHA-256 matches 100%
// 3. K6 budgets: non-legacy public/assets total <= 10 MB (non-audio <= 2 MB), SFX sprite <= 400 KB,
//    each raster image <= 200 KB, each illustration SVG <= 30 KB, each icon SVG <= 8 KB
// 4. Required 12 game SVGs, 12 badge SVGs (currentColor & viewBox="0 0 512 512"), 6 illustrations (#3B82F6)
// 5. SFX sprite files (sfx.webm, sfx.mp3, sfx.json) exist with all 12 required cues
// 6. PWA icons (public/pwa-192.png, public/pwa-512.png, public/maskable-512.png) exist AND are credited in CREDITS.md

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
const CREDITS_PATH = path.join(ASSETS_DIR, 'CREDITS.md');
const MANIFEST_PATH = path.join(ROOT_DIR, 'scripts', 'assets', 'assets.manifest.json');

const REQUIRED_GAMES = ['v1', 'v2', 'v3', 'l1', 'l2', 'r1', 'r2', 'w1', 'w2', 's1', 's2', 'x1'];
const REQUIRED_BADGES = [
  'streak-7',
  'streak-30',
  'streak-100',
  'cards-100',
  'cards-500',
  'cards-1000',
  'band-65',
  'band-70',
  'band-75',
  'band-80',
  'first-essay',
  'first-speaking',
];
const REQUIRED_ILLUSTRATIONS = ['welcome', 'goals', 'devices', 'placement', 'empty-cards', 'offline'];
const REQUIRED_SFX_CUES = [
  'tap',
  'correct',
  'wrong',
  'streak',
  'sessionDone',
  'levelUp',
  'tick',
  'countdownEnd',
  'flip',
  'highlight',
  'recordStart',
  'recordStop',
];
const REQUIRED_PWA_ICONS = ['pwa-192.png', 'pwa-512.png', 'maskable-512.png'];
const REQUIRED_MANIFEST_STRING_FIELDS = [
  'file',
  'url_trang',
  'url_tai',
  'tac_gia',
  'giay_phep',
  'ngay_tai',
  'sha256',
  'chinh_sua',
  'kich_thuoc_goc',
];

const MAX_ASSETS_NON_AUDIO_BYTES = 2 * 1024 * 1024; // 2 MB legacy M0 cap (still enforced)
const MAX_ASSETS_K6_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB K6 cap (excluding soul_knight legacy)
const MAX_IMAGE_K6_BYTES = 200 * 1024; // 200 KB K6 cap per image
const MAX_ILLUSTRATION_BYTES = 30 * 1024; // 30 KB
const MAX_ICON_BYTES = 8 * 1024; // 8 KB
const MAX_SFX_TOTAL_BYTES = 400 * 1024; // 400 KB K6 cap

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function toPosixRel(fullPath) {
  return path.relative(ROOT_DIR, fullPath).split(path.sep).join('/');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

const errors = [];

if (!fs.existsSync(CREDITS_PATH)) {
  errors.push('Missing public/assets/CREDITS.md');
}
if (!fs.existsSync(MANIFEST_PATH)) {
  errors.push('Missing scripts/assets/assets.manifest.json');
}

const creditsText = fs.existsSync(CREDITS_PATH) ? fs.readFileSync(CREDITS_PATH, 'utf8') : '';

const allAssetFiles = walkFiles(ASSETS_DIR).filter((p) => path.basename(p) !== 'CREDITS.md');
const assetRelSet = new Set();
let nonAudioBytes = 0;
let nonLegacyTotalBytes = 0;
let sfxTotalBytes = 0;
let creditedCount = 0;

for (const filePath of allAssetFiles) {
  const rel = toPosixRel(filePath);
  assetRelSet.add(rel);
  const stat = fs.statSync(filePath);

  if (!creditsText.includes(rel)) {
    errors.push(`Uncredited asset file (missing from public/assets/CREDITS.md): ${rel}`);
  } else {
    creditedCount++;
  }

  const isAudioDir =
    rel.startsWith('public/assets/sfx/') || rel.startsWith('public/assets/music/');
  if (!isAudioDir) {
    nonAudioBytes += stat.size;
  }
  if (!rel.startsWith('public/assets/soul_knight/')) {
    nonLegacyTotalBytes += stat.size;
  }
  if (rel.startsWith('public/assets/sfx/')) {
    sfxTotalBytes += stat.size;
  }

  if (/\.(png|webp|jpg|jpeg|avif)$/i.test(rel) && stat.size > MAX_IMAGE_K6_BYTES) {
    errors.push(`Image exceeds K6 200 KB (${stat.size} B): ${rel}`);
  }

  if (rel.startsWith('public/assets/illustrations/') && rel.endsWith('.svg')) {
    if (stat.size > MAX_ILLUSTRATION_BYTES) {
      errors.push(`Illustration exceeds 30 KB (${stat.size} B): ${rel}`);
    }
  }

  if (rel.startsWith('public/assets/icons/') && rel.endsWith('.svg')) {
    if (stat.size > MAX_ICON_BYTES) {
      errors.push(`Icon exceeds 8 KB (${stat.size} B): ${rel}`);
    }
    const svgText = fs.readFileSync(filePath, 'utf8');
    if (!svgText.includes('currentColor')) {
      errors.push(`Icon missing fill="currentColor": ${rel}`);
    }
    if (!svgText.includes('viewBox="0 0 512 512"')) {
      errors.push(`Icon missing viewBox="0 0 512 512": ${rel}`);
    }
  }
}

if (nonAudioBytes > MAX_ASSETS_NON_AUDIO_BYTES) {
  errors.push(
    `Total public/assets (excluding sfx/, music/) exceeds 2 MB: ${nonAudioBytes} bytes`
  );
}
if (nonLegacyTotalBytes > MAX_ASSETS_K6_TOTAL_BYTES) {
  errors.push(
    `Total non-legacy public/assets exceeds K6 10 MB: ${nonLegacyTotalBytes} bytes`
  );
}

// Manifest validation (K2 / K8 / SR-60): required fields + real SHA-256 verification
let manifestTotal = 0;
let manifestShaOk = 0;
if (fs.existsSync(MANIFEST_PATH)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const items = Array.isArray(manifest.items) ? manifest.items : null;
    if (!items || items.length === 0) {
      errors.push('scripts/assets/assets.manifest.json missing non-empty "items" array');
    } else {
      manifestTotal = items.length;
      const seenFiles = new Set();
      for (const item of items) {
        const label = typeof item?.file === 'string' ? item.file : '<unknown>';
        for (const field of REQUIRED_MANIFEST_STRING_FIELDS) {
          if (typeof item?.[field] !== 'string' || item[field].trim() === '') {
            errors.push(`Manifest item missing required field "${field}": ${label}`);
          }
        }
        const isVisualAsset = /\.(png|webp|jpg|jpeg|avif|svg)$/i.test(label);
        if (
          typeof item?.so_mau !== 'number' ||
          !Number.isFinite(item.so_mau) ||
          item.so_mau < (isVisualAsset ? 1 : 0)
        ) {
          errors.push(
            `Manifest item invalid "so_mau" (expected number >= ${isVisualAsset ? 1 : 0}): ${label}`
          );
        }
        if (typeof item?.sha256 === 'string' && !/^[0-9a-f]{64}$/i.test(item.sha256)) {
          errors.push(`Manifest item invalid sha256 format: ${label}`);
        }
        if (typeof item?.file === 'string') {
          if (seenFiles.has(item.file)) {
            errors.push(`Duplicate manifest entry: ${item.file}`);
          }
          seenFiles.add(item.file);

          const fullPath = path.resolve(ROOT_DIR, item.file);
          if (!fs.existsSync(fullPath)) {
            errors.push(`Manifest points to missing file: ${item.file}`);
          } else if (typeof item.sha256 === 'string') {
            const actualSha = sha256File(fullPath);
            if (actualSha !== item.sha256.toLowerCase()) {
              errors.push(
                `SHA-256 mismatch for ${item.file}: manifest=${item.sha256}, actual=${actualSha}`
              );
            } else {
              manifestShaOk++;
            }
            if (!creditsText.includes(actualSha.slice(0, 12))) {
              errors.push(
                `CREDITS.md missing SHA-256 prefix (${actualSha.slice(0, 12)}) for: ${item.file}`
              );
            }
          }
        }
      }

      for (const rel of assetRelSet) {
        if (!seenFiles.has(rel)) {
          errors.push(`Asset file missing from scripts/assets/assets.manifest.json: ${rel}`);
        }
      }
    }
  } catch (err) {
    errors.push(`Failed to parse scripts/assets/assets.manifest.json: ${err.message}`);
  }
}

for (const id of REQUIRED_GAMES) {
  const p = path.join(ASSETS_DIR, 'icons', 'games', `${id}.svg`);
  if (!fs.existsSync(p)) {
    errors.push(`Missing required game icon: public/assets/icons/games/${id}.svg`);
  }
}

for (const id of REQUIRED_BADGES) {
  const p = path.join(ASSETS_DIR, 'icons', 'badges', `${id}.svg`);
  if (!fs.existsSync(p)) {
    errors.push(`Missing required badge icon: public/assets/icons/badges/${id}.svg`);
  }
}

for (const id of REQUIRED_ILLUSTRATIONS) {
  const p = path.join(ASSETS_DIR, 'illustrations', `${id}.svg`);
  if (!fs.existsSync(p)) {
    errors.push(`Missing required illustration: public/assets/illustrations/${id}.svg`);
  } else {
    const content = fs.readFileSync(p, 'utf8');
    if (!content.toUpperCase().includes('#3B82F6')) {
      errors.push(`Illustration missing primary accent #3B82F6: public/assets/illustrations/${id}.svg`);
    }
  }
}

for (const sfxFile of ['sfx.webm', 'sfx.mp3', 'sfx.json']) {
  const p = path.join(ASSETS_DIR, 'sfx', sfxFile);
  if (!fs.existsSync(p)) {
    errors.push(`Missing required SFX file: public/assets/sfx/${sfxFile}`);
  }
}

if (sfxTotalBytes > MAX_SFX_TOTAL_BYTES) {
  errors.push(`Total SFX sprite size exceeds K6 400 KB: ${sfxTotalBytes} bytes`);
}

const sfxJsonPath = path.join(ASSETS_DIR, 'sfx', 'sfx.json');
if (fs.existsSync(sfxJsonPath)) {
  try {
    const sfxData = JSON.parse(fs.readFileSync(sfxJsonPath, 'utf8'));
    const sprite = sfxData.sprite || {};
    for (const cue of REQUIRED_SFX_CUES) {
      if (!Array.isArray(sprite[cue]) || sprite[cue].length < 2) {
        errors.push(`Missing or invalid SFX cue '${cue}' in public/assets/sfx/sfx.json`);
      }
    }
  } catch (err) {
    errors.push(`Failed to parse public/assets/sfx/sfx.json: ${err.message}`);
  }
}

let pwaCreditedCount = 0;
for (const pwaFile of REQUIRED_PWA_ICONS) {
  const p = path.join(PUBLIC_DIR, pwaFile);
  const rel = `public/${pwaFile}`;
  if (!fs.existsSync(p)) {
    errors.push(`Missing required PWA icon: ${rel}`);
  } else {
    const actualSha = sha256File(p);
    if (!creditsText.includes(rel)) {
      errors.push(`Uncredited root PWA icon (missing from public/assets/CREDITS.md): ${rel}`);
    } else if (!creditsText.includes(actualSha.slice(0, 12))) {
      errors.push(`CREDITS.md SHA-256 mismatch for root PWA icon ${rel} (expected ${actualSha.slice(0, 12)})`);
    } else {
      pwaCreditedCount++;
    }
  }
}

console.log('=== Asset & Credits Validation Summary ===');
console.log(`Tracked files in public/assets/**: ${creditedCount}/${allAssetFiles.length} credited (${allAssetFiles.length ? Math.round((creditedCount / allAssetFiles.length) * 100) : 100}%)`);
console.log(`Manifest SHA-256 verified: ${manifestShaOk}/${manifestTotal} (100% required)`);
console.log(`Root PWA icons credited: ${pwaCreditedCount}/${REQUIRED_PWA_ICONS.length}`);
console.log(
  `Non-audio assets size (excluding sfx/, music/): ${(nonAudioBytes / 1024).toFixed(2)} KB / 2048.00 KB`
);
console.log(
  `Non-legacy total public/assets (K6): ${(nonLegacyTotalBytes / 1024).toFixed(2)} KB / 10240.00 KB`
);
console.log(`SFX sprite total size (webm + mp3 + json): ${(sfxTotalBytes / 1024).toFixed(2)} KB / 400.00 KB`);
console.log(
  `Icons & Illustrations: ${REQUIRED_GAMES.length} games, ${REQUIRED_BADGES.length} badges, ${REQUIRED_ILLUSTRATIONS.length} illustrations, ${REQUIRED_PWA_ICONS.length} PWA icons`
);

if (errors.length > 0) {
  console.error('\nValidation FAILED with errors:');
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log('PASS: All asset size budgets (K6), manifest SHA-256 (100%), SVG norms, SFX sprite cues, PWA icons, and CREDITS.md coverage verified.');
process.exit(0);
