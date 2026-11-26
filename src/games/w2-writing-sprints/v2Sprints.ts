import { z } from 'zod';
import { loadContent } from '../../core/content/loaders';
import { lintSurfaceText } from '../../core/text/surfaceLint';
import { countIeltsWords } from '../../core/text/tokenize';

// ---------------------------------------------------------------------------
// W2 Writing Sprints v2 — 5 New Sprint Types (20-DANH-MUC-GAME.md §3.10)
//   1. upgrade5     — Nâng câu 5 kỹ thuật
//   2. specificity  — Specificity Ladder (4 nấc)
//   3. no_linker    — Nối không từ nối
//   4. examiner     — Tập làm Giám khảo (4 tiêu chí + chọn câu/tiêu chí chặn trần)
//   5. freewrite    — Viết trôi 5 phút (fluency, 0 chấm đỏ, WPM)
// ---------------------------------------------------------------------------

export type V2SprintType = 'upgrade5' | 'specificity' | 'no_linker' | 'examiner' | 'freewrite';

export const V2_SPRINT_TYPES: readonly V2SprintType[] = [
  'upgrade5',
  'specificity',
  'no_linker',
  'examiner',
  'freewrite',
];

export function isV2SprintType(type: string): type is V2SprintType {
  return (V2_SPRINT_TYPES as readonly string[]).includes(type);
}

export const Upgrade5ItemSchema = z.object({
  id: z.string().min(1),
  sentence: z.string().min(1),
  technique: z.string().min(1),
  techniqueVi: z.string().min(1),
  topic: z.string().min(1),
  upgradedRefs: z.array(z.string().min(1)).min(1),
  whyVi: z.string().min(1),
});
export type Upgrade5Item = z.infer<typeof Upgrade5ItemSchema>;

export const SpecificityItemSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  rung1Vague: z.string().min(1),
  rung2Specific: z.string().min(1),
  rung3ConcreteBand8: z.string().min(1),
  shiftNoteVi: z.string().min(1),
  targetCollocations: z.array(z.string().min(1)).default([]),
});
export type SpecificityItem = z.infer<typeof SpecificityItemSchema>;

export const NoLinkerItemSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  sentenceA: z.string().min(1),
  clunkySentenceB: z.string().min(1),
  clunkyLinker: z.string().min(1),
  cohesiveSentenceB: z.string().min(1),
  technique: z.string().min(1),
  explainVi: z.string().min(1),
});
export type NoLinkerItem = z.infer<typeof NoLinkerItemSchema>;

export const ExaminerAnchorItemSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  prompt: z.string().min(1),
  essay: z.string().min(1),
  wordCount: z.number().int().positive(),
  overallBand: z.number().min(4).max(9),
  criteria: z.object({
    TR: z.number().min(4).max(9),
    CC: z.number().min(4).max(9),
    LR: z.number().min(4).max(9),
    GRA: z.number().min(4).max(9),
  }),
  evidenceQuotes: z.array(z.string()).default([]),
  capCriterion: z.enum(['TR', 'CC', 'LR', 'GRA']),
  capReasonVi: z.string().min(1),
});
export type ExaminerAnchorItem = z.infer<typeof ExaminerAnchorItemSchema>;

export const FreewritePromptItemSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  titleVi: z.string().min(1),
  promptEn: z.string().min(1),
  starterEn: z.string().min(1),
});
export type FreewritePromptItem = z.infer<typeof FreewritePromptItemSchema>;

export const W2SprintsV2BankSchema = z.object({
  schemaVersion: z.string().min(1),
  upgrade5Techniques: z.array(Upgrade5ItemSchema).min(1),
  specificityLadder: z.array(SpecificityItemSchema).min(1),
  linkWithoutLinkers: z.array(NoLinkerItemSchema).min(1),
  examinerAnchors: z.array(ExaminerAnchorItemSchema).min(1),
  freewritePrompts: z.array(FreewritePromptItemSchema).min(1),
});
export type W2SprintsV2Bank = z.infer<typeof W2SprintsV2BankSchema>;

export async function loadW2SprintsV2Bank(): Promise<W2SprintsV2Bank> {
  return loadContent('data/writing/w2_sprints_v2.json', W2SprintsV2BankSchema);
}

