import {
  awardMasteryXp,
  claimDailyMasteryXpInDb,
  readDailyMasteryXpEarnedInDb,
  type MasteryXpAwardResult,
} from '../../core/gamification/xp';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import {
  db as defaultDb,
  type LexiconV3DB,
  type N4EncounterRecord,
} from '../../core/storage/db';
import type { LexIndexView } from '../../core/storage/shardLoader';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import type { PersonalVocabRecord } from '../../core/vocab/types';
import type { N4Article, N4ComprehensionQuestion } from './n4Loader';

export const MAX_DIG_LOOKUPS = 5;
export const N4_SOURCE_LOOPS_KV_KEY = 'n4_source_loops';
export const N4_KNOWN_WORDS_PROGRESS_KV_KEY = 'n4_known_words_progress';
export const N4_KNOWN_WORDS_MILESTONE = 500;
export const N4_SOURCE_LOOP_TARGET = 5;

export type N4RecommendedMode = 'flow' | 'dig' | 'stretch';

export interface KnownWordMeterResult {
  coverageRatio: number;
  coveragePct: number;
  knownTokenEstimate: number;
  totalUniqueTokens: number;
  recommendedMode: N4RecommendedMode;
  recommendationVi: string;
  source: 'lex_idx_cards' | 'cards_plus_band' | 'band_fallback';
}

export interface N4LookupInfo {
  lemma: string;
  displayTerm: string;
  meaningVi: string;
  register: 'academic' | 'neutral';
  exampleEn: string;
  cefr?: string;
}

export interface N4EncounterResult {
  record: N4EncounterRecord;
  stage: 'seed_planted' | 'crystallized_to_v1' | 'already_harvested';
  createdCard: boolean;
  cardId: string | null;
}

export interface N4SourceLoopEntry {
  source: string;
  count: number;
  target: number;
  firstTs: number;
  lastTs: number;
  articleIds: string[];
}

export interface N4ComprehensionGrade {
  correct: number;
  total: number;
  accuracyPct: number;
  items: Array<{
    qid: string;
    selectedKey: string | null;
    correctKey: string;
    correct: boolean;
  }>;
}

const COMMON_FUNCTION_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for',
  'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by',
  'from', 'they', 'we', 'say', 'her', 'she', 'or', 'an', 'will', 'my', 'one',
  'all', 'would', 'there', 'their', 'what', 'so', 'up', 'out', 'if', 'about',
  'who', 'get', 'which', 'go', 'me', 'when', 'make', 'can', 'like', 'time', 'no',
  'just', 'him', 'know', 'take', 'into', 'year', 'your', 'good', 'some', 'could',
  'them', 'see', 'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its',
  'over', 'think', 'also', 'back', 'after', 'use', 'two', 'how', 'our', 'work',
  'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any', 'these', 'give',
  'day', 'most', 'us', 'is', 'are', 'was', 'were', 'been', 'being', 'has', 'had',
  'did', 'does', 'may', 'might', 'must', 'should', 'more', 'much', 'very', 'each',
  'many', 'such', 'through', 'between', 'under', 'while', 'where', 'before', 'during',
]);

