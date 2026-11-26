import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
import { createNewCard } from '../../core/srs/fsrsAdapter';
import { db, LexiconV3DB } from '../../core/storage/db';
import { LexIndexView, type ColumnarLexIndex } from '../../core/storage/shardLoader';
import {
  calculateReadingWpm,
  computeKnownWordCoverage,
  gradeComprehension,
  loadSourceLoops,
  MAX_DIG_LOOKUPS,
  recordN4Encounter,
  recordN4KnownWordsAndAwardXp,
  recordSourceLoopVisit,
} from './engine';
import {
  clearN4ArticleCache,
  loadN4Articles,
  TEST_FALLBACK_N4_ARTICLES,
  type N4Article,
} from './n4Loader';
import N4InputGarden from './index';

function buildMiniLexIndex(words: Array<{ headword: string; cefr: string }>): LexIndexView {
  const raw: ColumnarLexIndex = {
    version: '2.0',
    totalCount: words.length,
    shardSize: 250,
    posLegend: ['n', 'v', 'adj'],
    cefrLegend: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
    tagLegend: ['core'],
    ids: words.map((w) => `vocab:${w.headword}`),
    headwords: words.map((w) => w.headword),
    pos: words.map(() => 0),
    cefr: words.map((w) => Math.max(0, ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(w.cefr))),
    tagsBitmask: words.map(() => 1),
    shardIdx: words.map(() => 0),
  };
  return new LexIndexView(raw);
}