// ---------------------------------------------------------------------------
// 1. Nâng câu 5 kỹ thuật Scoring
// ---------------------------------------------------------------------------

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface Upgrade5ScoreResult {
  stars: 0 | 1 | 2 | 3;
  changedStructure: boolean;
  preservesMeaning: boolean;
  surfaceClean: boolean;
  surfaceIssueCount: number;
  feedbackVi: string;
}

export function scoreUpgrade5Response(
  userText: string,
  item: Upgrade5Item,
): Upgrade5ScoreResult {
  const trimmed = userText.trim();
  const words = countIeltsWords(trimmed);
  const surface = lintSurfaceText(trimmed);

  if (words < 6) {
    return {
      stars: 0,
      changedStructure: false,
      preservesMeaning: false,
      surfaceClean: surface.issues.length === 0,
      surfaceIssueCount: surface.issues.length,
      feedbackVi: 'Câu nâng cấp còn quá ngắn — hãy viết trọn vẹn câu theo kỹ thuật được chỉ định.',
    };
  }

  const normOrig = normalizeText(item.sentence);
  const normUser = normalizeText(trimmed);
  if (normOrig === normUser) {
    return {
      stars: 0,
      changedStructure: false,
      preservesMeaning: true,
      surfaceClean: surface.issues.length === 0,
      surfaceIssueCount: surface.issues.length,
      feedbackVi: 'Bạn chưa đổi cấu trúc câu gốc — hãy áp dụng kỹ thuật nâng câu được yêu cầu.',
    };
  }

  const origTokens = new Set(normOrig.split(' ').filter((w) => w.length >= 4));
  const refTokens = new Set(
    item.upgradedRefs.flatMap((r) => normalizeText(r).split(' ').filter((w) => w.length >= 4)),
  );
  const userTokens = normUser.split(' ').filter((w) => w.length >= 4);

  const sharedWithOrig = userTokens.filter((w) => origTokens.has(w)).length;
  const sharedWithRef = userTokens.filter((w) => refTokens.has(w)).length;
  const preservesMeaning = sharedWithOrig >= 1 || sharedWithRef >= 2;

  const origExactRatio =
    origTokens.size > 0 ? sharedWithOrig / origTokens.size : 0;
  const changedStructure = origExactRatio < 0.85 || Math.abs(words - countIeltsWords(item.sentence)) >= 2;
  const surfaceClean = surface.issues.length === 0;

  let stars: 0 | 1 | 2 | 3 = 1;
  if (changedStructure && preservesMeaning && surfaceClean) stars = 3;
  else if (changedStructure && preservesMeaning) stars = 2;
  else stars = 1;

  const feedbackVi =
    stars === 3
      ? `Nâng câu sắc nét theo kỹ thuật "${item.techniqueVi}"! So sánh thêm với 2 bản mẫu Band 8 bên dưới.`
      : stars === 2
        ? `Đổi cấu trúc tốt nhưng còn ${surface.issues.length} lỗi bề mặt nhỏ (${surface.issues[0]?.messageVi ?? ''}).`
        : 'Hãy giữ sát ý câu gốc hơn và biến đổi cấu trúc rõ nét hơn theo kỹ thuật chỉ định.';

  return {
    stars,
    changedStructure,
    preservesMeaning,
    surfaceClean,
    surfaceIssueCount: surface.issues.length,
    feedbackVi,
  };
}

// ---------------------------------------------------------------------------
// 2. Specificity Ladder (4 nấc: Claim chung -> Cơ chế -> Ví dụ cụ thể -> Nối lại)
// ---------------------------------------------------------------------------

export interface SpecificityRung {
  level: 1 | 2 | 3 | 4;
  labelVi: string;
  textEn: string;
}

export function buildSpecificityLadder4Rungs(item: SpecificityItem): SpecificityRung[] {
  const sentences3 = item.rung3ConcreteBand8.split(/(?<=[.!?])\s+/).filter(Boolean);
  const exampleSentence = sentences3.length >= 2 ? sentences3.slice(1).join(' ') : item.rung3ConcreteBand8;
  const tieBack =
    item.targetCollocations.length > 0
      ? `Consequently, this concrete shift strengthens ${item.targetCollocations[0]} over the long term.`
      : 'Consequently, this targeted approach produces durable outcomes rather than superficial gains.';

  return [
    { level: 1, labelVi: 'Nấc 1 · Ý chung chung (Band 5.5)', textEn: item.rung1Vague },
    { level: 2, labelVi: 'Nấc 2 · Luận điểm + Cơ chế (Band 7.0)', textEn: item.rung2Specific },
    { level: 3, labelVi: 'Nấc 3 · Ví dụ / Bằng chứng cụ thể (Band 8.0)', textEn: exampleSentence },
    { level: 4, labelVi: 'Nấc 4 · Kết nối hệ quả học thuật (Band 8.5)', textEn: tieBack },
  ];
}

