import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

import { PRONUNCIATION_PROXY_DISCLAIMER_VI } from '../../core/speech/metrics';
import { db } from '../../core/storage/db';
import {
  N5_HVPT_MASTERY_THRESHOLD_PCT,
  buildSniperSession,
  computeChunkHeatmap,
  evaluateWordProductionProxy,
  isProductionMasteryUnlocked,
  mergeHvptStats,
  parseChunkedMarkedText,
  splitWordIntoSyllables,
} from './engine';
import {
  N5ProsodyBankSchema,
  TEST_FALLBACK_N5_BANK,
  clearN5Cache,
  resolveN5VaultAudioUrl,
  resolveVocabFallbackAudioUrl,
} from './n5Loader';
import N5ProsodyLab from './index';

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
          arr.fill(0.05);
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
      this.ondataavailable?.({ data: new Blob(['xyz'], { type: 'audio/webm' }) });
      this.onstop?.();
    }
  }

  // Mock HTML Audio so audio playback fails fast and falls back without hanging in jsdom
  class MockHtmlAudio {
    public src = '';
    public preload = 'auto';
    public playbackRate = 1;
    private listeners = new Map<string, Set<() => void>>();
    addEventListener(ev: string, cb: () => void) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
      this.listeners.get(ev)!.add(cb);
    }
    removeEventListener(ev: string, cb: () => void) {
      this.listeners.get(ev)?.delete(cb);
    }
    pause() {
      // no-op
    }
    play() {
      return Promise.reject(new Error('offline test audio'));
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
  const origAudio = globalThis.Audio;
  const origMediaDevices = navigator.mediaDevices;

  (window as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext;
  (globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = MockMediaRecorder;
  (globalThis as unknown as { Audio: unknown }).Audio = MockHtmlAudio;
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
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: origMediaDevices,
      });
    },
  };
}

