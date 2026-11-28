import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDuckingCoordinatorForTests } from './duckingCoordinator';

interface FakeHowlOptions {
  src?: string[];
  sprite: Record<string, [number, number]>;
  volume: number;
  html5?: boolean;
  onload?: () => void;
  onloaderror?: () => void;
}
interface CreatedHowlRecord {
  options: FakeHowlOptions;
  unloaded: boolean;
  lastRate: number | null;
  playedCues: string[];
}
const created: CreatedHowlRecord[] = [];
let autoTriggerOnload = false;

const mockResume = vi.fn(async () => {});
const mockHowler: { ctx: Record<string, unknown>; autoSuspend?: boolean } = {
  ctx: { state: 'suspended', resume: mockResume },
  autoSuspend: true,
};

vi.mock('howler', () => {
  class FakeHowl {
    public record: CreatedHowlRecord;
    constructor(options: FakeHowlOptions) {
      this.record = { options, unloaded: false, lastRate: null, playedCues: [] };
      created.push(this.record);
      if (autoTriggerOnload && typeof options.onload === 'function') {
        options.onload();
      }
    }
    play(cue: string): number {
      this.record.playedCues.push(cue);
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

function buildFakeWebAudioCtx(peakGains?: number[], started?: string[]) {
  const masterGainRecords: Array<{ value: number; connectedTo: unknown }> = [];
  const fakeCtx = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 1.0,
    destination: { kind: 'destination' },
    close: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    createOscillator: vi.fn(() => ({
      type: 'triangle',
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      start: vi.fn(() => started?.push('osc')),
      stop: vi.fn(),
    })),
    createGain: vi.fn(() => {
      const gainObj = {
        value: 1,
        setValueAtTime: vi.fn((val: number) => {
          gainObj.value = val;
        }),
        linearRampToValueAtTime: vi.fn((val: number) => peakGains?.push(val)),
        exponentialRampToValueAtTime: vi.fn(),
      };
      const node = {
        gain: gainObj,
        connect: vi.fn((dest: unknown) => {
          if (dest === fakeCtx.destination) {
            masterGainRecords.push({ value: gainObj.value, connectedTo: dest });
          }
        }),
      };
      return node;
    }),
    createBuffer: vi.fn((_ch: number, len: number, sr: number) => ({
      sampleRate: sr,
      getChannelData: () => new Float32Array(len),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(() => started?.push('noise')),
      stop: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => ({
      type: 'bandpass',
      Q: { setValueAtTime: vi.fn() },
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    })),
  };
  return { fakeCtx, masterGainRecords };
}

describe('X-04 · SFX dựng Howl theo offset trong sfx.json', () => {
  beforeEach(() => {
    created.length = 0;
    autoTriggerOnload = false;
    mockHowler.autoSuspend = true;
    mockHowler.ctx = { state: 'suspended', resume: mockResume };
    resetDuckingCoordinatorForTests();
    vi.resetModules();
  });
  afterEach(() => {
    resetDuckingCoordinatorForTests();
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

  it('TU-03: unlock() gọi AudioContext.resume() khi suspended và đặt audioSession=ambient khi chỉ SFX; syncAudioSession(true) đặt playback', async () => {
    mockResume.mockClear();
    mockHowler.ctx.state = 'suspended';
    const audioSession = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    const { sfxEngine, syncAudioSession } = await import('./sfx');
    sfxEngine.unlock();
    expect(audioSession.type).toBe('ambient');
    expect(mockResume).toHaveBeenCalledTimes(1);
    expect(mockHowler.autoSuspend).toBe(false);

    syncAudioSession(true);
    expect(audioSession.type).toBe('playback');
    syncAudioSession(false);
    expect(audioSession.type).toBe('ambient');
  });
});

describe('Phase 7 · Ngũ cung combo (C5->C6) & âm Foley xúc giác nhẹ (-22 LUFS)', () => {
  beforeEach(() => {
    created.length = 0;
    autoTriggerOnload = false;
    mockHowler.ctx = { state: 'suspended', resume: mockResume };
    resetDuckingCoordinatorForTests();
    vi.resetModules();
  });

  afterEach(() => {
    resetDuckingCoordinatorForTests();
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

  it('playFoley tổng hợp tức thì keycap & pageTurn mức nhẹ (-22 LUFS) qua foleyMasterGain <= 0.89, tắt khi exam / muted / allowFoleySfx=false', async () => {
    const started: string[] = [];
    const peakGains: number[] = [];
    const { fakeCtx, masterGainRecords } = buildFakeWebAudioCtx(peakGains, started);

    mockHowler.ctx = fakeCtx;
    const { playFoley, sfxEngine, FOLEY_MASTER_GAIN_MAX } = await import('./sfx');

    expect(FOLEY_MASTER_GAIN_MAX).toBeLessThanOrEqual(0.89);
    expect(playFoley('keycap', { allowFoleySfx: true })).toBe(true);
    expect(playFoley('pageTurn', { allowFoleySfx: true })).toBe(true);
    expect(started).toEqual(['osc', 'noise']);

    // foleyMasterGain nối destination với trần <= 0.89 (-1 dBFS)
    expect(masterGainRecords).toHaveLength(1);
    expect(masterGainRecords[0].value).toBeLessThanOrEqual(0.89);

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

describe('Atmosphere A2 · Mô hình 2 lớp Howl, 7 cue hệ thống & getSharedAudioContext bền vững', () => {
  beforeEach(() => {
    created.length = 0;
    autoTriggerOnload = false;
    mockHowler.ctx = { state: 'running', resume: mockResume };
    resetDuckingCoordinatorForTests();
    vi.resetModules();
  });

  afterEach(() => {
    resetDuckingCoordinatorForTests();
    vi.unstubAllGlobals();
  });

  it('đổi cả 5 không gian: themeHowl (html5:false) map combo/page cho 5 cue tương tác, 7 cue hệ thống luôn phát ở baseHowl (không rơi về tap)', async () => {
    autoTriggerOnload = true;
    const themeSprite = {
      tap: [80, 120],
      correct: [300, 600],
      wrong: [1000, 400],
      streak: [1600, 900],
      flip: [2600, 300],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('sfx-manifest.json')) {
          return {
            ok: true,
            json: async () => ({
              themes: {
                ocean: { sprite: themeSprite },
                lofi: { sprite: themeSprite },
                brainwave: { sprite: themeSprite },
                phonk: { sprite: themeSprite },
              },
            }),
          };
        }
        return { ok: false };
      }),
    );

    const { sfxEngine } = await import('./sfx');
    sfxEngine.init();
    const baseRecord = created[0];

    for (const space of ['ocean', 'lofi', 'brainwave', 'phonk'] as const) {
      await sfxEngine.setAtmosphereProfile(space);
      const themeRecord = created[created.length - 1];
      expect(themeRecord.options.html5).toBe(false);
      expect(themeRecord.options.src?.[0]).toContain(`vault/atmosphere/sfx/${space}.m4a`);
      expect(themeRecord.options.sprite.combo).toEqual(themeSprite.streak);
      expect(themeRecord.options.sprite.page).toEqual(themeSprite.flip);

      // 5 cue tương tác + alias đi qua themeHowl
      sfxEngine.play('tap');
      sfxEngine.play('combo');
      sfxEngine.play('page');
      expect(themeRecord.playedCues).toEqual(['tap', 'combo', 'page']);

      // 7 cue hệ thống LUÔN đi qua baseHowl đúng tên (không bị rơi về 'tap')
      const baseBefore = baseRecord.playedCues.length;
      const systemCues = [
        'sessionDone',
        'levelUp',
        'tick',
        'countdownEnd',
        'highlight',
        'recordStart',
        'recordStop',
      ] as const;
      for (const cue of systemCues) {
        sfxEngine.play(cue);
      }
      expect(baseRecord.playedCues.slice(baseBefore)).toEqual([...systemCues]);
    }

    // Quay về Bản 0 standard: hủy themeHowl, mọi cue về lại baseHowl
    await sfxEngine.setAtmosphereProfile('standard');
    expect(created[created.length - 1].unloaded).toBe(true);
    const beforeStd = baseRecord.playedCues.length;
    sfxEngine.play('tap');
    expect(baseRecord.playedCues[beforeStd]).toBe('tap');
  });

  it('khi themeHowl chưa tải xong hoặc lỗi mạng -> rơi tức thì về WebAudio 0 KB qua foleyMasterGain', async () => {
    const started: string[] = [];
    const { fakeCtx, masterGainRecords } = buildFakeWebAudioCtx([], started);
    mockHowler.ctx = fakeCtx;
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));

    const { sfxEngine } = await import('./sfx');
    await sfxEngine.setAtmosphereProfile('phonk');

    const id = sfxEngine.play('correct');
    expect(typeof id).toBe('number');
    expect(started.length).toBeGreaterThan(0);
    expect(masterGainRecords).toHaveLength(1);
    expect(masterGainRecords[0].value).toBeLessThanOrEqual(0.89);
  });

  it('getSharedAudioContext() không bị closeStandaloneFoleyCtx() đóng khi Howler khởi tạo sau', async () => {
    const { fakeCtx: standaloneCtx } = buildFakeWebAudioCtx();
    const { fakeCtx: howlerLateCtx } = buildFakeWebAudioCtx();
    // Ban đầu Howler.ctx chưa có đủ hàm WebAudio -> sfx tạo standalone foleyCtx
    mockHowler.ctx = {};
    vi.stubGlobal('window', {
      AudioContext: vi.fn(function () {
        return standaloneCtx;
      }),
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));

    const { sfxEngine } = await import('./sfx');
    const shared = sfxEngine.getSharedAudioContext();
    expect(shared).toBe(standaloneCtx);

    // Sau đó Howler.ctx xuất hiện và init() chạy lại -> KHÔNG được đóng standaloneCtx đã chia sẻ!
    mockHowler.ctx = howlerLateCtx;
    sfxEngine.init();
    expect(standaloneCtx.close).not.toHaveBeenCalled();
    expect(sfxEngine.getSharedAudioContext()).toBe(standaloneCtx);
  });
});
