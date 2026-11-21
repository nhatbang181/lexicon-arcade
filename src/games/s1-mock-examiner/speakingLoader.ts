import {
  SpeakingCueCardSchema,
  SpeakingPart1TopicSchema,
  SpeakingPart3SetSchema,
  SpeakingPhraseSchema,
  type SpeakingCueCard,
  type SpeakingPart1Topic,
  type SpeakingPart3Set,
  type SpeakingPhrase,
} from '../../core/content/schemas';
import {
  loadContentArray,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';

export interface SpeakingContentBundle {
  part1Topics: SpeakingPart1Topic[];
  part2Cards: SpeakingCueCard[];
  part3Sets: SpeakingPart3Set[];
  phrases: SpeakingPhrase[];
}

export async function loadSpeakingPart1(
  options?: LoadContentOptions,
): Promise<SpeakingPart1Topic[]> {
  return loadContentArray('data/speaking/part1.json', SpeakingPart1TopicSchema, options);
}

export async function loadSpeakingPart2(
  options?: LoadContentOptions,
): Promise<SpeakingCueCard[]> {
  return loadContentArray('data/speaking/part2.json', SpeakingCueCardSchema, options);
}

export async function loadSpeakingPart3(
  options?: LoadContentOptions,
): Promise<SpeakingPart3Set[]> {
  return loadContentArray('data/speaking/part3.json', SpeakingPart3SetSchema, options);
}

export async function loadSpeakingPhrases(
  options?: LoadContentOptions,
): Promise<SpeakingPhrase[]> {
  return loadContentArray('data/speaking/phrases.json', SpeakingPhraseSchema, options);
}

export async function loadAllSpeakingContent(
  options?: LoadContentOptions,
): Promise<SpeakingContentBundle> {
  const [part1Topics, part2Cards, part3Sets, phrases] = await Promise.all([
    loadSpeakingPart1(options),
    loadSpeakingPart2(options),
    loadSpeakingPart3(options),
    loadSpeakingPhrases(options),
  ]);
  return { part1Topics, part2Cards, part3Sets, phrases };
}

/**
 * Resolve a speaking MP3 path (e.g. "audio/speaking/s1_work_study_q1.mp3")
 * against `import.meta.env.BASE_URL` so production deploys under `/lexicon-arcade/` work cleanly.
 */
export function resolveSpeakingAudioUrl(relativeAudioPath: string, baseUrl?: string): string {
  const clean = relativeAudioPath.trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean) || clean.startsWith('blob:') || clean.startsWith('data:')) {
    return clean;
  }
  return resolveAssetUrl(clean, baseUrl);
}
