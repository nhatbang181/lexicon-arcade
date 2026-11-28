import type { BeatGridSection, BeatGridTrack } from '../../skins/_contract/types';

/**
 * Đồng hồ phách thuần 100% (INV-SK-02, không DOM / không rAF).
 * Neo vào `audio.currentTime` + `offsetSec` - `latency`, làm mượt theo `nowMs`,
 * snap khi lệch > 30ms, tự tắt khi paused hoặc currentTime đứng yên > 500ms,
 * tắt quantize âm thanh khi outputLatencyMs > 80ms (BA-SK-05).
 */

export type BeatEnergy = BeatGridSection['energy'];

export const BEAT_DRIFT_SNAP_MS = 30;
export const BEAT_QUANTIZE_MAX_LATENCY_MS = 80;
export const BEAT_STALL_TIMEOUT_MS = 500;
const TIME_ADVANCE_EPSILON_SEC = 1e-4;
const SMOOTH_ALPHA = 0.25;

export interface BeatClockOptions {
  /** Bù trễ thủ công của người dùng (-300..+100 ms); ưu tiên hơn outputLatencyMs */
  userOffsetMs?: number;
  driftSnapMs?: number;
  stallTimeoutMs?: number;
}

export interface BeatClockSyncInput {
  audioCurrentTimeSec: number;
  nowMs: number;
  paused?: boolean;
  outputLatencyMs?: number;
}

export interface BeatClockSnapshot {
  active: boolean;
  stalled: boolean;
  snapped: boolean;
  effectiveTimeSec: number;
  beat: number;
  beatIndex: number;
  beatPhase: number;
  beatDurationMs: number;
  /** Cửa sổ quantize 1/8 phách (~47-54ms ở 140-160 BPM) theo 02-KIEN-TRUC §7.1 */
  beatEighthMs: number;
  distanceToNextEighthMs: number;
  nextEighthDelayMs: number;
  energy: BeatEnergy;
}

export interface BeatClock {
  sync(sample: BeatClockSyncInput): BeatClockSnapshot;
  nextEighthDelayMs(nowSec: number, outputLatencyMs?: number): number;
  getSnapshot(): BeatClockSnapshot;
  setUserOffsetMs(offsetMs: number | undefined): void;
  reset(): void;
}

export function getSectionEnergy(sections: readonly BeatGridSection[] | undefined, beat: number): BeatEnergy {
  if (!sections || sections.length === 0 || !Number.isFinite(beat)) {
    return 'intro';
  }
  let energy: BeatEnergy = 'intro';
  let matchedFrom = -Infinity;
  for (const section of sections) {
    if (section.fromBeat <= beat && section.fromBeat >= matchedFrom) {
      matchedFrom = section.fromBeat;
      energy = section.energy;
    }
  }
  return energy;
}

function computeDistanceToNextEighthMs(effectiveTimeSec: number, beatDurationSec: number): number {
  const eighthStepSec = beatDurationSec / 2;
  if (!Number.isFinite(effectiveTimeSec) || !Number.isFinite(eighthStepSec) || eighthStepSec <= 0) {
    return 0;
  }
  const mod = ((effectiveTimeSec % eighthStepSec) + eighthStepSec) % eighthStepSec;
  if (mod < 1e-6) return 0;
  return (eighthStepSec - mod) * 1000;
}

/**
 * Tính độ trễ quantize (ms) tới vạch 1/8 kế tiếp.
 * Trả 0 nếu ngoài cửa sổ `beatDurationMs / 8` hoặc `outputLatencyMs > 80ms` (BA-SK-05).
 */
export function computeNextEighthDelayMs(
  track: BeatGridTrack,
  audioTimeSec: number,
  outputLatencyMs = 0,
  userOffsetMs?: number,
): number {
  if (!Number.isFinite(track.bpm) || track.bpm <= 0 || !Number.isFinite(audioTimeSec)) {
    return 0;
  }
  if (!Number.isFinite(outputLatencyMs) || outputLatencyMs > BEAT_QUANTIZE_MAX_LATENCY_MS) {
    return 0;
  }
  const effectiveLatencyMs =
    typeof userOffsetMs === 'number' && Number.isFinite(userOffsetMs) ? userOffsetMs : outputLatencyMs;
  const effectiveTimeSec = audioTimeSec - track.offsetSec - effectiveLatencyMs / 1000;
  const beatDurationSec = 60 / track.bpm;
  const beatEighthWindowMs = (beatDurationSec * 1000) / 8;
  const distMs = computeDistanceToNextEighthMs(effectiveTimeSec, beatDurationSec);
  if (distMs <= beatEighthWindowMs + 1e-6) {
    return Math.round(distMs);
  }
  return 0;
}

