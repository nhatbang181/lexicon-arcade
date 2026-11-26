import type { ErrorBoss } from '../../core/boss/engine';
import {
  ERROR_BOSS_TAXONOMY,
  getTaxonomyItem,
  type ErrorBossTaxonomyItem,
} from '../../core/boss/taxonomy';
import { lintSurfaceText, type SurfaceLintReport } from '../../core/text/surfaceLint';
import type { BossBaitItem } from './n1Loader';

// ---------------------------------------------------------------------------
// N1 Error Boss — 3-Round Arena Pure Engine (20-DANH-MUC-GAME.md §3.14)
// Round 1 (6 Qs): Fast Spot — tap the word/phrase containing `errorSpan`
// Round 2 (5 Qs): Guided Fix + Rule Weapon (`ruleVi <= 20 words` bonus DMG)
// Round 3 (3 Qs): Rewrite real user error quotes (or high-tier baits) + surfaceLint
// ---------------------------------------------------------------------------

export const ROUND1_COUNT = 6;
export const ROUND2_COUNT = 5;
export const ROUND3_COUNT = 3;

export const ROUND1_HIT_DAMAGE = 5;
export const ROUND2_BASE_DAMAGE = 7;
export const ROUND2_WEAPON_BONUS_DAMAGE = 4;
export const ROUND3_HIT_DAMAGE = 12;

export interface WordToken {
  index: number;
  text: string;
  start: number;
  end: number;
  isErrorToken: boolean;
}

export interface Round1Question {
  id: string;
  code: string;
  wrongSentence: string;
  errorSpan: string;
  tokens: WordToken[];
  fixedSentence: string;
  explainVi: string;
}

export interface WeaponRuleOption {
  code: string;
  ruleVi: string;
  titleVi: string;
  isCorrectRule: boolean;
}

export interface Round2Question {
  id: string;
  code: string;
  wrongSentence: string;
  errorSpan: string;
  correctReplacement: string;
  choices: string[];
  correctChoiceIndex: number;
  fixedSentence: string;
  explainVi: string;
  weapons: WeaponRuleOption[];
}

export interface Round3Question {
  id: string;
  code: string;
  source: 'user_quote' | 'bait';
  wrongSentence: string;
  errorSpan?: string;
  fixedSentences: string[];
  explainVi: string;
}

export interface ArenaPlan {
  bossCode: string;
  round1: Round1Question[];
  round2: Round2Question[];
  round3: Round3Question[];
}

export function normalizeCompareText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”"']/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tokenize sentence into individual words and flag every word overlapping `errorSpan`.
 * Zero boundary leakage: every word looks identical before tapping.
 */
export function tokenizeSentenceForTap(sentence: string, errorSpan: string): WordToken[] {
  const lowerSentence = sentence.toLowerCase();
  const lowerSpan = errorSpan.trim().toLowerCase();
  const spanStart = lowerSpan ? lowerSentence.indexOf(lowerSpan) : -1;
  const spanEnd = spanStart >= 0 ? spanStart + lowerSpan.length : -1;

  const tokens: WordToken[] = [];
  const wordRe = /\S+/g;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = wordRe.exec(sentence)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const overlaps =
      spanStart >= 0 && Math.max(start, spanStart) < Math.min(end, spanEnd);
    tokens.push({
      index: idx++,
      text: match[0],
      start,
      end,
      isErrorToken: overlaps,
    });
  }

  // Fallback if errorSpan had minor punctuation mismatch: mark token with highest substring match
  if (tokens.length > 0 && !tokens.some((t) => t.isErrorToken) && lowerSpan) {
    const spanWords = new Set(normalizeCompareText(lowerSpan).split(' ').filter(Boolean));
    for (const tok of tokens) {
      const clean = normalizeCompareText(tok.text);
      if (clean && spanWords.has(clean)) {
        tok.isErrorToken = true;
      }
    }
  }

  return tokens;
}

/**
 * Derive the corrected phrase that replaces `errorSpan` inside `wrongSentence` to produce `fixedSentence`.
 */