export function scoreSpecificityOrder(
  userOrderLevels: readonly number[],
  userRewrite: string,
): { stars: 0 | 1 | 2 | 3; orderCorrectCount: number; feedbackVi: string } {
  const expected = [1, 2, 3, 4];
  let orderCorrectCount = 0;
  for (let i = 0; i < expected.length; i++) {
    if (userOrderLevels[i] === expected[i]) orderCorrectCount++;
  }
  const hasRewrite = countIeltsWords(userRewrite) >= 10;
  const stars: 0 | 1 | 2 | 3 =
    orderCorrectCount === 4 && hasRewrite
      ? 3
      : orderCorrectCount >= 3 || (orderCorrectCount >= 2 && hasRewrite)
        ? 2
        : orderCorrectCount >= 1
          ? 1
          : 0;
  const feedbackVi =
    stars === 3
      ? 'Chuẩn xác cả 4 nấc thang cụ thể hoá và câu viết nâng cấp!'
      : orderCorrectCount === 4
        ? 'Xếp đúng cả 4 nấc! Viết thêm câu cụ thể hoá (≥ 10 từ) để đạt trọn 3 sao.'
        : `Đúng ${orderCorrectCount}/4 nấc. Luôn đi từ Ý chung → Cơ chế → Ví dụ có tên thật → Hệ quả.`;

  return { stars, orderCorrectCount, feedbackVi };
}

// ---------------------------------------------------------------------------
// 3. Nối không từ nối (Link Without Mechanical Linkers)
// ---------------------------------------------------------------------------

const BANNED_MECHANICAL_LINKERS = [
  'moreover',
  'furthermore',
  'however',
  'in addition',
  'additionally',
  'besides',
  'therefore',
  'consequently',
  'on the other hand',
];

export interface NoLinkerScoreResult {
  stars: 0 | 1 | 2 | 3;
  removedMechanicalLinker: boolean;
  usedCohesiveReference: boolean;
  surfaceClean: boolean;
  feedbackVi: string;
}

export function scoreNoLinkerResponse(
  userText: string,
  item: NoLinkerItem,
): NoLinkerScoreResult {
  const trimmed = userText.trim();
  const words = countIeltsWords(trimmed);
  const surface = lintSurfaceText(trimmed);

  if (words < 5) {
    return {
      stars: 0,
      removedMechanicalLinker: false,
      usedCohesiveReference: false,
      surfaceClean: surface.issues.length === 0,
      feedbackVi: 'Hãy viết lại trọn vẹn câu B mà không dùng từ nối cơ học đầu câu.',
    };
  }

  const lower = trimmed.toLowerCase();
  const cleanClunky = item.clunkyLinker.replace(/[,.;:]+$/g, '').trim().toLowerCase();
  const hasBanned =
    (cleanClunky.length >= 3 && new RegExp(`\\b${cleanClunky.replace(/\s+/g, '\\s+')}\\b`, 'i').test(lower)) ||
    BANNED_MECHANICAL_LINKERS.some((l) => new RegExp(`^\\s*${l}\\b`, 'i').test(lower));

  const removedMechanicalLinker = !hasBanned;
  const usedCohesiveReference =
    /\b(this|these|such|that|their|its|those|doing so|such a|while|whereas|although)\b/i.test(lower) ||
    normalizeText(trimmed) !== normalizeText(item.clunkySentenceB);
  const surfaceClean = surface.issues.length === 0;

  let stars: 0 | 1 | 2 | 3 = 1;
  if (removedMechanicalLinker && usedCohesiveReference && surfaceClean) stars = 3;
  else if (removedMechanicalLinker && usedCohesiveReference) stars = 2;
  else stars = 1;

  const feedbackVi =
    stars === 3
      ? 'Mượt như Band 8! Bạn đã loại bỏ từ nối cơ học và nối ý bằng danh từ vỏ bọc / đại từ chỉ định.'
      : !removedMechanicalLinker
        ? `Vẫn còn từ nối cơ học ("${item.clunkyLinker}") ở câu viết lại — hãy cắt bỏ và nối bằng "This + danh từ tóm ý".`
        : 'Ổn về mạch nối, chỉ cần chỉnh thêm lỗi bề mặt nhỏ.';

  return {
    stars,
    removedMechanicalLinker,
    usedCohesiveReference,
    surfaceClean,
    feedbackVi,
  };
}

