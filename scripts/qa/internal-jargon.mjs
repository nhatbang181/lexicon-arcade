#!/usr/bin/env node
// D7: thuật ngữ nội bộ lộ ra giao diện. Quét CHỮ NGƯỜI DÙNG THẤY trong mã nguồn (chuỗi, JSX text,
// các thuộc tính title/aria-label/placeholder), không quét tên biến hay chú thích.
// Cùng mẫu với audit-ui.mjs (JARGON) + vài mã nội bộ khác. Thoát 1 nếu còn.
// Dùng: node scripts/qa/internal-jargon.mjs [--dir src] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, walk, stripComments, isTestFile } from './_lib.mjs';

const args = parseArgs();
// Không thêm "offline" vào JARGON (V1DailyRun.tsx:846 & e2e/offline.spec.ts:159 dùng hợp lệ — peer-R2).
// Không chặn bare `\bR2\b` toàn repo vì R2 là tên chế độ game "R2 Headline Editor"; chỉ chặn bare R2/API/IndexedDB/quota trong vùng V4 mới.
const JARGON =
  /(Mốc M\d|Level \d+ ·|Node \d+\/\d+|kho FSRS|\bFSRS\b|thẻ SRS|\bZero-AI\b|\bs-2\.0\b|\bw-2\.0\b|\bword_form\b|Idea-Preserving Exemplar|Δ ?band|\bINV-[A-Z]|gói copy\/dán|\bD1\b|Cloudflare R2|\bR2 bucket\b|\bMCP\b|\bOAuth\b|\bLeech\b|\bConcreteness\b|Service Token|Workers AI|Shadow DOM|\bsync\b|\benrich\b|\bBinaural\b|\bIsochronic\b|\bVFX\b|\bFPS\b|10 phương pháp|Phòng Tập Chuyên Sâu)/;
const STRICT_V4_JARGON =
  /(\bAPI\b|\bR2\b|\bIndexedDB\b|\bquota\b|\bWebAudio\b|\bLUFS\b|GainNode|Workbox|\bBGM\b|\bSFX\b|\bDPR\b|\bGamma\b|\bAlpha\b|\bBPM\b|\blatency\b|\bJuice\b|\bhitstop\b)/;
const isStrictV4Path = (rel) =>
  rel.startsWith('src/features/vocab/') ||
  rel.startsWith('src/design/atmosphere/') ||
  rel.startsWith('src/design/shell/') ||
  rel.startsWith('src/design/card/') ||
  rel.startsWith('src/design/juice/') ||
  rel.startsWith('src/skins/') ||
  rel === 'src/app/providers/AtmosphereProvider.tsx' ||
  rel.startsWith('extensions/iceelse-clipper/src/');
const targetDir = args.dir ?? 'src';
const files = walk(
  targetDir,
  (rel) => /\.tsx?$/.test(rel) && !isTestFile(rel),
  (rel) => rel === 'src/legacy' || rel === 'src/core/content/schemas',
);
// File chứa dữ liệu/hằng nội bộ không hiển thị trực tiếp thì bỏ (schema, fixture).
// Màn dev (chỉ có khi import.meta.env.DEV) không tới người học.
const SKIP = (rel) => /Dev[A-Za-z]*Screen\.tsx$/.test(rel) || /fixtures?\//.test(rel) || /_fixtures\.ts$/.test(rel) || /\/schemas?\.ts$/.test(rel);

const STRING = /(['"`])((?:\\.|(?!\1).)*)\1/g;
const JSX_TEXT = /(?:>|})([^<>{}\n"'`]*[A-Za-zÀ-ỹ][^<>{}\n"'`]*)(?=<|\{|$)/g;
const JSX_COMMENT = /\{\/\*[\s\S]*?\*\/\}/g;
const JS_CODE_LINE = /^\s*(?:const|let|var|return|if|else|for|while|switch|case|default|type|interface|function|class|export|import|try|catch|finally|throw|await|async)\b|[=]{2,3}|>=|<=|=>|&&|\|\||;\s*$/;
const hits = [];
for (const rel of files) {
  if (SKIP(rel)) continue;
  const raw = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const text = rel.endsWith('.tsx')
    ? raw.replace(JSX_COMMENT, (m) => m.replace(/[^\n]/g, ' '))
    : raw;
  const isTsx = rel.endsWith('.tsx');
  const strictV4 = isStrictV4Path(rel);
  const matchJargon = (chunk) => JARGON.exec(chunk) ?? (strictV4 ? STRICT_V4_JARGON.exec(chunk) : null);
  text.split('\n').forEach((line, i) => {
    if (/^\s*(import|export \* from|export \{[^}]*\} from|\/\/|\/\*|\*)/.test(line)) return;
    const seen = new Set();
    for (const m of line.matchAll(STRING)) {
      const s = m[1] === '`' ? m[2].replace(/\$\{[^}]*\}/g, ' ') : m[2];
      if (/^[\w./@#:-]+$/.test(s)) continue; // đường dẫn, id, khoá
      const j = matchJargon(s);
      if (j) seen.add(j[0]);
    }
    if (isTsx) {
      for (const m of line.matchAll(JSX_TEXT)) {
        const j = matchJargon(m[1]);
        if (j) seen.add(j[0]);
      }
      if (!JS_CODE_LINE.test(line) && !/['"`]/.test(line)) {
        const plain = line.replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ');
        const j = matchJargon(plain);
        if (j) seen.add(j[0]);
      }
    }
    for (const term of seen) hits.push({ file: rel, line: i + 1, term, text: line.trim().slice(0, 140) });
  });
}

if (args.json) console.log(JSON.stringify({ total: hits.length, hits }, null, 2));
else {
  for (const h of hits) console.log(`${h.file}:${h.line}  [${h.term}]  ${h.text}`);
  console.log(`\nThuật ngữ nội bộ lộ ra giao diện: ${hits.length} chỗ (quét ${files.length} file)`);
}
process.exit(hits.length > 0 ? 1 : 0);
