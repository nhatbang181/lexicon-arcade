import { z } from 'zod';
import { formatDateKey } from '../../core/gamification/streak';
import type { UserItemRecord } from '../../core/storage/db';
import { matchAnswer } from '../../core/text/answerMatch';
import { normalizeText } from '../../core/text/normalize';

// ---------------------------------------------------------------------------
// Schemas for public/data/vocab/v3_daily_puzzles.json
// ---------------------------------------------------------------------------

export const DailyPuzzleSlotSchema = z.object({
  slotId: z.string().min(1),
  promptSentence: z.string().min(1),
  highlightSpan: z.string().min(1),
  band8Ref: z.string().min(1),
  acceptedParaphrases: z.array(z.string().min(1)).min(1),
  meaningKeywords: z.array(z.string()).default([]),
  informalTraps: z.array(z.string()).default([]),
  expectedPos: z.enum(['v', 'n', 'adj', 'adv', 'phrase']).default('phrase'),
  nuanceVi: z.string().default(''),
  isCore538: z.boolean().optional(),
  registerDiff: z.string().optional(),
});
export type DailyPuzzleSlot = z.infer<typeof DailyPuzzleSlotSchema>;

export const DailyParaphrasePuzzleSchema = z.object({
  id: z.string().min(1),
  dayIndex: z.number().int().min(0),
  topic: z.string().min(1),
  topicLabelVi: z.string().min(1),
  titleVi: z.string().min(1),
  slots: z.tuple([DailyPuzzleSlotSchema, DailyPuzzleSlotSchema, DailyPuzzleSlotSchema]),
});
export type DailyParaphrasePuzzle = z.infer<typeof DailyParaphrasePuzzleSchema>;

// ---------------------------------------------------------------------------
// Daily Selection by todayKey
// ---------------------------------------------------------------------------

export function getTodayPuzzleKey(now: Date = new Date()): string {
  return formatDateKey(now);
}

function hashStringDeterministic(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Chọn đúng 1 Câu Đố Paraphrase Hôm Nay theo `todayKey` (ổn định suốt cả ngày).
 */
export function selectDailyPuzzleForDate(
  puzzles: readonly DailyParaphrasePuzzle[],
  todayKey: string = getTodayPuzzleKey(),
): DailyParaphrasePuzzle | null {
  if (puzzles.length === 0) return null;
  const idx = hashStringDeterministic(`v3_daily:${todayKey}`) % puzzles.length;
  return puzzles[idx] ?? puzzles[0];
}

// ---------------------------------------------------------------------------
// 3-Axis Local Paraphrase Scorer (100% cục bộ: Giữ nghĩa · Học thuật · Ngữ pháp)
// ---------------------------------------------------------------------------

export type AxisVerdict = 'pass' | 'partial' | 'fail';

export interface DailySlotScoreResult {
  slotId: string;
  userAnswer: string;
  /** Trục 1: Giữ nghĩa */
  meaning: AxisVerdict;
  /** Trục 2: Tự nhiên học thuật */
  academic: AxisVerdict;
  /** Trục 3: Đúng ngữ pháp */
  grammar: AxisVerdict;
  passedAxes: number;
  exactOrAccepted: boolean;
  feedbackVi: string;
  band8Ref: string;
}

export interface DailyPuzzleScoreSummary {
  puzzleId: string;
  todayKey: string;
  slotResults: [DailySlotScoreResult, DailySlotScoreResult, DailySlotScoreResult];
  totalAxesPassed: number;
  maxAxes: 9;
  perfectSlots: number;
  shareGrid: string;
  summaryVi: string;
}

const CASUAL_CLICHE_PATTERNS: readonly RegExp[] = [
  /\b(very|really|super|totally|so much|a lot of|lots of|tons of|stuff|things|gonna|wanna|kinda)\b/i,
  /\b(in this day and age|nowadays|every coin has two sides|double[- ]edged sword|from my point of view)\b/i,
  /\b(big|huge|good|bad|nice|get|got|make a big)\b/i,
];

const NEGATION_TOKENS = new Set(['not', 'never', 'no', 'none', 'neither', 'hardly', 'rarely', 'seldom', 'without']);

function tokenizeAlpha(text: string): string[] {
  return normalizeText(text)
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z'-]/g, ''))
    .filter((w) => w.length > 0);
}

function hasDuplicateAdjacentWords(tokens: readonly string[]): boolean {
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i] === tokens[i - 1]) return true;
  }
  return false;
}

