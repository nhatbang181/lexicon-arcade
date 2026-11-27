import { z } from 'zod';
import type { PersonalVocabRecord } from '../../../src/core/vocab/types';
import type { VocabPagesContext } from '../_lib/auth';
import { errorJson, jsonResponse } from '../_lib/auth';
import { runContextualLookup } from '../_lib/contextTranslator';
import { cacheAudioToR2 } from '../_lib/dictSources';
import { nextServerSeq } from '../_lib/syncSeq';

const EnrichRequestSchema = z.object({
  ids: z.array(z.string().min(1).max(160)).max(20).optional(),
  records: z.array(z.any()).max(20).optional(),
});

export async function onRequest(context: VocabPagesContext): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'POST') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'POST' });
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return errorJson(400, 'Invalid JSON body', 'invalid_json');
  }

  const parsed = EnrichRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorJson(400, 'Invalid enrich payload', 'validation_error');
  }

  const db = context.env.VOCAB_DB;
  const targets: PersonalVocabRecord[] = [];

  if (Array.isArray(parsed.data.records)) {
    for (const r of parsed.data.records) {
      if (r && typeof r === 'object' && typeof r.id === 'string' && typeof r.term === 'string') {
        targets.push(r as PersonalVocabRecord);
      }
    }
  }

  if (db && Array.isArray(parsed.data.ids) && parsed.data.ids.length > 0) {
    for (const id of parsed.data.ids) {
      const row = await db
        .prepare('SELECT payload_json FROM personal_vocab WHERE id = ? AND deleted_at IS NULL')
        .bind(id)
        .first<{ payload_json: string }>();
      if (row?.payload_json) {
        try {
          const rec = JSON.parse(row.payload_json) as PersonalVocabRecord;
          if (!targets.some((t) => t.id === rec.id)) {
            targets.push(rec);
          }
        } catch {
          // Ignore malformed row
        }
      }
    }
  }

  const now = Date.now();
  const enriched: Array<{ record: PersonalVocabRecord; serverSeq?: number }> = [];

  for (const rec of targets) {
    const lookup = await runContextualLookup(
      {
        term: rec.term,
        sourceSentence: rec.sourceSentence,
      },
      context.env,
      { cacheAudio: true, now },
    );

    const matched =
      lookup.disambiguation.matchedSenseIndex !== null
        ? lookup.senses[lookup.disambiguation.matchedSenseIndex]
        : lookup.senses[0];

    let audioUsUrl = lookup.audioUsUrl || rec.audioUsUrl;
    if (audioUsUrl && context.env.VAULT_BUCKET) {
      audioUsUrl = await cacheAudioToR2(rec.lemma || rec.term, audioUsUrl, context.env.VAULT_BUCKET);
    }

    const updated: PersonalVocabRecord = {
      ...rec,
      ipaUs: lookup.ipaUs || rec.ipaUs,
      ipaUk: lookup.ipaUk || rec.ipaUk,
      audioUsUrl,
      audioUkUrl: lookup.audioUkUrl || rec.audioUkUrl,
      meaningVi: rec.meaningVi || matched?.meaningVi || rec.term,
      contextTagVi: rec.contextTagVi || matched?.contextTagVi,
      definitionEn: rec.definitionEn || matched?.definitionEn,
      whyInContextVi: lookup.disambiguation.whyInContextVi || rec.whyInContextVi,
      sourceSentenceVi: lookup.sourceSentenceVi || rec.sourceSentenceVi,
      synonyms: lookup.synonyms?.length ? lookup.synonyms : rec.synonyms,
      wordFamily: lookup.wordFamily?.length ? lookup.wordFamily : rec.wordFamily,
      enrichStatus: matched ? 'ready' : 'partial',
      enrichSource: lookup.providerUsed,
      updatedAt: now,
    };

    let serverSeq: number | undefined;
    if (db) {
      serverSeq = await nextServerSeq(db);
      await db
        .prepare(
          'INSERT OR REPLACE INTO personal_vocab (id, lemma, payload_json, status, updated_at, server_seq, deleted_at) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          updated.id,
          updated.lemma,
          JSON.stringify(updated),
          updated.status,
          updated.updatedAt,
          serverSeq,
          updated.deletedAt ?? null,
        )
        .run();
    }

    enriched.push({ record: updated, serverSeq });
  }

  return jsonResponse({ ok: true, enriched }, 200);
}
