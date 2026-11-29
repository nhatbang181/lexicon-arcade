import type React from 'react';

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

export type GameSkill = 'vocab' | 'listening' | 'reading' | 'writing' | 'speaking' | 'exam';

export interface GameProps {
  mode: string;
  level: number;
  onExit: (result?: unknown) => void;
  /** Nguồn mở phiên (từ Hôm nay hay Hub, F5). */
  from?: 'today' | 'hub';
  /** Việc kế tiếp trong kế hoạch Hôm nay để Recap gợi ý mở thẳng (F5). */
  nextTask?: {
    taskId: string;
    gameId: string;
    title: string;
    path: string;
  } | null;
  onNextTask?: () => void;
  /** Đồng bộ chế độ Thi thử nội bộ (R1/W1/L1) lên thanh đầu PlayScreen (B7). */
  onExamModeChange?: (isExam: boolean) => void;
}

export type GameStatus = 'ready' | 'coming_soon';

export interface GameDefinition {
  id: GameId;
  code: string;
  skill: GameSkill;
  skillLabelVi: string;
  title: string;
  subtitleVi: string;
  milestone: string;
  status?: GameStatus;
  estMinutes: [number, number];
  requires: { ai?: boolean; mic?: boolean; audio?: boolean };
  modes: Array<'training' | 'exam' | 'sprint'>;
  load: () => Promise<{ default: React.ComponentType<GameProps> }>;
}

type GameMeta = Omit<GameDefinition, 'load'>;

const GAME_METAS: GameMeta[] = [
  {
    id: 'v1',
    code: 'V1',
    skill: 'vocab',
    skillLabelVi: 'Từ vựng',
    title: 'Daily Run',
    subtitleVi: 'Ôn thẻ đến hạn theo lịch nhắc thông minh dưới dạng "chạy màn": tự nhớ ra, gõ ra, nghe ra.',
    milestone: 'M1',
    estMinutes: [8, 12],
    requires: { audio: true },
    modes: ['training', 'sprint'],
  },
  {
    id: 'v2',
    code: 'V2',
    skill: 'vocab',
    skillLabelVi: 'Từ vựng',
    title: 'Collocation Forge',
    subtitleVi: 'Tự gõ ra collocation học thuật, bắt collocation "kiểu Việt" sai.',
    milestone: 'M1',
    estMinutes: [6, 10],
    requires: {},
    modes: ['training', 'sprint'],
  },
  {
    id: 'v3',
    code: 'V3',
    skill: 'vocab',
    skillLabelVi: 'Từ vựng',
    title: 'Paraphrase Radar',
    subtitleVi: 'Tìm cụm paraphrase trong văn bản trước khi hết giờ, cầu nối sang Reading/Listening.',
    milestone: 'M1',
    estMinutes: [5, 10],
    requires: {},
    modes: ['training', 'sprint'],
  },
  {
    id: 'l1',
    code: 'L1',
    skill: 'listening',
    skillLabelVi: 'Listening',
    title: 'Trap Detector',
    subtitleVi: 'Mini-section đúng format đề Part 1–4, bẫy được cài và giải thích, tua lại đúng chỗ bẫy.',
    milestone: 'M3',
    estMinutes: [8, 15],
    requires: { audio: true },
    modes: ['training', 'exam'],
  },
  {
    id: 'l2',
    code: 'L2',
    skill: 'listening',
    skillLabelVi: 'Listening',
    title: 'Dictation Ladder',
    subtitleVi: 'Chép chính tả cả câu, tốc độ và giọng tăng dần, phân tích lỗi nối âm, âm cuối.',
    milestone: 'M3',
    estMinutes: [6, 12],
    requires: { audio: true },
    modes: ['training'],
  },
  {
    id: 'r1',
    code: 'R1',
    skill: 'reading',
    skillLabelVi: 'Reading',
    title: 'TFNG Judge',
    subtitleVi: 'Phải highlight câu làm bằng chứng mới được phán True/False/Not Given hoặc Yes/No/Not Given.',
    milestone: 'M2',
    estMinutes: [10, 15],
    requires: {},
    modes: ['training', 'exam'],
  },
  {
    id: 'r2',
    code: 'R2',
    skill: 'reading',
    skillLabelVi: 'Reading',
    title: 'Headline Editor',
    subtitleVi: 'Matching Headings: tìm ý chính, loại tiêu đề bẫy.',
    milestone: 'M2',
    estMinutes: [10, 15],
    requires: {},
    modes: ['training', 'exam'],
  },
  {
    id: 'r3',
    code: 'R3',
    skill: 'reading',
    skillLabelVi: 'Reading',
    title: 'Gap Filler',
    subtitleVi: 'Điền từ Summary, Note, Table, Sentence, Flow-chart & trả lời ngắn: đoán loại từ, kiểm chặt giới hạn từ.',
    milestone: 'NC4',
    estMinutes: [8, 15],
    requires: {},
    modes: ['training', 'exam'],
  },
  {
    id: 'w1',
    code: 'W1',
    skill: 'writing',
    skillLabelVi: 'Writing',
    title: 'Essay Lab',
    subtitleVi: 'Viết Task 1/Task 2 → tự chấm checklist + bài mẫu → gói chấm cho Claude → dán kết quả 4 tiêu chí có trích dẫn → sửa → chấm lại.',
    milestone: 'M4',
    estMinutes: [20, 40],
    requires: { ai: true },
    modes: ['training', 'exam'],
  },
  {
    id: 'w2',
    code: 'W2',
    skill: 'writing',
    skillLabelVi: 'Writing',
    title: 'Writing Sprints',
    subtitleVi: 'Overview Sprint (Task 1, 90 giây) và Idea Sprint (Task 2, 3 phút).',
    milestone: 'M4',
    estMinutes: [5, 10],
    requires: { ai: true },
    modes: ['sprint', 'training'],
  },
  {
    id: 's1',
    code: 'S1',
    skill: 'speaking',
    skillLabelVi: 'Speaking',
    title: 'Mock Examiner',
    subtitleVi: 'Thi thử Part 1–2–3 với giọng giám khảo thu sẵn, ghi âm, transcript, chỉ số fluency; gói chấm cho Claude để có 4 tiêu chí.',
    milestone: 'M5',
    estMinutes: [12, 18],
    requires: { audio: true, mic: true, ai: true },
    modes: ['training', 'exam'],
  },
  {
    id: 's2',
    code: 'S2',
    skill: 'speaking',
    skillLabelVi: 'Speaking',
    title: '3-Second Rule',
    subtitleVi: 'Phải bắt đầu nói trong vòng 3 giây, khung Answer → Reason → Example, phá thói quen dịch.',
    milestone: 'M5',
    estMinutes: [5, 8],
    requires: { mic: true, ai: true },
    modes: ['sprint', 'training'],
  },
  {
    id: 'x1',
    code: 'X1',
    skill: 'exam',
    skillLabelVi: 'Thi thử',
    title: 'Mock Test Room',
    subtitleVi: 'Phòng thi thử bấm giờ chuẩn IELTS trên máy tính (Listening 4 phần, Reading 3 bài đọc).',
    milestone: 'M6',
    estMinutes: [30, 60],
    requires: { audio: true },
    modes: ['exam'],
  },
  {
    id: 'n1',
    code: 'N1',
    skill: 'writing',
    skillLabelVi: 'Writing',
    title: 'Error Boss',
    subtitleVi: 'Đấu trường 3 hiệp diệt tận gốc lỗi ngữ pháp hệ thống xuất hiện lặp trong bài Viết và Nói.',
    milestone: 'NC4',
    estMinutes: [5, 8],
    requires: {},
    modes: ['training', 'sprint'],
  },
  {
    id: 'n2',
    code: 'N2',
    skill: 'writing',
    skillLabelVi: 'Writing',
    title: 'Overview Forge',
    subtitleVi: 'Chuyên trị Writing Task 1: gom nhóm số liệu, lọc 3 xu hướng chính và viết Overview 2 câu.',
    milestone: 'NC4',
    estMinutes: [6, 10],
    requires: {},
    modes: ['training', 'sprint'],
  },
  {
    id: 'n3',
    code: 'N3',
    skill: 'writing',
    skillLabelVi: 'Writing',
    title: 'Back-Translation',
    subtitleVi: 'Dịch ngược Anh–Việt và tái tạo đoạn mẫu Band 8 từ từ khóa để làm chủ cách diễn đạt tự nhiên.',
    milestone: 'NC4',
    estMinutes: [10, 15],
    requires: {},
    modes: ['training'],
  },
  {
    id: 'n4',
    code: 'N4',
    skill: 'reading',
    skillLabelVi: 'Reading',
    title: 'Extensive Reading',
    subtitleVi: 'Đọc mở rộng nạp từ theo ngữ cảnh với thước đo độ phủ từ vựng: Trôi tăng tốc hoặc Đào cụm hay.',
    milestone: 'NC4',
    estMinutes: [10, 20],
    requires: { audio: true },
    modes: ['training'],
  },
  {
    id: 'n5',
    code: 'N5',
    skill: 'speaking',
    skillLabelVi: 'Speaking',
    title: 'Prosody Lab',
    subtitleVi: 'Bắn tỉa âm cuối đa giọng, nhấn trọng âm từ học thuật và đọc nhại theo vạch ngắt cụm.',
    milestone: 'NC5',
    estMinutes: [5, 8],
    requires: { audio: true, mic: true },
    modes: ['training', 'sprint'],
  },
];

