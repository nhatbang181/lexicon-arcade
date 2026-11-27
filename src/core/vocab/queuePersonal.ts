import { State } from 'ts-fsrs';
import {
  DR_PRODUCTION,
  DR_RECOGNITION,
  getCardRetrievability,
  type SRSCard,
} from '../srs/fsrsAdapter';
import {
  isRecoveryRoundEligible,
  NEW_CARDS_PAUSE_DUE_THRESHOLD,
  RETENTION_TARGET_7D,
} from '../srs/queue';
import type { PersonalVocabRecord } from './types';

export const VOCAB_NEW_LIMIT_KV_KEY = 'vocab_new_limit';
export const PERSONAL_NEW_LIMIT_DEFAULT = 8;
export const PERSONAL_NEW_LIMIT_MAX = 15;
export const PERSONAL_NEW_LIMIT_THROTTLED = 3;
export const PERSONAL_DUE_THROTTLE_THRESHOLD = 40;
export const TINKHAM_GAP_DAYS = 2;
export const RESCUE_LAPSES_THRESHOLD = 3;
export const RESCUE_DESIRED_RETENTION = 0.92;

const DAY_MS = 86_400_000;

export type PersonalValveReason =
  | 'recovery_mode'
  | 'due_overload'
  | 'due_personal_overload'
  | 'low_retention'
  | null;

export interface PersonalNewValveInput {
  /** Hạn mức cài đặt (mặc định 8, trần cứng 15 — lưu ở `db.kv['vocab_new_limit']`). */
  baseLimit?: number;
  /** Số thẻ cá nhân (`pvocab:*`) đang đến hạn. */
  duePersonal: number;
  /** Tổng số thẻ đang đến hạn toàn hệ thống (đồng bộ `queue.ts`). */
  dueTotal: number;
  /** Tỷ lệ nhớ lượt đầu 7 ngày gần nhất trong `[0, 1]`. */
  retention7d?: number | null;
  /** Số ngày vắng gần nhất theo mốc 04:00 địa phương. */
  absenceDays?: number;
  /** Số từ mới đã nhận/học trong hôm nay. */
  newDoneToday?: number;
}

export interface PersonalNewValveResult {
  baseLimit: number;
  effectiveLimit: number;
  remainingToday: number;
  throttled: boolean;
  recoveryMode: boolean;
  reason: PersonalValveReason;
  bannerTextVi: string;
}

/**
 * Van tự co khởi đầu 8 / trần 15 đồng bộ 100% ngưỡng `src/core/srs/queue.ts` (`INV-VS-02`, `C-VS-06`):
 * - Dừng về `0` khi `isRecoveryRoundEligible` (`dueTotal > 80 || (absenceDays >= 3 && dueTotal > 50)`)
 *   hoặc `dueTotal > 150`.
 * - Hạ về `3` khi `duePersonal > 40` HOẶC `retention7d < 0.80`.
 * - Giữ mức cơ bản `baseLimit` (mặc định `8`, tối đa `15`) trong trạng thái bình thường.
 */
