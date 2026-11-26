import { detectEndingError } from './align';
import { normalizeText } from './normalize';
import { areSpellingVariants } from './spellingVariants';

/**
 * Các cặp biến đổi hình thái bất quy tắc (số ít/nhiều & thì động từ) có khoảng cách ký tự nhỏ (thường d=1)
 * KHÔNG ĐƯỢC tha lỗi như trượt phím.
 */
const IRREGULAR_MORPHOLOGY_PAIRS: ReadonlyArray<readonly [string, string]> = [
  // Số ít <-> số nhiều bất quy tắc
  ['man', 'men'],
  ['woman', 'women'],
  ['child', 'children'],
  ['foot', 'feet'],
  ['tooth', 'teeth'],
  ['goose', 'geese'],
  ['mouse', 'mice'],
  ['louse', 'lice'],
  ['person', 'people'],
  ['ox', 'oxen'],
  ['analysis', 'analyses'],
  ['axis', 'axes'],
  ['basis', 'bases'],
  ['crisis', 'crises'],
  ['diagnosis', 'diagnoses'],
  ['ellipsis', 'ellipses'],
  ['hypothesis', 'hypotheses'],
  ['neurosis', 'neuroses'],
  ['oasis', 'oases'],
  ['paralysis', 'paralyses'],
  ['parenthesis', 'parentheses'],
  ['prognosis', 'prognoses'],
  ['synopsis', 'synopses'],
  ['synthesis', 'syntheses'],
  ['thesis', 'theses'],
  ['phenomenon', 'phenomena'],
  ['criterion', 'criteria'],
  ['curriculum', 'curricula'],
  ['datum', 'data'],
  ['medium', 'media'],
  ['bacterium', 'bacteria'],
  ['memorandum', 'memoranda'],
  ['millennium', 'millennia'],
  ['stratum', 'strata'],
  ['cactus', 'cacti'],
  ['focus', 'foci'],
  ['fungus', 'fungi'],
  ['nucleus', 'nuclei'],
  ['radius', 'radii'],
  ['stimulus', 'stimuli'],
  ['syllabus', 'syllabi'],
  ['alumnus', 'alumni'],
  ['index', 'indices'],
  ['appendix', 'appendices'],
  ['matrix', 'matrices'],
  ['vertex', 'vertices'],
  ['formula', 'formulae'],
  ['alga', 'algae'],
  ['antenna', 'antennae'],
  ['larva', 'larvae'],
  ['vertebra', 'vertebrae'],
  ['wolf', 'wolves'],
  ['knife', 'knives'],
  ['life', 'lives'],
  ['wife', 'wives'],
  ['leaf', 'leaves'],
  ['half', 'halves'],
  ['shelf', 'shelves'],
  ['self', 'selves'],
  ['calf', 'calves'],
  ['loaf', 'loaves'],
  ['thief', 'thieves'],
  ['scarf', 'scarves'],
  // Biến đổi thì động từ bất quy tắc (d=1 dễ lọt qua Levenshtein)
  ['began', 'begun'],
  ['begin', 'began'],
  ['begin', 'begun'],
  ['drank', 'drunk'],
  ['drink', 'drank'],
  ['drink', 'drunk'],
  ['sang', 'sung'],
  ['sing', 'sang'],
  ['swam', 'swum'],
  ['swim', 'swam'],
  ['rang', 'rung'],
  ['ring', 'rang'],
  ['sank', 'sunk'],
  ['sink', 'sank'],
  ['shrank', 'shrunk'],
  ['shrink', 'shrank'],
  ['sprang', 'sprung'],
  ['spring', 'sprang'],
  ['stank', 'stunk'],
  ['wrote', 'write'],
  ['drove', 'drive'],
  ['chose', 'choose'],
  ['fell', 'fall'],
  ['held', 'hold'],
  ['knew', 'know'],
  ['grew', 'grow'],
  ['threw', 'throw'],
  ['blew', 'blow'],
  ['drew', 'draw'],
  ['came', 'come'],
  ['became', 'become'],
  ['spent', 'spend'],
  ['sent', 'send'],
  ['lent', 'lend'],
  ['bent', 'bend'],
  ['built', 'build'],
  ['dealt', 'deal'],
  ['felt', 'feel'],
  ['kept', 'keep'],
  ['slept', 'sleep'],
  ['swept', 'sweep'],
  ['wept', 'weep'],
  ['meant', 'mean'],
  ['learnt', 'learn'],
  ['burnt', 'burn'],
  ['dreamt', 'dream'],
  ['spelt', 'spell'],
  ['spilt', 'spill'],
  ['spoilt', 'spoil'],
  ['smelt', 'smell'],
  ['lost', 'lose'],
  ['shot', 'shoot'],
  ['forgot', 'forget'],
  ['forgave', 'forgive'],
  ['forbade', 'forbid'],
  ['gave', 'give'],
  ['woke', 'wake'],
  ['awoke', 'awake'],
  ['arose', 'arise'],
  ['rode', 'ride'],
  ['rose', 'rise'],
  ['strode', 'stride'],
  ['shone', 'shine'],
  ['slid', 'slide'],
  ['hid', 'hide'],
  ['bit', 'bite'],
];