export function normalizeEncounterLemma(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyN4Key(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
}

function extractArticleTokens(article: N4Article): string[] {
  const tokens: string[] = [];
  for (const para of article.paragraphs) {
    const matches = para.text.toLowerCase().match(/[a-z]{2,}(?:-[a-z]{2,})?/g);
    if (matches) tokens.push(...matches);
  }
  return tokens;
}

function pickBandCoverage(article: N4Article, userBandEstimate?: number | null): number {
  const cb = article.coverageByBand;
  const band = typeof userBandEstimate === 'number' && Number.isFinite(userBandEstimate)
    ? userBandEstimate
    : 6.5;
  if (band <= 6.0) return cb.b60;
  if (band <= 6.5) return cb.b65;
  if (band <= 7.0) return cb.b70;
  if (band <= 7.5) return cb.b75;
  return cb.b80;
}

function lookupPersonalVocabRecord(
  personalVocab:
    | ReadonlyMap<string, PersonalVocabRecord>
    | Readonly<Record<string, PersonalVocabRecord>>
    | null
    | undefined,
  itemId: string,
): PersonalVocabRecord | undefined {
  if (!personalVocab) return undefined;
  if (personalVocab instanceof Map) {
    return personalVocab.get(itemId);
  }
  return (personalVocab as Readonly<Record<string, PersonalVocabRecord>>)[itemId];
}

function extractCardKnownLemmas(
  cards: readonly SRSCard[],
  lexIndex?: LexIndexView | null,
  personalVocab?:
    | ReadonlyMap<string, PersonalVocabRecord>
    | Readonly<Record<string, PersonalVocabRecord>>
    | null,
): Set<string> {
  const known = new Set<string>();
  for (const card of cards) {
    // Thẻ đã học (reps > 0) hoặc đã đánh dấu thuộc ngày 0 (muted) đều tính là từ đã quen
    const isKnown = card.muted === true || card.reps > 0 || card.stability >= 3;
    if (!isKnown) continue;

    // BV-10: thẻ sổ từ cá nhân `pvocab:<lemmaSlug>_<senseHash6>` tra trực tiếp `lemma` từ map `personalVocab`
    if (card.itemId.startsWith('pvocab:')) {
      const pv = lookupPersonalVocabRecord(personalVocab, card.itemId);
      if (pv?.lemma) {
        const norm = normalizeEncounterLemma(pv.lemma);
        if (norm) known.add(norm);
        continue;
      }
      // Fallback an toàn bỏ hậu tố `_<senseHash6>` nếu caller chưa truyền map `personalVocab`
      const stripped = card.itemId
        .slice('pvocab:'.length)
        .replace(/_[0-9a-f]{6}$/i, '')
        .replace(/-/g, ' ');
      const cleanedPv = normalizeEncounterLemma(stripped);
      if (cleanedPv) known.add(cleanedPv);
      continue;
    }

    if (lexIndex) {
      const entry = lexIndex.getById(card.itemId);
      if (entry?.headword) {
        known.add(normalizeEncounterLemma(entry.headword));
        continue;
      }
    }

    // Fallback tách từ itemId dạng `vocab:curriculum`, `col:n4_resilient`
    const colonIdx = card.itemId.indexOf(':');
    const rawPart = colonIdx >= 0 ? card.itemId.slice(colonIdx + 1) : card.itemId;
    const cleaned = normalizeEncounterLemma(rawPart.replace(/^user_|^n4_|^n3_/, '').replace(/_/g, ' '));
    if (cleaned) known.add(cleaned);
  }
  return known;
}

/**
 * Thước đo Known-Word Meter:
 * Kết hợp `lex-idx` × `db.cards` và rơi mượt về `coverageByBand` khi chưa nạp `lex-idx` offline.
 * - `>= 95%` -> Trôi (flow)
 * - `70%..94.9%` -> Đào (dig)
 * - `< 70%` -> Stretch (gợi ý Đào chậm hoặc chọn bài vừa sức hơn)
 */
export function computeKnownWordCoverage(params: {
  article: N4Article;
  cards?: readonly SRSCard[];
  lexIndex?: LexIndexView | null;
  personalVocab?:
    | ReadonlyMap<string, PersonalVocabRecord>
    | Readonly<Record<string, PersonalVocabRecord>>
    | null;
  userBandEstimate?: number | null;
}): KnownWordMeterResult {
  const {
    article,
    cards = [],
    lexIndex = null,
    personalVocab = null,
    userBandEstimate = null,
  } = params;
  const allTokens = extractArticleTokens(article);
  const uniqueTokens = Array.from(new Set(allTokens));
  const totalUniqueTokens = uniqueTokens.length;
  const baseBandCoverage = Math.max(0.5, Math.min(0.999, pickBandCoverage(article, userBandEstimate)));

  const knownLemmas = extractCardKnownLemmas(cards, lexIndex, personalVocab);

  let coverageRatio = baseBandCoverage;
  let source: KnownWordMeterResult['source'] = 'band_fallback';

  if (lexIndex && totalUniqueTokens > 0) {
    let lexMatchedTokens = 0;
    let lexKnownByUser = 0;
    for (const token of uniqueTokens) {
      if (COMMON_FUNCTION_WORDS.has(token)) {
        lexMatchedTokens += 1;
        lexKnownByUser += 1;
        continue;
      }
      const entry = lexIndex.getByHeadword(token);
      if (entry) {
        lexMatchedTokens += 1;
        if (
          knownLemmas.has(token) ||
          entry.cefr === 'A1' ||
          entry.cefr === 'A2' ||
          entry.cefr === 'B1'
        ) {
          lexKnownByUser += 1;
        }
      } else if (knownLemmas.has(token)) {
        lexMatchedTokens += 1;
        lexKnownByUser += 1;
      }
    }

    if (lexMatchedTokens > 0) {
      const empirical = lexKnownByUser / lexMatchedTokens;
      // Pha trộn ổn định giữa độ phủ thực từ lex-idx × cards và đường nền coverageByBand
      coverageRatio = Math.max(0.55, Math.min(0.999, baseBandCoverage * 0.65 + empirical * 0.35));
      source = 'lex_idx_cards';
    }
  } else if (knownLemmas.size > 0 && totalUniqueTokens > 0) {
    let cardHits = 0;
    for (const token of uniqueTokens) {
      if (knownLemmas.has(token)) cardHits += 1;
    }
    const boost = Math.min(0.08, (cardHits / totalUniqueTokens) * 0.25);
    coverageRatio = Math.min(0.999, baseBandCoverage + boost);
    source = 'cards_plus_band';
  }

  const coveragePct = Math.round(coverageRatio * 100);
  const knownTokenEstimate = Math.round(totalUniqueTokens * coverageRatio);

  let recommendedMode: N4RecommendedMode;
  let recommendationVi: string;
  if (coverageRatio >= 0.95) {
    recommendedMode = 'flow';
    recommendationVi = 'Độ phủ ≥ 95% · Rất hợp chế độ Trôi để tăng tốc độ đọc và WPM.';
  } else if (coverageRatio >= 0.70) {
    recommendedMode = 'dig';
    recommendationVi =
      coverageRatio <= 0.85
        ? 'Độ phủ 70–85% · Điểm ngọt cho chế độ Đào (tra ≤ 5 cụm + đọc lại lần 2).'
        : 'Độ phủ 86–94% · Hợp chế độ Đào nhẹ (nhặt vài cụm đắt rồi đọc lại lần 2).';
  } else {
    recommendedMode = 'stretch';
    recommendationVi = 'Độ phủ < 70% · Bài khá thử thách, nên Đào chậm tối đa 5 cụm chính.';
  }

  return {
    coverageRatio,
    coveragePct,
    knownTokenEstimate,
    totalUniqueTokens,
    recommendedMode,
    recommendationVi,
    source,
  };
}

/**
 * Đo tốc độ đọc WPM ở chế độ Trôi (kẹp ngưỡng thời gian tối thiểu 5 giây để tránh số ảo).
 */
export function calculateReadingWpm(wordCount: number, elapsedMs: number): number {
  const safeWords = Math.max(1, wordCount);
  const safeMin = Math.max(5_000, elapsedMs) / 60_000;
  return Math.max(30, Math.min(600, Math.round(safeWords / safeMin)));
}

/**
 * Chấm 3 câu hiểu ý cuối bài ở chế độ Trôi.
 */
export function gradeComprehension(
  questions: readonly N4ComprehensionQuestion[],
  answers: Readonly<Record<string, string>>,
): N4ComprehensionGrade {
  const items = questions.map((q) => {
    const selectedKey = answers[q.qid] ?? null;
    const correct = selectedKey === q.answer;
    return {
      qid: q.qid,
      selectedKey,
      correctKey: q.answer,
      correct,
    };
  });
  const correct = items.filter((i) => i.correct).length;
  const total = items.length;
  const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;
  return { correct, total, accuracyPct, items };
}

function findSentenceContaining(article: N4Article, needle: string): string {
  const lower = needle.toLowerCase();
  for (const para of article.paragraphs) {
    const sentences = para.text.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      if (s.toLowerCase().includes(lower)) {
        return s.trim();
      }
    }
  }
  return article.paragraphs[0]?.text.slice(0, 180) ?? '';
}

