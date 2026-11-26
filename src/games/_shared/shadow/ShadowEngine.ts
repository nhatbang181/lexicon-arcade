import type { PlaybackRate } from '../../../core/audio/trackPlayer';
import { computeRms, type VadSummary } from '../../../core/speech/vad';

/**
 * 3 cấu hình dùng chung của ShadowEngine cho L2 (Chặng 4), N5 Prosody Lab & S1 (Chặng 5).
 */
export type ShadowPreset = 'l2-bottom-up' | 'n5-chunked' | 's1-retell';

export type ShadowPhase =
  | 'idle'
  | 'listening_model'
  | 'ready_to_shadow'
  | 'shadowing'
  | 'comparing'
  | 'completed';

export type ShadowInputMode = 'guided_no_mic' | 'record_mic';

export interface ShadowPresetConfig {
  preset: ShadowPreset;
  titleVi: string;
  subtitleVi: string;
  targetReps: number;
  defaultRate: PlaybackRate;
  allowedRates: readonly PlaybackRate[];
  showChunks: boolean;
  allowMicRecording: boolean;
  retellAfterShadow: boolean;
}

export const SHADOW_PRESETS: Readonly<Record<ShadowPreset, ShadowPresetConfig>> = {
  'l2-bottom-up': {
    preset: 'l2-bottom-up',
    titleVi: 'Nhại theo âm thanh (Shadowing)',
    subtitleVi: 'Nghe mẫu rồi nhại lại 2 lần để tai và miệng khóa đúng nối âm, âm cuối.',
    targetReps: 2,
    defaultRate: 0.9,
    allowedRates: [0.75, 0.85, 0.9, 1],
    showChunks: false,
    allowMicRecording: true,
    retellAfterShadow: false,
  },
  'n5-chunked': {
    preset: 'n5-chunked',
    titleVi: 'Nhại theo cụm ngữ điệu',
    subtitleVi: 'Tách câu theo cụm hơi thở, giữ trọng âm và nhịp ngắt nghỉ giống giọng mẫu.',
    targetReps: 2,
    defaultRate: 1,
    allowedRates: [0.85, 0.9, 1, 1.15],
    showChunks: true,
    allowMicRecording: true,
    retellAfterShadow: false,
  },
  's1-retell': {
    preset: 's1-retell',
    titleVi: 'Nhại mẫu & Kể lại theo ý',
    subtitleVi: 'Nghe nhịp câu mẫu Band 8, nhại bắt ngữ điệu rồi tự diễn đạt lại mạch ý.',
    targetReps: 1,
    defaultRate: 1,
    allowedRates: [0.9, 1, 1.15],
    showChunks: true,
    allowMicRecording: true,
    retellAfterShadow: true,
  },
};

export const DEFAULT_SHADOW_ENVELOPE_BINS = 36;

export interface ShadowComparisonMetrics {
  /** Độ khớp nhịp sóng âm 0..100 (đã bù độ trễ nhại tự nhiên ±2 khung). */
  rhythmMatchPct: number;
  /** Độ phủ vùng có tiếng nói giữa mẫu và người học (0..100). */
  speechDensityOverlapPct: number;
  /** Tỷ lệ thời lượng nói của người học / mẫu (1.0 = khớp nhịp). */
  durationRatio: number;
  pacingStatus: 'steady' | 'too_fast' | 'too_slow';
  pacingLabelVi: string;
  feedbackVi: string;
  bestLagBins: number;
}

export interface ShadowSessionState {
  preset: ShadowPreset;
  config: ShadowPresetConfig;
  referenceText: string;
  audioUrl: string;
  chunks: string[];
  phase: ShadowPhase;
  inputMode: ShadowInputMode;
  rate: PlaybackRate;
  /** Số lần nhại đã hoàn thành (0..config.targetReps). */
  completedReps: number;
  /** Số lần đã nghe mẫu. */
  modelListens: number;
  /** Đường bao sóng âm mẫu chuẩn hoá [0..1]. */
  modelEnvelope: number[];
  /** Đường bao sóng âm người học chuẩn hoá [0..1] (rỗng nếu nhại không ghi âm). */
  learnerEnvelope: number[];
  comparison: ShadowComparisonMetrics | null;
  lastVadSummary: VadSummary | null;
  lastLearnerDurationSec: number;
  modelDurationSec: number;
}

export interface CreateShadowSessionOptions {
  preset?: ShadowPreset;
  referenceText: string;
  audioUrl: string;
  chunks?: readonly string[];
  modelEnvelope?: readonly number[];
  modelDurationSec?: number;
  inputMode?: ShadowInputMode;
  targetRepsOverride?: number;
}

