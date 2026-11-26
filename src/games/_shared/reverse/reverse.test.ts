import { describe, expect, it } from 'vitest';
import { buildFallbackExplanationV2 } from '../ExplanationV2Card';
import { POST_MORTEM_REASONS, summarizePostMortem } from '../PostMortem';
import {
  advanceSafeRedoIndex,
  createSafeRedoState,
  getSafeRedoSummary,
  submitSafeRedoAnswer,
  type SafeRedoItem,
} from '../SafeRedo';
import { buildFallbackSyntacticCards } from '../SyntacticCardList';
import {
  advanceReverseReadingItem,
  buildReverseParaphraseUserItem,
  buildReverseReadingItems,
  createReverseReadingSession,
  getCurrentReverseItem,
  markReverseParaphraseSaved,
  submitReverseDistractor,
  submitReverseEvidence,
  submitReverseParaphrase,
} from './engine';

describe('SafeRedo (INV-PED-01/04)', () => {
  const sampleItems: SafeRedoItem[] = [
    {
      id: 'q1',
      number: 1,
      prompt: 'Choose TRUE or FALSE',
      inputKind: 'choice',
      choices: [
        { key: 'TRUE', label: 'TRUE' },
        { key: 'FALSE', label: 'FALSE' },
      ],
      expectedDisplay: 'FALSE',
      checkAnswer: (raw) => ({ correct: raw === 'FALSE' }),
    },
    {
      id: 'q2',
      number: 2,
      prompt: 'Fill in one word',
      inputKind: 'text',
      expectedDisplay: 'sodium',
      checkAnswer: (raw) => ({ correct: raw.toLowerCase() === 'sodium' }),
    },
  ];

  it('always awards 0 XP and never mutates Elo across all transitions', () => {
    let s = createSafeRedoState(sampleItems);
    expect(s.xpAwarded).toBe(0);
    expect(s.mutatesElo).toBe(false);
    expect(s.completed).toBe(false);

    s = submitSafeRedoAnswer(s, 'q1', 'FALSE');
    expect(s.attempts.q1.correct).toBe(true);
    expect(s.xpAwarded).toBe(0);
    expect(s.mutatesElo).toBe(false);

    s = advanceSafeRedoIndex(s);
    expect(s.currentIndex).toBe(1);

    s = submitSafeRedoAnswer(s, 'q2', 'salt');
    expect(s.attempts.q2.correct).toBe(false);
    expect(s.completed).toBe(true);

    const summary = getSafeRedoSummary(s);
    expect(summary.total).toBe(2);
    expect(summary.answered).toBe(2);
    expect(summary.fixedCount).toBe(1);
    expect(summary.xpAwarded).toBe(0);
    expect(summary.mutatesElo).toBe(false);
  });

  it('ignores blank answers and handles empty lists safely', () => {
    const empty = createSafeRedoState([]);
    expect(empty.completed).toBe(true);

    const s = createSafeRedoState(sampleItems);
    const unchanged = submitSafeRedoAnswer(s, 'q1', '   ');
    expect(Object.keys(unchanged.attempts)).toHaveLength(0);
  });
});

describe('PostMortem (90-second root-cause tagging)', () => {
  it('exposes exactly 5 root-cause labels', () => {
    expect(POST_MORTEM_REASONS).toHaveLength(5);
    expect(POST_MORTEM_REASONS.map((r) => r.id)).toEqual([
      'understood',
      'lucky',
      'trapped',
      'skimmed',
      'vocab_gap',
    ]);
  });

  it('summarizes counts and detects top root cause accurately', () => {
    const summary = summarizePostMortem({
      q1: 'trapped',
      q2: 'vocab_gap',
      q3: 'trapped',
      q4: 'lucky',
    });
    expect(summary.totalTagged).toBe(4);
    expect(summary.counts.trapped).toBe(2);
    expect(summary.counts.vocab_gap).toBe(1);
    expect(summary.counts.lucky).toBe(1);
    expect(summary.topReason).toBe('trapped');
  });

  it('returns null topReason when no items are tagged', () => {
    const summary = summarizePostMortem({});
    expect(summary.totalTagged).toBe(0);
    expect(summary.topReason).toBeNull();
  });
});

