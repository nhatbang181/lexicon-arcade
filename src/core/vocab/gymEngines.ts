import { State } from 'ts-fsrs';
import type { SRSCard } from '../srs/fsrsAdapter';
import { computeAbsenceDays } from '../srs/queue';
import { db as defaultDb, type LexiconV3DB, type ReviewRecord } from '../storage/db';
import { lintSurfaceText, type SurfaceLintReport } from '../text/surfaceLint';
import { hasRealAudioUrl, hasTinkhamConflict } from './queuePersonal';
import type { PersonalVocabRecord, VocabGymModeId } from './types';

/** Cổng độ chín bắt buộc cho Phản xạ 60s & Đấu cặp gần nghĩa (`INV-VS-05`, Tinkham/Erten guard). */
export const GYM_MATURITY_STABILITY_DAYS = 21;
/** Cổng độ chín bắt buộc cho Ghép từ viết đoạn (`INV-VS-05`, Barcroft guard). */
export const STORY_WEAVER_MIN_RECALLS = 2;
/** Thời gian ngưng mặc định giữa từ gốc và ví dụ ở Nghe rảnh tay. */
export const AUDIO_WALK_PAUSE_MS = 3000;

const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// 0. Tín hiệu van tải thật (`rv-gv1`): retention7d & absenceDays từ Dexie
// ---------------------------------------------------------------------------

export interface RealValveSignals {
  retention7d: number | null;
  absenceDays: number;
}

/** Tính tỷ lệ nhớ lượt đầu 7 ngày gần nhất từ mảng `ReviewRecord`. */
export function computeRetentionWindow(
  reviews: readonly ReviewRecord[],
  days: number,
  now: Date = new Date(),
): number | null {
  const cutoff = now.getTime() - days * DAY_MS;
  const recent = reviews.filter((r) => r.ts >= cutoff);
  if (recent.length === 0) return null;
  const correct = recent.filter((r) => r.correct).length;
  return correct / recent.length;
}

/** Đọc trực tiếp `retention7d` (từ `db.reviews`) và `absenceDays` (từ `db.profile`) cho `buildPersonalStudyQueue`. */
export async function loadRealValveSignals(
  now: Date = new Date(),
  database: LexiconV3DB = defaultDb,
): Promise<RealValveSignals> {
  const cutoff7d = now.getTime() - 7 * DAY_MS;
  const [recentReviews, profile] = await Promise.all([
    database.reviews.where('ts').aboveOrEqual(cutoff7d).toArray().catch(() => [] as ReviewRecord[]),
    database.profile.get('me').catch(() => undefined),
  ]);
  const retention7d = computeRetentionWindow(recentReviews, 7, now);
  const absenceDays = computeAbsenceDays(profile?.streak?.lastActiveDay ?? null, now);
  return { retention7d, absenceDays };
}

// ---------------------------------------------------------------------------
// Helpers chung
// ---------------------------------------------------------------------------

function isActiveRecord(rec: PersonalVocabRecord): boolean {
  return rec.deletedAt == null && rec.status === 'active';
}

function buildBestCardByItemId(cards: readonly SRSCard[]): Map<string, SRSCard> {
  const map = new Map<string, SRSCard>();
  for (const card of cards) {
    if (card.muted === true || card.suspended === true) continue;
    const prev = map.get(card.itemId);
    if (!prev || (card.stability ?? 0) > (prev.stability ?? 0)) {
      map.set(card.itemId, card);
    }
  }
  return map;
}

/**
 * Đếm số lần nhớ đúng ở bậc nhận diện/cloze cho 1 thẻ (`STORY_WEAVER_MIN_RECALLS`).
 * Nếu có truyền `reviews`, ưu tiên đếm số review `correct === true`; nếu không có log review thì dùng `card.reps`.
 */
export function getCardCorrectRecallCount(
  card: SRSCard | undefined,
  reviews?: readonly ReviewRecord[],
): number {
  if (!card || card.reps <= 0) return 0;
  if (reviews && reviews.length > 0) {
    const forCard = reviews.filter((r) => r.cardId === card.id);
    if (forCard.length > 0) {
      return forCard.filter((r) => r.correct).length;
    }
  }
  return card.reps;
}

