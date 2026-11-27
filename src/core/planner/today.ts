import type { IeltsSkill } from '../band/estimator';
import type { StudyPhase } from '../band/bandGate';
import {
  DAY_ROLLOVER_HOUR,
  diffCalendarDays,
  formatDateKey,
} from '../gamification/streak';

export type GameId =
  | 'v1'
  | 'v2'
  | 'v3'
  | 'l1'
  | 'l2'
  | 'r1'
  | 'r2'
  | 'r3'
  | 'w1'
  | 'w2'
  | 's1'
  | 's2'
  | 'x1'
  | 'n1'
  | 'n2'
  | 'n3'
  | 'n4'
  | 'n5';

export type GameSkillGroup = 'vocab' | 'listening' | 'reading' | 'writing' | 'speaking' | 'exam';

/** 4 mạch cân bằng của Paul Nation (PP-06). */
export type StrandId = 'input' | 'output' | 'language' | 'fluency';

export interface StrandStat {
  id: StrandId;
  labelVi: string;
  minutes: number;
  pct: number;
  underrepresented: boolean;
}

export interface FourStrandsSummary {
  windowDays: number;
  totalMinutes: number;
  strands: Record<StrandId, StrandStat>;
  underrepresented: StrandId[];
}

export const STRAND_LABELS_VI: Record<StrandId, string> = {
  input: 'Đầu vào (Nghe · Đọc)',
  output: 'Đầu ra (Viết · Nói)',
  language: 'Ngôn ngữ (Từ · Cụm)',
  fluency: 'Trôi chảy (Tốc độ)',
};

const STRAND_GAMES: Record<StrandId, GameId[]> = {
  input: ['l1', 'r1', 'r2', 'r3', 'n4'],
  output: ['w2', 'w1', 's2', 's1', 'n2', 'n3'],
  language: ['v1', 'v2', 'l2', 'n1', 'n5'],
  fluency: ['v3', 'w2', 'x1', 's2', 'n4'],
};

const PRODUCTIVE_GAMES = new Set<GameId>(['w1', 'w2', 's1', 's2', 'n2', 'n3']);

/** Trọng số chấm điểm ứng viên Hôm nay v2 (20-DANH-MUC-GAME.md §4.2). */
export const PLANNER_SCORE_WEIGHTS = {
  crit: 0.35,
  strand: 0.2,
  boss: 0.15,
  vn: 0.1,
  stale: 0.1,
  exam: 0.1,
} as const;

/** Trọng số lỗi/độ yếu đặc thù thí sinh Việt Nam theo kỹ năng (20 §4.2). */
export const VN_SKILL_WEIGHTS: Record<IeltsSkill, number> = {
  S: 1.0,
  W: 0.85,
  R: 0.6,
  L: 0.55,
};

/** Điểm thưởng +0.15 cho mode trọng tâm từng giai đoạn G-A..G-D (20 §4.2). */
export const PHASE_BONUS: Record<StudyPhase, Partial<Record<GameId, number>>> = {
  'G-A': { v1: 0.15, r1: 0.15, r2: 0.15, w1: 0.15, w2: 0.15 },
  'G-B': { n1: 0.15, n2: 0.15, s2: 0.15, r3: 0.15 },
  'G-C': { n3: 0.15, n5: 0.15, s1: 0.15, w2: 0.15 },
  'G-D': { x1: 0.15, v2: 0.15, w1: 0.15 },
};

export interface PlannerGameMeta {
  id: GameId;
  skillGroup: GameSkillGroup;
  ieltsSkill?: IeltsSkill;
  strand: StrandId;
  title: string;
  defaultMinutes: number;
  defaultMode: 'training' | 'exam' | 'sprint';
  shortFriendly: boolean;
}

export const PLANNER_GAMES: Record<GameId, PlannerGameMeta> = {
  v1: {
    id: 'v1',
    skillGroup: 'vocab',
    strand: 'language',
    title: 'Daily Run',
    defaultMinutes: 12,
    defaultMode: 'training',
    shortFriendly: true,
  },
  v2: {
    id: 'v2',
    skillGroup: 'vocab',
    strand: 'language',
    title: 'Collocation Forge',
    defaultMinutes: 10,
    defaultMode: 'training',
    shortFriendly: true,
  },
  v3: {
    id: 'v3',
    skillGroup: 'vocab',
    strand: 'fluency',
    title: 'Paraphrase Radar',
    defaultMinutes: 10,
    defaultMode: 'training',
    shortFriendly: true,
  },
  l1: {
    id: 'l1',
    skillGroup: 'listening',
    ieltsSkill: 'L',
    strand: 'input',
    title: 'Trap Detector',
    defaultMinutes: 15,
    defaultMode: 'training',
    shortFriendly: false,
  },
  l2: {
    id: 'l2',
    skillGroup: 'listening',
    ieltsSkill: 'L',
    strand: 'language',
    title: 'Dictation Ladder',
    defaultMinutes: 12,
    defaultMode: 'training',
    shortFriendly: true,
  },
  r1: {
    id: 'r1',
    skillGroup: 'reading',
    ieltsSkill: 'R',
    strand: 'input',
    title: 'TFNG Judge',
    defaultMinutes: 15,
    defaultMode: 'training',
    shortFriendly: false,
  },
  r2: {
    id: 'r2',
    skillGroup: 'reading',
    ieltsSkill: 'R',
    strand: 'input',
    title: 'Headline Editor',
    defaultMinutes: 12,
    defaultMode: 'training',
    shortFriendly: false,
  },
  w1: {
    id: 'w1',
    skillGroup: 'writing',
    ieltsSkill: 'W',
    strand: 'output',
    title: 'Essay Lab',
    defaultMinutes: 25,
    defaultMode: 'training',
    shortFriendly: false,
  },
  w2: {
    id: 'w2',
    skillGroup: 'writing',
    ieltsSkill: 'W',
    strand: 'output',
    title: 'Writing Sprints',
    defaultMinutes: 10,
    defaultMode: 'sprint',
    shortFriendly: true,
  },
  s1: {
    id: 's1',
    skillGroup: 'speaking',
    ieltsSkill: 'S',
    strand: 'output',
    title: 'Mock Examiner',
    defaultMinutes: 15,
    defaultMode: 'training',
    shortFriendly: false,
  },
  s2: {
    id: 's2',
    skillGroup: 'speaking',
    ieltsSkill: 'S',
    strand: 'output',
    title: '3-Second Rule',
    defaultMinutes: 10,
    defaultMode: 'sprint',
    shortFriendly: true,
  },
  x1: {
    id: 'x1',
    skillGroup: 'exam',
    strand: 'fluency',
    title: 'Exam Room',
    defaultMinutes: 30,
    defaultMode: 'exam',
    shortFriendly: false,
  },
  r3: {
    id: 'r3',
    skillGroup: 'reading',
    ieltsSkill: 'R',
    strand: 'input',
    title: 'Gap Filler',
    defaultMinutes: 12,
    defaultMode: 'training',
    shortFriendly: true,
  },
  n1: {
    id: 'n1',
    skillGroup: 'writing',
    ieltsSkill: 'W',
    strand: 'language',
    title: 'Error Boss',
    defaultMinutes: 8,
    defaultMode: 'training',
    shortFriendly: true,
  },
  n2: {
    id: 'n2',
    skillGroup: 'writing',
    ieltsSkill: 'W',
    strand: 'output',
    title: 'Overview Forge',
    defaultMinutes: 10,
    defaultMode: 'training',
    shortFriendly: true,
  },
  n3: {
    id: 'n3',
    skillGroup: 'writing',
    ieltsSkill: 'W',
    strand: 'output',
    title: 'Xưởng Tái tạo',
    defaultMinutes: 12,
    defaultMode: 'training',
    shortFriendly: false,
  },
  n4: {
    id: 'n4',
    skillGroup: 'reading',
    ieltsSkill: 'R',
    strand: 'input',
    title: 'Vườn Input',
    defaultMinutes: 15,
    defaultMode: 'training',
    shortFriendly: true,
  },
  n5: {
    id: 'n5',
    skillGroup: 'speaking',
    ieltsSkill: 'S',
    strand: 'language',
    title: 'Prosody Lab',
    defaultMinutes: 8,
    defaultMode: 'training',
    shortFriendly: true,
  },
};

