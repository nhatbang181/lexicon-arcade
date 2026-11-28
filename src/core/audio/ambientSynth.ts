/**
 * Bộ tổng hợp tiếng ồn êm & âm nền WebAudio 0 KB (`ambientSynth.ts`).
 *
 * - Dùng chung duy nhất `sfxEngine.getSharedAudioContext()` (0 `new AudioContext()` mới!).
 * - Đặt `Howler.autoSuspend = false` an toàn với mock.
 * - CẤM `ScriptProcessorNode`; dựng sẵn `AudioBuffer` 10-20s crossfade mối nối 0.5s:
 *   * Brown (mặc định, tích phân + lọc highpass 20 Hz)
 *   * Pink (Paul Kellet 7 bậc)
 *   * White (lọc lowpass 4 kHz)
 * - `beatMode` mặc định `'off'` (`40 Hz` / `10 Hz`: 2 kênh stereo khi đeo tai nghe <-> biên độ nhịp mềm khi loa ngoài, ramp >= 50ms).
 * - Dự phòng 0 KB: Sóng biển (2 LFO lệch chu kỳ `8.3s` + `13.7s`) & Mưa rơi.
 * - `ensureRunning(ctx)` phục hồi `'suspended'` & `'interrupted'`; phát hiện kẹt WebKit 291892 sau 500ms khi tab hiện lại.
 */

import { Howler } from 'howler';
import type { BeatMode, NoiseColor } from '../../design/atmosphere/types';
import {
  registerDuckHandler,
  setLongFormPlaybackActive,
  syncAudioSession,
  type DuckState,
} from './duckingCoordinator';
import { sfxEngine } from './sfx';

export type AmbientSynthMode = 'off' | 'noise' | 'ocean_fallback' | 'rain_fallback';

export interface AmbientSynthState {
  mode: AmbientSynthMode;
  noiseColor: NoiseColor;
  beatMode: BeatMode;
  wearingHeadphones: boolean;
  volume: number; // 0..100
  isPlaying: boolean;
  stuckDetected: boolean;
}

export interface AmbientSynthOptions {
  /** Cho phép test tiêm AudioContext dùng chung. */
  getAudioContext?: () => AudioContext | null;
  /** Độ dài buffer dựng sẵn (10..20s, mặc định 12s). */
  bufferDurationSec?: number;
  /** Callback khi phát hiện kẹt WebKit 291892 sau 500ms để UI hiện chip "Chạm để nghe tiếp". */
  onStuck?: () => void;
}

const LONG_FORM_SOURCE_ID = 'ambient-synth';
export const DEFAULT_BUFFER_DURATION_SEC = 12;
export const SEAM_CROSSFADE_SEC = 0.5;
export const BEAT_RAMP_SEC = 0.06; // >= 50ms
export const OCEAN_LFO_PERIOD_A_SEC = 8.3;
export const OCEAN_LFO_PERIOD_B_SEC = 13.7;
export const WEBKIT_STUCK_CHECK_MS = 500;