// ---------------------------------------------------------------------------
// 4. Tập làm Giám khảo (Calibration vs Real Anchor Key)
// ---------------------------------------------------------------------------

export type ExaminerCriterion = 'TR' | 'CC' | 'LR' | 'GRA';

export interface ExaminerRatingInput {
  TR: number;
  CC: number;
  LR: number;
  GRA: number;
  capCriterion: ExaminerCriterion;
}

export interface ExaminerCriterionDelta {
  criterion: ExaminerCriterion;
  userBand: number;
  trueBand: number;
  absDiff: number;
  tone: 'correct' | 'partial' | 'wrong';
}

export interface ExaminerScoreResult {
  stars: 0 | 1 | 2 | 3;
  mae: number;
  capMatched: boolean;
  deltas: ExaminerCriterionDelta[];
  feedbackVi: string;
}

export function scoreExaminerRating(
  input: ExaminerRatingInput,
  anchor: ExaminerAnchorItem,
): ExaminerScoreResult {
  const keys: ExaminerCriterion[] = ['TR', 'CC', 'LR', 'GRA'];
  const deltas: ExaminerCriterionDelta[] = keys.map((k) => {
    const userBand = input[k];
    const trueBand = anchor.criteria[k];
    const absDiff = Number(Math.abs(userBand - trueBand).toFixed(1));
    const tone: 'correct' | 'partial' | 'wrong' =
      absDiff <= 0.5 ? 'correct' : absDiff <= 1.0 ? 'partial' : 'wrong';
    return { criterion: k, userBand, trueBand, absDiff, tone };
  });

  const mae = Number(
    (deltas.reduce((sum, d) => sum + d.absDiff, 0) / deltas.length).toFixed(2),
  );
  const capMatched = input.capCriterion === anchor.capCriterion;

  let stars: 0 | 1 | 2 | 3 = 1;
  if (mae <= 0.5 && capMatched) stars = 3;
  else if (mae <= 0.75 || (mae <= 1.0 && capMatched)) stars = 2;
  else stars = 1;

  const feedbackVi =
    stars === 3
      ? `Mắt giám khảo cực chuẩn! Độ lệch trung bình MAE = ${mae.toFixed(2)} band và bắt đúng tiêu chí chặn trần (${anchor.capCriterion}).`
      : `Độ lệch trung bình MAE = ${mae.toFixed(2)} band. Tiêu chí chặn trần thật là ${anchor.capCriterion}: ${anchor.capReasonVi}`;

  return { stars, mae, capMatched, deltas, feedbackVi };
}

// ---------------------------------------------------------------------------
// 5. Viết trôi 5 phút (Continuous Fluency — Zero Red Judging)
// ---------------------------------------------------------------------------

export interface FreewriteSummary {
  wordCount: number;
  elapsedSec: number;
  wpm: number;
  stars: 1 | 2 | 3;
  flowLabelVi: string;
}

export function evaluateFreewriteSession(
  text: string,
  elapsedSec: number,
): FreewriteSummary {
  const wordCount = countIeltsWords(text);
  const safeMinutes = Math.max(elapsedSec, 15) / 60;
  const wpm = Number((wordCount / safeMinutes).toFixed(1));

  if (wordCount >= 110 || wpm >= 22) {
    return {
      wordCount,
      elapsedSec,
      wpm,
      stars: 3,
      flowLabelVi: 'Dòng chảy cực mượt · Tay gõ theo kịp suy nghĩ!',
    };
  }
  if (wordCount >= 60 || wpm >= 14) {
    return {
      wordCount,
      elapsedSec,
      wpm,
      stars: 2,
      flowLabelVi: 'Nhịp viết ổn định · Tiếp tục giữ đà không dừng sửa giữa chừng.',
    };
  }
  return {
    wordCount,
    elapsedSec,
    wpm,
    stars: 1,
    flowLabelVi: 'Khởi động nhẹ nhàng · Lần sau thử đừng bấm Backspace quá nhiều để ý chảy liền mạch.',
  };
}
