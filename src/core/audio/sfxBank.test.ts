import { describe, expect, it } from 'vitest';
import type { SoundKit } from '../../skins/_contract/types';
import {
  INTERACTIVE_GAIN_JITTER,
  INTERACTIVE_PITCH_JITTER,
  MISS_GAIN_SCALE,
  PENTATONIC_SEMITONES,
  computePentatonicRate,
  createSfxBank,
  dbToLinearGain,
} from './sfxBank';

const SAMPLE_KIT: SoundKit = {
  bank: {
    tap: { src: 'sprite', ids: ['tap_1', 'tap_2', 'tap_3', 'tap_4'], gainDb: -4 },
    hover: { src: 'sprite', ids: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8'], gainDb: -10 },
    correct: { src: 'sprite', ids: ['ok_1'], gainDb: 0 },
    wrong: { src: 'sprite', ids: ['miss_1', 'miss_2'], gainDb: 0 },
    cowbell: { src: 'synth', synth: 'phonk_cowbell', gainDb: -2 },
  },
};

function makeSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('core/audio/sfxBank', () => {
  it('G13: round-robins 3-8 variants without ever repeating consecutively and cycles all variants', () => {
    const bank = createSfxBank(SAMPLE_KIT, { rng: makeSeededRng(7) });

    let prevTap: string | null = null;
    const seenTap = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const picked = bank.pickVariant('tap');
      expect(picked).toBeTruthy();
      expect(picked).not.toBe(prevTap);
      seenTap.add(picked!);
      prevTap = picked;
    }
    expect(seenTap.size).toBe(4);

    let prevHover: string | null = null;
    const seenHover = new Set<string>();
    for (let i = 0; i < 64; i++) {
      const picked = bank.pickVariant('hover');
      expect(picked).toBeTruthy();
      expect(picked).not.toBe(prevHover);
      seenHover.add(picked!);
      prevHover = picked;
    }
    expect(seenHover.size).toBe(8);
  });

  it('G12: computes pentatonic rate [0, 2, 4, 7, 9, 12] capped at +12 and NEVER applies random pitch to informational cues', () => {
    expect([...PENTATONIC_SEMITONES]).toEqual([0, 2, 4, 7, 9, 12]);
    expect(computePentatonicRate(0)).toBe(1);
    expect(computePentatonicRate(-5)).toBe(1);
    expect(computePentatonicRate(Number.NaN)).toBe(1);
    expect(computePentatonicRate(1)).toBeCloseTo(Math.pow(2, 2 / 12), 4);
    expect(computePentatonicRate(2)).toBeCloseTo(Math.pow(2, 4 / 12), 4);
    expect(computePentatonicRate(3)).toBeCloseTo(Math.pow(2, 7 / 12), 4);
    expect(computePentatonicRate(4)).toBeCloseTo(Math.pow(2, 9 / 12), 4);
    expect(computePentatonicRate(5)).toBeCloseTo(2, 4);
    expect(computePentatonicRate(99)).toBeCloseTo(2, 4);

    // Repeated calls with same combo produce IDENTICAL rate (0 random pitch jitter)
    const bank = createSfxBank(SAMPLE_KIT, { rng: makeSeededRng(123) });
    const r1 = bank.resolvePlayParams({
      event: 'answer.perfect',
      cue: 'correct',
      pitch: 'combo-pentatonic',
      combo: 3,
    });
    const r2 = bank.resolvePlayParams({
      event: 'answer.perfect',
      cue: 'correct',
      pitch: 'combo-pentatonic',
      combo: 3,
    });
    expect(r1?.rate).toBe(computePentatonicRate(3));
    expect(r2?.rate).toBe(r1?.rate);
    expect(r1?.gain).toBeCloseTo(1, 4);
  });

  it('G13: applies pitch jitter ±3% and gain jitter ±15% on interactive sounds', () => {
    expect(INTERACTIVE_PITCH_JITTER).toBe(0.03);
    expect(INTERACTIVE_GAIN_JITTER).toBe(0.15);

    const lowBank = createSfxBank(SAMPLE_KIT, { rng: () => 0 });
    const low = lowBank.resolvePlayParams({ event: 'ui.tap', cue: 'tap', pitch: 'random-small' });
    const baseGain = dbToLinearGain(-4);
    expect(low?.rate).toBeCloseTo(0.97, 4);
    expect(low?.gain).toBeCloseTo(baseGain * 0.85, 4);

    const highBank = createSfxBank(SAMPLE_KIT, { rng: () => 1 });
    const high = highBank.resolvePlayParams({ event: 'ui.tap', cue: 'tap', pitch: 'random-small' });
    expect(high?.rate).toBeCloseTo(1.03, 4);
    expect(high?.gain).toBeCloseTo(baseGain * 1.15, 4);
  });

  it('G14: answer.miss always plays single consistent variant at ~70% gain with fixed rate 1', () => {
    expect(MISS_GAIN_SCALE).toBe(0.7);
    const bank = createSfxBank(SAMPLE_KIT, { rng: makeSeededRng(99) });
    const m1 = bank.resolvePlayParams({ event: 'answer.miss', cue: 'wrong', pitch: 'random-small', combo: 5 });
    const m2 = bank.resolvePlayParams({ event: 'answer.miss', cue: 'wrong', pitch: 'combo-pentatonic', combo: 8 });
    expect(m1?.variantId).toBe('miss_1');
    expect(m2?.variantId).toBe('miss_1');
    expect(m1?.rate).toBe(1);
    expect(m2?.rate).toBe(1);
    expect(m1?.gain).toBeCloseTo(0.7, 4);
    expect(m2?.gain).toBeCloseTo(0.7, 4);
  });

  it('handles synth entries and unknown cues cleanly', () => {
    const bank = createSfxBank(SAMPLE_KIT, { rng: () => 0.5 });
    const synth = bank.resolvePlayParams({ cue: 'cowbell', pitch: 'fixed', gainDb: -2 });
    expect(synth).toMatchObject({
      cue: 'cowbell',
      src: 'synth',
      variantId: 'phonk_cowbell',
      rate: 1,
      gainDb: -4,
    });
    expect(bank.pickVariant('missing')).toBeNull();
    expect(bank.resolvePlayParams({ cue: 'missing' })).toBeNull();
    bank.reset();
    expect(bank.pickVariant('correct')).toBe('ok_1');
  });
});