export function createBeatClock(track: BeatGridTrack, options: BeatClockOptions = {}): BeatClock {
  const driftSnapMs = options.driftSnapMs ?? BEAT_DRIFT_SNAP_MS;
  const stallTimeoutMs = options.stallTimeoutMs ?? BEAT_STALL_TIMEOUT_MS;
  let userOffsetMs = options.userOffsetMs;

  const beatDurationSec = track.bpm > 0 ? 60 / track.bpm : 0.5;
  const beatDurationMs = beatDurationSec * 1000;
  const beatEighthMs = beatDurationMs / 8;

  let smoothedAudioSec: number | null = null;
  let lastSampleNowMs: number | null = null;
  let lastRawAudioSec: number | null = null;
  let lastAdvanceNowMs: number | null = null;
  let lastSnapshot: BeatClockSnapshot = {
    active: false,
    stalled: false,
    snapped: false,
    effectiveTimeSec: 0,
    beat: 0,
    beatIndex: 0,
    beatPhase: 0,
    beatDurationMs,
    beatEighthMs,
    distanceToNextEighthMs: 0,
    nextEighthDelayMs: 0,
    energy: getSectionEnergy(track.sections, 0),
  };

  return {
    sync(sample: BeatClockSyncInput): BeatClockSnapshot {
      const paused = sample.paused === true;
      const outputLatencyMs = sample.outputLatencyMs ?? 0;

      if (paused || !Number.isFinite(sample.audioCurrentTimeSec) || !Number.isFinite(sample.nowMs)) {
        smoothedAudioSec = null;
        lastSampleNowMs = null;
        lastRawAudioSec = null;
        lastAdvanceNowMs = null;
        lastSnapshot = {
          ...lastSnapshot,
          active: false,
          stalled: false,
          snapped: false,
          nextEighthDelayMs: 0,
        };
        return lastSnapshot;
      }

      // Kiểm tra đứng yên > 500ms (stall / WebKit audio clock freeze)
      if (
        lastRawAudioSec === null ||
        Math.abs(sample.audioCurrentTimeSec - lastRawAudioSec) > TIME_ADVANCE_EPSILON_SEC
      ) {
        lastRawAudioSec = sample.audioCurrentTimeSec;
        lastAdvanceNowMs = sample.nowMs;
      }

      const stalled = lastAdvanceNowMs !== null && sample.nowMs - lastAdvanceNowMs > stallTimeoutMs;
      if (stalled) {
        smoothedAudioSec = null;
        lastSampleNowMs = sample.nowMs;
        lastSnapshot = {
          ...lastSnapshot,
          active: false,
          stalled: true,
          snapped: false,
          nextEighthDelayMs: 0,
        };
        return lastSnapshot;
      }

      // Làm mượt & snap khi lệch > 30ms
      let snapped = false;
      if (smoothedAudioSec === null || lastSampleNowMs === null) {
        smoothedAudioSec = sample.audioCurrentTimeSec;
        snapped = true;
      } else {
        const dtSec = Math.max(0, (sample.nowMs - lastSampleNowMs) / 1000);
        const predictedSec = smoothedAudioSec + dtSec;
        const driftMs = Math.abs(sample.audioCurrentTimeSec - predictedSec) * 1000;
        if (driftMs > driftSnapMs) {
          smoothedAudioSec = sample.audioCurrentTimeSec;
          snapped = true;
        } else {
          smoothedAudioSec = predictedSec + (sample.audioCurrentTimeSec - predictedSec) * SMOOTH_ALPHA;
        }
      }
      lastSampleNowMs = sample.nowMs;

      const effectiveLatencyMs =
        typeof userOffsetMs === 'number' && Number.isFinite(userOffsetMs) ? userOffsetMs : outputLatencyMs;
      const effectiveTimeSec = smoothedAudioSec - track.offsetSec - effectiveLatencyMs / 1000;
      const rawBeat = effectiveTimeSec / beatDurationSec;
      const nearestBeat = Math.round(rawBeat);
      const beat = Math.abs(rawBeat - nearestBeat) < 1e-9 ? nearestBeat : rawBeat;
      const beatIndex = Math.floor(beat);
      const beatPhase = ((beat % 1) + 1) % 1;
      const distanceToNextEighthMs = computeDistanceToNextEighthMs(effectiveTimeSec, beatDurationSec);
      const nextDelay =
        outputLatencyMs <= BEAT_QUANTIZE_MAX_LATENCY_MS && distanceToNextEighthMs <= beatEighthMs + 1e-6
          ? Math.round(distanceToNextEighthMs)
          : 0;

      lastSnapshot = {
        active: true,
        stalled: false,
        snapped,
        effectiveTimeSec,
        beat,
        beatIndex,
        beatPhase,
        beatDurationMs,
        beatEighthMs,
        distanceToNextEighthMs,
        nextEighthDelayMs: nextDelay,
        energy: getSectionEnergy(track.sections, beat),
      };
      return lastSnapshot;
    },

    nextEighthDelayMs(nowSec: number, outputLatencyMs = 0): number {
      if (!lastSnapshot.active) return 0;
      return computeNextEighthDelayMs(track, nowSec, outputLatencyMs, userOffsetMs);
    },

    getSnapshot(): BeatClockSnapshot {
      return lastSnapshot;
    },

    setUserOffsetMs(offsetMs: number | undefined): void {
      userOffsetMs = offsetMs;
    },

    reset(): void {
      smoothedAudioSec = null;
      lastSampleNowMs = null;
      lastRawAudioSec = null;
      lastAdvanceNowMs = null;
      lastSnapshot = {
        active: false,
        stalled: false,
        snapped: false,
        effectiveTimeSec: 0,
        beat: 0,
        beatIndex: 0,
        beatPhase: 0,
        beatDurationMs,
        beatEighthMs,
        distanceToNextEighthMs: 0,
        nextEighthDelayMs: 0,
        energy: getSectionEnergy(track.sections, 0),
      };
    },
  };
}
