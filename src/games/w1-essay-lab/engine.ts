import type {
  ChartKind,
  EssayType,
  Topic,
  WritingTask1Prompt,
  WritingTask2Prompt,
} from '../../core/content/schemas';
import {
  buildGradingPacket,
  computeWritingTaskBand,
  getMinWordsForWriting,
  isWritingResultV2,
  MIN_GRADING_WORDS_WRITING,
  roundBandHalf,
  type ActiveErrorBossInput,
  type BuiltGradingPacket,
  type GroundTruthTableInput,
  type PreviousIssueRef,
  type Task1VisualDataInput,
  type WritingAttemptInput,
  type WritingCapOptions,
  type WritingCriteriaBands,
  type WritingLocalMetricsInput,
  type WritingResult,
} from '../../core/grading';
import type { DetectedOutputError } from '../../core/boss/engine';
import { isValidErrorBossCode } from '../../core/boss/taxonomy';
import { countIeltsWords } from '../../core/text/tokenize';
import type { EssayRecord } from '../../core/storage/db';
import type { ClicheEntry, Task1IndexEntry } from './writingLoader';

// ---------------------------------------------------------------------------
// Constants & Types
// ---------------------------------------------------------------------------

export type WritingTaskType = 'task1' | 'task2';
export type EssayMode = 'training' | 'exam';
export type EssayStage = 'select' | 'write' | 'review' | 'graded' | 'revise';
export type EssayStatus = 'draft' | 'awaiting_grade' | 'graded' | 'revised';

export const RECOMMENDED_MINUTES: Record<WritingTaskType, number> = {
  task1: 20,
  task2: 40,
};

export const STAR_TIME_TARGET_MINUTES: Record<WritingTaskType, number> = {
  task1: 15,
  task2: 35,
};

export const MAX_REVISIONS_PER_ESSAY = 3;
export const PASTE_WARNING_CHAR_THRESHOLD = 100;

export const TOPIC_LABELS_VI: Record<Topic, string> = {
  education: 'Giáo dục',
  environment: 'Môi trường',
  technology: 'Công nghệ',
  health: 'Sức khỏe',
  urban: 'Đô thị',
  work: 'Công việc',
  crime: 'An ninh & Pháp luật',
  media: 'Truyền thông',
  globalisation: 'Toàn cầu hóa',
  culture: 'Văn hóa',
  science: 'Khoa học',
  transport: 'Giao thông',
  family: 'Gia đình',
  economy: 'Kinh tế',
  tourism: 'Du lịch',
  food: 'Ẩm thực & Dinh dưỡng',
  government: 'Chính sách công',
  arts: 'Nghệ thuật',
  sport: 'Thể thao',
  animals: 'Động vật',
  history: 'Lịch sử',
  psychology: 'Tâm lý học',
  space: 'Vũ trụ',
  energy: 'Năng lượng',
  language: 'Ngôn ngữ',
};

export const ESSAY_TYPE_LABELS_VI: Record<EssayType, string> = {
  opinion: 'Nêu quan điểm',
  discussion: 'Thảo luận 2 mặt',
  adv_disadv: 'Lợi ích & Bất lợi',
  problem_solution: 'Vấn đề & Giải pháp',
  two_part: 'Câu hỏi 2 phần',
  positive_negative: 'Tích cực / Tiêu cực',
};

export const CHART_KIND_LABELS_VI: Record<ChartKind, string> = {
  bar: 'Biểu đồ cột',
  line: 'Biểu đồ đường',
  pie: 'Biểu đồ tròn',
  table: 'Bảng số liệu',
  mixed: 'Biểu đồ kết hợp',
  process: 'Quy trình',
  map: 'Bản đồ',
};

export const CLICHE_CATEGORY_LABELS_VI: Record<string, string> = {
  opener: 'Cụm mở bài mòn',
  idiom: 'Thành ngữ sáo rỗng',
  filler: 'Từ đệm rườm rà',
  exaggeration: 'Phóng đại cực đoan',
  memorised_frame: 'Khung câu học thuộc',
};

export const IDEA_SIDE_LABELS_VI: Record<string, string> = {
  for: 'Ủng hộ',
  against: 'Phản biện',
  neutral: 'Trung lập',
  cause: 'Nguyên nhân',
  solution: 'Giải pháp',
};

export const KEY_FEATURE_KIND_LABELS_VI: Record<string, string> = {
  overall_trend: 'Xu hướng chung',
  highest: 'Mức cao nhất',
  lowest: 'Mức thấp nhất',
  change: 'Biến động chính',
  comparison: 'So sánh nổi bật',
  grouping: 'Nhóm dữ liệu',
  stage: 'Giai đoạn chính',
};

export function formatTopicVi(topic: string): string {
  return TOPIC_LABELS_VI[topic as Topic] ?? topic;
}

export function formatPromptCodeVi(taskType: WritingTaskType, promptId: string): string {
  const numMatch = promptId.match(/(\d+)$/);
  const num = numMatch ? String(Number(numMatch[1])).padStart(2, '0') : '';
  if (taskType === 'task1') {
    return num ? `Biểu đồ ${num}` : 'Đề Task 1';
  }
  return num ? `Đề luận ${num}` : 'Đề Task 2';
}

