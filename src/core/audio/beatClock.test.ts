import { describe, expect, it } from 'vitest';
import type { BeatGridTrack } from '../../skins/_contract/types';
import {
  BEAT_DRIFT_SNAP_MS,
  BEAT_QUANTIZE_MAX_LATENCY_MS,
  BEAT_STALL_TIMEOUT_MS,
  computeNextEighthDelayMs,
  createBeatClock,
  getSectionEnergy,
} from './beatClock';

const SAMPLE_TRACK: BeatGridTrack = {
  track: 'phonk-1.m4a',
  bpm: 150, // 400ms per beat, 200ms per eighth, beatEighthWindow = 400/8 = 50ms
  offsetSec: 0.1,
  feel: 'full',
  key: 'Cm',
  sections: [
    { fromBeat: 0, energy: 'intro' },
    { fromBeat: 16, energy: 'build' },
    { fromBeat: 32, energy: 'drop' },
    { fromBeat: 64, energy: 'break' },
  ],
};

describe('core/audio/beatClock', () => {
  it('computes beat position from audioCurrentTimeSec, offsetSec, and latencyMs', () => {
    const clock = createBeatClock(SAMPLE_TRACK);
    // effectiveTime = 1.7 - 0.1 - 0 = 1.6s; at 150 BPM (0.4s/beat) -> beat 4.0
    const s1 = clock.sync({ audioCurrentTimeSec: 1.7, nowMs: 1000, paused: false, outputLatencyMs: 0 });
    expect(s1.active).toBe(true);
    expect(s1.stalled).toBe(false);
    expect(s1.beat).toBeCloseTo(4.0, 4);
    expect(s1.beatIndex).toBe(4);
    expect(s1.beatPhase).toBeCloseTo(0, 4);
    expect(s1.beatDurationMs).toBeCloseTo(400, 4);
    expect(s1.beatEighthMs).toBeCloseTo(50, 4);
    expect(s1.energy).toBe('intro');

    // With latencyMs = 40ms -> effectiveTime = 1.7 - 0.1 - 0.04 = 1.56s -> beat 3.9
    const clockWithOffset = createBeatClock(SAMPLE_TRACK, { userOffsetMs: 40 });
    const s2 = clockWithOffset.sync({ audioCurrentTimeSec: 1.7, nowMs: 1000, paused: false });
    expect(s2.beat).toBeCloseTo(3.9, 4);
    expect(s2.beatIndex).toBe(3);
  });

  it('detects drift > 30ms and snaps cleanly, while smoothly tracking small jitter <= 30ms', () => {
    expect(BEAT_DRIFT_SNAP_MS).toBe(30);
    const clock = createBeatClock(SAMPLE_TRACK);

    // Initial sync snaps
    const s0 = clock.sync({ audioCurrentTimeSec: 1.0, nowMs: 1000 });
    expect(s0.snapped).toBe(true);

    // 100ms later: expected 1.1s, actual 1.11s -> drift 10ms <= 30ms -> no snap
    const s1 = clock.sync({ audioCurrentTimeSec: 1.11, nowMs: 1100 });
    expect(s1.snapped).toBe(false);

    // 100ms later: actual jumps by +120ms -> drift > 30ms -> snap!
    const s2 = clock.sync({ audioCurrentTimeSec: 1.35, nowMs: 1200 });
    expect(s2.snapped).toBe(true);
    expect(s2.effectiveTimeSec).toBeCloseTo(1.25, 3); // 1.35 - 0.1 offset
  });

  it('calculates nextEighthDelayMs within beatLen/8 window and disables audio quantize when outputLatencyMs > 80ms', () => {
    expect(BEAT_QUANTIZE_MAX_LATENCY_MS).toBe(80);
    // At 150 BPM: eighth step = 0.2s = 200ms; beatEighthMs = 50ms.
    // offset = 0.1s, outputLatency = 20ms (0.02s).
    // audioTime = 0.29s -> effective = 0.29 - 0.10 - 0.02 = 0.17s -> 30ms until next eighth (0.2s) <= 50ms!
    expect(computeNextEighthDelayMs(SAMPLE_TRACK, 0.29, 20)).toBe(30);

    // If audioTime = 0.22s, effective = 0.10s -> 100ms until next eighth (> 50ms) -> 0 (immediate)
    expect(computeNextEighthDelayMs(SAMPLE_TRACK, 0.22, 20)).toBe(0);

    // If outputLatencyMs > 80ms (Bluetooth) -> 0 (quantize disabled)
    expect(computeNextEighthDelayMs(SAMPLE_TRACK, 0.29, 120)).toBe(0);

    // Via clock instance method
    const clock = createBeatClock(SAMPLE_TRACK);
    clock.sync({ audioCurrentTimeSec: 0.29, nowMs: 1000, outputLatencyMs: 20 });
    expect(clock.nextEighthDelayMs(0.29, 20)).toBe(30);
    expect(clock.nextEighthDelayMs(0.29, 95)).toBe(0);
  });

  it('resolves section energy (intro / build / drop / break) across beat ranges', () => {
    expect(getSectionEnergy(SAMPLE_TRACK.sections, -1)).toBe('intro');
    expect(getSectionEnergy(SAMPLE_TRACK.sections, 0)).toBe('intro');
    expect(getSectionEnergy(SAMPLE_TRACK.sections, 16)).toBe('build');
    expect(getSectionEnergy(SAMPLE_TRACK.sections, 35)).toBe('drop');
    expect(getSectionEnergy(SAMPLE_TRACK.sections, 80)).toBe('break');
    expect(getSectionEnergy(undefined, 10)).toBe('intro');
  });

  it('auto-disables when paused or when audioCurrentTimeSec stalls for > 500ms', () => {
    expect(BEAT_STALL_TIMEOUT_MS).toBe(500);
    const clock = createBeatClock(SAMPLE_TRACK);

    const s0 = clock.sync({ audioCurrentTimeSec: 2.0, nowMs: 1000, paused: false });
    expect(s0.active).toBe(true);

    // Paused -> immediately inactive
    const sPaused = clock.sync({ audioCurrentTimeSec: 2.0, nowMs: 1100, paused: true });
    expect(sPaused.active).toBe(false);
    expect(clock.nextEighthDelayMs(2.0, 20)).toBe(0);

    // Resume and advance -> active again
    const sResume = clock.sync({ audioCurrentTimeSec: 2.1, nowMs: 1200, paused: false });
    expect(sResume.active).toBe(true);

    // CurrentTime frozen for 400ms (<= 500ms) -> still active
    const sStillOk = clock.sync({ audioCurrentTimeSec: 2.1, nowMs: 1600, paused: false });
    expect(sStillOk.active).toBe(true);
    expect(sStillOk.stalled).toBe(false);

    // CurrentTime frozen for 550ms (> 500ms) -> stalled & auto-disabled
    const sStalled = clock.sync({ audioCurrentTimeSec: 2.1, nowMs: 1750, paused: false });
    expect(sStalled.active).toBe(false);
    expect(sStalled.stalled).toBe(true);
    expect(clock.nextEighthDelayMs(2.1, 20)).toBe(0);

    // Once currentTime advances again -> recovers
    const sRecovered = clock.sync({ audioCurrentTimeSec: 2.3, nowMs: 1900, paused: false });
    expect(sRecovered.active).toBe(true);
    expect(sRecovered.stalled).toBe(false);

    // Covers getSnapshot, setUserOffsetMs, and reset
    expect(clock.getSnapshot().active).toBe(true);
    clock.setUserOffsetMs(-50);
    clock.reset();
    expect(clock.getSnapshot().active).toBe(false);
    expect(computeNextEighthDelayMs({ ...SAMPLE_TRACK, bpm: 0 }, 1.0, 0)).toBe(0);
  });
});