/**
 * Tra nhanh từ/cụm trong bài đọc (ưu tiên `seedChunks` -> `syntacticCards.harvestChunks` -> `lexIndex`).
 */
export function lookupTermInArticle(
  article: N4Article,
  rawTerm: string,
  lexIndex?: LexIndexView | null,
): N4LookupInfo {
  const lemma = normalizeEncounterLemma(rawTerm);
  const seedMatch = article.seedChunks.find((sc) => {
    const scNorm = normalizeEncounterLemma(sc.span);
    return scNorm === lemma || (lemma.length >= 4 && scNorm.includes(lemma));
  });

  if (seedMatch) {
    return {
      lemma: normalizeEncounterLemma(seedMatch.span),
      displayTerm: seedMatch.span,
      meaningVi: seedMatch.meaningVi,
      register: seedMatch.register ?? 'academic',
      exampleEn: findSentenceContaining(article, seedMatch.span),
    };
  }

  for (const card of article.syntacticCards) {
    const chunk = card.harvestChunks.find((hc) => {
      const hcNorm = normalizeEncounterLemma(hc.span);
      return hcNorm === lemma || (lemma.length >= 4 && hcNorm.includes(lemma));
    });
    if (chunk) {
      return {
        lemma: normalizeEncounterLemma(chunk.span),
        displayTerm: chunk.span,
        meaningVi: chunk.meaningVi,
        register: chunk.register,
        exampleEn: card.fullSentence,
      };
    }
  }

  const idxEntry = lexIndex ? lexIndex.getByHeadword(lemma) : null;
  return {
    lemma,
    displayTerm: rawTerm.trim() || lemma,
    meaningVi: idxEntry
      ? `Từ mục học thuật (${idxEntry.pos || 'từ'}, bậc ${idxEntry.cefr || 'B2+'}) — xem câu ví dụ để nắm sắc thái trong ngữ cảnh.`
      : 'Từ gặp trong ngữ cảnh bài đọc — chạm lần thứ 2 ở bất kỳ bài nào sẽ tự kết tinh thành thẻ ôn V1.',
    register: 'academic',
    exampleEn: findSentenceContaining(article, lemma),
    cefr: idxEntry?.cefr,
  };
}

