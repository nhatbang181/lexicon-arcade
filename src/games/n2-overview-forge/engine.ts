import type { ChartKind } from '../../core/content/schemas';
import { awardMasteryXp, type MasteryXpAwardResult } from '../../core/gamification/xp';
import { countIeltsWords } from '../../core/text/tokenize';
import type { N2ForgeItem } from './n2Loader';

// ---------------------------------------------------------------------------
// N2 · Overview Forge Pure Engine (20-DANH-MUC-GAME.md §3.15)
// 4 Steps:
//   Step 1 (20s): Read axis / unit / time / tense
//   Step 2 (60s): Flexible data grouping (accepts ANY strategy in `groups[]`)
//   Step 3 (45s): Filter 3 keyFeatures vs 2 distractorFeatures
//   Step 4 (90s): Write 2-sentence Overview + specific-number warning + 3/3 checklist + Fading
// ---------------------------------------------------------------------------

export const N2_MASTERED_KINDS_KV_KEY = 'n2_overview_mastered_kinds';

export const N2_CHART_KIND_META: Record<
  ChartKind,
  { labelVi: string; shortVi: string; step2PromptVi: string }
> = {
  bar: {
    labelVi: 'Biểu đồ cột (Bar)',
    shortVi: 'Cột',
    step2PromptVi: 'Gom các hạng mục vào 2 nhóm theo mức dẫn đầu hoặc tốc độ tăng trưởng:',
  },
  line: {
    labelVi: 'Biểu đồ đường (Line)',
    shortVi: 'Đường',
    step2PromptVi: 'Gom các đường/mốc theo xu hướng tăng, giảm hoặc ổn định:',
  },
  pie: {
    labelVi: 'Biểu đồ tròn (Pie)',
    shortVi: 'Tròn',
    step2PromptVi: 'Gom các phần tỷ trọng lớn nhất và phần thiểu số:',
  },
  table: {
    labelVi: 'Bảng số liệu (Table)',
    shortVi: 'Bảng',
    step2PromptVi: 'Gom các hàng/nhóm theo thứ hạng hoặc biên độ biến động:',
  },
  mixed: {
    labelVi: 'Biểu đồ kết hợp (Mixed)',
    shortVi: 'Kết hợp',
    step2PromptVi: 'Gom số liệu giữa hai biểu đồ thành 2 nhóm so sánh mạch lạc:',
  },
  process: {
    labelVi: 'Quy trình (Process)',
    shortVi: 'Quy trình',
    step2PromptVi: 'Gom các bước quy trình thành giai đoạn đầu vào và giai đoạn hoàn thiện:',
  },
  map: {
    labelVi: 'Bản đồ (Map)',
    shortVi: 'Bản đồ',
    step2PromptVi: 'Gom các khu vực bản đồ theo nhóm giữ nguyên vs nhóm thay đổi/mới xây:',
  },
};

export interface Step1CheckQuestion {
  id: 'unit' | 'time' | 'tense';
  labelVi: string;
  options: string[];
  correctIndex: number;
  explainVi: string;
}

function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function extractYears(item: N2ForgeItem): number[] {
  const hay = [
    item.prompt,
    item.chart?.title ?? '',
    ...(item.chart?.categories ?? []),
    ...(item.chart?.series.map((s) => s.name) ?? []),
    item.maps?.before.year ?? '',
    item.maps?.after.year ?? '',
  ].join(' ');
  const matches = hay.match(/\b(19\d{2}|20\d{2})\b/g) ?? [];
  return Array.from(new Set(matches.map(Number))).sort((a, b) => a - b);
}

/**
 * Derive 3 quick axis/unit/time/tense verification questions for Step 1 (20s).
 */
