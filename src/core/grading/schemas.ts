import { z } from 'zod';

// ---------------------------------------------------------------------------
// Prompt versions & compatibility registry (docs/07-GRADING-WITH-CLAUDE.md §2 & §5; D-MAX-04)
// ---------------------------------------------------------------------------

export type GradingFamily = 'writing' | 'speaking' | 'sprint';
export type WritingKind = 'task1' | 'task2';
export type SpeakingKind = 'speaking';
export type SprintKind = 'w2_overview' | 'w2_idea' | 's2';
export type GradingKind = WritingKind | SpeakingKind | SprintKind;

export const SUPPORTED_PROMPT_VERSIONS = {
  writing: ['w-1.0', 'w-2.0'] as const,
  speaking: ['s-1.0', 's-2.0'] as const,
  sprint: ['sp-1.0'] as const,
};

/**
 * Extract `PROMPT_VERSION: <ver>` from the header of a `docs/grading/*.md` file.
 */
export function extractPromptVersion(rawPromptMarkdown: string): string {
  const match = rawPromptMarkdown.match(/^\s*PROMPT_VERSION:\s*([^\s\r\n]+)/m);
  return match?.[1]?.trim() ?? 'unknown';
}

export function getGradingFamily(kind: GradingKind): GradingFamily {
  if (kind === 'task1' || kind === 'task2') return 'writing';
  if (kind === 'speaking') return 'speaking';
  return 'sprint';
}

export function parseMajorPromptVersion(promptVersion: string | undefined): number {
  if (!promptVersion) return 1;
  const match = promptVersion.match(/^[a-z]+-(\d+)(?:\.\d+)?$/i);
  if (!match) return 1;
  return Number.parseInt(match[1], 10) || 1;
}

// ---------------------------------------------------------------------------
// Primitives & Shared Sub-schemas (v1 & v2)
// ---------------------------------------------------------------------------

export const BandScoreSchema = z
  .number()
  .min(3, 'Band tối thiểu là 3.0')
  .max(9, 'Band tối đa là 9.0')
  .refine((v) => Number.isFinite(v) && Math.abs(v * 2 - Math.round(v * 2)) < 1e-9, {
    message: 'Band phải theo bước 0.5 (vd: 6.0, 6.5, 7.0)',
  });

export const ERROR_TAGS = [
  'article',
  'plural',
  'sva',
  'tense',
  'word_form',
  'preposition',
  'run_on',
  'fragment',
  'l1_collocation',
  'register',
  'spelling',
  'cohesion',
  'relevance',
  'development',
  'repetition',
  'overgeneralisation',
  'pronunciation',
  'other',
] as const;

export const ErrorTagSchema = z.enum(ERROR_TAGS);
export type ErrorTag = z.infer<typeof ErrorTagSchema>;

export const SeveritySchema = z.enum(['high', 'medium', 'low']);
export type IssueSeverity = z.infer<typeof SeveritySchema>;

export const ConfidenceSchema = z.enum(['low', 'medium', 'high']);
export type GradingConfidence = z.infer<typeof ConfidenceSchema>;

export const GradingIssueSchema = z.object({
  quote: z.string(),
  problemVi: z.string().min(1),
  fix: z.string(),
  errorTag: ErrorTagSchema,
  severity: SeveritySchema,
});
export type GradingIssue = z.infer<typeof GradingIssueSchema>;

export const GradingStrengthSchema = z.object({
  quote: z.string(),
  whyVi: z.string().min(1),
});
export type GradingStrength = z.infer<typeof GradingStrengthSchema>;

export const CriterionFeedbackSchema = z.object({
  band: BandScoreSchema,
  summaryVi: z.string().min(1),
  strengths: z.array(GradingStrengthSchema).max(2),
  issues: z.array(GradingIssueSchema).max(6),
});
export type CriterionFeedback = z.infer<typeof CriterionFeedbackSchema>;

export const TopPrioritySchema = z.object({
  criterion: z.string().min(1),
  titleVi: z.string().min(1),
  actionVi: z.string().min(1),
});
export type TopPriority = z.infer<typeof TopPrioritySchema>;

export const UpgradeItemSchema = z.object({
  original: z.string().min(1),
  upgraded: z.string().min(1),
  criterion: z.string().min(1),
  noteVi: z.string().min(1),
});
export type UpgradeItem = z.infer<typeof UpgradeItemSchema>;

export const SrsFeedbackItemSchema = z.object({
  kind: z.enum(['collocation', 'vocab', 'error']),
  front: z.string().min(1),
  back: z.string().min(1),
  noteVi: z.string().min(1),
});
export type SrsFeedbackItem = z.infer<typeof SrsFeedbackItemSchema>;

