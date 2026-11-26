import { z } from 'zod';
import { seededRng, shuffleSeeded } from './rng';

// ---------------------------------------------------------------------------
// Schemas for public/data/vocab/{v2_precision_duels.json, v2_register_triples.json}
// ---------------------------------------------------------------------------

export const PrecisionDuelReasonOptionSchema = z.object({
  id: z.string().min(1),
  labelVi: z.string().min(1),
});

export const PrecisionDuelItemSchema = z.object({
  id: z.string().min(1),
  category: z.enum(['confusable', 'collocation_precision']),
  prompt: z.string().min(1),
  fullSentence: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(4),
  correctAnswer: z.string().min(1),
  reasonType: z.enum(['nuance', 'collocation', 'grammar_pos', 'preposition']),
  reasonOptions: z.array(PrecisionDuelReasonOptionSchema).min(2).max(4),
  correctReasonId: z.string().min(1),
  reasonVi: z.string().min(1),
  cefr: z.string().default('B2'),
  topic: z.string().default('academic'),
});
export type PrecisionDuelItem = z.infer<typeof PrecisionDuelItemSchema>;

export const RegisterTripleItemSchema = z.object({
  id: z.string().min(1),
  conceptVi: z.string().min(1),
  pos: z.string().default('v'),
  informal: z.string().min(1),
  neutral: z.string().min(1),
  academic: z.string().min(1),
  exampleInformal: z.string().default(''),
  exampleAcademic: z.string().default(''),
  tipVi: z.string().default(''),
  bandGain: z.string().default('+1.0 LR'),
});
export type RegisterTripleItem = z.infer<typeof RegisterTripleItemSchema>;

// ---------------------------------------------------------------------------
// 1. Precision Duel (Đấu Cặp Tinh Vi — 2 bước: Chọn từ → Chọn lý do sắc thái)
// ---------------------------------------------------------------------------

export const DUEL_SESSION_LENGTH = 8;
export const DUEL_POINTS_PERFECT = 15;
export const DUEL_POINTS_PARTIAL = 6;

export type DuelOutcome = 'perfect' | 'partial' | 'wrong';

export interface DuelRoundResult {
  itemId: string;
  selectedWord: string;
  selectedReasonId: string;
  wordCorrect: boolean;
  reasonCorrect: boolean;
  outcome: DuelOutcome;
  pointsEarned: number;
  headlineVi: string;
  explanationVi: string;
}

export interface PrecisionDuelSession {
  seed: string;
  stage: 'playing' | 'recap';
  step: 'pick_word' | 'pick_reason' | 'feedback';
  items: PrecisionDuelItem[];
  currentIndex: number;
  selectedWord: string | null;
  selectedReasonId: string | null;
  lastResult: DuelRoundResult | null;
  points: number;
  combo: number;
  maxCombo: number;
  perfectCount: number;
  partialCount: number;
  results: DuelRoundResult[];
  startedAt: number;
  endedAt?: number;
}

export function createPrecisionDuelSession(
  pool: readonly PrecisionDuelItem[],
  options: { seed?: string; count?: number; nowMs?: number } = {},
): PrecisionDuelSession {
  const nowMs = options.nowMs ?? Date.now();
  const seed = options.seed ?? `v2-duel:${nowMs}`;
  const rng = seededRng(seed);
  const count = Math.min(options.count ?? DUEL_SESSION_LENGTH, pool.length);

  // Cân bằng 50% confusable + 50% collocation_precision khi đủ dữ liệu
  const conf = shuffleSeeded(
    pool.filter((d) => d.category === 'confusable'),
    rng,
  );
  const col = shuffleSeeded(
    pool.filter((d) => d.category === 'collocation_precision'),
    rng,
  );
  const picked: PrecisionDuelItem[] = [];
  const half = Math.ceil(count / 2);
  picked.push(...conf.slice(0, half));
  picked.push(...col.slice(0, count - picked.length));
  if (picked.length < count) {
    const used = new Set(picked.map((x) => x.id));
    for (const item of shuffleSeeded([...pool], rng)) {
      if (picked.length >= count) break;
      if (!used.has(item.id)) {
        picked.push(item);
        used.add(item.id);
      }
    }
  }

  // Xáo thứ tự phương án từ và lý do theo seed
  const items = shuffleSeeded(picked, rng).map((item, idx) => {
    const itemRng = seededRng(`${seed}|${item.id}|${idx}`);
    return {
      ...item,
      options: shuffleSeeded(item.options, itemRng),
      reasonOptions: shuffleSeeded(item.reasonOptions, itemRng),
    };
  });

  return {
    seed,
    stage: items.length > 0 ? 'playing' : 'recap',
    step: 'pick_word',
    items,
    currentIndex: 0,
    selectedWord: null,
    selectedReasonId: null,
    lastResult: null,
    points: 0,
    combo: 0,
    maxCombo: 0,
    perfectCount: 0,
    partialCount: 0,
    results: [],
    startedAt: nowMs,
  };
}