const GAMES_BY_SKILL: Record<IeltsSkill, GameId[]> = {
  L: ['l1', 'l2'],
  R: ['r1', 'r2', 'r3', 'n4'],
  W: ['w1', 'w2', 'n2', 'n3', 'n1'],
  S: ['s1', 's2', 'n5'],
};

const ALL_CANDIDATE_GAMES: GameId[] = [
  'v2',
  'v3',
  'l1',
  'l2',
  'r1',
  'r2',
  'r3',
  'w1',
  'w2',
  's1',
  's2',
  'x1',
  'n1',
  'n2',
  'n3',
  'n4',
  'n5',
];

const SKILL_LABEL_VI: Record<IeltsSkill, string> = {
  L: 'Listening',
  R: 'Reading',
  W: 'Writing',
  S: 'Speaking',
};

export interface PlannerProfileInput {
  targetBands: Record<IeltsSkill, number>;
  estimatedBands: Record<IeltsSkill, number | null>;
  skillLevels?: Partial<Record<GameId, number>>;
  dailyGoalMin?: number;
}

export interface PlannerAttemptSummary {
  gameId: GameId;
  startedAt: number;
  endedAt?: number;
  mode?: 'training' | 'exam' | 'sprint';
  score?: number;
  total?: number;
}

export interface PlannerBossInput {
  code: string;
  titleVi: string;
  mascotNameVi?: string;
  hp: number;
  status?: 'active' | 'stunned' | 'defeated';
  occurrenceCount?: number;
}

export interface TopicTrendsWeights {
  schemaVersion?: string;
  activeQuarter?: string;
  forecastQuarter?: string;
  writingTask2TopicWeights?: Record<string, number>;
  speakingPart1TopicWeights?: Record<string, number>;
  emergingTopics2026?: Array<{
    slug: string;
    labelVi: string;
    weight: number;
    skills: string[];
  }>;
}

/** Gợi ý Tuần chuyên đề do X1 Exam Room ghi vào `db.kv['x1_weekly_focus_recommendation']`. */
export interface WeeklyFocusRecommendation {
  skill?: IeltsSkill;
  gameId?: GameId;
  recommendedGameId?: GameId;
  qtype?: string;
  labelVi?: string;
  reasonVi?: string;
  share?: number;
  errorShare?: number;
  createdAt?: number;
  expiresAt?: number;
}

export interface BuildTodayPlanInput {
  profile: PlannerProfileInput;
  dueCardsCount: number;
  now?: Date;
  recentAttempts?: readonly PlannerAttemptSummary[];
  /** Chế độ "Ngày bận (~10 phút)" (F14 / 20 §4.6). */
  busyMode?: boolean;
  /** Giai đoạn học từ Band Gates (`G-A..G-D`). Nếu bỏ trống sẽ suy ra từ band yếu nhất. */
  phase?: StudyPhase;
  /** Danh sách Error Boss N1 đang sống để cộng trọng số `boss` và tạo câu giải thích có số thật. */
  activeBosses?: readonly PlannerBossInput[];
  /** Trọng số xu hướng đề từ `public/data/planner/topic_trends_weights.json`. */
  topicWeights?: TopicTrendsWeights | null;
  /** Danh sách slug chủ đề vừa luyện 14 ngày qua (tránh trùng lặp). */
  recentTopics?: readonly string[];
  /** Gợi ý Tuần chuyên đề đọc từ `db.kv['x1_weekly_focus_recommendation']`. */
  weeklyFocus?: WeeklyFocusRecommendation | null;
  /** Số ngày nghỉ liên tiếp trước hôm nay (≥ 3 → V1 chế độ phục hồi 50 thẻ). */
  daysAway?: number;
  /** Tổng thẻ quá hạn (nếu > 180 bật van tải giảm thẻ mới). */
  reviewBacklog?: number;
}

export type PlannedStage =
  | 'warmup'
  | 'deep_normal'
  | 'deep_elite'
  | 'deep_secondary'
  | 'campfire'
  | 'daily_puzzle';

export interface PlannedTask {
  id: string;
  gameId: GameId;
  skillGroup: GameSkillGroup;
  mode: 'training' | 'exam' | 'sprint';
  title: string;
  reasonVi: string;
  estMinutes: number;
  priority: number;
  completed: boolean;
  stage?: PlannedStage;
  topicSlug?: string;
  topicLabelVi?: string;
  score?: number;
  queryExtra?: string;
}

export interface DailyPuzzleSuggestion {
  gameId: 'v3';
  title: string;
  estMinutes: number;
  path: string;
  reasonVi: string;
}

export interface ActiveBossBanner {
  code: string;
  titleVi: string;
  mascotNameVi: string;
  hp: number;
  reasonVi: string;
}

