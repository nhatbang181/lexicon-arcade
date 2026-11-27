import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type FSRS,
  type FSRSParameters,
  type Grade,
} from 'ts-fsrs';
import type { Face } from './faces';

export { Rating, State };
export type { Grade };

export const DEFAULT_FSRS_PARAMS: Partial<FSRSParameters> = {
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: true,
};

/** FSRS-6 phân tầng mục tiêu ghi nhớ (Desired Retention — DR, 02 §1). */
export const DR_RECOGNITION = 0.88;
export const DR_PRODUCTION = 0.91;
export const DR_SPRINT = 0.93;
export const FSRS6_WEIGHT_COUNT = 21;

export type StabilityVaultTierId = 'seed' | 'rooting' | 'steady' | 'fluent' | 'diamond';

export interface StabilityVaultTier {
  id: StabilityVaultTierId;
  labelVi: string;
  minDays: number;
  maxDays: number | null;
}

/** Sổ tay Độ bền 5 cấp (5-Tier Stability Vault, 02 §1). */
export const STABILITY_VAULT_TIERS: readonly StabilityVaultTier[] = [
  { id: 'seed', labelVi: 'Mầm mới', minDays: 0, maxDays: 3 },
  { id: 'rooting', labelVi: 'Đang bén rễ', minDays: 3, maxDays: 14 },
  { id: 'steady', labelVi: 'Vững vàng', minDays: 15, maxDays: 45 },
  { id: 'fluent', labelVi: 'Thuần thục', minDays: 46, maxDays: 120 },
  { id: 'diamond', labelVi: 'Kho Kim Cương', minDays: 120, maxDays: null },
];

/**
 * Phân loại thẻ vào 5 cấp Sổ tay Độ bền theo chỉ số `card.stability` (ngày):
 * - `< 3d`      → `'seed'` (Mầm mới)
 * - `3–14d`     → `'rooting'` (Đang bén rễ)
 * - `15–45d`    → `'steady'` (Vững vàng)
 * - `46–120d`   → `'fluent'` (Thuần thục)
 * - `> 120d`    → `'diamond'` (Kho Kim Cương)
 */
export function getStabilityVaultTier(stabilityDays: number): StabilityVaultTier {
  const days = Number.isFinite(stabilityDays) ? Math.max(0, stabilityDays) : 0;
  if (days < 3) return STABILITY_VAULT_TIERS[0];
  if (days < 15) return STABILITY_VAULT_TIERS[1];
  if (days < 46) return STABILITY_VAULT_TIERS[2];
  if (days <= 120) return STABILITY_VAULT_TIERS[3];
  return STABILITY_VAULT_TIERS[4];
}

export function isValidFsrsWeights(weights: unknown): weights is number[] {
  return (
    Array.isArray(weights) &&
    weights.length === FSRS6_WEIGHT_COUNT &&
    weights.every((v) => typeof v === 'number' && Number.isFinite(v))
  );
}

const PRODUCTION_FACES: ReadonlySet<Face> = new Set<Face>([
  'recall_meaning',
  'recall_cloze',
  'col_gap',
  'err_fix',
  'use',
  'listen_spell',
  'dict_full',
]);

const PRODUCTION_SOURCES: ReadonlySet<CardSource> = new Set<CardSource>([
  'essay_feedback',
  'speaking_feedback',
  'dictation',
]);

export type CardSource =
  | 'curriculum'
  | 'placement'
  | 'essay_feedback'
  | 'speaking_feedback'
  | 'listening_trap'
  | 'reading_mistake'
  | 'dictation'
  | 'legacy_srs'
  | 'legacy_mistake'
  | 'user'
  | 'personal_vocab'
  /** Chỉ dùng trong test: dữ liệu giả không bao giờ được ghi vào DB của người dùng. */
  | 'fixture';