describe('Reverse Reading engine (_shared/reverse)', () => {
  const passage = {
    id: 'rp:rev_test',
    title: 'Urban Stormwater',
    level: 'P2' as const,
    wordCount: 200,
    paragraphs: [
      {
        label: 'A',
        text: 'Permeable pavements allow rainwater to filter rapidly through porous concrete layers into an underground stone reservoir.',
      },
      {
        label: 'B',
        text: 'Municipal engineers estimate that maintenance costs remain modest when crews vacuum silt twice a year.',
      },
    ],
  };

  const items = buildReverseReadingItems(passage, [
    {
      qid: 'rev_q1',
      number: 1,
      prompt: 'Rainwater passes quickly into a subterranean basin.',
      correctAnswer: 'TRUE',
      evidence: [
        {
          paragraph: 'A',
          start: 0,
          end: 120,
          quote:
            'Permeable pavements allow rainwater to filter rapidly through porous concrete layers into an underground stone reservoir.',
        },
      ],
      paraphrasePair: {
        questionPhrase: 'subterranean basin',
        passagePhrase: 'underground stone reservoir',
        noteVi: 'Hai cụm đồng nghĩa trực tiếp.',
      },
    },
  ]);

  it('shows correct answer upfront and runs 3 steps (evidence -> paraphrase -> distractor)', () => {
    let s = createReverseReadingSession(passage, items);
    expect(s.xpAwarded).toBe(0);
    expect(s.mutatesElo).toBe(false);
    expect(s.currentStep).toBe(1);

    const cur = getCurrentReverseItem(s);
    expect(cur?.correctAnswer).toBe('TRUE');

    // Wrong paragraph in step 1 stays on step 1
    const wrongEv = submitReverseEvidence(s, {
      paragraph: 'B',
      start: 0,
      end: 50,
      quote: 'Municipal engineers estimate',
    });
    expect(wrongEv.passed).toBe(false);
    expect(wrongEv.state.currentStep).toBe(1);

    // Correct evidence advances to step 2
    const okEv = submitReverseEvidence(s, {
      paragraph: 'A',
      start: 10,
      end: 115,
      quote: 'pavements allow rainwater to filter rapidly',
    });
    expect(okEv.passed).toBe(true);
    expect(okEv.state.currentStep).toBe(2);
    s = okEv.state;

    // Step 2: choose wrong paraphrase stays on step 2, right advances to step 3
    const wrongPara = cur!.paraphraseOptions.find((o) => !o.isCorrect)!;
    const resWrongP = submitReverseParaphrase(s, wrongPara.id);
    expect(resWrongP.correct).toBe(false);
    expect(resWrongP.state.currentStep).toBe(2);

    const rightPara = cur!.paraphraseOptions.find((o) => o.isCorrect)!;
    const resRightP = submitReverseParaphrase(s, rightPara.id);
    expect(resRightP.correct).toBe(true);
    expect(resRightP.state.currentStep).toBe(3);
    s = resRightP.state;

    // Step 3: choose correct distractor explanation
    const rightDist = cur!.distractorChoices.find((c) => c.isCorrect)!;
    const resDist = submitReverseDistractor(s, rightDist.id);
    expect(resDist.correct).toBe(true);
    s = resDist.state;

    // Mark saved to V3 Ao cặp & finish
    s = markReverseParaphraseSaved(s, cur!.qid);
    expect(s.progressByQid[cur!.qid].savedToParaphrasePool).toBe(true);

    s = advanceReverseReadingItem(s);
    expect(s.completed).toBe(true);
  });

  it('builds a valid UserItemInput with kind="paraphrase" for V3 Ao cặp', () => {
    const userItem = buildReverseParaphraseUserItem(items[0], 'r1_reverse');
    expect(userItem).not.toBeNull();
    expect(userItem?.kind).toBe('paraphrase');
    expect(userItem?.front).toBe('subterranean basin');
    expect(userItem?.back).toBe('underground stone reservoir');
    expect(userItem?.source).toBe('r1_reverse');
  });
});

describe('ExplanationV2 & SyntacticCard fallbacks for legacy passages', () => {
  it('extracts paraphrase pair from legacy steps and builds distractor notes', () => {
    const exp = buildFallbackExplanationV2({
      explanationVi: 'Bài chỉ nói một phần chứ không phải tất cả.',
      evidence: [{ paragraph: 'C', start: 5, end: 50, quote: 'Some farmers adopted the method.' }],
      steps: ['Đối chiếu cụm "all growers" ↔ "some farmers" để thấy bẫy lượng từ.'],
      trapType: 'qualifier',
    });
    expect(exp.evidenceSpan.paragraphId).toBe('C');
    expect(exp.paraphrasePair?.questionPhrase).toBe('all growers');
    expect(exp.paraphrasePair?.passagePhrase).toBe('some farmers');
    expect(exp.distractorNotes).toHaveLength(1);
    expect(exp.distractorNotes[0].trapCode).toBe('qualifier');
  });

  it('builds fallback syntactic cards from long complex sentences', () => {
    const cards = buildFallbackSyntacticCards({
      paragraphs: [
        {
          label: 'A',
          text: 'Although early coastal engineers relied heavily on concrete barriers that required frequent expensive repairs, modern planners increasingly favour restored marshes because they absorb wave energy naturally.',
        },
      ],
    });
    expect(cards.length).toBe(1);
    expect(cards[0].paragraphId).toBe('A');
    expect(cards[0].clauseBreakdownVi.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps reverse session completed when initialized with empty items', () => {
    const s = createReverseReadingSession(
      { id: 'rp:empty', title: 'Empty', level: 'P1', wordCount: 50, paragraphs: [{ label: 'A', text: 'Short text.' }] },
      [],
    );
    expect(s.completed).toBe(true);
    expect(getCurrentReverseItem(s)).toBeNull();
    expect(s.xpAwarded).toBe(0);
    expect(s.mutatesElo).toBe(false);
  });
});