function disableHowlerAutoSuspendSafely(): void {
  try {
    if (Howler && typeof Howler === 'object') {
      (Howler as { autoSuspend?: boolean }).autoSuspend = false;
    }
  } catch {
    // ignore in frozen mock
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function rampParam(
  param: AudioParam | undefined,
  target: number,
  durationSec: number,
  ctx: AudioContext,
): void {
  if (!param) return;
  const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
  const dur = Math.max(0.01, durationSec);
  try {
    if (typeof param.cancelScheduledValues === 'function') {
      param.cancelScheduledValues(now);
    }
    const cur = typeof param.value === 'number' && Number.isFinite(param.value) ? param.value : target;
    if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(cur, now);
    }
    if (typeof param.linearRampToValueAtTime === 'function') {
      param.linearRampToValueAtTime(target, now + dur);
    } else {
      param.value = target;
    }
  } catch {
    try {
      param.value = target;
    } catch {
      // ignore
    }
  }
}

/**
 * Đảm bảo AudioContext hoạt động trở lại từ cả `'suspended'` lẫn `'interrupted'` (Safari iOS).
 */
export async function ensureRunning(ctx: AudioContext | null): Promise<boolean> {
  if (!ctx) return false;
  const state = ctx.state as string;
  if (state === 'running') return true;
  if (state === 'closed') return false;
  if ((state === 'suspended' || state === 'interrupted') && typeof ctx.resume === 'function') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return (ctx.state as string) === 'running';
}

/**
 * Dựng sẵn `AudioBuffer` lặp mượt (10–20s, crossfade mối nối 0.5s, 0 `ScriptProcessorNode`).
 * - `'brown'`: tích phân tiếng ồn trắng (chuẩn hóa biên độ; lọc highpass 20 Hz ở node graph).
 * - `'pink'`: bộ lọc Paul Kellet 7 bậc (`b0..b6`).
 * - `'white'`: tiếng ồn trắng thuần (lọc lowpass 4 kHz ở node graph).
 */
export function buildNoiseBuffer(
  ctx: AudioContext,
  color: NoiseColor,
  durationSec = DEFAULT_BUFFER_DURATION_SEC,
): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sr = typeof ctx.sampleRate === 'number' && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const safeDur = clamp(durationSec, 1, 20);
  const length = Math.max(2048, Math.floor(sr * safeDur));
  const fadeSamples = Math.min(Math.floor(length / 4), Math.floor(sr * SEAM_CROSSFADE_SEC));

  // Tạo dư `fadeSamples` ở cuối để gập sang đầu bằng crossfade equal-power
  const totalGen = length + fadeSamples;
  const raw = new Float32Array(totalGen);

  if (color === 'brown') {
    let lastOut = 0;
    let peak = 0;
    for (let i = 0; i < totalGen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      raw[i] = lastOut;
      const abs = Math.abs(lastOut);
      if (abs > peak) peak = abs;
    }
    const scale = peak > 0 ? 0.55 / peak : 1;
    for (let i = 0; i < totalGen; i++) raw[i] *= scale;
  } else if (color === 'pink') {
    // Paul Kellet 7-stage economy/accurate pink noise filter
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let peak = 0;
    for (let i = 0; i < totalGen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      raw[i] = sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }
    const scale = peak > 0 ? 0.45 / peak : 1;
    for (let i = 0; i < totalGen; i++) raw[i] *= scale;
  } else {
    for (let i = 0; i < totalGen; i++) {
      raw[i] = (Math.random() * 2 - 1) * 0.35;
    }
  }

  const buffer = ctx.createBuffer(1, length, sr);
  const channel = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    if (i < fadeSamples) {
      const t = i / fadeSamples;
      const fadeIn = Math.sin(t * Math.PI * 0.5);
      const fadeOut = Math.cos(t * Math.PI * 0.5);
      channel[i] = raw[i] * fadeIn + raw[length + i] * fadeOut;
    } else {
      channel[i] = raw[i];
    }
  }

  return buffer;
}

export class AmbientSynth {
  private readonly getAudioContextFn: () => AudioContext | null;
  private readonly bufferDurationSec: number;
  private onStuckListeners = new Set<() => void>();

  private mode: AmbientSynthMode = 'off';
  private noiseColor: NoiseColor = 'brown';
  private beatMode: BeatMode = 'off';
  private wearingHeadphones = false;
  private volume = 45;
  private isPlaying = false;
  private stuckDetected = false;

  private masterGain: GainNode | null = null;
  private masterGainCtx: AudioContext | null = null;
  private noiseCache = new Map<NoiseColor, { ctx: AudioContext; buffer: AudioBuffer }>();

  // Active nodes for teardown
  private activeSourceNodes: Array<{ stop?: () => void; disconnect?: () => void }> = [];
  private activeGraphNodes: Array<{ disconnect?: () => void }> = [];
  private beatNodes: Array<{ stop?: () => void; disconnect?: () => void }> = [];
  private beatGainNode: GainNode | null = null;

