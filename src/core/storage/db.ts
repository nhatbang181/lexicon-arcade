import Dexie, { type EntityTable } from 'dexie';
import type { Grade, State } from 'ts-fsrs';
import type { SRSCard } from '../srs/fsrsAdapter';
import type { ConfidenceLevel, IeltsSkill, EvidenceMode, SourceProvenanceTier } from '../band/estimator';
import type { StreakState } from '../gamification/streak';
import type { DailyPlan, GameId } from '../planner/today';
import type { PersonalVocabRecord } from '../vocab/types';

export type { PersonalVocabRecord };

export interface UserProfile {
  id: 'me';
  createdAt: number;
  targetBands: Record<IeltsSkill, number>;
  estimatedBands: {
    L: number | null;
    R: number | null;
    W: number | null;
    S: number | null;
    overall: number | null;
    confidence: Record<IeltsSkill, ConfidenceLevel | null>;
  };
  skillLevels: Record<GameId, number>;
  dailyGoalMin: number;
  newCardsPerDay: number;
  streak: StreakState;
  xp: number;
  badges: string[];
  placementDoneAt: number | null;
  examDate: string | null;
  theme: 'light' | 'dark' | 'system';
  sfxVolume: number;
  musicVolume: number;
  legacyMigrated: boolean;
  writingBiasOffset: number;
  /** Mảng 21 tham số FSRS-6 cá nhân hóa (tối ưu offline qua `optimize_fsrs_backup.mjs`, D-MAX-10). */
  fsrsParams?: number[];
}

export interface ReviewRecord {
  id?: number;
  cardId: string;
  rating: Grade;
  correct: boolean;
  hintUsed: boolean;
  durationMs: number;
  ts: number;
  gameId: GameId;
  prevState?: State;
}

export interface AttemptItem {
  itemId: string;
  correct: boolean;
  responseTimeMs?: number;
  trapType?: string;
}

export interface AttemptRecord {
  id?: number;
  gameId: GameId;
  mode: 'training' | 'exam' | 'sprint';
  startedAt: number;
  endedAt: number;
  score: number;
  total: number;
  xp: number;
  items: AttemptItem[];
  /** `in_progress` = đã lưu giữa phiên (saveProgress); thiếu hoặc `final` = phiên đã kết thúc. */
  status?: 'in_progress' | 'final';
  /** Số review đã ghi cho phiên này (saveProgress chỉ ghi phần mới). */
  reviewsSaved?: number;
  /** XP của phiên đã cộng vào profile (saveProgress chỉ cộng phần chênh). */
  xpApplied?: number;
}

/** Nội dung học do người dùng/producer tạo (lỗi tự viết, câu bẫy Listening, cặp paraphrase, Boss N1…) – nguồn nội dung của thẻ SRS `err:user_*` v.v. */
export type UserItemKind =
  | 'error'
  | 'collocation'
  | 'tfng'
  | 'head'
  | 'ltrap'
  | 'dict'
  | 'paraphrase'
  | 'boss'
  | 'other';

export interface UserItemAudioClip {
  /** Đường dẫn tương đối tới file audio (vd `audio/listening/p1_001.mp3`). */
  src: string;
  /** Giây. */
  start: number;
  end: number;
}

export interface UserItemRecord {
  /** Trùng `SRSCard.itemId` (vd `err:user_ab12`). Không đổi sau khi phát hành. */
  id: string;
  kind: UserItemKind;
  /** Mặt trước: câu/cụm cần sửa, câu hỏi… */
  front: string;
  /** Mặt sau: đáp án chuẩn. */
  back: string;
  noteVi: string;
  audioClip?: UserItemAudioClip;
  /** Nguồn tạo (vd `essay_feedback`, `listening_trap`). */
  source: string;
  createdAt: number;
}

export interface EssayRecord {
  id?: number;
  taskType: 'task1' | 'task2';
  promptId: string;
  text: string;
  wordCount: number;
  revisionOfId?: number;
  claudeResult?: {
    overallBand: number;
    criteria: Record<'TR_TA' | 'CC' | 'LR' | 'GRA', number>;
    promptVersion: string;
    rawJson: string;
  };
  officialBand?: number;
  createdAt: number;
  updatedAt: number;
}

export interface RecordingRecord {
  id?: number;
  part: 1 | 2 | 3 | 'full';
  promptId: string;
  durationSec: number;
  transcript: string;
  audioBlob?: Blob | null;
  audioBytes: number;
  metrics?: {
    wpm: number;
    pausesOver1s: number;
    pausesOver2s: number;
    avgRunLength: number;
    fillerCount: number;
  };
  claudeResult?: {
    overallBand: number;
    criteria: Record<'FC' | 'LR' | 'GRA' | 'P', number>;
    promptVersion: string;
    rawJson: string;
  };
  createdAt: number;
}

export interface BandSnapshotRecord {
  id?: number;
  skill: IeltsSkill;
  mode: EvidenceMode;
  ts: number;
  correct?: number;
  total?: number;
  band?: number;
  taskType?: 'task1' | 'task2';
  sourceGameId?: GameId;
  provenanceTier?: SourceProvenanceTier;
  isFirstAttempt?: boolean;
}

