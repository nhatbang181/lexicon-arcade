import type { VocabPagesContext } from '../_lib/auth';
import { errorJson } from '../_lib/auth';
import { handleImageRequest, type ImageProviderEnv } from '../_lib/imageProviders';

export async function onRequest(
  context: VocabPagesContext & { env: ImageProviderEnv },
): Promise<Response> {
  if (context.request.method.toUpperCase() !== 'POST') {
    return errorJson(405, 'Method Not Allowed', 'method_not_allowed', { Allow: 'POST' });
  }
  return handleImageRequest(context.request, context.env);
}