  private duckState: DuckState = {
    activeReason: null,
    activeReasons: [],
    pcGainMultiplier: 1,
    rampMs: 120,
    pcShouldPause: false,
    iosShouldPauseBgm: false,
    iosShouldPauseAmbience: false,
    readingCap: false,
    pcCeiling: 1,
  };
  private unsubscribeDuck: (() => void) | null = null;
  private visibilityBound = false;
  private onVisibilityChangeRef: (() => void) | null = null;
  private stuckTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  constructor(options: AmbientSynthOptions = {}) {
    this.getAudioContextFn = options.getAudioContext ?? (() => sfxEngine.getSharedAudioContext());
    this.bufferDurationSec = options.bufferDurationSec ?? DEFAULT_BUFFER_DURATION_SEC;
    if (options.onStuck) {
      this.onStuckListeners.add(options.onStuck);
    }

    this.unsubscribeDuck = registerDuckHandler((state) => {
      this.handleDuckChange(state);
    });
    this.bindVisibilityRecovery();
  }

  public getState(): AmbientSynthState {
    return {
      mode: this.mode,
      noiseColor: this.noiseColor,
      beatMode: this.beatMode,
      wearingHeadphones: this.wearingHeadphones,
      volume: this.volume,
      isPlaying: this.isPlaying,
      stuckDetected: this.stuckDetected,
    };
  }

  public onStuck(listener: () => void): () => void {
    this.onStuckListeners.add(listener);
    return () => {
      this.onStuckListeners.delete(listener);
    };
  }

  private bindVisibilityRecovery(): void {
    if (this.visibilityBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
      return;
    }
    this.visibilityBound = true;
    this.onVisibilityChangeRef = () => {
      if (document.visibilityState === 'visible' && this.isPlaying && !this.destroyed) {
        void this.checkVisibilityRecovery();
      }
    };
    document.addEventListener('visibilitychange', this.onVisibilityChangeRef);
  }

  /**
   * Khi tab quay lại hiển thị: gọi `ensureRunning(ctx)` và đợi 500ms.
   * Nếu AudioContext vẫn không chạy hoặc `currentTime` đứng im (WebKit Bug 291892),
   * bắn callback `onStuck` để giao diện hiện chip "Chạm để nghe tiếp".
   */
  public async checkVisibilityRecovery(): Promise<boolean> {
    const ctx = this.getAudioContextFn();
    if (!ctx || !this.isPlaying) return true;

    const timeBefore = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
    await ensureRunning(ctx);

    if (this.stuckTimer) {
      clearTimeout(this.stuckTimer);
      this.stuckTimer = null;
    }

    return new Promise<boolean>((resolve) => {
      this.stuckTimer = setTimeout(() => {
        this.stuckTimer = null;
        if (!this.isPlaying || this.destroyed) {
          resolve(true);
          return;
        }
        const timeAfter = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
        const stillRunning = (ctx.state as string) === 'running';
        const clockAdvanced = timeAfter > timeBefore;
        if (!stillRunning || !clockAdvanced) {
          this.stuckDetected = true;
          for (const cb of this.onStuckListeners) {
            try {
              cb();
            } catch {
              // ignore
            }
          }
          resolve(false);
        } else {
          this.stuckDetected = false;
          resolve(true);
        }
      }, WEBKIT_STUCK_CHECK_MS);
    });
  }

  private ensureMasterGain(ctx: AudioContext): GainNode | null {
    if (this.masterGain && this.masterGainCtx === ctx) {
      return this.masterGain;
    }
    if (typeof ctx.createGain !== 'function') return null;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    this.masterGain = gain;
    this.masterGainCtx = ctx;
    return gain;
  }

  private computeTargetMasterGain(): number {
    const base = (clamp(this.volume, 0, 100) / 100) * 0.45;
    if (this.duckState.pcShouldPause) return 0;
    return Math.max(0, base * this.duckState.pcGainMultiplier);
  }

  private getOrBuildNoiseBuffer(ctx: AudioContext, color: NoiseColor): AudioBuffer | null {
    const cached = this.noiseCache.get(color);
    if (cached && cached.ctx === ctx) return cached.buffer;
    const buf = buildNoiseBuffer(ctx, color, this.bufferDurationSec);
    if (buf) {
      this.noiseCache.set(color, { ctx, buffer: buf });
    }
    return buf;
  }

