#!/usr/bin/env node
// GS4 + 02-KIEN-TRUC §10: đếm lời gọi phản hồi trực tiếp còn sót trong src/games/** và src/features/**.
// Trừ allowlist hệ thống Speaking/Exam: record_start, record_stop, recordStart, recordStop, countdownEnd, timeup.
// Dùng: node scripts/qa/juice-coverage.mjs [--json] [--report-only]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, walk, stripComments, isTestFile } from './_lib.mjs';

const args = parseArgs();

const DIRECT_CALL_RE =
  /\b(playSfx|playFoley|sfxEngine\.play|emit|clearFxCanvas|haptic|numberPop|screenPunch|celebrate)\s*\(([^)\n]*)/g;
const SYSTEM_ALLOWLIST_RE =
  /['"`](?:record_start|record_stop|recordStart|recordStop|countdownEnd|timeup)['"`]/;

const dirs = ['src/games', 'src/features'].filter((d) => fs.existsSync(path.join(ROOT, d)));
const files = dirs.flatMap((d) =>
  walk(d, (rel) => /\.tsx?$/.test(rel) && !isTestFile(rel) && !/fixtures?\//.test(rel)),
);

const hits = [];
let allowlisted = 0;

for (const rel of files) {
  const src = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  src.split('\n').forEach((line, i) => {
    if (/^\s*(?:import|export)\b/.test(line)) return;
    DIRECT_CALL_RE.lastIndex = 0;
    for (const m of line.matchAll(DIRECT_CALL_RE)) {
      const fnName = m[1];
      const argSnippet = m[2] ?? '';
      if (SYSTEM_ALLOWLIST_RE.test(argSnippet)) {
        allowlisted += 1;
        continue;
      }
      hits.push({
        file: rel,
        line: i + 1,
        fn: fnName,
        text: line.trim().slice(0, 120),
      });
    }
  });
}

const byFn = {};
for (const h of hits) byFn[h.fn] = (byFn[h.fn] ?? 0) + 1;

if (args.json) {
  console.log(JSON.stringify({ total: hits.length, allowlisted, byFn, hits }, null, 2));
} else {
  for (const h of hits) console.log(`${h.file}:${h.line}  [${h.fn}]  ${h.text}`);
  console.log(`\nJuice Coverage QA: ${hits.length} lời gọi trực tiếp cần di trú (${allowlisted} lời gọi thuộc allowlist hệ thống, quét ${files.length} file)`);
  if (Object.keys(byFn).length) {
    console.log('Phân bổ:', Object.entries(byFn).map(([k, v]) => `${k}=${v}`).join(', '));
  }
}
process.exit(!args['report-only'] && hits.length > 0 ? 1 : 0);
