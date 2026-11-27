import {
  createNewCard,
  DR_RECOGNITION,
  makeCardId,
  muteCardDayZero,
  type SRSCard,
} from '../../srs/fsrsAdapter';
import type {
  CapturePayload,
  PersonalVocabRecord,
  VocabEnrichStatus,
  VocabLookupProvider,
  VocabRecordStatus,
  VocabSenseOption,
  VocabSenseSource,
} from '../../vocab/types';
import { computeChecksum } from '../backup';
import { db as defaultDb, type LexiconV3DB } from '../db';

export const INBOX_SNOOZE_MAX_AGE_DAYS = 30;
const DAY_MS = 86_400_000;

/**
 * Chuẩn hóa `lemma` thành slug khóa cố định (`01-SPEC` §1.1):
 * `lemma.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')`
 */
export function normalizeLemmaSlug(lemma: string): string {
  const slug = lemma
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'term';
}

/** Chuẩn hóa nghĩa chính / từ khóa đầu từ điển cho khóa `dict:` (bỏ dấu câu, gộp khoảng trắng). */
export function normalizePrimaryTerm(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Chuẩn hóa câu ngữ cảnh cho khóa `ctx:` và `sentence_hash`. */
export function normalizeSentence(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[^\w\u00c0-\u024f\u1e00-\u1eff]+|[^\w\u00c0-\u024f\u1e00-\u1eff]+$/g, '')
    .trim();
}

export interface BuildSenseKeyInput {
  senseSource: VocabSenseSource;
  vaultEntryId?: string;
  lemma?: string;
  pos?: string;
  primaryTerm?: string;
  sourceSentence?: string;
}

/**
 * Dựng `senseKey` theo thứ tự ưu tiên cứng (`C-VS-01`, `INV-VS-03`):
 * 1. `vault:<vaultEntryId>`
 * 2. `dict:<lemmaSlug>:<pos>:<normalizePrimaryTerm(primaryTerm)>`
 * 3. `ctx:<normalizeSentence(sourceSentence).slice(0, 160)>`
 */
export function buildSenseKey(input: BuildSenseKeyInput): string {
  if (input.senseSource === 'vault' && input.vaultEntryId?.trim()) {
    return `vault:${input.vaultEntryId.trim()}`;
  }
  if (input.senseSource === 'dict') {
    const slug = normalizeLemmaSlug(input.lemma ?? 'term');
    const pos = (input.pos ?? 'other').trim().toLowerCase() || 'other';
    const primary = normalizePrimaryTerm(input.primaryTerm ?? slug);
    return `dict:${slug}:${pos}:${primary || slug}`;
  }
  const normSent = normalizeSentence(input.sourceSentence ?? input.primaryTerm ?? input.lemma ?? 'ctx');
  return `ctx:${normSent.slice(0, 160)}`;
}

/**
 * Tính 6 ký tự hex xác định 100% từ `senseKey` qua FNV-1a 64-bit đồng bộ (`backup.ts:213`).
 */
export function computeSenseHash6(senseKey: string): string {
  return computeChecksum(senseKey).slice(0, 6);
}

/**
 * Tạo khóa chính cố định cho thẻ từ vựng cá nhân đa nghĩa:
 * `pvocab:<lemmaSlug>_<senseHash6>`.
 */
export function makePersonalVocabId(lemma: string, senseKey: string): string {
  return `pvocab:${normalizeLemmaSlug(lemma)}_${computeSenseHash6(senseKey)}`;
}

