import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeHowlOptions {
  sprite: Record<string, [number, number]>;
  volume: number;
}
const created: Array<{ options: FakeHowlOptions; unloaded: boolean; lastRate: number | null }> = [];

const mockResume = vi.fn(async () => {});
const mockHowler: { ctx: Record<string, unknown> } = {
  ctx: { state: 'suspended', resume: mockResume },
};

vi.mock('howler', () => {
  class FakeHowl {
    public record: { options: FakeHowlOptions; unloaded: boolean; lastRate: number | null };
    constructor(options: FakeHowlOptions) {
      this.record = { options, unloaded: false, lastRate: null };
      created.push(this.record);
    }
    play(): number {
      return 1;
    }
    rate(r: number): void {
      this.record.lastRate = r;
    }
    volume(): void {}
    mute(): void {}
    unload(): void {
      this.record.unloaded = true;
    }
  }
  return { Howl: FakeHowl, Howler: mockHowler };
});

describe('X-04 · SFX dựng Howl theo offset trong sfx.json', () => {
  beforeEach(() => {
    created.length = 0;
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('manifest khác offset mặc định → dựng lại Howl với sprite mới và huỷ bản cũ', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ sprite: { correct: [1000, 300] } }) })),
    );
    const { sfxEngine, DEFAULT_SFX_SPRITE } = await import('./sfx');
    sfxEngine.init();
    expect(created).toHaveLength(1);
    expect(created[0].options.sprite.correct).toEqual(DEFAULT_SFX_SPRITE.correct);

    await sfxEngine.syncManifest();
    expect(created).toHaveLength(2);
    expect(created[0].unloaded).toBe(true);
    expect(created[1].options.sprite.correct).toEqual([1000, 300]);
    expect(created[1].options.sprite.tap).toEqual(DEFAULT_SFX_SPRITE.tap);
  });

  it('manifest trùng offset mặc định → giữ nguyên Howl (không dựng lại)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ sprite: {} }) })),
    );
    const { sfxEngine } = await import('./sfx');
    sfxEngine.init();
    await sfxEngine.syncManifest();
    expect(created).toHaveLength(1);
    expect(created[0].unloaded).toBe(false);
  });

  it('không tải được manifest → vẫn phát bằng offset mặc định', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    const { sfxEngine } = await import('./sfx');
    sfxEngine.init();
    await sfxEngine.syncManifest();
    expect(created).toHaveLength(1);
    expect(sfxEngine.play('tap')).toBe(1);
  });

  it('TU-03: unlock() gọi AudioContext.resume() khi suspended và đặt audioSession=playback', async () => {
    mockResume.mockClear();
    mockHowler.ctx.state = 'suspended';
    const audioSession = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    const { sfxEngine } = await import('./sfx');
    sfxEngine.unlock();
    expect(audioSession.type).toBe('playback');
    expect(mockResume).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 7 · Ngũ cung combo (C5->C6) & âm Foley xúc giác nhẹ (-22 LUFS)', () => {
  beforeEach(() => {
    created.length = 0;
    mockHowler.ctx = { state: 'suspended', resume: mockResume };
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computePentatonicComboRate ánh xạ đúng bậc ngũ cung C5->D5->E5->G5->A5->C6 và giữ nguyên computeComboRate cũ', async () => {
    const { computeComboRate, computePentatonicComboRate, PENTATONIC_COMBO_SEMITONES } = await import('./sfx');
    expect([...PENTATONIC_COMBO_SEMITONES]).toEqual([0, 2, 4, 7, 9, 12]);

    // Ngũ cung ấm: C5(0), D5(+2), E5(+4), G5(+7), A5(+9), C6(+12) và giữ trần ở C6
    expect(computePentatonicComboRate(0)).toBe(1);
    expect(computePentatonicComboRate(-3)).toBe(1);
    expect(computePentatonicComboRate(Number.NaN)).toBe(1);
    expect(computePentatonicComboRate(1)).toBeCloseTo(Math.pow(2, 2 / 12), 4);
    expect(computePentatonicComboRate(2)).toBeCloseTo(Math.pow(2, 4 / 12), 4);
    expect(computePentatonicComboRate(3)).toBeCloseTo(Math.pow(2, 7 / 12), 4);
    expect(computePentatonicComboRate(4)).toBeCloseTo(Math.pow(2, 9 / 12), 4);
    expect(computePentatonicComboRate(5)).toBeCloseTo(2, 4);
    expect(computePentatonicComboRate(8)).toBeCloseTo(2, 4);

    // Giữ nguyên tương thích computeComboRate cũ (+1 bán cung mỗi bậc, mod 13)
    expect(computeComboRate(0)).toBe(1);
    expect(computeComboRate(1)).toBeCloseTo(Math.pow(2, 1 / 12), 4);
    expect(computeComboRate(12)).toBeCloseTo(2, 4);
    expect(computeComboRate(13)).toBe(1);
  });

  it('play() hỗ trợ scale="pentatonic" phát đúng rate ngũ cung qua Howl', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    const { sfxEngine, computePentatonicComboRate } = await import('./sfx');
    sfxEngine.init();
    sfxEngine.play('correct', { combo: 3, scale: 'pentatonic', jitter: false });
    expect(created[0].lastRate).toBeCloseTo(computePentatonicComboRate(3), 4);
  });

  it('playFoley tổng hợp tức thì keycap & pageTurn mức nhẹ (-22 LUFS), tắt khi exam / muted / allowFoleySfx=false', async () => {
    const started: string[] = [];
    const peakGains: number[] = [];

    const fakeCtx = {
      state: 'running',
      sampleRate: 44100,
      currentTime: 1.0,
      destination: {},
      resume: vi.fn(async () => {}),
      createOscillator: vi.fn(() => ({
        type: 'triangle',
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(() => started.push('osc')),
        stop: vi.fn(),
      })),
      createGain: vi.fn(() => ({
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn((val: number) => peakGains.push(val)),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      })),
      createBuffer: vi.fn((_ch: number, len: number, sr: number) => ({
        sampleRate: sr,
        getChannelData: () => new Float32Array(len),
      })),
      createBufferSource: vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(() => started.push('noise')),
        stop: vi.fn(),
      })),
      createBiquadFilter: vi.fn(() => ({
        type: 'bandpass',
        Q: { setValueAtTime: vi.fn() },
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      })),
    };

    mockHowler.ctx = fakeCtx;
    const { playFoley, sfxEngine } = await import('./sfx');

    expect(playFoley('keycap', { allowFoleySfx: true })).toBe(true);
    expect(playFoley('pageTurn', { allowFoleySfx: true })).toBe(true);
    expect(started).toEqual(['osc', 'noise']);
    // Biên độ nhẹ tương đương -22 LUFS (<= 0.08)
    for (const g of peakGains) {
      expect(g).toBeGreaterThan(0);
      expect(g).toBeLessThanOrEqual(0.08);
    }

    // Chặn khi allowFoleySfx=false (Tier 0 / Reduced), examMode, hoặc muted
    expect(playFoley('keycap', { allowFoleySfx: false })).toBe(false);
    expect(playFoley('pageTurn', { examMode: true, allowFoleySfx: true })).toBe(false);
    sfxEngine.setMuted(true);
    expect(playFoley('keycap', { allowFoleySfx: true })).toBe(false);
    sfxEngine.setMuted(false);
  });
});