/** Bước 1: chọn từ điền vào chỗ trống → mở Bước 2 chọn lý do sắc thái / giới từ. */
export function selectDuelWord(
  session: PrecisionDuelSession,
  word: string,
): PrecisionDuelSession {
  if (session.stage !== 'playing' || session.step === 'feedback') return session;
  return {
    ...session,
    selectedWord: word,
    step: 'pick_reason',
  };
}

/** Bước 2: chọn lý do sắc thái/giới từ → chốt chấm 2 tầng (chỉ đúng cả 2 mới đạt điểm tối đa). */
export function selectDuelReason(
  session: PrecisionDuelSession,
  reasonId: string,
): PrecisionDuelSession {
  if (session.stage !== 'playing' || session.step !== 'pick_reason' || !session.selectedWord) {
    return session;
  }
  const item = session.items[session.currentIndex];
  if (!item) return session;

  const wordCorrect =
    session.selectedWord.trim().toLowerCase() === item.correctAnswer.trim().toLowerCase();
  const reasonCorrect = reasonId === item.correctReasonId;

  let outcome: DuelOutcome;
  let pointsEarned: number;
  let headlineVi: string;
  if (wordCorrect && reasonCorrect) {
    outcome = 'perfect';
    pointsEarned = DUEL_POINTS_PERFECT;
    headlineVi = `Chuẩn xác tuyệt đối! "${item.correctAnswer}" + đúng lý do sắc thái (+${pointsEarned} điểm)`;
  } else if (wordCorrect) {
    outcome = 'partial';
    pointsEarned = DUEL_POINTS_PARTIAL;
    headlineVi = `Gần đúng! Chọn đúng "${item.correctAnswer}" nhưng nhầm lý do sắc thái (+${pointsEarned} điểm)`;
  } else {
    outcome = 'wrong';
    pointsEarned = 0;
    headlineVi = `Chưa chính xác · Từ đúng là "${item.correctAnswer}"`;
  }

  const nextCombo = outcome === 'perfect' ? session.combo + 1 : outcome === 'partial' ? session.combo : 0;
  const result: DuelRoundResult = {
    itemId: item.id,
    selectedWord: session.selectedWord,
    selectedReasonId: reasonId,
    wordCorrect,
    reasonCorrect,
    outcome,
    pointsEarned,
    headlineVi,
    explanationVi: item.reasonVi,
  };

  return {
    ...session,
    selectedReasonId: reasonId,
    step: 'feedback',
    lastResult: result,
    points: session.points + pointsEarned,
    combo: nextCombo,
    maxCombo: Math.max(session.maxCombo, nextCombo),
    perfectCount: session.perfectCount + (outcome === 'perfect' ? 1 : 0),
    partialCount: session.partialCount + (outcome === 'partial' ? 1 : 0),
    results: [...session.results, result],
  };
}

export function nextDuelRound(
  session: PrecisionDuelSession,
  nowMs = Date.now(),
): PrecisionDuelSession {
  if (session.stage !== 'playing' || session.step !== 'feedback') return session;
  const nextIndex = session.currentIndex + 1;
  if (nextIndex >= session.items.length) {
    return {
      ...session,
      stage: 'recap',
      endedAt: nowMs,
    };
  }
  return {
    ...session,
    currentIndex: nextIndex,
    step: 'pick_word',
    selectedWord: null,
    selectedReasonId: null,
    lastResult: null,
  };
}

// ---------------------------------------------------------------------------
// 2. Register Slider (Thang Trang Trọng — Đời thường → Trung tính → Học thuật C1)
// ---------------------------------------------------------------------------

export const REGISTER_SESSION_LENGTH = 6;
export const REGISTER_POINTS_FULL = 15;
export const REGISTER_POINTS_PARTIAL = 5;

export type RegisterTier = 'informal' | 'neutral' | 'academic';

export const REGISTER_TIERS: ReadonlyArray<{
  id: RegisterTier;
  labelVi: string;
  contextVi: string;
  stepNum: number;
}> = [
  { id: 'informal', labelVi: 'Đời thường', contextVi: 'Speaking Part 1', stepNum: 1 },
  { id: 'neutral', labelVi: 'Trung tính', contextVi: 'Giao tiếp · Báo chí', stepNum: 2 },
  { id: 'academic', labelVi: 'Học thuật C1', contextVi: 'Writing Task 2', stepNum: 3 },
];

export interface RegisterRoundResult {
  itemId: string;
  correctSlots: number;
  slotCorrectness: Record<RegisterTier, boolean>;
  allCorrect: boolean;
  pointsEarned: number;
  headlineVi: string;
}

export interface RegisterSliderRound {
  item: RegisterTripleItem;
  shuffledPhrases: string[];
  assigned: Record<RegisterTier, string | null>;
}

export interface RegisterSliderSession {
  seed: string;
  stage: 'playing' | 'recap';
  rounds: RegisterSliderRound[];
  currentIndex: number;
  answered: boolean;
  lastResult: RegisterRoundResult | null;
  points: number;
  combo: number;
  maxCombo: number;
  perfectRounds: number;
  results: RegisterRoundResult[];
  startedAt: number;
  endedAt?: number;
}