function buildRecordFromSense(
  payload: CapturePayload,
  sense: VocabSenseOption,
  now: number,
  targetStatus: VocabRecordStatus,
  enrichStatus: VocabEnrichStatus,
  enrichSource?: VocabLookupProvider,
): PersonalVocabRecord {
  const lemma = (payload.lemma ?? payload.term).trim().toLowerCase() || payload.term.trim().toLowerCase();
  const senseKey = sense.senseKey.trim() || buildSenseKey({
    senseSource: sense.senseSource,
    lemma,
    pos: sense.pos,
    primaryTerm: sense.definitionEn || sense.meaningVi,
    sourceSentence: payload.sourceSentence,
  });
  const id = makePersonalVocabId(lemma, senseKey);

  return {
    id,
    term: payload.term.trim(),
    lemma,
    senseKey,
    senseSource: sense.senseSource,
    pos: [sense.pos],
    ipaUs: payload.ipaUs,
    ipaUk: payload.ipaUk,
    meaningVi: sense.meaningVi.trim(),
    contextTagVi: sense.contextTagVi?.trim() || undefined,
    definitionEn: sense.definitionEn?.trim() || undefined,
    collocations: sense.collocations && sense.collocations.length > 0 ? [...sense.collocations] : undefined,
    concreteness: sense.concreteness,
    sourceSentence: payload.sourceSentence?.trim().slice(0, 300) || undefined,
    sourceSentenceVi: payload.sourceSentenceVi?.trim() || undefined,
    sourceUrl: payload.sourceUrl?.trim() || undefined,
    sourceTitle: payload.sourceTitle?.trim() || undefined,
    extraExamples: sense.exampleEn
      ? [{ en: sense.exampleEn, ...(sense.exampleVi ? { vi: sense.exampleVi } : {}) }]
      : undefined,
    audioUsUrl: payload.audioUsUrl,
    audioUkUrl: payload.audioUkUrl,
    tags: Array.from(new Set((payload.tags ?? []).map((t) => t.trim()).filter(Boolean))),
    status: targetStatus,
    enrichStatus,
    enrichSource,
    rescueCount: 0,
    exposures: 0,
    usedInOutputCount: 0,
    encounterCount: 1,
    captureOrigin: payload.captureOrigin,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

async function ensureActiveCard(
  itemId: string,
  now: number,
  database: LexiconV3DB,
): Promise<SRSCard> {
  const cardId = makeCardId(itemId, 'recog');
  const existing = await database.cards.get(cardId);
  if (existing) {
    if (existing.muted || !existing.unlocked) {
      const revived: SRSCard = { ...existing, muted: false, unlocked: true };
      await database.cards.put(revived);
      return revived;
    }
    return existing;
  }
  const card = createNewCard(itemId, 'recog', {
    now: new Date(now),
    unlocked: true,
    source: 'personal_vocab',
    desiredRetention: DR_RECOGNITION,
  });
  await database.cards.put(card);
  return card;
}

export interface UpsertSensesOptions {
  now?: number;
  database?: LexiconV3DB;
  enrichStatus?: VocabEnrichStatus;
  enrichSource?: VocabLookupProvider;
  /** Cờ van tải cho phép bật thẳng sang `'active'` khi `payload.learnImmediately === true`. */
  canActivateImmediately?: boolean;
}

export interface UpsertSensesResult {
  records: PersonalVocabRecord[];
  createdIds: string[];
  bumpedIds: string[];
}

/**
 * Lưu 1 hoặc nhiều nghĩa của một từ vào `db.personalVocab` (idempotent theo `pvocab:<lemmaSlug>_<senseHash6>`).
 * - Nếu cùng `id` đã tồn tại: tăng `encounterCount`, đẩy lại lên đầu `'inbox'` (nếu đang `'inbox'`/`'snoozed'`).
 * - Lưu 2 nghĩa khác nhau của cùng 1 `lemma` luôn sinh 2 `id` riêng, không ghi đè mất nghĩa cũ.
 */
export async function upsertSenses(
  payload: CapturePayload,
  options: UpsertSensesOptions = {},
): Promise<UpsertSensesResult> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const enrichStatus: VocabEnrichStatus = options.enrichStatus ?? 'ready';
  const canActivate = Boolean(payload.learnImmediately && (options.canActivateImmediately ?? true));
  const targetStatus: VocabRecordStatus = canActivate ? 'active' : 'inbox';

  const records: PersonalVocabRecord[] = [];
  const createdIds: string[] = [];
  const bumpedIds: string[] = [];

  await database.transaction('rw', [database.personalVocab, database.cards], async () => {
    for (const sense of payload.selectedSenses) {
      const fresh = buildRecordFromSense(
        payload,
        sense,
        now,
        targetStatus,
        enrichStatus,
        options.enrichSource,
      );
      const existing = await database.personalVocab.get(fresh.id);

      if (!existing || existing.deletedAt != null) {
        await database.personalVocab.put(fresh);
        records.push(fresh);
        createdIds.push(fresh.id);
        if (fresh.status === 'active') {
          await ensureActiveCard(fresh.id, now, database);
        }
        continue;
      }

      const nextStatus: VocabRecordStatus = canActivate
        ? 'active'
        : existing.status === 'snoozed' || existing.status === 'inbox'
        ? 'inbox'
        : existing.status;

      const mergedTags = Array.from(new Set([...(existing.tags ?? []), ...fresh.tags]));
      const mergedPos = Array.from(new Set([...(existing.pos ?? []), ...fresh.pos]));
      const updated: PersonalVocabRecord = {
        ...existing,
        term: existing.term || fresh.term,
        pos: mergedPos,
        ipaUs: existing.ipaUs ?? fresh.ipaUs,
        ipaUk: existing.ipaUk ?? fresh.ipaUk,
        audioUsUrl: existing.audioUsUrl ?? fresh.audioUsUrl,
        audioUkUrl: existing.audioUkUrl ?? fresh.audioUkUrl,
        definitionEn: existing.definitionEn ?? fresh.definitionEn,
        contextTagVi: existing.contextTagVi ?? fresh.contextTagVi,
        sourceSentence: existing.sourceSentence ?? fresh.sourceSentence,
        sourceSentenceVi: existing.sourceSentenceVi ?? fresh.sourceSentenceVi,
        sourceUrl: existing.sourceUrl ?? fresh.sourceUrl,
        sourceTitle: existing.sourceTitle ?? fresh.sourceTitle,
        collocations:
          existing.collocations && existing.collocations.length > 0
            ? existing.collocations
            : fresh.collocations,
        tags: mergedTags,
        status: nextStatus,
        encounterCount: (existing.encounterCount ?? 1) + 1,
        updatedAt: now,
        deletedAt: null,
      };
      await database.personalVocab.put(updated);
      records.push(updated);
      bumpedIds.push(updated.id);
      if (updated.status === 'active') {
        await ensureActiveCard(updated.id, now, database);
      }
    }
  });

  return { records, createdIds, bumpedIds };
}

/** Duyệt 1 từ từ Hộp chờ (hoặc Để sau) sang `'active'` và tạo thẻ `pvocab:*#recog` trong `db.cards`. */
export async function approveInbox(
  id: string,
  options: { now?: number; database?: LexiconV3DB } = {},
): Promise<{ record: PersonalVocabRecord; card: SRSCard } | null> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();

  return database.transaction('rw', [database.personalVocab, database.cards], async () => {
    const existing = await database.personalVocab.get(id);
    if (!existing || existing.deletedAt != null) return null;

    const updated: PersonalVocabRecord = {
      ...existing,
      status: 'active',
      updatedAt: now,
    };
    await database.personalVocab.put(updated);
    const card = await ensureActiveCard(id, now, database);
    return { record: updated, card };
  });
}

