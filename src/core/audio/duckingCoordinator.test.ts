import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acquireAudioPriority,
  getActiveAudioPriority,
  getCurrentDuckState,
  isReadingCapActive,
  registerDuckHandler,
  resetDuckingCoordinatorForTests,
  setLongFormPlaybackActive,
  setReadingCap,
  syncAudioSession,
  type DuckState,
} from './duckingCoordinator';
import { AudioRecorder, type MediaRecorderLike, type MediaStreamLike } from '../speech/recorder';
import { createTrackPlayer, type AudioElementLike } from './trackPlayer';

class MockMediaRecorder implements MediaRecorderLike {
  public state: 'inactive' | 'recording' | 'paused' = 'inactive';
  public mimeType = 'audio/webm';
  public ondataavailable: ((event: { data: Blob }) => void) | null = null;
  public onstop: (() => void) | null = null;
  public onerror: ((event: unknown) => void) | null = null;
  public start(): void {
    this.state = 'recording';
  }
  public stop(): void {
    this.state = 'inactive';
    this.onstop?.();
  }
}

class SimpleMockAudio implements AudioElementLike {
  public src = '';
  public currentTime = 0;
  public duration = 120;
  public playbackRate = 1;
  public volume = 1;
  public muted = false;
  public preload = 'none';
  public paused = true;
  private listeners = new Map<string, Set<() => void>>();
  public play(): Promise<void> {
    this.paused = false;
    return Promise.resolve();
  }
  public pause(): void {
    this.paused = true;
  }
  public load(): void {}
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

describe('duckingCoordinator · Thứ bậc ưu tiên, Reading Cap & release an toàn', () => {
  beforeEach(() => {
    resetDuckingCoordinatorForTests();
  });

  afterEach(() => {
    resetDuckingCoordinatorForTests();
    vi.unstubAllGlobals();
  });

  it('áp đúng thứ bậc ưu tiên: exam > speaking_mic > listening > vocab_tts', () => {
    const history: DuckState[] = [];
    const unsub = registerDuckHandler((st) => history.push(st));

    const relVocab = acquireAudioPriority('vocab_tts');
    expect(getActiveAudioPriority()).toBe('vocab_tts');
    expect(getCurrentDuckState().pcGainMultiplier).toBeLessThanOrEqual(0.12);
    expect(getCurrentDuckState().iosShouldPauseBgm).toBe(false);

    const relListen = acquireAudioPriority('listening');
    expect(getActiveAudioPriority()).toBe('listening');
    expect(getCurrentDuckState().pcGainMultiplier).toBeLessThanOrEqual(0.12);
    expect(getCurrentDuckState().iosShouldPauseBgm).toBe(true);

    const relMic = acquireAudioPriority('speaking_mic');
    expect(getActiveAudioPriority()).toBe('speaking_mic');
    expect(getCurrentDuckState().pcGainMultiplier).toBe(0);
    expect(getCurrentDuckState().rampMs).toBeLessThanOrEqual(80);
    expect(getCurrentDuckState().pcShouldPause).toBe(true);
    expect(getCurrentDuckState().iosShouldPauseBgm).toBe(true);

    const relExam = acquireAudioPriority('exam');
    expect(getActiveAudioPriority()).toBe('exam');
    expect(getCurrentDuckState().pcGainMultiplier).toBe(0);
    expect(getCurrentDuckState().pcShouldPause).toBe(true);

    // Nhả exam -> rơi xuống speaking_mic
    relExam();
    expect(getActiveAudioPriority()).toBe('speaking_mic');

    // Nhả speaking_mic -> rơi xuống listening
    relMic();
    expect(getActiveAudioPriority()).toBe('listening');

    // Nhả listening -> rơi xuống vocab_tts
    relListen();
    expect(getActiveAudioPriority()).toBe('vocab_tts');

    // Nhả vocab_tts -> về bình thường với ramp hồi 400ms
    relVocab();
    expect(getActiveAudioPriority()).toBeNull();
    const last = history[history.length - 1];
    expect(last.pcGainMultiplier).toBe(1);
    expect(last.rampMs).toBe(400);

    // Gọi release lần 2 không lỗi (idempotent)
    relVocab();
    expect(getActiveAudioPriority()).toBeNull();
    unsub();
  });

  it('readingCap hạ trần PC <= 20% và tạm dừng lớp nhạc iOS (vẫn giữ lớp tiếng nền)', () => {
    expect(isReadingCapActive()).toBe(false);
    setReadingCap(true);
    expect(isReadingCapActive()).toBe(true);

    const state = getCurrentDuckState();
    expect(state.readingCap).toBe(true);
    expect(state.pcCeiling).toBeLessThanOrEqual(0.2);
    expect(state.iosShouldPauseBgm).toBe(true);
    expect(state.iosShouldPauseAmbience).toBe(false);

    setReadingCap(false);
    expect(getCurrentDuckState().pcCeiling).toBe(1);
    expect(getCurrentDuckState().iosShouldPauseBgm).toBe(false);
  });

  it('recorder.ts chiếm speaking_mic TRƯỚC getUserMedia và luôn release kể cả khi getUserMedia reject', async () => {
    const events: string[] = [];
    const unsub = registerDuckHandler((st) => {
      events.push(st.activeReason ?? 'none');
    });

    // Ca 1: getUserMedia bị từ chối -> vẫn phải chiếm trước rồi nhả sạch ở catch
    const rejectedRecorder = new AudioRecorder({
      isTypeSupported: () => true,
      getUserMedia: async () => {
        events.push(`gum:${getActiveAudioPriority()}`);
        throw Object.assign(new Error('Denied'), { name: 'NotAllowedError' });
      },
      mediaRecorderFactory: () => new MockMediaRecorder(),
    });

    await expect(rejectedRecorder.start()).rejects.toThrow('Denied');
    expect(events).toContain('gum:speaking_mic');
    expect(getActiveAudioPriority()).toBeNull();

    // Ca 2: ghi âm thành công rồi stop / cancel / dispose đều nhả
    const mockStream: MediaStreamLike = { getTracks: () => [{ stop: vi.fn() }] };
    const okRecorder = new AudioRecorder({
      isTypeSupported: () => true,
      getUserMedia: async () => {
        expect(getActiveAudioPriority()).toBe('speaking_mic');
        return mockStream;
      },
      mediaRecorderFactory: () => new MockMediaRecorder(),
    });

    await okRecorder.start();
    expect(getActiveAudioPriority()).toBe('speaking_mic');
    await okRecorder.stop();
    expect(getActiveAudioPriority()).toBeNull();

    await okRecorder.start();
    expect(getActiveAudioPriority()).toBe('speaking_mic');
    okRecorder.cancel();
    expect(getActiveAudioPriority()).toBeNull();

    await okRecorder.start();
    expect(getActiveAudioPriority()).toBe('speaking_mic');
    okRecorder.dispose();
    expect(getActiveAudioPriority()).toBeNull();

    unsub();
  });

  it('trackPlayer chiếm listening khi play() và nhả khi pause / ended / destroy', async () => {
    const audio = new SimpleMockAudio();
    const player = createTrackPlayer({ audioFactory: () => audio });
    player.load('/audio/l1.mp3');
    audio.emit('loadedmetadata');

    await player.play();
    expect(getActiveAudioPriority()).toBe('listening');

    player.pause();
    expect(getActiveAudioPriority()).toBeNull();

    await player.play();
    expect(getActiveAudioPriority()).toBe('listening');
    audio.emit('ended');
    expect(getActiveAudioPriority()).toBeNull();

    await player.play();
    expect(getActiveAudioPriority()).toBe('listening');
    player.destroy();
    expect(getActiveAudioPriority()).toBeNull();
  });

  it('syncAudioSession đặt ambient khi chỉ SFX và playback khi có nguồn dài, cấm transient', () => {
    const audioSession = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession });

    expect(syncAudioSession()).toBe('ambient');
    expect(audioSession.type).toBe('ambient');

    setLongFormPlaybackActive('bgm-test', true);
    expect(syncAudioSession()).toBe('playback');
    expect(audioSession.type).toBe('playback');

    setLongFormPlaybackActive('bgm-test', false);
    expect(syncAudioSession()).toBe('ambient');
    expect(audioSession.type).toBe('ambient');
    expect(audioSession.type).not.toBe('transient');
  });
});
