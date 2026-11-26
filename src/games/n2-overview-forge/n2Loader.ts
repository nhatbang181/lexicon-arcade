import { z } from 'zod';
import {
  ChartKindSchema,
  ChartVisualSchema,
  MapsVisualSchema,
  ProcessVisualSchema,
  TableVisualSchema,
  TopicSchema,
} from '../../core/content/schemas';
import { loadContent } from '../../core/content/loaders';

export const N2GroupBucketSchema = z.object({
  label: z.string().min(1),
  items: z.array(z.string().min(1)).min(1),
});

export const N2GroupStrategySchema = z.object({
  id: z.string().min(1),
  strategyVi: z.string().min(1),
  strategyEn: z.string().optional(),
  buckets: z.array(N2GroupBucketSchema).min(2),
});

export const N2KeyFeatureSchema = z.object({
  id: z.string().min(1),
  kind: z.string().optional(),
  textEn: z.string().min(1),
  mustMention: z.boolean().optional(),
});

export const N2DistractorFeatureSchema = z.object({
  id: z.string().min(1),
  textEn: z.string().min(1),
  whyWrongVi: z.string().min(1),
});

export const N2GroundTruthTableSchema = z.object({
  title: z.string().optional(),
  unit: z.string().optional(),
  columns: z.array(z.string()),
  rows: z.array(z.array(z.union([z.string(), z.number()]))),
});

export const N2ForgeItemSchema = z.object({
  id: z.string().min(1),
  kind: ChartKindSchema,
  topic: TopicSchema.or(z.string().min(1)),
  difficulty: z.number().int().min(1).max(10).default(3),
  prompt: z.string().min(1),
  chart: ChartVisualSchema.optional(),
  table: TableVisualSchema.optional(),
  process: ProcessVisualSchema.optional(),
  maps: MapsVisualSchema.optional(),
  groundTruthTable: N2GroundTruthTableSchema.optional(),
  groups: z.array(N2GroupStrategySchema).default([]),
  keyFeatures: z.array(N2KeyFeatureSchema).min(1),
  distractorFeatures: z.array(N2DistractorFeatureSchema).default([]),
  overviewReference: z.string().min(1),
  clozeTemplate: z
    .union([
      z.string(),
      z.object({ template: z.string().optional(), text: z.string().optional() }).transform((o) => o.template ?? o.text ?? ''),
    ])
    .optional(),
  modelBand7: z.string().optional(),
  modelBand8: z.string().min(1),
});
export type N2ForgeItem = z.infer<typeof N2ForgeItemSchema>;

export const N2OverviewForgePackSchema = z.object({
  schemaVersion: z.string().min(1),
  items: z.array(N2ForgeItemSchema).min(1),
});
export type N2OverviewForgePack = z.infer<typeof N2OverviewForgePackSchema>;

export async function loadN2OverviewForge(): Promise<N2ForgeItem[]> {
  const pack = await loadContent('data/writing/n2_overview_forge.json', N2OverviewForgePackSchema);
  return pack.items;
}
