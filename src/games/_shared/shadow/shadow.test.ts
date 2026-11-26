import { describe, expect, it } from 'vitest';
import {
  SHADOW_PRESETS,
  advanceShadowRep,
  beginModelListen,
  beginShadowRep,
  completeShadowRep,
  computeRhythmMatch,
  createShadowSession,
  extractRmsEnvelope,
  finishModelListen,
  setShadowInputMode,
  setShadowRate,
  splitIntoProsodyChunks,
  synthesizeModelEnvelopeFromText,
} from './ShadowEngine';

function makePulseSamples(pattern: readonly number[], samplesPerBin = 160): Float32Array {
  const out = new Float32Array(pattern.length * samplesPerBin);
  for (let b = 0; b < pattern.length; b++) {
    const amp = pattern[b];
    for (let i = 0; i < samplesPerBin; i++) {
      out[b * samplesPerBin + i] = amp * Math.sin((i / samplesPerBin) * Math.PI * 8);
    }
  }
  return out;
}

describe('Shared ShadowEngine (L2 / N5 / S1)', () => {
  it('exposes all 3 presets with distinct configurations', () => {
    expect(SHADOW_PRESETS['l2-bottom-up'].targetReps).toBe(2);
    expect(SHADOW_PRESETS['n5-chunked'].showChunks).toBe(true);
    expect(SHADOW_PRESETS['s1-retell'].retellAfterShadow).toBe(true);
  });

  it('splits long sentences into natural prosody chunks for n5-chunked and s1-retell', () => {
    const chunks = splitIntoProsodyChunks(
      'Although the weather changed quickly, students still completed the survey before sunset.',
    );
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.join(' ')).toContain('weather changed quickly');
  });

  it('extracts normalized RMS envelope from PCM buffers and synthesizes fallback text envelope', () => {
    const pcm = makePulseSamples([0, 0.8, 0.4, 0, 1.0, 0.2, 0, 0.6]);
    const env = extractRmsEnvelope(pcm, 8);
    expect(env).toHaveLength(8);
    expect(Math.max(...env)).toBeCloseTo(1, 2);
    expect(env[0]).toBe(0);
    expect(env[4]).toBeCloseTo(1, 2);

    const textEnv = synthesizeModelEnvelopeFromText('The library opens at nine every morning.', 24);
    expect(textEnv).toHaveLength(24);
    expect(Math.max(...textEnv)).toBeCloseTo(1, 2);
  });

  it('computes high rhythm match for identical/slightly-shifted envelopes and low match for silence', () => {
    const model = [0.1, 0.9, 0.8, 0.2, 0.1, 0.95, 0.7, 0.15, 0.1, 0.85, 0.6, 0.1];
    // Shifted by +1 bin (natural shadowing delay)
    const shifted = [0.08, 0.1, 0.88, 0.78, 0.22, 0.12, 0.92, 0.68, 0.18, 0.1, 0.84, 0.58];

    const matched = computeRhythmMatch(model, shifted, 4.0, 4.1);
    expect(matched.rhythmMatchPct).toBeGreaterThanOrEqual(85);
    expect(matched.pacingStatus).toBe('steady');
    expect(matched.bestLagBins).toBe(1);

    const silent = new Array<number>(12).fill(0);
    const silentRes = computeRhythmMatch(model, silent, 4.0, 4.0);
    expect(silentRes.rhythmMatchPct).toBe(0);
    expect(silentRes.feedbackVi).toContain('không cần mic');

    const tooFast = computeRhythmMatch(model, model, 5.0, 2.5);
    expect(tooFast.pacingStatus).toBe('too_fast');
  });

  it('completes a full 2-rep guided no-mic L2 shadow session cleanly without requiring microphone', () => {
    let s = createShadowSession({
      preset: 'l2-bottom-up',
      referenceText: 'Students applied for the past reports.',
      audioUrl: 'audio/dictation/dict_0001.mp3',
    });
    expect(s.inputMode).toBe('guided_no_mic');
    expect(s.completedReps).toBe(0);

    s = setShadowRate(s, 0.85);
    expect(s.rate).toBe(0.85);

    s = beginModelListen(s);
    expect(s.phase).toBe('listening_model');
    expect(s.modelListens).toBe(1);

    s = finishModelListen(s);
    expect(s.phase).toBe('ready_to_shadow');

    // Rep 1 (no mic)
    s = beginShadowRep(s);
    s = completeShadowRep(s);
    expect(s.completedReps).toBe(1);
    expect(s.phase).toBe('ready_to_shadow');
    expect(s.comparison).toBeNull();

    // Rep 2 (no mic) -> completed
    s = beginShadowRep(s);
    s = completeShadowRep(s);
    expect(s.completedReps).toBe(2);
    expect(s.phase).toBe('completed');
  });

  it('supports optional recorded-mic comparison and advances to completed after comparing', () => {
    let s = createShadowSession({
      preset: 's1-retell',
      referenceText: 'Public transport reduces urban traffic congestion significantly.',
      audioUrl: 'audio/speaking/s1_01.mp3',
      modelDurationSec: 4.0,
    });
    s = setShadowInputMode(s, 'record_mic');
    s = beginShadowRep(s);

    const samples = makePulseSamples(s.modelEnvelope);
    s = completeShadowRep(s, {
      learnerSamples: samples,
      learnerDurationSec: 4.1,
    });
    expect(s.phase).toBe('comparing');
    expect(s.comparison).not.toBeNull();
    expect(s.comparison!.rhythmMatchPct).toBeGreaterThanOrEqual(80);
    expect(s.completedReps).toBe(1);

    s = advanceShadowRep(s);
    expect(s.phase).toBe('completed');
  });
});