export function computePersonalNewLimit(input: PersonalNewValveInput): PersonalNewValveResult {
  const rawBase = input.baseLimit ?? PERSONAL_NEW_LIMIT_DEFAULT;
  const baseLimit = Math.max(0, Math.min(PERSONAL_NEW_LIMIT_MAX, Math.floor(rawBase)));
  const newDoneToday = Math.max(0, Math.floor(input.newDoneToday ?? 0));
  const absenceDays = Math.max(0, Math.floor(input.absenceDays ?? 0));

  const dueOverload = input.dueTotal > NEW_CARDS_PAUSE_DUE_THRESHOLD;
  const recoveryMode =
    dueOverload ||
    isRecoveryRoundEligible({
      absenceDays,
      dueCount: input.dueTotal,
    });

  let effectiveLimit = baseLimit;
  let reason: PersonalValveReason = null;

  if (recoveryMode) {
    effectiveLimit = 0;
    reason = dueOverload ? 'due_overload' : 'recovery_mode';
  } else if (input.duePersonal > PERSONAL_DUE_THROTTLE_THRESHOLD) {
    effectiveLimit = Math.min(baseLimit, PERSONAL_NEW_LIMIT_THROTTLED);
    reason = effectiveLimit < baseLimit ? 'due_personal_overload' : null;
  } else if (
    input.retention7d !== undefined &&
    input.retention7d !== null &&
    Number.isFinite(input.retention7d) &&
    input.retention7d < RETENTION_TARGET_7D
  ) {
    effectiveLimit = Math.min(baseLimit, PERSONAL_NEW_LIMIT_THROTTLED);
    reason = effectiveLimit < baseLimit ? 'low_retention' : null;
  }

  const remainingToday = Math.max(0, effectiveLimit - newDoneToday);
  const throttled = effectiveLimit < baseLimit;

  let bannerTextVi: string;
  if (remainingToday > 0) {
    bannerTextVi = `Hôm nay nhận thêm ${remainingToday} từ nữa`;
  } else if (effectiveLimit === 0) {
    bannerTextVi = 'Hôm nay tạm nghỉ nhận từ mới để trả nợ thẻ cũ trước nha';
  } else {
    bannerTextVi = `Hôm nay đủ ${effectiveLimit} từ rồi, mai nhận tiếp nha`;
  }

  return {
    baseLimit,
    effectiveLimit,
    remainingToday,
    throttled,
    recoveryMode,
    reason,
    bannerTextVi,
  };
}

/**
 * Kiểm tra xem URL âm thanh có trỏ tới file audio thật (MP3/M4A/OGG/WEBM/OPUS hoặc proxy media) hay không (`BV-06`).
 */
export function hasRealAudioUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/vocab/media/audio/')) return true;
  return /\.(mp3|m4a|ogg|webm|opus)(\?.*)?$/i.test(trimmed);
}

export type PersonalStudyStage = 'recog' | 'recall_cloze' | 'listen_spell' | 'use';

/**
 * Tiến hóa bậc thẻ theo độ bền (`01-SPEC` §4.1 #4 & `BV-06`):
 * `recog` (DR 0.88) → `recall_cloze` (`>= 3d`) → `listen_spell` (`>= 10d`, CHỈ khi có MP3 thật) → `use` (`>= 14d`, DR 0.91).
 */
export function resolvePersonalStudyStage(
  card: Pick<SRSCard, 'stability'>,
  record: Pick<PersonalVocabRecord, 'audioUsUrl'>,
): { stage: PersonalStudyStage; desiredRetention: number } {
  const s = card.stability ?? 0;
  if (s >= 14) {
    return { stage: 'use', desiredRetention: DR_PRODUCTION };
  }
  if (s >= 10 && hasRealAudioUrl(record.audioUsUrl)) {
    return { stage: 'listen_spell', desiredRetention: DR_PRODUCTION };
  }
  if (s >= 3) {
    return { stage: 'recall_cloze', desiredRetention: DR_PRODUCTION };
  }
  return { stage: 'recog', desiredRetention: DR_RECOGNITION };
}

/** Lọc thẻ cứng đầu cần mở Giải cứu (`lapses >= 3`). */
export function isCardNeedsRescue(card: Pick<SRSCard, 'lapses'>): boolean {
  return (card.lapses ?? 0) >= RESCUE_LAPSES_THRESHOLD;
}

function normToken(s: string): string {
  return s.trim().toLowerCase();
}

function collectSemanticNeighbors(record: PersonalVocabRecord): Set<string> {
  const set = new Set<string>();
  for (const w of record.synonyms ?? []) {
    const n = normToken(w);
    if (n) set.add(n);
  }
  for (const w of record.confusables ?? []) {
    const n = normToken(w);
    if (n) set.add(n);
  }
  return set;
}

/**
 * Kiểm tra 2 từ cá nhân có phải cặp đồng nghĩa / dễ nhầm cần tách xa theo Tinkham Guard không (`INV-VS-05`).
 */
export function hasTinkhamConflict(a: PersonalVocabRecord, b: PersonalVocabRecord): boolean {
  if (a.id === b.id) return false;
  const aLemma = normToken(a.lemma);
  const aTerm = normToken(a.term);
  const bLemma = normToken(b.lemma);
  const bTerm = normToken(b.term);

  const aNeighbors = collectSemanticNeighbors(a);
  const bNeighbors = collectSemanticNeighbors(b);

  if (aNeighbors.has(bLemma) || aNeighbors.has(bTerm)) return true;
  if (bNeighbors.has(aLemma) || bNeighbors.has(aTerm)) return true;

  for (const syn of aNeighbors) {
    if (bNeighbors.has(syn)) return true;
  }
  return false;
}