export interface DailyPlan {
  date: string;
  goalMinutes: number;
  totalMinutes: number;
  weakestSkill: IeltsSkill;
  tasks: PlannedTask[];
  phase?: StudyPhase;
  deepFork?: {
    normal: PlannedTask;
    elite: PlannedTask;
  };
  dailyPuzzle?: DailyPuzzleSuggestion;
  weeklyFocusApplied?: string | null;
  recoveryMode?: boolean;
  activeBossBanner?: ActiveBossBanner | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Ngày học địa phương (lùi 4 giờ để 00:00–03:59 vẫn tính ngày hôm trước, khớp `formatDateKey`). */
function localStudyDate(now: Date): Date {
  return new Date(now.getTime() - DAY_ROLLOVER_HOUR * 3_600_000);
}

/** Khoảng cách theo số ngày học địa phương (chuyển ngày 04:00) thay vì chia MS_PER_DAY UTC (F3). */
function daysSinceLastPlay(
  gameId: GameId,
  attempts: readonly PlannerAttemptSummary[],
  todayKey: string,
): number {
  let latestKey: string | null = null;
  for (const a of attempts) {
    if (a.gameId === gameId) {
      const key = formatDateKey(new Date(a.startedAt));
      if (latestKey === null || key > latestKey) {
        latestKey = key;
      }
    }
  }
  if (latestKey === null) return Number.POSITIVE_INFINITY;
  return Math.max(0, diffCalendarDays(latestKey, todayKey));
}

function playedSkillYesterday(
  skill: 'W' | 'S',
  attempts: readonly PlannerAttemptSummary[],
  todayKey: string,
): boolean {
  const skillGames = new Set<GameId>(GAMES_BY_SKILL[skill]);
  return attempts.some((a) => {
    if (!skillGames.has(a.gameId)) return false;
    const key = formatDateKey(new Date(a.startedAt));
    return diffCalendarDays(key, todayKey) === 1;
  });
}

function yesterdayAccuracy(
  gameId: GameId,
  attempts: readonly PlannerAttemptSummary[],
  todayKey: string,
): number | null {
  let score = 0;
  let total = 0;
  for (const a of attempts) {
    if (a.gameId !== gameId) continue;
    const key = formatDateKey(new Date(a.startedAt));
    if (diffCalendarDays(key, todayKey) !== 1) continue;
    if (typeof a.score === 'number' && typeof a.total === 'number' && a.total > 0) {
      score += a.score;
      total += a.total;
    }
  }
  return total > 0 ? score / total : null;
}

function attemptDurationMinutes(a: PlannerAttemptSummary): number {
  if (typeof a.endedAt === 'number' && a.endedAt > a.startedAt) {
    return Math.max(1, Math.round((a.endedAt - a.startedAt) / 60_000));
  }
  return PLANNER_GAMES[a.gameId]?.defaultMinutes ?? 8;
}

function strandForAttempt(a: PlannerAttemptSummary): StrandId {
  if (a.mode === 'sprint' && (a.gameId === 'v1' || a.gameId === 'v2' || a.gameId === 'v3')) {
    return 'fluency';
  }
  return PLANNER_GAMES[a.gameId]?.strand ?? 'language';
}

/**
 * Suy ra giai đoạn `G-A..G-D` từ band ước lượng của kỹ năng yếu nhất khi chưa có Band Gate store.
 */
export function inferStudyPhaseFromProfile(profile: PlannerProfileInput): StudyPhase {
  const bands = (['L', 'R', 'W', 'S'] as const).map((sk) => profile.estimatedBands[sk] ?? 6.0);
  const lowest = Math.min(...bands);
  if (lowest < 6.5) return 'G-A';
  if (lowest < 7.0) return 'G-B';
  if (lowest < 7.5) return 'G-C';
  return 'G-D';
}

/**
 * Chuẩn hóa đối tượng gợi ý Tuần chuyên đề đọc từ `db.kv['x1_weekly_focus_recommendation']`.
 */
export function parseWeeklyFocusRecommendation(
  raw: unknown,
  nowMs: number = Date.now(),
): WeeklyFocusRecommendation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const createdAt = typeof obj.createdAt === 'number' ? obj.createdAt : undefined;
  const expiresAt =
    typeof obj.expiresAt === 'number'
      ? obj.expiresAt
      : createdAt !== undefined
        ? createdAt + 7 * 86_400_000
        : undefined;
  if (typeof expiresAt === 'number' && expiresAt < nowMs) return null;

  const modesArr = Array.isArray(obj.recommendedModes) ? obj.recommendedModes : [];
  const firstRecommendedMode = typeof modesArr[0] === 'string' ? modesArr[0] : undefined;
  const weakArr = Array.isArray(obj.topWeakTypes)
    ? (obj.topWeakTypes as Array<Record<string, unknown>>)
    : [];
  const firstWeak = weakArr[0];

  const rawGame =
    typeof obj.gameId === 'string'
      ? obj.gameId
      : typeof obj.recommendedGameId === 'string'
        ? obj.recommendedGameId
        : firstRecommendedMode;
  const gameId =
    rawGame && Object.prototype.hasOwnProperty.call(PLANNER_GAMES, rawGame)
      ? (rawGame as GameId)
      : undefined;
  const rawSkill = typeof obj.skill === 'string' ? obj.skill.toUpperCase() : undefined;
  const weakSkill =
    firstWeak && typeof firstWeak.skill === 'string' ? firstWeak.skill.toUpperCase() : undefined;
  const skill =
    rawSkill === 'L' || rawSkill === 'R' || rawSkill === 'W' || rawSkill === 'S'
      ? (rawSkill as IeltsSkill)
      : weakSkill === 'L' || weakSkill === 'R' || weakSkill === 'W' || weakSkill === 'S'
        ? (weakSkill as IeltsSkill)
        : gameId
          ? PLANNER_GAMES[gameId].ieltsSkill
          : rawSkill === 'LR'
            ? ('R' as IeltsSkill)
            : undefined;

  if (!gameId && !skill) return null;

  const qtype =
    typeof obj.qtype === 'string'
      ? obj.qtype
      : firstWeak && typeof firstWeak.qType === 'string'
        ? firstWeak.qType
        : undefined;
  const weakLabel =
    firstWeak && typeof firstWeak.labelVi === 'string' && firstWeak.labelVi.trim()
      ? firstWeak.labelVi.trim()
      : undefined;
  const labelVi =
    typeof obj.labelVi === 'string' && obj.labelVi.trim()
      ? obj.labelVi.trim()
      : weakLabel
        ? weakLabel
        : qtype
          ? qtype
          : gameId
            ? PLANNER_GAMES[gameId].title
            : skill
              ? SKILL_LABEL_VI[skill]
              : 'Chuyên đề yếu';
  const share =
    typeof obj.share === 'number'
      ? obj.share
      : typeof obj.errorShare === 'number'
        ? obj.errorShare
        : undefined;
  const reasonVi =
    typeof obj.reasonVi === 'string' && obj.reasonVi.trim()
      ? obj.reasonVi
      : typeof obj.summaryVi === 'string' && obj.summaryVi.trim()
        ? obj.summaryVi
        : undefined;

