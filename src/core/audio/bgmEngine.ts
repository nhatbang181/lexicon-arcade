/**
 * Lõi phát nhạc nền & tiếng nền 2 đường (PC/Android WebAudio GainNode vs iOS/iPadOS <audio> thuần).
 *
 * - Đường PC (`canSoftwareVolume === true`): tối đa 2 <audio> cố định (`crossOrigin='anonymous'` đặt trước `src`)
 *   -> `createMediaElementSource` (1x trọn đời) -> `deckGain` -> `masterBgmGain` trên `sfxEngine.getSharedAudioContext()`.
 * - Đường iOS (`canSoftwareVolume === false`): 2 <audio> thuần (1 nhạc + 1 tiếng nền),
 *   CẤM gọi `createMediaElementSource` (tránh WebKit Bug 291892).
 * - Chỉ stream + prefetch bài kế khi còn <= 20s; CẤM `decodeAudioData` cho BGM.
 * - Gọi `warmTrackToCache(url)` không header `Range` để Workbox lưu 200 OK dùng offline.
 */

import type { AtmosphereId } from '../../design/atmosphere/types';
import {
  registerDuckHandler,
  setLongFormPlaybackActive,
  syncAudioSession,
  type DuckState,
} from './duckingCoordinator';
import { sfxEngine } from './sfx';

export interface BgmTrackMeta {
  id: string;
  file: string;
  title: string;
  space: AtmosphereId;
}