export interface AppEventRecord {
  id?: number;
  type: string;
  ts: number;
  payload?: Record<string, unknown>;
}

export interface KvRecord {
  key: string;
  value: unknown;
}

/** Bộ nhớ đệm cục bộ cho chỉ mục cột & các shard 250 mục (không xuất vào file backup JSON). */
export interface ShardCacheRecord {
  /** Khóa chính: vd `'lex-idx'`, `'lex-shard-000'`, `'reading-shard-001'`. */
  id: string;
  /** Phân vùng dữ liệu: `'index' | 'lex' | 'reading' | 'listening' | 'writing' | 'speaking' | 'lexpack'`. */
  domain: string;
  /** Nội dung shard/index đã giải mã (JSON object/array). */
  payload: unknown;
  /** Mã băm SHA-256 tùy chọn để đối chiếu phiên bản. */
  sha256?: string;
  /** Thời điểm cập nhật (epoch ms). */
  updatedAt: number;
}

/** Hàng đợi luyện viết lại cụm/câu N3 (Chunk Diff Rewrite). */
export interface N3QueueRecord {
  id: string;
  sourceText: string;
  targetText: string;
  sourceId?: string;
  noteVi?: string;
  dueAt: number;
  status: 'pending' | 'practiced' | 'mastered' | 'dismissed';
  createdAt: number;
  updatedAt: number;
}

/** Lịch sử chạm mặt từ vựng trong N4 Vườn Input (tính tần suất tự nhiên & Known-Word Meter). */
export interface N4EncounterRecord {
  /** Khóa chính: lemma chữ thường đã chuẩn hóa. */
  lemma: string;
  count: number;
  passageIds?: string[];
  harvested?: boolean;
  firstSeenAt: number;
  updatedAt: number;
}

export const PRE_UPGRADE_SNAPSHOTS_KV_KEY = 'pre_upgrade_snapshots';

export interface PreUpgradeSnapshot {
  fromVersion: number;
  toVersion: number;
  createdAt: string;
  counts: {
    profile: number;
    cards: number;
    attempts: number;
    kv: number;
  };
  tables: {
    profile: UserProfile[];
    cards: SRSCard[];
    attempts: AttemptRecord[];
    kv: KvRecord[];
  };
}

export class LexiconV3DB extends Dexie {
  profile!: EntityTable<UserProfile, 'id'>;
  cards!: EntityTable<SRSCard, 'id'>;
  reviews!: EntityTable<ReviewRecord, 'id'>;
  attempts!: EntityTable<AttemptRecord, 'id'>;
  essays!: EntityTable<EssayRecord, 'id'>;
  recordings!: EntityTable<RecordingRecord, 'id'>;
  dailyPlans!: EntityTable<DailyPlan, 'date'>;
  bandSnapshots!: EntityTable<BandSnapshotRecord, 'id'>;
  events!: EntityTable<AppEventRecord, 'id'>;
  kv!: EntityTable<KvRecord, 'key'>;
  userItems!: EntityTable<UserItemRecord, 'id'>;
  shardCache!: EntityTable<ShardCacheRecord, 'id'>;
  n3Queue!: EntityTable<N3QueueRecord, 'id'>;
  n4Encounters!: EntityTable<N4EncounterRecord, 'lemma'>;
  personalVocab!: EntityTable<PersonalVocabRecord, 'id'>;

