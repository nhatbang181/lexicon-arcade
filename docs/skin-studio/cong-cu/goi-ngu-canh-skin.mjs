#!/usr/bin/env node
// goi-ngu-canh-skin.mjs · Tạo "gói ngữ cảnh" cho worker Skin Studio (builder / reviewer / fixer).
// Chép mẫu từ docs/audit-max/cong-cu/goi-ngu-canh.mjs, đọc nguồn mã từ docs/skin-studio/.
//
// Nguyên tắc: CHÉP NGUYÊN VĂN từ tài liệu gốc, không tóm tắt. Mã được trích mà không tìm thấy
// trong tài liệu gốc → thoát mã 1 (không tạo gói thiếu luật).
//
// Dùng: node docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs <TASK> <builder|reviewer|fixer> [--root <repo>] [--them-ma INV-SK-01,BA-SK-21]
// Ra:   docs/skin-studio/goi/<TASK>-<vai>.md

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const GAME_IDS = new Set([
  'V1', 'V2', 'V3',
  'R1', 'R2', 'R3',
  'L1', 'L2',
  'W1', 'W2',
  'S1', 'S2',
  'N1', 'N2', 'N3', 'N4', 'N5',
  'X1',
]);

const VAI = ['builder', 'reviewer', 'fixer'];
const NGUONG_CANH_BAO_KB = 120;

const IGNORE_CODES = new Set([
  'A4', 'X6', 'H2', 'S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7',
  'P0', 'P1', 'P2', 'P3', 'E0', 'E1', 'E2', 'E3', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6',
  'D1', 'D2', 'D3', 'B2', 'F2', 'G7', 'R1', 'R2', 'GA0', 'GA1', 'GA2', 'GA3',
]);

const CODE_SOURCES = [
  'docs/skin-studio/08-LUAT-BAY-CONG-DO.md',
  'docs/skin-studio/02-KIEN-TRUC-SKIN-ENGINE.md',
  'docs/skin-studio/03-SKIN-PAPER.md',
  'docs/skin-studio/04-SKIN-PHONK.md',
  'docs/skin-studio/05-SKIN-LOFI.md',
  'docs/skin-studio/06-SKIN-PIXEL.md',
  'docs/skin-studio/07-ASSET-PIPELINE.md',
  'docs/skin-studio/10-TASTE-GATE.md',
  'docs/skin-studio/09-PLAN-DIEU-PHOI.md',
  'docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md',
];

// ---------- mã ----------

/** Bung mọi mã Skin Studio: INV-SK-01..16, AP-01..13, BA-SK-01..25, GS0..GS7, G1..G20. */
export function expandCodes(text) {
  const out = new Set();
  let rest = text;

  // Dải dạng INV-SK-01..16, BA-SK-01..25, AP-01..13, GS0..GS7, G1..G20
  const rangeRe = /\b(INV-SK-|BA-SK-|AP-|GS|G)(\d{1,2})\s*(?:\.\.|…|–|-)\s*(?:INV-SK-|BA-SK-|AP-|GS|G)?(\d{1,2})\b/g;
  rest = rest.replace(rangeRe, (m, prefix, a, b) => {
    const from = Number(a);
    const to = Number(b);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 40) return m;
    const width = a.length >= 2 && a.startsWith('0') ? a.length : prefix === 'INV-SK-' || prefix === 'BA-SK-' || prefix === 'AP-' ? 2 : 0;
    for (let n = from; n <= to; n++) {
      const code = prefix + (width ? String(n).padStart(width, '0') : String(n));
      if (!GAME_IDS.has(code) && !IGNORE_CODES.has(code)) out.add(code);
    }
    return ' ';
  });

  // Wildcard dạng INV-SK-*, BA-SK-*, AP-*
  const wildRe = /(?<![\w*-])(INV-SK-|BA-SK-|AP-|GS)\*(?!\*)/g;
  rest = rest.replace(wildRe, (_m, prefix) => {
    out.add(`*${prefix}`);
    return ' ';
  });

  // Mã đơn: INV-SK-01, BA-SK-21, AP-13, GS0, G1..G20
  const singleRe = /(?<![\w-])(INV-SK-\d{2}|BA-SK-\d{2}|AP-\d{2}|GS\d|G(?:1\d|20|[1-9]))(?![\w-])/g;
  let m;
  while ((m = singleRe.exec(rest))) {
    const code = m[1];
    if (GAME_IDS.has(code) || IGNORE_CODES.has(code)) continue;
    out.add(code);
  }

  return [...out];
}

