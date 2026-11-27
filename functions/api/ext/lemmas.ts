import type { PersonalVocabRecord } from '../../../src/core/vocab/types';
import type { VocabPagesContext } from '../_lib/auth';
import { errorJson, jsonResponse, verifyExtAuth } from '../_lib/auth';

export const MAX_LEMMAS_COUNT = 600;
export const MAX_LEMMAS_BYTES = 50 * 1024; // Hard < 50 KB budget (01-SPEC §3.3 & §5.3)
export const MATURE_STABILITY_DAYS = 21;

export interface HighlightLemmaDto {
  lemma: string;
  id: string;
  meaningVi: string;
  ipaUs?: string;
  status: PersonalVocabRecord['status'];
}

interface ActiveVocabRow {
  id: string;
  lemma: string;
  payload_json: string;
  status: string;
  updated_at: number;
}

interface CardSyncRow {
  item_id: string;
  payload_json: string;
}

function parseStabilityDays(payloadJson: string): number | null {
  try {
    const parsed = JSON.parse(payloadJson) as { stability?: unknown };
    if (typeof parsed?.stability === 'number' && Number.isFinite(parsed.stability)) {
      return parsed.stability;
    }
  } catch {
    // Ignore malformed card JSON
  }
  return null;
}

function truncateText(text: string | undefined, maxLen: number): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * `GET /api/ext/lemmas` — Returns a compact `< 50 KB` JSON list of `active` words
 * prioritizing immature items (`stability < 21d`, max 600 lemmas) for the Web Re-encounter Highlighter.
 */
export async function onRequest(context: VocabPagesContext): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'GET') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'GET' });
  }

  const authError = await verifyExtAuth(context.request, context.env);
  if (authError) return authError;

  const db = context.env.VOCAB_DB;
  if (!db) {
    return jsonResponse({ items: [], truncated: false }, 200);
  }

  const [vocabRes, cardsRes] = await Promise.all([
    db
      .prepare(
        "SELECT id, lemma, payload_json, status, updated_at FROM personal_vocab WHERE deleted_at IS NULL AND status = 'active' ORDER BY updated_at DESC LIMIT 1200",
      )
      .all<ActiveVocabRow>(),
    db
      .prepare('SELECT item_id, payload_json FROM srs_cards_sync')
      .all<CardSyncRow>(),
  ]);

  const stabilityByItemId = new Map<string, number>();
  for (const row of cardsRes.results ?? []) {
    const st = parseStabilityDays(row.payload_json);
    if (st === null) continue;
    const prev = stabilityByItemId.get(row.item_id);
    if (prev === undefined || st < prev) {
      stabilityByItemId.set(row.item_id, st);
    }
  }

  interface Candidate {
    dto: HighlightLemmaDto;
    stability: number;
    updatedAt: number;
  }

  const byLemma = new Map<string, Candidate>();
  for (const row of vocabRes.results ?? []) {
    let rec: PersonalVocabRecord;
    try {
      rec = JSON.parse(row.payload_json) as PersonalVocabRecord;
    } catch {
      continue;
    }
    if (rec.status !== 'active' || rec.deletedAt) continue;

    const stability = stabilityByItemId.get(rec.id) ?? 0;
    if (stability >= MATURE_STABILITY_DAYS) continue;

    const lemma = (rec.lemma || row.lemma || rec.term || '').trim().toLowerCase();
    if (!lemma) continue;

    const dto: HighlightLemmaDto = {
      lemma,
      id: rec.id,
      meaningVi: truncateText(rec.meaningVi, 72),
      ...(rec.ipaUs ? { ipaUs: truncateText(rec.ipaUs, 40) } : {}),
      status: rec.status,
    };

    const existing = byLemma.get(lemma);
    if (
      !existing ||
      stability < existing.stability ||
      (stability === existing.stability && row.updated_at > existing.updatedAt)
    ) {
      byLemma.set(lemma, { dto, stability, updatedAt: row.updated_at });
    }
  }

  // Prioritize lowest stability (< 21d) first, then most recently updated
  const sorted = Array.from(byLemma.values()).sort((a, b) => {
    if (a.stability !== b.stability) return a.stability - b.stability;
    return b.updatedAt - a.updatedAt;
  });

  const encoder = new TextEncoder();
  const items: HighlightLemmaDto[] = [];
  let truncated = sorted.length > MAX_LEMMAS_COUNT;
  // Reserve headroom for envelope `{"items":[],"truncated":true}` (~40 bytes)
  let currentBytes = 40;

  for (const entry of sorted.slice(0, MAX_LEMMAS_COUNT)) {
    const serialized = JSON.stringify(entry.dto);
    const entryBytes = encoder.encode(serialized).byteLength + 1; // +1 for comma
    if (currentBytes + entryBytes >= MAX_LEMMAS_BYTES) {
      truncated = true;
      break;
    }
    items.push(entry.dto);
    currentBytes += entryBytes;
  }

  return jsonResponse({ items, truncated }, 200);
}