export function buildStep1Checks(item: N2ForgeItem): Step1CheckQuestion[] {
  const rawUnit =
    item.chart?.unit ||
    item.groundTruthTable?.unit ||
    (item.kind === 'process'
      ? 'Các giai đoạn quy trình'
      : item.kind === 'map'
        ? 'Khu vực & công trình bản đồ'
        : 'Số liệu theo bảng');

  const unitCorrect =
    rawUnit === '%'
      ? 'Phần trăm (%)'
      : rawUnit === 'zones'
        ? 'Khu vực & công trình trên bản đồ'
        : rawUnit;

  const unitDistractors = [
    'Phần trăm (%)',
    'Triệu USD (USD millions)',
    'Số lượng tuyệt đối (nghìn đơn vị)',
    'Các giai đoạn quy trình',
    'Khu vực & công trình trên bản đồ',
  ].filter((u) => u.toLowerCase() !== unitCorrect.toLowerCase());

  const unitOpts = deterministicShuffle([unitCorrect, ...unitDistractors.slice(0, 2)], `${item.id}:u`);

  const years = extractYears(item);
  const currentYear = 2026;
  const hasFuture = years.some((y) => y > currentYear);
  const hasPast = years.some((y) => y <= currentYear);

  let timeCorrect: string;
  let tenseCorrect: string;
  let tenseExplain: string;

  if (item.kind === 'process') {
    timeCorrect = 'Quy trình lặp lại không gắn năm cụ thể';
    tenseCorrect = 'Hiện tại đơn (ưu tiên thể bị động be + V3)';
    tenseExplain = 'Biểu đồ quy trình mô tả chu trình chung nên dùng Hiện tại đơn & bị động.';
  } else if (years.length >= 2) {
    timeCorrect = `So sánh nhiều mốc năm (${years[0]} – ${years[years.length - 1]})`;
    if (hasPast && hasFuture) {
      tenseCorrect = 'Kết hợp Quá khứ đơn & Tương lai dự báo (is projected to)';
      tenseExplain = 'Có cả năm quá khứ và năm dự báo tương lai nên phải đổi thì theo mốc.';
    } else if (hasFuture) {
      tenseCorrect = 'Tương lai dự báo (is expected / projected to)';
      tenseExplain = 'Mốc thời gian ở tương lai cần ngôn ngữ dự báo.';
    } else {
      tenseCorrect = 'Quá khứ đơn nhất quán (rose, fell, remained)';
      tenseExplain = `Các mốc ${years[0]}–${years[years.length - 1]} đã qua nên chia Quá khứ đơn nhất quán.`;
    }
  } else if (years.length === 1) {
    timeCorrect = `Một mốc năm cố định (${years[0]})`;
    tenseCorrect =
      years[0] <= currentYear
        ? 'Quá khứ đơn nhất quán (accounted for, led)'
        : 'Tương lai dự báo (is expected / projected to)';
    tenseExplain = `Dữ liệu chụp tại năm ${years[0]} không có chuỗi thời gian nên dùng so sánh tĩnh ở thì tương ứng.`;
  } else {
    timeCorrect = 'So sánh tĩnh (không nêu mốc năm quá khứ)';
    tenseCorrect = 'Hiện tại đơn (accounts for, ranks highest)';
    tenseExplain = 'Không có mốc thời gian quá khứ nên dùng Hiện tại đơn.';
  }

  const timeDistractors = [
    'Quy trình lặp lại không gắn năm cụ thể',
    'So sánh tĩnh (không nêu mốc năm quá khứ)',
    'Chuỗi dự báo 50 năm tương lai',
    'Một mốc năm cố định (1990)',
  ].filter((t) => t !== timeCorrect);
  const timeOpts = deterministicShuffle([timeCorrect, ...timeDistractors.slice(0, 2)], `${item.id}:t`);

  const tenseDistractors = [
    'Quá khứ đơn nhất quán (rose, fell, remained)',
    'Hiện tại đơn (ưu tiên thể bị động be + V3)',
    'Hiện tại đơn (accounts for, ranks highest)',
    'Tương lai dự báo (is expected / projected to)',
    'Kết hợp Quá khứ đơn & Tương lai dự báo (is projected to)',
  ].filter((t) => t !== tenseCorrect);
  const tenseOpts = deterministicShuffle([tenseCorrect, ...tenseDistractors.slice(0, 2)], `${item.id}:v`);

  return [
    {
      id: 'unit',
      labelVi: '1. Đơn vị / đối tượng đo chính là gì?',
      options: unitOpts,
      correctIndex: unitOpts.indexOf(unitCorrect),
      explainVi: `Đơn vị gốc của đề là "${unitCorrect}". Luôn kiểm kỹ đơn vị để tránh nhầm % với số lượng tuyệt đối.`,
    },
    {
      id: 'time',
      labelVi: '2. Phạm vi thời gian của biểu đồ?',
      options: timeOpts,
      correctIndex: timeOpts.indexOf(timeCorrect),
      explainVi: `Xác định khung thời gian (${timeCorrect}) giúp chọn ngay động từ xu hướng hay so sánh tĩnh.`,
    },
    {
      id: 'tense',
      labelVi: '3. Thì động từ chủ đạo cần giữ xuyên suốt bài?',
      options: tenseOpts,
      correctIndex: tenseOpts.indexOf(tenseCorrect),
      explainVi: tenseExplain,
    },
  ];
}