function firstCell(line) {
  const c = line.match(/^\s*\|\s*([^|]+?)\s*\|/);
  return c ? c[1].replace(/[*`]/g, '').trim().split(/\s+/)[0] : null;
}

function bulletToken(line) {
  const b = line.match(/^\s*[-*]\s+\**`?((?:INV-SK|BA-SK|AP)-\d{2}|GS\d|G\d{1,2})\b/);
  return b ? b[1] : null;
}

function matchCode(token, code) {
  if (!token) return false;
  if (code.startsWith('*')) {
    const p = code.slice(1);
    return token.startsWith(p) && /^\d+$/.test(token.slice(p.length));
  }
  return token === code;
}

export function findCodeDefs(code, sources) {
  const defs = [];
  for (const { file, lines } of sources) {
    let fence = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*```/.test(line)) { fence = !fence; continue; }
      if (fence) continue;
      if (matchCode(firstCell(line), code)) {
        defs.push({ file, text: line });
        continue;
      }
      if (matchCode(bulletToken(line), code)) {
        const indent = line.match(/^\s*/)[0].length;
        const block = [line];
        for (let j = i + 1; j < lines.length; j++) {
          const l = lines[j];
          if (!l.trim()) break;
          if (l.match(/^\s*/)[0].length <= indent) break;
          block.push(l);
        }
        defs.push({ file, text: block.join('\n') });
      }
    }
  }
  return defs;
}

// ---------- mục ----------

function headings(lines) {
  const hs = [];
  let fence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) { fence = !fence; return; }
    if (fence) return;
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) hs.push({ i, level: h[1].length, title: h[2].replace(/[*`]/g, '').trim() });
  });
  return hs;
}

export function extractSection(md, sec) {
  if (sec === '*') return md.trimEnd();
  const lines = md.split(/\r?\n/);
  const hs = headings(lines);
  const esc = sec.replace(/\./g, '\\.');
  const re = new RegExp(`^(?:§\\s*)?${esc}(?:[.\\s·:)]|$)`);
  const k = hs.findIndex((h) => re.test(h.title));
  if (k < 0) return null;
  const start = hs[k].i;
  const next = hs.slice(k + 1).find((h) => h.level <= hs[k].level);
  const end = next ? next.i : lines.length;
  return lines.slice(start, end).join('\n').trimEnd();
}

// ---------- 09-PLAN-DIEU-PHOI.md ----------

function matchTaskHeading(title, task) {
  const clean = title.toLowerCase();
  const t = task.toLowerCase();
  if (clean.startsWith(t) || clean.includes(t)) return true;
  if (t.startsWith('r-tg-') && clean.includes('r-tg-<skin>')) return true;
  if ((t.startsWith('r-s5-') || t.startsWith('r-s6-')) && clean.includes('r-s5-*/r-s6-*')) return true;
  if ((t === 'r-s4-a' || t === 'r-s4-b') && clean.includes('r-s4-a / r-s4-b')) return true;
  return false;
}

export function extractTaskScope(planMd, task) {
  const lines = planMd.split(/\r?\n/);
  const hs = headings(lines);

  const own = hs.find((h) => h.level === 3 && matchTaskHeading(h.title, task));
  if (!own) return null;

  const next = hs.find((h) => h.i > own.i && h.level <= 3);
  const sectionText = lines.slice(own.i, next ? next.i : lines.length).join('\n').trimEnd();

  // Lấy thêm dòng mô tả trong §2 Cây luồng (nếu có)
  const treeMatches = lines.filter((l) => l.includes(task) && !l.startsWith('#'));
  const extraTree = treeMatches.length ? `\n\n**Dòng cây luồng (§2):**\n${treeMatches.map((l) => `- ${l.trim()}`).join('\n')}` : '';

  return {
    text: sectionText + extraTree,
    codeText: sectionText,
  };
}

// ---------- tham chiếu mục ----------

function resolveNumbered(root, nn) {
  const dir = path.join(root, 'docs/skin-studio');
  const f = fs.readdirSync(dir).find((x) => x.startsWith(nn + '-') && x.endsWith('.md'));
  return f ? `docs/skin-studio/${f}` : null;
}