export interface CompleteShadowRepPayload {
  learnerEnvelope?: readonly number[];
  learnerSamples?: Float32Array;
  learnerDurationSec?: number;
  vadSummary?: VadSummary | null;
}

/**
 * Tách câu tiếng Anh thành các cụm hơi thở (prosody chunks) cho cấu hình `n5-chunked` & `s1-retell`.
 */
export function splitIntoProsodyChunks(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Tách sơ bộ theo dấu phẩy / chấm phẩy / gạch ngang
  const punctuationParts = clean
    .split(/(?<=[,;:.!?—–])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  const clauseBreakRe = /\b(?:and|but|because|while|although|whereas|which|that|when|if|so|before|after)\b/i;

  for (const part of punctuationParts) {
    const words = part.split(/\s+/);
    if (words.length <= 7) {
      chunks.push(part);
      continue;
    }
    let buf: string[] = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (buf.length >= 4 && clauseBreakRe.test(w)) {
        chunks.push(buf.join(' '));
        buf = [w];
      } else {
        buf.push(w);
        if (buf.length >= 6 && words.length - i - 1 >= 3) {
          chunks.push(buf.join(' '));
          buf = [];
        }
      }
    }
    if (buf.length > 0) chunks.push(buf.join(' '));
  }

  return chunks;
}

/**
 * Trích xuất đường bao biên độ RMS chuẩn hoá [0..1] thành `bins` cột từ buffer PCM.
 * Dùng `computeRms` từ `src/core/speech/vad.ts`.
 */
export function extractRmsEnvelope(
  samples: Float32Array,
  bins = DEFAULT_SHADOW_ENVELOPE_BINS,
): number[] {
  const safeBins = Math.max(4, Math.min(128, Math.round(bins)));
  if (samples.length === 0) {
    return new Array<number>(safeBins).fill(0);
  }

  const raw: number[] = [];
  let maxRms = 0;
  for (let i = 0; i < safeBins; i++) {
    const start = Math.floor((i * samples.length) / safeBins);
    const end = Math.max(start + 1, Math.floor(((i + 1) * samples.length) / safeBins));
    const slice = samples.subarray(start, Math.min(samples.length, end));
    const rms = computeRms(slice);
    raw.push(rms);
    if (rms > maxRms) maxRms = rms;
  }

  if (maxRms <= 1e-6) {
    return new Array<number>(safeBins).fill(0);
  }

  return raw.map((v) => Number(Math.min(1, v / maxRms).toFixed(3)));
}

/**
 * Tạo đường bao sóng âm mẫu xác định (deterministic) từ cấu trúc âm tiết/ngắt nghỉ của câu văn
 * khi trình duyệt chưa giải mã PCM của MP3 (hoặc chạy offline/test).
 */
export function synthesizeModelEnvelopeFromText(
  text: string,
  bins = DEFAULT_SHADOW_ENVELOPE_BINS,
): number[] {
  const safeBins = Math.max(4, Math.min(128, Math.round(bins)));
  const clean = text.trim();
  if (!clean) {
    return new Array<number>(safeBins).fill(0.15);
  }

  const chars = Array.from(clean);
  const raw: number[] = [];
  for (let i = 0; i < safeBins; i++) {
    const start = Math.floor((i * chars.length) / safeBins);
    const end = Math.max(start + 1, Math.floor(((i + 1) * chars.length) / safeBins));
    let energy = 0;
    let count = 0;
    for (let j = start; j < Math.min(chars.length, end); j++) {
      const ch = chars[j];
      count += 1;
      if (/[aeiouy]/i.test(ch)) {
        energy += 0.92;
      } else if (/[a-z0-9]/i.test(ch)) {
        energy += 0.56;
      } else if (/[,;:.!?—–]/.test(ch)) {
        energy += 0.06;
      } else {
        energy += 0.14;
      }
    }
    const base = count > 0 ? energy / count : 0.15;
    // Nhấn nhẹ đỉnh sóng theo vị trí từ khóa (không quá phẳng)
    const contour = 0.86 + 0.14 * Math.sin((i / safeBins) * Math.PI * 3);
    raw.push(Math.max(0.05, Math.min(1, base * contour)));
  }

  const maxVal = Math.max(...raw, 0.001);
  return raw.map((v) => Number((v / maxVal).toFixed(3)));
}