  return {
    skill,
    gameId,
    qtype,
    labelVi,
    reasonVi,
    share,
    createdAt,
    expiresAt,
  };
}

/**
 * Chọn 1 chủ đề trọng tâm theo `topic_trends_weights.json`, giảm trọng số chủ đề vừa học.
 */
export function pickWeightedTopic(
  weights: TopicTrendsWeights | null | undefined,
  gameId: GameId,
  recentTopics: readonly string[] = [],
): { slug: string; labelVi: string } | null {
  if (!weights) return null;
  const recentSet = new Set(recentTopics);
  const code = gameId.toUpperCase();

  const emerging = (weights.emergingTopics2026 ?? []).filter(
    (item) => item.skills.includes(code) || item.skills.length === 0,
  );
  if (emerging.length > 0) {
    const best = [...emerging].sort((a, b) => {
      const scoreA = a.weight * (recentSet.has(a.slug) ? 0.35 : 1);
      const scoreB = b.weight * (recentSet.has(b.slug) ? 0.35 : 1);
      return scoreB - scoreA;
    })[0];
    return { slug: best.slug, labelVi: best.labelVi };
  }

  if (gameId === 'w1' || gameId === 'w2' || gameId === 'n3') {
    const entries = Object.entries(weights.writingTask2TopicWeights ?? {});
    if (entries.length > 0) {
      const [slug] = entries.sort((a, b) => {
        const sA = a[1] * (recentSet.has(a[0]) ? 0.35 : 1);
        const sB = b[1] * (recentSet.has(b[0]) ? 0.35 : 1);
        return sB - sA;
      })[0];
      return { slug, labelVi: slug.replace(/_/g, ' ') };
    }
  }

  if (gameId === 's1' || gameId === 's2') {
    const entries = Object.entries(weights.speakingPart1TopicWeights ?? {});
    if (entries.length > 0) {
      const [topic] = entries.sort((a, b) => {
        const sA = a[1] * (recentSet.has(a[0]) ? 0.35 : 1);
        const sB = b[1] * (recentSet.has(b[0]) ? 0.35 : 1);
        return sB - sA;
      })[0];
      return { slug: topic, labelVi: topic };
    }
  }

  return null;
}

/**
 * Tải nhẹ `public/data/planner/topic_trends_weights.json` (fallback `null` nếu offline/404).
 */
export async function fetchTopicTrendsWeights(baseUrl = '/'): Promise<TopicTrendsWeights | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const normalized = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    const res = await fetch(`${normalized}data/planner/topic_trends_weights.json`);
    if (!res.ok) return null;
    const json = (await res.json()) as TopicTrendsWeights;
    return json && typeof json === 'object' ? json : null;
  } catch {
    return null;
  }
}

/**
 * Tính cân bằng 4 mạch học của Paul Nation (PP-06) trong `windowDays` ngày học gần nhất (mặc định 7 ngày).
 * Mạch nào < 15% tổng thời lượng sẽ được gắn cờ `underrepresented` để Hôm nay đề xuất bù.
 */
export function computeFourStrands(
  attempts: readonly PlannerAttemptSummary[],
  now: Date = new Date(),
  windowDays = 7,
): FourStrandsSummary {
  const todayKey = formatDateKey(now);
  const mins: Record<StrandId, number> = {
    input: 0,
    output: 0,
    language: 0,
    fluency: 0,
  };

  for (const a of attempts) {
    const key = formatDateKey(new Date(a.startedAt));
    const age = diffCalendarDays(key, todayKey);
    if (age < 0 || age >= windowDays) continue;
    const strand = strandForAttempt(a);
    mins[strand] += attemptDurationMinutes(a);
  }

  const totalMinutes = mins.input + mins.output + mins.language + mins.fluency;
  const strandOrder: StrandId[] = ['input', 'output', 'language', 'fluency'];
  const underrepresented: StrandId[] = [];

  const strands = {} as Record<StrandId, StrandStat>;
  for (const id of strandOrder) {
    const pct = totalMinutes > 0 ? Math.round((mins[id] / totalMinutes) * 100) : 0;
    const isLow = totalMinutes > 0 && pct < 15;
    if (isLow) underrepresented.push(id);
    strands[id] = {
      id,
      labelVi: STRAND_LABELS_VI[id],
      minutes: mins[id],
      pct,
      underrepresented: isLow,
    };
  }

  return {
    windowDays,
    totalMinutes,
    strands,
    underrepresented,
  };
}

function getTopActiveBoss(bosses?: readonly PlannerBossInput[]): PlannerBossInput | null {
  if (!bosses || bosses.length === 0) return null;
  const alive = bosses.filter((b) => b.status !== 'defeated' && b.hp > 0);
  if (alive.length === 0) return null;
  return [...alive].sort((a, b) => {
    if (b.hp !== a.hp) return b.hp - a.hp;
    return (b.occurrenceCount ?? 1) - (a.occurrenceCount ?? 1);
  })[0];
}

export function buildDailyPuzzleSuggestion(dateKey: string): DailyPuzzleSuggestion {
  return {
    gameId: 'v3',
    title: 'Câu đố Paraphrase Hôm nay',
    estMinutes: 2,
    path: `/play/v3?daily=1&date=${encodeURIComponent(dateKey)}`,
    reasonVi: '1 câu đề Task 2/ngày (~1,5 phút) · Chấm 3 trục giữ nghĩa, đổi cấu trúc, từ chính xác.',
  };
}

/** Tạo nhiệm vụ nhanh "Giữ chuỗi 5 phút" (F14). */
export function createKeepStreakTask(now: Date = new Date()): PlannedTask {
  const date = formatDateKey(now);
  return {
    id: `${date}:v1:keep-streak`,
    gameId: 'v1',
    skillGroup: 'vocab',
    mode: 'sprint',
    title: 'Giữ chuỗi nhanh (5 phút)',
    reasonVi: 'Ôn nhanh 5–10 thẻ đến hạn để bảo vệ chuỗi ngày học.',
    estMinutes: 5,
    priority: 1,
    completed: false,
    stage: 'warmup',
  };
}

/** Kế hoạch "Ngày bận (~10 phút)": V1 10 thẻ + 1 drill tiêu chí yếu nhất/Boss sống + Câu đố hôm nay (20 §4.6). */
export function buildBusyDayPlan(input: Omit<BuildTodayPlanInput, 'busyMode'>): DailyPlan {
  return buildTodayPlan({ ...input, busyMode: true });
}

export interface ScoredCandidate {
  gameId: GameId;
  score: number;
  crit: number;
  strand: number;
  boss: number;
  vn: number;
  stale: number;
  exam: number;
  phaseBonus: number;
  weeklyFocusBonus: number;
  reasonVi: string;
}