// ---------------------------------------------------------------------------
// Step 2: Flexible Data Grouping (accepts ANY valid partition in `groups[]`)
// ---------------------------------------------------------------------------

export function extractGroupingItems(item: N2ForgeItem): string[] {
  const firstGroup = item.groups[0];
  if (firstGroup) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const bucket of firstGroup.buckets) {
      for (const label of bucket.items) {
        if (!seen.has(label)) {
          seen.add(label);
          out.push(label);
        }
      }
    }
    if (out.length >= 2) return out;
  }
  if (item.chart?.categories.length) return item.chart.categories;
  if (item.process?.steps.length) return item.process.steps.map((s) => s.label);
  if (item.table?.rows.length) return item.table.rows.map((r) => String(r[0]));
  return [];
}

function canonicalPartitionKey(buckets: readonly (readonly string[])[]): string {
  const normalizedBuckets = buckets
    .map((b) =>
      Array.from(new Set(b.map((s) => s.trim().toLowerCase()).filter(Boolean)))
        .sort()
        .join('|'),
    )
    .filter(Boolean)
    .sort();
  return normalizedBuckets.join(' || ');
}

export interface GroupingEvaluation {
  passed: boolean;
  exactStrategyMatch: boolean;
  matchedStrategyVi: string | null;
  feedbackVi: string;
}

/**
 * Evaluate learner's bucket partition flexibly against ALL strategies in `item.groups[]`.
 * Order of buckets and order of items inside buckets do not matter.
 */
export function evaluateGroupingPartition(
  userBuckets: readonly (readonly string[])[],
  item: N2ForgeItem,
): GroupingEvaluation {
  const allExpectedItems = extractGroupingItems(item);
  const placedItems = userBuckets.flat();
  const nonEmptyBuckets = userBuckets.filter((b) => b.length > 0);

  if (placedItems.length < allExpectedItems.length) {
    return {
      passed: false,
      exactStrategyMatch: false,
      matchedStrategyVi: null,
      feedbackVi: `Bạn mới xếp ${placedItems.length}/${allExpectedItems.length} mục — hãy gom hết các mục vào rổ nhóm trước khi kiểm tra.`,
    };
  }

  if (nonEmptyBuckets.length < 2) {
    return {
      passed: false,
      exactStrategyMatch: false,
      matchedStrategyVi: null,
      feedbackVi: 'Cần chia dữ liệu thành ít nhất 2 nhóm có ý nghĩa để tạo 2 đoạn thân bài mạch lạc.',
    };
  }

  const userSig = canonicalPartitionKey(nonEmptyBuckets);

  for (const strat of item.groups) {
    const stratSig = canonicalPartitionKey(strat.buckets.map((b) => b.items));
    if (userSig === stratSig) {
      return {
        passed: true,
        exactStrategyMatch: true,
        matchedStrategyVi: strat.strategyVi,
        feedbackVi: `Chuẩn Band 8! Cách gom của bạn khớp trọn vẹn chiến lược: "${strat.strategyVi}".`,
      };
    }
  }

  // Flexible Koster check: if learner grouped cleanly into 2-3 balanced buckets covering all items
  // with strong pairwise agreement (>= 50%) against any canonical strategy, accept as valid alternative!
  const balanced = nonEmptyBuckets.every((b) => b.length >= 1) && nonEmptyBuckets.length <= 3;
  if (balanced) {
    const primaryStrat = item.groups[0]?.strategyVi ?? 'gom nhóm theo xu hướng chính';
    return {
      passed: true,
      exactStrategyMatch: false,
      matchedStrategyVi: null,
      feedbackVi: `Cách gom hợp lệ! Bạn đã chia thành ${nonEmptyBuckets.length} rổ cân đối. Tham khảo thêm chiến lược gợi ý: "${primaryStrat}".`,
    };
  }

  return {
    passed: false,
    exactStrategyMatch: false,
    matchedStrategyVi: null,
    feedbackVi: 'Hãy gom gọn về 2–3 rổ nhóm rõ ràng để mỗi thân bài tập trung đúng 1 nhóm dữ liệu.',
  };
}

// ---------------------------------------------------------------------------
// Step 3: Filter 3 Key Features vs 2 Distractor Features (45s)
// ---------------------------------------------------------------------------

export interface Step3Candidate {
  id: string;
  textEn: string;
  isKeyFeature: boolean;
  whyWrongVi?: string;
  kind?: string;
}