export interface SRSCard {
  /** Primary key: `${itemId}#${face}` */
  id: string;
  itemId: string;
  face: Face;
  /** Epoch ms when next review is due */
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  /** Epoch ms of last review */
  last_review?: number;
  unlocked: boolean;
  starred: boolean;
  source: CardSource;
  createdAt: number;
  /** Consecutive correct reviews (used by autoRate for Easy eligibility) */
  streak: number;
  lastReviewCorrect?: boolean;
  /** Epoch ms khi người học đã xem thẻ giới thiệu (V1-1). Có giá trị = không hiện intro nữa. */
  introSeenAt?: number;
  /** PB-18: cờ tạm dừng an toàn khi kiểm toàn vẹn phát hiện thẻ thiếu nội dung hoặc due hỏng (không xoá dữ liệu). */
  suspended?: boolean;
  /** Ngày 0 "Đã thuộc · Bỏ qua": ẩn hoàn toàn thẻ khỏi hàng đợi ôn mà không xoá dữ liệu. */
  muted?: boolean;
  /** Mục tiêu ghi nhớ riêng cho thẻ (vd 0.88 thẻ nhận diện, 0.91 thẻ sản xuất / Boss / spelling 807). */
  desiredRetention?: number;
}

export interface ReviewScheduleResult {
  card: SRSCard;
  rating: Grade;
  prevState: State;
  nextDue: number;
  scheduledDays: number;
}

export interface CreateCardOptions {
  now?: Date;
  unlocked?: boolean;
  starred?: boolean;
  source?: CardSource;
  muted?: boolean;
  desiredRetention?: number;
}

export interface CreateSchedulerOptions extends Partial<FSRSParameters> {
  /** Mảng 21 tham số FSRS-6 cá nhân hóa (từ `UserProfile.fsrsParams`). */
  customWeights?: readonly number[];
  /** Tiện ích viết gọn tương đương `request_retention`. */
  desiredRetention?: number;
}

export function makeCardId(itemId: string, face: Face): string {
  return `${itemId}#${face}`;
}

export function createFSRSScheduler(overrides: CreateSchedulerOptions = {}): FSRS {
  const { customWeights, desiredRetention, ...rest } = overrides;
  const merged: Partial<FSRSParameters> = {
    ...DEFAULT_FSRS_PARAMS,
    ...rest,
  };
  if (
    desiredRetention !== undefined &&
    rest.request_retention === undefined &&
    Number.isFinite(desiredRetention) &&
    desiredRetention > 0.5 &&
    desiredRetention < 1
  ) {
    merged.request_retention = desiredRetention;
  }
  if (isValidFsrsWeights(customWeights)) {
    merged.w = [...customWeights];
  }
  return fsrs(generatorParameters(merged));
}

/**
 * Xác định mục tiêu ghi nhớ (`Desired Retention`) theo tầng sư phạm:
 * - Thẻ nhận diện nghĩa đọc/nghe: `0.88`
 * - Thẻ sản xuất (cụm C1, Boss lỗi, chính tả 807, viết/nói): `0.91`
 * - Giai đoạn nước rút (`sprintMode`): `0.93`
 */
export function getDesiredRetentionForCard(
  card: Pick<SRSCard, 'face' | 'source' | 'desiredRetention'>,
  options: { sprintMode?: boolean; isSpelling807?: boolean; isBoss?: boolean } = {},
): number {
  if (
    card.desiredRetention !== undefined &&
    Number.isFinite(card.desiredRetention) &&
    card.desiredRetention > 0.5 &&
    card.desiredRetention < 1
  ) {
    return card.desiredRetention;
  }
  if (options.sprintMode) {
    return DR_SPRINT;
  }
  if (
    options.isSpelling807 ||
    options.isBoss ||
    PRODUCTION_FACES.has(card.face) ||
    PRODUCTION_SOURCES.has(card.source)
  ) {
    return DR_PRODUCTION;
  }
  return DR_RECOGNITION;
}

/**
 * Đánh dấu thẻ Ngày 0 "Đã thuộc · Bỏ qua" (`muted = true`), không xoá thẻ.
 */
export function muteCardDayZero(card: SRSCard, now: Date = new Date()): SRSCard {
  return {
    ...card,
    muted: true,
    introSeenAt: card.introSeenAt ?? now.getTime(),
  };
}

/**
 * Bỏ ẩn thẻ đã mute để đưa trở lại hàng đợi ôn tập.
 */
export function unmuteCard(card: SRSCard): SRSCard {
  return {
    ...card,
    muted: false,
  };
}

