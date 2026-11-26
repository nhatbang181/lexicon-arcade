import { z } from 'zod';
import { loadContent } from '../../core/content/loaders';

export const BossDiagnosticItemSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(1),
  code: z.string().min(1),
  bossFamily: z.enum(['ART', 'TENSE_SVA', 'PREP_COL', 'MORPH', 'SYN_AWK']),
  wrongSentence: z.string().min(1),
  errorSpan: z.string().min(1),
  clueChoices: z.array(z.string().min(1)).min(2),
  fixedSentences: z.array(z.string().min(1)).min(1),
  explainVi: z.string().min(1),
  spawnThreshold: z.number().int().min(1).optional(),
});
export type BossDiagnosticItem = z.infer<typeof BossDiagnosticItemSchema>;

export const BossBaitItemSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  bossFamily: z.enum(['ART', 'TENSE_SVA', 'PREP_COL', 'MORPH', 'SYN_AWK']),
  wrongSentence: z.string().min(1),
  errorSpan: z.string().min(1),
  clueChoices: z.array(z.string().min(1)).default([]),
  fixedSentences: z.array(z.string().min(1)).min(1),
  explainVi: z.string().min(1),
});
export type BossBaitItem = z.infer<typeof BossBaitItemSchema>;

export const N1BossBaitsPackSchema = z.object({
  schemaVersion: z.string().min(1),
  diagnostic15: z.array(BossDiagnosticItemSchema).min(1),
  baits: z.array(BossBaitItemSchema).min(1),
});
export type N1BossBaitsPack = z.infer<typeof N1BossBaitsPackSchema>;

export async function loadN1BossBaits(): Promise<N1BossBaitsPack> {
  return loadContent('data/writing/n1_boss_baits.json', N1BossBaitsPackSchema);
}
