import { z } from 'zod';
import type {
  CapturePayload,
  PersonalVocabRecord,
  VocabSenseOption,
} from '../../../src/core/vocab/types';
import type { VocabPagesContext } from '../_lib/auth';
import { errorJson, jsonResponse, verifyExtAuth } from '../_lib/auth';
import { cacheAudioToR2 } from '../_lib/dictSources';
import { makePersonalVocabId, nextServerSeq, slugifyLemma } from '../_lib/syncSeq';

const SenseOptionSchema = z.object({
  senseKey: z.string().min(1).max(240),
  senseHash6: z.string().min(1).max(16),
  senseSource: z.enum(['vault', 'dict', 'ctx_fallback']),
  pos: z.enum(['n', 'v', 'adj', 'adv', 'phr', 'idiom', 'prep', 'other']),
  meaningVi: z.string().min(1).max(240),
  contextTagVi: z.string().max(120).default(''),
  definitionEn: z.string().max(600).default(''),
  exampleEn: z.string().max(600).default(''),
  exampleVi: z.string().max(600).optional(),
  register: z.enum(['formal', 'neutral', 'informal']).optional(),
  collocations: z.array(z.string()).optional(),
  concreteness: z.enum(['concrete', 'abstract']).default('abstract'),
});

const CapturePayloadSchema = z.object({
  clientId: z.string().min(1).max(120),
  term: z.string().trim().min(1).max(120),
  lemma: z.string().trim().max(120).optional(),
  selectedSenses: z.array(SenseOptionSchema).min(1).max(8),
  sourceSentence: z.string().max(300).optional(),
  sourceSentenceVi: z.string().max(400).optional(),
  sourceUrl: z.string().max(1000).optional(),
  sourceTitle: z.string().max(300).optional(),
  ipaUs: z.string().max(80).optional(),
  ipaUk: z.string().max(80).optional(),
  audioUsUrl: z.string().max(500).optional(),
  audioUkUrl: z.string().max(500).optional(),
  captureOrigin: z.enum([
    'extension_quick',
    'extension_popup',
    'extension_sidepanel',
    'web_ctrl_k',
    'n4_garden',
    'bulk_import',
  ]),
  learnImmediately: z.boolean().optional(),
  tags: z.array(z.string().max(60)).max(20).optional(),
});

export async function onRequest(context: VocabPagesContext): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'POST') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'POST' });
  }

  const authError = await verifyExtAuth(context.request, context.env);
  if (authError) return authError;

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

  const parsed = CapturePayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorJson(400, 'Invalid capture payload', 'validation_error');
  }

  const payload: CapturePayload = parsed.data as CapturePayload;
  const now = Date.now();
  const lemma = (payload.lemma || payload.term).trim().toLowerCase();
  const lemmaSlug = slugifyLemma(lemma);

  // Best-effort cache US MP3 audio to R2 so playback stays same-origin (INV-VS-04)
  let cachedAudioUsUrl = payload.audioUsUrl;
  if (cachedAudioUsUrl && context.env.VAULT_BUCKET) {
    cachedAudioUsUrl = await cacheAudioToR2(lemmaSlug, cachedAudioUsUrl, context.env.VAULT_BUCKET);
  }

  const saved: Array<{ record: PersonalVocabRecord; serverSeq: number; alreadyExisted: boolean }> = [];

  for (const sense of payload.selectedSenses as VocabSenseOption[]) {
    const id = makePersonalVocabId(lemma, sense.senseKey);
    const existingRow = await db
      .prepare('SELECT payload_json FROM personal_vocab WHERE id = ?')
      .bind(id)
      .first<{ payload_json: string }>();

    const serverSeq = await nextServerSeq(db);
    let record: PersonalVocabRecord;
    let alreadyExisted = false;

    if (existingRow?.payload_json) {
      alreadyExisted = true;
      const existing = JSON.parse(existingRow.payload_json) as PersonalVocabRecord;
      const nextStatus = payload.learnImmediately
        ? 'active'
        : existing.status === 'snoozed' || existing.status === 'archived'
          ? 'inbox'
          : existing.status;

      record = {
        ...existing,
        meaningVi: sense.meaningVi || existing.meaningVi,
        contextTagVi: sense.contextTagVi || existing.contextTagVi,
        definitionEn: sense.definitionEn || existing.definitionEn,
        ipaUs: payload.ipaUs || existing.ipaUs,
        ipaUk: payload.ipaUk || existing.ipaUk,
        audioUsUrl: cachedAudioUsUrl || existing.audioUsUrl,
        audioUkUrl: payload.audioUkUrl || existing.audioUkUrl,
        sourceSentence: payload.sourceSentence || existing.sourceSentence,
        sourceSentenceVi: payload.sourceSentenceVi || existing.sourceSentenceVi,
        sourceUrl: payload.sourceUrl || existing.sourceUrl,
        sourceTitle: payload.sourceTitle || existing.sourceTitle,
        status: nextStatus,
        encounterCount: (existing.encounterCount ?? 1) + 1,
        updatedAt: now,
        deletedAt: null,
      };
    } else {
      record = {
        id,
        term: payload.term,
        lemma,
        senseKey: sense.senseKey,
        senseSource: sense.senseSource,
        pos: [sense.pos],
        ipaUs: payload.ipaUs,
        ipaUk: payload.ipaUk,
        meaningVi: sense.meaningVi,
        contextTagVi: sense.contextTagVi || undefined,
        definitionEn: sense.definitionEn || undefined,
        collocations: sense.collocations,
        concreteness: sense.concreteness,
        sourceSentence: payload.sourceSentence,
        sourceSentenceVi: payload.sourceSentenceVi,
        sourceUrl: payload.sourceUrl,
        sourceTitle: payload.sourceTitle,
        audioUsUrl: cachedAudioUsUrl,
        audioUkUrl: payload.audioUkUrl,
        tags: payload.tags ?? [],
        status: payload.learnImmediately ? 'active' : 'inbox',
        enrichStatus: payload.sourceSentenceVi ? 'ready' : 'partial',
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

    await db
      .prepare(
        'INSERT OR REPLACE INTO personal_vocab (id, lemma, payload_json, status, updated_at, server_seq, deleted_at) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        record.id,
        record.lemma,
        JSON.stringify(record),
        record.status,
        record.updatedAt,
        serverSeq,
        record.deletedAt ?? null,
      )
      .run();

    saved.push({ record, serverSeq, alreadyExisted });
  }

  return jsonResponse({
    ok: true,
    clientId: payload.clientId,
    saved,
  });
}