export function sectionRefs(text) {
  const refs = [];
  // Hỗ trợ dải file "03..06 §2"
  for (const m of text.matchAll(/(?<![\w.-])(0[1-9]|1[0-1])\.\.(0[1-9]|1[0-1])`?\s*§\s*(\d+(?:\.\d+)?)/g)) {
    const from = Number(m[1]);
    const to = Number(m[2]);
    for (let n = from; n <= to; n++) {
      refs.push({ nn: String(n).padStart(2, '0'), sec: m[3] });
    }
  }
  // Tham chiếu đơn: "02 §9", "`07` §3", "10 §3"
  for (const m of text.matchAll(/(?<![\w.-])(0[1-9]|1[0-1])`?\s*§\s*(\d+(?:\.\d+)?)/g)) {
    refs.push({ nn: m[1], sec: m[2] });
  }
  return refs;
}

function readRel(root, rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

export function buildSkinPack({ root, task, vai, themMa = [] }) {
  const cfgPath = path.join(root, 'docs/skin-studio/goi/them.json');
  const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
  const errors = [];
  const parts = [];
  const seenSections = new Set();

  const addSection = (rel, sec, why) => {
    const key = `${rel}#${sec}`;
    if (seenSections.has(key)) return;
    seenSections.add(key);
    if (!rel || !fs.existsSync(path.join(root, rel))) {
      errors.push(`Không tìm thấy file cho mục ${sec} (${why})`);
      return;
    }
    const body = extractSection(readRel(root, rel), sec);
    if (body == null) {
      if (!(cfg.bo_qua_muc || {})[key]) {
        errors.push(`Không tìm thấy mục §${sec} trong ${rel} (${why})`);
      }
      return;
    }
    if (parts.some((p) => p.includes(body))) return;
    parts.push(`\n---\n<!-- nguồn: ${rel} ${sec === '*' ? '(cả file)' : '§' + sec} · lý do: ${why} -->\n${body}\n`);
  };

  const planRel = 'docs/skin-studio/09-PLAN-DIEU-PHOI.md';
  const planMd = readRel(root, planRel);
  const scope = extractTaskScope(planMd, task);
  if (!scope) {
    throw new Error(`Không tìm thấy task "${task}" trong ${planRel} §3`);
  }

  let commit = '?';
  let dirty = '';
  try {
    commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
    const st = execSync('git status --porcelain -- docs/skin-studio', { cwd: root }).toString().trim();
    if (st) dirty = ` + **${st.split('\n').length} file tài liệu chưa commit**`;
  } catch {}

  const header = [
    `# GÓI NGỮ CẢNH SKIN STUDIO · ${task} · ${vai}`,
    '',
    `> Tạo bởi \`docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs\` từ commit \`${commit}\`${dirty} lúc ${new Date().toISOString()}. **Đừng sửa tay**: chạy lại script.`,
    vai === 'reviewer'
      ? '> Reviewer: gói không chứa điểm hay báo cáo của lượt review trước (chấm mù theo 09 §4).'
      : '> Mọi đoạn dưới đây chép nguyên văn từ tài liệu nguồn (ưu tiên `<!-- lead-R1 -->` thắng `<!-- peer-R1 -->`).',
    '',
    '## Phạm vi của task',
    '',
    scope.text,
  ];
  parts.push(header.join('\n') + '\n');

  // Mục mặc định bắt buộc cho mọi task Skin Studio
  addSection('docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md', '1', 'đối chiếu chuẩn lead-R1');
  addSection('docs/skin-studio/08-LUAT-BAY-CONG-DO.md', '1', 'bất biến cứng INV-SK');
  addSection('docs/skin-studio/08-LUAT-BAY-CONG-DO.md', '4', 'cổng đo GS*');

  if (vai === 'builder' || vai === 'fixer') {
    addSection(planRel, '4', `quy trình ${vai}`);
  } else if (vai === 'reviewer') {
    addSection('docs/skin-studio/08-LUAT-BAY-CONG-DO.md', '2', 'anti-pattern reviewer');
    addSection('docs/skin-studio/10-TASTE-GATE.md', '3', 'rubric reviewer');
  }

  // Tự động đính kèm tài liệu skin theo tên task
  const tLow = task.toLowerCase();
  if (tLow.includes('paper') || tLow.includes('standard')) addSection('docs/skin-studio/03-SKIN-PAPER.md', '*', `tài liệu skin ${task}`);
  if (tLow.includes('phonk')) addSection('docs/skin-studio/04-SKIN-PHONK.md', '*', `tài liệu skin ${task}`);
  if (tLow.includes('lofi')) addSection('docs/skin-studio/05-SKIN-LOFI.md', '*', `tài liệu skin ${task}`);
  if (tLow.includes('pixel')) addSection('docs/skin-studio/06-SKIN-PIXEL.md', '*', `tài liệu skin ${task}`);
  if (tLow.includes('asset') || tLow.includes('s1')) addSection('docs/skin-studio/07-ASSET-PIPELINE.md', '*', `asset pipeline ${task}`);
  if (tLow.includes('tg')) addSection('docs/skin-studio/10-TASTE-GATE.md', '*', `taste gate ${task}`);

  // Tham chiếu mục được trích trực tiếp trong phần task
  for (const r of sectionRefs(scope.codeText)) {
    const rel = resolveNumbered(root, r.nn);
    if (!rel) {
      errors.push(`Không tìm thấy file số ${r.nn} được trích trong ${task}`);
      continue;
    }
    addSection(rel, r.sec, `được trích trong ${task}`);
  }

  // Tra cứu mã luật / bẫy / cổng
  const sources = CODE_SOURCES.filter((rel) => fs.existsSync(path.join(root, rel))).map((rel) => ({
    file: rel,
    lines: readRel(root, rel).split(/\r?\n/),
  }));

  const boQua = cfg.bo_qua || {};
  const codes = [...new Set([...expandCodes(scope.codeText), ...themMa])].filter((c) => !boQua[c]);
  const packSoFar = () => parts.join('');
  const codeOut = [];
  const found = [];

  for (const c of codes) {
    const defs = findCodeDefs(c, sources);
    if (!defs.length) {
      errors.push(`Mã ${c} được trích nhưng không có định nghĩa trong tài liệu Skin Studio`);
      continue;
    }
    found.push(c);
    const fresh = defs.filter((d) => !packSoFar().includes(d.text) && !codeOut.some((o) => o.includes(d.text)));
    if (!fresh.length) continue;
    codeOut.push(`<!-- ${c}: ${[...new Set(fresh.map((d) => d.file))].join(', ')} -->`);
    for (const d of fresh) codeOut.push(d.text.includes('\n') ? d.text : `${d.text}  ← \`${path.basename(d.file)}\``);
  }
  if (codeOut.length) {
    parts.push(`\n---\n## Mã luật, bẫy và cổng được trích (nguyên văn)\n\n${codeOut.join('\n')}\n`);
  }

  const usedFiles = [...new Set([...seenSections].map((k) => k.split('#')[0]))];
  parts.push(`\n---\n## Nguồn đã dùng\n\n${[planRel, ...usedFiles].map((f) => `- \`${f}\``).join('\n')}\n\nMã đã lấy: ${found.join(', ') || '(không)'}\n`);

  return { text: parts.join(''), errors, codes: found };
}

function main(argv) {
  const args = argv.slice(2);
  const task = args[0];
  const vai = args[1];
  const rootIdx = args.indexOf('--root');
  const themIdx = args.indexOf('--them-ma');
  const root = rootIdx >= 0 ? path.resolve(args[rootIdx + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  const themMa = themIdx >= 0 ? args[themIdx + 1].split(',').map((s) => s.trim()).filter(Boolean) : [];

  if (!task || !VAI.includes(vai)) {
    console.error('Dùng: node docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs <TASK> <builder|reviewer|fixer> [--root <repo>] [--them-ma INV-SK-01,BA-SK-21]');
    process.exit(2);
  }

  let res;
  try {
    res = buildSkinPack({ root, task, vai, themMa });
  } catch (e) {
    console.error(`LỖI: ${e.message}`);
    process.exit(1);
  }

  if (res.errors.length) {
    console.error(`LỖI: gói ${task}-${vai} thiếu ${res.errors.length} mục, KHÔNG tạo gói:`);
    for (const e of res.errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const outRel = `docs/skin-studio/goi/${task}-${vai}.md`;
  const outAbs = path.join(root, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, res.text, 'utf8');
  const kb = Buffer.byteLength(res.text, 'utf8') / 1024;
  console.log(`OK ${outRel} · ${kb.toFixed(1)} KB · ${res.codes.length} mã`);
  if (kb > NGUONG_CANH_BAO_KB) {
    console.log(`CẢNH BÁO: gói > ${NGUONG_CANH_BAO_KB} KB.`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv);
}
