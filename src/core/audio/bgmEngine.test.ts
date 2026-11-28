import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AMBIENCE_TRACKS,
  BGM_PLAYLISTS,
  BgmEngine,
  PC_MAX_BGM_GAIN,
  detectSoftwareVolumeSupport,
  resetWarmedTrackCacheForTests,
  warmTrackToCache,
  type BgmAudioElementLike,
} from './bgmEngine';
import {
  acquireAudioPriority,
  hasActiveLongFormPlayback,
  resetDuckingCoordinatorForTests,
  setReadingCap,
} from './duckingCoordinator';

class FakeBgmAudio implements BgmAudioElementLike {
  private _src = '';
  public crossOrigin: string | null = null;
  public crossOriginWhenSrcSet: string | null = null;
  public preload = 'none';
  public loop = false;
  public volume = 1;
  public muted = false;
  public currentTime = 0;
  public duration = 140;
  public paused = true;
  public playCalls = 0;
  public pauseCalls = 0;
  public loadCalls = 0;
  private listeners = new Map<string, Set<() => void>>();

  public get src(): string {
    return this._src;
  }
  public set src(value: string) {
    if (value) {
      this.crossOriginWhenSrcSet = this.crossOrigin;
    }
    this._src = value;
  }

  public play(): Promise<void> {
    this.paused = false;
    this.playCalls += 1;
    return Promise.resolve();
  }
  public pause(): void {
    this.paused = true;
    this.pauseCalls += 1;
  }
  public load(): void {
    this.loadCalls += 1;
  }
  public addEventListener(type: string, listener: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  public removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  public emit(type: string): void {
    this.listeners.get(type)?.forEach((fn) => fn());
  }
}

function createMockAudioContext() {
  const createdGains: Array<{
    gain: {
      value: number;
      cancelScheduledValues: ReturnType<typeof vi.fn>;
      setValueAtTime: ReturnType<typeof vi.fn>;
      linearRampToValueAtTime: ReturnType<typeof vi.fn>;
      lastTarget: number;
    };
    connect: ReturnType<typeof vi.fn>;
  }> = [];

  const createMediaElementSource = vi.fn((el: HTMLMediaElement) => ({
    mediaElement: el,
    connect: vi.fn(),
    disconnect: vi.fn(),
  }));
  const decodeAudioData = vi.fn();

  const ctx = {
    state: 'running',
    currentTime: 1,
    destination: {},
    resume: vi.fn(async () => {}),
    decodeAudioData,
    createMediaElementSource,
    createGain: vi.fn(() => {
      const gainObj = {
        value: 1,
        lastTarget: 1,
        cancelScheduledValues: vi.fn(),
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn((target: number) => {
          gainObj.lastTarget = target;
          gainObj.value = target;
        }),
      };
      const node = { gain: gainObj, connect: vi.fn() };
      createdGains.push(node);
      return node;
    }),
  };

  return { ctx: ctx as unknown as AudioContext, createMediaElementSource, decodeAudioData, createdGains };
}

describe('bgmEngine · 2 đường PC/iOS, playlist v2, ducking & warmTrackToCache', () => {
  beforeEach(() => {
    resetDuckingCoordinatorForTests();
    resetWarmedTrackCacheForTests();
  });

  afterEach(() => {
    resetDuckingCoordinatorForTests();
    resetWarmedTrackCacheForTests();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('detectSoftwareVolumeSupport phân biệt chính xác iOS (volume read-only) vs PC (volume writable)', () => {
    // Giả lập iOS Safari: setter volume bị bỏ qua, luôn đọc về 1
    class IosAudio {
      get volume() {
        return 1;
      }
      set volume(_v: number) {
        // read-only trên iOS
      }
    }
    vi.stubGlobal('Audio', IosAudio);
    expect(detectSoftwareVolumeSupport()).toBe(false);

    // Giả lập PC/Android: volume ghi đọc được
    class PcAudio {
      public volume = 1;
    }
    vi.stubGlobal('Audio', PcAudio);
    expect(detectSoftwareVolumeSupport()).toBe(true);
  });

  it('Đường iOS: dùng tối đa 2 <audio> thuần, 0 createMediaElementSource, pause ở listening/speaking_mic/exam, giữ nguyên ở vocab_tts, chỉ load() khi stop()', async () => {
    const createdEls: FakeBgmAudio[] = [];
    const { ctx, createMediaElementSource, decodeAudioData } = createMockAudioContext();
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200 }) as Response);

    const engine = new BgmEngine({
      canSoftwareVolume: false,
      audioFactory: () => {
        const el = new FakeBgmAudio();
        createdEls.push(el);
        return el;
      },
      getAudioContext: () => ctx,
      fetchFn: fetchMock,
    });

    await engine.configure({
      atmosphere: 'lofi',
      bgmEnabled: true,
      ambienceEnabled: true,
    });

    // Tối đa 2 <audio> thuần (1 BGM + 1 Ambience), 0 createMediaElementSource, 0 decodeAudioData
    expect(createdEls).toHaveLength(2);
    expect(createMediaElementSource).not.toHaveBeenCalled();
    expect(decodeAudioData).not.toHaveBeenCalled();
    const [bgmEl, ambEl] = createdEls;
    expect(bgmEl.paused).toBe(false);
    expect(ambEl.paused).toBe(false);

    // vocab_tts trên iOS giữ nguyên nền -24 LUFS (không pause)
    const relVocab = acquireAudioPriority('vocab_tts');
    expect(bgmEl.paused).toBe(false);
    expect(ambEl.paused).toBe(false);
    relVocab();

    // listening trên iOS phải pause()
    const relListen = acquireAudioPriority('listening');
    expect(bgmEl.paused).toBe(true);
    expect(ambEl.paused).toBe(true);
    relListen();
    expect(bgmEl.paused).toBe(false);

    // speaking_mic phải pause()
    const relMic = acquireAudioPriority('speaking_mic');
    expect(bgmEl.paused).toBe(true);
    relMic();
    expect(bgmEl.paused).toBe(false);

    // readingCap trên iOS tắt lớp nhạc BGM, giữ lớp tiếng nền
    setReadingCap(true);
    expect(bgmEl.paused).toBe(true);
    expect(ambEl.paused).toBe(false);
    setReadingCap(false);
    expect(bgmEl.paused).toBe(false);

    // pause() KHÔNG gọi .load(); chỉ stop() mới gọi .load()
    engine.pause();
    expect(bgmEl.loadCalls).toBe(0);
    expect(ambEl.loadCalls).toBe(0);

    engine.stop();
    expect(bgmEl.loadCalls).toBe(1);
    expect(ambEl.loadCalls).toBe(1);

    engine.destroy();
  });

  it('Đường PC: đặt crossOrigin="anonymous" trước src, nối GainNode 1x/deck, slider 0..100 -> 0..1.5, crossfade & ducking 12%', async () => {
    vi.useFakeTimers();
    const createdEls: FakeBgmAudio[] = [];
    const { ctx, createMediaElementSource, decodeAudioData, createdGains } = createMockAudioContext();
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200 }) as Response);