const CommonGradingShape = {
  attemptId: z.string().min(1),
  promptVersion: z.string().min(1),
  topPriorities: z.array(TopPrioritySchema).length(3),
  upgrades: z.array(UpgradeItemSchema).max(6),
  srsItems: z.array(SrsFeedbackItemSchema).max(8),
  confidence: ConfidenceSchema,
};

// ---------------------------------------------------------------------------
// Writing Result Schema (v1 · PROMPT_VERSION: w-1.0)
// ---------------------------------------------------------------------------

export const WritingTask1DetailSchema = z.object({
  overviewPresent: z.boolean(),
  keyFeaturesCovered: z.array(z.string()),
  dataErrors: z.array(GradingIssueSchema),
});
export type WritingTask1Detail = z.infer<typeof WritingTask1DetailSchema>;

export const WritingTask2DetailSchema = z.object({
  positionClear: z.boolean(),
  partsAddressed: z.array(
    z.object({
      part: z.string().min(1),
      addressed: z.enum(['fully', 'partly', 'no']),
    }),
  ),
  mainIdeas: z.array(
    z.object({
      idea: z.string().min(1),
      developed: z.enum(['well', 'partly', 'no']),
    }),
  ),
});
export type WritingTask2Detail = z.infer<typeof WritingTask2DetailSchema>;

export const WritingRevisionSchema = z.object({
  resolvedIssueQuotes: z.array(z.string()),
});
export type WritingRevision = z.infer<typeof WritingRevisionSchema>;

export const WritingResultV1Schema = z.object({
  ...CommonGradingShape,
  kind: z.enum(['task1', 'task2']),
  criteria: z.object({
    TR_TA: CriterionFeedbackSchema,
    CC: CriterionFeedbackSchema,
    LR: CriterionFeedbackSchema,
    GRA: CriterionFeedbackSchema,
  }),
  relevance: z.enum(['on_topic', 'partly_off', 'off_topic']),
  task1: WritingTask1DetailSchema.nullable(),
  task2: WritingTask2DetailSchema.nullable(),
  revision: WritingRevisionSchema.nullable(),
});
export type WritingResultV1 = z.infer<typeof WritingResultV1Schema>;

// ---------------------------------------------------------------------------
// Writing Result Schema (v2 · PROMPT_VERSION: w-2.0 · D-MAX-04 2-Stage Reveal)
// ---------------------------------------------------------------------------

export const WRITING_ISSUE_CATEGORIES_V2 = [
  'grammar_error',
  'awkward_phrasing',
  'cohesion_gap',
  'underdeveloped_idea',
  'data_inaccuracy',
] as const;
export const WritingIssueCategoryV2Schema = z.enum(WRITING_ISSUE_CATEGORIES_V2);
export type WritingIssueCategoryV2 = z.infer<typeof WritingIssueCategoryV2Schema>;

export const WRITING_ISSUE_SYMBOLS_V2 = ['!', '~', '↔', '?'] as const;
export const WritingIssueSymbolV2Schema = z.enum(WRITING_ISSUE_SYMBOLS_V2);
export type WritingIssueSymbolV2 = z.infer<typeof WritingIssueSymbolV2Schema>;

export const WritingIssueV2Schema = z
  .object({
    quote: z.string(),
    sentenceRef: z.string().min(1).optional(),
    category: WritingIssueCategoryV2Schema,
    errorCode: z.string().min(1),
    symbol: WritingIssueSymbolV2Schema,
    metalinguisticHintVi: z.string().min(1),
    problemVi: z.string().min(1),
    suggestedFix: z.string(),
    fix: z.string().optional(),
    errorTag: ErrorTagSchema,
    severity: SeveritySchema,
  })
  .transform((val) => ({
    ...val,
    fix: val.fix ?? val.suggestedFix,
  }));
export type WritingIssueV2 = z.infer<typeof WritingIssueV2Schema>;

export const WritingCriterionFeedbackV2Schema = z.object({
  band: BandScoreSchema,
  summaryVi: z.string().min(1),
  evidenceSentences: z.array(z.string()).max(8).optional(),
  strengths: z.array(GradingStrengthSchema).max(2),
  issues: z.array(WritingIssueV2Schema).max(6),
});
export type WritingCriterionFeedbackV2 = z.infer<typeof WritingCriterionFeedbackV2Schema>;

export const IdeaPreservingExemplarSchema = z.object({
  targetBand: BandScoreSchema,
  text: z.string().min(1),
  keyUpgradesVi: z.array(z.string().min(1)).max(8).default([]),
});
export type IdeaPreservingExemplar = z.infer<typeof IdeaPreservingExemplarSchema>;

export const BossRecurrenceItemSchema = z.object({
  code: z.string().min(1),
  recurred: z.boolean(),
  count: z.number().int().min(0),
  quotes: z.array(z.string()).max(6).default([]),
});
export type BossRecurrenceItem = z.infer<typeof BossRecurrenceItemSchema>;

