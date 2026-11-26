import type {
  BossRecurrenceItem,
  IdeaPreservingExemplar,
  IssueSeverity,
  TopPriority,
  UpgradeItem,
  WritingCriterionKey,
  WritingIssueCategoryV2,
  WritingIssueSymbolV2,
  WritingIssueV2,
  WritingResultV2,
} from './schemas';

// ---------------------------------------------------------------------------
// 2-Stage Progressive Reveal (D-MAX-04 & INV-PED-03)
// Stage 1: hides `suggestedFix`, `upgrades`, and `ideaPreservingExemplar`
//          until `draft2Submitted === true || emergencyUnlocked === true`.
// ---------------------------------------------------------------------------

export interface Draft2SentenceRevision {
  sentenceRef?: string;
  originalQuote: string;
  draft2Text: string;
}

export interface TwoStageUnlockState {
  draft2Submitted: boolean;
  emergencyUnlocked: boolean;
  draft2CompletedAt?: number;
  emergencyUnlockedAt?: number;
  revisedSentences?: Draft2SentenceRevision[];
}

export function createInitialTwoStageState(): TwoStageUnlockState {
  return {
    draft2Submitted: false,
    emergencyUnlocked: false,
  };
}

/**
 * True when Stage 2 (suggested fixes + Band+1 idea-preserving exemplar) is unlocked.
 */
export function isStage2Unlocked(state: TwoStageUnlockState): boolean {
  return state.draft2Submitted === true || state.emergencyUnlocked === true;
}

/**
 * Per INV-PED-03: pressing "Đang vội · Mở xem giải chi tiết luôn" unlocks Stage 2
 * without awarding Rewrite Mastery XP.
 */
export function shouldAwardRewriteXp(state: TwoStageUnlockState): boolean {
  return state.draft2Submitted === true && !state.emergencyUnlocked;
}

export interface Stage1IssueView {
  criterion: WritingCriterionKey;
  quote: string;
  sentenceRef?: string;
  category: WritingIssueCategoryV2;
  errorCode: string;
  symbol: WritingIssueSymbolV2;
  metalinguisticHintVi: string;
  problemVi: string;
  errorTag: WritingIssueV2['errorTag'];
  severity: IssueSeverity;
  /** `null` when locked in Stage 1; revealed string in Stage 2. */
  suggestedFix: string | null;
  /** `null` when locked in Stage 1; revealed string in Stage 2. */
  fix: string | null;
}

export interface Draft2ComparisonRow {
  criterion: WritingCriterionKey;
  sentenceRef?: string;
  originalQuote: string;
  draft2Text: string | null;
  suggestedFix: string;
  metalinguisticHintVi: string;
  errorCode: string;
}

export interface Stage1CriterionView {
  band: number;
  summaryVi: string;
  evidenceSentences?: string[];
  strengths: WritingResultV2['criteria']['TR_TA']['strengths'];
  issues: Stage1IssueView[];
}

export interface WritingProgressiveView {
  stage: 1 | 2;
  locked: boolean;
  canAwardRewriteXp: boolean;
  attemptId: string;
  kind: WritingResultV2['kind'];
  errorFreeSentenceRate: number | null;
  bossRecurrence: BossRecurrenceItem[];
  topPriorities: TopPriority[];
  criteria: Record<WritingCriterionKey, Stage1CriterionView>;
  /** Top 2–3 priority issues selected for the Draft 2 Safe Redo gate. */
  draft2Targets: Stage1IssueView[];
  /** Hidden (`null`) in Stage 1; revealed in Stage 2. */
  ideaPreservingExemplar: IdeaPreservingExemplar | null;
  /** Empty (`[]`) in Stage 1; revealed in Stage 2. */
  upgrades: UpgradeItem[];
  /** 3-column comparison rows populated once Stage 2 unlocks. */
  comparisonRows: Draft2ComparisonRow[];
}

const SEVERITY_RANK: Record<IssueSeverity, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const CATEGORY_RANK: Record<WritingIssueCategoryV2, number> = {
  grammar_error: 5,
  data_inaccuracy: 4,
  awkward_phrasing: 3,
  cohesion_gap: 2,
  underdeveloped_idea: 1,
};

const WRITING_CRITERION_KEYS: readonly WritingCriterionKey[] = ['TR_TA', 'CC', 'LR', 'GRA'];

