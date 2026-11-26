import { z } from 'zod';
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
  loadContent,
  loadContentArray,
  resolveAssetUrl,
  type LoadContentOptions,
} from '../../core/content/loaders';

// ---------------------------------------------------------------------------
// 15 Master Stories Schema (`public/data/speaking/story_chaining_map_15.json`)
// ---------------------------------------------------------------------------

export const MasterStoryPivot4StepsSchema = z.object({
  step1Hook: z.string().min(1),
  step2Bridge: z.string().min(1),
  step3FocusShift: z.string().min(1),
  step4Reflection: z.string().min(1),
});
export type MasterStoryPivot4Steps = z.infer<typeof MasterStoryPivot4StepsSchema>;

export const MasterStoryMappedCueCardSchema = z.object({
  cueCardId: z.string().min(1),
  cueCardPrompt: z.string().min(1),
  category: z.string().min(1),
  pivot4Steps: MasterStoryPivot4StepsSchema,
});
export type MasterStoryMappedCueCard = z.infer<typeof MasterStoryMappedCueCardSchema>;

export const MasterStorySchema = z.object({
  id: z.string().min(1),
  titleVi: z.string().min(1),
  titleEn: z.string().min(1),
  primaryCategories: z.array(z.string().min(1)),
  personalizationSlotsVi: z.array(z.string().min(1)),
  universalC1Chunks: z.array(z.string().min(1)),
  universalGrammar: z.array(z.string().min(1)),
  mappedCueCardCount: z.number().int().min(0),
  mappedCueCards: z.array(MasterStoryMappedCueCardSchema),
});
export type MasterStory = z.infer<typeof MasterStorySchema>;

export const MasterStoriesMapSchema = z.object({
  schemaVersion: z.string().min(1),
  totalMasterStories: z.number().int().min(0),
  uniqueCueCardsCovered: z.number().int().min(0),
  stories: z.array(MasterStorySchema),
});
export type MasterStoriesMap = z.infer<typeof MasterStoriesMapSchema>;

export interface SpeakingContentBundle {
  part1Topics: SpeakingPart1Topic[];
  part2Cards: SpeakingCueCard[];
  part3Sets: SpeakingPart3Set[];
  phrases: SpeakingPhrase[];
  masterStories: MasterStory[];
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

export async function loadMasterStoriesMap(
  options?: LoadContentOptions,
): Promise<MasterStoriesMap> {
  return loadContent(
    'data/speaking/story_chaining_map_15.json',
    MasterStoriesMapSchema,
    options,
  );
}

export async function loadAllSpeakingContent(
  options?: LoadContentOptions,
): Promise<SpeakingContentBundle> {
  const [part1Topics, part2Cards, part3Sets, phrases, storiesMap] = await Promise.all([
    loadSpeakingPart1(options),
    loadSpeakingPart2(options),
    loadSpeakingPart3(options),
    loadSpeakingPhrases(options),
    loadMasterStoriesMap(options).catch(
      (): MasterStoriesMap => ({
        schemaVersion: 'story_chaining_v2',
        totalMasterStories: 0,
        uniqueCueCardsCovered: 0,
        stories: [],
      }),
    ),
  ]);
  return {
    part1Topics,
    part2Cards,
    part3Sets,
    phrases,
    masterStories: storiesMap.stories,
  };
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