  constructor(name = 'LexiconV3DB') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      cards: 'id, itemId, face, due, state, starred, unlocked',
      reviews: '++id, cardId, ts, gameId',
      attempts: '++id, gameId, mode, startedAt',
      essays: '++id, taskType, promptId, createdAt',
      recordings: '++id, part, promptId, createdAt',
      dailyPlans: 'date',
      bandSnapshots: '++id, skill, ts',
      events: '++id, type, ts',
      kv: 'key',
    });
    // v2 (audit-max T1-A & PB-05): chụp snapshot an toàn trước nâng cấp vào kv['pre_upgrade_snapshots'] (giữ tối đa 2 bản),
    // thêm bảng userItems và đánh dấu attempt cũ là đã kết thúc.
    this.version(2)
      .stores({
        userItems: 'id, kind, source, createdAt',
      })
      .upgrade(async (tx) => {
        const [profileRows, cardRows, attemptRows, kvRows] = await Promise.all([
          tx.table('profile').toArray() as Promise<UserProfile[]>,
          tx.table('cards').toArray() as Promise<SRSCard[]>,
          tx.table('attempts').toArray() as Promise<AttemptRecord[]>,
          tx.table('kv').toArray() as Promise<KvRecord[]>,
        ]);

        const existingSnapRow = kvRows.find((r) => r.key === PRE_UPGRADE_SNAPSHOTS_KV_KEY);
        const prevSnaps = Array.isArray(existingSnapRow?.value)
          ? (existingSnapRow.value as PreUpgradeSnapshot[])
          : [];
        const cleanKv = kvRows.filter((r) => r.key !== PRE_UPGRADE_SNAPSHOTS_KV_KEY);

        if (profileRows.length > 0 || cardRows.length > 0 || attemptRows.length > 0) {
          const snap: PreUpgradeSnapshot = {
            fromVersion: 1,
            toVersion: 2,
            createdAt: new Date().toISOString(),
            counts: {
              profile: profileRows.length,
              cards: cardRows.length,
              attempts: attemptRows.length,
              kv: cleanKv.length,
            },
            tables: {
              profile: profileRows,
              cards: cardRows,
              attempts: attemptRows,
              kv: cleanKv,
            },
          };
          await tx.table('kv').put({
            key: PRE_UPGRADE_SNAPSHOTS_KV_KEY,
            value: [...prevSnaps, snap].slice(-2),
          });
        }

        await tx
          .table('attempts')
          .toCollection()
          .modify((attempt: AttemptRecord) => {
            if (attempt.status === undefined) attempt.status = 'final';
          });
      });

    // v3 (Chặng 3A · PB-06): thêm shardCache (đệm shard cục bộ), n3Queue (hàng đợi viết lại N3),
    // n4Encounters (lịch sử chạm từ N4); chụp snapshot an toàn trước nâng cấp vào kv['pre_upgrade_snapshots'].
    this.version(3)
      .stores({
        shardCache: 'id, domain, updatedAt',
        n3Queue: 'id, dueAt, status',
        n4Encounters: 'lemma, count, updatedAt',
      })
      .upgrade(async (tx) => {
        const [profileRows, cardRows, attemptRows, kvRows] = await Promise.all([
          tx.table('profile').toArray() as Promise<UserProfile[]>,
          tx.table('cards').toArray() as Promise<SRSCard[]>,
          tx.table('attempts').toArray() as Promise<AttemptRecord[]>,
          tx.table('kv').toArray() as Promise<KvRecord[]>,
        ]);

        const existingSnapRow = kvRows.find((r) => r.key === PRE_UPGRADE_SNAPSHOTS_KV_KEY);
        const prevSnaps = Array.isArray(existingSnapRow?.value)
          ? (existingSnapRow.value as PreUpgradeSnapshot[])
          : [];
        const cleanKv = kvRows.filter((r) => r.key !== PRE_UPGRADE_SNAPSHOTS_KV_KEY);

        if (profileRows.length > 0 || cardRows.length > 0 || attemptRows.length > 0) {
          const snap: PreUpgradeSnapshot = {
            fromVersion: 2,
            toVersion: 3,
            createdAt: new Date().toISOString(),
            counts: {
              profile: profileRows.length,
              cards: cardRows.length,
              attempts: attemptRows.length,
              kv: cleanKv.length,
            },
            tables: {
              profile: profileRows,
              cards: cardRows,
              attempts: attemptRows,
              kv: cleanKv,
            },
          };
          await tx.table('kv').put({
            key: PRE_UPGRADE_SNAPSHOTS_KV_KEY,
            value: [...prevSnaps, snap].slice(-2),
          });
        }
      });

    // v4 (Vocab Studio V1 · INV-VS-08): thêm bảng personalVocab cho sổ từ cá nhân đa nghĩa,
    // giữ nguyên cơ chế chụp snapshot an toàn trước nâng cấp v3→v4 vào kv['pre_upgrade_snapshots'].
    this.version(4)
      .stores({
        personalVocab: 'id, lemma, status, enrichStatus, updatedAt, createdAt, *tags',
      })
      .upgrade(async (tx) => {
        const [profileRows, cardRows, attemptRows, kvRows] = await Promise.all([
          tx.table('profile').toArray() as Promise<UserProfile[]>,
          tx.table('cards').toArray() as Promise<SRSCard[]>,
          tx.table('attempts').toArray() as Promise<AttemptRecord[]>,
          tx.table('kv').toArray() as Promise<KvRecord[]>,
        ]);

        const existingSnapRow = kvRows.find((r) => r.key === PRE_UPGRADE_SNAPSHOTS_KV_KEY);
        const prevSnaps = Array.isArray(existingSnapRow?.value)
          ? (existingSnapRow.value as PreUpgradeSnapshot[])
          : [];
        const cleanKv = kvRows.filter((r) => r.key !== PRE_UPGRADE_SNAPSHOTS_KV_KEY);

        if (profileRows.length > 0 || cardRows.length > 0 || attemptRows.length > 0) {
          const snap: PreUpgradeSnapshot = {
            fromVersion: 3,
            toVersion: 4,
            createdAt: new Date().toISOString(),
            counts: {
              profile: profileRows.length,
              cards: cardRows.length,
              attempts: attemptRows.length,
              kv: cleanKv.length,
            },
            tables: {
              profile: profileRows,
              cards: cardRows,
              attempts: attemptRows,
              kv: cleanKv,
            },
          };
          await tx.table('kv').put({
            key: PRE_UPGRADE_SNAPSHOTS_KV_KEY,
            value: [...prevSnaps, snap].slice(-2),
          });
        }
      });
  }
}

export const db = new LexiconV3DB();