/**
 * Pick the top 2–3 most impactful issues for the Draft 2 Safe Redo gate.
 */
export function selectDraft2PriorityIssues(
  result: WritingResultV2,
  maxTargets = 3,
): Array<{ criterion: WritingCriterionKey; issue: WritingIssueV2 }> {
  const all: Array<{ criterion: WritingCriterionKey; issue: WritingIssueV2 }> = [];
  for (const key of WRITING_CRITERION_KEYS) {
    for (const issue of result.criteria[key].issues) {
      all.push({ criterion: key, issue });
    }
  }
  all.sort((a, b) => {
    const sevDiff = SEVERITY_RANK[b.issue.severity] - SEVERITY_RANK[a.issue.severity];
    if (sevDiff !== 0) return sevDiff;
    return CATEGORY_RANK[b.issue.category] - CATEGORY_RANK[a.issue.category];
  });
  return all.slice(0, Math.max(1, maxTargets));
}

/**
 * Build the 2-stage progressive reveal view (`stage1View`):
 * - While locked (`!draft2Submitted && !emergencyUnlocked`): redacts `suggestedFix`, `fix`,
 *   `upgrades`, and `ideaPreservingExemplar`, keeping symbols (`! ~ ↔ ?`) & `metalinguisticHintVi`.
 * - Once unlocked: exposes full solutions, Band+1 exemplar, and 3-column Draft 2 diff rows.
 */
export function stage1View(
  result: WritingResultV2,
  unlockState: TwoStageUnlockState = createInitialTwoStageState(),
  maxDraft2Targets = 3,
): WritingProgressiveView {
  const unlocked = isStage2Unlocked(unlockState);

  const mapIssue = (criterion: WritingCriterionKey, iss: WritingIssueV2): Stage1IssueView => ({
    criterion,
    quote: iss.quote,
    sentenceRef: iss.sentenceRef,
    category: iss.category,
    errorCode: iss.errorCode,
    symbol: iss.symbol,
    metalinguisticHintVi: iss.metalinguisticHintVi,
    problemVi: iss.problemVi,
    errorTag: iss.errorTag,
    severity: iss.severity,
    suggestedFix: unlocked ? iss.suggestedFix : null,
    fix: unlocked ? iss.fix : null,
  });

  const criteria = {} as Record<WritingCriterionKey, Stage1CriterionView>;
  for (const key of WRITING_CRITERION_KEYS) {
    const crit = result.criteria[key];
    criteria[key] = {
      band: crit.band,
      summaryVi: crit.summaryVi,
      evidenceSentences: crit.evidenceSentences,
      strengths: crit.strengths,
      issues: crit.issues.map((iss) => mapIssue(key, iss)),
    };
  }

  const picked = selectDraft2PriorityIssues(result, maxDraft2Targets);
  const draft2Targets = picked.map(({ criterion, issue }) => mapIssue(criterion, issue));

  const revisionLookup = new Map<string, string>();
  for (const rev of unlockState.revisedSentences ?? []) {
    revisionLookup.set(rev.originalQuote.trim().toLowerCase(), rev.draft2Text);
  }

  const comparisonRows: Draft2ComparisonRow[] = unlocked
    ? picked.map(({ criterion, issue }) => ({
        criterion,
        sentenceRef: issue.sentenceRef,
        originalQuote: issue.quote,
        draft2Text: revisionLookup.get(issue.quote.trim().toLowerCase()) ?? null,
        suggestedFix: issue.suggestedFix,
        metalinguisticHintVi: issue.metalinguisticHintVi,
        errorCode: issue.errorCode,
      }))
    : [];

  return {
    stage: unlocked ? 2 : 1,
    locked: !unlocked,
    canAwardRewriteXp: shouldAwardRewriteXp(unlockState),
    attemptId: result.attemptId,
    kind: result.kind,
    errorFreeSentenceRate: result.errorFreeSentenceRate ?? null,
    bossRecurrence: result.bossRecurrence ?? [],
    topPriorities: result.topPriorities,
    criteria,
    draft2Targets,
    ideaPreservingExemplar: unlocked ? result.ideaPreservingExemplar : null,
    upgrades: unlocked ? result.upgrades : [],
    comparisonRows,
  };
}

export const buildStage1WritingView = stage1View;
