import type { ReadingPassage, Span } from '../../../core/content/schemas';
import type { RichAnswerExplanation } from '../ExplanationV2Card';

export type ReverseSkillVariant = 'reading' | 'listening' | 'speaking';

export type ReverseReadingStep = 1 | 2 | 3;

export interface ReverseParaphraseOption {
  id: string;
  questionPhrase: string;
  passagePhrase: string;
  isCorrect: boolean;
  noteVi: string;
}

export interface ReverseDistractorChoice {
  id: string;
  labelVi: string;
  isCorrect: boolean;
  explanationVi: string;
}

export interface ReverseReadingItem {
  qid: string;
  number: number;
  prompt: string;
  /** Shown upfront in Reverse Reading mode! */
  correctAnswer: string;
  goldEvidence: readonly Span[];
  paraphraseOptions: readonly ReverseParaphraseOption[];
  distractorChoices: readonly ReverseDistractorChoice[];
  explanationV2?: RichAnswerExplanation;
}

export interface ReverseReadingItemProgress {
  qid: string;
  evidencePassed: boolean;
  selectedEvidence: Span | null;
  paraphraseOptionId: string | null;
  paraphraseCorrect: boolean;
  distractorChoiceId: string | null;
  distractorCorrect: boolean;
  savedToParaphrasePool: boolean;
}

export interface ReverseReadingSessionState {
  readonly variant: 'reading';
  readonly passage: Omit<
    Pick<
      ReadingPassage,
      'title' | 'subtitle' | 'level' | 'paragraphs' | 'wordCount' | 'glossary'
    >,
    never
  > & { id: string };
  readonly items: readonly ReverseReadingItem[];
  readonly currentIndex: number;
  readonly currentStep: ReverseReadingStep;
  readonly progressByQid: Readonly<Record<string, ReverseReadingItemProgress>>;
  /** INV-PED-01: Reverse learning never alters official Band or Elo and awards 0 session XP */
  readonly xpAwarded: 0;
  readonly mutatesElo: false;
  readonly completed: boolean;
}
