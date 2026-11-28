#!/usr/bin/env node
// GS0 + INV-SK-10: kiểm khai báo font khớp allowlist 07-ASSET-PIPELINE §3,
// chặn dùng Press Start 2P / Silkscreen cho chuỗi tiếng Việt, và kiểm tra woff2 sẵn có trong public/assets/fonts/.
// Dùng: node scripts/qa/font-glyph.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, walk, stripComments, isTestFile } from './_lib.mjs';

const args = parseArgs();

// Danh sách font cấm dùng cho tiếng Việt (07-ASSET-PIPELINE §3)
const FORBIDDEN_VI_FONTS = [
  'Ark Pixel 8px', 'Fusion Pixel 8px',
  'Bebas Neue', 'Teko', 'Archivo Black', 'Staatliches', 'Rubik Mono One',
  'Russo One', 'Orbitron', 'Audiowide', 'Rajdhani', 'Antonio', 'Passion One',
  'Squada One', 'Sora', 'Courier Prime', 'Caveat', 'Special Elite', 'Kalam',
  'Indie Flower', 'Permanent Marker', 'Architects Daughter', 'Fredoka',
  'Sniglet', 'Zen Maru Gothic', 'Comic Neue', 'Pixelify Sans',
  'Jersey 10', 'Jersey 15', 'Jersey 20', 'Jersey 25', 'Micro 5',
  'Workbench', 'DotGothic16', 'Geist Pixel', 'Atkinson Hyperlegible', 'Zpix',
];

// Font chỉ được phép cho chuỗi tiếng Anh / tem chữ Nhật (cấm gắn cho chữ Việt)
const ENGLISH_ONLY_PIXEL_FONTS = ['Press Start 2P', 'Silkscreen'];
const JP_ONLY_DECO_FONTS = ['Dela Gothic One'];

// Allowlist đầy đủ cho chữ Việt (07 §3 + font hệ thống dự phòng)
const ALLOWED_VI_FONTS = new Set([
  'source serif 4', 'literata', 'be vietnam pro', 'cousine', 'ibm plex mono',
  'patrick hand', 'itim', 'black ops one', 'saira stencil one',
  'anton', 'big shoulders display', 'saira extra condensed', 'barlow condensed', 'jetbrains mono',
  'grenze gotisch', 'baloo 2', 'quicksand', 'nunito', 'lexend', 'pangolin', 'mali',
  'handjet', 'tiny5', 'vt323', 'ark pixel 12px', 'ark pixel', 'gnu unifont', 'unifont',
  'segoe ui', 'noto sans', 'georgia',
  'system-ui', '-apple-system', 'sans-serif', 'serif', 'monospace', 'ui-monospace', 'sfmono-regular',
]);