export interface WritingMiniGoal {
  id: 'no_cliche' | 'academic_collocations' | 'word_time_target';
  labelVi: string;
  detailVi: string;
  achieved: boolean;
  progressText: string;
}

export interface WritingMiniGoalsSummary {
  goals: [WritingMiniGoal, WritingMiniGoal, WritingMiniGoal];
  starsEarned: number;
  matchedAcademicPhrases: string[];
  targetAcademicPhrases: string[];
}

export interface WordCountEvaluation {
  wordCount: number;
  minWords: number;
  minGradingWords: number;
  meetsMinimum: boolean;
  canGrade: boolean;
  deficit: number;
  status: 'too_short' | 'under_min' | 'ok';
}

export interface TimerWarningEvaluation {
  recommendedSec: number;
  elapsedSec: number;
  remainingSec: number;
  isOvertime: boolean;
  warningLevel: 'normal' | 'five_min' | 'one_min' | 'overtime';
  messageVi: string | null;
}

export interface ClicheMatch {
  id: string;
  phrase: string;
  matchedText: string;
  category: string;
  severity: 'high' | 'medium' | 'low';
  betterAlternatives: string[];
  whyAvoidVi: string;
  count: number;
  firstIndex: number;
}

export interface PasteDetectionResult {
  isSuspiciousPaste: boolean;
  charCount: number;
  warningVi: string | null;
}

export interface SelfCheckItem {
  id: string;
  labelVi: string;
  detailEn?: string;
  autoChecked?: boolean;
  autoPassed?: boolean;
  mustMention?: boolean;
}

export interface CriterionDelta {
  criterion: 'TR_TA' | 'CC' | 'LR' | 'GRA';
  v1: number;
  v2: number;
  delta: number;
}

export interface RevisionComparison {
  overallV1: number;
  overallV2: number;
  overallDelta: number;
  criteriaDeltas: Record<'TR_TA' | 'CC' | 'LR' | 'GRA', CriterionDelta>;
  improvedCount: number;
  improvedLabels: string[];
  winMessageVi: string;
}

export interface EssayXpInput {
  meetsMinimum: boolean;
  checklistCompleted: boolean;
  claudeGraded: boolean;
  improvedRevisionsCount: number;
  mode: EssayMode;
  onTime: boolean;
  pasted: boolean;
  /** True khi viết lại đề đã làm trước đó -> 0 XP (PP-C5). */
  isRetry?: boolean;
}

export interface EssayXpBreakdown {
  submitXp: number;
  checklistXp: number;
  gradeXp: number;
  revisionXp: number;
  examBonusXp: number;
  totalXp: number;
}

export interface BiasCalibrationSummary {
  sampleCount: number;
  canShowStats: boolean;
  shouldSuggestOffset: boolean;
  /** Mean(officialBand - claudeBand) */
  meanDiff: number;
  /** Nearest 0.5 step suggested offset when sampleCount >= 5 and |meanDiff| >= 0.5 */
  suggestedOffset: number;
  task1Count: number;
  task2Count: number;
  directionVi: string;
}

export interface EssayLifecycleState {
  stage: EssayStage;
  status: EssayStatus;
  revisionNumber: number;
  canReviseAgain: boolean;
}

// ---------------------------------------------------------------------------
// Word Count & Timer Logic
// ---------------------------------------------------------------------------

export function countWords(text: string): number {
  return countIeltsWords(text);
}

export function getMinWords(taskType: WritingTaskType): number {
  return getMinWordsForWriting(taskType);
}

export function getRecommendedMinutes(taskType: WritingTaskType): number {
  return RECOMMENDED_MINUTES[taskType];
}

export function getRecommendedSeconds(taskType: WritingTaskType): number {
  return RECOMMENDED_MINUTES[taskType] * 60;
}

export function evaluateWordCount(
  taskType: WritingTaskType,
  text: string,
): WordCountEvaluation {
  const wordCount = countWords(text);
  const minWords = getMinWords(taskType);
  const meetsMinimum = wordCount >= minWords;
  const canGrade = wordCount >= MIN_GRADING_WORDS_WRITING;
  const deficit = Math.max(0, minWords - wordCount);
  const status: WordCountEvaluation['status'] = !canGrade
    ? 'too_short'
    : !meetsMinimum
      ? 'under_min'
      : 'ok';

  return {
    wordCount,
    minWords,
    minGradingWords: MIN_GRADING_WORDS_WRITING,
    meetsMinimum,
    canGrade,
    deficit,
    status,
  };
}

export function evaluateTimerWarning(
  taskType: WritingTaskType,
  elapsedSec: number,
  mode: EssayMode,
): TimerWarningEvaluation {
  const recommendedSec = getRecommendedSeconds(taskType);
  const clampedElapsed = Math.max(0, Math.floor(elapsedSec));
  const remainingSec = recommendedSec - clampedElapsed;
  const isOvertime = remainingSec <= 0;

  let warningLevel: TimerWarningEvaluation['warningLevel'] = 'normal';
  let messageVi: string | null = null;

  if (isOvertime) {
    warningLevel = 'overtime';
    messageVi =
      mode === 'exam'
        ? 'Hết thời gian chuẩn của bài thi!'
        : `Đã vượt mốc khuyến nghị ${RECOMMENDED_MINUTES[taskType]} phút.`;
  } else if (remainingSec <= 60) {
    warningLevel = 'one_min';
    messageVi = 'Còn dưới 1 phút — kiểm tra nhanh lỗi chính tả và câu kết.';
  } else if (remainingSec <= 300) {
    warningLevel = 'five_min';
    messageVi = 'Còn 5 phút — chuẩn bị hoàn thiện kết bài và rà lỗi.';
  }

  return {
    recommendedSec,
    elapsedSec: clampedElapsed,
    remainingSec,
    isOvertime,
    warningLevel,
    messageVi,
  };
}