/** Đẩy thủ công 1 từ sang khu `'snoozed'` (*Để sau*). */
export async function snoozeItem(
  id: string,
  options: { now?: number; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord | null> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const existing = await database.personalVocab.get(id);
  if (!existing || existing.deletedAt != null) return null;
  const updated: PersonalVocabRecord = {
    ...existing,
    status: 'snoozed',
    updatedAt: now,
  };
  await database.personalVocab.put(updated);
  return updated;
}

/**
 * Quá 30 ngày nằm trong `'inbox'` chưa bấm `Học` → tự chuyển sang `'snoozed'` (*Để sau*, không xóa).
 */
export async function snoozeExpiredInbox(
  options: { now?: number; maxAgeDays?: number; database?: LexiconV3DB } = {},
): Promise<number> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const maxAgeMs = (options.maxAgeDays ?? INBOX_SNOOZE_MAX_AGE_DAYS) * DAY_MS;

  const inboxRows = await database.personalVocab.where('status').equals('inbox').toArray();
  const expired: PersonalVocabRecord[] = [];
  for (const row of inboxRows) {
    if (row.deletedAt != null) continue;
    const lastTouched = Math.max(row.updatedAt, row.createdAt);
    if (now - lastTouched > maxAgeMs) {
      expired.push({
        ...row,
        status: 'snoozed',
        updatedAt: now,
      });
    }
  }
  if (expired.length > 0) {
    await database.personalVocab.bulkPut(expired);
  }
  return expired.length;
}

/**
 * Khi người học gặp lại / tra lại cùng 1 từ: tăng `encounterCount += 1`, cập nhật `updatedAt`,
 * và nếu đang ở `'snoozed'` hoặc `'inbox'` thì đưa lên đầu `'inbox'`.
 */