describe('N5 · Prosody Lab — Data, 4 Tracks Engine, UI & Audio Lifecycle', () => {
  beforeEach(async () => {
    clearN5Cache();
    await db.attempts.clear();
    await db.kv.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('1. bundled public/data/speaking/n5_prosody_bank.json has 120 minimalPairs, 560 stressTapWords, 320 shadowingSentences', () => {
    const filePath = path.resolve(process.cwd(), 'public/data/speaking/n5_prosody_bank.json');
    expect(fs.existsSync(filePath)).toBe(true);
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
    const parsed = N5ProsodyBankSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.minimalPairs.length).toBe(120);
    expect(parsed.data.stressTapWords.length).toBe(560);
    expect(parsed.data.shadowingSentences.length).toBe(320);

    // Every single stressTapWord splits into exact syllableCount tiles with valid primaryStressIndex
    for (const w of parsed.data.stressTapWords) {
      const tiles = splitWordIntoSyllables(w.word, w.syllableCount);
      expect(tiles.length).toBe(w.syllableCount);
      expect(w.primaryStressIndex).toBeGreaterThanOrEqual(0);
      expect(w.primaryStressIndex).toBeLessThan(tiles.length);
    }
  });

  it('2. Track 1 HVPT builds multi-accent pairs & gates Track 2 mastery at >= 85%', () => {
    const qs = buildSniperSession(TEST_FALLBACK_N5_BANK.minimalPairs, 4, 0);
    expect(qs).toHaveLength(4);
    expect(new Set(qs.map((q) => q.accent)).size).toBeGreaterThanOrEqual(2);

    const pair = TEST_FALLBACK_N5_BANK.minimalPairs[0];
    let stats = mergeHvptStats({}, [
      { pairId: pair.id, groupId: pair.groupId, correct: true },
      { pairId: pair.id, groupId: pair.groupId, correct: false },
    ]);
    expect(isProductionMasteryUnlocked(stats, pair)).toBe(false);

    // Add 9 correct out of 10 total -> 90% >= 85%
    stats = mergeHvptStats(
      {},
      Array.from({ length: 10 }, (_, i) => ({
        pairId: pair.id,
        groupId: pair.groupId,
        correct: i < 9,
      })),
    );
    expect(N5_HVPT_MASTERY_THRESHOLD_PCT).toBe(85);
    expect(isProductionMasteryUnlocked(stats, pair)).toBe(true);
  });

  it('3. Track 2 Word Production Proxy outputs strictly 3 levels (Đúng/Gần/Chưa), NO 0-100 score, always has NC-SR-12 disclaimer', () => {
    const good = evaluateWordProductionProxy({
      targetWord: 'bed',
      contrastWord: 'bet',
      rmsFrames: [0.02, 0.05, 0.09, 0.08, 0.06, 0.04, 0.035],
      masteryEligible: true,
    });
    expect(good.labelVi).toBe('Đúng');
    expect(good.disclaimerVi).toBe(PRONUNCIATION_PROXY_DISCLAIMER_VI);
    expect(good.explanationVi).not.toMatch(/\d+\s*\/\s*100|\d+%/);

    const near = evaluateWordProductionProxy({
      targetWord: 'bed',
      contrastWord: 'bet',
      rmsFrames: [0.02, 0.08, 0.1, 0.05, 0.02, 0.018],
      masteryEligible: false,
    });
    expect(near.labelVi).toBe('Gần');
    expect(near.masteryEligible).toBe(false);

    const retry = evaluateWordProductionProxy({
      targetWord: 'bed',
      contrastWord: 'bet',
      rmsFrames: [0.001, 0.002],
      masteryEligible: false,
    });
    expect(retry.labelVi).toBe('Chưa');
    expect(retry.disclaimerVi).toBe(PRONUNCIATION_PROXY_DISCLAIMER_VI);

    // Optional ASR hitting contrast word returns Chưa
    const contrastHit = evaluateWordProductionProxy({
      targetWord: 'bed',
      contrastWord: 'bet',
      rmsFrames: [0.05, 0.08, 0.06, 0.05, 0.04, 0.03],
      asrTranscript: 'bet',
      masteryEligible: true,
    });
    expect(contrastHit.labelVi).toBe('Chưa');
  });

  it('4. Track 4 chunk parser, heatmap & smart audio URL resolvers work cleanly', () => {
    const groups = parseChunkedMarkedText(
      'I **WENT** into this **FIELD** / because I **GENUINELY** enjoy **BREAKING** problems.',
    );
    expect(groups).toHaveLength(2);
    expect(groups[0].tokens.some((t) => t.stressed && t.text === 'WENT')).toBe(true);

    const heatmap = computeChunkHeatmap(
      ['Chunk one', 'Chunk two'],
      [0.8, 0.7, 0.2, 0.9, 0.8, 0.1],
      [0.75, 0.65, 0.25, 0.2, 0.1, 0.8],
    );
    expect(heatmap).toHaveLength(2);
    expect(heatmap[0].level).toBe('strong');
    expect(heatmap[1].level).toBe('needs_work');

    expect(resolveN5VaultAudioUrl('audio/n5/mp/bet_uk.m4a')).toBe('/vault/audio/n5/mp/bet_uk.m4a');
    expect(resolveVocabFallbackAudioUrl('Economy', '/')).toBe('/audio/vocab/economy.uk.mp3');
  });

  it('5. UI runs all 4 tracks smoothly: Track 1 Sniper, Track 2 Production (3 levels), Track 3 Stress Tap, Track 4 Shadow', async () => {
    const mocks = installAudioMocks();
    try {
      const onExit = vi.fn();
      render(<N5ProsodyLab mode="training" level={2} onExit={onExit} />);
      await waitFor(() => expect(screen.getByTestId('n5-menu')).toBeTruthy());

      // Track 1: Sniper (0 mic needed)
      fireEvent.click(screen.getByTestId('n5-track-sniper'));
      fireEvent.click(screen.getByTestId('n5-start-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-sniper-view')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-sniper-play-btn'));
      fireEvent.click(screen.getByTestId('n5-sniper-choice-A'));
      await waitFor(() => expect(screen.getByTestId('n5-sniper-feedback')).toBeTruthy());

      // Back to menu -> Track 2: Word Production Proxy
      fireEvent.click(screen.getByText('Đổi Track'));
      await waitFor(() => expect(screen.getByTestId('n5-menu')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-track-production'));
      fireEvent.click(screen.getByTestId('n5-start-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-production-view')).toBeTruthy());
      expect(screen.getByTestId('n5-proxy-disclaimer').textContent).toContain(
        PRONUNCIATION_PROXY_DISCLAIMER_VI,
      );
      fireEvent.click(screen.getByTestId('n5-prod-rec-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-prod-stop-btn')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-prod-stop-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-prod-result')).toBeTruthy());
      const tierText = screen.getByTestId('n5-prod-tier-label').textContent ?? '';
      expect(tierText).toMatch(/Đúng|Gần|Chưa/);
      expect(tierText).not.toMatch(/\/100/);

      // Back to menu -> Track 3: Stress Tap (0 mic needed)
      fireEvent.click(screen.getByText('Đổi Track'));
      await waitFor(() => expect(screen.getByTestId('n5-menu')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-track-stress'));
      fireEvent.click(screen.getByTestId('n5-start-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-stress-view')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-stress-tile-1'));
      await waitFor(() => expect(screen.getByTestId('n5-stress-feedback')).toBeTruthy());

      // Back to menu -> Track 4: Shadow (`/` chunked + 0.8x/1.0x + dual waveform + heatmap)
      fireEvent.click(screen.getByText('Đổi Track'));
      await waitFor(() => expect(screen.getByTestId('n5-menu')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-track-shadow'));
      fireEvent.click(screen.getByTestId('n5-start-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-shadow-view')).toBeTruthy());
      expect(screen.getByTestId('n5-shadow-chunked-text').textContent).toContain('/');
      expect(screen.getByTestId('n5-shadow-waveform')).toBeTruthy();

      fireEvent.click(screen.getByTestId('n5-shadow-speed-0.8'));
      fireEvent.click(screen.getByTestId('n5-shadow-play-btn'));
      fireEvent.click(screen.getByTestId('n5-shadow-start-rep-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-shadow-finish-rep-btn')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-shadow-finish-rep-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-shadow-heatmap')).toBeTruthy());
      expect(screen.getByTestId('n5-shadow-match-pct')).toBeTruthy();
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
          <N5ProsodyLab mode="training" level={2} onExit={vi.fn()} />,
        );
        await waitFor(() => expect(screen.getByTestId('n5-menu')).toBeTruthy());
        // Alternate Track 2 (Production) and Track 4 (Shadow) mic recording and abruptly unmount
        if (cycle % 2 === 0) {
          fireEvent.click(screen.getByTestId('n5-track-production'));
          fireEvent.click(screen.getByTestId('n5-start-btn'));
          await waitFor(() => expect(screen.getByTestId('n5-prod-rec-btn')).toBeTruthy());
          fireEvent.click(screen.getByTestId('n5-prod-rec-btn'));
          await waitFor(() => expect(screen.getByTestId('n5-prod-stop-btn')).toBeTruthy());
        } else {
          fireEvent.click(screen.getByTestId('n5-track-shadow'));
          fireEvent.click(screen.getByTestId('n5-start-btn'));
          await waitFor(() => expect(screen.getByTestId('n5-shadow-start-rep-btn')).toBeTruthy());
          fireEvent.click(screen.getByTestId('n5-shadow-start-rep-btn'));
          await waitFor(() => expect(screen.getByTestId('n5-shadow-finish-rep-btn')).toBeTruthy());
        }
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

  it('7. shows NC-SR-20 privacy warning & clean Vietnamese labels (no HVPT/SpeechRecognition) on Track 2', async () => {
    const mocks = installAudioMocks();
    const origSR = (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = class MockSR {};
    try {
      render(<N5ProsodyLab mode="training" level={2} onExit={vi.fn()} />);
      await waitFor(() => expect(screen.getByTestId('n5-menu')).toBeTruthy());
      fireEvent.click(screen.getByTestId('n5-track-production'));
      fireEvent.click(screen.getByTestId('n5-start-btn'));
      await waitFor(() => expect(screen.getByTestId('n5-production-view')).toBeTruthy());

      const viewText = screen.getByTestId('n5-production-view').textContent ?? '';
      expect(viewText).not.toContain('HVPT');
      expect(viewText).not.toContain('SpeechRecognition');
      expect(viewText).toContain('Nghe phân biệt đa giọng');
      expect(screen.getByTestId('n5-asr-toggle-btn').textContent).toContain(
        'Nhận diện giọng nói của trình duyệt',
      );
      expect(screen.getByTestId('n5-asr-privacy-warning').textContent).toContain(
        'Lưu ý quyền riêng tư',
      );
    } finally {
      cleanup();
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = origSR;
      mocks.restore();
    }
  });
});
