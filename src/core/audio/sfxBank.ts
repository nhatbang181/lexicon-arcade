import type { JuiceEvent, JuiceSoundSpec, SoundKit } from '../../skins/_contract/types';

/**
 * Ngân hàng chọn biến thể & tham số phát âm thuần 100% (INV-SK-02, không DOM).
 * - G12: Âm thông tin (answer.*, combo.*) dùng thang ngũ cung [0, 2, 4, 7, 9, 12], trần +12, KHÔNG random pitch.
 * - G13: Âm tương tác round-robin 3-8 biến thể KHÔNG lặp liền kề, jitter pitch ±3% và gain ±15%.
 * - G14: answer.miss 1 âm duy nhất, gain ~70% âm đúng, không random pitch.
 */

export const PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12] as const;
export const INTERACTIVE_PITCH_JITTER = 0.03;
export const INTERACTIVE_GAIN_JITTER = 0.15;
export const MISS_GAIN_SCALE = 0.7;

export interface SfxBankOptions {
  rng?: () => number;
}

export interface SfxResolveInput {
  event?: JuiceEvent;
  cue: string;
  pitch?: JuiceSoundSpec['pitch'];
  gainDb?: number;
  combo?: number;
}

export interface ResolvedSfxPlay {
  cue: string;
  src: 'sprite' | 'synth';
  variantId: string;
  rate: number;
  gain: number;
  gainDb: number;
}

export interface SfxBank {
  pickVariant(cue: string): string | null;
  resolvePlayParams(spec: SfxResolveInput): ResolvedSfxPlay | null;
  reset(): void;
}

export function computePentatonicRate(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 0) return 1;
  const idx = Math.min(Math.floor(combo), PENTATONIC_SEMITONES.length - 1);
  const semitone = PENTATONIC_SEMITONES[idx];
  return Number(Math.pow(2, semitone / 12).toFixed(4));
}

export function dbToLinearGain(gainDb: number): number {
  if (!Number.isFinite(gainDb)) return 1;
  return Number(Math.pow(10, gainDb / 20).toFixed(6));
}

function isInformationalEvent(event?: JuiceEvent): boolean {
  if (!event) return false;
  return event.startsWith('answer.') || event.startsWith('combo.');
}

function isMissSpec(spec: SfxResolveInput): boolean {
  return spec.event === 'answer.miss' || spec.cue === 'wrong';
}

export function createSfxBank(kit: SoundKit, options: SfxBankOptions = {}): SfxBank {
  const rng = options.rng ?? Math.random;
  const queues = new Map<string, number[]>();
  const lastPickedIndex = new Map<string, number>();

  function refillQueue(cue: string, length: number): number[] {
    const indices = Array.from({ length }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const r = Math.min(0.999999, Math.max(0, rng()));
      const j = Math.floor(r * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    const lastIdx = lastPickedIndex.get(cue);
    if (length > 1 && lastIdx !== undefined && indices[0] === lastIdx) {
      const r = Math.min(0.999999, Math.max(0, rng()));
      const swapIdx = 1 + Math.floor(r * (length - 1));
      const tmp = indices[0];
      indices[0] = indices[swapIdx];
      indices[swapIdx] = tmp;
    }
    queues.set(cue, indices);
    return indices;
  }

  function pickVariant(cue: string): string | null {
    const entry = kit.bank[cue];
    if (!entry) return null;
    if (entry.src === 'synth') {
      return entry.synth ?? cue;
    }
    const ids = entry.ids;
    if (!ids || ids.length === 0) return cue;
    if (ids.length === 1) return ids[0];

    let q = queues.get(cue);
    if (!q || q.length === 0) {
      q = refillQueue(cue, ids.length);
    }
    const idx = q.shift()!;
    lastPickedIndex.set(cue, idx);
    return ids[idx];
  }

  return {
    pickVariant,

    resolvePlayParams(spec: SfxResolveInput): ResolvedSfxPlay | null {
      const entry = kit.bank[spec.cue];
      if (!entry) return null;

      const totalGainDb = (entry.gainDb ?? 0) + (spec.gainDb ?? 0);
      const baseLinearGain = dbToLinearGain(totalGainDb);

      // G14: answer.miss luôn dùng 1 âm duy nhất, không random pitch, gain ~70%
      if (isMissSpec(spec)) {
        const singleVariant =
          entry.src === 'synth' ? (entry.synth ?? spec.cue) : (entry.ids?.[0] ?? spec.cue);
        return {
          cue: spec.cue,
          src: entry.src,
          variantId: singleVariant,
          rate: 1,
          gain: Number((baseLinearGain * MISS_GAIN_SCALE).toFixed(6)),
          gainDb: totalGainDb,
        };
      }

      const variantId = pickVariant(spec.cue) ?? spec.cue;
      const informational = isInformationalEvent(spec.event) || spec.pitch === 'combo-pentatonic';

      // G12: Âm thông tin KHÔNG random pitch
      if (informational) {
        const rate = spec.pitch === 'combo-pentatonic' ? computePentatonicRate(spec.combo ?? 0) : 1;
        return {
          cue: spec.cue,
          src: entry.src,
          variantId,
          rate,
          gain: baseLinearGain,
          gainDb: totalGainDb,
        };
      }

      // G13: Âm tương tác jitter pitch ±3% & gain ±15%
      if (spec.pitch === 'random-small') {
        const rPitch = Math.min(1, Math.max(0, rng()));
        const rGain = Math.min(1, Math.max(0, rng()));
        const pitchFactor = 1 + (rPitch * 2 - 1) * INTERACTIVE_PITCH_JITTER;
        const gainFactor = 1 + (rGain * 2 - 1) * INTERACTIVE_GAIN_JITTER;
        return {
          cue: spec.cue,
          src: entry.src,
          variantId,
          rate: Number(pitchFactor.toFixed(4)),
          gain: Number((baseLinearGain * gainFactor).toFixed(6)),
          gainDb: totalGainDb,
        };
      }

      return {
        cue: spec.cue,
        src: entry.src,
        variantId,
        rate: 1,
        gain: baseLinearGain,
        gainDb: totalGainDb,
      };
    },

    reset(): void {
      queues.clear();
      lastPickedIndex.clear();
    },
  };
}
