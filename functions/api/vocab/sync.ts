import { z } from 'zod';
import type {
  PersonalVocabRecord,
  VocabSyncCardUpsert,
  VocabSyncResponse,
} from '../../../src/core/vocab/types';
import type { VocabPagesContext } from '../_lib/auth';
import { errorJson, jsonResponse } from '../_lib/auth';
import {
  getCurrentServerSeq,
  mergeSrsCard,
  mergeVocabRecord,
  nextServerSeq,
} from '../_lib/syncSeq';

const SyncCardSchema = z.object({
  cardId: z.string().min(1).max(200),
  itemId: z.string().min(1).max(200),
  payload: z.record(z.string(), z.unknown()),
  reps: z.number().int().min(0),
  lastReview: z.number().nullable().optional(),
  updatedAt: z.number(),
});

const SyncRequestSchema = z.object({
  sinceSeq: z.number().int().min(0).default(0),
  vocabUpserts: z.array(z.any()).max(500).default([]),
  cardUpserts: z.array(SyncCardSchema).max(1000).default([]),
});

export async function onRequest(context: VocabPagesContext): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'POST') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'POST' });
  }

  const db = context.env.VOCAB_DB;
  if (!db) {
    return errorJson(503, 'VOCAB_DB binding is not configured', 'db_unavailable');
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return errorJson(400, 'Invalid JSON body', 'invalid_json');
  }

  const parsed = SyncRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorJson(400, 'Invalid sync request', 'validation_error');
  }

  const { sinceSeq, vocabUpserts, cardUpserts } = parsed.data;

  // 1. Merge incoming personal_vocab records with LWW + soft-delete protection (BV-08)
  for (const rawRec of vocabUpserts) {
    if (!rawRec || typeof rawRec !== 'object' || typeof rawRec.id !== 'string' || typeof rawRec.lemma !== 'string') {
      continue;
    }
    const incoming = rawRec as PersonalVocabRecord;
    const existingRow = await db
      .prepare('SELECT payload_json FROM personal_vocab WHERE id = ?')
      .bind(incoming.id)
      .first<{ payload_json: string }>();

    const existing = existingRow?.payload_json
      ? (JSON.parse(existingRow.payload_json) as PersonalVocabRecord)
      : null;

    const merged = mergeVocabRecord(existing, incoming);
    const serverSeq = await nextServerSeq(db);

    await db
      .prepare(
        'INSERT OR REPLACE INTO personal_vocab (id, lemma, payload_json, status, updated_at, server_seq, deleted_at) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        merged.id,
        merged.lemma,
        JSON.stringify(merged),
        merged.status,
        merged.updatedAt,
        serverSeq,
        merged.deletedAt ?? null,
      )
      .run();
  }

  // 2. Merge incoming SRS cards via mergeSrsCard (never regress reps — INV-VS-07, BV-08)
  for (const incoming of cardUpserts as VocabSyncCardUpsert[]) {
    const existingRow = await db
      .prepare(
        'SELECT card_id, item_id, payload_json, reps, last_review, updated_at FROM srs_cards_sync WHERE card_id = ?',
      )
      .bind(incoming.cardId)
      .first<{
        card_id: string;
        item_id: string;
        payload_json: string;
        reps: number;
        last_review: number | null;
        updated_at: number;
      }>();

    let winner: VocabSyncCardUpsert = incoming;
    if (existingRow) {
      const existing: VocabSyncCardUpsert = {
        cardId: existingRow.card_id,
        itemId: existingRow.item_id,
        payload: JSON.parse(existingRow.payload_json) as Record<string, unknown>,
        reps: existingRow.reps,
        lastReview: existingRow.last_review,
        updatedAt: existingRow.updated_at,
      };
      winner = mergeSrsCard(existing, incoming);
    }

    const serverSeq = await nextServerSeq(db);
    await db
      .prepare(
        'INSERT OR REPLACE INTO srs_cards_sync (card_id, item_id, payload_json, reps, last_review, updated_at, server_seq) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        winner.cardId,
        winner.itemId,
        JSON.stringify(winner.payload),
        winner.reps,
        winner.lastReview ?? null,
        winner.updatedAt,
        serverSeq,
      )
      .run();
  }

  // 3. Pull delta changes strictly greater than `sinceSeq`
  const vocabRows = await db
    .prepare(
      'SELECT payload_json, server_seq FROM personal_vocab WHERE server_seq > ? ORDER BY server_seq ASC',
    )
    .bind(sinceSeq)
    .all<{ payload_json: string; server_seq: number }>();

  const cardRows = await db
    .prepare(
      'SELECT card_id, item_id, payload_json, server_seq FROM srs_cards_sync WHERE server_seq > ? ORDER BY server_seq ASC',
    )
    .bind(sinceSeq)
    .all<{ card_id: string; item_id: string; payload_json: string; server_seq: number }>();

  const latestSeq = await getCurrentServerSeq(db);

  const response: VocabSyncResponse = {
    latestSeq,
    vocabChanges: (vocabRows.results ?? []).map((r) => ({
      record: JSON.parse(r.payload_json) as PersonalVocabRecord,
      serverSeq: r.server_seq,
    })),
    cardChanges: (cardRows.results ?? []).map((r) => ({
      cardId: r.card_id,
      itemId: r.item_id,
      payload: JSON.parse(r.payload_json) as Record<string, unknown>,
      serverSeq: r.server_seq,
    })),
  };

  return jsonResponse(response, 200);
}
