import type { ReadingPassage, Span } from '../../../core/content/schemas';
import { evaluateEvidence } from '../../../core/scoring/evidence';
import type { UserItemInput } from '../../../core/storage/repos/userItemRepo';
import type {
  ReverseDistractorChoice,
  ReverseParaphraseOption,
  ReverseReadingItem,
  ReverseReadingItemProgress,
  ReverseReadingSessionState,
} from './types';

function extractKeywords(text: string): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'were', 'been',
    'into', 'about', 'their', 'which', 'when', 'where', 'what', 'complete', 'question',
    'word', 'only', 'passage', 'answer', 'more', 'than', 'choose', 'write',
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w))
    .slice(0, 6);
}

/**
 * Build Reverse Reading items from a passage & normalized item descriptors.
 * Guarantees 3 structured steps (evidence -> paraphrase pair -> distractor reason) even on legacy passages.
 */
export function buildReverseReadingItems(
  passage: Pick<ReadingPassage, 'paragraphs'>,
  rawItems: ReadonlyArray<{
    qid: string;
    number: number;
    prompt: string;
    correctAnswer: string;
    evidence: readonly Span[];
    paraphrasePair?: { questionPhrase: string; passagePhrase: string; noteVi: string };
    distractorReasonVi?: string;
    distractorLabelVi?: string;
  }>,
): ReverseReadingItem[] {
  return rawItems.slice(0, 8).map((item, idx) => {
    const firstEv = item.evidence[0];
    const paraText =
      passage.paragraphs.find((p) => p.label === firstEv?.paragraph)?.text ??
      passage.paragraphs[0]?.text ??
      '';
    const qKw = extractKeywords(item.prompt);
    const evKw = extractKeywords(firstEv?.quote ?? paraText);

    const correctQuestionPhrase =
      item.paraphrasePair?.questionPhrase ||
      qKw.slice(0, 2).join(' ') ||
      item.prompt.slice(0, 32);
    const correctPassagePhrase =
      item.paraphrasePair?.passagePhrase ||
      evKw.slice(0, 2).join(' ') ||
      item.correctAnswer;

    const correctPair: ReverseParaphraseOption = {
      id: `${item.qid}-p-ok`,
      questionPhrase: correctQuestionPhrase,
      passagePhrase: correctPassagePhrase,
      isCorrect: true,
      noteVi:
        item.paraphrasePair?.noteVi ||
        `Cụm đề "${correctQuestionPhrase}" được diễn đạt tương đương bằng "${correctPassagePhrase}" trong bài đọc.`,
    };

    const decoys: ReverseParaphraseOption[] = [
      {
        id: `${item.qid}-p-d1`,
        questionPhrase: correctQuestionPhrase,
        passagePhrase: evKw[evKw.length - 1] && evKw[evKw.length - 1] !== correctPassagePhrase
          ? `opposite of ${evKw[evKw.length - 1]}`
          : 'unrelated background detail',
        isCorrect: false,
        noteVi: 'Chi tiết này không tương đương về mặt nghĩa với vế câu hỏi.',
      },
      {
        id: `${item.qid}-p-d2`,
        questionPhrase: qKw[qKw.length - 1] ? `only ${qKw[qKw.length - 1]}` : 'extreme restriction',
        passagePhrase: 'always without exception',
        isCorrect: false,
        noteVi: 'Bẫy lượng từ tuyệt đối (only / always) làm sai lệch phạm vi câu gốc.',
      },
    ];

    const paraphraseOptions =
      idx % 2 === 0 ? [correctPair, decoys[0], decoys[1]] : [decoys[0], correctPair, decoys[1]];

    const distractorChoices: ReverseDistractorChoice[] = [
      {
        id: `${item.qid}-d-ok`,
        labelVi:
          item.distractorLabelVi ||
          'Phương án nhiễu bóp méo phạm vi / trùng từ khóa nhưng khác ý câu bằng chứng',
        isCorrect: true,
        explanationVi:
          item.distractorReasonVi ||
          'Đáp án đúng bám sát quan hệ ngữ nghĩa trong câu bằng chứng; các phương án nhiễu thường lặp từ khóa bề mặt hoặc đảo ngược mức độ.',
      },
      {
        id: `${item.qid}-d-w1`,
        labelVi: 'Vì câu hỏi nằm ở đoạn đầu nên mọi phương án ở đoạn sau đều sai',
        isCorrect: false,
        explanationVi: 'Vị trí đoạn văn không phải căn cứ loại phương án nhiễu; phải đối chiếu nghĩa trực tiếp.',
      },
      {
        id: `${item.qid}-d-w2`,
        labelVi: 'Vì đáp án đúng luôn dài nhất và chứa nhiều từ học thuật nhất',
        isCorrect: false,
        explanationVi: 'IELTS Reading chấm theo độ khớp ngữ nghĩa, không theo độ dài từ.',
      },
    ];

    return {
      qid: item.qid,
      number: item.number,
      prompt: item.prompt,
      correctAnswer: item.correctAnswer,
      goldEvidence: item.evidence,
      paraphraseOptions,
      distractorChoices:
        idx % 2 === 0
          ? [distractorChoices[0], distractorChoices[1], distractorChoices[2]]
          : [distractorChoices[1], distractorChoices[0], distractorChoices[2]],
    };
  });
}

