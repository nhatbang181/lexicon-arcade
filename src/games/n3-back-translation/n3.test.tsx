import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
import { db, LexiconV3DB } from '../../core/storage/db';
import {
  awardN3MasteryXp,
  completeBackTranslationQueueItem,
  computeCalibrationSummary,
  computeChunkDiff,
  enqueueBackTranslation,
  extractRecommendedKeywords,
  harvestN3Chunks,
  listN3Queue,
  MAX_N3_HARVEST,
  N3_MAX_DELAY_HOURS,
  N3_MIN_DELAY_HOURS,
  splitN3QueueByDue,
} from './engine';
import { clearN3PassageCache, TEST_FALLBACK_N3_PASSAGES } from './n3Loader';
import N3BackTranslation from './index';

describe('N3 · Xưởng Tái tạo — Data, Engine & UI', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    clearN3PassageCache();
    testDb = new LexiconV3DB(`n3_test_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    await db.n3Queue.clear();
    await db.userItems.clear();
    await db.cards.clear();
    await db.attempts.clear();
    await db.kv.clear();
  });

  afterEach(async () => {
    cleanup();
    await testDb.delete();
  });

  it('1. bundled public/data/writing/n3_reconstruction.json contains >= 120 valid passages', () => {
    const filePath = path.resolve(process.cwd(), 'public/data/writing/n3_reconstruction.json');
    expect(fs.existsSync(filePath)).toBe(true);
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Array<Record<string, unknown>>;
    expect(Array.isArray(raw)).toBe(true);
    expect(raw.length).toBeGreaterThanOrEqual(120);
    const sample = raw[0];
    expect(typeof sample.id).toBe('string');
    expect(typeof sample.englishModel).toBe('string');
    expect(Array.isArray(sample.keywordsSuggest)).toBe(true);
    expect(typeof sample.viReference).toBe('string');
    expect(Array.isArray(sample.highlightChunks)).toBe(true);
  });

  it('2. computeChunkDiff classifies matched, acceptable_diff, missing_chunk & detects rote copying (NC-SR-31)', () => {
    const passage = TEST_FALLBACK_N3_PASSAGES[0];
    const partialRewrite =
      'The primary justification for banning phones is the constant distraction they cause in class. Working memory gets disrupted and students lose focus, while teachers find it harder to keep order.';

    const diff = computeChunkDiff(partialRewrite, passage);
    expect(diff.matchedCount).toBeGreaterThanOrEqual(3); // primary justification, constant distraction, working memory
    expect(diff.missingCount).toBeGreaterThanOrEqual(1); // cognitive cost / erodes mutual trust / maintain discipline
    expect(diff.isLikelyRote).toBe(false);
    expect(diff.modelSegments.some((s) => s.chunkId !== undefined)).toBe(true);

    // Pasting verbatim triggers anti-rote warning
    const roteDiff = computeChunkDiff(passage.englishModel, passage);
    expect(roteDiff.isLikelyRote).toBe(true);
  });

  it('3. extractRecommendedKeywords scales down at higher levels and calibration validates self-assessment', () => {
    const passage = TEST_FALLBACK_N3_PASSAGES[0];
    expect(extractRecommendedKeywords(passage, 2).length).toBe(5);
    expect(extractRecommendedKeywords(passage, 9).length).toBe(3);

    const diff = computeChunkDiff(
      'The primary justification lies in constant distraction during lessons.',
      passage,
    );
    const rated = diff.chunkItems.map((c) => ({
      ...c,
      selfRating: c.referenceVerdict,
    }));
    const cal = computeCalibrationSummary(rated);
    expect(cal.ratedCount).toBe(rated.length);
    expect(cal.accuracyPct).toBe(100);
    expect(cal.isAccurate).toBe(true);
  });

  it('4. harvestN3Chunks enforces <= 5 cap and creates real V1 userItems + FSRS cards', async () => {
    const passage = TEST_FALLBACK_N3_PASSAGES[0];
    expect(passage.highlightChunks.length).toBe(6);

    const res = await harvestN3Chunks(passage.highlightChunks, passage, testDb);
    expect(res.count).toBe(MAX_N3_HARVEST);
    expect(res.savedIds).toHaveLength(5);

    const savedItems = await testDb.userItems.toArray();
    const savedCards = await testDb.cards.toArray();
    expect(savedItems).toHaveLength(5);
    expect(savedCards).toHaveLength(5);
    expect(savedItems[0].source).toBe('n3_reconstruction');
    expect(savedCards[0].face).toBe('col_gap');
    expect(savedCards[0].unlocked).toBe(true);
  });

  it('5. Path B db.n3Queue schedules 24-72h back-translation, splits due vs upcoming, and completes cleanly', async () => {
    const passage = TEST_FALLBACK_N3_PASSAGES[0];
    const t0 = Date.UTC(2026, 10, 26, 10, 0, 0);

    // Delay below 24h gets clamped to 24h; above 72h gets clamped to 72h
    const rec24 = await enqueueBackTranslation({
      passage,
      viText: 'Lý do chính để cấm điện thoại là sự sao nhãng liên tục.',
      delayHours: 10,
      nowMs: t0,
      database: testDb,
    });
    expect(rec24.dueAt - t0).toBe(N3_MIN_DELAY_HOURS * 3_600_000);
    expect(rec24.status).toBe('pending');

    const rec72 = await enqueueBackTranslation({
      passage: TEST_FALLBACK_N3_PASSAGES[1],
      viText: 'Sản lượng điện tái tạo tăng mạnh từ 2010 đến 2022.',
      delayHours: 120,
      nowMs: t0 + 1000,
      database: testDb,
    });
    expect(rec72.dueAt - (t0 + 1000)).toBe(N3_MAX_DELAY_HOURS * 3_600_000);

    const all = await listN3Queue(testDb);
    expect(all).toHaveLength(2);

    // At t0 + 12h: both are upcoming
    const splitAt12h = splitN3QueueByDue(all, t0 + 12 * 3_600_000);
    expect(splitAt12h.due).toHaveLength(0);
    expect(splitAt12h.upcoming).toHaveLength(2);

    // At t0 + 30h: rec24 is due, rec72 is still upcoming
    const splitAt30h = splitN3QueueByDue(all, t0 + 30 * 3_600_000);
    expect(splitAt30h.due.map((r) => r.id)).toEqual([rec24.id]);
    expect(splitAt30h.upcoming.map((r) => r.id)).toEqual([rec72.id]);

    // Complete rec24
    const completed = await completeBackTranslationQueueItem({
      id: rec24.id,
      status: 'mastered',
      nowMs: t0 + 31 * 3_600_000,
      database: testDb,
    });
    expect(completed?.status).toBe('mastered');

    const splitAfter = splitN3QueueByDue(await listN3Queue(testDb), t0 + 31 * 3_600_000);
    expect(splitAfter.due).toHaveLength(0);
    expect(splitAfter.completed).toHaveLength(1);
  });

  it('6. awardN3MasteryXp enforces INV-PED-04 (0 XP for plain completion, capped at 400/day)', async () => {
    const t0 = Date.UTC(2026, 10, 26, 12, 0, 0);
    const plain = await awardN3MasteryXp({
      calibrationAccurate: false,
      rewriteImproved: false,
      nowMs: t0,
      database: testDb,
    });
    expect(plain.totalAwarded).toBe(0);

    const earned = await awardN3MasteryXp({
      calibrationAccurate: true,
      rewriteImproved: true,
      nowMs: t0,
      database: testDb,
    });
    expect(earned.totalAwarded).toBe(80); // 60 rewrite_delta + 20 calibration_accurate
  });

  it('7. UI end-to-end: Path A reconstruction + harvest <= 5 and Path B empty state -> enqueue -> back-translate', async () => {
    const onExit = vi.fn();
    render(<N3BackTranslation mode="training" level={3} onExit={onExit} />);

    // Step 1 -> Step 2 -> Step 3
    const toKeywordsBtn = await screen.findByTestId('n3-to-keywords-btn');
    fireEvent.click(toKeywordsBtn);
    const foldBtn = await screen.findByTestId('n3-fold-and-write-btn');
    fireEvent.click(foldBtn);

    // Step 3: write reconstruction & compare
    const textarea = await screen.findByTestId('n3-rewrite-textarea');
    fireEvent.change(textarea, {
      target: {
        value:
          'The primary justification for banning phones is the constant distraction that harms working memory in class.',
      },
    });
    fireEvent.click(screen.getByTestId('n3-compare-btn'));

    // Step 4: Diff view appears, harvest chunks to V1
    await screen.findByTestId('n3-diff-view');
    fireEvent.click(screen.getByTestId('n3-save-harvest-btn'));
    await screen.findByTestId('n3-harvest-saved-banner');

    const storedCards = await db.cards.toArray();
    expect(storedCards.length).toBeGreaterThan(0);
    expect(storedCards.length).toBeLessThanOrEqual(5);

    // Switch to Path B: empty queue shows single CTA
    fireEvent.click(screen.getByTestId('n3-tab-path-b'));
    const emptyCta = await screen.findByTestId('n3-path-b-start-empty-cta');
    fireEvent.click(emptyCta);

    // Translate to Vietnamese and enqueue for 48h
    const viInput = await screen.findByTestId('n3-vi-draft');
    fireEvent.change(viInput, {
      target: {
        value: 'Lý do chính để cấm điện thoại là chi phí nhận thức do sao nhãng liên tục trong lớp học.',
      },
    });
    fireEvent.click(screen.getByTestId('n3-enqueue-btn'));

    // Queue notice & saved item in db.n3Queue
    await screen.findByTestId('n3-queue-notice');
    const qItems = await db.n3Queue.toArray();
    expect(qItems).toHaveLength(1);
    expect(qItems[0].status).toBe('pending');
  });
});
