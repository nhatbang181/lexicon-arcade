import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { UserItemRecord } from '../../core/storage/db';
import { MAX_HARVEST_ITEMS, resolveHarvestItemId } from '../_shared/HarvestSheet';
import {
  DailyParaphrasePuzzleSchema,
  buildPairPondDeck,
  scoreDailyPuzzle,
  scoreDailyPuzzleSlot,
  selectDailyPuzzleForDate,
  type DailyParaphrasePuzzle,
} from './dailyPuzzleEngine';

const PUZZLES_PATH = path.resolve(process.cwd(), 'public/data/vocab/v3_daily_puzzles.json');

describe('V3 Đợt 4.1A: Daily Paraphrase Puzzle, Ao Cặp (Pair Pond) & HarvestSheet helpers', () => {
  const puzzles = (JSON.parse(fs.readFileSync(PUZZLES_PATH, 'utf8')) as unknown[]).map((p) =>
    DailyParaphrasePuzzleSchema.parse(p),
  );

  it('1. validates public/data/vocab/v3_daily_puzzles.json (>= 200 puzzles × 3 Band-8 slots)', () => {
    expect(puzzles.length).toBeGreaterThanOrEqual(200);
    for (const p of puzzles) {
      expect(p.slots.length).toBe(3);
      for (const s of p.slots) {
        expect(s.acceptedParaphrases.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('2. selectDailyPuzzleForDate picks deterministically by todayKey and varies across days', () => {
    const a1 = selectDailyPuzzleForDate(puzzles, '2026-11-26');
    const a2 = selectDailyPuzzleForDate(puzzles, '2026-11-26');
    const b = selectDailyPuzzleForDate(puzzles, '2026-11-27');
    expect(a1).not.toBeNull();
    expect(a1?.id).toBe(a2?.id);
    expect(b?.id).not.toBe(a1?.id);
  });

  it('3. scoreDailyPuzzleSlot & scoreDailyPuzzle grade 3 axes locally (meaning, academic, grammar)', () => {
    const puzzle: DailyParaphrasePuzzle = {
      id: 'daily_para:test',
      dayIndex: 0,
      topic: 'writing_style',
      topicLabelVi: 'Văn phong Task 2',
      titleVi: 'Gọt cụm sáo rỗng',
      slots: [
        {
          slotId: 's1',
          promptSentence: "Many essays repeat 'in this day and age' too often.",
          highlightSpan: 'in this day and age',
          band8Ref: 'in contemporary society',
          acceptedParaphrases: ['in contemporary society', 'in modern urban economies'],
          meaningKeywords: ['contemporary', 'society', 'modern', 'decades'],
          informalTraps: ['very much nowadays'],
          expectedPos: 'phrase',
          nuanceVi: 'Tránh sáo rỗng.',
          isCore538: false,
        },
        {
          slotId: 's2',
          promptSentence: 'Modern offices resemble collaborative studios.',
          highlightSpan: 'resemble',
          band8Ref: 'be similar to',
          acceptedParaphrases: ['be similar to', 'closely mirror'],
          meaningKeywords: ['similar', 'mirror', 'resemble'],
          informalTraps: ['really like'],
          expectedPos: 'v',
          nuanceVi: 'Cặp Reading 538.',
          isCore538: true,
        },
        {
          slotId: 's3',
          promptSentence: 'The reforms can mitigate housing pressure.',
          highlightSpan: 'mitigate',
          band8Ref: 'alleviate',
          acceptedParaphrases: ['alleviate', 'lessen', 'reduce'],
          meaningKeywords: ['alleviate', 'lessen', 'reduce', 'mitigate'],
          informalTraps: ['make less bad'],
          expectedPos: 'v',
          nuanceVi: 'Giảm nhẹ áp lực.',
          isCore538: true,
        },
      ],
    };

    // Exact Band 8 accepted -> 3/3 axes pass
    const passRes = scoreDailyPuzzleSlot(puzzle.slots[0], 'in contemporary society');
    expect(passRes.meaning).toBe('pass');
    expect(passRes.academic).toBe('pass');
    expect(passRes.grammar).toBe('pass');
    expect(passRes.passedAxes).toBe(3);

    // Copied original verbatim -> academic fails
    const copyRes = scoreDailyPuzzleSlot(puzzle.slots[0], 'in this day and age');
    expect(copyRes.meaning).toBe('pass');
    expect(copyRes.academic).toBe('fail');

    // Casual/informal trap -> academic fails
    const trapRes = scoreDailyPuzzleSlot(puzzle.slots[0], 'very much nowadays');
    expect(trapRes.academic).toBe('fail');

    // Negation mismatch -> meaning fails
    const negRes = scoreDailyPuzzleSlot(puzzle.slots[2], 'never reduce');
    expect(negRes.meaning).toBe('fail');

    // Duplicate adjacent word -> grammar fails
    const dupRes = scoreDailyPuzzleSlot(puzzle.slots[2], 'reduce reduce');
    expect(dupRes.grammar).toBe('fail');

    // Full 3-slot puzzle summary & spoiler-free share grid
    const summary = scoreDailyPuzzle(
      puzzle,
      ['in contemporary society', 'be similar to', 'alleviate'],
      '2026-11-26',
    );
    expect(summary.totalAxesPassed).toBe(9);
    expect(summary.perfectSlots).toBe(3);
    expect(summary.shareGrid).toContain('9/9');
    expect(summary.shareGrid).not.toContain('contemporary');
  });

  it('4. buildPairPondDeck combines harvested paraphrase userItems first + core_538 highlights without duplicates', () => {
    const harvested: UserItemRecord[] = [
      {
        id: 'para:user_1',
        kind: 'paraphrase',
        front: 'get worse',
        back: 'deteriorate',
        noteVi: 'Thu hoạch từ bài Reading 1.',
        source: 'reading_r1',
        createdAt: 2000,
      },
      {
        id: 'err:ignored_non_para',
        kind: 'error',
        front: 'a advice',
        back: 'advice',
        noteVi: 'Lỗi mạo từ.',
        source: 'w1',
        createdAt: 3000,
      },
    ];

    const deck = buildPairPondDeck(harvested, puzzles, 20);
    expect(deck[0].origin).toBe('harvested');
    expect(deck[0].sourcePhrase).toBe('get worse');
    expect(deck.some((e) => e.id === 'err:ignored_non_para')).toBe(false);
    expect(deck.filter((e) => e.origin === 'core_538').length).toBe(20);
  });

  it('5. HarvestSheet enforces MAX_HARVEST_ITEMS = 5 and builds stable IDs', () => {
    expect(MAX_HARVEST_ITEMS).toBe(5);
    expect(
      resolveHarvestItemId({
        front: 'in this day and age',
        back: 'in contemporary society',
        noteVi: 'Tránh sáo rỗng',
        kind: 'paraphrase',
      }),
    ).toMatch(/^para:user_/);
  });
});
