import type { PersonalVocabRecord, VocabSyncCardUpsert } from '../../../src/core/vocab/types';
import type { VocabD1Database } from './auth';

/**
 * Deterministic 64-bit FNV-1a checksum (16-char hex), byte-for-byte identical to
 * `src/core/storage/backup.ts:213-226` so server & client always compute the exact same IDs.
 */
export function computeChecksum(payloadString: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payloadString.length; i++) {
    const ch = payloadString.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}${hex2}`;
}

export function slugifyLemma(lemma: string): string {
  const slug = lemma
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'term';
}

export function normalizePrimaryTerm(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeSentence(sentence: string): string {
  return sentence
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[^\w\u00c0-\u024f\u1e00-\u1eff]+|[^\w\u00c0-\u024f\u1e00-\u1eff]+$/g, '')
    .trim();
}

export function computeSenseHash6(senseKey: string): string {
  return computeChecksum(senseKey).slice(0, 6);
}

export function makePersonalVocabId(lemma: string, senseKey: string): string {
  const lemmaSlug = slugifyLemma(lemma);
  const hash6 = computeSenseHash6(senseKey);
  return `pvocab:${lemmaSlug}_${hash6}`;
}

/**
 * Allocates a strictly monotonic `server_seq` from the singleton row `sync_seq_counter(id=1)` (BV-15).
 */
export async function nextServerSeq(db: VocabD1Database): Promise<number> {
  const row = await db
    .prepare('UPDATE sync_seq_counter SET seq = seq + 1 WHERE id = 1 RETURNING seq')
    .first<{ seq: number }>();
  if (row && typeof row.seq === 'number') {
    return row.seq;
  }
  await db.prepare('INSERT OR IGNORE INTO sync_seq_counter (id, seq) VALUES (1, 0)').run();
  const retry = await db
    .prepare('UPDATE sync_seq_counter SET seq = seq + 1 WHERE id = 1 RETURNING seq')
    .first<{ seq: number }>();
  if (!retry || typeof retry.seq !== 'number') {
    throw new Error('Failed to allocate monotonic server_seq');
  }
  return retry.seq;
}

export async function getCurrentServerSeq(db: VocabD1Database): Promise<number> {
  const row = await db
    .prepare('SELECT seq FROM sync_seq_counter WHERE id = 1')
    .first<{ seq: number }>();
  return typeof row?.seq === 'number' ? row.seq : 0;
}

/**
 * LWW merge for `PersonalVocabRecord` honoring soft-delete `deletedAt` (BV-08):
 * a newer soft-delete never resurrects from a stale edit.
 */
export function mergeVocabRecord(
  existing: PersonalVocabRecord | null,
  incoming: PersonalVocabRecord,
): PersonalVocabRecord {
  if (!existing) return incoming;

  const existingDeletedAt = typeof existing.deletedAt === 'number' ? existing.deletedAt : null;
  const incomingDeletedAt = typeof incoming.deletedAt === 'number' ? incoming.deletedAt : null;

  if (existingDeletedAt !== null && incomingDeletedAt === null) {
    const delPoint = Math.max(existingDeletedAt, existing.updatedAt);
    if (delPoint >= incoming.updatedAt) {
      return existing;
    }
  }

  if (incomingDeletedAt !== null && existingDeletedAt === null) {
    const delPoint = Math.max(incomingDeletedAt, incoming.updatedAt);
    if (delPoint >= existing.updatedAt) {
      return {
        ...existing,
        ...incoming,
        deletedAt: incomingDeletedAt,
        updatedAt: Math.max(existing.updatedAt, incoming.updatedAt, incomingDeletedAt),
      };
    }
  }

  const winner = incoming.updatedAt >= existing.updatedAt ? incoming : existing;
  const loser = winner === incoming ? existing : incoming;

  return {
    ...loser,
    ...winner,
    encounterCount: Math.max(existing.encounterCount ?? 0, incoming.encounterCount ?? 0),
    exposures: Math.max(existing.exposures ?? 0, incoming.exposures ?? 0),
    usedInOutputCount: Math.max(existing.usedInOutputCount ?? 0, incoming.usedInOutputCount ?? 0),
    rescueCount: Math.max(existing.rescueCount ?? 0, incoming.rescueCount ?? 0),
    deletedAt:
      existingDeletedAt !== null && incomingDeletedAt !== null
        ? Math.max(existingDeletedAt, incomingDeletedAt)
        : winner.deletedAt ?? null,
  };
}

function extractLapses(payload: Record<string, unknown>): number {
  const val = payload?.lapses;
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

/**
 * Deterministic SRS card merge (INV-VS-07, BV-08):
 * 1. Higher `reps` always wins (NEVER regresses `reps`).
 * 2. Tie on `reps` -> higher `lastReview` wins.
 * 3. Tie on `lastReview` -> higher `lapses` or newer `updatedAt` wins.
 */
export function mergeSrsCard(
  local: VocabSyncCardUpsert,
  remote: VocabSyncCardUpsert,
): VocabSyncCardUpsert {
  if (local.reps !== remote.reps) {
    return local.reps > remote.reps ? local : remote;
  }
  const localReview = local.lastReview ?? 0;
  const remoteReview = remote.lastReview ?? 0;
  if (localReview !== remoteReview) {
    return localReview > remoteReview ? local : remote;
  }
  const localLapses = extractLapses(local.payload);
  const remoteLapses = extractLapses(remote.payload);
  if (localLapses !== remoteLapses) {
    return localLapses > remoteLapses ? local : remote;
  }
  return local.updatedAt >= remote.updatedAt ? local : remote;
}