export function deriveFixReplacement(
  wrongSentence: string,
  errorSpan: string,
  fixedSentence: string,
): string {
  const idx = wrongSentence.toLowerCase().indexOf(errorSpan.trim().toLowerCase());
  if (idx < 0) return fixedSentence;

  const prefix = wrongSentence.slice(0, idx);
  const suffix = wrongSentence.slice(idx + errorSpan.trim().length);

  if (
    fixedSentence.toLowerCase().startsWith(prefix.toLowerCase()) &&
    fixedSentence.toLowerCase().endsWith(suffix.toLowerCase())
  ) {
    const mid = fixedSentence.slice(prefix.length, fixedSentence.length - suffix.length).trim();
    if (mid.length > 0) return mid;
  }

  // Word-level common prefix/suffix fallback
  const wWords = wrongSentence.trim().split(/\s+/);
  const fWords = fixedSentence.trim().split(/\s+/);
  let p = 0;
  while (p < wWords.length && p < fWords.length && wWords[p].toLowerCase() === fWords[p].toLowerCase()) {
    p++;
  }
  let s = 0;
  while (
    s < wWords.length - p &&
    s < fWords.length - p &&
    wWords[wWords.length - 1 - s].toLowerCase() === fWords[fWords.length - 1 - s].toLowerCase()
  ) {
    s++;
  }
  const diffSlice = fWords.slice(p, fWords.length - s).join(' ').replace(/[.,;:!?]+$/, '').trim();
  return diffSlice || fixedSentence;
}

/**
 * Deterministic shuffle seeded by a string key so UI stays stable across renders & tests.
 */