export const WritingTask1DetailV2Schema = z.object({
  overviewPresent: z.boolean(),
  keyFeaturesCovered: z.array(z.string()),
  dataErrors: z.array(z.union([WritingIssueV2Schema, GradingIssueSchema])),
});
export type WritingTask1DetailV2 = z.infer<typeof WritingTask1DetailV2Schema>;

export const WritingResultV2Schema = z.object({
  ...CommonGradingShape,
  kind: z.enum(['task1', 'task2']),
  criteria: z.object({
    TR_TA: WritingCriterionFeedbackV2Schema,
    CC: WritingCriterionFeedbackV2Schema,
    LR: WritingCriterionFeedbackV2Schema,
    GRA: WritingCriterionFeedbackV2Schema,
  }),
  relevance: z.enum(['on_topic', 'partly_off', 'off_topic']),
  errorFreeSentenceRate: z.number().min(0).max(1).optional(),
  bossRecurrence: z.array(BossRecurrenceItemSchema).optional(),
  task1: WritingTask1DetailV2Schema.nullable(),
  task2: WritingTask2DetailSchema.nullable(),
  revision: WritingRevisionSchema.nullable(),
  ideaPreservingExemplar: IdeaPreservingExemplarSchema,
});
export type WritingResultV2 = z.infer<typeof WritingResultV2Schema>;

export const WritingResultSchema = z.union([WritingResultV2Schema, WritingResultV1Schema]);
export type WritingResult = WritingResultV1 | WritingResultV2;
export type WritingCriterionKey = keyof WritingResult['criteria'];

// ---------------------------------------------------------------------------
// Speaking Result Schema (v1 · PROMPT_VERSION: s-1.0)
// ---------------------------------------------------------------------------

export const SpeakingPartNoteSchema = z.object({
  part: z.enum(['1', '2', '3']),
  noteVi: z.string().min(1),
});
export type SpeakingPartNote = z.infer<typeof SpeakingPartNoteSchema>;

export const SpeakingResultV1Schema = z.object({
  ...CommonGradingShape,
  kind: z.literal('speaking'),
  criteria: z.object({
    FC: CriterionFeedbackSchema,
    LR: CriterionFeedbackSchema,
    GRA: CriterionFeedbackSchema,
    P: CriterionFeedbackSchema,
  }),
  partNotes: z.array(SpeakingPartNoteSchema),
  pronunciationConfidence: z.literal('low'),
});
export type SpeakingResultV1 = z.infer<typeof SpeakingResultV1Schema>;

// ---------------------------------------------------------------------------
// Speaking Result Schema (v2 · PROMPT_VERSION: s-2.0 · Multimodal + Take 2 HUD)
// ---------------------------------------------------------------------------

export const CueCardUpgradeHudSchema = z.object({
  keywords: z.array(z.string().min(1)).min(1).max(8),
  c1Chunks: z.array(z.string().min(1)).min(1).max(6),
  grammarReminders: z.array(z.string().min(1)).min(1).max(5),
});
export type CueCardUpgradeHud = z.infer<typeof CueCardUpgradeHudSchema>;

export const SpeakingIssueV2Schema = z
  .object({
    quote: z.string(),
    category: WritingIssueCategoryV2Schema.optional(),
    errorCode: z.string().min(1).optional(),
    symbol: WritingIssueSymbolV2Schema.optional(),
    metalinguisticHintVi: z.string().min(1).optional(),
    problemVi: z.string().min(1),
    suggestedFix: z.string().optional(),
    fix: z.string().optional(),
    errorTag: ErrorTagSchema,
    severity: SeveritySchema,
  })
  .refine((v) => v.fix !== undefined || v.suggestedFix !== undefined, {
    message: 'Cần ít nhất trường fix hoặc suggestedFix cho mỗi lỗi',
  })
  .transform((v) => ({
    ...v,
    fix: v.fix ?? v.suggestedFix ?? '',
    suggestedFix: v.suggestedFix ?? v.fix ?? '',
  }));
export type SpeakingIssueV2 = z.infer<typeof SpeakingIssueV2Schema>;

export const SpeakingCriterionFeedbackV2Schema = z.object({
  band: BandScoreSchema,
  summaryVi: z.string().min(1),
  evidenceSentences: z.array(z.string()).max(8).optional(),
  strengths: z.array(GradingStrengthSchema).max(2),
  issues: z.array(SpeakingIssueV2Schema).max(6),
});
export type SpeakingCriterionFeedbackV2 = z.infer<typeof SpeakingCriterionFeedbackV2Schema>;