export interface TinkhamGuardInput {
  newCandidates: readonly SRSCard[];
  vocabById: ReadonlyMap<string, PersonalVocabRecord>;
  /** Các bản ghi từ mới (`State.New`) đã được mở trong `< 2 ngày` gần nhất. */
  recentlyOpenedRecords: readonly PersonalVocabRecord[];
  limit: number;
}

export interface TinkhamGuardResult {
  selected: SRSCard[];
  deferred: SRSCard[];
}

/**
 * Tinkham Guard (`INV-VS-05`):
 * Khi chọn thẻ `State.New`, không cho 2 từ đồng nghĩa/dễ nhầm vào cùng phiên hoặc cách nhau `< 2 ngày`.
 */
export function applyTinkhamGuard(input: TinkhamGuardInput): TinkhamGuardResult {
  const limit = Math.max(0, Math.floor(input.limit));
  const selected: SRSCard[] = [];
  const deferred: SRSCard[] = [];
  const blockingRecords: PersonalVocabRecord[] = [...input.recentlyOpenedRecords];

  for (const card of input.newCandidates) {
    const rec = input.vocabById.get(card.itemId);
    if (!rec) continue;
    if (selected.length >= limit) {
      deferred.push(card);
      continue;
    }

    const conflicts = blockingRecords.some((existing) => hasTinkhamConflict(existing, rec));
    if (conflicts) {
      deferred.push(card);
      continue;
    }

    selected.push(card);
    blockingRecords.push(rec);
  }

  return { selected, deferred };
}

export interface PersonalStudyItem {
  card: SRSCard;
  record: PersonalVocabRecord;
  bucket: 'due' | 'new';
  stage: PersonalStudyStage;
  desiredRetention?: number;
  needsRescue: boolean;
  retrievability: number;
}

export interface BuildPersonalQueueOptions {
  now?: Date;
  allCards: readonly SRSCard[];
  personalVocab: readonly PersonalVocabRecord[];
  /** Thời điểm (epoch ms) thẻ mới được mở lần đầu theo `itemId` (để chạy Tinkham Guard 2 ngày). */
  recentNewOpenedAtByItemId?: ReadonlyMap<string, number>;
  baseLimit?: number;
  retention7d?: number | null;
  absenceDays?: number;
  newDoneToday?: number;
  sessionLimit?: number;
}

export interface BuildPersonalQueueResult {
  queue: PersonalStudyItem[];
  valve: PersonalNewValveResult;
  duePersonalCount: number;
  dueTotalCount: number;
  newSelectedCount: number;
  deferredByTinkhamCount: number;
  rescueCount: number;
}

/**
 * Dựng hàng đợi ôn Flashcard cho `/vocab/study` từ `db.cards` (`pvocab:*`) + `db.personalVocab`.
 */