function deterministicOrder<T>(items: readonly T[], seed: string): T[] {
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

/**
 * Shorten `ruleVi` cleanly to <= 20 words for Rule Weapon chips.
 */
export function compactWeaponRuleVi(ruleVi: string): string {
  const words = ruleVi.trim().split(/\s+/);
  if (words.length <= 20) return ruleVi.trim();
  return `${words.slice(0, 19).join(' ')}…`;
}

export function buildWeaponRuleOptions(bossCode: string, seed: string): WeaponRuleOption[] {
  const target = getTaxonomyItem(bossCode);
  if (!target) return [];

  const distractors: ErrorBossTaxonomyItem[] = [];
  for (const confCode of target.confusableWith) {
    const item = getTaxonomyItem(confCode);
    if (item && item.code !== target.code) distractors.push(item);
  }
  for (const item of ERROR_BOSS_TAXONOMY) {
    if (distractors.length >= 2) break;
    if (
      item.code !== target.code &&
      !distractors.some((d) => d.code === item.code) &&
      item.bossFamily === target.bossFamily
    ) {
      distractors.push(item);
    }
  }
  for (const item of ERROR_BOSS_TAXONOMY) {
    if (distractors.length >= 2) break;
    if (item.code !== target.code && !distractors.some((d) => d.code === item.code)) {
      distractors.push(item);
    }
  }

  const options: WeaponRuleOption[] = [
    {
      code: target.code,
      titleVi: target.titleVi,
      ruleVi: compactWeaponRuleVi(target.ruleVi),
      isCorrectRule: true,
    },
    ...distractors.slice(0, 2).map((d) => ({
      code: d.code,
      titleVi: d.titleVi,
      ruleVi: compactWeaponRuleVi(d.ruleVi),
      isCorrectRule: false,
    })),
  ];

  return deterministicOrder(options, `weapon:${seed}`);
}

function buildFixChoices(bait: BossBaitItem): { choices: string[]; correctReplacement: string; correctIndex: number } {
  const correctReplacement = deriveFixReplacement(
    bait.wrongSentence,
    bait.errorSpan,
    bait.fixedSentences[0],
  );
  const seen = new Set<string>([correctReplacement.toLowerCase()]);
  const pool: string[] = [correctReplacement];

  const addCandidate = (raw: string) => {
    const c = raw.trim();
    if (!c || c.length > 72) return;
    const key = c.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    pool.push(c);
  };

  // Original error span is a strong distractor (learner shouldn't keep the error)
  addCandidate(bait.errorSpan);
  for (const ch of bait.clueChoices) {
    if (ch.toLowerCase() === 'no change needed') {
      addCandidate('Giữ nguyên không đổi');
    } else if (ch.length <= 54) {
      addCandidate(ch);
    }
  }

  // Ensure at least 3 clean options
  if (pool.length < 3) addCandidate('Giữ nguyên không đổi');
  if (pool.length < 3) addCandidate(`${bait.errorSpan} (thêm mạo từ)`);

  const ordered = deterministicOrder(pool.slice(0, 3), `fix:${bait.id}`);
  return {
    choices: ordered,
    correctReplacement,
    correctIndex: ordered.findIndex((c) => c.toLowerCase() === correctReplacement.toLowerCase()),
  };
}

/**
 * Construct a complete 3-round Arena plan (6 + 5 + 3 questions) for a live Boss.
 */
export function buildArenaPlan(
  boss: ErrorBoss,
  allBaits: readonly BossBaitItem[],
): ArenaPlan {
  const exactPool = allBaits.filter((b) => b.code === boss.code);
  const familyPool = allBaits.filter((b) => b.bossFamily === boss.family && b.code !== boss.code);
  const combined = [...exactPool, ...familyPool];

  const pickAt = (idx: number): BossBaitItem =>
    combined[idx % Math.max(1, combined.length)] ?? allBaits[idx % allBaits.length];

  const round1: Round1Question[] = Array.from({ length: ROUND1_COUNT }, (_, i) => {
    const bait = pickAt(i);
    return {
      id: `r1:${bait.id}:${i}`,
      code: bait.code,
      wrongSentence: bait.wrongSentence,
      errorSpan: bait.errorSpan,
      tokens: tokenizeSentenceForTap(bait.wrongSentence, bait.errorSpan),
      fixedSentence: bait.fixedSentences[0],
      explainVi: bait.explainVi,
    };
  });

  const round2: Round2Question[] = Array.from({ length: ROUND2_COUNT }, (_, i) => {
    const bait = pickAt(ROUND1_COUNT + i);
    const { choices, correctReplacement, correctIndex } = buildFixChoices(bait);
    return {
      id: `r2:${bait.id}:${i}`,
      code: bait.code,
      wrongSentence: bait.wrongSentence,
      errorSpan: bait.errorSpan,
      correctReplacement,
      choices,
      correctChoiceIndex: Math.max(0, correctIndex),
      fixedSentence: bait.fixedSentences[0],
      explainVi: bait.explainVi,
      weapons: buildWeaponRuleOptions(boss.code, `${bait.id}:${i}`),
    };
  });

  // Round 3: Prioritize Bang's real error quotes first, then top up with baits
  const round3: Round3Question[] = [];
  const tax = getTaxonomyItem(boss.code);

  for (let i = 0; i < boss.recentQuotes.length && round3.length < ROUND3_COUNT; i++) {
    const quote = boss.recentQuotes[i].trim();
    if (quote.length < 12) continue;
    round3.push({
      id: `r3:user:${i}`,
      code: boss.code,
      source: 'user_quote',
      wrongSentence: quote,
      fixedSentences: [],
      explainVi: tax
        ? `Câu thật từ bài viết của bạn — áp dụng quy tắc: ${tax.ruleVi}`
        : 'Viết lại câu thật từ bài của bạn cho sạch lỗi ngữ pháp.',
    });
  }

  let baitOffset = ROUND1_COUNT + ROUND2_COUNT;
  while (round3.length < ROUND3_COUNT) {
    const bait = pickAt(baitOffset++);
    round3.push({
      id: `r3:${bait.id}:${round3.length}`,
      code: bait.code,
      source: 'bait',
      wrongSentence: bait.wrongSentence,
      errorSpan: bait.errorSpan,
      fixedSentences: bait.fixedSentences,
      explainVi: bait.explainVi,
    });
  }

  return {
    bossCode: boss.code,
    round1,
    round2,
    round3,
  };
}

export interface Round3CheckResult {
  passed: boolean;
  surfaceReport: SurfaceLintReport;
  feedbackVi: string;
}

/**
 * Evaluate Round 3 free rewrite using deterministic rule checks + `lintSurfaceText`.
 */
export function evaluateRound3Rewrite(
  userText: string,
  question: Round3Question,
): Round3CheckResult {
  const trimmed = userText.trim();
  const surfaceReport = lintSurfaceText(trimmed);

  if (trimmed.length < 10) {
    return {
      passed: false,
      surfaceReport,
      feedbackVi: 'Hãy viết lại trọn vẹn cả câu trước khi kiểm tra.',
    };
  }

  const normUser = normalizeCompareText(trimmed);
  const normWrong = normalizeCompareText(question.wrongSentence);

  if (normUser === normWrong) {
    return {
      passed: false,
      surfaceReport,
      feedbackVi: 'Câu vẫn y hệt câu sai ban đầu — hãy sửa chỗ chứa lỗi nhé.',
    };
  }

  // Exact match with any canonical fixed sentence
  if (question.fixedSentences.some((fs) => normalizeCompareText(fs) === normUser)) {
    return {
      passed: surfaceReport.issues.length === 0,
      surfaceReport,
      feedbackVi:
        surfaceReport.issues.length === 0
          ? 'Chuẩn xác! Câu đã sạch lỗi ngữ pháp và lỗi bề mặt.'
          : 'Đúng ý sửa lỗi chính, nhưng còn lỗi bề mặt nhỏ (viết hoa/chính tả) — xem gợi ý bên dưới.',
    };
  }

  // Check if the faulty `errorSpan` is still present verbatim when it shouldn't be
  if (question.errorSpan) {
    const normSpan = normalizeCompareText(question.errorSpan);
    const fixedStillHasSpan = question.fixedSentences.some((fs) =>
      normalizeCompareText(fs).includes(normSpan),
    );
    if (!fixedStillHasSpan && normSpan.length >= 3 && normUser.includes(normSpan)) {
      return {
        passed: false,
        surfaceReport,
        feedbackVi: `Cụm lỗi "${question.errorSpan}" vẫn còn nguyên trong câu — hãy sửa cụm này.`,
      };
    }
  }

  // Token overlap check against canonical fixed sentence (if bait) or original quote (if user_quote)
  const refNorm =
    question.fixedSentences.length > 0 ? normalizeCompareText(question.fixedSentences[0]) : normWrong;
  const refWords = refNorm.split(' ').filter(Boolean);
  const userSet = new Set(normUser.split(' ').filter(Boolean));
  const overlapCount = refWords.filter((w) => userSet.has(w)).length;
  const overlapRatio = refWords.length > 0 ? overlapCount / refWords.length : 0;

  if (overlapRatio < 0.55) {
    return {
      passed: false,
      surfaceReport,
      feedbackVi: 'Câu viết lại đang lệch quá xa nghĩa câu gốc — giữ nguyên ý chính và chỉ sửa lỗi ngữ pháp.',
    };
  }

  if (surfaceReport.issues.length > 0) {
    return {
      passed: false,
      surfaceReport,
      feedbackVi: `Phát hiện ${surfaceReport.issues.length} lỗi bề mặt (${surfaceReport.issues[0].messageVi}). Sửa gọn để ghi đòn chuẩn!`,
    };
  }

  return {
    passed: true,
    surfaceReport,
    feedbackVi:
      question.source === 'user_quote'
        ? 'Tuyệt vời! Bạn đã tự sửa sạch câu sai thật từ bài viết của chính mình.'
        : 'Đạt chuẩn! Lỗi đã được xử lý gọn và không còn lỗi bề mặt.',
  };
}

export function computeRound2Damage(fixCorrect: boolean, weaponCorrect: boolean): number {
  if (!fixCorrect) return 0;
  return weaponCorrect
    ? ROUND2_BASE_DAMAGE + ROUND2_WEAPON_BONUS_DAMAGE
    : ROUND2_BASE_DAMAGE;
}