export interface BgmAudioElementLike {
  src: string;
  crossOrigin: string | null;
  preload: string;
  loop: boolean;
  volume: number;
  muted: boolean;
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  play(): Promise<void> | void;
  pause(): void;
  load(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface BgmEngineState {
  atmosphere: AtmosphereId;
  canSoftwareVolume: boolean;
  bgmEnabled: boolean;
  ambienceEnabled: boolean;
  bgmVolume: number; // 0..100
  ambienceVolume: number; // 0..100
  isPlaying: boolean;
  currentTrack: BgmTrackMeta | null;
  autoplayBlocked: boolean;
  loadError: boolean;
}

export interface BgmEngineOptions {
  /** Cho phép test tiêm kết quả feature-test PC vs iOS. */
  canSoftwareVolume?: boolean;
  /** Cho phép test tiêm factory tạo <audio>. */
  audioFactory?: () => BgmAudioElementLike;
  /** Cho phép test tiêm AudioContext dùng chung. */
  getAudioContext?: () => AudioContext | null;
  /** Cho phép test tiêm hàm fetch cho warmTrackToCache. */
  fetchFn?: typeof fetch;
  /** Cho phép test tiêm random deterministic (0..1). */
  random?: () => number;
}

const LONG_FORM_SOURCE_ID = 'bgm-engine';
export const PC_MAX_BGM_GAIN = 1.5;
export const AUTO_CROSSFADE_MS = 1200;
export const MANUAL_CROSSFADE_MS = 600;
export const POMODORO_FADE_OUT_MS = 3000;
export const PREFETCH_REMAINING_SEC = 20;

export const BGM_PLAYLISTS: Readonly<Record<AtmosphereId, readonly BgmTrackMeta[]>> = {
  standard: [],
  brainwave: [],
  phonk: [
    { id: 'phonk-1', file: 'phonk-1.m4a', title: 'Đêm Tokyo 1', space: 'phonk' },
    { id: 'phonk-2', file: 'phonk-2.m4a', title: 'Đêm Tokyo 2', space: 'phonk' },
    { id: 'phonk-3', file: 'phonk-3.m4a', title: 'Nhịp Neon 3', space: 'phonk' },
    { id: 'phonk-4', file: 'phonk-4.m4a', title: 'Nhịp Neon 4', space: 'phonk' },
    { id: 'phonk-5', file: 'phonk-5.m4a', title: 'Đường Đêm 5', space: 'phonk' },
    { id: 'phonk-6', file: 'phonk-6.m4a', title: 'Đường Đêm 6', space: 'phonk' },
    { id: 'phonk-7', file: 'phonk-7.m4a', title: 'Ánh Đèn 7', space: 'phonk' },
    { id: 'phonk-8', file: 'phonk-8.m4a', title: 'Ánh Đèn 8', space: 'phonk' },
  ],
  lofi: [
    { id: 'lofi-1', file: 'lofi-1.m4a', title: 'Quán Quen 1', space: 'lofi' },
    { id: 'lofi-2', file: 'lofi-2.m4a', title: 'Quán Quen 2', space: 'lofi' },
    { id: 'lofi-3', file: 'lofi-3.m4a', title: 'Chiều Mưa 3', space: 'lofi' },
    { id: 'lofi-4', file: 'lofi-4.m4a', title: 'Chiều Mưa 4', space: 'lofi' },
    { id: 'lofi-5', file: 'lofi-5.m4a', title: 'Đèn Bàn 5', space: 'lofi' },
    { id: 'lofi-6', file: 'lofi-6.m4a', title: 'Đèn Bàn 6', space: 'lofi' },
    { id: 'lofi-7', file: 'lofi-7.m4a', title: 'Sổ Tay 7', space: 'lofi' },
  ],
  ocean: [
    { id: 'ocean-music-1', file: 'ocean-music-1.m4a', title: 'Biển Nắng 1', space: 'ocean' },
    { id: 'ocean-music-2', file: 'ocean-music-2.m4a', title: 'Biển Nắng 2', space: 'ocean' },
    { id: 'ocean-music-3', file: 'ocean-music-3.m4a', title: 'Gió Biển 3', space: 'ocean' },
    { id: 'ocean-music-4', file: 'ocean-music-4.m4a', title: 'Sóng Sáng 4', space: 'ocean' },
  ],
};

export const AMBIENCE_TRACKS: Readonly<Record<AtmosphereId, readonly string[]>> = {
  standard: [],
  phonk: [],
  lofi: ['rain_library.m4a', 'warm_cafe.m4a'],
  ocean: ['ocean-waves.m4a', 'ocean-wind.m4a'],
  brainwave: ['rain_library.m4a'],
};

function getBaseUrl(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

export function buildBgmAssetUrl(file: string): string {
  return `${getBaseUrl()}vault/atmosphere/bgm/${file}`;
}

/**
 * Feature-test thực tế phát hiện khả năng chỉnh `el.volume` bằng phần mềm (C-AT-05 / BA-16).
 * Trên iOS/iPadOS Safari `el.volume` là read-only (luôn đọc lại 1.0) -> trả `false`.
 */
export function detectSoftwareVolumeSupport(): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

function defaultAudioFactory(): BgmAudioElementLike {
  if (typeof Audio === 'function') {
    return new Audio() as unknown as BgmAudioElementLike;
  }
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    return document.createElement('audio') as unknown as BgmAudioElementLike;
  }
  throw new Error('HTMLAudioElement is unavailable');
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function rampAudioParam(
  param: AudioParam | undefined,
  target: number,
  durationMs: number,
  ctx: AudioContext | null,
): void {
  if (!param) return;
  const now = ctx && typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
  const sec = Math.max(0.01, durationMs / 1000);
  try {
    if (typeof param.cancelScheduledValues === 'function') {
      param.cancelScheduledValues(now);
    }
    const cur = typeof param.value === 'number' && Number.isFinite(param.value) ? param.value : target;
    if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(cur, now);
    }
    if (typeof param.linearRampToValueAtTime === 'function') {
      param.linearRampToValueAtTime(target, now + sec);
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

interface PcDeck {
  audio: BgmAudioElementLike;
  source: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
  wired: boolean;
  track: BgmTrackMeta | null;
  prefetchedForTrackId: string | null;
}

const warmedUrls = new Set<string>();

/**
 * Làm ấm URL bài nhạc vào bộ nhớ đệm Workbox bằng `fetch(url)` KHÔNG có header `Range`
 * để nhận phản hồi `200 OK` trọn gói dùng khi mất mạng (BA-12).
 */
export async function warmTrackToCache(
  url: string,
  fetchImpl?: typeof fetch,
): Promise<boolean> {
  if (!url) return false;
  if (warmedUrls.has(url)) return true;
  const fn = fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fn) return false;
  try {
    const resp = await fn(url, { method: 'GET', credentials: 'same-origin' });
    if (resp && resp.ok && resp.status === 200) {
      warmedUrls.add(url);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function resetWarmedTrackCacheForTests(): void {
  warmedUrls.clear();
}

export class BgmEngine {
  private readonly canSoftwareVolume: boolean;
  private readonly audioFactory: () => BgmAudioElementLike;
  private readonly getAudioContextFn: () => AudioContext | null;
  private readonly fetchFn?: typeof fetch;
  private readonly random: () => number;

  private atmosphere: AtmosphereId = 'standard';
  private bgmEnabled = false;
  private ambienceEnabled = false;
  private bgmVolume = 45;
  private ambienceVolume = 35;
  private isPlaying = false;
  private autoplayBlocked = false;
  private loadError = false;

  // Playlist queue state (shuffle without immediate repeat)
  private queue: BgmTrackMeta[] = [];
  private history: BgmTrackMeta[] = [];
  private currentTrack: BgmTrackMeta | null = null;
  private lastPlayedTrackId: string | null = null;

  // PC path: max 2 fixed BGM decks + up to 2 fixed ambience decks
  private bgmDecks: [PcDeck | null, PcDeck | null] = [null, null];
  private activeDeckIndex: 0 | 1 = 0;
  private masterBgmGain: GainNode | null = null;
  private masterAmbienceGain: GainNode | null = null;
  private wiredCtx: AudioContext | null = null;

  // Ambience decks (PC supports up to 2 layered tracks e.g. ocean waves + wind; iOS uses 1 pure <audio>)
  private ambienceDecks: PcDeck[] = [];

  // Ducking state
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
  private pausedByDuckBgm = false;
  private pausedByDuckAmbience = false;
  private unsubscribeDuck: (() => void) | null = null;

  private listeners = new Set<(state: BgmEngineState) => void>();
  private fadeOutTimer: ReturnType<typeof setTimeout> | null = null;
  private prefetchTimer: ReturnType<typeof setTimeout> | null = null;
  private mediaSessionBound = false;
  private destroyed = false;

  constructor(options: BgmEngineOptions = {}) {
    this.canSoftwareVolume = options.canSoftwareVolume ?? detectSoftwareVolumeSupport();
    this.audioFactory = options.audioFactory ?? defaultAudioFactory;
    this.getAudioContextFn = options.getAudioContext ?? (() => sfxEngine.getSharedAudioContext());
    this.fetchFn = options.fetchFn;
    this.random = options.random ?? Math.random;

    this.unsubscribeDuck = registerDuckHandler((state) => {
      this.handleDuckChange(state);
    });
  }

  public isSoftwareVolumeSupported(): boolean {
    return this.canSoftwareVolume;
  }

  public getState(): BgmEngineState {
    return {
      atmosphere: this.atmosphere,
      canSoftwareVolume: this.canSoftwareVolume,
      bgmEnabled: this.bgmEnabled,
      ambienceEnabled: this.ambienceEnabled,
      bgmVolume: this.bgmVolume,
      ambienceVolume: this.ambienceVolume,
      isPlaying: this.isPlaying,
      currentTrack: this.currentTrack ? { ...this.currentTrack } : null,
      autoplayBlocked: this.autoplayBlocked,
      loadError: this.loadError,
    };
  }

  public subscribe(listener: (state: BgmEngineState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getState();
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // ignore
      }
    }
  }

  private syncLongFormSession(): void {
    const active = this.isPlaying && (this.bgmEnabled || this.ambienceEnabled);
    setLongFormPlaybackActive(LONG_FORM_SOURCE_ID, active);
    syncAudioSession();
  }

  private computeTargetBgmGain(): number {
    const rawGain = (clamp(this.bgmVolume, 0, 100) / 100) * PC_MAX_BGM_GAIN;
    const capped = this.duckState.readingCap
      ? Math.min(rawGain, this.duckState.pcCeiling)
      : rawGain;
    return Math.max(0, capped * this.duckState.pcGainMultiplier);
  }

  private computeTargetAmbienceGain(): number {
    const rawGain = (clamp(this.ambienceVolume, 0, 100) / 100) * PC_MAX_BGM_GAIN;
    return Math.max(0, rawGain * this.duckState.pcGainMultiplier);
  }

  private ensurePcMasterGains(ctx: AudioContext): boolean {
    if (!this.canSoftwareVolume) return false;
    if (this.wiredCtx === ctx && this.masterBgmGain && this.masterAmbienceGain) {
      return true;
    }
    if (typeof ctx.createGain !== 'function') return false;
    this.wiredCtx = ctx;
    this.masterBgmGain = ctx.createGain();
    this.masterBgmGain.gain.value = this.computeTargetBgmGain();
    this.masterBgmGain.connect(ctx.destination);

    this.masterAmbienceGain = ctx.createGain();
    this.masterAmbienceGain.gain.value = this.computeTargetAmbienceGain();
    this.masterAmbienceGain.connect(ctx.destination);
    return true;
  }

  private wireDeckToPcGraph(deck: PcDeck, isAmbience: boolean): void {
    if (!this.canSoftwareVolume || deck.wired) return;
    const ctx = this.getAudioContextFn();
    if (!ctx || typeof ctx.createMediaElementSource !== 'function') return;
    if (!this.ensurePcMasterGains(ctx)) return;

    try {
      const source = ctx.createMediaElementSource(deck.audio as unknown as HTMLMediaElement);
      const gain = ctx.createGain();
      gain.gain.value = isAmbience ? 1 : 0;
      source.connect(gain);
      const master = isAmbience ? this.masterAmbienceGain : this.masterBgmGain;
      if (master) gain.connect(master);
      deck.source = source;
      deck.gain = gain;
      deck.wired = true;
    } catch {
      // Nếu môi trường không hỗ trợ MediaElementAudioSourceNode, giữ phát trực tiếp
    }
  }

  private createDeck(isAmbience: boolean, deckIdx: 0 | 1): PcDeck {
    const audio = this.audioFactory();
    // QUAN TRỌNG: crossOrigin='anonymous' PHẢI đặt TRƯỚC src trên đường PC (CORS WebAudio)
    if (this.canSoftwareVolume) {
      try {
        audio.crossOrigin = 'anonymous';
      } catch {
        // ignore
      }
    }
    audio.preload = 'metadata';
    audio.loop = isAmbience;

    const deck: PcDeck = {
      audio,
      source: null,
      gain: null,
      wired: false,
      track: null,
      prefetchedForTrackId: null,
    };

    if (!isAmbience) {
      audio.addEventListener('timeupdate', () => {
        if (this.destroyed) return;
        if (this.bgmDecks[this.activeDeckIndex] !== deck) return;
        this.maybePrefetchNext(deck);
      });
      audio.addEventListener('ended', () => {
        if (this.destroyed) return;
        if (this.bgmDecks[this.activeDeckIndex] !== deck) return;
        if (!this.isPlaying || !this.bgmEnabled) return;
        void this.playNextTrack(AUTO_CROSSFADE_MS);
      });
      audio.addEventListener('error', () => {
        if (this.destroyed) return;
        if (this.bgmDecks[this.activeDeckIndex] !== deck) return;
        this.loadError = true;
        this.emit();
      });
    } else {
      audio.addEventListener('error', () => {
        if (this.destroyed) return;
        this.loadError = true;
        this.emit();
      });
    }

    if (!isAmbience) {
      this.bgmDecks[deckIdx] = deck;
    }
    return deck;
  }

  private getOrCreateBgmDeck(index: 0 | 1): PcDeck {
    // Trên iOS chỉ dùng tối đa 1 <audio> BGM (cộng 1 <audio> ambience = tổng 2 <audio> thuần)
    const effectiveIdx: 0 | 1 = this.canSoftwareVolume ? index : 0;
    const existing = this.bgmDecks[effectiveIdx];
    if (existing) return existing;
    return this.createDeck(false, effectiveIdx);
  }

  private getOrCreateAmbienceDeck(index: number): PcDeck {
    const maxDecks = this.canSoftwareVolume ? 2 : 1;
    const idx = Math.min(index, maxDecks - 1);
    if (this.ambienceDecks[idx]) return this.ambienceDecks[idx];
    const deck = this.createDeck(true, 0);
    this.ambienceDecks[idx] = deck;
    return deck;
  }

  private refillShuffledQueue(space: AtmosphereId): void {
    const tracks = BGM_PLAYLISTS[space];
    if (!tracks || tracks.length === 0) {
      this.queue = [];
      return;
    }
    const copy = [...tracks];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    // Tránh lặp lại đúng bài vừa phát liền trước
    if (copy.length > 1 && this.lastPlayedTrackId && copy[0].id === this.lastPlayedTrackId) {
      const swapIdx = 1 + Math.floor(this.random() * (copy.length - 1));
      const tmp = copy[0];
      copy[0] = copy[swapIdx];
      copy[swapIdx] = tmp;
    }
    this.queue = copy;
  }

  private peekNextTrack(): BgmTrackMeta | null {
    if (this.queue.length === 0) {
      this.refillShuffledQueue(this.atmosphere);
    }
    return this.queue[0] ?? null;
  }

  private dequeueNextTrack(): BgmTrackMeta | null {
    if (this.queue.length === 0) {
      this.refillShuffledQueue(this.atmosphere);
    }
    const next = this.queue.shift() ?? null;
    if (next) {
      this.lastPlayedTrackId = next.id;
    }
    return next;
  }

  private maybePrefetchNext(activeDeck: PcDeck): void {
    const track = activeDeck.track;
    if (!track) return;
    const dur = activeDeck.audio.duration;
    const cur = activeDeck.audio.currentTime;
    if (!Number.isFinite(dur) || dur <= 0) return;
    const remaining = dur - cur;
    if (remaining > PREFETCH_REMAINING_SEC) return;
    if (activeDeck.prefetchedForTrackId === track.id) return;

    const upcoming = this.peekNextTrack();
    if (!upcoming) return;
    activeDeck.prefetchedForTrackId = track.id;

    const url = buildBgmAssetUrl(upcoming.file);
    void warmTrackToCache(url, this.fetchFn);

    // Trên PC chuẩn bị sẵn deck dự phòng (preload metadata/auto, không decodeAudioData!)
    if (this.canSoftwareVolume) {
      const standbyIdx: 0 | 1 = this.activeDeckIndex === 0 ? 1 : 0;
      const standby = this.getOrCreateBgmDeck(standbyIdx);
      if (standby.audio.paused && standby.audio.src !== url) {
        standby.audio.crossOrigin = 'anonymous';
        standby.audio.preload = 'auto';
        standby.audio.src = url;
      }
    }
  }

  private updateMediaSession(track: BgmTrackMeta | null): void {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      mediaSession?: {
        metadata?: unknown;
        playbackState?: 'none' | 'paused' | 'playing';
        setActionHandler?: (action: string, handler: (() => void) | null) => void;
      };
    };
    const ms = nav.mediaSession;
    if (!ms) return;

    try {
      if (track && typeof MediaMetadata === 'function') {
        ms.metadata = new MediaMetadata({
          title: track.title,
          artist: 'IceElse',
          album: 'Không gian học',
        });
      }
      ms.playbackState = this.isPlaying ? 'playing' : 'paused';

      if (!this.mediaSessionBound && typeof ms.setActionHandler === 'function') {
        this.mediaSessionBound = true;
        ms.setActionHandler('play', () => {
          void this.resume();
        });
        ms.setActionHandler('pause', () => {
          this.pause();
        });
        ms.setActionHandler('nexttrack', () => {
          void this.next();
        });
        ms.setActionHandler('previoustrack', () => {
          void this.prev();
        });
      }
    } catch {
      // Môi trường test hoặc trình duyệt không hỗ trợ MediaSession đầy đủ
    }
  }

  public async configure(params: {
    atmosphere: AtmosphereId;
    bgmEnabled: boolean;
    ambienceEnabled: boolean;
    bgmVolume?: number;
    ambienceVolume?: number;
  }): Promise<void> {
    if (this.destroyed) return;
    this.clearFadeOutTimer();

    const prevSpace = this.atmosphere;
    const spaceChanged = prevSpace !== params.atmosphere;
    this.atmosphere = params.atmosphere;
    this.bgmEnabled = params.bgmEnabled;
    this.ambienceEnabled = params.ambienceEnabled;
    if (typeof params.bgmVolume === 'number') {
      this.bgmVolume = clamp(params.bgmVolume, 0, 100);
    }
    if (typeof params.ambienceVolume === 'number') {
      this.ambienceVolume = clamp(params.ambienceVolume, 0, 100);
    }

    if (this.atmosphere === 'standard' || (!this.bgmEnabled && !this.ambienceEnabled)) {
      this.stop();
      return;
    }

    if (spaceChanged) {
      this.queue = [];
      this.history = [];
      this.loadError = false;
    }

    this.applyVolumeGains(160);

    const hasBgm = BGM_PLAYLISTS[this.atmosphere].length > 0;
    const hasAmb = AMBIENCE_TRACKS[this.atmosphere].length > 0;
    const willPlayBgm = this.bgmEnabled && hasBgm;
    const willPlayAmb = this.ambienceEnabled && hasAmb;

    if (!willPlayBgm && !willPlayAmb) {
      this.isPlaying = false;
      this.pausedByDuckBgm = false;
      this.pausedByDuckAmbience = false;
      this.pauseBgmElements(false);
      this.pauseAmbienceElements(false);
      this.syncLongFormSession();
      this.emit();
      return;
    }

    this.isPlaying = true;
    this.syncLongFormSession();

    if (willPlayBgm) {
      if (spaceChanged || !this.currentTrack || this.bgmDecks[this.activeDeckIndex]?.audio.paused) {
        await this.playNextTrack(AUTO_CROSSFADE_MS);
      }
    } else {
      this.pauseBgmElements(false);
    }

    if (willPlayAmb) {
      await this.startAmbienceLayers(spaceChanged);
    } else {
      this.pauseAmbienceElements(false);
    }

    this.handleDuckChange(this.duckState);
    this.emit();
  }

  private async playTrackOnDeck(track: BgmTrackMeta, crossfadeMs: number): Promise<boolean> {
    const url = buildBgmAssetUrl(track.file);
    void warmTrackToCache(url, this.fetchFn);

    const prevIdx = this.activeDeckIndex;
    const nextIdx: 0 | 1 = this.canSoftwareVolume ? (prevIdx === 0 ? 1 : 0) : 0;
    const prevDeck = this.bgmDecks[prevIdx];
    const nextDeck = this.getOrCreateBgmDeck(nextIdx);

    if (this.canSoftwareVolume) {
      nextDeck.audio.crossOrigin = 'anonymous';
    }
    if (nextDeck.audio.src !== url) {
      nextDeck.audio.src = url;
    }
    nextDeck.audio.preload = 'auto';
    nextDeck.audio.currentTime = 0;
    nextDeck.track = track;
    nextDeck.prefetchedForTrackId = null;

    if (this.canSoftwareVolume) {
      this.wireDeckToPcGraph(nextDeck, false);
      const ctx = this.getAudioContextFn();
      if (ctx && (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted')) {
        void ctx.resume().catch(() => {});
      }
    }

    this.currentTrack = track;
    this.activeDeckIndex = nextIdx;
    this.loadError = false;

    // Nếu đang bị exam / speaking_mic / iOS duck chặn phát thì chuẩn bị bài nhưng không gọi play()
    const blockedNow = this.canSoftwareVolume
      ? this.duckState.pcShouldPause
      : this.duckState.iosShouldPauseBgm;
    if (blockedNow) {
      this.pausedByDuckBgm = true;
      this.updateMediaSession(track);
      this.emit();
      return false;
    }

    try {
      const res = nextDeck.audio.play();
      if (res && typeof (res as Promise<void>).then === 'function') {
        await res;
      }
      this.autoplayBlocked = false;
    } catch (err) {
      const name = (err as { name?: string } | null)?.name;
      if (name === 'NotAllowedError') {
        this.autoplayBlocked = true;
      } else {
        this.loadError = true;
      }
      this.emit();
      return false;
    }

    if (this.canSoftwareVolume) {
      const ctx = this.getAudioContextFn();
      if (nextDeck.gain) {
        rampAudioParam(nextDeck.gain.gain, 1, crossfadeMs, ctx);
      }
      if (prevDeck && prevDeck !== nextDeck) {
        if (prevDeck.gain) {
          rampAudioParam(prevDeck.gain.gain, 0, crossfadeMs, ctx);
        }
        const deckToPause = prevDeck;
        setTimeout(() => {
          if (this.bgmDecks[this.activeDeckIndex] !== deckToPause) {
            try {
              deckToPause.audio.pause();
            } catch {
              // ignore
            }
          }
        }, crossfadeMs + 40);
      }
    }

    this.updateMediaSession(track);
    this.emit();
    return true;
  }

  private async playNextTrack(crossfadeMs: number): Promise<boolean> {
    if (this.currentTrack && this.currentTrack.space === this.atmosphere) {
      this.history.push(this.currentTrack);
      if (this.history.length > 20) this.history.shift();
    }
    const next = this.dequeueNextTrack();
    if (!next) return false;
    return this.playTrackOnDeck(next, crossfadeMs);
  }

  public async next(): Promise<boolean> {
    if (this.destroyed || !this.bgmEnabled || BGM_PLAYLISTS[this.atmosphere].length === 0) {
      return false;
    }
    this.isPlaying = true;
    this.syncLongFormSession();
    return this.playNextTrack(MANUAL_CROSSFADE_MS);
  }

  public async prev(): Promise<boolean> {
    if (this.destroyed || !this.bgmEnabled || BGM_PLAYLISTS[this.atmosphere].length === 0) {
      return false;
    }
    const prevTrack = this.history.pop();
    if (!prevTrack || prevTrack.space !== this.atmosphere) {
      return this.playNextTrack(MANUAL_CROSSFADE_MS);
    }
    this.isPlaying = true;
    this.syncLongFormSession();
    return this.playTrackOnDeck(prevTrack, MANUAL_CROSSFADE_MS);
  }

  private async startAmbienceLayers(spaceChanged: boolean): Promise<void> {
    const files = AMBIENCE_TRACKS[this.atmosphere];
    if (!files || files.length === 0) {
      this.pauseAmbienceElements(false);
      return;
    }
    // Trên iOS dùng đúng 1 <audio> ambience (+ 1 <audio> BGM = tổng 2 <audio> thuần)
    const activeFiles = this.canSoftwareVolume ? files.slice(0, 2) : files.slice(0, 1);

    for (let i = 0; i < this.ambienceDecks.length; i++) {
      if (i >= activeFiles.length) {
        try {
          this.ambienceDecks[i].audio.pause();
        } catch {
          // ignore
        }
      }
    }

    const blockedNow = this.canSoftwareVolume
      ? this.duckState.pcShouldPause
      : this.duckState.iosShouldPauseAmbience;

    for (let i = 0; i < activeFiles.length; i++) {
      const url = buildBgmAssetUrl(activeFiles[i]);
      void warmTrackToCache(url, this.fetchFn);
      const deck = this.getOrCreateAmbienceDeck(i);
      if (this.canSoftwareVolume) {
        deck.audio.crossOrigin = 'anonymous';
      }
      if (spaceChanged || deck.audio.src !== url) {
        deck.audio.src = url;
      }
      deck.audio.loop = true;
      deck.audio.preload = 'auto';

      if (this.canSoftwareVolume) {
        this.wireDeckToPcGraph(deck, true);
      }

      if (blockedNow) {
        this.pausedByDuckAmbience = true;
        continue;
      }

      try {
        const res = deck.audio.play();
        if (res && typeof (res as Promise<void>).then === 'function') {
          await res;
        }
        this.autoplayBlocked = false;
      } catch (err) {
        const name = (err as { name?: string } | null)?.name;
        if (name === 'NotAllowedError') {
          this.autoplayBlocked = true;
        } else {
          this.loadError = true;
        }
      }
    }
  }

  public setBgmVolume(percent: number): void {
    this.bgmVolume = clamp(Math.round(percent), 0, 100);
    this.applyVolumeGains(80);
    this.emit();
  }

  public setAmbienceVolume(percent: number): void {
    this.ambienceVolume = clamp(Math.round(percent), 0, 100);
    this.applyVolumeGains(80);
    this.emit();
  }

  private applyVolumeGains(rampMs: number): void {
    if (!this.canSoftwareVolume) return;
    const ctx = this.getAudioContextFn();
    if (this.masterBgmGain) {
      rampAudioParam(this.masterBgmGain.gain, this.computeTargetBgmGain(), rampMs, ctx);
    }
    if (this.masterAmbienceGain) {
      rampAudioParam(this.masterAmbienceGain.gain, this.computeTargetAmbienceGain(), rampMs, ctx);
    }
  }

  public pause(): void {
    this.clearFadeOutTimer();
    this.isPlaying = false;
    this.pausedByDuckBgm = false;
    this.pausedByDuckAmbience = false;
    // KHÔNG gọi .load() khi chỉ tạm dừng (C-AT-17)
    this.pauseBgmElements(false);
    this.pauseAmbienceElements(false);
    this.syncLongFormSession();
    this.updateMediaSession(this.currentTrack);
    this.emit();
  }

  public async resume(): Promise<void> {
    if (this.destroyed || this.atmosphere === 'standard') return;
    const willPlayBgm = this.bgmEnabled && BGM_PLAYLISTS[this.atmosphere].length > 0;
    const willPlayAmb = this.ambienceEnabled && AMBIENCE_TRACKS[this.atmosphere].length > 0;
    if (!willPlayBgm && !willPlayAmb) return;
    this.clearFadeOutTimer();
    this.isPlaying = true;
    this.syncLongFormSession();

    if (this.bgmEnabled && BGM_PLAYLISTS[this.atmosphere].length > 0) {
      const deck = this.bgmDecks[this.activeDeckIndex];
      if (!deck || !deck.audio.src) {
        await this.playNextTrack(MANUAL_CROSSFADE_MS);
      } else if (!(this.canSoftwareVolume ? this.duckState.pcShouldPause : this.duckState.iosShouldPauseBgm)) {
        try {
          const res = deck.audio.play();
          if (res && typeof (res as Promise<void>).then === 'function') await res;
          this.autoplayBlocked = false;
        } catch (err) {
          if ((err as { name?: string } | null)?.name === 'NotAllowedError') {
            this.autoplayBlocked = true;
          }
        }
      }
    }

    if (this.ambienceEnabled && AMBIENCE_TRACKS[this.atmosphere].length > 0) {
      await this.startAmbienceLayers(false);
    }

    this.applyVolumeGains(160);
    this.updateMediaSession(this.currentTrack);
    this.emit();
  }

  /**
   * Dừng hẳn (gọi `.load()` trên iOS/Safari để giải phóng kết nối stream khi dừng hẳn — C-AT-17).
   */
  public stop(): void {
    this.clearFadeOutTimer();
    this.isPlaying = false;
    this.pausedByDuckBgm = false;
    this.pausedByDuckAmbience = false;
    this.pauseBgmElements(true);
    this.pauseAmbienceElements(true);
    this.currentTrack = null;
    this.syncLongFormSession();
    this.updateMediaSession(null);
    this.emit();
  }

  /**
   * Hẹn tắt nhạc kiểu Pomodoro: giảm dần êm trong 3s rồi dừng hẳn.
   */
  public fadeOutAndStop(durationMs = POMODORO_FADE_OUT_MS): void {
    this.clearFadeOutTimer();
    if (!this.isPlaying) {
      this.stop();
      return;
    }
    if (this.canSoftwareVolume) {
      const ctx = this.getAudioContextFn();
      if (this.masterBgmGain) rampAudioParam(this.masterBgmGain.gain, 0, durationMs, ctx);
      if (this.masterAmbienceGain) rampAudioParam(this.masterAmbienceGain.gain, 0, durationMs, ctx);
      this.fadeOutTimer = setTimeout(() => {
        this.fadeOutTimer = null;
        this.stop();
      }, durationMs);
    } else {
      this.stop();
    }
  }

  private clearFadeOutTimer(): void {
    if (this.fadeOutTimer) {
      clearTimeout(this.fadeOutTimer);
      this.fadeOutTimer = null;
    }
    if (this.prefetchTimer) {
      clearTimeout(this.prefetchTimer);
      this.prefetchTimer = null;
    }
  }

  private pauseBgmElements(resetWithLoad: boolean): void {
    for (const deck of this.bgmDecks) {
      if (!deck) continue;
      try {
        deck.audio.pause();
        if (resetWithLoad) {
          deck.audio.src = '';
          deck.audio.load();
        }
      } catch {
        // ignore
      }
    }
  }

  private pauseAmbienceElements(resetWithLoad: boolean): void {
    for (const deck of this.ambienceDecks) {
      try {
        deck.audio.pause();
        if (resetWithLoad) {
          deck.audio.src = '';
          deck.audio.load();
        }
      } catch {
        // ignore
      }
    }
  }

  private handleDuckChange(state: DuckState): void {
    this.duckState = state;
    if (!this.isPlaying) return;

    if (this.canSoftwareVolume) {
      // Đường PC: luôn ramp GainNode (<= 80ms khi speaking_mic, 12% khi listening/vocab_tts, <= 20% khi readingCap)
      this.applyVolumeGains(state.rampMs);

      if (state.pcShouldPause) {
        if (!this.pausedByDuckBgm) {
          this.pausedByDuckBgm = true;
          this.pauseBgmElements(false);
        }
        if (!this.pausedByDuckAmbience) {
          this.pausedByDuckAmbience = true;
          this.pauseAmbienceElements(false);
        }
      } else {
        if (this.pausedByDuckBgm && this.bgmEnabled) {
          this.pausedByDuckBgm = false;
          const active = this.bgmDecks[this.activeDeckIndex];
          if (active && active.audio.src) {
            void Promise.resolve(active.audio.play()).catch(() => {});
          }
        }
        if (this.pausedByDuckAmbience && this.ambienceEnabled) {
          this.pausedByDuckAmbience = false;
          for (const d of this.ambienceDecks) {
            if (d.audio.src) void Promise.resolve(d.audio.play()).catch(() => {});
          }
        }
      }
      return;
    }

    // Đường iOS: <audio> thuần — pause() ở listening/speaking_mic/exam, giữ nguyên -24 LUFS ở vocab_tts
    if (state.iosShouldPauseBgm) {
      if (!this.pausedByDuckBgm) {
        this.pausedByDuckBgm = true;
        this.pauseBgmElements(false);
      }
    } else if (this.pausedByDuckBgm && this.bgmEnabled) {
      this.pausedByDuckBgm = false;
      const active = this.bgmDecks[this.activeDeckIndex];
      if (active && active.audio.src) {
        void Promise.resolve(active.audio.play()).catch(() => {});
      }
    }

    if (state.iosShouldPauseAmbience) {
      if (!this.pausedByDuckAmbience) {
        this.pausedByDuckAmbience = true;
        this.pauseAmbienceElements(false);
      }
    } else if (this.pausedByDuckAmbience && this.ambienceEnabled) {
      this.pausedByDuckAmbience = false;
      for (const d of this.ambienceDecks) {
        if (d.audio.src) void Promise.resolve(d.audio.play()).catch(() => {});
      }
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    if (this.unsubscribeDuck) {
      this.unsubscribeDuck();
      this.unsubscribeDuck = null;
    }
    this.listeners.clear();
  }
}

let singletonInstance: BgmEngine | null = null;

export function getBgmEngine(): BgmEngine {
  if (!singletonInstance) {
    singletonInstance = new BgmEngine();
  }
  return singletonInstance;
}

export function resetBgmEngineForTests(): void {
  if (singletonInstance) {
    singletonInstance.destroy();
    singletonInstance = null;
  }
  resetWarmedTrackCacheForTests();
}