export function buildPersonalStudyQueue(
  options: BuildPersonalQueueOptions,
): BuildPersonalQueueResult {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const tinkhamWindowMs = TINKHAM_GAP_DAYS * DAY_MS;

  const activeVocabById = new Map<string, PersonalVocabRecord>();
  for (const rec of options.personalVocab) {
    if (rec.deletedAt == null && rec.status === 'active') {
      activeVocabById.set(rec.id, rec);
    }
  }

  let dueTotalCount = 0;
  const duePersonalCards: Array<{ card: SRSCard; record: PersonalVocabRecord; retrievability: number }> = [];
  const newPersonalCards: SRSCard[] = [];
  const recentlyOpenedRecords: PersonalVocabRecord[] = [];

  for (const card of options.allCards) {
    if (!card.unlocked || card.muted === true || card.suspended === true || card.face === 'intro') {
      continue;
    }

    const isDueReview = card.state !== State.New && card.due <= nowMs;
    if (isDueReview) {
      dueTotalCount += 1;
    }

    if (!card.itemId.startsWith('pvocab:')) continue;
    const rec = activeVocabById.get(card.itemId);
    if (!rec) continue;

    // Nhận diện từ mới đã mở trong vòng 2 ngày gần nhất cho Tinkham Guard
    const openedAt =
      options.recentNewOpenedAtByItemId?.get(card.itemId) ??
      (card.reps > 0 && card.reps <= 2 && card.last_review !== undefined ? card.last_review : undefined);
    if (openedAt !== undefined && nowMs - openedAt >= 0 && nowMs - openedAt < tinkhamWindowMs) {
      recentlyOpenedRecords.push(rec);
    }

    if (card.state === State.New) {
      newPersonalCards.push(card);
    } else if (isDueReview) {
      duePersonalCards.push({
        card,
        record: rec,
        retrievability: getCardRetrievability(card, now),
      });
    }
  }

  const valve = computePersonalNewLimit({
    baseLimit: options.baseLimit,
    duePersonal: duePersonalCards.length,
    dueTotal: dueTotalCount,
    retention7d: options.retention7d,
    absenceDays: options.absenceDays,
    newDoneToday: options.newDoneToday,
  });

  // Sắp xếp thẻ đến hạn: chế độ Phục hồi ưu tiên Learning + R giảm dần; bình thường R tăng dần
  duePersonalCards.sort((a, b) => {
    if (valve.recoveryMode) {
      const aLearn = a.card.state === State.Learning || a.card.state === State.Relearning;
      const bLearn = b.card.state === State.Learning || b.card.state === State.Relearning;
      if (aLearn !== bLearn) return aLearn ? -1 : 1;
      if (Math.abs(a.retrievability - b.retrievability) > 1e-6) {
        return b.retrievability - a.retrievability;
      }
      return a.card.due - b.card.due;
    }
    if (Math.abs(a.retrievability - b.retrievability) > 1e-6) {
      return a.retrievability - b.retrievability;
    }
    return a.card.due - b.card.due;
  });

  newPersonalCards.sort((a, b) => {
    if (a.starred !== b.starred) return a.starred ? -1 : 1;
    return a.createdAt - b.createdAt;
  });

  const tinkham = applyTinkhamGuard({
    newCandidates: newPersonalCards,
    vocabById: activeVocabById,
    recentlyOpenedRecords,
    limit: valve.remainingToday,
  });

  const dueItems: PersonalStudyItem[] = duePersonalCards.map(({ card, record, retrievability }) => {
    const stageInfo = resolvePersonalStudyStage(card, record);
    const needsRescue = isCardNeedsRescue(card);
    return {
      card,
      record,
      bucket: 'due',
      stage: stageInfo.stage,
      desiredRetention: needsRescue ? RESCUE_DESIRED_RETENTION : stageInfo.desiredRetention,
      needsRescue,
      retrievability,
    };
  });

  const newItems: PersonalStudyItem[] = tinkham.selected.map((card) => {
    const record = activeVocabById.get(card.itemId)!;
    const stageInfo = resolvePersonalStudyStage(card, record);
    const needsRescue = isCardNeedsRescue(card);
    return {
      card,
      record,
      bucket: 'new',
      stage: stageInfo.stage,
      desiredRetention: needsRescue ? RESCUE_DESIRED_RETENTION : stageInfo.desiredRetention,
      needsRescue,
      retrievability: 0,
    };
  });

  // Xen kẽ 1 thẻ mới sau mỗi 4 thẻ đến hạn
  const merged: PersonalStudyItem[] = [];
  let dIdx = 0;
  let nIdx = 0;
  while (dIdx < dueItems.length || nIdx < newItems.length) {
    for (let k = 0; k < 4 && dIdx < dueItems.length; k++) {
      merged.push(dueItems[dIdx++]);
    }
    if (nIdx < newItems.length) {
      merged.push(newItems[nIdx++]);
    }
  }

  const queue =
    options.sessionLimit !== undefined && options.sessionLimit >= 0
      ? merged.slice(0, options.sessionLimit)
      : merged;

  return {
    queue,
    valve,
    duePersonalCount: duePersonalCards.length,
    dueTotalCount,
    newSelectedCount: newItems.length,
    deferredByTinkhamCount: tinkham.deferred.length,
    rescueCount: queue.filter((q) => q.needsRescue).length,
  };
}
