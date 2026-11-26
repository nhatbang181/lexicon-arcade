import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

import type { VadSummary } from '../../core/speech/vad';
import { db, LexiconV3DB } from '../../core/storage/db';
import {
  S2_REPLAY_432_LIMITS_SEC,
  S2_STEERING_AXES,
  S2_WEEKLY_XP_COOLDOWN_MS,
  buildReplay432RoundMetric,
  compareReplay432Rounds,
  computeLongestFluentRunSec,
  estimateSyllableRateFromRms,
  evaluateContinuousTurn,
  recordS2FluencyAndAwardXp,
  resolveAchievedFluencyTier,
} from './engine';
import { S2MonologueItemSchema, clearS2Cache } from './s2Loader';
import S2ThreeSecondRule from './index';

function makeVadSummary(overrides: Partial<VadSummary> = {}): VadSummary {
  return {
    totalDurationSec: 40,
    activeDurationSec: 38,
    speechDurationSec: 36,
    silenceDurationSec: 4,
    internalSilenceDurationSec: 2,
    silenceRatio: 0.1,
    startLatencySec: 1.4,
    pauseCount: 0,
    midPauseCount: 0,
    longPauseCount: 0,
    pausesOver1s: 0,
    longestPauseSec: 0.4,
    noiseFloorRms: 0.005,
    noiseFloorDbfs: -46,
    thresholdRms: 0.02,
    calibrated: true,
    noisyEnvironment: false,
    segments: [{ type: 'speech', startMs: 1400, endMs: 37400, durationMs: 36000 }],
    internalPauses: [],
    ...overrides,
  };
}

function installAudioMocks() {
  let openAudioContexts = 0;
  let totalAudioContextsCreated = 0;
  let openMediaTracks = 0;
  let totalMediaTracksCreated = 0;

  class MockAudioContext {
    public state: AudioContextState = 'running';
    constructor() {
      openAudioContexts += 1;
      totalAudioContextsCreated += 1;
    }
    createMediaStreamSource() {
      return { connect: vi.fn(), disconnect: vi.fn() };
    }
    createAnalyser() {
      return {
        fftSize: 1024,
        getFloatTimeDomainData: (arr: Float32Array) => {
          arr.fill(0.06);
        },
      };
    }
    close() {
      if (this.state !== 'closed') {
        this.state = 'closed';
        openAudioContexts -= 1;
      }
      return Promise.resolve();
    }
  }

  class MockMediaRecorder {
    public state: 'inactive' | 'recording' | 'paused' = 'inactive';
    public mimeType = 'audio/webm';
    public ondataavailable: ((e: { data: Blob }) => void) | null = null;
    public onstop: (() => void) | null = null;
    public onerror: ((e: unknown) => void) | null = null;
    static isTypeSupported() {
      return true;
    }
    start() {
      this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob(['abc'], { type: 'audio/webm' }) });
      this.onstop?.();
    }
  }

  const getUserMedia = vi.fn(async () => {
    let stopped = false;
    openMediaTracks += 1;
    totalMediaTracksCreated += 1;
    const track = {
      kind: 'audio',
      readyState: 'live',
      stop: () => {
        if (!stopped) {
          stopped = true;
          openMediaTracks -= 1;
        }
      },
    };
    return {
      getTracks: () => [track],
      getAudioTracks: () => [track],
    };
  });

  const origAudioCtx = window.AudioContext;
  const origMediaRec = globalThis.MediaRecorder;
  const origMediaDevices = navigator.mediaDevices;

  (window as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext;
  (globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = MockMediaRecorder;
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });

  return {
    getStats: () => ({
      openAudioContexts,
      totalAudioContextsCreated,
      openMediaTracks,
      totalMediaTracksCreated,
    }),
    restore: () => {
      (window as unknown as { AudioContext: unknown }).AudioContext = origAudioCtx;
      (globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = origMediaRec;
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: origMediaDevices,
      });
    },
  };
}