export function formatClock(totalSeconds: number): string {
  const abs = Math.max(0, Math.floor(Math.abs(totalSeconds)));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  const prefix = totalSeconds < 0 ? '-' : '';
  return `${prefix}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Cliché Real-Time Scanner
// ---------------------------------------------------------------------------

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhraseRegex(phrase: string): RegExp {
  const escaped = escapeRegex(phrase.trim()).replace(/\s+/g, '\\s+');
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'gi');
}

export function scanCliches(
  text: string,
  cliches: readonly ClicheEntry[],
): ClicheMatch[] {
  if (!text.trim() || cliches.length === 0) return [];

  const matches: ClicheMatch[] = [];

  for (const entry of cliches) {
    const candidates = [entry.phrase, ...(entry.variants ?? [])]
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Check longer variants first so we capture the most specific match
    candidates.sort((a, b) => b.length - a.length);

    let totalCount = 0;
    let firstIndex = Number.POSITIVE_INFINITY;
    let firstMatchedText = '';
    const matchedSpans: Array<[number, number]> = [];

    for (const candidate of candidates) {
      const regex = buildPhraseRegex(candidate);
      let m: RegExpExecArray | null;
      while ((m = regex.exec(text)) !== null) {
        const start = m.index;
        const end = start + m[0].length;
        const overlaps = matchedSpans.some(
          ([s, e]) => start < e && end > s,
        );
        if (!overlaps) {
          matchedSpans.push([start, end]);
          totalCount += 1;
          if (start < firstIndex) {
            firstIndex = start;
            firstMatchedText = m[0];
          }
        }
      }
    }

    if (totalCount > 0) {
      matches.push({
        id: entry.id,
        phrase: entry.phrase,
        matchedText: firstMatchedText,
        category: entry.category,
        severity: entry.severity,
        betterAlternatives: [...entry.betterAlternatives],
        whyAvoidVi: entry.whyAvoidVi,
        count: totalCount,
        firstIndex,
      });
    }
  }

  const severityOrder: Record<'high' | 'medium' | 'low', number> = {
    high: 0,
    medium: 1,
    low: 2,
  };

  return matches.sort(
    (a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      a.firstIndex - b.firstIndex,
  );
}

// ---------------------------------------------------------------------------
// Paste Detection (W1 §11)
// ---------------------------------------------------------------------------

export function detectPasteEvent(pastedText: string): PasteDetectionResult {
  const charCount = pastedText.length;
  if (charCount > PASTE_WARNING_CHAR_THRESHOLD) {
    return {
      isSuspiciousPaste: true,
      charCount,
      warningVi:
        'Bài dán vào (> 100 ký tự) sẽ không phản ánh đúng khả năng viết và không được tính vào ước lượng band.',
    };
  }
  return {
    isSuspiciousPaste: false,
    charCount,
    warningVi: null,
  };
}

// ---------------------------------------------------------------------------
// Self-Check Checklist Builder (W1 §4.2)
// ---------------------------------------------------------------------------

export function buildTask2Checklist(
  prompt: WritingTask2Prompt,
  text: string,
  clicheMatches: readonly ClicheMatch[],
): SelfCheckItem[] {
  const wc = evaluateWordCount('task2', text);
  const partsPreview = prompt.partsToAddress.join(' · ');

  return [
    {
      id: 't2_position',
      labelVi: 'Quan điểm (position) nêu rõ ngay ở mở bài và xuyên suốt bài viết',
    },
    {
      id: 't2_parts',
      labelVi: `Trả lời đầy đủ mọi vế của đề (${prompt.partsToAddress.length} phần)`,
      detailEn: partsPreview,
    },
    {
      id: 't2_body',
      labelVi: 'Mỗi đoạn thân bài có 1 ý chính rõ ràng, được giải thích và có ví dụ/hệ quả cụ thể',
    },
    {
      id: 't2_conclusion',
      labelVi: 'Có đoạn kết luận tổng hợp lại lập trường, không đưa ý mới',
    },
    {
      id: 't2_wordcount',
      labelVi: `Đạt tối thiểu 250 từ (hiện tại: ${wc.wordCount} từ)`,
      autoChecked: true,
      autoPassed: wc.meetsMinimum,
    },
    {
      id: 't2_cliches',
      labelVi:
        clicheMatches.length === 0
          ? 'Không dùng cụm sáo rỗng (cliché)'
          : `Phát hiện ${clicheMatches.length} cụm sáo rỗng — nên thay bằng diễn đạt học thuật`,
      autoChecked: true,
      autoPassed: clicheMatches.length === 0,
    },
  ];
}

export function buildTask1Checklist(
  prompt: WritingTask1Prompt,
  text: string,
  clicheMatches: readonly ClicheMatch[],
): SelfCheckItem[] {
  const wc = evaluateWordCount('task1', text);

  const items: SelfCheckItem[] = [
    {
      id: 't1_overview',
      labelVi: 'Có đoạn Overview rõ ràng nêu xu hướng / điểm nổi bật chung (không nhồi số liệu chi tiết)',
    },
    ...prompt.keyFeatures.map((kf) => ({
      id: `t1_kf_${kf.id}`,
      labelVi: kf.mustMention
        ? `Đã nêu điểm chính bắt buộc (${KEY_FEATURE_KIND_LABELS_VI[kf.kind] ?? kf.kind})`
        : `Đã nêu điểm bổ trợ (${KEY_FEATURE_KIND_LABELS_VI[kf.kind] ?? kf.kind})`,
      detailEn: kf.textEn,
      mustMention: kf.mustMention,
    })),
    {
      id: 't1_wordcount',
      labelVi: `Đạt tối thiểu 150 từ (hiện tại: ${wc.wordCount} từ)`,
      autoChecked: true,
      autoPassed: wc.meetsMinimum,
    },
    {
      id: 't1_cliches',
      labelVi:
        clicheMatches.length === 0
          ? 'Không dùng cụm sáo rỗng (cliché)'
          : `Phát hiện ${clicheMatches.length} cụm sáo rỗng`,
      autoChecked: true,
      autoPassed: clicheMatches.length === 0,
    },
  ];

  return items;
}

// ---------------------------------------------------------------------------
// Lifecycle & Revision Logic
// ---------------------------------------------------------------------------

export function canReviseEssay(revisionNumber: number): boolean {
  return revisionNumber < MAX_REVISIONS_PER_ESSAY;
}

export function createInitialLifecycle(): EssayLifecycleState {
  return {
    stage: 'select',
    status: 'draft',
    revisionNumber: 0,
    canReviseAgain: true,
  };
}

export function advanceLifecycle(
  current: EssayLifecycleState,
  event:
    | 'start_writing'
    | 'submit_draft'
    | 'grade_received'
    | 'start_revision'
    | 'submit_revision'
    | 'reset',
): EssayLifecycleState {
  switch (event) {
    case 'start_writing':
      return {
        stage: 'write',
        status: 'draft',
        revisionNumber: 0,
        canReviseAgain: true,
      };
    case 'submit_draft':
      return {
        ...current,
        stage: 'review',
        status: 'awaiting_grade',
      };
    case 'grade_received':
      return {
        ...current,
        stage: 'graded',
        status: current.revisionNumber > 0 ? 'revised' : 'graded',
        canReviseAgain: canReviseEssay(current.revisionNumber),
      };
    case 'start_revision': {
      if (!canReviseEssay(current.revisionNumber)) {
        return current;
      }
      return {
        stage: 'revise',
        status: 'draft',
        revisionNumber: current.revisionNumber + 1,
        canReviseAgain: canReviseEssay(current.revisionNumber + 1),
      };
    }
    case 'submit_revision':
      return {
        ...current,
        stage: 'review',
        status: 'awaiting_grade',
      };
    case 'reset':
      return createInitialLifecycle();
  }
}

export function extractPreviousIssues(result: WritingResult): PreviousIssueRef[] {
  const keys: Array<'TR_TA' | 'CC' | 'LR' | 'GRA'> = ['TR_TA', 'CC', 'LR', 'GRA'];
  const out: PreviousIssueRef[] = [];
  for (const key of keys) {
    for (const iss of result.criteria[key].issues) {
      out.push({
        criterion: key,
        quote: iss.quote,
        problemVi: iss.problemVi,
        fix: iss.fix,
      });
    }
  }
  return out;
}

export function compareRevisionBands(
  v1: WritingCriteriaBands,
  v2: WritingCriteriaBands,
  taskType: WritingTaskType = 'task2',
  v1CapOptions?: WritingCapOptions,
  v2CapOptions?: WritingCapOptions,
): RevisionComparison {
  const keys: Array<'TR_TA' | 'CC' | 'LR' | 'GRA'> = ['TR_TA', 'CC', 'LR', 'GRA'];
  const labelMap: Record<'TR_TA' | 'CC' | 'LR' | 'GRA', string> = {
    TR_TA: taskType === 'task1' ? 'TA' : 'TR',
    CC: 'CC',
    LR: 'LR',
    GRA: 'GRA',
  };

  const criteriaDeltas = {} as Record<'TR_TA' | 'CC' | 'LR' | 'GRA', CriterionDelta>;
  const improvedLabels: string[] = [];

  for (const key of keys) {
    const delta = Number((v2[key] - v1[key]).toFixed(1));
    criteriaDeltas[key] = {
      criterion: key,
      v1: v1[key],
      v2: v2[key],
      delta,
    };
    if (delta > 0) {
      improvedLabels.push(`${labelMap[key]} ${v1[key].toFixed(1)} → ${v2[key].toFixed(1)}`);
    }
  }

  const overallV1 = computeWritingTaskBand(v1, v1CapOptions).overallBand;
  const overallV2 = computeWritingTaskBand(v2, v2CapOptions).overallBand;
  const overallDelta = Number((overallV2 - overallV1).toFixed(1));

  const winMessageVi =
    improvedLabels.length > 0
      ? `Sau sửa: ${improvedLabels.join(', ')}.`
      : overallDelta === 0
        ? 'Điểm giữ ổn định — xem lại các issue còn sót để đẩy band ở lần sau.'
        : 'Điểm giảm nhẹ ở bản sửa — đối chiếu lại với bản 1 để giữ đoạn mạnh.';

  return {
    overallV1,
    overallV2,
    overallDelta,
    criteriaDeltas,
    improvedCount: improvedLabels.length,
    improvedLabels,
    winMessageVi,
  };
}

// ---------------------------------------------------------------------------
// 3 Mini-Goals & 3 Stars Evaluator (01-GAME.md §6.3)
// ---------------------------------------------------------------------------

const CURATED_TASK2_ACADEMIC_PHRASES: readonly string[] = [
  'while i agree',
  'i contend',
  'in contemporary society',
  'transferable',
  'digital literacy',
  'socio-economic',
  'by contrast',
  'furthermore',
  'nevertheless',
  'consequently',
  'on the other hand',
  'in conclusion',
  'mitigate',
  'substantial',
  'notable',
  'significant',
  'fundamental',
  'compulsory',
  'elective',
  'analytical',
  'disparities',
  'sustainable',
  'long-term',
  'curriculum',
  'problem-solving',
  'crowding out',
  'foundational',
  'civic',
  'accountability',
  'measurable',
];

const CURATED_TASK1_ACADEMIC_PHRASES: readonly string[] = [
  'overall,',
  'in general,',
  'accounted for',
  'by contrast',
  'whereas',
  'remained',
  'experienced a',
  'surpassed',
  'more than doubled',
  'rose steadily',
  'declined',
  'gradually',
  'substantially',
  'markedly',
  'respectively',
  'proportion of',
  'outpaced',
  'peaked at',
  'fluctuated',
  'lagged behind',
  'well ahead',
  'wide gap',
  'the highest',
  'the lowest',
  'expanded',
  'trailed behind',
];

/**
 * Chuyển ID dạng `col:literacy_digital_literacy` thành cụm tiếng Anh đọc được (`digital literacy`).
 */
export function parseCollocationIdToPhrase(collocationId: string): string {
  const withoutPrefix = collocationId.replace(/^col:/, '');
  const sepIdx = withoutPrefix.indexOf('_');
  const raw = sepIdx >= 0 ? withoutPrefix.slice(sepIdx + 1) : withoutPrefix;
  return raw.replace(/_/g, ' ').trim();
}

export function extractAcademicTargetPhrases(params: {
  taskType: WritingTaskType;
  task1Prompt?: WritingTask1Prompt | null;
  task2Prompt?: WritingTask2Prompt | null;
  practicedPhrases?: readonly string[];
}): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (phrase: string) => {
    const cleaned = phrase.trim();
    const key = cleaned.toLowerCase();
    if (cleaned.length < 3 || seen.has(key)) return;
    seen.add(key);
    out.push(cleaned);
  };

  if (params.taskType === 'task2' && params.task2Prompt) {
    for (const id of params.task2Prompt.usefulCollocationIds) {
      push(parseCollocationIdToPhrase(id));
    }
  } else if (params.taskType === 'task1' && params.task1Prompt) {
    for (const kp of params.task1Prompt.overviewKeyPhrases ?? []) {
      push(kp);
    }
  }

  for (const practiced of params.practicedPhrases ?? []) {
    push(practiced);
  }

  return out;
}

/**
 * Đánh giá 3 mục tiêu nhỏ trong bài viết W1 (01-GAME.md §6.3):
 * 1) "0 cụm sáo rỗng" (khi đã viết ≥ 10 từ)
 * 2) "≥ 3 cụm từ học thuật đã rèn" (ưu tiên cụm gợi ý của đề + cụm đã lưu + vốn học thuật chuẩn)
 * 3) "Đủ 250 từ trước 35 phút" (Task 2) / "Đủ 150 từ trước 15 phút" (Task 1)
 */
export function evaluateWritingMiniGoals(params: {
  taskType: WritingTaskType;
  essayText: string;
  elapsedSec: number;
  clicheMatches: readonly ClicheMatch[];
  targetAcademicPhrases?: readonly string[];
}): WritingMiniGoalsSummary {
  const wc = evaluateWordCount(params.taskType, params.essayText);
  const targetMin = STAR_TIME_TARGET_MINUTES[params.taskType];
  const targetSec = targetMin * 60;
  const targetWords = wc.minWords;

  const targetPhrases = (params.targetAcademicPhrases ?? []).filter((p) => p.trim().length >= 3);
  const curatedPool =
    params.taskType === 'task1' ? CURATED_TASK1_ACADEMIC_PHRASES : CURATED_TASK2_ACADEMIC_PHRASES;

  const candidatePool: string[] = [];
  const seenCand = new Set<string>();
  for (const p of [...targetPhrases, ...curatedPool]) {
    const norm = p.trim().toLowerCase();
    if (!norm || seenCand.has(norm)) continue;
    seenCand.add(norm);
    candidatePool.push(p.trim());
  }

  const matchedAcademicPhrases: string[] = [];
  if (params.essayText.trim().length > 0) {
    for (const phrase of candidatePool) {
      const regex = buildPhraseRegex(phrase.replace(/,+$/, ''));
      if (regex.test(params.essayText)) {
        matchedAcademicPhrases.push(phrase);
      }
    }
  }

  const goalNoCliche: WritingMiniGoal = {
    id: 'no_cliche',
    labelVi: '0 cụm sáo rỗng',
    detailVi:
      wc.wordCount < 10
        ? 'Viết ít nhất 10 từ để bắt đầu kiểm tra.'
        : params.clicheMatches.length === 0
          ? 'Bài viết sạch hoàn toàn cụm sáo rỗng.'
          : `Đang có ${params.clicheMatches.length} cụm sáo rỗng cần thay.`,
    achieved: wc.wordCount >= 10 && params.clicheMatches.length === 0,
    progressText:
      wc.wordCount < 10
        ? 'Chờ gõ'
        : params.clicheMatches.length === 0
          ? '0 cụm'
          : `${params.clicheMatches.length} cụm`,
  };

  const goalAcademic: WritingMiniGoal = {
    id: 'academic_collocations',
    labelVi: '≥ 3 cụm từ học thuật đã rèn',
    detailVi:
      matchedAcademicPhrases.length > 0
        ? `Đã dùng: ${matchedAcademicPhrases.slice(0, 4).join(', ')}`
        : 'Gợi ý: lồng cụm học thuật của đề vào mở bài và thân bài.',
    achieved: matchedAcademicPhrases.length >= 3,
    progressText: `${Math.min(matchedAcademicPhrases.length, 3)}/3 cụm`,
  };

  const goalWordTime: WritingMiniGoal = {
    id: 'word_time_target',
    labelVi: `Đủ ${targetWords} từ trước ${targetMin} phút`,
    detailVi:
      params.elapsedSec <= targetSec
        ? `Hiện tại ${wc.wordCount}/${targetWords} từ · còn ${formatClock(targetSec - params.elapsedSec)} trước mốc sao.`
        : `Đã qua mốc ${targetMin} phút (${formatClock(params.elapsedSec)}).`,
    achieved: wc.wordCount >= targetWords && params.elapsedSec <= targetSec,
    progressText: `${wc.wordCount}/${targetWords} từ`,
  };

  const goals: [WritingMiniGoal, WritingMiniGoal, WritingMiniGoal] = [
    goalNoCliche,
    goalAcademic,
    goalWordTime,
  ];
  const starsEarned = goals.filter((g) => g.achieved).length;

  return {
    goals,
    starsEarned,
    matchedAcademicPhrases,
    targetAcademicPhrases: targetPhrases,
  };
}

// ---------------------------------------------------------------------------
// XP Computation (01-GAME.md §5 & SR-24 & PP-C5)
// ---------------------------------------------------------------------------

export function computeEssayXp(input: EssayXpInput): EssayXpBreakdown {
  // SR-24 (Exam mode: 0 XP), PP-C5 (retry: 0 XP), bài dán (>100 ký tự): 0 XP
  if (input.mode === 'exam' || input.isRetry || input.pasted) {
    return {
      submitXp: 0,
      checklistXp: 0,
      gradeXp: 0,
      revisionXp: 0,
      examBonusXp: 0,
      totalXp: 0,
    };
  }

  // 01-GAME.md §5: nộp bài đủ từ & đủ thời gian không paste = +50 XP
  const submitXp = input.meetsMinimum
    ? input.onTime
      ? 50
      : 25
    : input.onTime
      ? 20
      : 10;
  const checklistXp = input.checklistCompleted ? 10 : 0;
  // Chấm Claude bản 1 +20 XP (bản sửa không cộng lặp XP chấm ở W1EssayLab)
  const gradeXp = input.claudeGraded ? 20 : 0;
  const revisionXp = Math.max(0, input.improvedRevisionsCount) * 30;
  const examBonusXp = 0;

  return {
    submitXp,
    checklistXp,
    gradeXp,
    revisionXp,
    examBonusXp,
    totalXp: submitXp + checklistXp + gradeXp + revisionXp + examBonusXp,
  };
}

// ---------------------------------------------------------------------------
// Bias Offset Calibration (docs/07 §6)
// ---------------------------------------------------------------------------

export function computeBiasCalibration(
  essays: readonly EssayRecord[],
): BiasCalibrationSummary {
  const paired = essays.filter(
    (e) =>
      e.claudeResult !== undefined &&
      typeof e.officialBand === 'number' &&
      Number.isFinite(e.officialBand),
  );

  const sampleCount = paired.length;
  let task1Count = 0;
  let task2Count = 0;

  let diffSum = 0;
  for (const e of paired) {
    if (e.taskType === 'task1') task1Count += 1;
    else task2Count += 1;
    diffSum += (e.officialBand as number) - (e.claudeResult?.overallBand ?? 0);
  }

  const meanDiff = sampleCount > 0 ? Number((diffSum / sampleCount).toFixed(2)) : 0;
  const canShowStats = sampleCount >= 3;
  const shouldSuggestOffset = sampleCount >= 5 && Math.abs(meanDiff) >= 0.5;
  const suggestedOffset = shouldSuggestOffset
    ? Math.round(meanDiff * 2) / 2
    : 0;

  let directionVi = 'Chưa đủ dữ liệu đối chiếu (cần tối thiểu 3 bài có điểm thật).';
  if (canShowStats) {
    if (Math.abs(meanDiff) < 0.25) {
      directionVi = 'Claude chấm khá sát điểm thật (lệch < 0.25 band).';
    } else if (meanDiff > 0) {
      directionVi = `Claude đang chấm chặt hơn điểm thật trung bình ${meanDiff.toFixed(2)} band.`;
    } else {
      directionVi = `Claude đang chấm thoáng hơn điểm thật trung bình ${Math.abs(meanDiff).toFixed(2)} band.`;
    }
  }

  return {
    sampleCount,
    canShowStats,
    shouldSuggestOffset,
    meanDiff,
    suggestedOffset,
    task1Count,
    task2Count,
    directionVi,
  };
}

export function applyBiasOffsetToBand(rawBand: number, biasOffset: number): number {
  return roundBandHalf(rawBand + biasOffset);
}

// ---------------------------------------------------------------------------
// Grading Packet Builder Adapter
// ---------------------------------------------------------------------------

export function toTask1VisualDataInput(prompt: WritingTask1Prompt): Task1VisualDataInput {
  const visual: Task1VisualDataInput = {};
  if (prompt.chart) {
    visual.chart = {
      title: prompt.chart.title,
      unit: prompt.chart.unit,
      categories: prompt.chart.categories,
      series: prompt.chart.series,
    };
  }
  if (prompt.table) {
    visual.table = {
      title: prompt.table.title,
      columns: prompt.table.columns,
      rows: prompt.table.rows,
    };
  }
  if (prompt.process) {
    visual.process = {
      title: prompt.process.title,
      steps: prompt.process.steps.map((s) => ({ id: s.id, label: s.label })),
      edges: prompt.process.edges,
      cyclic: prompt.process.cyclic,
    };
  }
  if (prompt.maps) {
    visual.maps = {
      before: {
        year: prompt.maps.before.year,
        landmarks: prompt.maps.before.shapes
          .filter((s) => Boolean(s.label))
          .map((s) => ({ label: s.label as string })),
      },
      after: {
        year: prompt.maps.after.year,
        landmarks: prompt.maps.after.shapes
          .filter((s) => Boolean(s.label))
          .map((s) => ({ label: s.label as string })),
      },
    };
  }
  return visual;
}

const V1_TAG_TO_BOSS_CODE: Record<string, string> = {
  article: 'ART-MISSING-SG',
  plural: 'MORPH-PLURAL-IRREG',
  sva: 'SVA-PREPOSITION-TRAP',
  tense: 'TENSE-PAST-NARRATIVE',
  preposition: 'PREP-DEPEND-ON',
  word_form: 'MORPH-SUFFIX-DERIV',
  run_on: 'SYN-COMMA-SPLICE',
  fragment: 'SYN-FRAGMENT-SUBORD',
  l1_collocation: 'COL-MAKE-DO',
};

/**
 * Extract canonical Error Boss detections from either a `w-2.0` or `w-1.0` grading result
 * so `recordRealOutputInDb` can spawn, heal, or advance clean streaks toward defeat (`INV-PED-05`).
 */
export function extractBossErrorsFromGradingResult(
  result: WritingResult,
): DetectedOutputError[] {
  const detected: DetectedOutputError[] = [];
  const countedCodes = new Set<string>();

  if (isWritingResultV2(result)) {
    for (const rec of result.bossRecurrence ?? []) {
      if (!rec.recurred || !isValidErrorBossCode(rec.code)) continue;
      countedCodes.add(rec.code);
      const count = Math.max(1, rec.count);
      for (let i = 0; i < count; i++) {
        detected.push({ code: rec.code, quote: rec.quotes[i] ?? rec.quotes[0] });
      }
    }

    const criteriaList = [
      result.criteria.TR_TA,
      result.criteria.CC,
      result.criteria.LR,
      result.criteria.GRA,
    ];
    for (const crit of criteriaList) {
      for (const issue of crit.issues) {
        if (isValidErrorBossCode(issue.errorCode) && !countedCodes.has(issue.errorCode)) {
          detected.push({ code: issue.errorCode, quote: issue.quote });
        }
      }
    }
    return detected;
  }

  // Backward-compatible mapping for v1 grading results
  const v1Criteria = [
    result.criteria.TR_TA,
    result.criteria.CC,
    result.criteria.LR,
    result.criteria.GRA,
  ];
  for (const crit of v1Criteria) {
    for (const issue of crit.issues) {
      const mapped = V1_TAG_TO_BOSS_CODE[issue.errorTag];
      if (mapped && isValidErrorBossCode(mapped)) {
        detected.push({ code: mapped, quote: issue.quote });
      }
    }
  }
  return detected;
}

export function buildTask1GroundTruthTable(
  prompt: WritingTask1Prompt | null | undefined,
): GroundTruthTableInput | undefined {
  if (!prompt) return undefined;
  if (prompt.table && prompt.table.columns.length > 0 && prompt.table.rows.length > 0) {
    return {
      title: prompt.table.title,
      columns: [...prompt.table.columns],
      rows: prompt.table.rows.map((r) => [...r]),
    };
  }
  if (prompt.chart && prompt.chart.categories.length > 0 && prompt.chart.series.length > 0) {
    const columns = [prompt.chart.xLabel || 'Category', ...prompt.chart.series.map((s) => s.name)];
    const rows = prompt.chart.categories.map((cat, idx) => [
      cat,
      ...prompt.chart!.series.map((s) => s.values[idx] ?? 0),
    ]);
    return {
      title: prompt.chart.title,
      unit: prompt.chart.unit,
      columns,
      rows,
    };
  }
  return undefined;
}

export function createWritingPacketInput(params: {
  attemptId: string;
  taskType: WritingTaskType;
  mode: EssayMode;
  essayText: string;
  durationSec: number;
  task1Prompt?: WritingTask1Prompt | null;
  task2Prompt?: WritingTask2Prompt | null;
  previousIssues?: PreviousIssueRef[];
  revisionNumber?: number;
  currentBand?: number;
  targetBand?: number;
  activeErrorBosses?: ActiveErrorBossInput[];
  localMetrics?: WritingLocalMetricsInput;
  groundTruthTable?: GroundTruthTableInput | string;
}): WritingAttemptInput {
  const base: WritingAttemptInput = {
    attemptId: params.attemptId,
    kind: params.taskType,
    mode: params.mode,
    promptText:
      params.taskType === 'task1'
        ? (params.task1Prompt?.prompt ?? '')
        : (params.task2Prompt?.prompt ?? ''),
    essayText: params.essayText,
    durationSec: params.durationSec,
    wordCount: countWords(params.essayText),
    learnerContext:
      params.currentBand !== undefined || params.targetBand !== undefined
        ? {
            currentBand: params.currentBand,
            targetBand: params.targetBand,
          }
        : undefined,
    previousIssues:
      params.previousIssues && params.previousIssues.length > 0
        ? params.previousIssues
        : undefined,
    revisionNumber:
      params.revisionNumber && params.revisionNumber > 0
        ? params.revisionNumber
        : undefined,
    activeErrorBosses:
      params.activeErrorBosses && params.activeErrorBosses.length > 0
        ? params.activeErrorBosses.slice(0, 3)
        : undefined,
    localMetrics: params.localMetrics,
    numberSentences: true,
  };

  if (params.taskType === 'task1' && params.task1Prompt) {
    base.task1Visual = toTask1VisualDataInput(params.task1Prompt);
    base.groundTruthTable = params.groundTruthTable ?? buildTask1GroundTruthTable(params.task1Prompt);
    base.keyFeatures = params.task1Prompt.keyFeatures.map((kf) => ({
      id: kf.id,
      kind: kf.kind,
      textEn: kf.textEn,
      mustMention: kf.mustMention,
    }));
  }

  if (params.taskType === 'task2' && params.task2Prompt) {
    base.partsToAddress = [...params.task2Prompt.partsToAddress];
  }

  return base;
}

export function buildEssayGradingPacket(input: WritingAttemptInput): BuiltGradingPacket {
  return buildGradingPacket(input);
}

// ---------------------------------------------------------------------------
// Prompt Filtering & Suggestion
// ---------------------------------------------------------------------------

export function filterTask2Prompts(
  prompts: readonly WritingTask2Prompt[],
  filter: { essayType?: EssayType | 'all'; topic?: Topic | 'all'; search?: string } = {},
): WritingTask2Prompt[] {
  const q = (filter.search ?? '').trim().toLowerCase();
  return prompts.filter((p) => {
    if (filter.essayType && filter.essayType !== 'all' && p.essayType !== filter.essayType) {
      return false;
    }
    if (filter.topic && filter.topic !== 'all' && p.topic !== filter.topic) {
      return false;
    }
    if (q && !p.prompt.toLowerCase().includes(q) && !p.id.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
}

export function filterTask1Entries(
  entries: readonly Task1IndexEntry[],
  filter: { kind?: ChartKind | 'all'; topic?: Topic | 'all'; search?: string } = {},
): Task1IndexEntry[] {
  const q = (filter.search ?? '').trim().toLowerCase();
  return entries.filter((e) => {
    if (filter.kind && filter.kind !== 'all' && e.kind !== filter.kind) {
      return false;
    }
    if (filter.topic && filter.topic !== 'all' && e.topic !== filter.topic) {
      return false;
    }
    if (
      q &&
      !e.title.toLowerCase().includes(q) &&
      !e.promptPreview.toLowerCase().includes(q) &&
      !e.id.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}

export function pickSuggestedTask2(
  prompts: readonly WritingTask2Prompt[],
  completedPromptIds: ReadonlySet<string>,
  level = 1,
): WritingTask2Prompt | undefined {
  if (prompts.length === 0) return undefined;
  const unwritten = prompts.filter((p) => !completedPromptIds.has(p.id));
  const pool = unwritten.length > 0 ? unwritten : [...prompts];
  const targetDiff = Math.min(10, Math.max(1, level));
  return [...pool].sort(
    (a, b) => Math.abs(a.difficulty - targetDiff) - Math.abs(b.difficulty - targetDiff),
  )[0];
}