/** Ghi tăng `exposures` thụ động (CHỈ chạm `personalVocab`, TUYỆT ĐỐI không ghi `db.cards`/`db.reviews` — `INV-VS-01`). */
export async function incrementVocabExposures(
  recordIds: readonly string[],
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<number> {
  const unique = Array.from(new Set(recordIds.filter(Boolean)));
  if (unique.length === 0) return 0;
  let updatedCount = 0;
  await database.transaction('rw', database.personalVocab, async () => {
    const rows = await database.personalVocab.bulkGet(unique);
    const toPut: PersonalVocabRecord[] = [];
    for (const row of rows) {
      if (!row || row.deletedAt != null) continue;
      toPut.push({
        ...row,
        exposures: (row.exposures ?? 0) + 1,
        updatedAt: now,
      });
    }
    if (toPut.length > 0) {
      await database.personalVocab.bulkPut(toPut);
      updatedCount = toPut.length;
    }
  });
  return updatedCount;
}

/** Ghi tăng `usedInOutputCount` khi người học vận dụng đúng từ vào bài viết (Story Weaver / W1). */
export async function incrementVocabOutputUsage(
  recordIds: readonly string[],
  database: LexiconV3DB = defaultDb,
  now: number = Date.now(),
): Promise<number> {
  const unique = Array.from(new Set(recordIds.filter(Boolean)));
  if (unique.length === 0) return 0;
  let updatedCount = 0;
  await database.transaction('rw', database.personalVocab, async () => {
    const rows = await database.personalVocab.bulkGet(unique);
    const toPut: PersonalVocabRecord[] = [];
    for (const row of rows) {
      if (!row || row.deletedAt != null) continue;
      toPut.push({
        ...row,
        usedInOutputCount: (row.usedInOutputCount ?? 0) + 1,
        updatedAt: now,
      });
    }
    if (toPut.length > 0) {
      await database.personalVocab.bulkPut(toPut);
      updatedCount = toPut.length;
    }
  });
  return updatedCount;
}

// ---------------------------------------------------------------------------
// 1. Nghe rảnh tay (`audio_walk`) — KHÔNG ghi FSRS, chỉ ghi `exposures`
// ---------------------------------------------------------------------------

export interface AudioWalkTrack {
  recordId: string;
  term: string;
  lemma: string;
  ipaUs?: string;
  meaningVi: string;
  exampleEn?: string;
  audioUsUrl?: string;
  /** True khi có MP3/M4A thật — dùng `<audio>` thuần để iOS phát nền + MediaSession (`BV-22`). */
  hasRealAudio: boolean;
  pauseMs: number;
  stability: number;
}

export interface AudioWalkPlaylistResult {
  tracks: AudioWalkTrack[];
  realAudioCount: number;
  ttsOnlyCount: number;
}

/**
 * Dựng danh sách Nghe rảnh tay (`INV-VS-01`, `INV-VS-04`, `BV-22`):
 * - Ưu tiên thẻ có MP3 thật lên trước để phát nền mượt bằng `<audio>` thuần trên iOS.
 * - Tuyệt đối không ghi vào lịch ôn khi chạy chế độ này.
 */
export function buildAudioWalkPlaylist(
  records: readonly PersonalVocabRecord[],
  cards: readonly SRSCard[],
  options: { realAudioOnly?: boolean; limit?: number } = {},
): AudioWalkPlaylistResult {
  const cardByItem = buildBestCardByItemId(cards);
  const active = records.filter(isActiveRecord);

  const tracks: AudioWalkTrack[] = active.map((rec) => {
    const card = cardByItem.get(rec.id);
    const real = hasRealAudioUrl(rec.audioUsUrl);
    return {
      recordId: rec.id,
      term: rec.term,
      lemma: rec.lemma,
      ipaUs: rec.ipaUs,
      meaningVi: rec.meaningVi,
      exampleEn: rec.sourceSentence ?? rec.extraExamples?.[0]?.en,
      audioUsUrl: real ? rec.audioUsUrl : undefined,
      hasRealAudio: real,
      pauseMs: AUDIO_WALK_PAUSE_MS,
      stability: card?.stability ?? 0,
    };
  });

  // Ưu tiên MP3 thật trước (BV-22), sau đó ưu tiên thẻ cần củng cố (stability thấp hơn)
  tracks.sort((a, b) => {
    if (a.hasRealAudio !== b.hasRealAudio) return a.hasRealAudio ? -1 : 1;
    if (Math.abs(a.stability - b.stability) > 1e-6) return a.stability - b.stability;
    return a.term.localeCompare(b.term);
  });

  const filtered = options.realAudioOnly ? tracks.filter((t) => t.hasRealAudio) : tracks;
  const sliced =
    options.limit !== undefined && options.limit >= 0 ? filtered.slice(0, options.limit) : filtered;

  const realAudioCount = sliced.filter((t) => t.hasRealAudio).length;
  return {
    tracks: sliced,
    realAudioCount,
    ttsOnlyCount: sliced.length - realAudioCount,
  };
}

// ---------------------------------------------------------------------------
// 2. Phản xạ 60 giây (`speed_60s`) — khóa cứng `stability >= 21 ngày`, KHÔNG ghi FSRS
// ---------------------------------------------------------------------------

export interface VaultSpeedMeta {
  term: string;
  meaningVi: string;
  ipaUs?: string;
}

export interface SpeedFluencyItem {
  id: string;
  cardId: string;
  recordId?: string;
  source: 'personal' | 'vault';
  term: string;
  ipaUs?: string;
  meaningVi: string;
  stability: number;
  choices: string[];
}

export interface SpeedFluencyPoolResult {
  items: SpeedFluencyItem[];
  personalMatureCount: number;
  vaultMatureCount: number;
  minStabilityDays: number;
}

const SPEED_FALLBACK_DISTRACTORS = [
  'làm trầm trọng thêm tình hình',
  'duy trì ổn định lâu dài',
  'đánh giá lại tác động',
  'thúc đẩy tăng trưởng kinh tế',
  'phân bổ nguồn lực hợp lý',
  'giảm thiểu rủi ro tiềm ẩn',
];

/**
 * Dựng bộ thẻ Phản xạ 60 giây (`INV-VS-01`, `INV-VS-05`):
 * - Khóa cứng `stability >= 21 ngày` (`20.9d` bị loại, `21.0d` đạt).
 * - Có cờ tùy chọn `includeVaultCards` để gộp thêm thẻ `vocab:*` có `stability >= 21 ngày`.
 * - Tuyệt đối KHÔNG ghi rating vào `db.cards`/`db.reviews`, chỉ tăng `exposures`.
 */
export function buildSpeedFluencyPool(
  records: readonly PersonalVocabRecord[],
  cards: readonly SRSCard[],
  options: {
    includeVaultCards?: boolean;
    vaultMetaByItemId?: ReadonlyMap<string, VaultSpeedMeta>;
  } = {},
): SpeedFluencyPoolResult {
  const cardByItem = buildBestCardByItemId(cards);
  const rawEntries: Array<{
    id: string;
    cardId: string;
    recordId?: string;
    source: 'personal' | 'vault';
    term: string;
    ipaUs?: string;
    meaningVi: string;
    stability: number;
  }> = [];

  for (const rec of records) {
    if (!isActiveRecord(rec)) continue;
    const card = cardByItem.get(rec.id);
    if (!card || (card.stability ?? 0) < GYM_MATURITY_STABILITY_DAYS) continue;
    rawEntries.push({
      id: rec.id,
      cardId: card.id,
      recordId: rec.id,
      source: 'personal',
      term: rec.term,
      ipaUs: rec.ipaUs,
      meaningVi: rec.meaningVi,
      stability: card.stability,
    });
  }

  const personalMatureCount = rawEntries.length;
  let vaultMatureCount = 0;

  if (options.includeVaultCards) {
    const seenVault = new Set<string>();
    for (const card of cards) {
      if (card.muted === true || card.suspended === true) continue;
      if (!card.itemId.startsWith('vocab:')) continue;
      if ((card.stability ?? 0) < GYM_MATURITY_STABILITY_DAYS) continue;
      if (seenVault.has(card.itemId)) continue;
      seenVault.add(card.itemId);

      const meta = options.vaultMetaByItemId?.get(card.itemId);
      const fallbackTerm = card.itemId.slice('vocab:'.length).replace(/[_-]+/g, ' ').trim();
      const term = meta?.term ?? fallbackTerm;
      const meaningVi = meta?.meaningVi ?? `Nghĩa học thuật của ${term}`;
      rawEntries.push({
        id: card.itemId,
        cardId: card.id,
        source: 'vault',
        term,
        ipaUs: meta?.ipaUs,
        meaningVi,
        stability: card.stability,
      });
      vaultMatureCount += 1;
    }
  }

  const allMeanings = Array.from(
    new Set([
      ...rawEntries.map((e) => e.meaningVi),
      ...records.filter(isActiveRecord).map((r) => r.meaningVi),
      ...SPEED_FALLBACK_DISTRACTORS,
    ]),
  );

  const items: SpeedFluencyItem[] = rawEntries.map((entry, idx) => {
    const distractors: string[] = [];
    for (let i = 0; i < allMeanings.length && distractors.length < 3; i++) {
      const candidate = allMeanings[(idx * 3 + i + 1) % allMeanings.length];
      if (candidate !== entry.meaningVi && !distractors.includes(candidate)) {
        distractors.push(candidate);
      }
    }
    const choices = [entry.meaningVi, ...distractors];
    // Xoay vị trí xác định theo idx để không luôn nằm ở vị trí 0
    const shift = idx % choices.length;
    const rotated = [...choices.slice(shift), ...choices.slice(0, shift)];
    return {
      ...entry,
      choices: rotated,
    };
  });

  return {
    items,
    personalMatureCount,
    vaultMatureCount,
    minStabilityDays: GYM_MATURITY_STABILITY_DAYS,
  };
}

// ---------------------------------------------------------------------------
// 3. Ghép cụm từ (`collocation`) — động/tính từ + danh từ + bẫy dịch Việt–Anh
// ---------------------------------------------------------------------------

interface CollocationTrapInfo {
  wrongLiteral: string;
  tipVi: string;
}

const VI_EN_COLLOCATION_TRAPS: ReadonlyArray<{
  pattern: RegExp;
  wrongLiteral: string;
  tipVi: string;
}> = [
  {
    pattern: /\b(mitigate|alleviate)\b/i,
    wrongLiteral: 'make less / reduce softly',
    tipVi: 'Đừng dịch sát "làm giảm nhẹ" thành "make less" — tiếng Anh học thuật đi với mitigate/alleviate + rủi ro/hậu quả.',
  },
  {
    pattern: /\b(conduct|carry out)\s+(a\s+)?(research|study|survey|experiment)/i,
    wrongLiteral: 'do/make a research',
    tipVi: 'Bẫy dịch Việt–Anh: không dùng "make research" hay "a research" — hãy dùng conduct/carry out research.',
  },
  {
    pattern: /\bpose\s+(a\s+)?(threat|risk|challenge|danger)/i,
    wrongLiteral: 'give/bring a threat',
    tipVi: 'Bẫy dịch Việt–Anh: "gây ra mối đe dọa" đi chuẩn với "pose a threat/risk", tránh dịch word-by-word thành "give a threat".',
  },
  {
    pattern: /\bheavy\s+(rain|traffic|workload|reliance|burden)/i,
    wrongLiteral: 'big rain / strong traffic',
    tipVi: 'Bẫy dịch Việt–Anh: "mưa to / kẹt xe nặng" dùng "heavy", không dùng "big" hay "strong".',
  },
  {
    pattern: /\bstrong\s+(evidence|argument|correlation|opposition|support)/i,
    wrongLiteral: 'heavy evidence / big argument',
    tipVi: 'Bẫy dịch Việt–Anh: bằng chứng/lập luận thuyết phục đi với "strong" hoặc "compelling".',
  },
  {
    pattern: /\b(exacerbate|aggravate)\b/i,
    wrongLiteral: 'make more bad / increase problem',
    tipVi: 'Tránh dịch "làm vấn đề tăng lên" thành "increase the problem" — dùng exacerbate/aggravate + problem/inequality.',
  },
  {
    pattern: /\bmake\s+(a\s+)?(decision|effort|progress|mistake|contribution)/i,
    wrongLiteral: 'do a decision / do progress',
    tipVi: 'Bẫy kinh điển make vs do: decision, progress, effort, contribution đều đi với "make".',
  },
  {
    pattern: /\btake\s+(measures|action|steps|responsibility|precautions)/i,
    wrongLiteral: 'do measures / make action',
    tipVi: 'Bẫy dịch Việt–Anh: "thực hiện biện pháp" dùng "take measures/steps", không dùng "do measures".',
  },
];

const COLLOCATION_LEAD_DISTRACTORS = [
  'do',
  'make',
  'give',
  'take',
  'big',
  'strong',
  'heavy',
  'high',
  'raise',
  'bring',
];

function detectCollocationTrap(phrase: string): CollocationTrapInfo {
  for (const rule of VI_EN_COLLOCATION_TRAPS) {
    if (rule.pattern.test(phrase)) {
      return { wrongLiteral: rule.wrongLiteral, tipVi: rule.tipVi };
    }
  }
  return {
    wrongLiteral: 'dịch từng chữ tiếng Việt sang Anh',
    tipVi: 'Nhớ học trọn cụm tự nhiên của người bản xứ thay vì ghép rời từng từ tiếng Việt dịch thẳng sang.',
  };
}

export interface CollocationDrillItem {
  id: string;
  recordId: string;
  term: string;
  meaningVi: string;
  fullCollocation: string;
  /** Phần động từ/tính từ cần ghép. */
  answerLead: string;
  /** Phần danh từ/cụm phía sau. */
  tailPhrase: string;
  promptSentence: string;
  choices: string[];
  trapWarningVi: string;
  wrongLiteralExample: string;
}

export function buildCollocationDrill(
  records: readonly PersonalVocabRecord[],
): CollocationDrillItem[] {
  const active = records.filter(isActiveRecord);
  const items: CollocationDrillItem[] = [];

  for (const rec of active) {
    const colls = (rec.collocations ?? []).map((c) => c.trim()).filter(Boolean);
    for (let cIdx = 0; cIdx < colls.length; cIdx++) {
      const phrase = colls[cIdx];
      const parts = phrase.split(/\s+/);
      if (parts.length < 2) continue;

      const answerLead = parts[0];
      const tailPhrase = parts.slice(1).join(' ');
      const trap = detectCollocationTrap(phrase);

      const distractors: string[] = [];
      for (let i = 0; i < COLLOCATION_LEAD_DISTRACTORS.length && distractors.length < 3; i++) {
        const cand =
          COLLOCATION_LEAD_DISTRACTORS[
            (items.length * 2 + cIdx + i) % COLLOCATION_LEAD_DISTRACTORS.length
          ];
        if (cand.toLowerCase() !== answerLead.toLowerCase() && !distractors.includes(cand)) {
          distractors.push(cand);
        }
      }

      const choices = [answerLead, ...distractors];
      const shift = (items.length + cIdx) % choices.length;
      const rotated = [...choices.slice(shift), ...choices.slice(0, shift)];

      items.push({
        id: `${rec.id}:col:${cIdx}`,
        recordId: rec.id,
        term: rec.term,
        meaningVi: rec.meaningVi,
        fullCollocation: phrase,
        answerLead,
        tailPhrase,
        promptSentence: `Chọn từ ghép tự nhiên nhất: ______ ${tailPhrase}`,
        choices: rotated,
        trapWarningVi: trap.tipVi,
        wrongLiteralExample: trap.wrongLiteral,
      });
    }
  }

  return items;
}

// ---------------------------------------------------------------------------
// 4. Đấu cặp gần nghĩa (`contrastive`) — khóa cứng `stability >= 21 ngày` (Tinkham/Erten guard)
// ---------------------------------------------------------------------------

export interface ContrastiveDuelItem {
  id: string;
  targetRecordId: string;
  targetCardId: string;
  targetTerm: string;
  targetMeaningVi: string;
  rivalRecordId?: string;
  rivalTerm: string;
  rivalMeaningVi?: string;
  promptSentence: string;
  explanationVi: string;
  choices: [string, string];
  targetStability: number;
}

function blankOutWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${escaped}[a-z]*\\b`, 'i');
  if (re.test(sentence)) {
    return sentence.replace(re, '______');
  }
  return `${sentence} (Điền từ phù hợp: ______)`;
}

/**
 * Dựng các cặp Đấu gần nghĩa (`INV-VS-05`, Tinkham/Erten guard):
 * - CẢ thẻ mục tiêu (và thẻ đối thủ nếu cùng có trong sổ) bắt buộc đạt `stability >= 21 ngày`.
 * - Thẻ có `stability = 20.9d` bị loại tuyệt đối; `stability = 21.0d` đạt.
 */
export function buildContrastiveDuel(
  records: readonly PersonalVocabRecord[],
  cards: readonly SRSCard[],
): ContrastiveDuelItem[] {
  const cardByItem = buildBestCardByItemId(cards);
  const matureEntries: Array<{ record: PersonalVocabRecord; card: SRSCard }> = [];

  for (const rec of records) {
    if (!isActiveRecord(rec)) continue;
    const card = cardByItem.get(rec.id);
    if (!card || (card.stability ?? 0) < GYM_MATURITY_STABILITY_DAYS) continue;
    matureEntries.push({ record: rec, card });
  }

  const duels: ContrastiveDuelItem[] = [];
  const usedPairs = new Set<string>();

  // Bước 1: Ghép các cặp cùng có trong kho mature (`stability >= 21d`)
  for (let i = 0; i < matureEntries.length; i++) {
    for (let j = i + 1; j < matureEntries.length; j++) {
      const a = matureEntries[i];
      const b = matureEntries[j];
      if (!hasTinkhamConflict(a.record, b.record)) continue;
      const pairKey = [a.record.lemma, b.record.lemma].sort().join('|');
      if (usedPairs.has(pairKey)) continue;
      usedPairs.add(pairKey);

      const baseSentence =
        a.record.sourceSentence ??
        a.record.extraExamples?.[0]?.en ??
        `We need to ${a.record.term} this issue carefully.`;
      const choices: [string, string] =
        duels.length % 2 === 0
          ? [a.record.term, b.record.term]
          : [b.record.term, a.record.term];

      duels.push({
        id: `${a.record.id}::${b.record.id}`,
        targetRecordId: a.record.id,
        targetCardId: a.card.id,
        targetTerm: a.record.term,
        targetMeaningVi: a.record.meaningVi,
        rivalRecordId: b.record.id,
        rivalTerm: b.record.term,
        rivalMeaningVi: b.record.meaningVi,
        promptSentence: blankOutWordInSentence(baseSentence, a.record.term),
        explanationVi: `${a.record.term} (${a.record.meaningVi}) khác với ${b.record.term} (${b.record.meaningVi}).`,
        choices,
        targetStability: a.card.stability,
      });
    }
  }

  // Bước 2: Thẻ mature có sẵn `confusables` hoặc `synonyms` nhưng từ đối thủ chưa nằm trong sổ (hoặc chưa mature)
  const immatureLemmas = new Set(
    records
      .filter((r) => isActiveRecord(r))
      .filter((r) => {
        const c = cardByItem.get(r.id);
        return !c || (c.stability ?? 0) < GYM_MATURITY_STABILITY_DAYS;
      })
      .map((r) => r.lemma.toLowerCase()),
  );

  for (const entry of matureEntries) {
    const rivals = [...(entry.record.confusables ?? []), ...(entry.record.synonyms ?? [])]
      .map((w) => w.trim())
      .filter((w) => w.length > 1 && w.toLowerCase() !== entry.record.lemma.toLowerCase());

    for (const rival of rivals) {
      // Nếu từ đối thủ đang nằm trong sổ nhưng CHƯA đạt 21 ngày → KHÔNG đưa vào đấu cặp (Tinkham guard!)
      if (immatureLemmas.has(rival.toLowerCase())) continue;

      const pairKey = [entry.record.lemma.toLowerCase(), rival.toLowerCase()].sort().join('|');
      if (usedPairs.has(pairKey)) continue;
      usedPairs.add(pairKey);

      const baseSentence =
        entry.record.sourceSentence ??
        entry.record.extraExamples?.[0]?.en ??
        `In this context, "${entry.record.term}" fits the meaning "${entry.record.meaningVi}".`;
      const choices: [string, string] =
        duels.length % 2 === 0
          ? [entry.record.term, rival]
          : [rival, entry.record.term];

      duels.push({
        id: `${entry.record.id}::ext:${rival.toLowerCase()}`,
        targetRecordId: entry.record.id,
        targetCardId: entry.card.id,
        targetTerm: entry.record.term,
        targetMeaningVi: entry.record.meaningVi,
        rivalTerm: rival,
        promptSentence: blankOutWordInSentence(baseSentence, entry.record.term),
        explanationVi: `Ngữ cảnh này dùng "${entry.record.term}" (${entry.record.meaningVi}), tránh nhầm sang "${rival}".`,
        choices,
        targetStability: entry.card.stability,
      });
      break;
    }
  }

  return duels;
}

// ---------------------------------------------------------------------------
// 5. Biến hình họ từ (`word_family`) — điền dạng từ loại + hiện `etymologyVi`
// ---------------------------------------------------------------------------

export interface WordFamilyDrillItem {
  id: string;
  recordId: string;
  cardId?: string;
  baseTerm: string;
  meaningVi: string;
  targetForm: string;
  targetPos: string;
  promptSentence: string;
  choices: string[];
  etymologyVi?: string;
  allForms: Array<{ form: string; pos: string }>;
}

const POS_LABEL_VI: Record<string, string> = {
  n: 'danh từ',
  noun: 'danh từ',
  v: 'động từ',
  verb: 'động từ',
  adj: 'tính từ',
  adjective: 'tính từ',
  adv: 'trạng từ',
  adverb: 'trạng từ',
};

function posToVietnamese(pos: string): string {
  return POS_LABEL_VI[pos.trim().toLowerCase()] ?? pos;
}

export function buildWordFamilyDrill(
  records: readonly PersonalVocabRecord[],
  cards: readonly SRSCard[] = [],
): WordFamilyDrillItem[] {
  const cardByItem = buildBestCardByItemId(cards);
  const items: WordFamilyDrillItem[] = [];

  for (const rec of records) {
    if (!isActiveRecord(rec)) continue;
    const family = (rec.wordFamily ?? []).filter((f) => f.form.trim().length > 0);
    if (family.length < 2) continue;

    // Ưu tiên hỏi dạng khác với term gốc để luyện biến hình
    const target =
      family.find((f) => f.form.toLowerCase() !== rec.term.toLowerCase()) ?? family[0];
    const choices = Array.from(new Set(family.map((f) => f.form.trim())));
    const posLabel = posToVietnamese(target.pos);

    const promptSentence = rec.sourceSentence
      ? `Chuyển "${rec.term}" sang dạng ${posLabel} phù hợp: ${blankOutWordInSentence(rec.sourceSentence, rec.term)}`
      : `Chọn dạng ${posLabel} của từ "${rec.term}" (${rec.meaningVi}): ______`;

    items.push({
      id: `${rec.id}:wf`,
      recordId: rec.id,
      cardId: cardByItem.get(rec.id)?.id,
      baseTerm: rec.term,
      meaningVi: rec.meaningVi,
      targetForm: target.form.trim(),
      targetPos: target.pos,
      promptSentence,
      choices,
      etymologyVi: rec.etymologyVi,
      allForms: family,
    });
  }

  return items;
}

// ---------------------------------------------------------------------------
// 6. Ghép từ viết đoạn (`story_weaver`) & Micro-Output — khóa `>= 2` lần nhớ đúng (Barcroft guard)
// ---------------------------------------------------------------------------

export interface StoryWeaverCandidate {
  record: PersonalVocabRecord;
  card: SRSCard;
  correctRecalls: number;
}

/**
 * Lọc các từ đủ điều kiện vào Ghép từ viết đoạn (`INV-VS-05`, Barcroft guard):
 * Bắt buộc đạt `>= 2` lần nhớ đúng ở bậc nhận diện/cloze (`reps < 2` bị loại tuyệt đối).
 */
export function buildStoryWeaverPool(
  records: readonly PersonalVocabRecord[],
  cards: readonly SRSCard[],
  reviews?: readonly ReviewRecord[],
): StoryWeaverCandidate[] {
  const cardByItem = buildBestCardByItemId(cards);
  const pool: StoryWeaverCandidate[] = [];

  for (const rec of records) {
    if (!isActiveRecord(rec)) continue;
    const card = cardByItem.get(rec.id);
    if (!card || card.state === State.New) continue;
    const correctRecalls = getCardCorrectRecallCount(card, reviews);
    if (correctRecalls < STORY_WEAVER_MIN_RECALLS) continue;
    pool.push({ record: rec, card, correctRecalls });
  }

  // Ưu tiên từ chưa dùng trong bài viết (`usedInOutputCount === 0`) và từ được gắn ưu tiên
  pool.sort((a, b) => {
    const aUnused = (a.record.usedInOutputCount ?? 0) === 0 ? 1 : 0;
    const bUnused = (b.record.usedInOutputCount ?? 0) === 0 ? 1 : 0;
    if (aUnused !== bUnused) return bUnused - aUnused;
    const aPrio = a.record.priorityOutput ? 1 : 0;
    const bPrio = b.record.priorityOutput ? 1 : 0;
    if (aPrio !== bPrio) return bPrio - aPrio;
    return b.correctRecalls - a.correctRecalls;
  });

  return pool;
}

/** Kiểm tra 1 lemma/từ có xuất hiện (kể cả biến tố thông dụng `-s/-es/-ed/-ing/-ies`) trong văn bản hay không. */
export function textContainsVocabLemma(text: string, record: Pick<PersonalVocabRecord, 'term' | 'lemma' | 'wordFamily'>): boolean {
  if (!text.trim()) return false;
  const lowerText = text.toLowerCase();
  const candidates = new Set<string>([
    record.lemma.trim().toLowerCase(),
    record.term.trim().toLowerCase(),
    ...(record.wordFamily ?? []).map((f) => f.form.trim().toLowerCase()),
  ]);

  for (const cand of candidates) {
    if (!cand || cand.length < 2) continue;
    const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Khớp chính xác từ hoặc cụm từ
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lowerText)) return true;

    // Với từ đơn, khớp thêm biến tố thông dụng: s, es, d, ed, ing, ied, ies
    if (!cand.includes(' ') && cand.length >= 3) {
      const stem = cand.endsWith('e')
        ? cand.slice(0, -1)
        : cand.endsWith('y')
        ? cand.slice(0, -1)
        : cand;
      const escapedStem = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (
        new RegExp(`\\b${escaped}(s|es|ed|ing|d|er|est)\\b`, 'i').test(lowerText) ||
        (cand.endsWith('e') && new RegExp(`\\b${escapedStem}(ed|ing|er)\\b`, 'i').test(lowerText)) ||
        (cand.endsWith('y') && new RegExp(`\\b${escapedStem}(ies|ied|ier)\\b`, 'i').test(lowerText))
      ) {
        return true;
      }
    }
  }
  return false;
}

export function countEnglishWords(text: string): number {
  const matches = text.trim().match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return matches ? matches.length : 0;
}

export interface MicroOutputEvaluation {
  matchedIds: string[];
  matchedTerms: string[];
  missingTerms: string[];
  wordCount: number;
  lintReport: SurfaceLintReport;
  passed: boolean;
}

export function evaluateMicroOutput(
  text: string,
  targets: readonly PersonalVocabRecord[],
): MicroOutputEvaluation {
  const matchedIds: string[] = [];
  const matchedTerms: string[] = [];
  const missingTerms: string[] = [];

  for (const rec of targets) {
    if (textContainsVocabLemma(text, rec)) {
      matchedIds.push(rec.id);
      matchedTerms.push(rec.term);
    } else {
      missingTerms.push(rec.term);
    }
  }

  const wordCount = countEnglishWords(text);
  const lintReport = lintSurfaceText(text);
  const passed = matchedIds.length >= Math.min(1, targets.length) && wordCount >= 8;

  return {
    matchedIds,
    matchedTerms,
    missingTerms,
    wordCount,
    lintReport,
    passed,
  };
}

export interface StoryWeaverEvaluation extends MicroOutputEvaluation {
  inIdealLengthRange: boolean;
  lengthFeedbackVi: string;
  /** Gói nội dung sạch để chép dán sang chat AI nhờ góp ý 0 đồng. */
  feedbackPromptPacket: string;
}

export function evaluateStoryWeaver(
  text: string,
  targets: readonly PersonalVocabRecord[],
): StoryWeaverEvaluation {
  const base = evaluateMicroOutput(text, targets);
  const inIdealLengthRange = base.wordCount >= 40 && base.wordCount <= 80;

  let lengthFeedbackVi: string;
  if (base.wordCount < 40) {
    lengthFeedbackVi = `Đoạn hiện có ${base.wordCount} từ — viết thêm khoảng ${40 - base.wordCount} từ nữa cho đủ độ dài 40–80 từ nha.`;
  } else if (base.wordCount > 80) {
    lengthFeedbackVi = `Đoạn dài ${base.wordCount} từ (hơi vượt khung 40–80 từ), thử cô đọng lại cho sắc nét hơn nha.`;
  } else {
    lengthFeedbackVi = `Độ dài ${base.wordCount} từ rất đẹp (chuẩn khung 40–80 từ).`;
  }

  const targetList = targets.map((t) => `- ${t.term} (${t.meaningVi})`).join('\n');
  const feedbackPromptPacket = [
    'Nhờ bạn đóng vai giám khảo IELTS Academic, góp ý ngắn gọn bằng tiếng Việt cho đoạn văn mình vừa viết để luyện dùng từ vựng:',
    '',
    'Từ mục tiêu cần vận dụng:',
    targetList,
    '',
    'Đoạn văn của mình:',
    text.trim(),
    '',
    'Hãy nhận xét 3 điểm:',
    '1. Mình dùng từng từ mục tiêu đã đúng sắc thái và collocation tự nhiên chưa?',
    '2. Chỉ ra tối đa 3 lỗi ngữ pháp/tự nhiên nhất cần sửa.',
    '3. Viết lại 1 phiên bản gọn mượt hơn ở mức IELTS 7.5–8.0 (giữ nguyên ý của mình).',
  ].join('\n');

  const passed =
    base.wordCount >= 40 &&
    base.matchedIds.length >= Math.min(3, targets.length);

  return {
    ...base,
    passed,
    inIdealLengthRange,
    lengthFeedbackVi,
    feedbackPromptPacket,
  };
}

// ---------------------------------------------------------------------------
// 7. Gợi ý 1 thẻ duy nhất trên đầu Phòng tập (`01-SPEC` §4.2)
// ---------------------------------------------------------------------------

export interface DailyGymSuggestion {
  mode: VocabGymModeId;
  titleVi: string;
  reasonVi: string;
  readyCount: number;
}

export interface PickDailyGymSuggestionInput {
  records: readonly PersonalVocabRecord[];
  cards: readonly SRSCard[];
  reviews?: readonly ReviewRecord[];
  isMobile?: boolean;
  now?: Date;
}

/**
 * 4 bậc ưu tiên cố định (`01-SPEC` §4.2), dùng TỪ THẬT trong kho của người học:
 * 1. `>= 3` cặp dễ lẫn đạt `stability >= 21d` → `contrastive`
 * 2. `>= 5` từ chưa dùng viết (`usedInOutputCount === 0`) và đạt `>= 2` lần nhớ đúng → `story_weaver`
 * 3. `>= 10` thẻ đến hạn và đang trên thiết bị mobile → `audio_walk`
 * 4. Còn lại → `collocation`
 */
export function pickDailyGymSuggestion(input: PickDailyGymSuggestionInput): DailyGymSuggestion {
  const nowMs = (input.now ?? new Date()).getTime();
  const contrastive = buildContrastiveDuel(input.records, input.cards);
  if (contrastive.length >= 3) {
    const first = contrastive[0];
    return {
      mode: 'contrastive',
      titleVi: 'Đấu cặp gần nghĩa',
      reasonVi: `${first.targetTerm} hay ${first.rivalTerm}? Có ${contrastive.length} cặp đang dễ lẫn nè`,
      readyCount: contrastive.length,
    };
  }

  const storyPool = buildStoryWeaverPool(input.records, input.cards, input.reviews);
  const unusedStory = storyPool.filter((c) => (c.record.usedInOutputCount ?? 0) === 0);
  if (unusedStory.length >= 5) {
    const sample = unusedStory
      .slice(0, 3)
      .map((c) => c.record.term)
      .join(', ');
    return {
      mode: 'story_weaver',
      titleVi: 'Ghép từ viết đoạn',
      reasonVi: `Có ${unusedStory.length} từ đã thuộc mặt chữ nhưng chưa viết thử (${sample}) — ghép thành đoạn ngắn nha`,
      readyCount: unusedStory.length,
    };
  }

  const activeIds = new Set(input.records.filter(isActiveRecord).map((r) => r.id));
  const dueCards = input.cards.filter(
    (c) =>
      c.itemId.startsWith('pvocab:') &&
      activeIds.has(c.itemId) &&
      c.unlocked &&
      !c.muted &&
      !c.suspended &&
      c.state !== State.New &&
      c.due <= nowMs,
  );
  if (input.isMobile && dueCards.length >= 10) {
    const sampleRec = input.records.find((r) => r.id === dueCards[0]?.itemId);
    const sampleText = sampleRec ? ` (như ${sampleRec.term})` : '';
    return {
      mode: 'audio_walk',
      titleVi: 'Nghe rảnh tay',
      reasonVi: `Đang có ${dueCards.length} thẻ tới hạn${sampleText} — cắm tai nghe ôn nhẹ vài phút nha`,
      readyCount: dueCards.length,
    };
  }

  const collocations = buildCollocationDrill(input.records);
  if (collocations.length > 0) {
    const first = collocations[0];
    return {
      mode: 'collocation',
      titleVi: 'Ghép cụm từ',
      reasonVi: `Luyện ghép cụm "${first.fullCollocation}" và ${Math.max(0, collocations.length - 1)} cụm khác cho khỏi dịch sát tiếng Việt`,
      readyCount: collocations.length,
    };
  }

  const activeRecords = input.records.filter(isActiveRecord);
  const sampleWord = activeRecords[0]?.term;
  return {
    mode: 'collocation',
    titleVi: 'Ghép cụm từ',
    reasonVi: sampleWord
      ? `Thêm cụm từ cho "${sampleWord}" hoặc lưu thêm từ học thuật để bắt đầu luyện ghép cụm nha`
      : 'Lưu vài từ vào sổ trước rồi quay lại đây luyện ghép cụm và phản xạ nha',
    readyCount: 0,
  };
}

// ---------------------------------------------------------------------------
// 8. Thống kê Sổ từ cá nhân (`VocabStatsPanel`) & Cầu nối W1
// ---------------------------------------------------------------------------

export interface StabilityBucket {
  id: 'new' | 'learning' | 'solid' | 'mature' | 'deep';
  labelVi: string;
  count: number;
}

export interface ForecastDay {
  dayOffset: number;
  labelVi: string;
  dueCount: number;
}

export interface VocabStatsSummary {
  totalActive: number;
  totalInbox: number;
  totalSnoozed: number;
  retention7d: number | null;
  retention30d: number | null;
  forecast7d: ForecastDay[];
  stabilityTiers: StabilityBucket[];
  activeTransferCount: number;
  activeTransferRate: number;
  totalExposures: number;
}

export function computeVocabStats(
  records: readonly PersonalVocabRecord[],
  cards: readonly SRSCard[],
  reviews: readonly ReviewRecord[],
  now: Date = new Date(),
): VocabStatsSummary {
  const live = records.filter((r) => r.deletedAt == null);
  const active = live.filter((r) => r.status === 'active');
  const inbox = live.filter((r) => r.status === 'inbox');
  const snoozed = live.filter((r) => r.status === 'snoozed');

  const personalCardIds = new Set(
    cards.filter((c) => c.itemId.startsWith('pvocab:')).map((c) => c.id),
  );
  const personalReviews = reviews.filter((r) => personalCardIds.has(r.cardId));

  const retention7d = computeRetentionWindow(personalReviews, 7, now);
  const retention30d = computeRetentionWindow(personalReviews, 30, now);

  const cardByItem = buildBestCardByItemId(cards);
  const buckets: Record<StabilityBucket['id'], number> = {
    new: 0,
    learning: 0,
    solid: 0,
    mature: 0,
    deep: 0,
  };

  for (const rec of active) {
    const c = cardByItem.get(rec.id);
    if (!c || c.state === State.New || c.reps === 0) {
      buckets.new += 1;
    } else if (c.stability < 3) {
      buckets.learning += 1;
    } else if (c.stability < 10) {
      buckets.solid += 1;
    } else if (c.stability < 21) {
      buckets.mature += 1;
    } else {
      buckets.deep += 1;
    }
  }

  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const startTodayMs = startToday.getTime();

  const activeIds = new Set(active.map((r) => r.id));
  const activeCards = cards.filter(
    (c) => c.itemId.startsWith('pvocab:') && activeIds.has(c.itemId) && !c.muted && !c.suspended,
  );

  const forecast7d: ForecastDay[] = [];
  for (let d = 0; d < 7; d++) {
    const dayStart = startTodayMs + d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    const dueCount = activeCards.filter((c) => {
      if (c.state === State.New) return false;
      if (d === 0) return c.due < dayEnd;
      return c.due >= dayStart && c.due < dayEnd;
    }).length;

    const dateObj = new Date(dayStart);
    const labelVi =
      d === 0
        ? 'Hôm nay'
        : d === 1
        ? 'Mai'
        : `${dateObj.getDate()}/${dateObj.getMonth() + 1}`;
    forecast7d.push({ dayOffset: d, labelVi, dueCount });
  }

  const activeTransferCount = active.filter((r) => (r.usedInOutputCount ?? 0) > 0).length;
  const activeTransferRate = active.length > 0 ? activeTransferCount / active.length : 0;
  const totalExposures = live.reduce((sum, r) => sum + (r.exposures ?? 0), 0);

  return {
    totalActive: active.length,
    totalInbox: inbox.length,
    totalSnoozed: snoozed.length,
    retention7d,
    retention30d,
    forecast7d,
    stabilityTiers: [
      { id: 'new', labelVi: 'Mới mở', count: buckets.new },
      { id: 'learning', labelVi: 'Đang quen (<3d)', count: buckets.learning },
      { id: 'solid', labelVi: 'Khá vững (3–10d)', count: buckets.solid },
      { id: 'mature', labelVi: 'Chín dần (10–21d)', count: buckets.mature },
      { id: 'deep', labelVi: 'Nhớ sâu (≥21d)', count: buckets.deep },
    ],
    activeTransferCount,
    activeTransferRate,
    totalExposures,
  };
}

/**
 * Chọn 3–5 từ cá nhân để gợi ý ngay bên cạnh khung viết `W1 Essay Lab`:
 * ưu tiên `priorityOutput`, kế đến từ đã nhớ nhưng chưa dùng trong bài viết (`usedInOutputCount === 0`).
 */
export function pickW1VocabChips(
  records: readonly PersonalVocabRecord[],
  limit = 5,
): PersonalVocabRecord[] {
  const active = records.filter(isActiveRecord);
  const sorted = [...active].sort((a, b) => {
    const aPrio = a.priorityOutput ? 1 : 0;
    const bPrio = b.priorityOutput ? 1 : 0;
    if (aPrio !== bPrio) return bPrio - aPrio;
    const aUsed = a.usedInOutputCount ?? 0;
    const bUsed = b.usedInOutputCount ?? 0;
    if (aUsed !== bUsed) return aUsed - bUsed;
    return b.updatedAt - a.updatedAt;
  });
  return sorted.slice(0, Math.max(0, limit));
}

/**
 * Tính thưởng XP vận dụng từ vựng sổ cá nhân trong W1 để gộp DUY NHẤT vào `attempt.xp`
 * (đi qua `claimDailyMasteryXpInDb` trong `attemptRepo.finalize`, tránh trừ đúp trần 400 XP/ngày).
 */
export function computeW1PersonalVocabTransfer(
  essayText: string,
  suggestedChips: readonly PersonalVocabRecord[],
): { matchedRecords: PersonalVocabRecord[]; bonusXpForAttempt: number } {
  const matchedRecords = suggestedChips.filter((rec) => textContainsVocabLemma(essayText, rec));
  // 10 XP khi vận dụng được >= 1 từ sổ cá nhân (cùng mức harvested_chunk_used, tối đa 20 XP/bài)
  const bonusXpForAttempt =
    matchedRecords.length === 0 ? 0 : Math.min(20, matchedRecords.length * 10);
  return { matchedRecords, bonusXpForAttempt };
}