describe('N4 · Vườn Input — Data, Engine & UI', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    clearN4ArticleCache();
    testDb = new LexiconV3DB(`n4_test_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    await db.n4Encounters.clear();
    await db.userItems.clear();
    await db.cards.clear();
    await db.attempts.clear();
    await db.kv.clear();
    await db.shardCache.clear();
  });

  afterEach(async () => {
    cleanup();
    await testDb.delete();
  });

  it('1. bundled public/data/reading/n4_input_garden.json has >= 60 diverse articles and stays < 600 KB', () => {
    const filePath = path.resolve(process.cwd(), 'public/data/reading/n4_input_garden.json');
    expect(fs.existsSync(filePath)).toBe(true);
    const stat = fs.statSync(filePath);
    expect(stat.size).toBeLessThan(600 * 1024);

    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as N4Article[];
    expect(Array.isArray(raw)).toBe(true);
    expect(raw.length).toBeGreaterThanOrEqual(60);

    const topics = new Set(raw.map((a) => a.topic));
    expect(topics.size).toBeGreaterThanOrEqual(6);
    expect(raw[0].paragraphs.length).toBeGreaterThan(0);
    expect(raw[0].comprehensionQuestions.length).toBeGreaterThanOrEqual(3);
  });

  it('2. Known-Word Meter recommends Flow (>= 95%) vs Dig (70-85%) and incorporates lex-idx x cards', () => {
    const flowArticle = TEST_FALLBACK_N4_ARTICLES[0];
    const digArticle = TEST_FALLBACK_N4_ARTICLES[1];

    // Fallback to coverageByBand when lexIndex is absent
    const flowMeter = computeKnownWordCoverage({ article: flowArticle, userBandEstimate: 6.5 });
    expect(flowMeter.source).toBe('band_fallback');
    expect(flowMeter.coveragePct).toBeGreaterThanOrEqual(95);
    expect(flowMeter.recommendedMode).toBe('flow');

    const digMeter = computeKnownWordCoverage({ article: digArticle, userBandEstimate: 6.0 });
    expect(digMeter.coveragePct).toBeLessThan(85);
    expect(digMeter.recommendedMode).toBe('dig');

    // With lexIndex x cards: learning key C1 words raises coverage
    const lexIndex = buildMiniLexIndex([
      { headword: 'chronobiology', cefr: 'C2' },
      { headword: 'endogenous', cefr: 'C2' },
      { headword: 'oscillators', cefr: 'C1' },
      { headword: 'deprived', cefr: 'C1' },
      { headword: 'resilient', cefr: 'C1' },
      { headword: 'transcription', cefr: 'C2' },
    ]);

    const withoutCards = computeKnownWordCoverage({
      article: digArticle,
      lexIndex,
      cards: [],
      userBandEstimate: 6.0,
    });
    expect(withoutCards.source).toBe('lex_idx_cards');

    const learnedCards = [
      'vocab:chronobiology',
      'vocab:endogenous',
      'vocab:oscillators',
      'vocab:deprived',
      'vocab:resilient',
      'vocab:transcription',
    ].map((id) => ({ ...createNewCard(id, 'recog', { unlocked: true }), reps: 4, stability: 15 }));

    const withCards = computeKnownWordCoverage({
      article: digArticle,
      lexIndex,
      cards: learnedCards,
      userBandEstimate: 6.0,
    });
    expect(withCards.source).toBe('lex_idx_cards');
    expect(withCards.coverageRatio).toBeGreaterThan(withoutCards.coverageRatio);
  });

  it('3. Second-encounter capture (db.n4Encounters): 1st = seed only (0 V1 cards), 2nd across any article = FSRS card in V1!', async () => {
    const t0 = Date.UTC(2026, 10, 26, 9, 0, 0);

    // 1st encounter in article A -> seed ONLY, NO card in db.cards or db.userItems
    const first = await recordN4Encounter({
      term: 'resilient',
      meaningVi: 'có khả năng chống chịu tốt',
      exampleEn: 'Planting diverse native species helps neighborhoods remain resilient.',
      passageId: 'garden:test_flow_01',
      nowMs: t0,
      database: testDb,
    });
    expect(first.stage).toBe('seed_planted');
    expect(first.createdCard).toBe(false);
    expect(first.record.count).toBe(1);
    expect(first.record.harvested).toBe(false);
    expect(await testDb.cards.count()).toBe(0);
    expect(await testDb.userItems.count()).toBe(0);

    // 2nd encounter in article B -> automatically crystallizes into V1 FSRS card!
    const second = await recordN4Encounter({
      term: 'Resilient',
      meaningVi: 'bền bỉ, giữ ổn định',
      exampleEn: 'These resilient internal timekeepers maintain oscillations.',
      passageId: 'garden:test_dig_02',
      nowMs: t0 + 3600_000,
      database: testDb,
    });
    expect(second.stage).toBe('crystallized_to_v1');
    expect(second.createdCard).toBe(true);
    expect(second.record.count).toBe(2);
    expect(second.record.harvested).toBe(true);
    expect(second.record.passageIds).toEqual(['garden:test_flow_01', 'garden:test_dig_02']);

    const cards = await testDb.cards.toArray();
    const userItems = await testDb.userItems.toArray();
    expect(cards).toHaveLength(1);
    expect(userItems).toHaveLength(1);
    expect(cards[0].face).toBe('col_gap');
    expect(cards[0].unlocked).toBe(true);
    expect(userItems[0].source).toBe('n4_second_encounter');

    // 3rd encounter -> already_harvested, no duplicate card created
    const third = await recordN4Encounter({
      term: 'resilient',
      meaningVi: 'bền bỉ',
      passageId: 'garden:test_03',
      nowMs: t0 + 7200_000,
      database: testDb,
    });
    expect(third.stage).toBe('already_harvested');
    expect(third.createdCard).toBe(false);
    expect(third.record.count).toBe(3);
    expect(await testDb.cards.count()).toBe(1);
  });

  it('4. Flow WPM + 3 comprehension grading + Source Loop + +500 known words Mastery XP', async () => {
    expect(calculateReadingWpm(200, 60_000)).toBe(200);
    expect(calculateReadingWpm(300, 90_000)).toBe(200);

    const qs = TEST_FALLBACK_N4_ARTICLES[0].comprehensionQuestions;
    const grade = gradeComprehension(qs, { q1: 'A', q2: 'B', q3: 'A' });
    expect(grade.correct).toBe(2);
    expect(grade.total).toBe(3);
    expect(grade.accuracyPct).toBe(67);

    // Source loop tracking in db.kv['n4_source_loops']
    const t0 = Date.UTC(2026, 10, 26, 10, 0, 0);
    const v1 = await recordSourceLoopVisit('open_science_digest', 'garden:test_flow_01', t0, testDb);
    const v2 = await recordSourceLoopVisit('open_science_digest', 'garden:test_dig_02', t0 + 86_400_000, testDb);
    expect(v1.count).toBe(1);
    expect(v2.count).toBe(2);
    const loops = await loadSourceLoops(testDb);
    expect(loops.open_science_digest.articleIds).toHaveLength(2);

    // Known words milestone: +300 words -> 0 XP; +250 more -> crosses 500 -> +50 Mastery XP
    const xp1 = await recordN4KnownWordsAndAwardXp({
      knownWordsInSession: 300,
      nowMs: t0,
      database: testDb,
    });
    expect(xp1.totalAwardedXp).toBe(0);

    const xp2 = await recordN4KnownWordsAndAwardXp({
      knownWordsInSession: 250,
      nowMs: t0,
      database: testDb,
    });
    expect(xp2.milestonesUnlockedNow).toBe(1);
    expect(xp2.totalAwardedXp).toBe(50);
  });

  it('5. loadN4Articles merges extra garden shards cached in db.shardCache', async () => {
    const extraArticle: N4Article = {
      ...TEST_FALLBACK_N4_ARTICLES[0],
      id: 'garden:from_shard_999',
      title: 'Cached Vault Article',
    };
    await testDb.shardCache.put({
      id: 'garden-shard-001',
      domain: 'garden',
      payload: [extraArticle],
      updatedAt: Date.now(),
    });

    const loaded = await loadN4Articles({ database: testDb });
    expect(loaded.some((a) => a.id === 'garden:from_shard_999')).toBe(true);
  });

  it('6. UI Flow session: 4 paper modes, WPM readout & 3 comprehension questions', async () => {
    const onExit = vi.fn();
    render(<N4InputGarden mode="training" level={4} onExit={onExit} />);

    // Wait for library to render
    const flowBtn = await screen.findByTestId('n4-start-flow-garden:test_flow_01');
    fireEvent.click(flowBtn);

    // Verify all 4 paper modes exist and switch cleanly
    await screen.findByTestId('n4-paper-warm_cream');
    expect(screen.getByTestId('n4-paper-white')).toBeTruthy();
    expect(screen.getByTestId('n4-paper-sepia')).toBeTruthy();
    const warmNightBtn = screen.getByTestId('n4-paper-warm_night');
    fireEvent.click(warmNightBtn);
    expect(warmNightBtn.getAttribute('aria-pressed')).toBe('true');

    // Finish reading -> WPM + 3 comprehension questions
    fireEvent.click(screen.getByTestId('n4-flow-finish-read-btn'));
    const wpmEl = await screen.findByTestId('n4-wpm-readout');
    expect(wpmEl.textContent).toContain('WPM');

    fireEvent.click(screen.getByTestId('n4-q-q1-opt-A'));
    fireEvent.click(screen.getByTestId('n4-q-q2-opt-B'));
    fireEvent.click(screen.getByTestId('n4-q-q3-opt-C'));
    fireEvent.click(screen.getByTestId('n4-flow-submit-quiz-btn'));

    const finishBtn = await screen.findByTestId('n4-flow-finish-session-btn');
    fireEvent.click(finishBtn);

    await waitFor(async () => {
      const attempts = await db.attempts.where('gameId').equals('n4').toArray();
      expect(attempts).toHaveLength(1);
    });
  });

  it('7. UI Dig session: <= 5 lookup cap, seed -> second-encounter V1 card crystallization, and 2nd reading pass', async () => {
    const onExit = vi.fn();
    render(<N4InputGarden mode="training" level={4} onExit={onExit} />);

    // Open Dig article 1 and tap seed chip 'resilient' (1st encounter -> seed)
    const digBtn1 = await screen.findByTestId('n4-start-dig-garden:test_flow_01');
    fireEvent.click(digBtn1);

    fireEvent.click(await screen.findByTestId('n4-seed-chip-resilient'));
    await waitFor(() => {
      expect(screen.getByTestId('n4-encounter-status').textContent).toContain('hạt giống');
    });
    expect(await db.cards.count()).toBe(0);

    // Tap 4 more unique words to hit 5/5 budget, then 6th triggers cap notice
    fireEvent.click(screen.getByText('Đã hiểu, đọc tiếp'));
    fireEvent.click(screen.getByTestId('n4-seed-chip-broad canopies'));
    await waitFor(() => {
      expect(screen.getByTestId('n4-dig-budget-pill').textContent).toContain('2/5');
    });
    fireEvent.click(screen.getByText('Đã hiểu, đọc tiếp'));
    fireEvent.click(screen.getByTestId('n4-seed-chip-transpiration'));
    await waitFor(() => {
      expect(screen.getByTestId('n4-dig-budget-pill').textContent).toContain('3/5');
    });
    fireEvent.click(screen.getByText('Đã hiểu, đọc tiếp'));
    fireEvent.click(screen.getByText('skylines'));
    await waitFor(() => {
      expect(screen.getByTestId('n4-dig-budget-pill').textContent).toContain('4/5');
    });
    fireEvent.click(screen.getByText('Đã hiểu, đọc tiếp'));
    fireEvent.click(screen.getByText('asphalt'));
    await waitFor(() => {
      expect(screen.getByTestId('n4-dig-budget-pill').textContent).toContain(
        `${MAX_DIG_LOOKUPS}/${MAX_DIG_LOOKUPS}`,
      );
    });
    fireEvent.click(screen.getByText('Đã hiểu, đọc tiếp'));

    // 6th new word blocked by 5-lookup cap
    fireEvent.click(screen.getByText('sidewalks'));
    await screen.findByTestId('n4-dig-limit-notice');

    // Transition to 2nd reading pass
    fireEvent.click(screen.getByTestId('n4-dig-to-pass2-btn'));
    await screen.findByTestId('n4-dig-pass2');

    // Return to library, open article 2, tap 'resilient' (2nd encounter -> crystallizes V1 card!)
    fireEvent.click(screen.getByText('Về thư viện'));
    const digBtn2 = await screen.findByTestId('n4-start-dig-garden:test_dig_02');
    fireEvent.click(digBtn2);
    fireEvent.click(await screen.findByTestId('n4-seed-chip-resilient'));

    await waitFor(() => {
      expect(screen.getByTestId('n4-encounter-status').textContent).toContain(
        'Kết tinh thành thẻ V1',
      );
    });
    expect(await db.cards.count()).toBe(1);
  });
});
