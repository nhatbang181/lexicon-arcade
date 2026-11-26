import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DUEL_POINTS_PARTIAL,
  DUEL_POINTS_PERFECT,
  PrecisionDuelItemSchema,
  REGISTER_POINTS_FULL,
  REGISTER_POINTS_PARTIAL,
  RegisterTripleItemSchema,
  assignRegisterSlot,
  clearRegisterSlot,
  createPrecisionDuelSession,
  createRegisterSliderSession,
  nextDuelRound,
  nextRegisterRound,
  selectDuelReason,
  selectDuelWord,
  submitRegisterRound,
  type PrecisionDuelItem,
  type RegisterTripleItem,
} from './submodesEngine';

const DUELS_PATH = path.resolve(process.cwd(), 'public/data/vocab/v2_precision_duels.json');
const REGISTERS_PATH = path.resolve(process.cwd(), 'public/data/vocab/v2_register_triples.json');

describe('V2 Đợt 4.1A: Precision Duel & Register Slider', () => {
  it('1. validates curated public/data/vocab/v2_precision_duels.json (>= 250 items) and v2_register_triples.json (>= 250 items)', () => {
    const rawDuels = JSON.parse(fs.readFileSync(DUELS_PATH, 'utf8')) as unknown[];
    const rawRegs = JSON.parse(fs.readFileSync(REGISTERS_PATH, 'utf8')) as unknown[];

    expect(rawDuels.length).toBeGreaterThanOrEqual(250);
    expect(rawRegs.length).toBeGreaterThanOrEqual(250);

    for (const d of rawDuels) {
      const parsed = PrecisionDuelItemSchema.parse(d);
      expect(parsed.options).toContain(parsed.correctAnswer);
      expect(parsed.reasonOptions.some((r) => r.id === parsed.correctReasonId)).toBe(true);
    }

    for (const r of rawRegs) {
      const parsed = RegisterTripleItemSchema.parse(r);
      expect(new Set([parsed.informal, parsed.neutral, parsed.academic]).size).toBe(3);
    }
  });

  it('2. Precision Duel enforces 2-step scoring: perfect (word + reason), partial (word only), and wrong', () => {
    const sampleDuels: PrecisionDuelItem[] = [
      {
        id: 'duel:test1',
        category: 'confusable',
        prompt: 'The country experienced rapid ___ growth.',
        fullSentence: 'The country experienced rapid economic growth.',
        options: ['economic', 'economical'],
        correctAnswer: 'economic',
        reasonType: 'nuance',
        reasonOptions: [
          { id: 'r_ok', labelVi: "'economic' nghĩa là thuộc về kinh tế; 'economical' nghĩa là tiết kiệm." },
          { id: 'r_bad', labelVi: 'Hai từ đồng nghĩa hoàn toàn.' },
        ],
        correctReasonId: 'r_ok',
        reasonVi: "'economic' = thuộc về kinh tế; 'economical' = tiết kiệm.",
        cefr: 'B2',
        topic: 'economy',
      },
      {
        id: 'duel:test2',
        category: 'confusable',
        prompt: 'Governments must ___ the impacts of climate change.',
        fullSentence: 'Governments must mitigate the impacts of climate change.',
        options: ['mitigate', 'alleviate'],
        correctAnswer: 'mitigate',
        reasonType: 'collocation',
        reasonOptions: [
          { id: 'r_ok', labelVi: "'mitigate' đi chuẩn với risks/impacts; 'alleviate' dùng cho pain/poverty." },
          { id: 'r_bad', labelVi: 'Vì mitigate là danh từ.' },
        ],
        correctReasonId: 'r_ok',
        reasonVi: 'mitigate impacts / risks.',
        cefr: 'C1',
        topic: 'environment',
      },
      {
        id: 'duel:test3',
        category: 'collocation_precision',
        prompt: 'She prefers ___ literature over modern fiction.',
        fullSentence: 'She prefers classic literature over modern fiction.',
        options: ['classic', 'classical'],
        correctAnswer: 'classic',
        reasonType: 'nuance',
        reasonOptions: [
          { id: 'r_ok', labelVi: "'classic' = kinh điển; 'classical' = cổ điển (âm nhạc/Hy Lạp-La Mã)." },
          { id: 'r_bad', labelVi: 'Chỉ khác chính tả Anh-Mỹ.' },
        ],
        correctReasonId: 'r_ok',
        reasonVi: 'classic vs classical.',
        cefr: 'C1',
        topic: 'culture',
      },
    ];

    let session = createPrecisionDuelSession(sampleDuels, { seed: 'test-duel', count: 3 });
    expect(session.step).toBe('pick_word');

    // Round 1: Perfect (word right + reason right)
    const item0 = session.items[0];
    session = selectDuelWord(session, item0.correctAnswer);
    expect(session.step).toBe('pick_reason');
    session = selectDuelReason(session, item0.correctReasonId);
    expect(session.step).toBe('feedback');
    expect(session.lastResult?.outcome).toBe('perfect');
    expect(session.lastResult?.pointsEarned).toBe(DUEL_POINTS_PERFECT);
    expect(session.combo).toBe(1);

    // Round 2: Partial (word right + reason wrong)
    session = nextDuelRound(session);
    const item1 = session.items[1];
    const wrongReasonId = item1.reasonOptions.find((r) => r.id !== item1.correctReasonId)!.id;
    session = selectDuelWord(session, item1.correctAnswer);
    session = selectDuelReason(session, wrongReasonId);
    expect(session.lastResult?.outcome).toBe('partial');
    expect(session.lastResult?.pointsEarned).toBe(DUEL_POINTS_PARTIAL);

    // Round 3: Wrong word -> 0 points & combo reset -> recap
    session = nextDuelRound(session);
    const item2 = session.items[2];
    const wrongWord = item2.options.find((o) => o !== item2.correctAnswer)!;
    session = selectDuelWord(session, wrongWord);
    session = selectDuelReason(session, item2.correctReasonId);
    expect(session.lastResult?.outcome).toBe('wrong');
    expect(session.lastResult?.pointsEarned).toBe(0);
    expect(session.combo).toBe(0);

    session = nextDuelRound(session);
    expect(session.stage).toBe('recap');
    expect(session.points).toBe(DUEL_POINTS_PERFECT + DUEL_POINTS_PARTIAL);
  });

  it('3. Register Slider assigns, swaps, clears, and scores 3-tier formality triples', () => {
    const triples: RegisterTripleItem[] = [
      {
        id: 'reg:001',
        conceptVi: 'trở nên tệ hơn',
        pos: 'v',
        informal: 'get worse',
        neutral: 'decline',
        academic: 'deteriorate',
        exampleInformal: 'Air quality can get worse.',
        exampleAcademic: 'Urban air quality tends to deteriorate.',
        tipVi: 'Dùng deteriorate trong Writing Task 2.',
        bandGain: '+1.0 LR',
      },
      {
        id: 'reg:002',
        conceptVi: 'làm tệ hơn nữa',
        pos: 'v',
        informal: 'make worse',
        neutral: 'worsen',
        academic: 'exacerbate',
        exampleInformal: 'Fumes make asthma worse.',
        exampleAcademic: 'Emissions exacerbate asthma.',
        tipVi: 'exacerbate = làm trầm trọng thêm.',
        bandGain: '+1.0 LR',
      },
    ];

    let session = createRegisterSliderSession(triples, { seed: 'test-reg', count: 2 });
    const r0 = session.rounds[0];
    // Shuffled should not start in exact informal->neutral->academic order
    expect(
      r0.shuffledPhrases[0] === r0.item.informal &&
        r0.shuffledPhrases[1] === r0.item.neutral &&
        r0.shuffledPhrases[2] === r0.item.academic,
    ).toBe(false);

    // Assign & move phrase cleanly without duplicate
    session = assignRegisterSlot(session, 'academic', r0.item.informal);
    session = assignRegisterSlot(session, 'informal', r0.item.informal);
    expect(session.rounds[0].assigned.academic).toBeNull();
    expect(session.rounds[0].assigned.informal).toBe(r0.item.informal);

    session = clearRegisterSlot(session, 'informal');
    expect(session.rounds[0].assigned.informal).toBeNull();

    // Place all 3 accurately -> full score
    session = assignRegisterSlot(session, 'informal', r0.item.informal);
    session = assignRegisterSlot(session, 'neutral', r0.item.neutral);
    session = assignRegisterSlot(session, 'academic', r0.item.academic);
    session = submitRegisterRound(session);
    expect(session.lastResult?.allCorrect).toBe(true);
    expect(session.lastResult?.pointsEarned).toBe(REGISTER_POINTS_FULL);

    // Round 2: swap neutral & academic (only informal right = 1/3 -> partial)
    session = nextRegisterRound(session);
    const r1 = session.rounds[1];
    session = assignRegisterSlot(session, 'informal', r1.item.informal);
    session = assignRegisterSlot(session, 'neutral', r1.item.academic);
    session = assignRegisterSlot(session, 'academic', r1.item.neutral);
    session = submitRegisterRound(session);
    expect(session.lastResult?.correctSlots).toBe(1);
    expect(session.lastResult?.pointsEarned).toBe(REGISTER_POINTS_PARTIAL);

    session = nextRegisterRound(session);
    expect(session.stage).toBe('recap');
    expect(session.perfectRounds).toBe(1);
  });
});