describe('S2 · 3-Second Rule — Data, Engine, UI & Audio Lifecycle', () => {
  let testDb: LexiconV3DB;

  beforeEach(async () => {
    clearS2Cache();
    testDb = new LexiconV3DB(`s2_test_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    await db.attempts.clear();
    await db.kv.clear();
  });

  afterEach(async () => {
    cleanup();
    await testDb.delete();
  });

  it('1. bundled public/data/speaking/s2_monologue_120.json has 128 valid items matching schema', () => {
    const filePath = path.resolve(process.cwd(), 'public/data/speaking/s2_monologue_120.json');
    expect(fs.existsSync(filePath)).toBe(true);
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown[];
    expect(Array.isArray(raw)).toBe(true);
    expect(raw.length).toBe(128);

    for (const item of raw) {
      const parsed = S2MonologueItemSchema.safeParse(item);
      expect(parsed.success).toBe(true);
    }
  });

  it('2. Continuous Fluency engine: <= 3s fast start, > 1.0s pause breaks, and 30/60/90s bet with partial credit', () => {
    // Pause of 1.5s splits 35s + 65s into longest continuous run of 65s
    const { longestRunSec, pauseMarkers } = computeLongestFluentRunSec([
      { type: 'speech', startMs: 1000, endMs: 36000, durationMs: 35000 },
      { type: 'silence', startMs: 36000, endMs: 37500, durationMs: 1500, position: 'internal' },
      { type: 'speech', startMs: 37500, endMs: 102500, durationMs: 65000 },
    ]);
    expect(longestRunSec).toBe(65);
    expect(pauseMarkers).toHaveLength(1);
    expect(pauseMarkers[0].isBreak).toBe(true);

    // Betting 90s and getting 65s misses 90s mastery but STILL credits 60s tier!
    const missed90 = evaluateContinuousTurn({
      promptId: 'mono:001',
      betTargetSec: 90,
      elapsedSec: 102,
      vadSummary: makeVadSummary({
        startLatencySec: 2.1,
        speechDurationSec: 100,
        pausesOver1s: 1,
        segments: [
          { type: 'speech', startMs: 2100, endMs: 37100, durationMs: 35000 },
          { type: 'silence', startMs: 37100, endMs: 38600, durationMs: 1500, position: 'internal' },
          { type: 'speech', startMs: 38600, endMs: 103600, durationMs: 65000 },
        ],
      }),
    });
    expect(missed90.fastStart).toBe(true);
    expect(missed90.betWon).toBe(false);
    expect(missed90.masteryFluency).toBe(false);
    expect(missed90.achievedTier).toBe(60);

    // Betting 90s and achieving 92s earns Mastery Fluency
    const won90 = evaluateContinuousTurn({
      promptId: 'mono:002',
      betTargetSec: 90,
      elapsedSec: 95,
      vadSummary: makeVadSummary({
        startLatencySec: 1.2,
        speechDurationSec: 92,
        segments: [{ type: 'speech', startMs: 1200, endMs: 93200, durationMs: 92000 }],
      }),
    });
    expect(won90.betWon).toBe(true);
    expect(won90.masteryFluency).toBe(true);
    expect(won90.achievedTier).toBe(90);

    expect(resolveAchievedFluencyTier(29.9)).toBe(0);
    expect(resolveAchievedFluencyTier(30)).toBe(30);
  });

  it('3. 4/3/2 Replay compares 2m -> 1m30s -> 1m columns and detects fluency gain', () => {
    expect(S2_REPLAY_432_LIMITS_SEC).toEqual([120, 90, 60]);
    const r1 = buildReplay432RoundMetric({
      roundIndex: 0,
      elapsedSec: 120,
      vadSummary: makeVadSummary({ speechDurationSec: 78, pausesOver1s: 5 }),
    });
    const r2 = buildReplay432RoundMetric({
      roundIndex: 1,
      elapsedSec: 90,
      vadSummary: makeVadSummary({ speechDurationSec: 70, pausesOver1s: 3 }),
    });
    const r3 = buildReplay432RoundMetric({
      roundIndex: 2,
      elapsedSec: 60,
      vadSummary: makeVadSummary({ speechDurationSec: 54, pausesOver1s: 1 }),
    });

    const cmp = compareReplay432Rounds([r1, r2, r3]);
    expect(cmp.rounds).toHaveLength(3);
    expect(cmp.densityDeltaPct).toBeGreaterThan(0);
    expect(cmp.pauseReduction).toBe(4);
    expect(cmp.improved).toBe(true);

    // Pure RMS syllable peak estimator works offline with 0 ML
    const syntheticTrace = Array.from({ length: 60 }, (_, i) => (i % 6 === 2 ? 0.12 : 0.02));
    expect(estimateSyllableRateFromRms(syntheticTrace, 40)).toBeGreaterThan(0);
  });

  it('4. Mastery XP s2_fluency_record awards 30 XP max once per week (INV-PED-04)', async () => {
    const t0 = 1_750_000_000_000;
    const first = await recordS2FluencyAndAwardXp(45, t0, testDb);
    expect(first.isNewRecord).toBe(true);
    expect(first.xpResult.awardedXp).toBe(30);

    // Breaking record 2 days later updates best sec but awards 0 XP (weekly cap)
    const second = await recordS2FluencyAndAwardXp(65, t0 + 2 * 24 * 60 * 60 * 1000, testDb);
    expect(second.isNewRecord).toBe(true);
    expect(second.blockedByWeeklyCap).toBe(true);
    expect(second.xpResult.awardedXp).toBe(0);

    // Breaking record after > 7 days awards 30 XP again
    const third = await recordS2FluencyAndAwardXp(
      92,
      t0 + S2_WEEKLY_XP_COOLDOWN_MS + 10_000,
      testDb,
    );
    expect(third.isNewRecord).toBe(true);
    expect(third.blockedByWeeklyCap).toBe(false);
    expect(third.xpResult.awardedXp).toBe(30);
  });

  it('5. UI renders all 3 modes: Continuous (bet 30/60/90s), 4/3/2 Replay, and ungraded Commute 60"', async () => {
    const mocks = installAudioMocks();
    try {
      const onExit = vi.fn();
      render(<S2ThreeSecondRule mode="training" level={2} onExit={onExit} />);

      // Wait for setup screen
      await waitFor(() => expect(screen.getByTestId('s2-setup')).toBeTruthy());

      // (a) Select 90s bet & start Continuous Fluency
      fireEvent.click(screen.getByTestId('s2-bet-90'));
      fireEvent.click(screen.getByTestId('s2-start-btn'));
      await waitFor(() => expect(screen.getByTestId('s2-playing')).toBeTruthy());

      fireEvent.click(screen.getByTestId('s2-record-btn'));
      await waitFor(() => expect(screen.getByTestId('s2-stop-btn')).toBeTruthy());
      fireEvent.click(screen.getByTestId('s2-stop-btn'));
      await waitFor(() => expect(screen.getByTestId('s2-turn-result')).toBeTruthy());

      // Switch to (b) 4/3/2 Replay and run 3 rounds
      fireEvent.click(screen.getByText('Đổi chế độ'));
      await waitFor(() => expect(screen.getByTestId('s2-setup')).toBeTruthy());
      fireEvent.click(screen.getByTestId('s2-mode-replay_432'));
      fireEvent.click(screen.getByTestId('s2-start-btn'));

      for (let round = 0; round < 3; round++) {
        await waitFor(() => expect(screen.getByTestId('s2-record-btn')).toBeTruthy());
        fireEvent.click(screen.getByTestId('s2-record-btn'));
        await waitFor(() => expect(screen.getByTestId('s2-stop-btn')).toBeTruthy());
        fireEvent.click(screen.getByTestId('s2-stop-btn'));
        if (round < 2) {
          await waitFor(() => expect(screen.getByTestId('s2-432-next-round-btn')).toBeTruthy());
          fireEvent.click(screen.getByTestId('s2-432-next-round-btn'));
        }
      }
      await waitFor(() => expect(screen.getByTestId('s2-summary-432')).toBeTruthy());
      expect(screen.getByTestId('s2-432-columns')).toBeTruthy();

      // Switch to (c) Commute Monologue 60" — dark single button + PEEL + 4 steering axes, ungraded
      cleanup();
      render(<S2ThreeSecondRule mode="training" level={2} onExit={onExit} />);
      await waitFor(() => expect(screen.getByTestId('s2-setup')).toBeTruthy());
      fireEvent.click(screen.getByTestId('s2-mode-commute'));
      fireEvent.click(screen.getByTestId('s2-start-btn'));
      await waitFor(() => expect(screen.getByTestId('s2-commute-view')).toBeTruthy());
      expect(screen.getByText(/Không chấm điểm/)).toBeTruthy();
      expect(screen.getByTestId('s2-commute-mega-btn')).toBeTruthy();
      expect(screen.getByTestId('s2-commute-scaffolds')).toBeTruthy();
      for (const axis of S2_STEERING_AXES) {
        expect(screen.getByText(axis.labelVi)).toBeTruthy();
      }
    } finally {
      cleanup();
      mocks.restore();
    }
  });

  it('6. G5 Resource Leak Gate: 10 consecutive mount/unmount cycles leak 0 AudioContexts & 0 MediaStream tracks', async () => {
    const mocks = installAudioMocks();
    try {
      for (let cycle = 0; cycle < 10; cycle++) {
        const { unmount } = render(
          <S2ThreeSecondRule mode="training" level={2} onExit={vi.fn()} />,
        );
        await waitFor(() => expect(screen.getByTestId('s2-start-btn')).toBeTruthy());
        fireEvent.click(screen.getByTestId('s2-start-btn'));
        await waitFor(() => expect(screen.getByTestId('s2-record-btn')).toBeTruthy());
        fireEvent.click(screen.getByTestId('s2-record-btn'));
        await waitFor(() => expect(screen.getByTestId('s2-stop-btn')).toBeTruthy());
        // Unmount abruptly mid-recording to verify cleanup closes AudioContext + MediaStream
        unmount();
      }

      const stats = mocks.getStats();
      expect(stats.totalAudioContextsCreated).toBe(10);
      expect(stats.openAudioContexts).toBe(0);
      expect(stats.totalMediaTracksCreated).toBe(10);
      expect(stats.openMediaTracks).toBe(0);
    } finally {
      mocks.restore();
    }
  });
});