const READY_GAME_LOADERS: Partial<
  Record<GameId, () => Promise<{ default: React.ComponentType<GameProps> }>>
> = {
  v1: () => import('./v1-daily-run').then((m) => ({ default: m.V1DailyRun })),
  v2: () => import('./v2-collocation-forge'),
  v3: () => import('./v3-paraphrase-radar'),
  l1: () => import('./l1-trap-detector'),
  l2: () => import('./l2-dictation-ladder'),
  r1: () => import('./r1-tfng-judge'),
  r2: () => import('./r2-headline-editor'),
  r3: () => import('./r3-gap-filler'),
  w1: () => import('./w1-essay-lab'),
  w2: () => import('./w2-writing-sprints'),
  s1: () => import('./s1-mock-examiner'),
  s2: () => import('./s2-3-second-rule'),
  x1: () => import('./x1-exam-room'),
  n1: () => import('./n1-error-boss'),
  n2: () => import('./n2-overview-forge'),
  n3: () => import('./n3-back-translation'),
  n4: () => import('./n4-input-garden'),
  n5: () => import('./n5-prosody-lab'),
};

export const GAME_REGISTRY: GameDefinition[] = GAME_METAS.map((meta) => {
  const realLoader = READY_GAME_LOADERS[meta.id];
  return {
    ...meta,
    status: realLoader ? 'ready' : 'coming_soon',
    load:
      realLoader ??
      (() =>
        import('../app/GamePlaceholder').then((m) => ({
          default: m.createGamePlaceholder(meta),
        }))),
  };
});

export function isGameReady(gameId: GameId): boolean {
  return GAME_REGISTRY.find((g) => g.id === gameId)?.status === 'ready';
}

export function getGameById(id: string): GameDefinition | undefined {
  const normalized = id.toLowerCase();
  return GAME_REGISTRY.find((g) => g.id === normalized || g.code.toLowerCase() === normalized);
}
