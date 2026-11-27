import { buildSenseKey, computeSenseHash6 } from '../storage/repos/personalVocabRepo';
import type {
  CapturePayload,
  PersonalVocabRecord,
  VocabPos,
  VocabSenseOption,
} from './types';

/** Giới hạn số từ cho mỗi lô dán danh sách tay (`01-SPEC` / V3). */
export const BULK_PASTE_MAX_ITEMS = 30;

export type BulkFormat = 'auto' | 'csv' | 'tsv' | 'json' | 'lines';

export interface BulkVocabRow {
  term: string;
  lemma: string;
  meaningVi: string;
  pos: VocabPos;
  ipaUs?: string;
  definitionEn?: string;
  sourceSentence?: string;
  collocations?: string[];
  tags: string[];
}

export interface BulkParseResult {
  formatDetected: Exclude<BulkFormat, 'auto'>;
  rows: BulkVocabRow[];
  skippedCount: number;
  truncatedByBatchLimit: boolean;
  warnings: string[];
}

const VALID_POS: ReadonlySet<VocabPos> = new Set([
  'n',
  'v',
  'adj',
  'adv',
  'phr',
  'idiom',
  'prep',
  'other',
]);

function normalizePos(raw?: string): VocabPos {
  const v = (raw ?? '').trim().toLowerCase();
  if (VALID_POS.has(v as VocabPos)) return v as VocabPos;
  if (v === 'noun') return 'n';
  if (v === 'verb') return 'v';
  if (v === 'adjective') return 'adj';
  if (v === 'adverb') return 'adv';
  if (v === 'phrase') return 'phr';
  if (v === 'preposition') return 'prep';
  return 'other';
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function stripBasicHtml(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parser CSV chuẩn RFC-4180 (hỗ trợ dấu phẩy, ngoặc kép escape `""`, xuống dòng trong ngoặc kép, UTF-8 tiếng Việt).
 */
export function parseCsvMatrix(input: string): string[][] {
  const text = stripBom(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function escapeTsvCell(value: string): string {
  return value.replace(/\t/g, ' ').replace(/\r?\n/g, ' ').trim();
}

const CSV_HEADERS = [
  'term',
  'meaningVi',
  'pos',
  'ipaUs',
  'definitionEn',
  'sourceSentence',
  'collocations',
  'tags',
] as const;

/** Xuất danh sách từ sang CSV chuẩn RFC-4180 UTF-8. */
export function exportVocabToCsv(records: readonly PersonalVocabRecord[]): string {
  const lines: string[] = [CSV_HEADERS.join(',')];
  for (const rec of records) {
    if (rec.deletedAt != null) continue;
    const cells = [
      rec.term,
      rec.meaningVi,
      rec.pos[0] ?? 'other',
      rec.ipaUs ?? '',
      rec.definitionEn ?? '',
      rec.sourceSentence ?? '',
      (rec.collocations ?? []).join('; '),
      (rec.tags ?? []).join('; '),
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

/** Xuất danh sách từ sang Anki TSV (tách cột bằng Tab, sẵn sàng nhập thẳng vào Anki). */
export function exportVocabToAnkiTsv(records: readonly PersonalVocabRecord[]): string {
  const header = ['#separator:tab', '#html:false', '#columns:Front\tBack\tIPA\tPOS\tExample\tTags'];
  const lines = [...header];
  for (const rec of records) {
    if (rec.deletedAt != null) continue;
    const cells = [
      rec.term,
      rec.meaningVi,
      rec.ipaUs ?? '',
      rec.pos[0] ?? 'other',
      rec.sourceSentence ?? '',
      (rec.tags ?? []).join(' '),
    ];
    lines.push(cells.map(escapeTsvCell).join('\t'));
  }
  return lines.join('\n');
}

/** Xuất danh sách từ sang JSON sạch UTF-8. */
export function exportVocabToJson(records: readonly PersonalVocabRecord[]): string {
  const live = records.filter((r) => r.deletedAt == null);
  return JSON.stringify(live, null, 2);
}

function parseListCell(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function detectFormat(raw: string): Exclude<BulkFormat, 'auto'> {
  const cleaned = stripBom(raw).trim();
  if (!cleaned) return 'lines';
  if (cleaned.startsWith('[') || cleaned.startsWith('{')) return 'json';
  const nonCommentLines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  if (cleaned.includes('#separator:tab') || nonCommentLines.some((l) => l.includes('\t'))) {
    return 'tsv';
  }
  const firstLine = nonCommentLines[0]?.toLowerCase() ?? '';
  if (
    firstLine.includes(',') &&
    (firstLine.includes('term') ||
      firstLine.includes('meaning') ||
      firstLine.includes('nghĩa') ||
      nonCommentLines.filter((l) => l.includes(',')).length >= Math.max(1, Math.ceil(nonCommentLines.length / 2)))
  ) {
    return 'csv';
  }
  return 'lines';
}

function mapHeaderIndex(headers: readonly string[]): Record<string, number> {
  const map: Record<string, number> = {};
  headers.forEach((h, idx) => {
    const key = h.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    map[key] = idx;
  });
  return map;
}

function isHeaderRow(cells: readonly string[]): boolean {
  const joined = cells.map((c) => c.trim().toLowerCase()).join('|');
  return /\b(term|word|front|meaningvi|meaning|back|nghĩa)\b/.test(joined);
}

function parseCsvRows(raw: string): { rows: BulkVocabRow[]; skippedCount: number } {
  const matrix = parseCsvMatrix(raw);
  if (matrix.length === 0) return { rows: [], skippedCount: 0 };

  let startIdx = 0;
  let colMap: Record<string, number> | null = null;
  if (isHeaderRow(matrix[0])) {
    colMap = mapHeaderIndex(matrix[0]);
    startIdx = 1;
  }

  const pick = (r: string[], keys: string[], fallbackIdx: number): string => {
    if (colMap) {
      for (const k of keys) {
        if (colMap[k] !== undefined) return (r[colMap[k]] ?? '').trim();
      }
      return '';
    }
    return (r[fallbackIdx] ?? '').trim();
  };

  const rows: BulkVocabRow[] = [];
  let skippedCount = 0;

  for (let i = startIdx; i < matrix.length; i++) {
    const r = matrix[i];
    const term = pick(r, ['term', 'word', 'front', 'headword'], 0);
    if (!term) {
      skippedCount += 1;
      continue;
    }
    const meaningVi =
      pick(r, ['meaningvi', 'meaning', 'back', 'nghia', 'nghiaTiengViet'], 1) ||
      'Chưa có nghĩa — chạm để cập nhật';
    const pos = normalizePos(pick(r, ['pos', 'partofspeech', 'loaitu'], 2));
    const ipaUs = pick(r, ['ipaus', 'ipa', 'pronunciation'], 3) || undefined;
    const definitionEn = pick(r, ['definitionen', 'definition'], 4) || undefined;
    const sourceSentence = pick(r, ['sourcesentence', 'example', 'sentence'], 5) || undefined;
    const collocations = parseListCell(pick(r, ['collocations', 'collocation'], 6));
    const tags = parseListCell(pick(r, ['tags', 'tag'], 7));

    rows.push({
      term,
      lemma: term.toLowerCase(),
      meaningVi,
      pos,
      ipaUs,
      definitionEn,
      sourceSentence,
      collocations: collocations.length > 0 ? collocations : undefined,
      tags,
    });
  }

  return { rows, skippedCount };
}

function parseAnkiTsvRows(raw: string): { rows: BulkVocabRow[]; skippedCount: number } {
  const lines = stripBom(raw)
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith('#'));

  if (lines.length === 0) return { rows: [], skippedCount: 0 };

  let startIdx = 0;
  const firstCols = lines[0].split('\t').map(stripBasicHtml);
  if (isHeaderRow(firstCols)) {
    startIdx = 1;
  }

  const rows: BulkVocabRow[] = [];
  let skippedCount = 0;

  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split('\t').map(stripBasicHtml);
    const term = cols[0] ?? '';
    if (!term) {
      skippedCount += 1;
      continue;
    }
    const meaningVi = cols[1] || 'Chưa có nghĩa — chạm để cập nhật';
    const ipaUs = cols[2] || undefined;
    const pos = normalizePos(cols[3]);
    const sourceSentence = cols[4] || undefined;
    const tags = (cols[5] ?? '')
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    rows.push({
      term,
      lemma: term.toLowerCase(),
      meaningVi,
      pos,
      ipaUs,
      sourceSentence,
      tags,
    });
  }

  return { rows, skippedCount };
}

function parseJsonRows(raw: string): { rows: BulkVocabRow[]; skippedCount: number; warnings: string[] } {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripBom(raw));
  } catch {
    return { rows: [], skippedCount: 1, warnings: ['Tệp JSON chưa đúng cú pháp.'] };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { records?: unknown[] }).records)
    ? (parsed as { records: unknown[] }).records
    : null;

  if (!list) {
    return { rows: [], skippedCount: 1, warnings: ['JSON cần là mảng các mục từ vựng.'] };
  }

  const rows: BulkVocabRow[] = [];
  let skippedCount = 0;

  for (const item of list) {
    if (!item || typeof item !== 'object') {
      skippedCount += 1;
      continue;
    }
    const obj = item as Record<string, unknown>;
    const term = typeof obj.term === 'string' ? obj.term.trim() : '';
    if (!term) {
      skippedCount += 1;
      continue;
    }
    const lemma =
      typeof obj.lemma === 'string' && obj.lemma.trim() ? obj.lemma.trim().toLowerCase() : term.toLowerCase();
    const meaningVi =
      typeof obj.meaningVi === 'string' && obj.meaningVi.trim()
        ? obj.meaningVi.trim()
        : 'Chưa có nghĩa — chạm để cập nhật';
    const rawPos = Array.isArray(obj.pos)
      ? String(obj.pos[0] ?? 'other')
      : typeof obj.pos === 'string'
      ? obj.pos
      : 'other';
    const tags = Array.isArray(obj.tags)
      ? obj.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
      : [];
    const collocations = Array.isArray(obj.collocations)
      ? obj.collocations.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : undefined;

    rows.push({
      term,
      lemma,
      meaningVi,
      pos: normalizePos(rawPos),
      ipaUs: typeof obj.ipaUs === 'string' && obj.ipaUs.trim() ? obj.ipaUs.trim() : undefined,
      definitionEn:
        typeof obj.definitionEn === 'string' && obj.definitionEn.trim()
          ? obj.definitionEn.trim()
          : undefined,
      sourceSentence:
        typeof obj.sourceSentence === 'string' && obj.sourceSentence.trim()
          ? obj.sourceSentence.trim().slice(0, 300)
          : undefined,
      collocations: collocations && collocations.length > 0 ? collocations : undefined,
      tags,
    });
  }

  return { rows, skippedCount, warnings };
}

function parseManualLines(
  raw: string,
  maxItems: number = BULK_PASTE_MAX_ITEMS,
): { rows: BulkVocabRow[]; skippedCount: number; truncated: boolean } {
  const lines = stripBom(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: BulkVocabRow[] = [];
  let skippedCount = 0;

  for (const line of lines) {
    // Hỗ trợ định dạng: "mitigate - giảm nhẹ", "mitigate: giảm nhẹ", "mitigate | giảm nhẹ", hoặc chỉ "mitigate"
    const sepMatch = line.match(/^([^:\-|–—\t]+?)\s*(?:\t|[:|–—]| - )\s*(.+)$/);
    const term = (sepMatch ? sepMatch[1] : line).trim();
    const meaningVi = (sepMatch ? sepMatch[2] : '').trim() || 'Chưa có nghĩa — chạm để cập nhật';
    if (!term) {
      skippedCount += 1;
      continue;
    }
    rows.push({
      term,
      lemma: term.toLowerCase(),
      meaningVi,
      pos: 'other',
      tags: [],
    });
  }

  const truncated = rows.length > maxItems;
  return {
    rows: truncated ? rows.slice(0, maxItems) : rows,
    skippedCount,
    truncated,
  };
}

/**
 * Phân tích đầu vào hàng loạt (CSV, Anki TSV, JSON, hoặc dán danh sách tay tối đa 30 từ/lô).
 */
export function parseBulkVocabInput(
  rawText: string,
  format: BulkFormat = 'auto',
): BulkParseResult {
  const detected = format === 'auto' ? detectFormat(rawText) : format;
  const warnings: string[] = [];

  if (detected === 'csv') {
    const { rows, skippedCount } = parseCsvRows(rawText);
    return { formatDetected: 'csv', rows, skippedCount, truncatedByBatchLimit: false, warnings };
  }
  if (detected === 'tsv') {
    const { rows, skippedCount } = parseAnkiTsvRows(rawText);
    return { formatDetected: 'tsv', rows, skippedCount, truncatedByBatchLimit: false, warnings };
  }
  if (detected === 'json') {
    const { rows, skippedCount, warnings: jw } = parseJsonRows(rawText);
    return { formatDetected: 'json', rows, skippedCount, truncatedByBatchLimit: false, warnings: jw };
  }

  const { rows, skippedCount, truncated } = parseManualLines(rawText, BULK_PASTE_MAX_ITEMS);
  if (truncated) {
    warnings.push(`Mỗi lô dán tay nhận tối đa ${BULK_PASTE_MAX_ITEMS} từ để học gọn — phần dư đã được cắt bớt.`);
  }
  return {
    formatDetected: 'lines',
    rows,
    skippedCount,
    truncatedByBatchLimit: truncated,
    warnings,
  };
}

/** Chuyển mảng `BulkVocabRow` sang `CapturePayload[]` chuẩn để lưu vào Hộp chờ qua `personalVocabRepo.upsertSenses`. */
export function bulkRowsToCapturePayloads(
  rows: readonly BulkVocabRow[],
  options: { defaultTags?: string[]; learnImmediately?: boolean } = {},
): CapturePayload[] {
  const defaultTags = (options.defaultTags ?? []).map((t) => t.trim()).filter(Boolean);
  return rows.map((row, idx) => {
    const senseKey = buildSenseKey({
      senseSource: 'dict',
      lemma: row.lemma,
      pos: row.pos,
      primaryTerm: row.definitionEn ?? row.meaningVi,
    });
    const sense: VocabSenseOption = {
      senseKey,
      senseHash6: computeSenseHash6(senseKey),
      senseSource: 'dict',
      pos: row.pos,
      meaningVi: row.meaningVi,
      contextTagVi: 'Nhập hàng loạt',
      definitionEn: row.definitionEn ?? row.meaningVi,
      exampleEn: row.sourceSentence ?? `${row.term} — ${row.meaningVi}`,
      collocations: row.collocations,
      concreteness: 'abstract',
    };
    return {
      clientId: `bulk-${Date.now()}-${idx}`,
      term: row.term,
      lemma: row.lemma,
      selectedSenses: [sense],
      sourceSentence: row.sourceSentence,
      ipaUs: row.ipaUs,
      captureOrigin: 'bulk_import',
      learnImmediately: options.learnImmediately ?? false,
      tags: Array.from(new Set([...defaultTags, ...row.tags])),
    };
  });
}
