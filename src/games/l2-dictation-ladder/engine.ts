import { formatBandLabel } from '../../core/adaptive/sessionLevel';
import { alignTranscript, detectEndingError, type AlignedToken, type AlignTokenStatus } from '../../core/text/align';
import { normalizeTypography, slugifyWord } from '../../core/text/normalize';
import { canonicalizeSpelling } from '../../core/text/spellingVariants';
import type { DictationItem } from '../../core/content/schemas';
import { awardMasteryXp, type MasteryXpAwardResult } from '../../core/gamification/xp';
import {
  createNewCard,
  makeCardId,
  Rating,
  scheduleCard,
  type Grade,
  type SRSCard,
} from '../../core/srs/fsrsAdapter';
import type { AttemptItem, ReviewRecord } from '../../core/storage/db';
import type { ProgressPayload, SessionSavePayload } from '../../core/storage/repos/attemptRepo';
import type { UserItemInput } from '../../core/storage/repos/userItemRepo';

export const L2_SESSION_LENGTH = 10;
export const L2_MIN_LEVEL = 1;
export const L2_MAX_LEVEL = 10;
export const L2_SLOW_PLAY_PENALTY = 0.3;
export const L2_PERFECT_BONUS_XP = 5;
export const L2_BASE_CORRECT_XP = 15;
export const L2_COMBO_MAX_MULTIPLIER = 2;
export const L2_SPEED_TIERS = [0.85, 1, 1.15, 1.25] as const;
export type L2SpeedRate = (typeof L2_SPEED_TIERS)[number];
export const L2_TIER_UP_STREAK = 3;
export const L2_PROMOTION_THRESHOLD_COUNT = 8;
export const L2_PROMOTION_SCORE_THRESHOLD = 0.9;
export const L2_SRS_CREATE_THRESHOLD = 0.7;
export const L2_SPELLING_CARD_THRESHOLD = 2;
/** G4 (01-GAME.md): phiên ôn câu sai tối đa 5 câu, 0 XP, 0 FSRS. */
export const L2_RETRY_MAX_ITEMS = 5;

export function getInitialSpeedTierIndex(level: number): number {
  const lvl = clampL2Level(level);
  if (lvl <= 2) return 0; // 0.85×
  if (lvl <= 6) return 1; // 1.0×
  if (lvl <= 8) return 2; // 1.15×
  return 3; // 1.25×
}

/**
 * Kinh tế XP thống nhất (01-GAME.md §5): piecewise tuyến tính:
 * combo 1→5: ×1.0 → ×1.5 (+0.125/bậc); combo 5→10: ×1.5 → ×2.0 (+0.1/bậc); trần ×2.
 */
export function computeL2ComboMultiplier(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 1) return 1;
  const c = Math.floor(combo);
  if (c <= 5) {
    return Number((1 + (c - 1) * 0.125).toFixed(3));
  }
  return Math.min(L2_COMBO_MAX_MULTIPLIER, Number((1.5 + (c - 5) * 0.1).toFixed(3)));
}

export type DictationErrorType =
  | 'final_consonant'
  | 'weak_form'
  | 'spelling'
  | 'number'
  | 'wrong_word';

export const ALL_DICTATION_ERROR_TYPES: readonly DictationErrorType[] = [
  'final_consonant',
  'weak_form',
  'spelling',
  'number',
  'wrong_word',
] as const;

export const DICTATION_ERROR_LABELS_VI: Record<DictationErrorType, string> = {
  final_consonant: 'Âm cuối (-s/-ed/-t/-d)',
  weak_form: 'Âm yếu (a/the/to/of...)',
  spelling: 'Chính tả học thuật',
  number: 'Số & ngày tháng',
  wrong_word: 'Sai / thiếu / thừa từ',
};

export const WEAK_FORM_WORDS = new Set<string>([
  'a',
  'an',
  'the',
  'to',
  'of',
  'for',
  'and',
  'can',
  'have',
  'has',
  'are',
  'was',
  'were',
  'at',
  'in',
  'on',
]);