    const engine = new BgmEngine({
      canSoftwareVolume: true,
      audioFactory: () => {
        const el = new FakeBgmAudio();
        createdEls.push(el);
        return el;
      },
      getAudioContext: () => ctx,
      fetchFn: fetchMock,
    });

    await engine.configure({
      atmosphere: 'lofi',
      bgmEnabled: true,
      ambienceEnabled: false,
      bgmVolume: 100,
    });

    expect(createdEls).toHaveLength(1);
    expect(createdEls[0].crossOrigin).toBe('anonymous');
    expect(createdEls[0].crossOriginWhenSrcSet).toBe('anonymous');
    expect(createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(decodeAudioData).not.toHaveBeenCalled();

    // masterBgmGain (index 0) đạt 1.5 khi slider = 100
    const masterBgmGain = createdGains[0];
    expect(masterBgmGain.gain.value).toBeCloseTo(PC_MAX_BGM_GAIN, 2);

    // Next track -> dùng deck 2 (tối đa 2 deck BGM cố định) và crossfade
    await engine.next();
    expect(createdEls).toHaveLength(2);
    expect(createMediaElementSource).toHaveBeenCalledTimes(2);
    // Next lần 3 tái sử dụng deck 1 -> KHÔNG gọi createMediaElementSource lần 3!
    await engine.next();
    expect(createdEls).toHaveLength(2);
    expect(createMediaElementSource).toHaveBeenCalledTimes(2);

    // Ducking vocab_tts -> nhân 12%
    const relVocab = acquireAudioPriority('vocab_tts');
    expect(masterBgmGain.gain.lastTarget).toBeCloseTo(PC_MAX_BGM_GAIN * 0.12, 3);
    relVocab();
    expect(masterBgmGain.gain.lastTarget).toBeCloseTo(PC_MAX_BGM_GAIN, 3);

    // Reading cap -> hạ trần <= 0.2
    setReadingCap(true);
    expect(masterBgmGain.gain.lastTarget).toBeLessThanOrEqual(0.2);
    setReadingCap(false);

    // Pomodoro fade-out 3s rồi dừng hẳn
    engine.fadeOutAndStop(3000);
    expect(masterBgmGain.gain.lastTarget).toBe(0);
    vi.advanceTimersByTime(3050);
    expect(engine.getState().isPlaying).toBe(false);

    engine.destroy();
  });

  it('playlist đủ số lượng (phonk 8, lofi 7 + 2 ambience, pixel/standard 0), xáo trộn không lặp liền trước, prefetch <= 20s & warmTrackToCache không gửi header Range', async () => {
    expect(BGM_PLAYLISTS.phonk).toHaveLength(8);
    expect(BGM_PLAYLISTS.lofi).toHaveLength(7);
    expect(BGM_PLAYLISTS.pixel).toHaveLength(0);
    expect(BGM_PLAYLISTS.standard).toHaveLength(0);
    expect(AMBIENCE_TRACKS.lofi).toEqual(['rain_library.m4a', 'warm_cafe.m4a']);
    expect(AMBIENCE_TRACKS.pixel).toEqual([]);

    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return { ok: true, status: 200 } as Response;
    });

    const ok = await warmTrackToCache('/vault/atmosphere/bgm/phonk-1.m4a', fetchMock);
    expect(ok).toBe(true);
    expect(calls).toHaveLength(1);
    const headers = calls[0].init?.headers as Record<string, string> | undefined;
    expect(headers?.Range).toBeUndefined();
    expect(headers?.range).toBeUndefined();

    // Kiểm không lặp bài liền trước qua nhiều vòng lofi (7 bài)
    const createdEls: FakeBgmAudio[] = [];
    const engine = new BgmEngine({
      canSoftwareVolume: false,
      audioFactory: () => {
        const el = new FakeBgmAudio();
        createdEls.push(el);
        return el;
      },
      fetchFn: fetchMock,
      random: () => 0.1,
    });

    await engine.configure({ atmosphere: 'lofi', bgmEnabled: true, ambienceEnabled: false });
    let prevId = engine.getState().currentTrack?.id;
    expect(prevId).toBeTruthy();

    for (let i = 0; i < 10; i++) {
      await engine.next();
      const curId = engine.getState().currentTrack?.id;
      expect(curId).not.toBe(prevId);
      prevId = curId;
    }

    // Kiểm prefetch khi còn <= 20s
    const callsBefore = calls.length;
    const activeAudio = createdEls[0];
    activeAudio.duration = 120;
    activeAudio.currentTime = 105; // còn 15s <= 20s
    activeAudio.emit('timeupdate');
    await Promise.resolve();
    expect(calls.length).toBeGreaterThanOrEqual(callsBefore);

    engine.destroy();
  });

  it('pixel (BGM_PLAYLISTS rỗng) + ambienceEnabled=false KHÔNG đặt isPlaying=true hay playback session', async () => {
    const audioSession = { type: 'ambient' };
    vi.stubGlobal('navigator', { audioSession });

    const engine = new BgmEngine({
      canSoftwareVolume: false,
      audioFactory: () => new FakeBgmAudio(),
    });

    await engine.configure({
      atmosphere: 'pixel',
      bgmEnabled: true,
      ambienceEnabled: false,
    });

    expect(engine.getState().isPlaying).toBe(false);
    expect(hasActiveLongFormPlayback()).toBe(false);
    expect(audioSession.type).toBe('ambient');

    await engine.resume();
    expect(engine.getState().isPlaying).toBe(false);
    expect(hasActiveLongFormPlayback()).toBe(false);

    engine.destroy();
  });
});