export async function bumpEncounter(
  id: string,
  options: {
    now?: number;
    sourceSentence?: string;
    sourceUrl?: string;
    sourceTitle?: string;
    database?: LexiconV3DB;
  } = {},
): Promise<PersonalVocabRecord | null> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const existing = await database.personalVocab.get(id);
  if (!existing || existing.deletedAt != null) return null;

  const nextStatus: VocabRecordStatus =
    existing.status === 'snoozed' || existing.status === 'inbox' ? 'inbox' : existing.status;

  const updated: PersonalVocabRecord = {
    ...existing,
    status: nextStatus,
    encounterCount: (existing.encounterCount ?? 1) + 1,
    sourceSentence: existing.sourceSentence ?? options.sourceSentence?.trim().slice(0, 300),
    sourceUrl: existing.sourceUrl ?? options.sourceUrl,
    sourceTitle: existing.sourceTitle ?? options.sourceTitle,
    updatedAt: now,
  };
  await database.personalVocab.put(updated);
  return updated;
}

/** Lưu trữ 1 từ (`status: 'archived'`) và ẩn thẻ SRS đi kèm khỏi hàng đợi ôn. */
export async function archiveItem(
  id: string,
  options: { now?: number; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord | null> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();

  return database.transaction('rw', [database.personalVocab, database.cards], async () => {
    const existing = await database.personalVocab.get(id);
    if (!existing || existing.deletedAt != null) return null;
    const updated: PersonalVocabRecord = {
      ...existing,
      status: 'archived',
      updatedAt: now,
    };
    await database.personalVocab.put(updated);
    const cards = await database.cards.where('itemId').equals(id).toArray();
    if (cards.length > 0) {
      await database.cards.bulkPut(cards.map((c) => muteCardDayZero(c, new Date(now))));
    }
    return updated;
  });
}

/** Xóa mềm (`deletedAt = now`) để đồng bộ 2 máy không hồi sinh bản đã xóa (`BV-08`). */
export async function softDelete(
  id: string,
  options: { now?: number; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord | null> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();

  return database.transaction('rw', [database.personalVocab, database.cards], async () => {
    const existing = await database.personalVocab.get(id);
    if (!existing) return null;
    const updated: PersonalVocabRecord = {
      ...existing,
      deletedAt: now,
      updatedAt: now,
    };
    await database.personalVocab.put(updated);
    const cards = await database.cards.where('itemId').equals(id).toArray();
    if (cards.length > 0) {
      await database.cards.bulkPut(cards.map((c) => muteCardDayZero(c, new Date(now))));
    }
    return updated;
  });
}

/** Liệt kê từ theo trạng thái (`inbox`, `active`, `snoozed`, `archived`), mới nhất lên đầu. */
export async function listByStatus(
  status: VocabRecordStatus,
  options: { includeDeleted?: boolean; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord[]> {
  const database = options.database ?? defaultDb;
  const rows = await database.personalVocab.where('status').equals(status).toArray();
  const filtered = options.includeDeleted ? rows : rows.filter((r) => r.deletedAt == null);
  return filtered.sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return (b.encounterCount ?? 0) - (a.encounterCount ?? 0);
  });
}

/** Lấy toàn bộ bản ghi từ vựng cá nhân (mặc định bỏ qua bản đã xóa mềm). */
export async function listAll(
  options: { includeDeleted?: boolean; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord[]> {
  const database = options.database ?? defaultDb;
  const rows = await database.personalVocab.toArray();
  return options.includeDeleted ? rows : rows.filter((r) => r.deletedAt == null);
}

/** Lấy tất cả các nghĩa đã lưu của cùng một `lemma`. */
export async function getByLemma(
  lemma: string,
  options: { includeDeleted?: boolean; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord[]> {
  const database = options.database ?? defaultDb;
  const normalized = lemma.trim().toLowerCase();
  if (!normalized) return [];
  const rows = await database.personalVocab.where('lemma').equals(normalized).toArray();
  const filtered = options.includeDeleted ? rows : rows.filter((r) => r.deletedAt == null);
  return filtered.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getById(
  id: string,
  database: LexiconV3DB = defaultDb,
): Promise<PersonalVocabRecord | undefined> {
  return database.personalVocab.get(id);
}

export async function getMany(
  ids: readonly string[],
  database: LexiconV3DB = defaultDb,
): Promise<Record<string, PersonalVocabRecord>> {
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length === 0) return {};
  const rows = await database.personalVocab.bulkGet(uniqueIds);
  const out: Record<string, PersonalVocabRecord> = {};
  for (const row of rows) {
    if (row && row.deletedAt == null) {
      out[row.id] = row;
    }
  }
  return out;
}

/** Cập nhật cục bộ 1 bản ghi (ví dụ sửa nghĩa, thêm mẹo nhớ, dán ảnh). */
export async function updateRecord(
  id: string,
  patch: Partial<Omit<PersonalVocabRecord, 'id' | 'createdAt'>>,
  options: { now?: number; database?: LexiconV3DB } = {},
): Promise<PersonalVocabRecord | null> {
  const database = options.database ?? defaultDb;
  const now = options.now ?? Date.now();
  const existing = await database.personalVocab.get(id);
  if (!existing) return null;
  const updated: PersonalVocabRecord = {
    ...existing,
    ...patch,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: now,
  };
  await database.personalVocab.put(updated);
  return updated;
}

/**
 * Hợp nhất bản ghi từ xa (delta sync) vào Dexie:
 * - LWW theo `updatedAt`.
 * - Tôn trọng xóa mềm `deletedAt` (`BV-08`): bản có `deletedAt` mới hơn thắng, không hồi sinh bản đã xóa.
 */
export async function applyRemoteDelta(
  remoteRecords: readonly PersonalVocabRecord[],
  database: LexiconV3DB = defaultDb,
): Promise<{ applied: number; skipped: number }> {
  if (remoteRecords.length === 0) return { applied: 0, skipped: 0 };

  let applied = 0;
  let skipped = 0;

  await database.transaction('rw', [database.personalVocab, database.cards], async () => {
    const toPut: PersonalVocabRecord[] = [];
    const idsToMute: string[] = [];

    for (const remote of remoteRecords) {
      const local = await database.personalVocab.get(remote.id);
      if (!local) {
        toPut.push(remote);
        applied += 1;
        if (remote.deletedAt != null) idsToMute.push(remote.id);
        continue;
      }

      const localDeleted = typeof local.deletedAt === 'number' ? local.deletedAt : null;
      const remoteDeleted = typeof remote.deletedAt === 'number' ? remote.deletedAt : null;

      if (localDeleted !== null && remoteDeleted === null) {
        // Không hồi sinh bản đã xóa mềm nếu mốc cập nhật từ xa không vượt qua mốc xóa
        if (remote.updatedAt > localDeleted && remote.updatedAt > local.updatedAt) {
          toPut.push(remote);
          applied += 1;
        } else {
          skipped += 1;
        }
        continue;
      }

      if (remoteDeleted !== null && localDeleted === null) {
        if (remoteDeleted >= local.updatedAt || remote.updatedAt >= local.updatedAt) {
          toPut.push(remote);
          applied += 1;
          idsToMute.push(remote.id);
        } else {
          skipped += 1;
        }
        continue;
      }

      if (remoteDeleted !== null && localDeleted !== null) {
        if (remoteDeleted > localDeleted || remote.updatedAt > local.updatedAt) {
          toPut.push(remote);
          applied += 1;
        } else {
          skipped += 1;
        }
        continue;
      }

      if (remote.updatedAt > local.updatedAt) {
        toPut.push(remote);
        applied += 1;
      } else {
        skipped += 1;
      }
    }

    if (toPut.length > 0) {
      await database.personalVocab.bulkPut(toPut);
    }
    for (const deletedId of idsToMute) {
      const cards = await database.cards.where('itemId').equals(deletedId).toArray();
      if (cards.length > 0) {
        await database.cards.bulkPut(cards.map((c) => muteCardDayZero(c)));
      }
    }
  });

  return { applied, skipped };
}

export const personalVocabRepo = {
  normalizeLemmaSlug,
  normalizePrimaryTerm,
  normalizeSentence,
  buildSenseKey,
  computeSenseHash6,
  makePersonalVocabId,
  upsertSenses,
  approveInbox,
  snoozeItem,
  snoozeExpiredInbox,
  bumpEncounter,
  archiveItem,
  softDelete,
  listByStatus,
  listAll,
  getByLemma,
  getById,
  getMany,
  updateRecord,
  applyRemoteDelta,
};
