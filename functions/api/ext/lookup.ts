import { z } from 'zod';
import type { ContextualLookupRequest, VocabSenseOption } from '../../../src/core/vocab/types';
import type { VocabPagesContext } from '../_lib/auth';
import { errorJson, jsonResponse, verifyExtAuth } from '../_lib/auth';
import { runContextualLookup } from '../_lib/contextTranslator';

const LookupRequestSchema = z.object({
  term: z.string().trim().min(1).max(120),
  sourceSentence: z.string().max(500).optional(),
  sourceUrl: z.string().max(1000).optional(),
  sourceTitle: z.string().max(300).optional(),
  clientSenses: z.array(z.any()).optional(),
  forceProvider: z.enum(['workers_ai', 'groq', 'gemini']).optional(),
});

export async function onRequest(context: VocabPagesContext): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'POST') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'POST' });
  }

  const authError = await verifyExtAuth(context.request, context.env);
  if (authError) return authError;

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return errorJson(400, 'Invalid JSON body', 'invalid_json');
  }

  const parsed = LookupRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorJson(400, 'Invalid lookup request', 'validation_error');
  }

  const req: ContextualLookupRequest = {
    term: parsed.data.term,
    sourceSentence: parsed.data.sourceSentence?.slice(0, 300),
    sourceUrl: parsed.data.sourceUrl,
    sourceTitle: parsed.data.sourceTitle,
    clientSenses: parsed.data.clientSenses as VocabSenseOption[] | undefined,
    forceProvider: parsed.data.forceProvider,
  };

  const result = await runContextualLookup(req, context.env);
  return jsonResponse(result, 200);
}