  private teardownMainNodes(): void {
    for (const node of this.activeSourceNodes) {
      try {
        node.stop?.();
      } catch {
        // ignore
      }
      try {
        node.disconnect?.();
      } catch {
        // ignore
      }
    }
    this.activeSourceNodes = [];

    for (const node of this.activeGraphNodes) {
      try {
        node.disconnect?.();
      } catch {
        // ignore
      }
    }
    this.activeGraphNodes = [];
  }

  private teardownBeatNodes(): void {
    for (const node of this.beatNodes) {
      try {
        node.stop?.();
      } catch {
        // ignore
      }
      try {
        node.disconnect?.();
      } catch {
        // ignore
      }
    }
    this.beatNodes = [];
    this.beatGainNode = null;
  }

  private buildNoiseGraph(ctx: AudioContext, master: GainNode, color: NoiseColor): boolean {
    if (typeof ctx.createBufferSource !== 'function') return false;
    const buffer = this.getOrBuildNoiseBuffer(ctx, color);
    if (!buffer) return false;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    if (color === 'brown' && typeof ctx.createBiquadFilter === 'function') {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 20;
      src.connect(hp);
      hp.connect(master);
      this.activeGraphNodes.push(hp);
    } else if (color === 'white' && typeof ctx.createBiquadFilter === 'function') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4000;
      src.connect(lp);
      lp.connect(master);
      this.activeGraphNodes.push(lp);
    } else {
      src.connect(master);
    }