function resampleEnvelope(values: readonly number[], bins: number): number[] {
  if (values.length === 0) return new Array<number>(bins).fill(0);
  if (values.length === bins) return values.map((v) => Math.max(0, Math.min(1, v)));
  const out: number[] = [];
  for (let i = 0; i < bins; i++) {
    const pos = (i / Math.max(1, bins - 1)) * (values.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(values.length - 1, Math.ceil(pos));
    const t = pos - lo;
    const v = values[lo] * (1 - t) + values[hi] * t;
    out.push(Number(Math.max(0, Math.min(1, v)).toFixed(3)));
  }
  return out;
}

/**
 * So sánh sóng âm mẫu vs người học để tính độ khớp nhịp (rhythm match %) có bù độ trễ ±2 khung.
 */
export function computeRhythmMatch(
  modelEnvelope: readonly number[],
  learnerEnvelope: readonly number[],
  modelDurationSec?: number,
  learnerDurationSec?: number,
): ShadowComparisonMetrics {
  const bins = Math.max(8, modelEnvelope.length || DEFAULT_SHADOW_ENVELOPE_BINS);
  const m = resampleEnvelope(modelEnvelope, bins);
  const l = resampleEnvelope(learnerEnvelope, bins);

  const learnerEnergy = l.reduce((acc, v) => acc + v, 0);
  if (learnerEnergy <= 0.05) {
    return {
      rhythmMatchPct: 0,
      speechDensityOverlapPct: 0,
      durationRatio: 0,
      pacingStatus: 'too_slow',
      pacingLabelVi: 'Chưa thu được tiếng nói',
      feedbackVi:
        'Chưa thấy tín hiệu giọng nói rõ trong bản ghi — hãy đưa micro gần hơn hoặc dùng chế độ nhại không cần mic.',
      bestLagBins: 0,
    };
  }

  // Cosine similarity với cửa sổ dịch ±2 khung (bù độ trễ bắt đầu nói tự nhiên)
  let bestCosine = 0;
  let bestLag = 0;
  let bestOverlap = 0;
  const voicedThreshold = 0.22;

  for (let lag = -2; lag <= 2; lag++) {
    let dot = 0;
    let normM = 0;
    let normL = 0;
    let bothVoiced = 0;
    let unionVoiced = 0;

    for (let i = 0; i < bins; i++) {
      const j = i + lag;
      if (j < 0 || j >= bins) continue;
      const mv = m[i];
      const lv = l[j];
      dot += mv * lv;
      normM += mv * mv;
      normL += lv * lv;

      const mOn = mv >= voicedThreshold;
      const lOn = lv >= voicedThreshold;
      if (mOn || lOn) {
        unionVoiced += 1;
        if (mOn && lOn) bothVoiced += 1;
      }
    }

    const denom = Math.sqrt(normM) * Math.sqrt(normL);
    const cos = denom > 1e-6 ? dot / denom : 0;
    const overlap = unionVoiced > 0 ? bothVoiced / unionVoiced : 0;
    if (cos > bestCosine) {
      bestCosine = cos;
      bestLag = lag;
      bestOverlap = overlap;
    }
  }

  const durationRatio =
    modelDurationSec && modelDurationSec > 0 && learnerDurationSec && learnerDurationSec > 0
      ? Number((learnerDurationSec / modelDurationSec).toFixed(2))
      : 1;

  // Điểm phạt nhịp khi nói quá nhanh (< 0.72) hoặc quá chậm (> 1.38)
  const durationScore =
    durationRatio >= 0.8 && durationRatio <= 1.25
      ? 1
      : Math.max(0.45, 1 - Math.abs(durationRatio - 1) * 0.65);

  const combined = bestCosine * 0.6 + bestOverlap * 0.25 + durationScore * 0.15;
  const rhythmMatchPct = Math.max(0, Math.min(100, Math.round(combined * 100)));
  const speechDensityOverlapPct = Math.max(0, Math.min(100, Math.round(bestOverlap * 100)));

  let pacingStatus: ShadowComparisonMetrics['pacingStatus'] = 'steady';
  let pacingLabelVi = 'Nhịp đều khớp mẫu';
  if (durationRatio < 0.8) {
    pacingStatus = 'too_fast';
    pacingLabelVi = 'Hơi nhanh so với mẫu';
  } else if (durationRatio > 1.25) {
    pacingStatus = 'too_slow';
    pacingLabelVi = 'Hơi chậm so với mẫu';
  }

  let feedbackVi: string;
  if (rhythmMatchPct >= 80) {
    feedbackVi = `Độ khớp nhịp ${rhythmMatchPct}% (${pacingLabelVi}) — ngữ điệu và điểm nhấn bám rất sát giọng mẫu!`;
  } else if (rhythmMatchPct >= 60) {
    feedbackVi = `Độ khớp nhịp ${rhythmMatchPct}% (${pacingLabelVi}) — thử nhấn rõ từ khóa chính và giữ nhịp đều hơn ở lượt tiếp theo.`;
  } else {
    feedbackVi = `Độ khớp nhịp ${rhythmMatchPct}% (${pacingLabelVi}) — nghe lại mẫu 0.85×–0.9× để bắt đúng điểm ngắt nghỉ và nối âm.`;
  }

  return {
    rhythmMatchPct,
    speechDensityOverlapPct,
    durationRatio,
    pacingStatus,
    pacingLabelVi,
    feedbackVi,
    bestLagBins: bestLag,
  };
}

export function createShadowSession(options: CreateShadowSessionOptions): ShadowSessionState {
  const preset: ShadowPreset = options.preset ?? 'l2-bottom-up';
  const baseConfig = SHADOW_PRESETS[preset];
  const config: ShadowPresetConfig =
    options.targetRepsOverride && options.targetRepsOverride >= 1
      ? { ...baseConfig, targetReps: Math.min(3, Math.round(options.targetRepsOverride)) }
      : baseConfig;

  const chunks =
    options.chunks && options.chunks.length > 0
      ? [...options.chunks]
      : splitIntoProsodyChunks(options.referenceText);

  const modelEnvelope =
    options.modelEnvelope && options.modelEnvelope.length > 0
      ? resampleEnvelope(options.modelEnvelope, DEFAULT_SHADOW_ENVELOPE_BINS)
      : synthesizeModelEnvelopeFromText(options.referenceText, DEFAULT_SHADOW_ENVELOPE_BINS);

  const wordCount = options.referenceText.trim().split(/\s+/).filter(Boolean).length;
  const fallbackModelSec = Math.max(2, Number(((wordCount / 145) * 60).toFixed(1)));

  return {
    preset,
    config,
    referenceText: options.referenceText,
    audioUrl: options.audioUrl,
    chunks,
    phase: 'idle',
    inputMode: options.inputMode ?? 'guided_no_mic',
    rate: config.defaultRate,
    completedReps: 0,
    modelListens: 0,
    modelEnvelope,
    learnerEnvelope: [],
    comparison: null,
    lastVadSummary: null,
    lastLearnerDurationSec: 0,
    modelDurationSec: options.modelDurationSec && options.modelDurationSec > 0
      ? options.modelDurationSec
      : fallbackModelSec,
  };
}

export function setShadowInputMode(
  state: ShadowSessionState,
  inputMode: ShadowInputMode,
): ShadowSessionState {
  return { ...state, inputMode };
}

export function setShadowRate(
  state: ShadowSessionState,
  rate: PlaybackRate,
): ShadowSessionState {
  return { ...state, rate };
}

export function beginModelListen(state: ShadowSessionState): ShadowSessionState {
  return {
    ...state,
    phase: 'listening_model',
    modelListens: state.modelListens + 1,
  };
}

export function finishModelListen(state: ShadowSessionState): ShadowSessionState {
  if (state.phase === 'completed') return state;
  return {
    ...state,
    phase: 'ready_to_shadow',
  };
}

export function beginShadowRep(state: ShadowSessionState): ShadowSessionState {
  return {
    ...state,
    phase: 'shadowing',
    comparison: null,
  };
}

export function completeShadowRep(
  state: ShadowSessionState,
  payload: CompleteShadowRepPayload = {},
): ShadowSessionState {
  let learnerEnvelope: number[] = [];
  if (payload.learnerEnvelope && payload.learnerEnvelope.length > 0) {
    learnerEnvelope = resampleEnvelope(payload.learnerEnvelope, state.modelEnvelope.length);
  } else if (payload.learnerSamples && payload.learnerSamples.length > 0) {
    learnerEnvelope = extractRmsEnvelope(payload.learnerSamples, state.modelEnvelope.length);
  }

  const learnerDurationSec =
    payload.learnerDurationSec ??
    payload.vadSummary?.activeDurationSec ??
    payload.vadSummary?.totalDurationSec ??
    0;

  const comparison =
    learnerEnvelope.length > 0
      ? computeRhythmMatch(
          state.modelEnvelope,
          learnerEnvelope,
          state.modelDurationSec,
          learnerDurationSec > 0 ? learnerDurationSec : undefined,
        )
      : null;

  const nextCompleted = Math.min(state.config.targetReps, state.completedReps + 1);
  const doneAll = nextCompleted >= state.config.targetReps;

  return {
    ...state,
    phase: comparison ? 'comparing' : doneAll ? 'completed' : 'ready_to_shadow',
    completedReps: nextCompleted,
    learnerEnvelope,
    comparison,
    lastVadSummary: payload.vadSummary ?? state.lastVadSummary,
    lastLearnerDurationSec: learnerDurationSec,
  };
}

export function advanceShadowRep(state: ShadowSessionState): ShadowSessionState {
  if (state.completedReps >= state.config.targetReps) {
    return { ...state, phase: 'completed' };
  }
  return {
    ...state,
    phase: 'ready_to_shadow',
    comparison: null,
  };
}