const IRREGULAR_PAIR_KEYS = new Set<string>();
for (const [a, b] of IRREGULAR_MORPHOLOGY_PAIRS) {
  IRREGULAR_PAIR_KEYS.add(`${a}|${b}`);
  IRREGULAR_PAIR_KEYS.add(`${b}|${a}`);
}

const NEGATION_PREFIXES = ['un', 'in', 'im', 'il', 'ir', 'dis', 'non', 'mis', 'de', 'a'] as const;

export function isIrregularMorphologyPair(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb || na === nb) return false;
  return IRREGULAR_PAIR_KEYS.has(`${na}|${nb}`);
}

/**
 * Phát hiện khác biệt tiền tố phủ định (`un-/in-/im-/il-/ir-/dis-/non-/mis-/de-/a-`),
 * kể cả hai dạng đối lập nhau cùng gốc (vd `inaccurate` vs `unaccurate`, `moral` vs `amoral`, `happy` vs `unhappy`).
 */
export function isNegationPrefixDifference(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb || na === nb) return false;

  const checkAddRemove = (longer: string, shorter: string): boolean => {
    if (shorter.length < 3) return false;
    for (const p of NEGATION_PREFIXES) {
      if (longer === `${p}${shorter}`) return true;
    }
    return false;
  };

  if (checkAddRemove(na, nb) || checkAddRemove(nb, na)) return true;

  // Hai tiền tố phủ định khác nhau gắn vào cùng một thân từ dài >= 4 (vd in-/un-, im-/un-)
  for (const p1 of NEGATION_PREFIXES) {
    if (!na.startsWith(p1)) continue;
    const stem1 = na.slice(p1.length);
    if (stem1.length < 4) continue;
    for (const p2 of NEGATION_PREFIXES) {
      if (p1 === p2 || !nb.startsWith(p2)) continue;
      const stem2 = nb.slice(p2.length);
      if (stem1 === stem2) return true;
    }
  }
  return false;
}

/**
 * Kiểm tra liệu cặp từ có khác nhau ở đuôi ngữ pháp, số ít/nhiều bất quy tắc, thì động từ hay tiền tố phủ định không.
 */