const VI_DIACRITIC_RE = /[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/;

const violations = [];
const checkedFonts = [];

const files = walk(
  'src',
  (rel) => /\.(tsx?|css)$/.test(rel) && !isTestFile(rel),
  (rel) => rel === 'src/legacy',
);

const FONT_DECL_RE = /(?:--font-([\w-]+)|font-family|fontFamily)\s*[:=]\s*['"]?([^;}\n]+?)['"]?(?:;|,|\}|\n|$)/g;
const FONT_FACE_RE = /new\s+FontFace\s*\(\s*['"]([^'"]+)['"]/g;

function normalizeFamilyName(raw) {
  return raw.replace(/^['"\s]+|['"\s]+$/g, '').trim();
}

for (const rel of files) {
  const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const text = stripComments(raw);
  const lines = text.split('\n');

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;

    // 1. Kiểm mọi font bị cấm trong 07 §3
    for (const bad of FORBIDDEN_VI_FONTS) {
      const re = new RegExp(`['"]${bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`, 'i');
      if (re.test(line)) {
        violations.push({
          file: rel,
          line: lineNo,
          font: bad,
          detail: `Font "${bad}" nằm trong danh sách cấm cho tiếng Việt (07-ASSET-PIPELINE §3)`,
        });
      }
    }

    // 2. Kiểm Press Start 2P / Silkscreen: cấm gán cho vai trò chữ Việt hoặc đi cùng chuỗi có dấu Việt
    for (const enFont of ENGLISH_ONLY_PIXEL_FONTS) {
      const re = new RegExp(`['"]${enFont.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`, 'i');
      if (re.test(line)) {
        const isViRole = /--font-(?:body|ui|dialog|reading|hand)\b/i.test(line);
        const contextWindow = lines.slice(Math.max(0, idx - 2), Math.min(lines.length, idx + 3)).join(' ');
        const hasViText = VI_DIACRITIC_RE.test(contextWindow);
        if (isViRole || hasViText) {
          violations.push({
            file: rel,
            line: lineNo,
            font: enFont,
            detail: `Font "${enFont}" chỉ được dùng cho chuỗi tiếng Anh cố định, cấm dùng cho vai trò/chuỗi tiếng Việt`,
          });
        }
      }
    }

    // 3. Kiểm Dela Gothic One (chỉ cho tem chữ Nhật)
    for (const jpFont of JP_ONLY_DECO_FONTS) {
      const re = new RegExp(`['"]${jpFont.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`, 'i');
      if (re.test(line) && /--font-(?:body|ui|display|dialog|reading)\b/i.test(line)) {
        violations.push({
          file: rel,
          line: lineNo,
          font: jpFont,
          detail: `Font "${jpFont}" chỉ dùng cho tem chữ Nhật (--font-jp-stamp), không gắn cho vai trò chữ Việt`,
        });
      }
    }

    // 4. Kiểm khai báo --font-* và FontFace khớp allowlist
    FONT_DECL_RE.lastIndex = 0;
    for (const m of line.matchAll(FONT_DECL_RE)) {
      const role = m[1] || '';
      const rhs = m[2];
      if (!rhs || rhs.includes('var(') || rhs.includes('${')) continue;
      for (const part of rhs.split(',')) {
        const fam = normalizeFamilyName(part);
        if (!fam || fam.startsWith('var(') || fam.length > 40) continue;
        const low = fam.toLowerCase();
        const isDecoAllowed =
          (role === 'deco' || role === 'jp-stamp') &&
          [...ENGLISH_ONLY_PIXEL_FONTS, ...JP_ONLY_DECO_FONTS].some((f) => f.toLowerCase() === low);
        if (!ALLOWED_VI_FONTS.has(low) && !isDecoAllowed && /^[A-Za-z][A-Za-z0-9\s-]+$/.test(fam)) {
          violations.push({
            file: rel,
            line: lineNo,
            font: fam,
            detail: `Font "${fam}" chưa nằm trong bảng allowlist 07-ASSET-PIPELINE §3`,
          });
        }
      }
    }

    FONT_FACE_RE.lastIndex = 0;
    for (const m of line.matchAll(FONT_FACE_RE)) {
      const fam = normalizeFamilyName(m[1]);
      if (!ALLOWED_VI_FONTS.has(fam.toLowerCase())) {
        violations.push({
          file: rel,
          line: lineNo,
          font: fam,
          detail: `FontFace("${fam}") ngoài bảng allowlist 07-ASSET-PIPELINE §3`,
        });
      }
    }
  });
}

// 5. Kiểm tra các file .woff2 sẵn có trong public/assets/fonts/ (định dạng wOF2 + có subset vietnamese)
const fontsDir = path.join(ROOT, 'public/assets/fonts');
if (fs.existsSync(fontsDir)) {
  const woff2Files = fs.readdirSync(fontsDir).filter((f) => f.endsWith('.woff2'));
  const hasViSubset = woff2Files.some((f) => f.includes('vietnamese'));
  for (const f of woff2Files) {
    const full = path.join(fontsDir, f);
    const buf = fs.readFileSync(full);
    const magic = buf.subarray(0, 4).toString('ascii');
    const ok = buf.length > 100 && magic === 'wOF2';
    checkedFonts.push({ file: `public/assets/fonts/${f}`, bytes: buf.length, magic, ok });
    if (!ok) {
      violations.push({
        file: `public/assets/fonts/${f}`,
        line: 0,
        font: f,
        detail: `Tệp font .woff2 hỏng hoặc sai header (magic="${magic}", ${buf.length} bytes)`,
      });
    }
  }
  if (woff2Files.length > 0 && !hasViSubset) {
    violations.push({
      file: 'public/assets/fonts',
      line: 0,
      font: '*',
      detail: 'Thiếu subset vietnamese trong public/assets/fonts/',
    });
  }
}

if (args.json) {
  console.log(JSON.stringify({ ok: violations.length === 0, scannedFiles: files.length, checkedFonts, violations }, null, 2));
} else {
  for (const v of violations) {
    console.log(`✖ ${v.file}${v.line ? ':' + v.line : ''}  [${v.font}]  ${v.detail}`);
  }
  console.log(`\nFont Glyph & Allowlist QA: ${violations.length} lỗi (quét ${files.length} file, kiểm ${checkedFonts.length} tệp .woff2 sẵn có)`);
}
process.exit(violations.length > 0 ? 1 : 0);