/**
 * Chấm điểm ứng viên Hôm nay v2 theo đúng công thức `20-DANH-MUC-GAME.md` §4.2:
 * `score = 0.35*crit + 0.20*strand + 0.15*boss + 0.10*vn + 0.10*stale + 0.10*exam + PHASE_BONUS - penalties`
 */
export function scoreTodayCandidates(params: {
  profile: PlannerProfileInput;
  recentAttempts: readonly PlannerAttemptSummary[];
  dateKey: string;
  now: Date;
  phase: StudyPhase;
  strands: FourStrandsSummary;
  weakestSkill: IeltsSkill;
  plannedSkills: ReadonlySet<IeltsSkill>;
  usedGames: ReadonlySet<GameId>;
  activeBosses?: readonly PlannerBossInput[];
  weeklyFocus?: WeeklyFocusRecommendation | null;
  playedWYesterday: boolean;
  playedSYesterday: boolean;
  examDueScore: number;
}): ScoredCandidate[] {
  const {
    profile,
    recentAttempts,
    dateKey,
    phase,
    strands,
    weakestSkill,
    plannedSkills,
    usedGames,
    activeBosses = [],
    weeklyFocus,
    playedWYesterday,
    playedSYesterday,
    examDueScore,
  } = params;

  const topBoss = getTopActiveBoss(activeBosses);
  const aliveBosses = activeBosses.filter((b) => b.status !== 'defeated' && b.hp > 0);
  const langShare = strands.totalMinutes > 0 ? strands.strands.language.pct / 100 : 0;

  const results: ScoredCandidate[] = [];

  for (const gameId of ALL_CANDIDATE_GAMES) {
    if (usedGames.has(gameId)) continue;
    const meta = PLANNER_GAMES[gameId];
    const skill = meta.ieltsSkill ?? weakestSkill;

    // Luật luân phiên sản xuất W/S: nếu hôm qua đã làm W/S (và không phải kỹ năng yếu nhất) thì tránh lặp
    if ((gameId === 'w1' || gameId === 'w2') && playedWYesterday && weakestSkill !== 'W') {
      continue;
    }
    if ((gameId === 's1' || gameId === 's2') && playedSYesterday && weakestSkill !== 'S') {
      continue;
    }

    const target = profile.targetBands[skill];
    const est = profile.estimatedBands[skill] ?? 6.0;
    const gap = Math.max(0, target - est);

    // 1. crit (0.35)
    const crit = clamp(gap / 1.5, 0, 1);

    // 2. strand (0.20)
    const share7d = strands.totalMinutes > 0 ? strands.strands[meta.strand].pct / 100 : 0.2;
    const strand =
      strands.totalMinutes > 0
        ? clamp((0.25 - share7d) / 0.25, 0, 1) * (share7d < 0.15 ? 1.5 : 1)
        : 0.25;

    // 3. boss (0.15)
    const boss =
      gameId === 'n1' && aliveBosses.length > 0
        ? Math.max(
            ...aliveBosses.map(
              (b) => (clamp(b.hp, 0, 100) / 100) * Math.min(Math.max(1, b.occurrenceCount ?? 1) / 3, 1),
            ),
          )
        : 0;

    // 4. vn (0.10)
    const vn = VN_SKILL_WEIGHTS[skill] * (est < target - 0.5 ? 1 : 0.3);

    // 5. stale (0.10)
    const days = daysSinceLastPlay(gameId, recentAttempts, dateKey);
    const stale = Number.isFinite(days) ? clamp(days / 7, 0, 1) : 1;

    // 6. exam (0.10)
    const exam = gameId === 'x1' ? examDueScore : 0;

    // 7. PHASE_BONUS (+0.15)
    const phaseBonus = PHASE_BONUS[phase][gameId] ?? 0;

    // 8. Tuần chuyên đề từ X1 (+0.35 nếu khớp gameId, +0.20 nếu khớp skill)
    let weeklyFocusBonus = 0;
    if (weeklyFocus) {
      if (weeklyFocus.gameId === gameId) weeklyFocusBonus = 0.35;
      else if (!weeklyFocus.gameId && weeklyFocus.skill === meta.ieltsSkill) weeklyFocusBonus = 0.2;
    }

    // 9. Penalties
    const sameSkillPenalty = meta.ieltsSkill && plannedSkills.has(meta.ieltsSkill) ? 0.3 : 0;
    const accYest = yesterdayAccuracy(gameId, recentAttempts, dateKey);
    const tooEasyPenalty = accYest !== null && accYest > 0.9 ? 0.2 : 0;
    const langCapPenalty = meta.strand === 'language' && langShare > 0.35 ? 0.25 : 0;

    // Small level tie-breaker (lower level slightly favored)
    const lvl = profile.skillLevels?.[gameId] ?? 1;
    const levelTie = clamp((10 - lvl) / 100, 0, 0.09);

    const score =
      PLANNER_SCORE_WEIGHTS.crit * crit +
      PLANNER_SCORE_WEIGHTS.strand * strand +
      PLANNER_SCORE_WEIGHTS.boss * boss +
      PLANNER_SCORE_WEIGHTS.vn * vn +
      PLANNER_SCORE_WEIGHTS.stale * stale +
      PLANNER_SCORE_WEIGHTS.exam * exam +
      phaseBonus +
      weeklyFocusBonus +
      levelTie -
      sameSkillPenalty -
      tooEasyPenalty -
      langCapPenalty;

    let reasonVi: string;
    if (weeklyFocusBonus > 0 && weeklyFocus) {
      const pctText =
        typeof weeklyFocus.share === 'number'
          ? ` (${Math.round(weeklyFocus.share * 100)}% lỗi bài thi X1 gần nhất)`
          : '';
      reasonVi =
        weeklyFocus.reasonVi ??
        `Tuần chuyên đề sau X1: tập trung ${weeklyFocus.labelVi}${pctText}.`;
    } else if (gameId === 'n1' && topBoss) {
      const bossLabel = topBoss.mascotNameVi
        ? `${topBoss.mascotNameVi} · ${topBoss.titleVi}`
        : topBoss.titleVi;
      reasonVi = `Boss ${bossLabel} đang sống · ${topBoss.hp}% máu (${topBoss.occurrenceCount ?? 1} lần lặp).`;
    } else if (gameId === 'x1' && examDueScore > 0) {
      reasonVi = 'Thi thử định kỳ hằng tuần để cập nhật band ước lượng chính xác.';
    } else if (strands.totalMinutes > 0 && strands.strands[meta.strand].underrepresented) {
      reasonVi = `Bù mạch ${STRAND_LABELS_VI[meta.strand]} (${strands.strands[meta.strand].pct}% trong 7 ngày qua) để cân bằng 4 mạch học.`;
    } else {
      reasonVi = `${SKILL_LABEL_VI[skill]} đang cách mục tiêu ${gap.toFixed(1)} band (giai đoạn ${phase}) — ưu tiên luyện hôm nay.`;
    }

    results.push({
      gameId,
      score,
      crit,
      strand,
      boss,
      vn,
      stale,
      exam,
      phaseBonus,
      weeklyFocusBonus,
      reasonVi,
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

/**
 * Xây dựng kế hoạch "Chuyến hôm nay" v2 (`20-DANH-MUC-GAME.md` §4.1–4.2, §4.6):
 * - Chấm ứng viên theo công thức 6 trọng số `W` + `PHASE_BONUS` `G-A..G-D` + Boss sống + Tuần chuyên đề X1.
 * - Tạo Ngã ba Làm sâu Chặng 2 (Đường Thường 10–15' vs Thử thách Elite 25–40') và Câu đố Paraphrase Hôm nay.
 * - Giữ 100% tương thích ngược với bộ test planner & E2E.
 */
export function buildTodayPlan(input: BuildTodayPlanInput): DailyPlan {
  const {
    profile,
    dueCardsCount,
    now = new Date(),
    recentAttempts = [],
    busyMode = false,
    activeBosses = [],
    topicWeights = null,
    recentTopics = [],
    weeklyFocus: rawWeeklyFocus = null,
    daysAway = 0,
    reviewBacklog,
  } = input;

  const date = formatDateKey(now);
  const goalMinutes = busyMode ? 10 : Math.max(10, profile.dailyGoalMin ?? 45);
  const phase: StudyPhase = input.phase ?? inferStudyPhaseFromProfile(profile);
  const weeklyFocus = parseWeeklyFocusRecommendation(rawWeeklyFocus, now.getTime());
  const topBoss = getTopActiveBoss(activeBosses);
  const recoveryMode = daysAway >= 3 || (reviewBacklog !== undefined && reviewBacklog > 180);

  const activeBossBanner: ActiveBossBanner | null = topBoss
    ? {
        code: topBoss.code,
        titleVi: topBoss.titleVi,
        mascotNameVi: topBoss.mascotNameVi ?? 'Boss lỗi',
        hp: topBoss.hp,
        reasonVi: `Boss ${topBoss.titleVi} đang sống · ${topBoss.hp}% máu`,
      }
    : null;

  const dailyPuzzle = buildDailyPuzzleSuggestion(date);

  // Tính khoảng cách band từng kỹ năng
  const skills: IeltsSkill[] = ['L', 'R', 'W', 'S'];
  const skillGaps = skills
    .map((skill) => {
      const est = profile.estimatedBands[skill] ?? 6.0;
      const gap = profile.targetBands[skill] - est;
      const staleness = Math.min(
        ...GAMES_BY_SKILL[skill].map((g) => daysSinceLastPlay(g, recentAttempts, date)),
      );
      return { skill, gap, staleness };
    })
    .sort((a, b) => {
      if (Math.abs(b.gap - a.gap) > 1e-6) return b.gap - a.gap;
      return b.staleness - a.staleness;
    });

  const weakestSkill = skillGaps[0].skill;
  const tasks: PlannedTask[] = [];
  const usedGames = new Set<GameId>();
  const plannedSkills = new Set<IeltsSkill>();
  let totalMinutes = 0;

  const pushTask = (
    gameId: GameId,
    reasonVi: string,
    opts: {
      estMinutesOverride?: number;
      modeOverride?: 'training' | 'exam' | 'sprint';
      stage?: PlannedStage;
      score?: number;
      queryExtra?: string;
    } = {},
  ): PlannedTask => {
    const meta = PLANNER_GAMES[gameId];
    const estMinutes = opts.estMinutesOverride ?? meta.defaultMinutes;
    const topic = pickWeightedTopic(topicWeights, gameId, recentTopics);
    const task: PlannedTask = {
      id: `${date}:${gameId}:${tasks.length + 1}`,
      gameId,
      skillGroup: meta.skillGroup,
      mode: opts.modeOverride ?? meta.defaultMode,
      title: meta.title,
      reasonVi,
      estMinutes,
      priority: tasks.length + 1,
      completed: false,
      stage: opts.stage,
      score: opts.score,
      queryExtra: opts.queryExtra,
      ...(topic ? { topicSlug: topic.slug, topicLabelVi: topic.labelVi } : {}),
    };
    tasks.push(task);
    usedGames.add(gameId);
    if (meta.ieltsSkill) plannedSkills.add(meta.ieltsSkill);
    totalMinutes += estMinutes;
    return task;
  };

  // 0. Gói bận 10 phút (§4.6): V1 10 thẻ (4') + 1 drill tiêu chí yếu nhất/Boss sống (5') + Câu đố hôm nay (1')
  if (busyMode) {
    pushTask(
      'v1',
      dueCardsCount > 0
        ? `Gói bận: ôn nhanh ${Math.min(10, dueCardsCount)} thẻ sắp quên nhất (không thêm thẻ mới).`
        : 'Gói bận: ôn nhanh 10 thẻ lõi để giữ chuỗi ngày học.',
      { estMinutesOverride: 4, modeOverride: 'sprint', stage: 'warmup' },
    );

    if (topBoss) {
      pushTask(
        'n1',
        `Boss ${topBoss.titleVi} đang sống · ${topBoss.hp}% máu — đánh nhanh 1 hiệp để hạ nhiệt.`,
        { estMinutesOverride: 5, modeOverride: 'sprint', stage: 'deep_normal' },
      );
    } else if (weakestSkill === 'W') {
      pushTask('w2', 'Writing yếu nhất — 1 vòng Sprint 5 phút giữ phản xạ diễn đạt.', {
        estMinutesOverride: 5,
        modeOverride: 'sprint',
        stage: 'deep_normal',
      });
    } else if (weakestSkill === 'S') {
      pushTask('s2', 'Speaking yếu nhất — 2 câu phản xạ 3 giây liền mạch.', {
        estMinutesOverride: 5,
        modeOverride: 'sprint',
        stage: 'deep_normal',
      });
    } else if (weakestSkill === 'R') {
      pushTask('r1', 'Reading yếu nhất — 3 câu nhanh có bằng chứng.', {
        estMinutesOverride: 5,
        modeOverride: 'training',
        stage: 'deep_normal',
      });
    } else {
      pushTask('l1', 'Listening yếu nhất — 3 câu bẫy ngắn giữ tai nhạy.', {
        estMinutesOverride: 5,
        modeOverride: 'training',
        stage: 'deep_normal',
      });
    }

    pushTask('v3', 'Câu đố Paraphrase Hôm nay (~1 phút) — chốt nhịp ngày bận.', {
      estMinutesOverride: 1,
      modeOverride: 'sprint',
      stage: 'daily_puzzle',
      queryExtra: 'daily=1',
    });

    return {
      date,
      goalMinutes: 10,
      totalMinutes,
      weakestSkill,
      tasks,
      phase,
      dailyPuzzle,
      weeklyFocusApplied: null,
      recoveryMode,
      activeBossBanner,
    };
  }

  // 1. Chặng 1 — Khởi động: V1 Daily Run luôn đứng đầu nếu có thẻ đến hạn
  if (dueCardsCount > 0) {
    const v1Min = goalMinutes <= 15 ? 8 : Math.min(15, Math.max(8, Math.ceil(dueCardsCount / 4)));
    const v1Reason = recoveryMode
      ? `Chế độ phục hồi: cứu trước ${Math.min(50, dueCardsCount)} thẻ dễ quên nhất (tạm dừng thẻ mới).`
      : topBoss
        ? `Ôn ${dueCardsCount} thẻ đến hạn + 1 hiệp chặn Boss ${topBoss.titleVi} (${topBoss.hp}% máu).`
        : `Ôn ${dueCardsCount} thẻ đến hạn để giữ trí nhớ dài hạn.`;
    pushTask('v1', v1Reason, { estMinutesOverride: v1Min, stage: 'warmup' });
  }

  // Ngày mục tiêu ngắn (<= 15 phút): V1 + 1 bài ngắn (giữ đúng hợp đồng 2 việc <= 20 phút)
  if (goalMinutes <= 15) {
    const shortCandidates: GameId[] = ['v2', 'v3', 'l2', 's2', 'w2', 'n1', 'n5'];
    const pick = shortCandidates
      .filter((g) => !usedGames.has(g))
      .sort(
        (a, b) =>
          daysSinceLastPlay(b, recentAttempts, date) -
          daysSinceLastPlay(a, recentAttempts, date),
      )[0];
    if (pick) {
      pushTask(pick, 'Phiên ngắn ngày bận để giữ nhịp học.', {
        estMinutesOverride: 7,
        stage: 'deep_normal',
      });
    }
    return {
      date,
      goalMinutes,
      totalMinutes,
      weakestSkill,
      tasks,
      phase,
      dailyPuzzle,
      weeklyFocusApplied: null,
      recoveryMode,
      activeBossBanner,
    };
  }

  const strands = computeFourStrands(recentAttempts, now, 7);
  const playedWYesterday = playedSkillYesterday('W', recentAttempts, date);
  const playedSYesterday = playedSkillYesterday('S', recentAttempts, date);

  // 2. Thi thử định kỳ X1 (cuối tuần & >= 7 ngày hoặc >= 10 ngày)
  const daysSinceX1 = daysSinceLastPlay('x1', recentAttempts, date);
  const localDayOfWeek = localStudyDate(now).getDay();
  const isWeekend = localDayOfWeek === 0 || localDayOfWeek === 6;
  const examDueScore =
    goalMinutes >= 45 && isWeekend && daysSinceX1 >= 7
      ? 1
      : goalMinutes >= 45 && Number.isFinite(daysSinceX1) && daysSinceX1 >= 10
        ? 0.8
        : 0;

  if (examDueScore > 0) {
    pushTask(
      'x1',
      'Thi thử định kỳ hằng tuần để cập nhật band ước lượng chính xác.',
      { estMinutesOverride: 25, modeOverride: 'exam', stage: 'deep_elite', score: 1 },
    );
  }

  // 3. Chấm điểm toàn bộ ứng viên theo công thức §4.2
  const scoredInitial = scoreTodayCandidates({
    profile,
    recentAttempts,
    dateKey: date,
    now,
    phase,
    strands,
    weakestSkill,
    plannedSkills,
    usedGames,
    activeBosses,
    weeklyFocus,
    playedWYesterday,
    playedSYesterday,
    examDueScore,
  });

  // Dựng Ngã ba Làm sâu Chặng 2 (Đường Thường 10-15' vs Thử thách Elite 25-40')
  const normalCandidate =
    scoredInitial.find((c) => PLANNER_GAMES[c.gameId].defaultMinutes <= 15 && c.gameId !== 'x1') ??
    scoredInitial[0];
  const elitePool: GameId[] = ['w1', 'x1', 's1', 'r1', 'l1'].filter((g) => {
    if (g === 'w1' && playedWYesterday && weakestSkill !== 'W') return false;
    if (g === 's1' && playedSYesterday && weakestSkill !== 'S') return false;
    return true;
  }) as GameId[];
  const eliteCandidate =
    scoredInitial.find((c) => elitePool.includes(c.gameId) && c.gameId !== normalCandidate?.gameId) ??
    scoredInitial.find((c) => elitePool.includes(c.gameId)) ??
    scoredInitial[0];

  const makeForkTask = (
    cand: ScoredCandidate,
    variant: 'normal' | 'elite',
  ): PlannedTask => {
    const meta = PLANNER_GAMES[cand.gameId];
    const est =
      variant === 'elite'
        ? Math.max(25, meta.defaultMinutes)
        : Math.min(15, Math.max(8, meta.defaultMinutes));
    const mode =
      variant === 'elite' && (cand.gameId === 'r1' || cand.gameId === 'l1' || cand.gameId === 'x1')
        ? 'exam'
        : meta.defaultMode;
    const topic = pickWeightedTopic(topicWeights, cand.gameId, recentTopics);
    return {
      id: `${date}:${cand.gameId}:fork-${variant}`,
      gameId: cand.gameId,
      skillGroup: meta.skillGroup,
      mode,
      title: meta.title,
      reasonVi: cand.reasonVi,
      estMinutes: est,
      priority: 2,
      completed: false,
      stage: variant === 'elite' ? 'deep_elite' : 'deep_normal',
      score: Number(cand.score.toFixed(3)),
      ...(topic ? { topicSlug: topic.slug, topicLabelVi: topic.labelVi } : {}),
    };
  };

  const deepFork =
    normalCandidate && eliteCandidate
      ? {
          normal: makeForkTask(normalCandidate, 'normal'),
          elite: makeForkTask(eliteCandidate, 'elite'),
        }
      : undefined;

  let weeklyFocusApplied: string | null = null;

  // 3a. Nếu có Tuần chuyên đề từ X1, ưu tiên đặt vào nhiệm vụ chính nếu chưa trùng
  if (weeklyFocus) {
    const focusCand = scoredInitial.find((c) => c.weeklyFocusBonus > 0);
    if (focusCand && !usedGames.has(focusCand.gameId)) {
      pushTask(focusCand.gameId, focusCand.reasonVi, {
        stage: 'deep_normal',
        score: Number(focusCand.score.toFixed(3)),
      });
      weeklyFocusApplied = weeklyFocus.labelVi ?? focusCand.gameId.toUpperCase();
    }
  }

  // 3b. Luôn đảm bảo kỹ năng yếu nhất có ít nhất 1 nhiệm vụ (tôn trọng scoring trong nhóm kỹ năng yếu nhất)
  const weakestCandidates = scoredInitial.filter(
    (c) => PLANNER_GAMES[c.gameId].ieltsSkill === weakestSkill && !usedGames.has(c.gameId),
  );
  if (weakestCandidates.length > 0 && !plannedSkills.has(weakestSkill)) {
    const pick = weakestCandidates[0];
    pushTask(pick.gameId, pick.reasonVi, {
      stage: tasks.length === 1 ? 'deep_normal' : 'deep_secondary',
      score: Number(pick.score.toFixed(3)),
    });
  }

  // 4. Chọn thêm ứng viên điểm cao nhất cho Chặng 2 / Chặng 3 (tối đa 3-4 nhiệm vụ)
  const targetMaxTasks = goalMinutes >= 60 ? 4 : 3;
  while (tasks.length < targetMaxTasks && totalMinutes < goalMinutes - 5) {
    const rescored = scoreTodayCandidates({
      profile,
      recentAttempts,
      dateKey: date,
      now,
      phase,
      strands,
      weakestSkill,
      plannedSkills,
      usedGames,
      activeBosses,
      weeklyFocus,
      playedWYesterday,
      playedSYesterday,
      examDueScore: 0,
    });
    const next = rescored.find(
      (c) => PLANNER_GAMES[c.gameId].defaultMinutes <= goalMinutes - totalMinutes + 10,
    );
    if (!next) break;
    pushTask(next.gameId, next.reasonVi, {
      stage: tasks.length >= 2 ? 'deep_secondary' : 'deep_normal',
      score: Number(next.score.toFixed(3)),
    });
  }

  // 4b. PP-06 Four Strands: nếu có mạch < 15% trong 7 ngày gần nhất thì đề xuất bù
  if (strands.underrepresented.length > 0 && tasks.length < 4) {
    for (const lowStrand of strands.underrepresented) {
      if (tasks.length >= 4) break;
      const alreadyCovered = tasks.some((t) => PLANNER_GAMES[t.gameId].strand === lowStrand);
      if (alreadyCovered) continue;
      const candidate = STRAND_GAMES[lowStrand].find((g) => {
        if (usedGames.has(g)) return false;
        if ((g === 'w1' || g === 'w2') && playedWYesterday && weakestSkill !== 'W') return false;
        if ((g === 's1' || g === 's2') && playedSYesterday && weakestSkill !== 'S') return false;
        return true;
      });
      if (candidate) {
        pushTask(
          candidate,
          `Bù mạch ${STRAND_LABELS_VI[lowStrand]} (${strands.strands[lowStrand].pct}% trong 7 ngày qua) để cân bằng 4 mạch học.`,
          { stage: 'deep_secondary' },
        );
      }
    }
  }

  // 4c. PP-10 Output hypothesis: ngày có >= 20 phút luôn có >= 1 việc sản xuất (W/S),
  // vẫn tôn trọng luật luân phiên W/S nếu hôm qua vừa làm W thì chọn S2.
  const hasProductiveTask = tasks.some((t) => PRODUCTIVE_GAMES.has(t.gameId));
  if (goalMinutes >= 20 && !hasProductiveTask) {
    const prodCandidates: GameId[] = playedWYesterday
      ? ['s2', 's1']
      : ['w2', 's2', 'n2', 'w1', 's1'];
    const prodPick = prodCandidates.find((g) => !usedGames.has(g));
    if (prodPick) {
      if (tasks.length >= 4) {
        const dropped = tasks.pop();
        if (dropped) {
          usedGames.delete(dropped.gameId);
          totalMinutes -= dropped.estMinutes;
        }
      }
      pushTask(
        prodPick,
        'Việc sản xuất mỗi ngày giúp chuyển từ vựng nhận diện sang dùng được thật.',
        { stage: 'deep_secondary' },
      );
    }
  }

  // 5. Lửa trại / bài cầu nối nếu vẫn thiếu số việc (ưu tiên N4 hoặc S2 cho mạch thấp hơn)
  const bridgeGames: GameId[] = ['n4', 'v2', 'v3', 'l2', 's2', 'w2'].filter((g) => {
    if (g === 'w2' && playedWYesterday && weakestSkill !== 'W') return false;
    if (g === 's2' && playedSYesterday && weakestSkill !== 'S') return false;
    return true;
  }) as GameId[];
  bridgeGames.sort(
    (a, b) =>
      daysSinceLastPlay(b, recentAttempts, date) -
      daysSinceLastPlay(a, recentAttempts, date),
  );
  for (const bg of bridgeGames) {
    if (tasks.length >= 4 || (tasks.length >= 3 && totalMinutes >= goalMinutes - 8)) {
      break;
    }
    if (usedGames.has(bg)) continue;
    pushTask(
      bg,
      bg === 'n4'
        ? 'Lửa trại Vườn Input: đọc–nghe thư giãn mở rộng vốn từ tự nhiên.'
        : 'Bài luyện xen kẽ giúp tăng tốc phản xạ từ vựng và kỹ năng thi.',
      { stage: bg === 'n4' ? 'campfire' : 'deep_secondary' },
    );
  }

  return {
    date,
    goalMinutes,
    totalMinutes,
    weakestSkill,
    tasks,
    phase,
    deepFork,
    dailyPuzzle,
    weeklyFocusApplied,
    recoveryMode,
    activeBossBanner,
  };
}

/** Alias khớp tên gọi trong đặc tả `20-DANH-MUC-GAME.md` §4.2. */
export const planToday = buildTodayPlan;

/**
 * Swap a task in the daily plan when the learner clicks "Đổi" (docs/02 §2.2).
 */
export function swapPlanTask(
  plan: DailyPlan,
  taskId: string,
  replacementGameId: GameId,
): DailyPlan {
  const meta = PLANNER_GAMES[replacementGameId];
  let totalMinutes = 0;
  const tasks = plan.tasks.map((task) => {
    const next =
      task.id === taskId
        ? {
            ...task,
            gameId: replacementGameId,
            skillGroup: meta.skillGroup,
            mode: meta.defaultMode,
            title: meta.title,
            estMinutes: meta.defaultMinutes,
            reasonVi: 'Đã đổi theo lựa chọn của bạn.',
          }
        : task;
    totalMinutes += next.estMinutes;
    return next;
  });

  return {
    ...plan,
    totalMinutes,
    tasks,
  };
}