export function createReverseReadingSession(
  passage: ReverseReadingSessionState['passage'],
  items: readonly ReverseReadingItem[],
): ReverseReadingSessionState {
  const progressByQid: Record<string, ReverseReadingItemProgress> = {};
  for (const it of items) {
    progressByQid[it.qid] = {
      qid: it.qid,
      evidencePassed: false,
      selectedEvidence: null,
      paraphraseOptionId: null,
      paraphraseCorrect: false,
      distractorChoiceId: null,
      distractorCorrect: false,
      savedToParaphrasePool: false,
    };
  }
  return {
    variant: 'reading',
    passage,
    items,
    currentIndex: 0,
    currentStep: 1,
    progressByQid,
    xpAwarded: 0,
    mutatesElo: false,
    completed: items.length === 0,
  };
}

export function getCurrentReverseItem(
  state: ReverseReadingSessionState,
): ReverseReadingItem | null {
  if (state.completed) return null;
  return state.items[state.currentIndex] ?? null;
}

/**
 * Step 1: Verify learner's highlighted evidence span against goldEvidence.
 * Passes when char IoU >= 0.25 OR learner taps the right paragraph when gold offsets are 0..0.
 */
export function submitReverseEvidence(
  state: ReverseReadingSessionState,
  span: Span,
): { state: ReverseReadingSessionState; passed: boolean } {
  const current = getCurrentReverseItem(state);
  if (!current) return { state, passed: false };

  let passed = false;
  if (current.goldEvidence.length === 0) {
    passed = true;
  } else {
    const evalRes = evaluateEvidence([span], current.goldEvidence, { threshold: 0.25, mode: 'char' });
    if (evalRes.passed) {
      passed = true;
    } else {
      // Also allow matching the right paragraph if gold span has exact paragraph match and overlapping quote words
      passed = current.goldEvidence.some((g) => {
        if (g.paragraph !== span.paragraph) return false;
        if (g.end <= g.start) return true;
        const mid = Math.floor((g.start + g.end) / 2);
        return Math.abs((span.start + span.end) / 2 - mid) <= 180;
      });
    }
  }

  const prevProg = state.progressByQid[current.qid];
  const nextState: ReverseReadingSessionState = {
    ...state,
    currentStep: passed ? 2 : 1,
    progressByQid: {
      ...state.progressByQid,
      [current.qid]: {
        ...prevProg,
        selectedEvidence: span,
        evidencePassed: passed,
      },
    },
  };
  return { state: nextState, passed };
}

/** Step 2: Select paraphrase pair (question <-> passage) */
export function submitReverseParaphrase(
  state: ReverseReadingSessionState,
  optionId: string,
): { state: ReverseReadingSessionState; correct: boolean } {
  const current = getCurrentReverseItem(state);
  if (!current) return { state, correct: false };
  const option = current.paraphraseOptions.find((o) => o.id === optionId);
  if (!option) return { state, correct: false };

  const prevProg = state.progressByQid[current.qid];
  const nextState: ReverseReadingSessionState = {
    ...state,
    currentStep: option.isCorrect ? 3 : 2,
    progressByQid: {
      ...state.progressByQid,
      [current.qid]: {
        ...prevProg,
        paraphraseOptionId: optionId,
        paraphraseCorrect: option.isCorrect,
      },
    },
  };
  return { state: nextState, correct: option.isCorrect };
}

/** Step 3: Select why distractor option is wrong */
export function submitReverseDistractor(
  state: ReverseReadingSessionState,
  choiceId: string,
): { state: ReverseReadingSessionState; correct: boolean } {
  const current = getCurrentReverseItem(state);
  if (!current) return { state, correct: false };
  const choice = current.distractorChoices.find((c) => c.id === choiceId);
  if (!choice) return { state, correct: false };

  const prevProg = state.progressByQid[current.qid];
  const nextState: ReverseReadingSessionState = {
    ...state,
    progressByQid: {
      ...state.progressByQid,
      [current.qid]: {
        ...prevProg,
        distractorChoiceId: choiceId,
        distractorCorrect: choice.isCorrect,
      },
    },
  };
  return { state: nextState, correct: choice.isCorrect };
}

export function markReverseParaphraseSaved(
  state: ReverseReadingSessionState,
  qid: string,
): ReverseReadingSessionState {
  const prevProg = state.progressByQid[qid];
  if (!prevProg) return state;
  return {
    ...state,
    progressByQid: {
      ...state.progressByQid,
      [qid]: { ...prevProg, savedToParaphrasePool: true },
    },
  };
}

export function advanceReverseReadingItem(
  state: ReverseReadingSessionState,
): ReverseReadingSessionState {
  if (state.currentIndex + 1 >= state.items.length) {
    return { ...state, completed: true };
  }
  return {
    ...state,
    currentIndex: state.currentIndex + 1,
    currentStep: 1,
  };
}

export function buildReverseParaphraseUserItem(
  item: ReverseReadingItem,
  sourceTag = 'reverse_reading',
): UserItemInput | null {
  const correctPair = item.paraphraseOptions.find((o) => o.isCorrect);
  if (!correctPair) return null;
  const slug = `${item.qid}-${correctPair.questionPhrase}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return {
    id: `para:rev-${slug || item.qid}`,
    kind: 'paraphrase',
    front: correctPair.questionPhrase,
    back: correctPair.passagePhrase,
    noteVi: correctPair.noteVi,
    source: sourceTag,
  };
}
