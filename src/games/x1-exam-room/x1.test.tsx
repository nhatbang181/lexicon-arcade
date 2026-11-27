import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LexiconV3DB, db as defaultDb } from '../../core/storage/db';
import { clearContentCache } from '../../core/content/loaders';
import type { ListeningEpisode, ReadingPassage } from '../../core/content/schemas';
import { readBandGateStore } from '../../core/band/bandGate';
import { loadAllExamSets, loadByodExamSets } from './x1Loader';
import {
  X1_ACTIVE_SESSION_KV_KEY,
  X1_WEEKLY_FOCUS_KV_KEY,
  buildWeeklyFocusRecommendation,
  clearActiveExamSession,
  createInitialActiveSession,
  finalizeX1ExamSession,
  gradeListeningEpisodes,
  gradeReadingPassages,
  loadActiveExamSession,
  readWeeklyFocusRecommendation,
  saveActiveExamSession,
  saveWeeklyFocusRecommendation,
} from './engine';
import X1ExamRoom from './index';

let tempDb: LexiconV3DB | null = null;

function makeTempDb(tag: string): LexiconV3DB {
  tempDb = new LexiconV3DB(`x1_test_${tag}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  return tempDb;
}

function makeMockReadingPassage(id: `rp:${string}`, qCount = 4): ReadingPassage {
  const questions = Array.from({ length: qCount }, (_, i) => ({
    qid: `${id}_q${i + 1}`,
    number: i + 1,
    prompt: `Statement ${i + 1} matches paragraph A.`,
    answer: { key: i % 2 === 0 ? 'TRUE' : 'FALSE' },
    evidence: [
      {
        paragraph: 'A',
        start: 0,
        end: 25,
        quote: 'Sample evidence quote.',
      },
    ],
    explanationVi: `Giải thích câu ${i + 1}.`,
  }));

  return {
    id,
    level: 'P1',
    reserved: true,
    title: `Passage ${id}`,
    topic: 'science',
    paragraphs: [
      {
        label: 'A',
        text: 'Sample evidence quote. Researchers confirmed the effect across urban stations in 2024.',
      },
    ],
    wordCount: 15,
    questionGroups: [
      {
        groupId: `${id}_g1`,
        type: 'tfng',
        instructions: 'Write TRUE, FALSE, or NOT GIVEN.',
        questions,
      },
    ],
    provenance: {
      createdBy: 'human',
      source: 'unit-test',
      license: 'MIT',
      qa: { schema: 'pass' },
    },
  };
}

function makeMockListeningEpisode(id: `lep:${string}`): ListeningEpisode {
  return {
    id,
    part: 1,
    reserved: true,
    title: 'Lost Property Report',
    contextEn: 'A caller phones the lost property desk.',
    difficulty: 4,
    speakers: [
      { id: 's1', name: 'Clerk', role: 'Clerk', voice: 'bf_lily', accent: 'uk' },
    ],
    script: [
      { lineId: 'l1', speakerId: 's1', text: 'Surname Maddox, seat 42.', start: 0, end: 4 },
    ],
    audio: {
      path: 'audio/listening/p1_res_001.mp3',
      durationSec: 120,
      sha256: 'abc',
      loudnessLUFS: -16,
    },
    questionGroups: [
      {
        groupId: `${id}_g1`,
        type: 'form_completion',
        instructions: 'Write ONE WORD AND/OR A NUMBER for each answer.',
        wordLimit: { words: 1, allowNumber: true },
        previewSec: 20,
        template: {
          title: 'Report Form',
          rows: [
            { label: 'Surname', blankQid: `${id}_q1` },
            { label: 'Seat', blankQid: `${id}_q2` },
          ],
        },
        questions: [
          {
            qid: `${id}_q1`,
            number: 1,
            prompt: 'Surname',
            answer: { accepted: ['Maddox'] },
            evidence: { lineId: 'l1', start: 0, end: 2 },
            traps: [],
          },
          {
            qid: `${id}_q2`,
            number: 2,
            prompt: 'Seat',
            answer: { accepted: ['42'] },
            evidence: { lineId: 'l1', start: 2, end: 4 },
            traps: [],
          },
        ],
      },
      {
        groupId: `${id}_g2`,
        type: 'mcq_multi',
        instructions: 'Choose TWO letters, A-E.',
        previewSec: 20,
        options: [
          { key: 'A', text: 'Option A' },
          { key: 'B', text: 'Option B' },
          { key: 'C', text: 'Option C' },
          { key: 'D', text: 'Option D' },
          { key: 'E', text: 'Option E' },
        ],
        questions: [
          {
            qid: `${id}_q3`,
            number: 3,
            prompt: 'First choice',
            answer: { accepted: ['A', 'C'], keys: ['A', 'C'] },
            evidence: { lineId: 'l1', start: 0, end: 2 },
            traps: [],
          },
          {
            qid: `${id}_q4`,
            number: 4,
            prompt: 'Second choice',
            answer: { accepted: ['A', 'C'], keys: ['A', 'C'] },
            evidence: { lineId: 'l1', start: 2, end: 4 },
            traps: [],
          },
        ],
      },
    ],
    provenance: {
      createdBy: 'human',
      source: 'unit-test',
      license: 'MIT',
      qa: { schema: 'pass' },
    },
  };
}

afterEach(async () => {
  cleanup();
  clearContentCache();
  vi.restoreAllMocks();
  if (tempDb) {
    await tempDb.delete();
    tempDb = null;
  }
  await defaultDb.kv.delete(X1_ACTIVE_SESSION_KV_KEY);
  await defaultDb.kv.delete(X1_WEEKLY_FOCUS_KV_KEY);
  await defaultDb.shardCache.clear();
});

describe('X1 Exam Room · Loader & BYOD .lexpack', () => {
  it('loads both built-in tests.json and BYOD exam-pack:* from db.shardCache', async () => {
    const db = makeTempDb('loader');
    const goldPassage = makeMockReadingPassage('rp:gold_001', 4);

    await db.shardCache.bulkPut([
      {
        id: 'exam-pack:cambridge19_t1',
        domain: 'lexpack',
        payload: {
          id: 'cambridge19_t1',
          title: 'Cambridge 19 · Test 1 (BYOD)',
          provenanceTier: 'GOLD_CAMBRIDGE',
          reading: [goldPassage],
        },
        updatedAt: Date.now(),
      },
      {
        id: 'vocab-pack:ignored',
        domain: 'lexpack',
        payload: { id: 'ignored', title: 'Not an exam pack' },
        updatedAt: Date.now(),
      },
    ]);

    const byod = await loadByodExamSets(db);
    expect(byod).toHaveLength(1);
    expect(byod[0].id).toBe('cambridge19_t1');
    expect(byod[0].provenanceTier).toBe('GOLD_CAMBRIDGE');

    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'xt:set_001',
          title: 'Đề thi thử 1',
          listening: ['lep:p1_res_001', 'lep:p2_res_001', 'lep:p3_res_001', 'lep:p4_res_001'],
          reading: ['rp:p1_res_001', 'rp:p2_res_001', 'rp:p3_res_001'],
          reserved: true,
        },
      ],
    })) as unknown as typeof fetch;

    const allSets = await loadAllExamSets({
      database: db,
      loadOptions: { fetchImpl: mockFetch, bypassCache: true },
    });

    expect(allSets.map((s) => s.id)).toEqual(['cambridge19_t1', 'xt:set_001']);
    expect(allSets[0].provenanceTier).toBe('GOLD_CAMBRIDGE');
    expect(allSets[1].provenanceTier).toBe('VERIFIED_OPEN');
  });
});

describe('X1 Exam Room · Scoring, Autosave & INV-PED-01 BandGate', () => {
  it('grades Listening completion + shared mcq_multi without double counting', () => {
    const ep = makeMockListeningEpisode('lep:score_001');
    const report = gradeListeningEpisodes([ep], {
      'lep:score_001_q1': 'maddox',
      'lep:score_001_q2': '42',
      // Duplicate "A" across two slots must only award 1 point, not 2
      'lep:score_001_q3': 'A',
      'lep:score_001_q4': 'A',
    });

    expect(report.total).toBe(4);
    expect(report.correct).toBe(3);
    expect(report.rawOutOf40).toBe(30);
    expect(report.passedErrorBudget).toBe(false);
    expect(report.gemsRemaining).toBe(0);
  });

  it('persists and restores x1_active_session continuously without losing answers or highlights', async () => {
    const db = makeTempDb('autosave');
    const session = createInitialActiveSession({
      setId: 'xt:set_001',
      setTitle: 'Đề thi thử 1',
      provenanceTier: 'VERIFIED_OPEN',
      scope: 'reading_only',
      predictedBand: 7.5,
      firstQid: 'rp:p1_res_001_q1',
    });
    session.readingAnswers['rp:p1_res_001_q1'] = 'TRUE';
    session.readingHighlights['rp:p1_res_001'] = {
      A: [{ id: 'h1', start: 0, end: 10, quote: 'Sample', note: 'Keyword' }],
    };

    await saveActiveExamSession(session, db);
    const restored = await loadActiveExamSession(db);
    expect(restored).not.toBeNull();
    expect(restored?.readingAnswers['rp:p1_res_001_q1']).toBe('TRUE');
    expect(restored?.readingHighlights['rp:p1_res_001']?.A[0]?.note).toBe('Keyword');

    await clearActiveExamSession(db);
    expect(await loadActiveExamSession(db)).toBeNull();
  });

  it('enforces INV-PED-01: VERIFIED_OPEN and 2nd GOLD retries never record Band/BandGate, while 2 unseen GOLD first attempts unlock BandGate +500 XP', async () => {
    const db = makeTempDb('inv_ped_01');
    const passage40Open = makeMockReadingPassage('rp:open_001', 40);
    const perfectAnswers = (prefix: string) =>
      Object.fromEntries(
        Array.from({ length: 40 }, (_, i) => [`${prefix}_q${i + 1}`, i % 2 === 0 ? 'TRUE' : 'FALSE']),
      );

    // 1. VERIFIED_OPEN set -> must NOT write bandSnapshots or unlock BandGate
    const openSession = createInitialActiveSession({
      setId: 'xt:set_001',
      setTitle: 'Đề mô phỏng 1',
      provenanceTier: 'VERIFIED_OPEN',
      scope: 'reading_only',
      predictedBand: 6.0, // far from 9.0 -> 0 calibration XP
    });
    openSession.readingAnswers = perfectAnswers('rp:open_001');

    const openReport = await finalizeX1ExamSession({
      session: openSession,
      listeningEpisodes: [],
      readingPassages: [passage40Open],
      database: db,
      now: 1_700_000_000_000,
    });

    expect(openReport.isOfficialGoldRecorded).toBe(false);
    expect(openReport.totalMasteryXpEarned).toBe(0); // 0 regular session XP
    expect(await db.bandSnapshots.count()).toBe(0);
    expect((await readBandGateStore(db)).skills.R.unlockedGates).toEqual([]);

    // 2. First GOLD_CAMBRIDGE unseen set (36/40 = Band 8.0) -> writes 1 bandSnapshot, streak=1/2
    const goldPassage1 = makeMockReadingPassage('rp:gold_t1', 40);
    const goldAns1 = perfectAnswers('rp:gold_t1');
    goldAns1['rp:gold_t1_q1'] = 'NOT GIVEN'; // 39/40
    const goldSess1 = createInitialActiveSession({
      setId: 'gold:cam19_t1',
      setTitle: 'Cambridge 19 · Test 1',
      provenanceTier: 'GOLD_CAMBRIDGE',
      scope: 'reading_only',
      predictedBand: 8.5, // within 0.5 of 9.0 -> +20 calibration XP
    });
    goldSess1.readingAnswers = goldAns1;

    const goldReport1 = await finalizeX1ExamSession({
      session: goldSess1,
      listeningEpisodes: [],
      readingPassages: [goldPassage1],
      database: db,
      now: 1_700_010_000_000,
    });

    expect(goldReport1.isOfficialGoldRecorded).toBe(true);
    expect(goldReport1.calibrationAccurate).toBe(true);
    expect(goldReport1.calibrationXpEarned).toBe(20);
    expect(goldReport1.newlyUnlockedGates).toEqual([]); // needs 2 consecutive
    expect(await db.bandSnapshots.count()).toBe(1);

    // 3. RETRY on the SAME gold:cam19_t1 -> strictly blocked by INV-PED-01!
    const retrySess = createInitialActiveSession({
      setId: 'gold:cam19_t1',
      setTitle: 'Cambridge 19 · Test 1',
      provenanceTier: 'GOLD_CAMBRIDGE',
      scope: 'reading_only',
      predictedBand: 9.0,
    });
    retrySess.readingAnswers = perfectAnswers('rp:gold_t1');

    const retryReport = await finalizeX1ExamSession({
      session: retrySess,
      listeningEpisodes: [],
      readingPassages: [goldPassage1],
      database: db,
      now: 1_700_020_000_000,
    });

    expect(retryReport.isFirstAttempt).toBe(false);
    expect(retryReport.isOfficialGoldRecorded).toBe(false);
    expect(retryReport.newlyUnlockedGates).toEqual([]);
    expect(await db.bandSnapshots.count()).toBe(1); // unchanged!

    // 4. Second DISTINCT unseen GOLD_CAMBRIDGE set -> 2 consecutive passes -> unlocks BandGates +500 XP each!
    const goldPassage2 = makeMockReadingPassage('rp:gold_t2', 40);
    const goldSess2 = createInitialActiveSession({
      setId: 'gold:cam19_t2',
      setTitle: 'Cambridge 19 · Test 2',
      provenanceTier: 'GOLD_CAMBRIDGE',
      scope: 'reading_only',
      predictedBand: 9.0,
    });
    goldSess2.readingAnswers = perfectAnswers('rp:gold_t2');

    const goldReport2 = await finalizeX1ExamSession({
      session: goldSess2,
      listeningEpisodes: [],
      readingPassages: [goldPassage2],
      database: db,
      now: 1_700_030_000_000,
    });

    expect(goldReport2.isOfficialGoldRecorded).toBe(true);
    expect(goldReport2.newlyUnlockedGates.map((g) => g.level)).toEqual([6.5, 7.0, 7.5, 8.0]);
    expect(goldReport2.bandGateXpEarned).toBe(4 * 500);
    expect((await readBandGateStore(db)).skills.R.unlockedGates).toEqual([6.5, 7.0, 7.5, 8.0]);
    expect(await db.bandSnapshots.count()).toBe(2);
  });

  it('writes x1_weekly_focus_recommendation after PostMortem', async () => {
    const db = makeTempDb('weekly_focus');
    const passage = makeMockReadingPassage('rp:pm_001', 4);
    const report = gradeReadingPassages([passage], {
      'rp:pm_001_q1': 'FALSE', // wrong (expected TRUE)
      'rp:pm_001_q2': 'TRUE', // wrong (expected FALSE)
      'rp:pm_001_q3': 'TRUE',
      'rp:pm_001_q4': 'FALSE',
    });

    const examReport = await finalizeX1ExamSession({
      session: {
        ...createInitialActiveSession({
          setId: 'xt:pm_test',
          setTitle: 'Test PM',
          provenanceTier: 'VERIFIED_OPEN',
          scope: 'reading_only',
          predictedBand: 7.0,
        }),
        readingAnswers: {
          'rp:pm_001_q1': 'FALSE',
          'rp:pm_001_q2': 'TRUE',
          'rp:pm_001_q3': 'TRUE',
          'rp:pm_001_q4': 'FALSE',
        },
      },
      listeningEpisodes: [],
      readingPassages: [passage],
      database: db,
    });

    expect(report.correct).toBe(2);
    const rec = buildWeeklyFocusRecommendation({
      report: examReport,
      postMortemTags: {
        'rp:pm_001_q1': 'trapped',
        'rp:pm_001_q2': 'vocab_gap',
      },
    });
    await saveWeeklyFocusRecommendation(rec, db);

    const saved = await readWeeklyFocusRecommendation(db);
    expect(saved).not.toBeNull();
    expect(saved?.skill).toBe('R');
    expect(saved?.topWeakTypes[0]?.qType).toBe('tfng');
    expect(saved?.recommendedModes).toContain('r1');
    expect(saved?.summaryVi).toContain('True / False / Not Given');
  });
});

describe('X1 Exam Room · UI Flow (Ctrl+F lock, E2E copy guard, Autosave, Mandatory PostMortem)', () => {
  it('forces exam mode, avoids forbidden E2E text on lobby, blocks Ctrl+F, autosaves, and requires PostMortem', async () => {
    const mockPassage = makeMockReadingPassage('rp:ui_001', 2);

    await defaultDb.shardCache.put({
      id: 'exam-pack:ui_gold',
      domain: 'lexpack',
      payload: {
        id: 'ui_gold',
        title: 'Gói Chuẩn Vàng UI Test',
        provenanceTier: 'GOLD_CAMBRIDGE',
        reading: [mockPassage],
      },
      updatedAt: Date.now(),
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    } as Response);

    const onExamModeChange = vi.fn();
    const onExit = vi.fn();

    render(<X1ExamRoom mode="exam" level={1} onExit={onExit} onExamModeChange={onExamModeChange} />);

    // 1. Calls onExamModeChange(true) immediately & lobby has ZERO "Band ≈" and ZERO "Luyện"
    expect(onExamModeChange).toHaveBeenCalledWith(true);
    await waitFor(() => {
      expect(screen.getByTestId('x1-set-ui_gold')).toBeTruthy();
    });
    expect(screen.queryByText(/Band ≈/)).toBeNull();
    expect(screen.queryByText(/Luyện/)).toBeNull();

    // 2. Select reading_only scope and enter exam
    fireEvent.click(screen.getByTestId('x1-scope-reading_only'));
    fireEvent.click(screen.getByTestId('x1-start-exam-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('x1-exam-active')).toBeTruthy();
    });

    // 3. Ctrl+F is strictly blocked with polite notice
    const ctrlFEvent = new KeyboardEvent('keydown', {
      key: 'f',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(ctrlFEvent);
    expect(ctrlFEvent.defaultPrevented).toBe(true);
    await waitFor(() => {
      expect(screen.getByTestId('x1-ctrlf-notice')).toBeTruthy();
    });

    // 4. Answer question 1 (intentionally wrong FALSE so PostMortem is triggered) -> autosaves to db.kv
    fireEvent.click(screen.getByTestId('x1-q-rp:ui_001_q1-opt-FALSE'));
    fireEvent.click(screen.getByTestId('x1-q-rp:ui_001_q2-opt-FALSE'));

    await waitFor(async () => {
      const saved = await loadActiveExamSession(defaultDb);
      expect(saved?.readingAnswers['rp:ui_001_q1']).toBe('FALSE');
    });

    // 5. Submit exam -> opens report with mandatory PostMortem
    fireEvent.click(screen.getByTestId('x1-submit-exam-btn'));
    fireEvent.click(screen.getByTestId('x1-confirm-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('x1-report-screen')).toBeTruthy();
    });

    // Exit button MUST stay disabled until PostMortem is completed
    const finishBtn = screen.getByTestId('x1-report-finish-btn') as HTMLButtonElement;
    expect(finishBtn.disabled).toBe(true);

    // Complete mandatory PostMortem
    fireEvent.click(screen.getByTestId('post-mortem-rp:ui_001_q1-trapped'));
    fireEvent.click(screen.getByTestId('post-mortem-save-btn'));

    await waitFor(async () => {
      expect(finishBtn.disabled).toBe(false);
      const rec = await readWeeklyFocusRecommendation(defaultDb);
      expect(rec).not.toBeNull();
      expect(rec?.topWeakTypes[0]?.qType).toBe('tfng');
    });
  });
});