    src.start();
    this.activeSourceNodes.push(src);
    return true;
  }

  /**
   * Sóng biển dự phòng 0 KB với 2 LFO lệch chu kỳ nguyên tố 8.3s & 13.7s (BA-07).
   */
  private buildOceanFallbackGraph(ctx: AudioContext, master: GainNode): boolean {
    if (typeof ctx.createBufferSource !== 'function') return false;
    const buffer = this.getOrBuildNoiseBuffer(ctx, 'pink');
    if (!buffer) return false;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = typeof ctx.createBiquadFilter === 'function' ? ctx.createBiquadFilter() : null;
    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.55;

    if (filter) {
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.7;
      src.connect(filter);
      filter.connect(waveGain);
      this.activeGraphNodes.push(filter);
    } else {
      src.connect(waveGain);
    }
    waveGain.connect(master);
    this.activeGraphNodes.push(waveGain);

    // 2 LFO bất đối xứng: 8.3s và 13.7s
    if (typeof ctx.createOscillator === 'function') {
      const lfoA = ctx.createOscillator();
      const lfoAGain = ctx.createGain();
      lfoA.type = 'sine';
      lfoA.frequency.value = 1 / OCEAN_LFO_PERIOD_A_SEC;
      lfoAGain.gain.value = 0.24;
      lfoA.connect(lfoAGain);
      lfoAGain.connect(waveGain.gain);
      lfoA.start();

      const lfoB = ctx.createOscillator();
      const lfoBGain = ctx.createGain();
      lfoB.type = 'sine';
      lfoB.frequency.value = 1 / OCEAN_LFO_PERIOD_B_SEC;
      lfoBGain.gain.value = filter ? 220 : 0.16;
      lfoB.connect(lfoBGain);
      if (filter) {
        lfoBGain.connect(filter.frequency);
      } else {
        lfoBGain.connect(waveGain.gain);
      }
      lfoB.start();

      this.activeSourceNodes.push(lfoA, lfoB);
      this.activeGraphNodes.push(lfoAGain, lfoBGain);
    }

    src.start();
    this.activeSourceNodes.push(src);
    return true;
  }

  /**
   * Mưa rơi dự phòng 0 KB.
   */
  private buildRainFallbackGraph(ctx: AudioContext, master: GainNode): boolean {
    if (typeof ctx.createBufferSource !== 'function') return false;
    const buffer = this.getOrBuildNoiseBuffer(ctx, 'pink');
    if (!buffer) return false;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    if (typeof ctx.createBiquadFilter === 'function') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600;
      bp.Q.value = 0.55;
      src.connect(bp);
      bp.connect(master);
      this.activeGraphNodes.push(bp);
    } else {
      src.connect(master);
    }

    src.start();
    this.activeSourceNodes.push(src);
    return true;
  }

  private rebuildBeatGraph(ctx: AudioContext, master: GainNode): void {
    this.teardownBeatNodes();
    if (this.mode !== 'noise' || this.beatMode === 'off') return;
    if (typeof ctx.createOscillator !== 'function') return;

    const beatHz = this.beatMode === 'gamma40' ? 40 : 10;
    const carrierHz = 200;
    const beatGain = ctx.createGain();
    beatGain.gain.value = 0;
    beatGain.connect(master);
    this.beatGainNode = beatGain;
    this.beatNodes.push(beatGain);

    if (this.wearingHeadphones) {
      // Tai nghe: 2 sóng sin tách trái/phải chênh lệch beatHz
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.value = carrierHz;
      oscR.frequency.value = carrierHz + beatHz;

      if (typeof ctx.createStereoPanner === 'function') {
        const panL = ctx.createStereoPanner();
        const panR = ctx.createStereoPanner();
        panL.pan.value = -1;
        panR.pan.value = 1;
        oscL.connect(panL);
        oscR.connect(panR);
        panL.connect(beatGain);
        panR.connect(beatGain);
        this.beatNodes.push(panL, panR);
      } else if (typeof ctx.createChannelMerger === 'function') {
        const merger = ctx.createChannelMerger(2);
        oscL.connect(merger, 0, 0);
        oscR.connect(merger, 0, 1);
        merger.connect(beatGain);
        this.beatNodes.push(merger);
      } else {
        oscL.connect(beatGain);
        oscR.connect(beatGain);
      }

      oscL.start();
      oscR.start();
      this.beatNodes.push(oscL, oscR);
    } else {
      // Loa ngoài: sóng mang được điều biên mềm bằng LFO sine
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.value = carrierHz;

      const modGain = ctx.createGain();
      modGain.gain.value = 0.5;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = beatHz;

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.5;

      lfo.connect(lfoDepth);
      lfoDepth.connect(modGain.gain);
      carrier.connect(modGain);
      modGain.connect(beatGain);

      carrier.start();
      lfo.start();
      this.beatNodes.push(carrier, lfo, modGain, lfoDepth);
    }

    // Ramp mượt >= 50ms để không bị tiếng tách
    rampParam(beatGain.gain, 0.08, BEAT_RAMP_SEC, ctx);
  }

  public async startNoise(options?: {
    noiseColor?: NoiseColor;
    beatMode?: BeatMode;
    wearingHeadphones?: boolean;
    volume?: number;
  }): Promise<boolean> {
    if (this.destroyed) return false;
    if (options?.noiseColor) this.noiseColor = options.noiseColor;
    if (options?.beatMode !== undefined) this.beatMode = options.beatMode;
    if (options?.wearingHeadphones !== undefined) this.wearingHeadphones = options.wearingHeadphones;
    if (typeof options?.volume === 'number') this.volume = clamp(Math.round(options.volume), 0, 100);

    return this.startMode('noise');
  }

  public async startFallback(kind: 'ocean' | 'rain', volume?: number): Promise<boolean> {
    if (this.destroyed) return false;
    if (typeof volume === 'number') this.volume = clamp(Math.round(volume), 0, 100);
    return this.startMode(kind === 'ocean' ? 'ocean_fallback' : 'rain_fallback');
  }

  private async startMode(targetMode: Exclude<AmbientSynthMode, 'off'>): Promise<boolean> {
    disableHowlerAutoSuspendSafely();
    const ctx = this.getAudioContextFn();
    if (!ctx) return false;

    const master = this.ensureMasterGain(ctx);
    if (!master) return false;

    this.teardownMainNodes();
    this.teardownBeatNodes();
    this.mode = targetMode;

    let built = false;
    if (targetMode === 'noise') {
      built = this.buildNoiseGraph(ctx, master, this.noiseColor);
    } else if (targetMode === 'ocean_fallback') {
      built = this.buildOceanFallbackGraph(ctx, master);
    } else {
      built = this.buildRainFallbackGraph(ctx, master);
    }

    if (!built) {
      this.mode = 'off';
      this.isPlaying = false;
      return false;
    }

    if (targetMode === 'noise') {
      this.rebuildBeatGraph(ctx, master);
    }

    this.isPlaying = true;
    this.stuckDetected = false;
    setLongFormPlaybackActive(LONG_FORM_SOURCE_ID, true);
    syncAudioSession(true);

    await ensureRunning(ctx);
    rampParam(master.gain, this.computeTargetMasterGain(), 0.16, ctx);
    return true;
  }

  public setNoiseColor(color: NoiseColor): void {
    if (this.noiseColor === color) return;
    this.noiseColor = color;
    if (this.isPlaying && this.mode === 'noise') {
      void this.startMode('noise');
    }
  }

  public setBeatMode(beatMode: BeatMode, wearingHeadphones?: boolean): void {
    const nextHp = wearingHeadphones ?? this.wearingHeadphones;
    if (this.beatMode === beatMode && this.wearingHeadphones === nextHp) return;
    this.beatMode = beatMode;
    this.wearingHeadphones = nextHp;

    if (this.isPlaying && this.mode === 'noise') {
      const ctx = this.getAudioContextFn();
      if (ctx && this.masterGain) {
        if (this.beatGainNode && beatMode === 'off') {
          rampParam(this.beatGainNode.gain, 0, BEAT_RAMP_SEC, ctx);
          this.teardownBeatNodes();
        } else {
          this.rebuildBeatGraph(ctx, this.masterGain);
        }
      }
    }
  }

  public setVolume(percent: number): void {
    this.volume = clamp(Math.round(percent), 0, 100);
    if (!this.isPlaying) return;
    const ctx = this.getAudioContextFn();
    if (ctx && this.masterGain) {
      rampParam(this.masterGain.gain, this.computeTargetMasterGain(), 0.08, ctx);
    }
  }

  public async resumeFromGesture(): Promise<boolean> {
    const ctx = this.getAudioContextFn();
    const ok = await ensureRunning(ctx);
    if (ok) {
      this.stuckDetected = false;
    }
    return ok;
  }

  public stop(): void {
    if (this.stuckTimer) {
      clearTimeout(this.stuckTimer);
      this.stuckTimer = null;
    }
    const ctx = this.getAudioContextFn();
    if (ctx && this.masterGain) {
      rampParam(this.masterGain.gain, 0, 0.05, ctx);
    }
    this.teardownMainNodes();
    this.teardownBeatNodes();
    this.mode = 'off';
    this.isPlaying = false;
    this.stuckDetected = false;
    setLongFormPlaybackActive(LONG_FORM_SOURCE_ID, false);
    syncAudioSession();
  }

  private handleDuckChange(state: DuckState): void {
    this.duckState = state;
    if (!this.isPlaying) return;
    const ctx = this.getAudioContextFn();
    if (!ctx || !this.masterGain) return;
    rampParam(this.masterGain.gain, this.computeTargetMasterGain(), state.rampMs / 1000, ctx);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    if (this.unsubscribeDuck) {
      this.unsubscribeDuck();
      this.unsubscribeDuck = null;
    }
    if (
      this.onVisibilityChangeRef &&
      typeof document !== 'undefined' &&
      typeof document.removeEventListener === 'function'
    ) {
      document.removeEventListener('visibilitychange', this.onVisibilityChangeRef);
      this.onVisibilityChangeRef = null;
      this.visibilityBound = false;
    }
    this.onStuckListeners.clear();
  }
}

let singletonSynth: AmbientSynth | null = null;

export function getAmbientSynth(): AmbientSynth {
  if (!singletonSynth) {
    singletonSynth = new AmbientSynth();
  }
  return singletonSynth;
}

export function resetAmbientSynthForTests(): void {
  if (singletonSynth) {
    singletonSynth.destroy();
    singletonSynth = null;
  }
}