function hasGrammaticalShieldBlock(expected: string, actual: string): boolean {
  if (detectEndingError(expected, actual) !== null) return true;
  if (isIrregularMorphologyPair(expected, actual)) return true;
  if (isNegationPrefixDifference(expected, actual)) return true;

  // Nếu là cụm nhiều từ cùng số từ: kiểm tra từng cặp từ lệch nhau
  const expWords = expected.split(' ');
  const actWords = actual.split(' ');
  if (expWords.length > 1 && expWords.length === actWords.length) {
    for (let i = 0; i < expWords.length; i++) {
      if (expWords[i] === actWords[i]) continue;
      if (
        detectEndingError(expWords[i], actWords[i]) !== null ||
        isIrregularMorphologyPair(expWords[i], actWords[i]) ||
        isNegationPrefixDifference(expWords[i], actWords[i])
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Character-level Damerau-Levenshtein distance (treats adjacent transposition as 1 edit).
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

/**
 * Kiểm tra lỗi trượt phím nhẹ chuẩn Chặng 3A (`02 §1`):
 * - Khoảng cách Damerau–Levenshtein `d === 1` trên từ dài `>= 5` ký tự (tùy chỉnh qua `minLength`)
 * - Loại trừ hoàn toàn lỗi thiếu/thừa đuôi ngữ pháp (`-s/-es/-ed/-ing/'s` qua `detectEndingError`),
 *   đổi số ít/nhiều hoặc động từ bất quy tắc (`woman/women`, `analysis/analyses`...), và tiền tố phủ định (`un-/in-/dis-`).
 */
export function checkMinorTypo(
  expected: string,
  actual: string,
  minLength = 5,
): boolean {
  const ne = normalizeText(expected);
  const na = normalizeText(actual);
  if (!ne || !na || ne === na) return false;
  if (areSpellingVariants(ne, na)) return false;
  if (/^\d+$/.test(ne) || /^\d+$/.test(na)) return false;
  if (Math.min(ne.length, na.length) < minLength) return false;
  if (levenshteinDistance(ne, na) !== 1) return false;
  if (hasGrammaticalShieldBlock(ne, na)) return false;
  return true;
}

export function isMinorTypo(a: string, b: string, maxDistance = 1): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb || na === nb) return false;
  if (areSpellingVariants(na, nb)) return false;
  if (/^\d+$/.test(na) || /^\d+$/.test(nb)) return false;
  if (Math.min(na.length, nb.length) < 4) return false;
  const dist = levenshteinDistance(na, nb);
  if (dist <= 0 || dist > maxDistance) return false;
  if (hasGrammaticalShieldBlock(na, nb)) return false;
  return true;
}

export type AnswerMatchStatus =
  | 'exact'
  | 'spelling_variant'
  | 'minor_typo_retry'
  | 'ending_error'
  | 'wrong';

export interface AnswerMatchOptions {
  /** Allow 1-edit minor typo (e.g. for V1 training recall, NOT exam mode). */
  allowMinorTypo?: boolean;
  /** Accept UK/US spelling variants (default true). */
  acceptSpellingVariants?: boolean;
  /** Strip leading articles a/an/the when comparing (default false). */
  ignoreLeadingArticle?: boolean;
}

export interface AnswerMatchResult {
  matched: boolean;
  exact: boolean;
  isSpellingVariant: boolean;
  isTypo: boolean;
  distance: number;
  matchedAccepted?: string;
  /** Trạng thái chi tiết: `'minor_typo_retry'` cho phép gõ lại không phạt FSRS, `'ending_error'` bắt lỗi đuôi ngữ pháp. */
  status?: AnswerMatchStatus;
}

function stripLeadingArticle(s: string): string {
  return s.replace(/^(the|a|an)\s+/i, '').trim();
}

export function matchAnswer(
  input: string,
  acceptedList: readonly string[],
  options: AnswerMatchOptions = {},
): AnswerMatchResult {
  const {
    allowMinorTypo = false,
    acceptSpellingVariants = true,
    ignoreLeadingArticle = false,
  } = options;

  const normInput = normalizeText(input);
  if (!normInput || acceptedList.length === 0) {
    return {
      matched: false,
      exact: false,
      isSpellingVariant: false,
      isTypo: false,
      distance: Infinity,
      status: 'wrong',
    };
  }

  const compareInput = ignoreLeadingArticle ? stripLeadingArticle(normInput) : normInput;

  // Pass 1: exact normalized match
  for (const acc of acceptedList) {
    const normAcc = normalizeText(acc);
    const compareAcc = ignoreLeadingArticle ? stripLeadingArticle(normAcc) : normAcc;
    if (compareInput === compareAcc) {
      return {
        matched: true,
        exact: true,
        isSpellingVariant: false,
        isTypo: false,
        distance: 0,
        matchedAccepted: acc,
        status: 'exact',
      };
    }
  }

  // Pass 2: UK/US spelling variant match
  if (acceptSpellingVariants) {
    for (const acc of acceptedList) {
      const compareAcc = ignoreLeadingArticle
        ? stripLeadingArticle(normalizeText(acc))
        : normalizeText(acc);
      if (areSpellingVariants(compareInput, compareAcc)) {
        return {
          matched: true,
          exact: false,
          isSpellingVariant: true,
          isTypo: false,
          distance: 0,
          matchedAccepted: acc,
          status: 'spelling_variant',
        };
      }
    }
  }

  // Pass 3: compute minimum character distance for typo detection (có khiên bảo vệ đuôi ngữ pháp)
  let bestDist = Infinity;
  let bestAcc: string | undefined;
  let bestCompareAcc = '';
  for (const acc of acceptedList) {
    const compareAcc = ignoreLeadingArticle
      ? stripLeadingArticle(normalizeText(acc))
      : normalizeText(acc);
    const dist = levenshteinDistance(compareInput, compareAcc);
    if (dist < bestDist) {
      bestDist = dist;
      bestAcc = acc;
      bestCompareAcc = compareAcc;
    }
  }

  const hasEndingErr =
    bestAcc !== undefined && detectEndingError(bestCompareAcc, compareInput) !== null;
  const minorTypo =
    bestAcc !== undefined &&
    bestDist === 1 &&
    checkMinorTypo(bestCompareAcc, compareInput);

  if (allowMinorTypo && minorTypo) {
    return {
      matched: true,
      exact: false,
      isSpellingVariant: false,
      isTypo: true,
      distance: bestDist,
      matchedAccepted: bestAcc,
      status: 'minor_typo_retry',
    };
  }

  return {
    matched: false,
    exact: false,
    isSpellingVariant: false,
    isTypo: minorTypo,
    distance: bestDist,
    matchedAccepted: bestAcc,
    status: minorTypo ? 'minor_typo_retry' : hasEndingErr ? 'ending_error' : 'wrong',
  };
}