/**
 * Second-encounter capture qua `db.n4Encounters` (Spec §3.17):
 * - Lần 1 (`count = 1`): chỉ gieo "hạt giống" (`harvested = false`), KHÔNG tạo thẻ V1.
 * - Lần 2 ở bất kỳ bài nào (`count >= 2` và `!harvested`): tự động kết tinh thành thẻ FSRS trong V1
 *   (`userItemRepo.upsertWithCard` -> `userItems` + `cards`) và đánh dấu `harvested = true`!
 */
export async function recordN4Encounter(params: {
  term: string;
  meaningVi: string;
  exampleEn?: string;
  passageId: string;
  nowMs?: number;
  database?: LexiconV3DB;
}): Promise<N4EncounterResult> {
  const database = params.database ?? defaultDb;
  const nowMs = params.nowMs ?? Date.now();
  const lemma = normalizeEncounterLemma(params.term);
  if (!lemma) {
    throw new Error('Từ/cụm tra cứu không hợp lệ.');
  }

  const existing = await database.n4Encounters.get(lemma);

  if (!existing) {
    const record: N4EncounterRecord = {
      lemma,
      count: 1,
      passageIds: [params.passageId],
      harvested: false,
      firstSeenAt: nowMs,
      updatedAt: nowMs,
    };
    await database.n4Encounters.put(record);
    return {
      record,
      stage: 'seed_planted',
      createdCard: false,
      cardId: null,
    };
  }

  const nextPassageIds = Array.from(
    new Set([...(existing.passageIds ?? []), params.passageId]),
  );
  const nextCount = existing.count + 1;

  if (existing.harvested) {
    const updated: N4EncounterRecord = {
      ...existing,
      count: nextCount,
      passageIds: nextPassageIds,
      updatedAt: nowMs,
    };
    await database.n4Encounters.put(updated);
    const existingItemId = `col:n4_${slugifyN4Key(lemma)}`;
    return {
      record: updated,
      stage: 'already_harvested',
      createdCard: false,
      cardId: `${existingItemId}#col_gap`,
    };
  }

  // Lần gặp thứ 2 (count >= 2) -> kết tinh thành thẻ FSRS thực thụ trong V1!
  const itemId = `col:n4_${slugifyN4Key(lemma) || nowMs}`;
  const noteParts = [
    `Kết tinh tự động sau ${nextCount} lần chạm mặt ở Vườn Input N4.`,
  ];
  if (params.exampleEn) {
    noteParts.push(`Ngữ cảnh: “${params.exampleEn.slice(0, 140)}”`);
  }

  const { card, createdCard } = await userItemRepo.upsertWithCard(
    {
      id: itemId,
      kind: 'collocation',
      front: params.term.trim() || lemma,
      back: params.meaningVi.trim() || lemma,
      noteVi: noteParts.join(' '),
      source: 'n4_second_encounter',
    },
    'col_gap',
    { now: new Date(nowMs), cardSource: 'user', unlocked: true },
    database,
  );

  const crystallized: N4EncounterRecord = {
    ...existing,
    count: nextCount,
    passageIds: nextPassageIds,
    harvested: true,
    updatedAt: nowMs,
  };
  await database.n4Encounters.put(crystallized);

  return {
    record: crystallized,
    stage: 'crystallized_to_v1',
    createdCard,
    cardId: card.id,
  };
}

