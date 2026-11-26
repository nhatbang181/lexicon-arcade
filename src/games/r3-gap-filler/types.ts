import type { RichAnswerExplanation } from '../_shared/ExplanationV2Card';
import type { SyntacticSentenceCard } from '../_shared/SyntacticCardList';

export type R3QuestionType =
  | 'summary_completion'
  | 'summary_wordlist'
  | 'note_completion'
  | 'table_completion'
  | 'sentence_completion'
  | 'flowchart_completion'
  | 'diagram_labelling'
  | 'short_answer';

export type R3InputMode = 'free_text' | 'word_bank_letter';

export type R3PosHint = 'noun' | 'verb' | 'adj' | 'number';

export interface R3WordLimit {
  words: number;
  allowNumber: boolean;
}

export interface R3EvidenceSpan {
  paragraphId: string;
  start: number;
  end: number;
  quote: string;
}

export interface R3QuestionV2 {
  qid: string;
  number: number;
  prompt: string;
  r3InputMode: R3InputMode;
  preScanPosHint: R3PosHint;
  answer: {
    key: string;
    acceptedAnswers: string[];
  };
  evidenceSpan: R3EvidenceSpan;
  explanationV2: RichAnswerExplanation;
}

export interface R3Option {
  key: string;
  text: string;
}

export interface R3GroupV2 {
  groupId: string;
  type: R3QuestionType;
  instructions: string;
  wordLimit?: R3WordLimit;
  options?: R3Option[];
  templateText?: string;
  questions: R3QuestionV2[];
}

export interface R3PassageV2 {
  id: string;
  level: 'P1' | 'P2' | 'P3';
  title: string;
  subtitle?: string;
  topic: string;
  wordCount: number;
  paragraphs: Array<{ label: string; text: string }>;
  questionGroups: R3GroupV2[];
  syntacticCards: SyntacticSentenceCard[];
}
