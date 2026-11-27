import type { PersonalVocabRecord } from '../../../src/core/vocab/types';
import type { VocabPagesContext } from '../_lib/auth';
import { errorJson, jsonResponse, verifyExtAuth } from '../_lib/auth';

export async function onRequest(context: VocabPagesContext): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'GET') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'GET' });
  }

  const authError = await verifyExtAuth(context.request, context.env);
  if (authError) return authError;

  const db = context.env.VOCAB_DB;
  if (!db) {
    return jsonResponse({ items: [] }, 200);
  }

  const result = await db
    .prepare(
      'SELECT payload_json FROM personal_vocab WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 15',
    )
    .all<{ payload_json: string }>();

  const items: PersonalVocabRecord[] = [];
  for (const row of result.results ?? []) {
    try {
      items.push(JSON.parse(row.payload_json) as PersonalVocabRecord);
    } catch {
      // Skip corrupted JSON row gracefully
    }
  }

  return jsonResponse({ items }, 200);
}