function hasStemOverlap(userTokens: readonly string[], targets: readonly string[]): boolean {
  const targetStems = new Set<string>();
  for (const t of targets) {
    for (const tok of tokenizeAlpha(t)) {
      if (tok.length >= 3) {
        targetStems.add(tok.slice(0, Math.min(4, tok.length)));
      }
    }
  }
  for (const u of userTokens) {
    if (u.length < 3) continue;
    const stem = u.slice(0, Math.min(4, u.length));
    if (targetStems.has(stem)) return true;
  }
  return false;
}

/**
 * Chấm cục bộ 100% cho 1 ô thay thế Band 8 theo đúng 3 trục:
 * 1. Giữ nghĩa (`meaning`)
 * 2. Tự nhiên học thuật (`academic`)
 * 3. Đúng ngữ pháp (`grammar`)
 */
export function scoreDailyPuzzleSlot(
  slot: DailyPuzzleSlot,
  rawInput: string,
): DailySlotScoreResult {
  const trimmed = rawInput.trim();
  const normInput = normalizeText(trimmed);
  const normOriginal = normalizeText(slot.highlightSpan);

  if (!normInput) {
    return {
      slotId: slot.slotId,
      userAnswer: '',
      meaning: 'fail',
      academic: 'fail',
      grammar: 'fail',
      passedAxes: 0,
      exactOrAccepted: false,
      feedbackVi: `Bạn chưa nhập cụm thay thế. Gợi ý Band 8: “${slot.band8Ref}”.`,
      band8Ref: slot.band8Ref,
    };
  }

  // Trường hợp chép y nguyên cụm gốc → giữ nghĩa nhưng không nâng học thuật (không paraphrase!)
  if (normInput === normOriginal) {
    return {
      slotId: slot.slotId,
      userAnswer: trimmed,
      meaning: 'pass',
      academic: 'fail',
      grammar: 'pass',
      passedAxes: 2,
      exactOrAccepted: false,
      feedbackVi: `Bạn giữ nguyên cụm gốc “${slot.highlightSpan}”. Hãy đổi sang diễn đạt Band 8 như “${slot.band8Ref}”.`,
      band8Ref: slot.band8Ref,
    };
  }

  // Khớp trực tiếp với kho phương án Band 8 đã duyệt (chấp nhận biến thể UK/US)
  const direct = matchAnswer(trimmed, slot.acceptedParaphrases, {
    acceptSpellingVariants: true,
    ignoreLeadingArticle: true,
    allowMinorTypo: false,
  });
  if (direct.matched) {
    return {
      slotId: slot.slotId,
      userAnswer: trimmed,
      meaning: 'pass',
      academic: 'pass',
      grammar: 'pass',
      passedAxes: 3,
      exactOrAccepted: true,
      feedbackVi: `Chuẩn Band 8! “${trimmed}” giữ trọn nghĩa, tự nhiên và khớp ngữ pháp câu.`,
      band8Ref: slot.band8Ref,
    };
  }

  const userTokens = tokenizeAlpha(trimmed);
  const origTokens = tokenizeAlpha(slot.highlightSpan);
  const accTokens = slot.acceptedParaphrases.flatMap((p) => tokenizeAlpha(p));

  // --- Trục 1: Giữ nghĩa ---
  const origHasNeg = origTokens.some((t) => NEGATION_TOKENS.has(t));
  const accHasNeg = accTokens.some((t) => NEGATION_TOKENS.has(t));
  const userHasNeg = userTokens.some((t) => NEGATION_TOKENS.has(t));
  const negationMismatch = userHasNeg && !origHasNeg && !accHasNeg;

  const overlapAccepted = hasStemOverlap(userTokens, slot.acceptedParaphrases);
  const overlapKeywords = hasStemOverlap(userTokens, slot.meaningKeywords);
  const hitTrap = slot.informalTraps.some((trap) => normalizeText(trap) === normInput);

  let meaning: AxisVerdict;
  if (negationMismatch) {
    meaning = 'fail';
  } else if (overlapAccepted || overlapKeywords) {
    meaning = 'pass';
  } else if (userTokens.length >= 1 && !hitTrap) {
    meaning = 'partial';
  } else {
    meaning = 'fail';
  }

  // --- Trục 2: Tự nhiên học thuật ---
  const hasCasualCliche =
    hitTrap || CASUAL_CLICHE_PATTERNS.some((re) => re.test(normInput));
  const hasAcademicToken = userTokens.some((t) => t.length >= 6) || userTokens.length >= 2;
  let academic: AxisVerdict;
  if (hasCasualCliche) {
    academic = 'fail';
  } else if (hasAcademicToken && meaning !== 'fail') {
    academic = 'pass';
  } else if (hasAcademicToken) {
    academic = 'partial';
  } else {
    academic = 'partial';
  }

  // --- Trục 3: Đúng ngữ pháp ---
  const hasValidChars = /^[a-z0-9\s'-]+$/i.test(trimmed);
  const dupWords = hasDuplicateAdjacentWords(userTokens);
  const wordCountOk = userTokens.length >= 1 && userTokens.length <= 10;
  let grammar: AxisVerdict = 'pass';
  if (!hasValidChars || dupWords || !wordCountOk) {
    grammar = 'fail';
  } else if (
    slot.expectedPos === 'v' &&
    userTokens.length >= 2 &&
    ['a', 'an', 'the'].includes(userTokens[0])
  ) {
    grammar = 'partial';
  } else if (slot.expectedPos === 'adv' && userTokens.length === 1 && !userTokens[0].endsWith('ly')) {
    grammar = 'partial';
  }

  const passedAxes =
    (meaning === 'pass' ? 1 : 0) +
    (academic === 'pass' ? 1 : 0) +
    (grammar === 'pass' ? 1 : 0);

  const notes: string[] = [];
  if (meaning !== 'pass') notes.push('cần bám sát nghĩa gốc hơn');
  if (academic !== 'pass') notes.push('tránh từ thân mật/sáo rỗng để đạt sắc thái học thuật');
  if (grammar !== 'pass') notes.push('kiểm tra lại từ loại và cấu trúc cụm');

  const feedbackVi =
    passedAxes === 3
      ? `Rất tốt! Diễn đạt của bạn đạt cả 3 trục. Tham chiếu Band 8: “${slot.band8Ref}”.`
      : `Đạt ${passedAxes}/3 trục (${notes.join('; ')}). Gợi ý Band 8: “${slot.band8Ref}”.`;

  return {
    slotId: slot.slotId,
    userAnswer: trimmed,
    meaning,
    academic,
    grammar,
    passedAxes,
    exactOrAccepted: false,
    feedbackVi,
    band8Ref: slot.band8Ref,
  };
}

function verdictSymbol(v: AxisVerdict): string {
  if (v === 'pass') return '🟩';
  if (v === 'partial') return '🟨';
  return '⬜';
}

export function scoreDailyPuzzle(
  puzzle: DailyParaphrasePuzzle,
  answers: readonly [string, string, string],
  todayKey: string = getTodayPuzzleKey(),
): DailyPuzzleScoreSummary {
  const r0 = scoreDailyPuzzleSlot(puzzle.slots[0], answers[0] ?? '');
  const r1 = scoreDailyPuzzleSlot(puzzle.slots[1], answers[1] ?? '');
  const r2 = scoreDailyPuzzleSlot(puzzle.slots[2], answers[2] ?? '');
  const slotResults: [DailySlotScoreResult, DailySlotScoreResult, DailySlotScoreResult] = [
    r0,
    r1,
    r2,
  ];
  const totalAxesPassed = r0.passedAxes + r1.passedAxes + r2.passedAxes;
  const perfectSlots = slotResults.filter((r) => r.passedAxes === 3).length;

  const gridLines = slotResults.map(
    (r, idx) => `Ô ${idx + 1}: ${verdictSymbol(r.meaning)}${verdictSymbol(r.academic)}${verdictSymbol(r.grammar)}`,
  );
  const shareGrid = `Paraphrase ${todayKey} · ${totalAxesPassed}/9 trục\n${gridLines.join('\n')}`;

  const summaryVi =
    totalAxesPassed >= 8
      ? 'Xuất sắc! Tư duy paraphrase Band 8 rất sắc bén.'
      : totalAxesPassed >= 5
      ? 'Khá chắc tay! Đối chiếu thêm cụm tham chiếu Band 8 để nâng độ tự nhiên.'
      : 'Khởi động tốt! Ghi nhớ 3 cụm tham chiếu Band 8 hôm nay vào Ao cặp nhé.';

  return {
    puzzleId: puzzle.id,
    todayKey,
    slotResults,
    totalAxesPassed,
    maxAxes: 9,
    perfectSlots,
    shareGrid,
    summaryVi,
  };
}

// ---------------------------------------------------------------------------
// Ao Cặp (Pair Pond) — Kết hợp cặp thu hoạch từ userItemRepo + kho core_538
// ---------------------------------------------------------------------------

export interface PairPondEntry {
  id: string;
  sourcePhrase: string;
  targetPhrase: string;
  noteVi: string;
  contextEn?: string;
  origin: 'harvested' | 'core_538';
  registerDiff?: string;
  createdAt?: number;
}

export function buildPairPondDeck(
  harvestedItems: readonly UserItemRecord[],
  puzzles: readonly DailyParaphrasePuzzle[],
  coreLimit = 80,
): PairPondEntry[] {
  const entries: PairPondEntry[] = [];
  const seenKeys = new Set<string>();

  // 1. Ưu tiên các cặp Bang đã thu hoạch từ Reading/Listening/Radar (`kind === 'paraphrase'`)
  const sortedHarvested = [...harvestedItems]
    .filter((item) => item.kind === 'paraphrase' && item.front.trim() && item.back.trim())
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  for (const item of sortedHarvested) {
    const key = `${normalizeText(item.front)}|${normalizeText(item.back)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    entries.push({
      id: item.id,
      sourcePhrase: item.front.trim(),
      targetPhrase: item.back.trim(),
      noteVi: item.noteVi || 'Cặp paraphrase đã thu hoạch vào Ao cặp.',
      origin: 'harvested',
      createdAt: item.createdAt,
    });
  }

  // 2. Bổ sung kho core_538 nổi bật trích từ v3_daily_puzzles.json
  let coreAdded = 0;
  for (const puzzle of puzzles) {
    if (coreAdded >= coreLimit) break;
    for (const slot of puzzle.slots) {
      if (coreAdded >= coreLimit) break;
      if (!slot.isCore538) continue;
      const key = `${normalizeText(slot.highlightSpan)}|${normalizeText(slot.band8Ref)}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      entries.push({
        id: `core538:${slot.slotId}`,
        sourcePhrase: slot.highlightSpan,
        targetPhrase: slot.band8Ref,
        noteVi: slot.nuanceVi || 'Cặp Reading 538 xuất hiện tần suất cao.',
        contextEn: slot.promptSentence,
        origin: 'core_538',
        registerDiff: slot.registerDiff,
      });
      coreAdded += 1;
    }
  }

  return entries;
}