export const SpeakingResultV2Schema = z.object({
  ...CommonGradingShape,
  kind: z.literal('speaking'),
  criteria: z.object({
    FC: SpeakingCriterionFeedbackV2Schema,
    LR: SpeakingCriterionFeedbackV2Schema,
    GRA: SpeakingCriterionFeedbackV2Schema,
    P: SpeakingCriterionFeedbackV2Schema,
  }),
  partNotes: z.array(SpeakingPartNoteSchema),
  pronunciationConfidence: ConfidenceSchema,
  cueCardUpgradeHud: CueCardUpgradeHudSchema,
  bossRecurrence: z.array(BossRecurrenceItemSchema).optional(),
});
export type SpeakingResultV2 = z.infer<typeof SpeakingResultV2Schema>;

export const SpeakingResultSchema = z.union([SpeakingResultV2Schema, SpeakingResultV1Schema]);
export type SpeakingResult = SpeakingResultV1 | SpeakingResultV2;
export type SpeakingCriterionKey = keyof SpeakingResult['criteria'];

// ---------------------------------------------------------------------------
// Sprint Result Schema (v1 · PROMPT_VERSION: sp-1.0)
// ---------------------------------------------------------------------------

export const SprintBetterChunkSchema = z.object({
  original: z.string().min(1),
  better: z.string().min(1),
});

export const SprintItemResultSchema = z.object({
  ref: z.string().min(1),
  stars: z.number().int().min(0).max(3),
  checks: z.record(z.string(), z.boolean()),
  tipVi: z.string().min(1),
  betterChunk: SprintBetterChunkSchema.nullable(),
});
export type SprintItemResult = z.infer<typeof SprintItemResultSchema>;

export const SprintResultV1Schema = z.object({
  attemptId: z.string().min(1),
  promptVersion: z.string().min(1),
  kind: z.enum(['w2_overview', 'w2_idea', 's2']),
  items: z.array(SprintItemResultSchema).min(1),
});
export const SprintResultSchema = SprintResultV1Schema;
export type SprintResult = z.infer<typeof SprintResultV1Schema>;

// ---------------------------------------------------------------------------
// Union & Versioned Schema Registry (v1 & v2)
// ---------------------------------------------------------------------------

export const GradingResultSchema = z.union([
  WritingResultV2Schema,
  WritingResultV1Schema,
  SpeakingResultV2Schema,
  SpeakingResultV1Schema,
  SprintResultV1Schema,
]);
export type GradingResult = WritingResult | SpeakingResult | SprintResult;

export type AnyGradingZodSchema =
  | typeof WritingResultV1Schema
  | typeof WritingResultV2Schema
  | typeof SpeakingResultV1Schema
  | typeof SpeakingResultV2Schema
  | typeof SprintResultV1Schema;

export interface VersionedSchemaRegistry {
  writing: Record<number, typeof WritingResultV1Schema | typeof WritingResultV2Schema>;
  speaking: Record<number, typeof SpeakingResultV1Schema | typeof SpeakingResultV2Schema>;
  sprint: Record<number, typeof SprintResultV1Schema>;
}

/**
 * Registry keyed by family and major version number (e.g. w-1.x -> 1, w-2.x -> 2).
 * Both v1 (legacy archived attempts) and v2 (2-stage reveal / multimodal) remain supported.
 */
export const GRADING_SCHEMA_REGISTRY: VersionedSchemaRegistry = {
  writing: {
    1: WritingResultV1Schema,
    2: WritingResultV2Schema,
  },
  speaking: {
    1: SpeakingResultV1Schema,
    2: SpeakingResultV2Schema,
  },
  sprint: {
    1: SprintResultV1Schema,
  },
};

export function resolveGradingSchema(
  family: GradingFamily,
  promptVersion?: string,
): AnyGradingZodSchema {
  const major = parseMajorPromptVersion(promptVersion);
  const bucket = GRADING_SCHEMA_REGISTRY[family];
  return bucket[major] ?? bucket[1];
}

export function isWritingResult(result: GradingResult): result is WritingResult {
  return result.kind === 'task1' || result.kind === 'task2';
}

export function isWritingResultV2(result: GradingResult): result is WritingResultV2 {
  return (
    isWritingResult(result) &&
    'ideaPreservingExemplar' in result &&
    parseMajorPromptVersion(result.promptVersion) >= 2
  );
}

export function isSpeakingResult(result: GradingResult): result is SpeakingResult {
  return result.kind === 'speaking';
}

export function isSpeakingResultV2(result: GradingResult): result is SpeakingResultV2 {
  return (
    isSpeakingResult(result) &&
    'cueCardUpgradeHud' in result &&
    parseMajorPromptVersion(result.promptVersion) >= 2
  );
}

export function isSprintResult(result: GradingResult): result is SprintResult {
  return result.kind === 'w2_overview' || result.kind === 'w2_idea' || result.kind === 's2';
}