const CONTRACTION_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bmustn't\b/g, 'must not'],
  [/\bneedn't\b/g, 'need not'],
  [/\blet's\b/g, 'let us'],
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\bhe's\b/g, 'he is'],
  [/\bshe's\b/g, 'she is'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
  [/\bthere's\b/g, 'there is'],
  [/\bhere's\b/g, 'here is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bwho's\b/g, 'who is'],
  [/\bi've\b/g, 'i have'],
  [/\byou've\b/g, 'you have'],
  [/\bwe've\b/g, 'we have'],
  [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'],
  [/\byou'll\b/g, 'you will'],
  [/\bhe'll\b/g, 'he will'],
  [/\bshe'll\b/g, 'she will'],
  [/\bit'll\b/g, 'it will'],
  [/\bwe'll\b/g, 'we will'],
  [/\bthey'll\b/g, 'they will'],
  [/\bi'd\b/g, 'i would'],
  [/\byou'd\b/g, 'you would'],
  [/\bhe'd\b/g, 'he would'],
  [/\bshe'd\b/g, 'she would'],
  [/\bwe'd\b/g, 'we would'],
  [/\bthey'd\b/g, 'they would'],
];

const SMALL_NUMBERS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS_NUMBERS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const ORDINAL_WORDS: Record<string, string> = {
  first: '1st',
  second: '2nd',
  third: '3rd',
  fourth: '4th',
  fifth: '5th',
  sixth: '6th',
  seventh: '7th',
  eighth: '8th',
  ninth: '9th',
  tenth: '10th',
  eleventh: '11th',
  twelfth: '12th',
  thirteenth: '13th',
  fourteenth: '14th',
  fifteenth: '15th',
  sixteenth: '16th',
  seventeenth: '17th',
  eighteenth: '18th',
  nineteenth: '19th',
  twentieth: '20th',
  thirtieth: '30th',
};

const IRREGULAR_FINAL_TD_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['spend', 'spent'],
  ['send', 'sent'],
  ['build', 'built'],
  ['lend', 'lent'],
  ['bend', 'bent'],
];

export type L2WagerMode = 'one_shot' | 'safe';
export type L2MaskPercent = 25 | 50 | 75 | 100;
export type L2WrongRemedyChoice = 'none' | 'shadow' | 'retype';

export interface L2WagerOutcome {
  mode: L2WagerMode;
  won: boolean;
  scoreMultiplier: number;
  matchPoints: number;
  labelVi: string;
}

export interface L2LiveWordSlot {
  index: number;
  target: string;
  revealed: boolean;
  snapped: boolean;
  typedSoFar: string;
}

export interface L2ConsistencyPoint {
  index: number;
  itemId: string;
  accuracyPct: number;
  wpm: number;
  playsUsed: number;
}

export interface L2ConsistencyStats {
  /** Độ đều tổng hợp (0..100, kiểu Monkeytype: 100% = ổn định tuyệt đối, 0% = dao động mạnh). */
  consistencyPct: number;
  accuracyConsistencyPct: number;
  wpmConsistencyPct: number;
  /** Hệ số biến thiên CV = std / mean. */
  cv: number;
  meanAccuracyPct: number;
  meanWpm: number;
  labelVi: string;
  series: L2ConsistencyPoint[];
}

export interface DictoglossResult {
  coveragePct: number;
  matchedKeywords: string[];
  missedKeywords: string[];
  feedbackVi: string;
}

export interface L2DiffToken {
  status: AlignTokenStatus;
  expected?: string;
  actual?: string;
  refIndex?: number;
  hypIndex?: number;
  endingDetail?: string;
  errorType?: DictationErrorType;
  /** Gắn cờ riêng cho lỗi số nhiều (-s / -es) bên cạnh nhóm final_consonant (20-DANH-MUC-GAME.md §3.8). */
  isPluralS?: boolean;
}

export interface L2FocusTip {
  feature: string;
  tipVi: string;
  ipaConnected?: string;
  source: 'data' | 'generic';
}

export interface L2GradedSentence {
  itemId: string;
  referenceText: string;
  userInput: string;
  matchedReference: string;
  tokens: L2DiffToken[];
  correctWords: number;
  totalRefWords: number;
  /** Raw word accuracy in [0, 1]: correctWords / totalRefWords */
  rawAccuracy: number;
  /** Effective score in [0, 1] after optional -30% slow-play penalty */
  effectiveScore: number;
  slowPlayUsed: boolean;
  playsUsed: number;
  maxPlays: number;
  isPerfect: boolean;
  xpEarned: number;
  errorCounts: Record<DictationErrorType, number>;
  /** Số lỗi riêng thuộc nhóm số nhiều (-s / -es) trong câu. */
  pluralSCount: number;
  /** Tốc độ gõ WPM ước tính cho câu này (phục vụ đồ thị consistency kiểu Monkeytype). */
  typingWpm: number;
  /** Kết quả cược lượt nghe (1 lượt Mastery cao vs 2–3 lượt an toàn). */
  wagerOutcome: L2WagerOutcome;
  spellingWrongWords: string[];
  focusTips: L2FocusTip[];
  srsRating: Grade;
  durationMs: number;
}

export type L2Phase = 'intro' | 'playing' | 'graded' | 'recap';

export interface L2SessionState {
  phase: L2Phase;
  level: number;
  items: DictationItem[];
  currentIndex: number;
  playsUsed: number;
  maxPlays: number;
  slowPlayUsed: boolean;
  /** Cược lượt nghe của câu hiện tại: 'one_shot' (1 lượt Mastery cao) hoặc 'safe' (2–3 lượt an toàn). */
  wagerMode: L2WagerMode;
  /** Bậc che từ (25% / 50% / 75% / 100% — mặc định 100% che hết). */
  maskPercent: L2MaskPercent;
  /** Lựa chọn sửa câu sai hiện tại: 'none' | 'shadow' | 'retype'. */
  wrongRemedyChoice: L2WrongRemedyChoice;
  currentInput: string;
  lastGraded: L2GradedSentence | null;
  results: L2GradedSentence[];
  totalXp: number;
  baseXpTotal: number;
  comboBonusXp: number;
  combo: number;
  maxCombo: number;
  prevComboBeforeBreak: number;
  /** Thang leo tốc độ thật trong phiên (01-GAME.md §6.3): 0=0.85×, 1=1.0×, 2=1.15×, 3=1.25× */
  speedTierIndex: number;
  speedTierStreak: number;
  justLeveledUpTier: boolean;
  tierUpsCount: number;
  manualSpeedOverride: boolean;
  examMode: boolean;
  startedAt: number;
  questionStartedAt: number;
  endedAt: number | null;
  spellingErrorCounts: Record<string, number>;
  /** Phiên ôn lại câu sai (L2-12): 0 XP, chỉ cập nhật SRS. */
  isRetry: boolean;
}

export interface L2SessionSummary {
  level: number;
  completedCount: number;
  totalQuestions: number;
  averageScorePct: number;
  perfectCount: number;
  highScoreCount: number;
  totalXp: number;
  baseXpTotal: number;
  /** XP nền riêng của các câu đạt ≥ 90% (khớp công thức Recap UX-04). */
  correctBaseXpTotal: number;
  /** XP riêng của các câu gần đúng 70–89% (tách vào bonusLabel). */
  partialXpTotal: number;
  comboBonusXp: number;
  maxCombo: number;
  finalSpeedRate: L2SpeedRate;
  tierUpsCount: number;
  bonusLabel?: string;
  mascotSay: string;
  shouldRecommendLevelUp: boolean;
  nextRecommendedLevel: number;
  errorCounts: Record<DictationErrorType, number>;
  errorPercents: Record<DictationErrorType, number>;
  /** Tổng lỗi số nhiều (-s/-es) trong phiên. */
  pluralSCount: number;
  /** Chỉ số độ đều (Consistency · CV kiểu Monkeytype) & chuỗi dữ liệu đồ thị qua 10 câu. */
  consistency: L2ConsistencyStats;
  /** Số câu thắng cược 1 lượt (Mastery cao). */
  oneShotWins: number;
  totalErrors: number;
  listenSpellCandidates: string[];
  dictFullCardCount: number;
  winStatement: string;
}

export function clampL2Level(level: number): number {
  if (!Number.isFinite(level)) return L2_MIN_LEVEL;
  return Math.max(L2_MIN_LEVEL, Math.min(L2_MAX_LEVEL, Math.round(level)));
}

/**
 * Max normal-speed plays K per level (docs/games/L2-DICTATION-LADDER.md §4):
 * - Level 1–3: 3 plays
 * - Level 4–6: 2 plays
 * - Level 7–10: 1 play
 */
export function getMaxPlaysForLevel(level: number): number {
  const lvl = clampL2Level(level);
  if (lvl <= 3) return 3;
  if (lvl <= 6) return 2;
  return 1;
}

/**
 * Character-level Levenshtein edit distance (used for spelling error classification).
 */
export function charLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function isNumericToken(token: string | undefined): boolean {
  if (!token) return false;
  return /^\d+(?:[.,:]\d+)?(?:st|nd|rd|th)?$/.test(token);
}

/**
 * Convert English number phrases (e.g. "fifteen", "twenty five", "two hundred and fifty",
 * "second") into normalized numeric tokens so "15" === "fifteen" and "25" === "twenty-five".
 */
function normalizeNumberWords(tokens: string[]): string[] {
  const out: string[] = [];
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];

    // Ordinals (first -> 1st, second -> 2nd, ...)
    if (ORDINAL_WORDS[tok] !== undefined) {
      out.push(ORDINAL_WORDS[tok]);
      i++;
      continue;
    }

    // Compound number phrase: [small/tens] [hundred] [and] [tens] [small] / [thousand]
    if (
      SMALL_NUMBERS[tok] !== undefined ||
      TENS_NUMBERS[tok] !== undefined
    ) {
      let total = 0;
      let current = 0;
      let consumed = 0;

      while (i + consumed < tokens.length) {
        const w = tokens[i + consumed];
        if (SMALL_NUMBERS[w] !== undefined) {
          // Do not merge two adjacent standalone small numbers like "one two"
          if (consumed > 0 && current > 0 && current < 20) break;
          current += SMALL_NUMBERS[w];
          consumed++;
        } else if (TENS_NUMBERS[w] !== undefined) {
          if (consumed > 0 && current > 0 && current < 100) break;
          current += TENS_NUMBERS[w];
          consumed++;
        } else if (w === 'hundred' && current > 0 && current < 100) {
          current *= 100;
          consumed++;
          if (
            tokens[i + consumed] === 'and' &&
            i + consumed + 1 < tokens.length &&
            (SMALL_NUMBERS[tokens[i + consumed + 1]] !== undefined ||
              TENS_NUMBERS[tokens[i + consumed + 1]] !== undefined)
          ) {
            consumed++;
          }
        } else if (w === 'thousand' && current > 0) {
          total += current * 1000;
          current = 0;
          consumed++;
          if (
            tokens[i + consumed] === 'and' &&
            i + consumed + 1 < tokens.length &&
            (SMALL_NUMBERS[tokens[i + consumed + 1]] !== undefined ||
              TENS_NUMBERS[tokens[i + consumed + 1]] !== undefined)
          ) {
            consumed++;
          }
        } else {
          break;
        }
      }

      if (consumed > 0) {
        out.push(String(total + current));
        i += consumed;
        continue;
      }
    }

    out.push(tok);
    i++;
  }

  return out;
}

/**
 * Normalize dictation text for word-level Levenshtein alignment:
 * - ASCII typography, lowercase
 * - Hyphenated compounds ("well-known" == "well known", "twenty-five" == "twenty five")
 * - Contractions expanded to full forms ("don't" == "do not", "can't" == "can not" == "cannot")
 * - Percent sign ("30%" == "30 percent" == "thirty percent")
 * - Number words converted to digits ("fifteen" == "15", "twenty-five" == "25")
 */
export function normalizeDictationText(raw: string): string {
  let s = normalizeTypography(raw).toLowerCase();

  // L2-04: gộp dấu phẩy phân cách hàng nghìn ("10,000-word" -> "10000-word") và a.m./p.m.
  s = s.replace(/(\d),(?=\d{3}\b)/g, '$1');
  s = s.replace(/\ba\.m\.?/g, 'am');
  s = s.replace(/\bp\.m\.?/g, 'pm');

  // Normalize percent forms
  s = s.replace(/(\d+(?:\.\d+)?)\s*%/g, '$1 percent');
  s = s.replace(/\bper\s+cent\b/g, 'percent');

  // Split hyphenated compounds so "well-known" matches "well known"
  s = s.replace(/([a-z0-9])-([a-z0-9])/g, '$1 $2');

  // Expand contractions consistently
  for (const [pattern, replacement] of CONTRACTION_MAP) {
    s = s.replace(pattern, replacement);
  }

  // Strip punctuation except internal apostrophes, decimal dots, and time colons
  s = s.replace(/(\d)\.(\d)/g, '$1\uE001$2');
  s = s.replace(/(\d):(\d)/g, '$1\uE002$2');
  s = s.replace(/([a-z])'([a-z])/g, '$1\uE003$2');
  s = s.replace(/[^a-z0-9\s\uE001\uE002\uE003]/g, ' ');
  s = s
    .replace(/\uE001/g, '.')
    .replace(/\uE002/g, ':')
    .replace(/\uE003/g, "'");

  const rawTokens = s.trim().split(/\s+/).filter(Boolean);
  if (rawTokens.length === 0) return '';

  const normalizedTokens = normalizeNumberWords(rawTokens);
  return normalizedTokens.join(' ');
}

function isFinalConsonantDifference(expected: string, actual: string): boolean {
  const e = canonicalizeSpelling(expected);
  const a = canonicalizeSpelling(actual);
  if (e === a) return false;
  if (detectEndingError(e, a) !== null) return true;

  for (const [x, y] of IRREGULAR_FINAL_TD_PAIRS) {
    if ((e === x && a === y) || (e === y && a === x)) return true;
  }

  // Missing/extra final -t or -d on same stem (e.g. "past"/"pas", "world"/"worl", "first"/"firs")
  const checkDrop = (longer: string, shorter: string): boolean => {
    if (shorter.length < 3) return false;
    const last = longer[longer.length - 1];
    return (last === 't' || last === 'd' || last === 's') && longer.slice(0, -1) === shorter;
  };
  return checkDrop(e, a) || checkDrop(a, e);
}

/**
 * Classify a single aligned token error into one of the 5 L2 error types
 * (docs/games/L2-DICTATION-LADDER.md §4):
 * - final_consonant: missing/wrong -s/-es/-ed/-t/-d with same stem
 * - number: numeric token mismatch/missing/extra
 * - weak_form: missing/wrong function word (a, an, the, to, of, for, and, can, have, has, are, was, were, at, in, on)
 * - spelling: substitution with char edit distance <= 2 and length >= 5
 * - wrong_word: everything else
 */
export function classifyDictationError(token: AlignedToken): DictationErrorType | undefined {
  if (token.status === 'correct') return undefined;

  const expected = token.expected;
  const actual = token.actual;

  // 1. Final consonant / inflectional ending error
  if (token.status === 'ending_error') {
    return 'final_consonant';
  }
  if (expected && actual && isFinalConsonantDifference(expected, actual)) {
    return 'final_consonant';
  }

  // 2. Number error
  if (isNumericToken(expected) || isNumericToken(actual)) {
    return 'number';
  }

  // 3. Weak form (function word missing or substituted)
  if (expected && WEAK_FORM_WORDS.has(expected)) {
    return 'weak_form';
  }

  // 4. Spelling error (substitution, edit distance <= 2, word length >= 5)
  if (token.status === 'substitution' && expected && actual) {
    const e = canonicalizeSpelling(expected);
    const a = canonicalizeSpelling(actual);
    if (Math.max(e.length, a.length) >= 5 && charLevenshtein(e, a) <= 2) {
      return 'spelling';
    }
  }

  // 5. Fallback
  return 'wrong_word';
}

export function createEmptyErrorCounts(): Record<DictationErrorType, number> {
  return {
    final_consonant: 0,
    weak_form: 0,
    spelling: 0,
    number: 0,
    wrong_word: 0,
  };
}

/**
 * Map effective sentence score [0, 1] to FSRS rating (docs/games/L2-DICTATION-LADDER.md §8):
 * - >= 95%: Good
 * - 80%–95%: Hard
 * - < 80%: Again
 */
export function rateDictationScore(score: number): Grade {
  if (score >= 0.95) return Rating.Good;
  if (score >= 0.8) return Rating.Hard;
  return Rating.Again;
}

const GENERIC_ERROR_TIPS: Partial<Record<DictationErrorType, string>> = {
  final_consonant:
    'Chú ý âm cuối (-s, -es, -ed, -t, -d): trong giọng nói tự nhiên âm cuối hay nối sang từ sau hoặc đọc rất nhẹ, hãy kiểm tra lại ngữ pháp số nhiều/thì quá khứ.',
  weak_form:
    'Chú ý âm yếu (a, an, the, to, of, for, was, were...): các từ chức năng thường bị lướt nhanh thành /ə/, hãy nghe nhịp câu và kiểm tra cấu trúc ngữ pháp.',
};

/**
 * Select up to 2 focus tips from item.focus[] and append generic Vietnamese tips
 * if final_consonant or weak_form errors occurred without a matching data focus tip.
 */
export function resolveFocusTips(
  item: DictationItem,
  tokens: readonly L2DiffToken[],
): L2FocusTip[] {
  const erroredRefIndices = new Set<number>();
  const detectedErrorTypes = new Set<DictationErrorType>();

  for (const t of tokens) {
    if (t.errorType) {
      detectedErrorTypes.add(t.errorType);
      if (t.refIndex !== undefined) {
        erroredRefIndices.add(t.refIndex);
      }
    }
  }

  const prioritized = [...item.focus].sort((a, b) => {
    const aHit =
      erroredRefIndices.has(a.tokenIndex) ||
      detectedErrorTypes.has(a.feature as DictationErrorType);
    const bHit =
      erroredRefIndices.has(b.tokenIndex) ||
      detectedErrorTypes.has(b.feature as DictationErrorType);
    if (aHit !== bHit) return aHit ? -1 : 1;
    return a.tokenIndex - b.tokenIndex;
  });

  const tips: L2FocusTip[] = prioritized.slice(0, 2).map((f) => ({
    feature: f.feature,
    tipVi: f.tipVi,
    ipaConnected: f.ipaConnected,
    source: 'data',
  }));

  for (const errType of ['final_consonant', 'weak_form'] as const) {
    if (
      detectedErrorTypes.has(errType) &&
      !tips.some((t) => t.feature === errType)
    ) {
      const genericTip = GENERIC_ERROR_TIPS[errType];
      if (genericTip) {
        tips.push({
          feature: errType,
          tipVi: genericTip,
          source: 'generic',
        });
      }
    }
  }

  return tips;
}

/**
 * Kiểm tra lỗi thiếu/thừa đuôi số nhiều (-s / -es / -ies ↔ -y) giữa expected và actual.
 */
export function isPluralSError(
  expected: string | undefined,
  actual: string | undefined,
): boolean {
  if (!expected || !actual) return false;
  const e = canonicalizeSpelling(expected);
  const a = canonicalizeSpelling(actual);
  if (e === a || Math.min(e.length, a.length) < 3) return false;

  const isPair = (plural: string, singular: string): boolean => {
    if (plural === `${singular}s` || plural === `${singular}es`) return true;
    if (singular.endsWith('y') && plural === `${singular.slice(0, -1)}ies`) return true;
    return false;
  };
  return isPair(e, a) || isPair(a, e);
}

/**
 * Grade a single dictation sentence against item.text (and optional acceptedVariants)
 * using word-level Levenshtein alignment from core/text/align.ts.
 */
export function gradeDictationSentence(
  item: DictationItem,
  userInput: string,
  options: {
    level: number;
    playsUsed: number;
    slowPlayUsed: boolean;
    durationMs?: number;
    wagerMode?: L2WagerMode;
  },
): L2GradedSentence {
  const candidates = [item.text, ...(item.acceptedVariants ?? [])];
  const normHyp = normalizeDictationText(userInput);

  let bestRef = item.text;
  let bestAlign = alignTranscript(normalizeDictationText(item.text), normHyp);

  for (let i = 1; i < candidates.length; i++) {
    const candidate = candidates[i];
    const aligned = alignTranscript(normalizeDictationText(candidate), normHyp);
    const alignedErrs =
      aligned.counts.substitution +
      aligned.counts.missing +
      aligned.counts.extra +
      aligned.counts.ending_error;
    const bestErrs =
      bestAlign.counts.substitution +
      bestAlign.counts.missing +
      bestAlign.counts.extra +
      bestAlign.counts.ending_error;

    if (
      aligned.accuracy > bestAlign.accuracy ||
      (aligned.accuracy === bestAlign.accuracy && alignedErrs < bestErrs)
    ) {
      bestRef = candidate;
      bestAlign = aligned;
    }
  }

  const errorCounts = createEmptyErrorCounts();
  const spellingWrongWords: string[] = [];
  let pluralSCount = 0;

  const tokens: L2DiffToken[] = bestAlign.tokens.map((tok) => {
    const errorType = classifyDictationError(tok);
    const pluralFlag =
      tok.status !== 'correct' && isPluralSError(tok.expected, tok.actual);
    if (pluralFlag) {
      pluralSCount += 1;
    }
    if (errorType) {
      errorCounts[errorType] += 1;
      if (errorType === 'spelling' && tok.expected) {
        spellingWrongWords.push(canonicalizeSpelling(tok.expected));
      }
    }
    return {
      ...tok,
      errorType,
      isPluralS: pluralFlag || undefined,
    };
  });

  const totalRefWords = tokens.filter((t) => t.status !== 'extra').length;
  const correctWords = bestAlign.counts.correct;
  const rawAccuracy = totalRefWords > 0 ? correctWords / totalRefWords : 0;
  const effectiveScore = options.slowPlayUsed
    ? Math.max(0, rawAccuracy * (1 - L2_SLOW_PLAY_PENALTY))
    : rawAccuracy;

  const isPerfect =
    totalRefWords > 0 &&
    correctWords === totalRefWords &&
    bestAlign.counts.extra === 0 &&
    !options.slowPlayUsed;

  const xpEarned =
    Math.round(effectiveScore * 10) + (isPerfect ? L2_PERFECT_BONUS_XP : 0);

  const maxPlays = getMaxPlaysForLevel(options.level);
  const focusTips = resolveFocusTips(item, tokens);
  const srsRating = rateDictationScore(effectiveScore);
  const durationMs = Math.max(0, Math.round(options.durationMs ?? 0));

  // Tính tốc độ gõ WPM (để đo độ đều Consistency kiểu Monkeytype)
  const typedWords = normHyp ? normHyp.split(/\s+/).filter(Boolean).length : 0;
  const typingWpm =
    durationMs >= 500 && typedWords > 0
      ? Math.min(180, Math.round((typedWords / (durationMs / 1000)) * 60))
      : 0;

  // Đánh giá cược lượt nghe (1 lượt Mastery cao vs an toàn 2–3 lượt)
  const resolvedWager: L2WagerMode =
    options.wagerMode === 'safe' || options.playsUsed > 1 || options.slowPlayUsed
      ? 'safe'
      : 'one_shot';
  const wonOneShot =
    resolvedWager === 'one_shot' && effectiveScore >= L2_PROMOTION_SCORE_THRESHOLD;
  const scoreMultiplier =
    resolvedWager === 'one_shot' ? (wonOneShot ? 1.25 : 0.9) : options.slowPlayUsed ? 0.7 : 0.85;
  const matchPoints = Math.round(effectiveScore * 100 * scoreMultiplier);
  const wagerOutcome: L2WagerOutcome = {
    mode: resolvedWager,
    won: wonOneShot,
    scoreMultiplier,
    matchPoints,
    labelVi:
      resolvedWager === 'one_shot'
        ? wonOneShot
          ? 'Thắng cược 1 lượt · Mastery cao'
          : 'Cược 1 lượt chưa đạt ≥ 90%'
        : 'Chế độ an toàn (2–3 lượt nghe)',
  };

  return {
    itemId: item.id,
    referenceText: item.text,
    userInput,
    matchedReference: bestRef,
    tokens,
    correctWords,
    totalRefWords,
    rawAccuracy,
    effectiveScore,
    slowPlayUsed: options.slowPlayUsed,
    playsUsed: options.playsUsed,
    maxPlays,
    isPerfect,
    xpEarned,
    errorCounts,
    pluralSCount,
    typingWpm,
    wagerOutcome,
    spellingWrongWords,
    focusTips,
    srsRating,
    durationMs,
  };
}

export interface SelectL2Options {
  /** Seed ổn định (vd ngày + số phiên) để 2 phiên liên tiếp chọn bộ câu khác nhau (L2-02). */
  seed?: string;
  /** Các itemId đã làm trong 7 ngày qua — hạ ưu tiên / tránh lặp nếu pool còn câu mới. */
  recentItemIds?: ReadonlySet<string> | readonly string[];
  /** Các itemId của thẻ `dict_full` đang đến hạn — ưu tiên đưa vào đầu phiên. */
  dueItemIds?: ReadonlySet<string> | readonly string[];
}

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createSeededRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function toIdSet(input?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? input : new Set(input);
}

/**
 * Select a 10-item session pool prioritized around the requested level (L2-02):
 * 1. Due `dict_full` cards prioritized first.
 * 2. Grouped by distance `|item.level - targetLevel|` (closest first).
 * 3. Within each distance bucket, fresh items (not attempted in last 7 days) come before recent items.
 * 4. Shuffled deterministically with `seed` so consecutive sessions get different sentences.
 */
export function selectL2SessionItems(
  pool: readonly DictationItem[],
  level: number,
  count = L2_SESSION_LENGTH,
  options: SelectL2Options = {},
): DictationItem[] {
  if (pool.length === 0) return [];
  const targetLevel = clampL2Level(level);
  const dueSet = toIdSet(options.dueItemIds);
  const recentSet = toIdSet(options.recentItemIds);
  const rng = options.seed ? createSeededRng(`${options.seed}|lv${targetLevel}`) : null;

  // Nhóm theo khoảng cách level (0, 1, 2, ...)
  const byDist = new Map<number, DictationItem[]>();
  for (const item of pool) {
    const d = Math.abs(item.level - targetLevel);
    const bucket = byDist.get(d);
    if (bucket) bucket.push(item);
    else byDist.set(d, [item]);
  }

  const orderBucket = (arr: DictationItem[]): DictationItem[] => {
    const stable = [...arr].sort((a, b) => a.id.localeCompare(b.id));
    return rng ? shuffleWithRng(stable, rng) : stable;
  };

  // 1. Thẻ dict_full đến hạn (giữ theo khoảng cách level gần trước)
  const dueItems = orderBucket(pool.filter((it) => dueSet.has(it.id))).sort(
    (a, b) => Math.abs(a.level - targetLevel) - Math.abs(b.level - targetLevel),
  );

  const picked: DictationItem[] = [];
  const pickedIds = new Set<string>();
  const addItems = (list: readonly DictationItem[]) => {
    for (const it of list) {
      if (picked.length >= count) break;
      if (pickedIds.has(it.id)) continue;
      pickedIds.add(it.id);
      picked.push(it);
    }
  };

  addItems(dueItems);

  const distances = Array.from(byDist.keys()).sort((a, b) => a - b);
  // 2. Ưu tiên câu chưa làm trong 7 ngày gần nhất ở từng bậc khoảng cách
  for (const d of distances) {
    const fresh = (byDist.get(d) ?? []).filter((it) => !recentSet.has(it.id) && !pickedIds.has(it.id));
    addItems(orderBucket(fresh));
    if (picked.length >= count) break;
  }

  // 3. Nếu pool ít câu mới hơn `count`, mới bổ sung lại câu đã làm gần đây
  if (picked.length < count) {
    for (const d of distances) {
      const recent = (byDist.get(d) ?? []).filter((it) => recentSet.has(it.id) && !pickedIds.has(it.id));
      addItems(orderBucket(recent));
      if (picked.length >= count) break;
    }
  }

  return picked;
}

export interface CreateL2SessionOptions {
  isRetry?: boolean;
  examMode?: boolean;
  initialSpellingCounts?: Record<string, number>;
  initialSpeedTierIndex?: number;
  maskPercent?: L2MaskPercent;
}

export function createL2Session(
  items: readonly DictationItem[],
  level: number,
  now = Date.now(),
  options: CreateL2SessionOptions = {},
): L2SessionState {
  const safeLevel = clampL2Level(level);
  const sessionItems = items.slice(0, L2_SESSION_LENGTH);
  const examMode = options.examMode === true;
  const speedTierIndex = examMode
    ? 1
    : Math.max(
        0,
        Math.min(
          L2_SPEED_TIERS.length - 1,
          options.initialSpeedTierIndex ?? getInitialSpeedTierIndex(safeLevel),
        ),
      );
  return {
    phase: 'intro',
    level: safeLevel,
    items: sessionItems,
    currentIndex: 0,
    playsUsed: 0,
    maxPlays: getMaxPlaysForLevel(safeLevel),
    slowPlayUsed: false,
    wagerMode: 'one_shot',
    maskPercent: options.maskPercent ?? 100,
    wrongRemedyChoice: 'none',
    currentInput: '',
    lastGraded: null,
    results: [],
    totalXp: 0,
    baseXpTotal: 0,
    comboBonusXp: 0,
    combo: 0,
    maxCombo: 0,
    prevComboBeforeBreak: 0,
    speedTierIndex,
    speedTierStreak: 0,
    justLeveledUpTier: false,
    tierUpsCount: 0,
    manualSpeedOverride: false,
    examMode,
    startedAt: now,
    questionStartedAt: now,
    endedAt: null,
    spellingErrorCounts: { ...(options.initialSpellingCounts ?? {}) },
    isRetry: options.isRetry === true,
  };
}

export function startL2Session(
  state: L2SessionState,
  now = Date.now(),
): L2SessionState {
  if (state.items.length === 0) return state;
  return {
    ...state,
    phase: 'playing',
    currentIndex: 0,
    playsUsed: 0,
    slowPlayUsed: false,
    wagerMode: 'one_shot',
    wrongRemedyChoice: 'none',
    currentInput: '',
    lastGraded: null,
    results: [],
    totalXp: 0,
    baseXpTotal: 0,
    comboBonusXp: 0,
    combo: 0,
    maxCombo: 0,
    prevComboBeforeBreak: 0,
    speedTierIndex: state.examMode ? 1 : state.speedTierIndex,
    speedTierStreak: 0,
    justLeveledUpTier: false,
    tierUpsCount: 0,
    startedAt: now,
    questionStartedAt: now,
    endedAt: null,
    spellingErrorCounts: { ...state.spellingErrorCounts },
  };
}

export function createL2RetrySession(
  previous: L2SessionState,
  now = Date.now(),
): L2SessionState {
  const mistakeIds = new Set(
    previous.results
      .filter((r) => r.effectiveScore < L2_PROMOTION_SCORE_THRESHOLD)
      .map((r) => r.itemId),
  );
  const retryItems = previous.items
    .filter((it) => mistakeIds.has(it.id))
    .slice(0, L2_RETRY_MAX_ITEMS);
  return startL2Session(
    createL2Session(retryItems, previous.level, now, { isRetry: true }),
    now,
  );
}

export function setL2SpeedTier(
  state: L2SessionState,
  tierIndex: number,
): L2SessionState {
  if (state.examMode) return state;
  const clamped = Math.max(0, Math.min(L2_SPEED_TIERS.length - 1, Math.round(tierIndex)));
  return {
    ...state,
    speedTierIndex: clamped,
    speedTierStreak: 0,
    justLeveledUpTier: false,
    manualSpeedOverride: true,
  };
}

/**
 * Từ chối lời mời mở tầng tốc độ mới sau 3 câu đúng liền (20-DANH-MUC-GAME.md §3.8).
 */
export function declineSpeedTierUp(state: L2SessionState): L2SessionState {
  if (!state.justLeveledUpTier || state.speedTierIndex <= 0) return state;
  return {
    ...state,
    speedTierIndex: Math.max(0, state.speedTierIndex - 1),
    justLeveledUpTier: false,
    tierUpsCount: Math.max(0, state.tierUpsCount - 1),
    manualSpeedOverride: true,
  };
}

export function setL2WagerMode(
  state: L2SessionState,
  wagerMode: L2WagerMode,
): L2SessionState {
  if (state.phase !== 'playing') return state;
  if (wagerMode === 'one_shot' && (state.playsUsed > 1 || state.slowPlayUsed)) {
    return state;
  }
  return { ...state, wagerMode };
}

export function setL2MaskPercent(
  state: L2SessionState,
  maskPercent: L2MaskPercent,
): L2SessionState {
  return { ...state, maskPercent };
}

export function setL2WrongRemedyChoice(
  state: L2SessionState,
  wrongRemedyChoice: L2WrongRemedyChoice,
): L2SessionState {
  if (state.phase !== 'graded') return state;
  return { ...state, wrongRemedyChoice };
}

export function canPlayNormal(state: L2SessionState): boolean {
  return state.phase === 'playing' && state.playsUsed < state.maxPlays;
}

export function canPlaySlow(state: L2SessionState): boolean {
  return state.phase === 'playing' && !state.slowPlayUsed;
}

export function recordNormalPlay(state: L2SessionState): L2SessionState {
  if (!canPlayNormal(state)) return state;
  const nextPlays = state.playsUsed + 1;
  return {
    ...state,
    playsUsed: nextPlays,
    wagerMode: nextPlays > 1 ? 'safe' : state.wagerMode,
  };
}

export function recordSlowPlay(state: L2SessionState): L2SessionState {
  if (!canPlaySlow(state)) return state;
  return {
    ...state,
    slowPlayUsed: true,
    wagerMode: 'safe',
  };
}

export function setDictationInput(
  state: L2SessionState,
  value: string,
): L2SessionState {
  if (state.phase !== 'playing') return state;
  return {
    ...state,
    currentInput: value,
  };
}

export function submitCurrentSentence(
  state: L2SessionState,
  now = Date.now(),
): L2SessionState {
  if (state.phase !== 'playing') return state;
  const item = state.items[state.currentIndex];
  if (!item) return state;

  const rawGraded = gradeDictationSentence(item, state.currentInput, {
    level: state.level,
    playsUsed: state.playsUsed,
    slowPlayUsed: state.slowPlayUsed,
    durationMs: Math.max(0, now - state.questionStartedAt),
    wagerMode: state.wagerMode,
  });

  const isCorrect = rawGraded.effectiveScore >= L2_PROMOTION_SCORE_THRESHOLD;
  const nextCombo = !state.examMode && isCorrect ? state.combo + 1 : 0;
  const prevComboBeforeBreak =
    !state.examMode && !isCorrect && state.combo >= 3 ? state.combo : 0;
  const nextMaxCombo = Math.max(state.maxCombo, nextCombo);

  // Kinh tế XP thống nhất (01-GAME.md §5): 15 XP × combo (trần ×2), 0 XP ở retry / Exam / câu sai (< 70%, PP-C2)
  let sentenceBaseXp = 0;
  let sentenceXp = 0;
  let sentenceComboBonus = 0;
  if (!state.isRetry && !state.examMode) {
    if (isCorrect) {
      sentenceBaseXp = rawGraded.isPerfect
        ? L2_BASE_CORRECT_XP
        : Math.round(rawGraded.effectiveScore * L2_BASE_CORRECT_XP);
      const mult = computeL2ComboMultiplier(nextCombo);
      sentenceXp = Math.round(sentenceBaseXp * mult);
      sentenceComboBonus = Math.max(0, sentenceXp - sentenceBaseXp);
    } else if (rawGraded.effectiveScore >= 0.7) {
      sentenceBaseXp = rawGraded.xpEarned;
      sentenceXp = rawGraded.xpEarned;
    }
  }

  // Thang leo tốc độ trong phiên (01-GAME.md §6.3): đúng 3 câu liền không dùng 0.75× -> tự mở tầng nhanh hơn
  let nextSpeedTierIndex = state.speedTierIndex;
  let nextSpeedTierStreak = state.speedTierStreak;
  let justLeveledUpTier = false;
  let nextTierUpsCount = state.tierUpsCount;

  if (!state.examMode && !state.manualSpeedOverride) {
    if (isCorrect && !rawGraded.slowPlayUsed) {
      nextSpeedTierStreak += 1;
      if (
        nextSpeedTierStreak >= L2_TIER_UP_STREAK &&
        nextSpeedTierIndex < L2_SPEED_TIERS.length - 1
      ) {
        nextSpeedTierIndex += 1;
        nextSpeedTierStreak = 0;
        justLeveledUpTier = true;
        nextTierUpsCount += 1;
      }
    } else {
      nextSpeedTierStreak = 0;
    }
  }

  // L2-12: phiên ôn lại câu sai thưởng 0 XP
  const graded: L2GradedSentence = { ...rawGraded, xpEarned: sentenceXp };

  const nextSpellingCounts = { ...state.spellingErrorCounts };
  for (const word of graded.spellingWrongWords) {
    nextSpellingCounts[word] = (nextSpellingCounts[word] ?? 0) + 1;
  }

  return {
    ...state,
    phase: 'graded',
    lastGraded: graded,
    results: [...state.results, graded],
    totalXp: state.isRetry || state.examMode ? 0 : state.totalXp + sentenceXp,
    baseXpTotal: state.isRetry || state.examMode ? 0 : state.baseXpTotal + sentenceBaseXp,
    comboBonusXp: state.isRetry || state.examMode ? 0 : state.comboBonusXp + sentenceComboBonus,
    combo: nextCombo,
    maxCombo: nextMaxCombo,
    prevComboBeforeBreak,
    speedTierIndex: nextSpeedTierIndex,
    speedTierStreak: nextSpeedTierStreak,
    justLeveledUpTier,
    tierUpsCount: nextTierUpsCount,
    spellingErrorCounts: nextSpellingCounts,
  };
}

export function advanceToNextSentence(
  state: L2SessionState,
  now = Date.now(),
): L2SessionState {
  if (state.phase !== 'graded') return state;
  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.items.length) {
    return {
      ...state,
      phase: 'recap',
      justLeveledUpTier: false,
      prevComboBeforeBreak: 0,
      endedAt: now,
    };
  }
    return {
      ...state,
      phase: 'playing',
      currentIndex: nextIndex,
      playsUsed: 0,
      slowPlayUsed: false,
      wagerMode: 'one_shot',
      wrongRemedyChoice: 'none',
      currentInput: '',
      lastGraded: null,
      justLeveledUpTier: false,
      prevComboBeforeBreak: 0,
      questionStartedAt: now,
    };
}

/**
 * E1 (20-DANH-MUC-GAME.md §3.8): Tính danh sách ô chữ snap theo thời gian thực khi gõ.
 * - Khi người học gõ khớp từ đích (sau chuẩn hoá), ô chữ `snapped = true` để snap êm vào ô.
 * - KHÔNG BAO GIỜ báo đỏ khi đang gõ dở một từ.
 * - Hỗ trợ bậc che từ 25% / 50% / 75% / 100%.
 */
export function computeLiveWordSlots(
  referenceText: string,
  userInput: string,
  maskPercent: L2MaskPercent = 100,
): L2LiveWordSlot[] {
  const refWords = normalizeDictationText(referenceText).split(/\s+/).filter(Boolean);
  if (refWords.length === 0) return [];
  const typedWords = normalizeDictationText(userInput).split(/\s+/).filter(Boolean);

  return refWords.map((target, index) => {
    // Che đều theo tỷ lệ maskPercent (100% = che hết, 25% = che 1/4 từ khóa)
    const bucket = ((index * 37 + 13) % 100);
    const masked = maskPercent >= 100 ? true : bucket < maskPercent;
    const typed = typedWords[index] ?? '';
    const snapped =
      typed.length > 0 &&
      canonicalizeSpelling(typed) === canonicalizeSpelling(target);

    return {
      index,
      target,
      revealed: !masked,
      snapped,
      typedSoFar: typed,
    };
  });
}

/**
 * Đánh giá độ đều (Consistency · CV kiểu Monkeytype) qua các câu trong phiên L2.
 */
export function computeL2Consistency(
  results: readonly L2GradedSentence[],
): L2ConsistencyStats {
  const series: L2ConsistencyPoint[] = results.map((r, idx) => ({
    index: idx + 1,
    itemId: r.itemId,
    accuracyPct: Math.round(r.effectiveScore * 100),
    wpm: r.typingWpm,
    playsUsed: r.playsUsed,
  }));

  if (series.length === 0) {
    return {
      consistencyPct: 0,
      accuracyConsistencyPct: 0,
      wpmConsistencyPct: 0,
      cv: 0,
      meanAccuracyPct: 0,
      meanWpm: 0,
      labelVi: 'Chưa có dữ liệu',
      series: [],
    };
  }

  const calcCv = (values: readonly number[]): { mean: number; cv: number; consistencyPct: number } => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    if (mean <= 0) {
      return { mean: 0, cv: 1, consistencyPct: 0 };
    }
    const variance =
      values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
    const std = Math.sqrt(variance);
    const cv = Number((std / mean).toFixed(3));
    const consistencyPct = Math.round(Math.max(0, Math.min(100, (1 - cv) * 100)));
    return { mean: Math.round(mean), cv, consistencyPct };
  };

  const accStats = calcCv(series.map((p) => p.accuracyPct));
  const wpmValues = series.map((p) => p.wpm).filter((w) => w > 0);
  const wpmStats =
    wpmValues.length >= 2
      ? calcCv(wpmValues)
      : { mean: wpmValues[0] ?? 0, cv: 0, consistencyPct: wpmValues.length === 1 ? 100 : accStats.consistencyPct };

  const consistencyPct = accStats.consistencyPct;
  const labelVi =
    consistencyPct >= 88
      ? 'Rất đều tay'
      : consistencyPct >= 72
        ? 'Khá ổn định'
        : consistencyPct >= 55
          ? 'Còn lên xuống'
          : 'Dao động mạnh';

  return {
    consistencyPct,
    accuracyConsistencyPct: accStats.consistencyPct,
    wpmConsistencyPct: wpmStats.consistencyPct,
    cv: accStats.cv,
    meanAccuracyPct: accStats.mean,
    meanWpm: wpmStats.mean,
    labelVi,
    series,
  };
}

const DICTOGLOSS_STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'were', 'been',
  'will', 'would', 'could', 'should', 'into', 'over', 'they', 'their', 'there',
  'about', 'after', 'before', 'while', 'which', 'where', 'when', 'some', 'more',
  'than', 'then', 'very', 'just', 'also', 'only', 'such', 'each', 'other',
]);

/**
 * Chấm thử thách Dictogloss (L5+, 1 lần/phiên): so sánh độ phủ từ khóa nội dung giữa ý người học viết và câu gốc.
 */
export function evaluateDictogloss(
  referenceText: string,
  learnerSummary: string,
): DictoglossResult {
  const refTokens = normalizeDictationText(referenceText)
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !DICTOGLOSS_STOP_WORDS.has(w))
    .map((w) => canonicalizeSpelling(w));
  const uniqueRef = Array.from(new Set(refTokens));

  const hypSet = new Set(
    normalizeDictationText(learnerSummary)
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => canonicalizeSpelling(w)),
  );

  if (uniqueRef.length === 0) {
    return {
      coveragePct: hypSet.size > 0 ? 100 : 0,
      matchedKeywords: [],
      missedKeywords: [],
      feedbackVi: 'Hãy tóm tắt lại trọn vẹn ý chính của đoạn vừa nghe.',
    };
  }

  const matchedKeywords: string[] = [];
  const missedKeywords: string[] = [];
  for (const kw of uniqueRef) {
    // Khớp trực tiếp hoặc khớp gốc từ (stem >= 4 ký tự)
    const stem = kw.slice(0, Math.max(4, kw.length - 2));
    const hit =
      hypSet.has(kw) || Array.from(hypSet).some((h) => h.startsWith(stem) || kw.startsWith(h.slice(0, Math.max(4, h.length - 2))));
    if (hit) matchedKeywords.push(kw);
    else missedKeywords.push(kw);
  }

  const coveragePct = Math.round((matchedKeywords.length / uniqueRef.length) * 100);
  const feedbackVi =
    coveragePct >= 80
      ? `Tuyệt vời! Bạn tái tạo được ${coveragePct}% ý cốt lõi (${matchedKeywords.length}/${uniqueRef.length} từ khóa chính).`
      : coveragePct >= 50
        ? `Khá ổn (${coveragePct}%) — thử bổ sung các ý còn thiếu: ${missedKeywords.slice(0, 3).join(', ')}.`
        : `Mới nắm được ${coveragePct}% ý chính — nghe lại và chú ý các từ khóa: ${missedKeywords.slice(0, 4).join(', ')}.`;

  return {
    coveragePct,
    matchedKeywords,
    missedKeywords,
    feedbackVi,
  };
}

/**
 * Kiểm tra bài Chép lại cho câu sai ở L2 (0 XP bổ sung, chỉ luyện cơ tay & chính tả).
 */
export function evaluateRetypeFix(
  referenceText: string,
  attemptText: string,
): { passed: boolean; accuracyPct: number } {
  const aligned = alignTranscript(
    normalizeDictationText(referenceText),
    normalizeDictationText(attemptText),
  );
  const accuracyPct = Math.round(aligned.accuracy * 100);
  return {
    passed: aligned.accuracy >= 0.95 && aligned.counts.extra === 0,
    accuracyPct,
  };
}

/**
 * Tính Mastery XP bền vững cho L2 qua `awardMasteryXp` (INV-PED-04: trần 400/ngày,
 * combo không nhân Mastery XP, Retry/Safe Redo = 0 XP).
 */
export function computeL2MasteryXpAward(
  state: L2SessionState,
  dailyXpEarnedSoFar: number,
): MasteryXpAwardResult {
  if (state.isRetry) {
    return awardMasteryXp({ event: 'safe_redo', dailyXpEarnedSoFar, isRetry: true });
  }
  const oneShotWins = state.results.filter((r) => r.wagerOutcome.won).length;
  if (!state.examMode && state.tierUpsCount > 0 && oneShotWins >= 3) {
    return awardMasteryXp({
      event: 'lr_time_tier_unlock',
      dailyXpEarnedSoFar,
      comboCount: state.maxCombo,
    });
  }
  return awardMasteryXp({
    event: 'session_complete',
    dailyXpEarnedSoFar,
    comboCount: state.maxCombo,
  });
}

export function summarizeL2Session(state: L2SessionState): L2SessionSummary {
  const results = state.results;
  const completedCount = results.length;
  const totalQuestions = state.items.length;

  const avgScore =
    completedCount > 0
      ? results.reduce((sum, r) => sum + r.effectiveScore, 0) / completedCount
      : 0;
  const averageScorePct = Math.round(avgScore * 100);
  const perfectCount = results.filter((r) => r.isPerfect).length;
  const highScoreCount = results.filter(
    (r) => r.effectiveScore >= L2_PROMOTION_SCORE_THRESHOLD,
  ).length;

  const shouldRecommendLevelUp =
    state.level < L2_MAX_LEVEL &&
    completedCount >= L2_SESSION_LENGTH &&
    highScoreCount >= L2_PROMOTION_THRESHOLD_COUNT;
  const nextRecommendedLevel = shouldRecommendLevelUp
    ? Math.min(L2_MAX_LEVEL, state.level + 1)
    : state.level;

  const errorCounts = createEmptyErrorCounts();
  for (const r of results) {
    for (const key of ALL_DICTATION_ERROR_TYPES) {
      errorCounts[key] += r.errorCounts[key];
    }
  }
  const totalErrors = ALL_DICTATION_ERROR_TYPES.reduce(
    (sum, k) => sum + errorCounts[k],
    0,
  );
  const errorPercents = createEmptyErrorCounts();
  for (const key of ALL_DICTATION_ERROR_TYPES) {
    errorPercents[key] =
      totalErrors > 0 ? Math.round((errorCounts[key] / totalErrors) * 100) : 0;
  }

  const listenSpellCandidates = Object.entries(state.spellingErrorCounts)
    .filter(([, count]) => count >= L2_SPELLING_CARD_THRESHOLD)
    .map(([word]) => word)
    .sort();

  const dictFullCardCount = results.filter(
    (r) => r.effectiveScore < L2_SRS_CREATE_THRESHOLD,
  ).length;

  const bandLabel = formatBandLabel(state.level);
  const nextBandLabel = formatBandLabel(nextRecommendedLevel);
  let winStatement: string;
  if (shouldRecommendLevelUp) {
    winStatement = `${highScoreCount}/${completedCount} câu đạt ≥ 90% ở ${bandLabel} — sẵn sàng lên ${nextBandLabel}!`;
  } else if (perfectCount >= 5) {
    winStatement = `${perfectCount}/${completedCount} câu chép hoàn hảo 100% ở ${bandLabel}.`;
  } else if (totalErrors === 0 && completedCount > 0) {
    winStatement = `Không có lỗi nào ở ${bandLabel} — khả năng nghe chi tiết rất vững!`;
  } else {
    const topError = [...ALL_DICTATION_ERROR_TYPES].sort(
      (a, b) => errorCounts[b] - errorCounts[a],
    )[0];
    winStatement = `Độ chính xác trung bình ${averageScorePct}% ở ${bandLabel}. Điểm cần tập trung nhất: ${DICTATION_ERROR_LABELS_VI[topError]} (${errorCounts[topError]} lỗi).`;
  }

  const finalSpeedRate = L2_SPEED_TIERS[state.speedTierIndex] ?? 1;
  // Tách XP nền câu đúng (>=90%) và câu gần đúng (70-89%) để phép tính Recap khớp 100% totalXp (UX-04)
  let correctBaseXpTotal = 0;
  let partialXpTotal = 0;
  if (!state.isRetry && !state.examMode) {
    for (const r of results) {
      if (r.effectiveScore >= L2_PROMOTION_SCORE_THRESHOLD) {
        correctBaseXpTotal += r.isPerfect
          ? L2_BASE_CORRECT_XP
          : Math.round(r.effectiveScore * L2_BASE_CORRECT_XP);
      } else if (r.effectiveScore >= L2_SRS_CREATE_THRESHOLD) {
        partialXpTotal += r.xpEarned;
      }
    }
  }
  const bonusParts: string[] = [];
  if (state.comboBonusXp > 0) {
    bonusParts.push(`${state.comboBonusXp} XP thưởng chuỗi (max x${state.maxCombo})`);
  }
  if (partialXpTotal > 0) {
    bonusParts.push(`${partialXpTotal} XP gần đúng`);
  }
  if (state.tierUpsCount > 0) {
    bonusParts.push(`Lên ${state.tierUpsCount} tầng (${finalSpeedRate}×)`);
  }
  const bonusLabel = bonusParts.length > 0 ? bonusParts.join(' · ') : undefined;

  let mascotSay: string;
  if (state.tierUpsCount > 0) {
    mascotSay = `Lên tốc độ ${finalSpeedRate}× (${state.tierUpsCount} tầng), đúng ${highScoreCount}/${completedCount} câu!`;
  } else if (state.maxCombo >= 3) {
    mascotSay = `Chuỗi x${state.maxCombo}, chép chuẩn ${perfectCount}/${completedCount} câu (${bandLabel}).`;
  } else if (averageScorePct < 50) {
    mascotSay = `Lưu câu khó để ôn — nghe 0.75× sẽ lên nhanh!`;
  } else {
    mascotSay = `Xong ${completedCount} câu (${bandLabel}), chính xác ${averageScorePct}%.`;
  }

  const pluralSCount = results.reduce((sum, r) => sum + r.pluralSCount, 0);
  const consistency = computeL2Consistency(results);
  const oneShotWins = results.filter((r) => r.wagerOutcome.won).length;

  return {
    level: state.level,
    completedCount,
    totalQuestions,
    averageScorePct,
    perfectCount,
    highScoreCount,
    totalXp: state.totalXp,
    baseXpTotal: state.baseXpTotal,
    correctBaseXpTotal,
    partialXpTotal,
    comboBonusXp: state.comboBonusXp,
    maxCombo: state.maxCombo,
    finalSpeedRate,
    tierUpsCount: state.tierUpsCount,
    bonusLabel,
    mascotSay,
    shouldRecommendLevelUp,
    nextRecommendedLevel,
    errorCounts,
    errorPercents,
    pluralSCount,
    consistency,
    oneShotWins,
    totalErrors,
    listenSpellCandidates,
    dictFullCardCount,
    winStatement,
  };
}

export interface L2UserItemDraft {
  item: UserItemInput;
  cardFace: 'dict_full';
}

function estimateDictationDurationSec(item: DictationItem): number {
  const words = item.text.trim().split(/\s+/).filter(Boolean).length;
  const wpm = Math.max(90, item.wpm || 140);
  return Math.max(2.5, Math.round(((words / wpm) * 60 + 0.8) * 10) / 10);
}

/**
 * B6 / PP-11: Dựng `userItems` cho thẻ `dict:*` (< 70% hoặc thẻ `dict_full` sẵn có)
 * kèm `audioClip { src, start, end }` và `|` giữa các đáp án chấp nhận.
 */
export function buildL2UserItems(
  state: L2SessionState,
  existingCards: ReadonlyMap<string, SRSCard> = new Map(),
): L2UserItemDraft[] {
  // G4: phiên ôn câu sai không tạo / không chấm lặp thẻ FSRS
  if (state.isRetry) return [];
  const itemById = new Map<string, DictationItem>(state.items.map((it) => [it.id, it]));
  const out: L2UserItemDraft[] = [];
  const seen = new Set<string>();

  for (const r of state.results) {
    const cardId = makeCardId(r.itemId, 'dict_full');
    const shouldPersist =
      r.effectiveScore < L2_SRS_CREATE_THRESHOLD || existingCards.has(cardId);
    if (!shouldPersist || seen.has(r.itemId)) continue;
    const item = itemById.get(r.itemId);
    if (!item) continue;
    seen.add(r.itemId);

    const accepted = Array.from(new Set([item.text, ...(item.acceptedVariants ?? [])]));
    const tips = item.focus.map((f) => f.tipVi).filter(Boolean).slice(0, 2).join(' · ');
    out.push({
      item: {
        id: item.id,
        kind: 'dict',
        front: `Nghe và chép lại câu (${formatBandLabel(item.level)})`,
        back: accepted.join(' | '),
        noteVi: tips || 'Chú ý âm cuối, âm yếu và nối âm trong câu.',
        audioClip: {
          src: item.audio,
          start: 0,
          end: estimateDictationDurationSec(item),
        },
        source: 'l2',
      },
      cardFace: 'dict_full',
    });
  }

  return out;
}

/**
 * Dựng payload lưu giữa phiên cho `attemptRepo.saveProgress` (TU-02 / F1).
 * `existingCards` PHẢI là bản snapshot bất biến lúc bắt đầu phiên để mọi lệnh
 * `saveProgress` nối tiếp đều idempotent (`reps = prev + 1`, `reviews` append-only).
 */
export function buildL2ProgressPayload(
  state: L2SessionState,
  existingCards: ReadonlyMap<string, SRSCard> = new Map(),
  nowDate: Date = new Date(),
  options: { audioMissing?: boolean } = {},
): ProgressPayload {
  const full = buildL2SessionSavePayload(state, existingCards, nowDate, options);
  return {
    attempt: full.attempt,
    updatedCards: full.updatedCards,
    reviews: full.reviews,
  };
}

/**
 * Build an atomic SessionSavePayload for attemptRepo.saveSession() / attemptRepo.finalize():
 * - Sentences < 70% create/update `dict:*#dict_full` cards (rating: >=95% Good, 80-95% Hard, <80% Again).
 * - Existing `dict:*#dict_full` cards are also updated with their new rating.
 * - Words with >= 2 spelling errors create/update `vocab:<slug>#listen_spell` cards for V1.
 * - `reviews` is strictly append-only across sequential `saveProgress` calls (compatible with
 *   `attemptRepo.writeProgress` slicing `reviews.slice(alreadySaved)`).
 * - Retry sessions earn 0 XP & 0 SRS (G4 / L2-12); missing-audio sessions emit 0 cards/reviews (SR-22).
 */
export function buildL2SessionSavePayload(
  state: L2SessionState,
  existingCards: ReadonlyMap<string, SRSCard> = new Map(),
  nowDate: Date = new Date(),
  options: { audioMissing?: boolean } = {},
): SessionSavePayload {
  const nowMs = nowDate.getTime();
  const endedAt = state.endedAt ?? nowMs;
  const updatedCardsMap = new Map<string, SRSCard>();
  const reviews: Array<Omit<ReviewRecord, 'id'>> = [];
  const attemptItems: AttemptItem[] = [];
  const skipSrs = options.audioMissing === true || state.isRetry === true;

  // Khôi phục số đếm lỗi chính tả đầu phiên (trước câu 1) để phát `vocab:<slug>#listen_spell`
  // theo đúng thứ tự thời gian từng câu (giữ `reviews` 100% append-only qua các lượt saveProgress).
  const runningSpelling = new Map<string, number>();
  const emittedListenSpell = new Set<string>();
  if (!skipSrs) {
    const sessionWordDelta = new Map<string, number>();
    for (const r of state.results) {
      for (const w of r.spellingWrongWords) {
        sessionWordDelta.set(w, (sessionWordDelta.get(w) ?? 0) + 1);
      }
    }
    for (const [w, totalCnt] of Object.entries(state.spellingErrorCounts)) {
      const initialCnt = Math.max(0, totalCnt - (sessionWordDelta.get(w) ?? 0));
      if (initialCnt > 0) runningSpelling.set(w, initialCnt);
    }
  }

  const emitListenSpellCard = (word: string) => {
    const slug = slugifyWord(word);
    if (!slug || emittedListenSpell.has(slug)) return;
    emittedListenSpell.add(slug);
    const vocabItemId = `vocab:${slug}`;
    const cardId = makeCardId(vocabItemId, 'listen_spell');
    const existing = updatedCardsMap.get(cardId) ?? existingCards.get(cardId);
    const baseCard =
      existing ??
      createNewCard(vocabItemId, 'listen_spell', {
        now: nowDate,
        unlocked: true,
        source: 'dictation',
      });
    const scheduled = scheduleCard(baseCard, Rating.Again, nowDate);
    updatedCardsMap.set(cardId, scheduled.card);
    reviews.push({
      cardId,
      rating: Rating.Again,
      correct: false,
      hintUsed: false,
      durationMs: 0,
      ts: endedAt,
      gameId: 'l2',
      prevState: scheduled.prevState,
    });
  };

  // REVIEW-B #3: nếu initialSpellingCounts đã có từ >= 2 từ đầu phiên, phát TRƯỚC vòng lặp results để giữ reviews 100% append-only
  if (!skipSrs) {
    for (const [word, initialCnt] of runningSpelling.entries()) {
      if (initialCnt >= L2_SPELLING_CARD_THRESHOLD) {
        emitListenSpellCard(word);
      }
    }
  }

  for (const r of state.results) {
    attemptItems.push({
      itemId: r.itemId,
      correct: r.effectiveScore >= L2_PROMOTION_SCORE_THRESHOLD,
      responseTimeMs: r.durationMs,
    });

    if (skipSrs) continue;

    const cardId = makeCardId(r.itemId, 'dict_full');
    const existing = updatedCardsMap.get(cardId) ?? existingCards.get(cardId);
    const shouldPersistDictCard =
      r.effectiveScore < L2_SRS_CREATE_THRESHOLD || existing !== undefined;

    if (shouldPersistDictCard) {
      const baseCard =
        existing ??
        createNewCard(r.itemId, 'dict_full', {
          now: nowDate,
          unlocked: true,
          source: 'dictation',
        });
      const scheduled = scheduleCard(baseCard, r.srsRating, nowDate);
      updatedCardsMap.set(cardId, scheduled.card);
      reviews.push({
        cardId,
        rating: r.srsRating,
        correct: r.srsRating !== Rating.Again,
        hintUsed: r.slowPlayUsed,
        durationMs: r.durationMs,
        ts: endedAt,
        gameId: 'l2',
        prevState: scheduled.prevState,
      });
    }

    // Phát thẻ `vocab:<slug>#listen_spell` ngay tại câu làm từ chạm ngưỡng >= 2 lỗi
    for (const word of r.spellingWrongWords) {
      const nextCount = (runningSpelling.get(word) ?? 0) + 1;
      runningSpelling.set(word, nextCount);
      if (nextCount >= L2_SPELLING_CARD_THRESHOLD) {
        emitListenSpellCard(word);
      }
    }
  }

  const highScoreCount = state.results.filter(
    (r) => r.effectiveScore >= L2_PROMOTION_SCORE_THRESHOLD,
  ).length;

  return {
    attempt: {
      gameId: 'l2',
      mode: state.examMode ? 'exam' : 'training',
      startedAt: state.startedAt,
      endedAt,
      score: highScoreCount,
      total: state.results.length,
      xp: state.isRetry || state.examMode ? 0 : state.totalXp,
      items: attemptItems,
    },
    updatedCards: Array.from(updatedCardsMap.values()),
    reviews,
    xpOptions: { isRetry: state.isRetry },
  };
}