export function createRegisterSliderSession(
  pool: readonly RegisterTripleItem[],
  options: { seed?: string; count?: number; nowMs?: number } = {},
): RegisterSliderSession {
  const nowMs = options.nowMs ?? Date.now();
  const seed = options.seed ?? `v2-register:${nowMs}`;
  const rng = seededRng(seed);
  const count = Math.min(options.count ?? REGISTER_SESSION_LENGTH, pool.length);
  const selected = shuffleSeeded([...pool], rng).slice(0, count);

  const rounds: RegisterSliderRound[] = selected.map((item, idx) => {
    const rRng = seededRng(`${seed}|${item.id}|${idx}`);
    let shuffled = shuffleSeeded([item.informal, item.neutral, item.academic], rRng);
    // Tránh trường hợp mặc định đã đúng sẵn thứ tự 1-2-3 để người học luôn cần tư duy xếp bậc
    if (
      shuffled[0] === item.informal &&
      shuffled[1] === item.neutral &&
      shuffled[2] === item.academic
    ) {
      shuffled = [item.academic, item.informal, item.neutral];
    }
    return {
      item,
      shuffledPhrases: shuffled,
      assigned: { informal: null, neutral: null, academic: null },
    };
  });

  return {
    seed,
    stage: rounds.length > 0 ? 'playing' : 'recap',
    rounds,
    currentIndex: 0,
    answered: false,
    lastResult: null,
    points: 0,
    combo: 0,
    maxCombo: 0,
    perfectRounds: 0,
    results: [],
    startedAt: nowMs,
  };
}

export function assignRegisterSlot(
  session: RegisterSliderSession,
  tier: RegisterTier,
  phrase: string,
): RegisterSliderSession {
  if (session.stage !== 'playing' || session.answered) return session;
  const round = session.rounds[session.currentIndex];
  if (!round) return session;

  const nextAssigned: Record<RegisterTier, string | null> = { ...round.assigned };
  // Nếu cụm đã nằm ở bậc khác thì gỡ khỏi bậc cũ để không trùng
  for (const key of ['informal', 'neutral', 'academic'] as const) {
    if (nextAssigned[key] === phrase) {
      nextAssigned[key] = null;
    }
  }
  nextAssigned[tier] = phrase;

  const nextRounds = [...session.rounds];
  nextRounds[session.currentIndex] = { ...round, assigned: nextAssigned };
  return { ...session, rounds: nextRounds };
}

export function clearRegisterSlot(
  session: RegisterSliderSession,
  tier: RegisterTier,
): RegisterSliderSession {
  if (session.stage !== 'playing' || session.answered) return session;
  const round = session.rounds[session.currentIndex];
  if (!round) return session;

  const nextAssigned = { ...round.assigned, [tier]: null };
  const nextRounds = [...session.rounds];
  nextRounds[session.currentIndex] = { ...round, assigned: nextAssigned };
  return { ...session, rounds: nextRounds };
}

export function submitRegisterRound(
  session: RegisterSliderSession,
): RegisterSliderSession {
  if (session.stage !== 'playing' || session.answered) return session;
  const round = session.rounds[session.currentIndex];
  if (!round) return session;

  const { item, assigned } = round;
  if (!assigned.informal || !assigned.neutral || !assigned.academic) {
    return session;
  }

  const slotCorrectness: Record<RegisterTier, boolean> = {
    informal: assigned.informal === item.informal,
    neutral: assigned.neutral === item.neutral,
    academic: assigned.academic === item.academic,
  };
  const correctSlots = Object.values(slotCorrectness).filter(Boolean).length;
  const allCorrect = correctSlots === 3;
  const pointsEarned = allCorrect
    ? REGISTER_POINTS_FULL
    : correctSlots >= 1
    ? REGISTER_POINTS_PARTIAL
    : 0;
  const nextCombo = allCorrect ? session.combo + 1 : 0;

  const result: RegisterRoundResult = {
    itemId: item.id,
    correctSlots,
    slotCorrectness,
    allCorrect,
    pointsEarned,
    headlineVi: allCorrect
      ? `Chuẩn cả 3 bậc trang trọng! (+${pointsEarned} điểm)`
      : `Đúng ${correctSlots}/3 bậc · Xem thang chuẩn bên dưới nhé`,
  };

  return {
    ...session,
    answered: true,
    lastResult: result,
    points: session.points + pointsEarned,
    combo: nextCombo,
    maxCombo: Math.max(session.maxCombo, nextCombo),
    perfectRounds: session.perfectRounds + (allCorrect ? 1 : 0),
    results: [...session.results, result],
  };
}

export function nextRegisterRound(
  session: RegisterSliderSession,
  nowMs = Date.now(),
): RegisterSliderSession {
  if (session.stage !== 'playing' || !session.answered) return session;
  const nextIndex = session.currentIndex + 1;
  if (nextIndex >= session.rounds.length) {
    return {
      ...session,
      stage: 'recap',
      endedAt: nowMs,
    };
  }
  return {
    ...session,
    currentIndex: nextIndex,
    answered: false,
    lastResult: null,
  };
}