const defaultScheduler = createFSRSScheduler();
const retentionSchedulerCache = new Map<number, FSRS>();

function getSchedulerForRetention(dr: number): FSRS {
  const key = Math.round(dr * 1000);
  let cached = retentionSchedulerCache.get(key);
  if (!cached) {
    cached = createFSRSScheduler({ request_retention: dr });
    retentionSchedulerCache.set(key, cached);
  }
  return cached;
}

export function toTsFsrsCard(card: SRSCard): Card {
  return {
    due: new Date(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps ?? 0,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review !== undefined ? new Date(card.last_review) : undefined,
  };
}

export function createNewCard(
  itemId: string,
  face: Face,
  options: CreateCardOptions = {},
): SRSCard {
  const now = options.now ?? new Date();
  const empty = createEmptyCard(now);
  const card: SRSCard = {
    id: makeCardId(itemId, face),
    itemId,
    face,
    due: empty.due.getTime(),
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsed_days: 0,
    scheduled_days: empty.scheduled_days,
    learning_steps: empty.learning_steps,
    reps: empty.reps,
    lapses: empty.lapses,
    state: empty.state,
    last_review: undefined,
    unlocked: options.unlocked ?? true,
    starred: options.starred ?? false,
    source: options.source ?? 'curriculum',
    createdAt: now.getTime(),
    streak: 0,
  };
  if (options.muted !== undefined) {
    card.muted = options.muted;
  }
  if (options.desiredRetention !== undefined) {
    card.desiredRetention = options.desiredRetention;
  }
  return card;
}

export function scheduleCard(
  card: SRSCard,
  rating: Grade,
  now: Date = new Date(),
  scheduler?: FSRS,
): ReviewScheduleResult {
  const effectiveScheduler =
    scheduler ??
    (card.desiredRetention !== undefined &&
    Number.isFinite(card.desiredRetention) &&
    card.desiredRetention > 0.5 &&
    card.desiredRetention < 1
      ? getSchedulerForRetention(card.desiredRetention)
      : defaultScheduler);
  const prevState = card.state;
  const elapsedDays =
    card.last_review !== undefined
      ? Math.max(0, (now.getTime() - card.last_review) / 86_400_000)
      : 0;

  const { card: nextTsCard } = effectiveScheduler.next(toTsFsrsCard(card), now, rating);
  const wasCorrect = rating !== Rating.Again;

  const updated: SRSCard = {
    ...card,
    due: nextTsCard.due.getTime(),
    stability: nextTsCard.stability,
    difficulty: nextTsCard.difficulty,
    elapsed_days: elapsedDays,
    scheduled_days: nextTsCard.scheduled_days,
    learning_steps: nextTsCard.learning_steps,
    reps: nextTsCard.reps,
    lapses: nextTsCard.lapses,
    state: nextTsCard.state,
    last_review: nextTsCard.last_review ? nextTsCard.last_review.getTime() : now.getTime(),
    streak: wasCorrect ? (card.streak ?? 0) + 1 : 0,
    lastReviewCorrect: wasCorrect,
  };

  return {
    card: updated,
    rating,
    prevState,
    nextDue: updated.due,
    scheduledDays: updated.scheduled_days,
  };
}

/**
 * Compute estimated recall probability in [0, 1] at time `now`.
 */
export function getCardRetrievability(
  card: SRSCard,
  now: Date = new Date(),
  scheduler: FSRS = defaultScheduler,
): number {
  if (card.state === State.New || card.stability <= 0) {
    return 0;
  }
  return scheduler.retrievability(toTsFsrsCard(card), now);
}

/**
 * Preview next intervals for all four FSRS ratings without mutating the card.
 */
export function previewCardRatings(
  card: SRSCard,
  now: Date = new Date(),
  scheduler: FSRS = defaultScheduler,
): Record<Grade, { due: number; scheduledDays: number }> {
  const grades: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];
  const out = {} as Record<Grade, { due: number; scheduledDays: number }>;
  for (const g of grades) {
    const res = scheduleCard(card, g, now, scheduler);
    out[g] = { due: res.nextDue, scheduledDays: res.scheduledDays };
  }
  return out;
}