/**
 * Phiên nguồn (Source Loop): theo dõi 1 nguồn lặp 4–5 lần trong 5–6 ngày qua `db.kv['n4_source_loops']`.
 */
export async function loadSourceLoops(
  database: LexiconV3DB = defaultDb,
): Promise<Record<string, N4SourceLoopEntry>> {
  const row = await database.kv.get(N4_SOURCE_LOOPS_KV_KEY);
  if (row && row.value && typeof row.value === 'object' && !Array.isArray(row.value)) {
    return row.value as Record<string, N4SourceLoopEntry>;
  }
  return {};
}

export async function recordSourceLoopVisit(
  source: string,
  articleId: string,
  nowMs = Date.now(),
  database: LexiconV3DB = defaultDb,
): Promise<N4SourceLoopEntry> {
  const loops = await loadSourceLoops(database);
  const key = source.trim() || 'general';
  const prev = loops[key];
  const SIX_DAYS_MS = 6 * 86_400_000;
  const expired = prev && nowMs - prev.firstTs > SIX_DAYS_MS;

  const entry: N4SourceLoopEntry =
    prev && !expired
      ? {
          ...prev,
          count: prev.count + 1,
          lastTs: nowMs,
          articleIds: Array.from(new Set([...prev.articleIds, articleId])),
        }
      : {
          source: key,
          count: 1,
          target: N4_SOURCE_LOOP_TARGET,
          firstTs: nowMs,
          lastTs: nowMs,
          articleIds: [articleId],
        };

  await database.kv.put({
    key: N4_SOURCE_LOOPS_KV_KEY,
    value: { ...loops, [key]: entry },
  });
  return entry;
}

/**
 * Ghi nhận tiến độ từ đã biết ở N4 và cộng Mastery XP mốc `+500 từ đã biết` qua `awardMasteryXp` (INV-PED-04).
 * Khi gọi kèm `attemptRepo.saveSession`, truyền `persistDailyLedger: false` để tránh ghi đúp 2× sổ trần ngày.
 */
export async function recordN4KnownWordsAndAwardXp(params: {
  knownWordsInSession: number;
  nowMs?: number;
  database?: LexiconV3DB;
  persistDailyLedger?: boolean;
}): Promise<{
  totalKnownWords: number;
  milestonesUnlockedNow: number;
  totalAwardedXp: number;
  results: MasteryXpAwardResult[];
}> {
  const database = params.database ?? defaultDb;
  const nowMs = params.nowMs ?? Date.now();
  const added = Math.max(0, Math.round(params.knownWordsInSession));

  const progRow = await database.kv.get(N4_KNOWN_WORDS_PROGRESS_KV_KEY);
  const prev =
    progRow && progRow.value && typeof progRow.value === 'object'
      ? (progRow.value as { totalKnownWords?: number; milestonesAwarded?: number })
      : {};

  const totalKnownWords = (prev.totalKnownWords ?? 0) + added;
  const prevMilestones = prev.milestonesAwarded ?? 0;
  const targetMilestones = Math.floor(totalKnownWords / N4_KNOWN_WORDS_MILESTONE);
  const milestonesUnlockedNow = Math.max(0, targetMilestones - prevMilestones);

  const { earned: initialDaily } = await readDailyMasteryXpEarnedInDb(database, nowMs);
  let dailySoFar = initialDaily;

  const results: MasteryXpAwardResult[] = [];
  let totalAwardedXp = 0;

  if (milestonesUnlockedNow > 0) {
    for (let i = 0; i < milestonesUnlockedNow; i++) {
      const r = awardMasteryXp({
        event: 'n4_known_words_500',
        dailyXpEarnedSoFar: dailySoFar,
      });
      results.push(r);
      totalAwardedXp += r.awardedXp;
      dailySoFar = r.nextDailyCappedXp;
    }
  } else {
    results.push(
      awardMasteryXp({
        event: 'session_complete',
        dailyXpEarnedSoFar: dailySoFar,
      }),
    );
  }

  await database.kv.put({
    key: N4_KNOWN_WORDS_PROGRESS_KV_KEY,
    value: {
      totalKnownWords,
      milestonesAwarded: prevMilestones + milestonesUnlockedNow,
    },
  });

  if (params.persistDailyLedger !== false && totalAwardedXp > 0) {
    await claimDailyMasteryXpInDb(database, totalAwardedXp, nowMs);
  }

  return {
    totalKnownWords,
    milestonesUnlockedNow,
    totalAwardedXp,
    results,
  };
}
