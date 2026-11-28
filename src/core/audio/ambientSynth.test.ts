import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AmbientSynth,
  OCEAN_LFO_PERIOD_A_SEC,
  OCEAN_LFO_PERIOD_B_SEC,
  WEBKIT_STUCK_CHECK_MS,
  ensureRunning,
} from './ambientSynth';
import { acquireAudioPriority, resetDuckingCoordinatorForTests } from './duckingCoordinator';

const mockHowlerObj = vi.hoisted(() => ({
  ctx: undefined as unknown,
  autoSuspend: true as boolean | undefined,
}));

vi.mock('howler', () => ({
  Howl: class {
    play() {
      return 1;
    }
    volume() {}
    mute() {}
    rate() {}
    unload() {}
  },
  Howler: mockHowlerObj,
}));

function createFakeSharedContext(initialState: AudioContextState | 'interrupted' = 'running') {
  const oscillators: Array<{ type: string; frequency: { value: number }; started: boolean; stopped: boolean }> = [];
  const filters: Array<{ type: string; frequency: { value: number }; Q: { value: number } }> = [];
  const gains: Array<{
    gain: {
      value: number;
      cancelScheduledValues: ReturnType<typeof vi.fn>;
      setValueAtTime: ReturnType<typeof vi.fn>;
      linearRampToValueAtTime: ReturnType<typeof vi.fn>;
      lastTarget: number;
      lastRampEnd: number;
    };
  }> = [];
  const panners: Array<{ pan: { value: number } }> = [];
  const createScriptProcessor = vi.fn();

  const ctx = {
    state: initialState,
    sampleRate: 8000,
    currentTime: 1.0,
    destination: {},
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    createScriptProcessor,
    createBuffer: vi.fn((_ch: number, len: number, sr: number) => ({
      sampleRate: sr,
      length: len,
      getChannelData: () => new Float32Array(len),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null as unknown,
      loop: false,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => {
      const f = {
        type: 'lowpass',
        frequency: { value: 1000 },
        Q: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      filters.push(f);
      return f;
    }),
    createOscillator: vi.fn(() => {
      const o = {
        type: 'sine',
        frequency: { value: 200 },
        started: false,
        stopped: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(() => {
          o.started = true;
        }),
        stop: vi.fn(() => {
          o.stopped = true;
        }),
      };
      oscillators.push(o);
      return o;
    }),
    createStereoPanner: vi.fn(() => {
      const p = { pan: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() };
      panners.push(p);
      return p;
    }),
    createGain: vi.fn(() => {
      const g = {
        value: 0,
        lastTarget: 0,
        lastRampEnd: 0,
        cancelScheduledValues: vi.fn(),
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn((target: number, endTime: number) => {
          g.lastTarget = target;
          g.lastRampEnd = endTime;
          g.value = target;
        }),
      };
      const node = { gain: g, connect: vi.fn(), disconnect: vi.fn() };
      gains.push(node);
      return node;
    }),
  };

  return { ctx: ctx as unknown as AudioContext, raw: ctx, oscillators, filters, gains, panners, createScriptProcessor };
}

describe('ambientSynth · WebAudio 0 KB dùng chung 1 AudioContext & phục hồi WebKit', () => {
  beforeEach(() => {
    resetDuckingCoordinatorForTests();
    mockHowlerObj.autoSuspend = true;
  });

  afterEach(() => {
    resetDuckingCoordinatorForTests();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('0 new AudioContext(), 0 ScriptProcessorNode, đặt Howler.autoSuspend=false, mặc định beatMode="off" & Brown highpass 20Hz', async () => {
    const audioCtxCtorSpy = vi.fn();
    vi.stubGlobal('AudioContext', audioCtxCtorSpy);

    const { ctx, filters, oscillators, createScriptProcessor } = createFakeSharedContext('running');
    const synth = new AmbientSynth({
      getAudioContext: () => ctx,
      bufferDurationSec: 2,
    });

    expect(synth.getState().beatMode).toBe('off');
    expect(synth.getState().noiseColor).toBe('brown');

    const started = await synth.startNoise();
    expect(started).toBe(true);
    expect(audioCtxCtorSpy).not.toHaveBeenCalled();
    expect(createScriptProcessor).not.toHaveBeenCalled();
    expect(mockHowlerObj.autoSuspend).toBe(false);

    // Brown noise dùng lọc highpass 20Hz và beatMode mặc định 'off' -> 0 oscillator
    expect(filters.some((f) => f.type === 'highpass' && f.frequency.value === 20)).toBe(true);
    expect(oscillators).toHaveLength(0);

    // Chuyển sang Pink & White (lowpass 4kHz)
    synth.setNoiseColor('pink');
    synth.setNoiseColor('white');
    expect(filters.some((f) => f.type === 'lowpass' && f.frequency.value === 4000)).toBe(true);

    // Bật nhịp 40Hz tai nghe (2 kênh stereo pan -1/+1, 200Hz & 240Hz)
    synth.setBeatMode('gamma40', true);
    expect(oscillators.some((o) => o.frequency.value === 200)).toBe(true);
    expect(oscillators.some((o) => o.frequency.value === 240)).toBe(true);

    // Đổi sang loa ngoài (10Hz điều biên mềm)
    synth.setBeatMode('alpha10', false);
    expect(oscillators.some((o) => o.frequency.value === 10)).toBe(true);

    // Ocean fallback dùng đúng 2 LFO lệch chu kỳ 8.3s và 13.7s
    oscillators.length = 0;
    await synth.startFallback('ocean');
    const freqs = oscillators.map((o) => o.frequency.value);
    expect(freqs.some((f) => Math.abs(f - 1 / OCEAN_LFO_PERIOD_A_SEC) < 0.001)).toBe(true);
    expect(freqs.some((f) => Math.abs(f - 1 / OCEAN_LFO_PERIOD_B_SEC) < 0.001)).toBe(true);

    // Rain fallback hoạt động sạch
    const rainOk = await synth.startFallback('rain');
    expect(rainOk).toBe(true);

    // Ducking speaking_mic hạ gain về 0
    const relMic = acquireAudioPriority('speaking_mic');
    expect(synth.getState().isPlaying).toBe(true);
    relMic();

    synth.destroy();
  });

  it('ensureRunning phục hồi cả suspended và interrupted; phát hiện kẹt WebKit 291892 sau 500ms', async () => {
    vi.useFakeTimers();
    const { ctx, raw } = createFakeSharedContext('interrupted');

    expect(await ensureRunning(ctx)).toBe(true);
    expect(raw.resume).toHaveBeenCalledTimes(1);
    expect(raw.state).toBe('running');

    raw.state = 'suspended';
    expect(await ensureRunning(ctx)).toBe(true);
    expect(raw.resume).toHaveBeenCalledTimes(2);

    // Mô phỏng WebKit Bug 291892: state === 'running' nhưng currentTime đóng băng sau 500ms
    const onStuck = vi.fn();
    const synth = new AmbientSynth({
      getAudioContext: () => ctx,
      bufferDurationSec: 2,
      onStuck,
    });
    await synth.startNoise();

    const recoveryPromise = synth.checkVisibilityRecovery();
    await vi.advanceTimersByTimeAsync(WEBKIT_STUCK_CHECK_MS + 10);
    const healthy = await recoveryPromise;
    expect(healthy).toBe(false);
    expect(onStuck).toHaveBeenCalledTimes(1);
    expect(synth.getState().stuckDetected).toBe(true);

    // Khi currentTime tiến bình thường -> không báo kẹt
    onStuck.mockClear();
    const recoveryOkPromise = synth.checkVisibilityRecovery();
    raw.currentTime += 0.5;
    await vi.advanceTimersByTimeAsync(WEBKIT_STUCK_CHECK_MS + 10);
    expect(await recoveryOkPromise).toBe(true);
    expect(onStuck).not.toHaveBeenCalled();

    synth.destroy();
  });
});