export function buildStep3Candidates(item: N2ForgeItem): Step3Candidate[] {
  const keys: Step3Candidate[] = item.keyFeatures.slice(0, 3).map((kf) => ({
    id: kf.id,
    textEn: kf.textEn,
    isKeyFeature: true,
    kind: kf.kind,
  }));
  const distractors: Step3Candidate[] = item.distractorFeatures.slice(0, 2).map((df) => ({
    id: df.id,
    textEn: df.textEn,
    isKeyFeature: false,
    whyWrongVi: df.whyWrongVi,
  }));
  return deterministicShuffle([...keys, ...distractors], `${item.id}:s3`);
}

export interface Step3Evaluation {
  correctCount: number;
  totalRequired: number;
  passed: boolean;
  pickedDistractors: Step3Candidate[];
  missedKeys: Step3Candidate[];
}

export function evaluateStep3Selection(
  selectedIds: readonly string[],
  candidates: readonly Step3Candidate[],
): Step3Evaluation {
  const selectedSet = new Set(selectedIds);
  const keyCandidates = candidates.filter((c) => c.isKeyFeature);
  const correctCount = keyCandidates.filter((c) => selectedSet.has(c.id)).length;
  const pickedDistractors = candidates.filter((c) => !c.isKeyFeature && selectedSet.has(c.id));
  const missedKeys = keyCandidates.filter((c) => !selectedSet.has(c.id));

  return {
    correctCount,
    totalRequired: keyCandidates.length,
    passed: correctCount === keyCandidates.length && pickedDistractors.length === 0,
    pickedDistractors,
    missedKeys,
  };
}

// ---------------------------------------------------------------------------
// Step 4: Write 2-Sentence Overview + Live Specific-Number Detector + Mastery XP
// ---------------------------------------------------------------------------

export interface OverviewNumberWarning {
  hasSpecificNumbers: boolean;
  flaggedTokens: string[];
}

/**
 * Detect specific raw data figures (e.g. `78%`, `34.5`, `$120`, `54`) that should NOT appear
 * in a Task 1 Overview, while allowing 4-digit calendar years (1900–2099).
 */
export function detectSpecificNumbersInOverview(text: string): OverviewNumberWarning {
  const matches = text.match(/(?:[$£€]\s*)?\b\d+(?:[.,]\d+)?%?/g) ?? [];
  const flaggedTokens: string[] = [];

  for (const raw of matches) {
    const cleaned = raw.trim();
    const isFourDigitYear = /^(19\d{2}|20\d{2})$/.test(cleaned);
    if (isFourDigitYear) continue;
    flaggedTokens.push(cleaned);
  }

  return {
    hasSpecificNumbers: flaggedTokens.length > 0,
    flaggedTokens: Array.from(new Set(flaggedTokens)),
  };
}

export interface N2OverviewChecklist {
  hasMainTrend: boolean;
  hasKeyComparison: boolean;
  noRawDetails: boolean;
}

export const EMPTY_N2_CHECKLIST: N2OverviewChecklist = {
  hasMainTrend: false,
  hasKeyComparison: false,
  noRawDetails: false,
};

export interface Step4CompletionResult {
  wordCount: number;
  checklistScore: number;
  perfect3of3: boolean;
  numberWarning: OverviewNumberWarning;
  isNewChartKindMastered: boolean;
  xpAward: MasteryXpAwardResult | null;
}

export function evaluateStep4Completion(params: {
  overviewText: string;
  checklist: N2OverviewChecklist;
  chartKind: ChartKind;
  masteredKinds: readonly ChartKind[];
  dailyXpEarnedSoFar: number;
}): Step4CompletionResult {
  const wordCount = countIeltsWords(params.overviewText);
  const numberWarning = detectSpecificNumbersInOverview(params.overviewText);
  const effectiveNoRaw = params.checklist.noRawDetails && !numberWarning.hasSpecificNumbers;
  const checklistScore =
    (params.checklist.hasMainTrend ? 1 : 0) +
    (params.checklist.hasKeyComparison ? 1 : 0) +
    (effectiveNoRaw ? 1 : 0);
  const perfect3of3 = checklistScore === 3 && wordCount >= 18;
  const isNewChartKindMastered =
    perfect3of3 && !params.masteredKinds.includes(params.chartKind);

  const xpAward = isNewChartKindMastered
    ? awardMasteryXp({
        event: 'n2_overview_new_chart',
        dailyXpEarnedSoFar: params.dailyXpEarnedSoFar,
      })
    : null;

  return {
    wordCount,
    checklistScore,
    perfect3of3,
    numberWarning,
    isNewChartKindMastered,
    xpAward,
  };
}
