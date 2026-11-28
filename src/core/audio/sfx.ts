import { Howl, Howler } from 'howler';
import type { AtmosphereId } from '../../design/atmosphere/types';
import { getCurrentFxCapabilities } from '../../design/fx/fxTier';
import { syncAudioSession } from './duckingCoordinator';

export { syncAudioSession };

export type CanonicalSfxCue =
  | 'tap'
  | 'correct'
  | 'wrong'
  | 'streak'
  | 'sessionDone'
  | 'levelUp'
  | 'tick'
  | 'countdownEnd'
  | 'flip'
  | 'highlight'
  | 'recordStart'
  | 'recordStop';

export type AliasSfxCue =
  | 'combo'
  | 'reveal'
  | 'timeup'
  | 'goal'
  | 'levelup'
  | 'record_start'
  | 'record_stop'
  | 'page';

export type SfxName = CanonicalSfxCue | AliasSfxCue;

export type SfxSpriteMap = Record<string, [number, number]>;

export interface SfxCueMetadata {
  name: CanonicalSfxCue;
  alias?: AliasSfxCue;
  label: string;
  descriptionVi: string;
}

export const CANONICAL_SFX_CUES: readonly SfxCueMetadata[] = [
  { name: 'tap', label: 'tap', descriptionVi: 'Bấm nút, chọn đáp án (≤ 60ms)' },
  { name: 'correct', label: 'correct', descriptionVi: 'Đáp án đúng, 2 nốt sáng' },
  { name: 'wrong', label: 'wrong', descriptionVi: 'Đáp án sai, trầm mềm (-4 dB)' },
  { name: 'streak', alias: 'combo', label: 'streak', descriptionVi: 'Chuỗi combo x3 / x5' },
  { name: 'sessionDone', alias: 'goal', label: 'sessionDone', descriptionVi: 'Hoàn thành phiên / mục tiêu ngày' },
  { name: 'levelUp', alias: 'levelup', label: 'levelUp', descriptionVi: 'Lên level / mốc lớn' },
  { name: 'tick', label: 'tick', descriptionVi: 'Đếm ngược 10 giây cuối (40%)' },
  { name: 'countdownEnd', alias: 'timeup', label: 'countdownEnd', descriptionVi: 'Hết giờ làm bài' },
  { name: 'flip', alias: 'page', label: 'flip', descriptionVi: 'Lật thẻ từ, chuyển câu' },
  { name: 'highlight', alias: 'reveal', label: 'highlight', descriptionVi: 'Highlight bằng chứng / hiện đáp án' },
  { name: 'recordStart', alias: 'record_start', label: 'recordStart', descriptionVi: 'Bắt đầu ghi âm Speaking' },
  { name: 'recordStop', alias: 'record_stop', label: 'recordStop', descriptionVi: 'Dừng ghi âm Speaking' },
] as const;

export const DEFAULT_SFX_SPRITE: SfxSpriteMap = {
  tap: [0, 20],
  correct: [132, 260],
  wrong: [512, 104],
  streak: [736, 320],
  combo: [736, 320],
  sessionDone: [1176, 490],
  goal: [1176, 490],
  levelUp: [1787, 412],
  levelup: [1787, 412],
  tick: [2319, 27],
  countdownEnd: [2465, 120],
  timeup: [2465, 120],
  flip: [2705, 140],
  page: [2705, 140],
  highlight: [2965, 240],
  reveal: [2965, 240],
  recordStart: [3325, 150],
  record_start: [3325, 150],
  recordStop: [3595, 150],
  record_stop: [3595, 150],
};

/** 5 cue tương tác (+ 2 alias) được phép ghi đè bởi lớp `themeHowl` hoặc fallback WebAudio 0 KB. */
export const THEME_INTERACTIVE_CUES: ReadonlySet<SfxName> = new Set<SfxName>([
  'tap',
  'correct',
  'wrong',
  'streak',
  'combo',
  'flip',
  'page',
]);

/** 7 cue hệ thống (+ alias) LUÔN phát bằng `baseHowl` ở cả 5 không gian. */
export const SYSTEM_SFX_CUES: ReadonlySet<SfxName> = new Set<SfxName>([
  'sessionDone',
  'goal',
  'levelUp',
  'levelup',
  'tick',
  'countdownEnd',
  'timeup',
  'highlight',
  'reveal',
  'recordStart',
  'record_start',
  'recordStop',
  'record_stop',
]);

export interface PlaySfxOptions {
  rate?: number;
  /** Chuỗi combo hiện tại: tăng +1 bán cung mỗi bậc, tối đa +12 rồi quay về 0 (13-ANIMATION §0). */
  combo?: number;
  /** Thang cao độ combo: 'chromatic' (mặc định cũ) hoặc 'pentatonic' (ngũ cung ấm C5→C6, 02-CO-CHE §4.1). */
  scale?: 'chromatic' | 'pentatonic';
  /** Biến thiên ngẫu nhiên ±4% để âm không lặp máy móc (mặc định bật cho tap/flip/page). */
  jitter?: boolean;
  examMode?: boolean;
  blockedBySpeechOrTrack?: boolean;
}

export type FoleyCue = 'keycap' | 'pageTurn';

export interface PlayFoleyOptions {
  examMode?: boolean;
  blockedBySpeechOrTrack?: boolean;
  /** Cho phép test/caller chủ động truyền cờ allowFoleySfx thay vì đọc từ FxTier. */
  allowFoleySfx?: boolean;
}

interface ThemeManifestFile {
  themes?: Partial<
    Record<
      Exclude<AtmosphereId, 'standard'>,
      {
        src?: string;
        sprite?: SfxSpriteMap;
      }
    >
  >;
}

const MAX_CONCURRENT_VOICES = 2;
const JITTER_CUES = new Set<SfxName>(['tap', 'flip', 'page']);

/**
 * Thang ngũ cung ấm (02-CO-CHE §4.1): C5 → D5 → E5 → G5 → A5 → C6 (bán cung [0, 2, 4, 7, 9, 12]).
 * Không tăng âm lượng gây chói tai; neo trần tại +12 bán cung (C6 = 2.0x).
 */
export const PENTATONIC_COMBO_SEMITONES = [0, 2, 4, 7, 9, 12] as const;

/** Biên độ chuẩn hoá tương đương mức nhẹ -22 LUFS cho Foley xúc giác. */
const FOLEY_TARGET_GAIN = 0.08;

/** Trần master gain <= -1 dBFS (10^(-1/20) ≈ 0.89125 -> khóa 0.89). */
export const FOLEY_MASTER_GAIN_MAX = 0.89;

/**
 * Tính hệ số cao độ theo combo (13-ANIMATION §0):
 * tăng 1 bán cung (2^(1/12)) mỗi bậc combo, tối đa +12 bán cung (2.0x) rồi quay về 1.0x.
 */
export function computeComboRate(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 0) return 1;
  const semitone = Math.floor(combo) % 13;
  return Number(Math.pow(2, semitone / 12).toFixed(4));
}

/**
 * Tính hệ số cao độ combo theo thang ngũ cung ấm C5 → D5 → E5 → G5 → A5 → C6 (02-CO-CHE §4.1).
 * Giữ trần C6 (2.0x) ở các mốc combo cao hơn, tránh gắt hoặc hụt quãng đột ngột.
 */
export function computePentatonicComboRate(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 0) return 1;
  const idx = Math.min(Math.floor(combo), PENTATONIC_COMBO_SEMITONES.length - 1);
  const semitone = PENTATONIC_COMBO_SEMITONES[idx];
  return Number(Math.pow(2, semitone / 12).toFixed(4));
}

function getBaseUrl(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

function disableHowlerAutoSuspendSafely(): void {
  try {
    if (Howler && typeof Howler === 'object') {
      (Howler as { autoSuspend?: boolean }).autoSuspend = false;
    }
  } catch {
    // An toàn với mock Howler bị đóng băng trong unit test
  }
}

function normalizeThemeCue(name: SfxName): 'tap' | 'correct' | 'wrong' | 'streak' | 'flip' {
  if (name === 'combo') return 'streak';
  if (name === 'page') return 'flip';
  if (name === 'correct' || name === 'wrong' || name === 'streak' || name === 'flip') return name;
  return 'tap';
}

interface SynthProfileSpec {
  wave: OscillatorType;
  tapFreq: [number, number];
  correctFreqs: [number, number];
  wrongFreq: [number, number];
  streakFreqs: [number, number, number];
  flipFreq: [number, number];
}

const THEME_SYNTH_PROFILES: Readonly<Record<Exclude<AtmosphereId, 'standard'>, SynthProfileSpec>> = {
  ocean: {
    wave: 'sine',
    tapFreq: [520, 390],
    correctFreqs: [587, 880],
    wrongFreq: [280, 210],
    streakFreqs: [523, 659, 987],
    flipFreq: [440, 620],
  },
  lofi: {
    wave: 'triangle',
    tapFreq: [320, 170],
    correctFreqs: [440, 660],
    wrongFreq: [220, 165],
    streakFreqs: [392, 494, 740],
    flipFreq: [360, 260],
  },
  brainwave: {
    wave: 'sine',
    tapFreq: [432, 360],
    correctFreqs: [432, 648],
    wrongFreq: [240, 192],
    streakFreqs: [432, 540, 864],
    flipFreq: [380, 512],
  },
  phonk: {
    wave: 'sawtooth',
    tapFreq: [240, 95],
    correctFreqs: [494, 740],
    wrongFreq: [180, 110],
    streakFreqs: [440, 587, 880],
    flipFreq: [310, 465],
  },
};

class SfxEngine {
  private howl: Howl | null = null;
  private spriteMap: SfxSpriteMap = { ...DEFAULT_SFX_SPRITE };

  // Lớp 2: Theme Howl nạp lười riêng cho 5 cue tương tác
  private atmosphere: AtmosphereId = 'standard';
  private themeHowl: Howl | null = null;
  private themeSpriteMap: SfxSpriteMap | null = null;
  private themeHowlReady = false;
  private themeHowlFailed = false;
  private themeLoadToken = 0;
  private themeManifestCache: ThemeManifestFile | null = null;
  private themeManifestPromise: Promise<ThemeManifestFile | null> | null = null;
  private syntheticVoiceSeq = 10_000;

  private volumePercent = 60; // 0..100, default 60% per docs/10-MOTION-AND-SOUND.md §3
  private muted = false;
  private examMode = false;
  private blocked = false;
  private manifestPromise: Promise<SfxSpriteMap> | null = null;
  private lifecycleBound = false;
  private activeVoices: Array<{ id: number; endsAt: number; target: 'base' | 'theme' }> = [];

  // Shared AudioContext & foleyMasterGain (<= -1 dBFS)
  private foleyCtx: AudioContext | null = null;
  private sharedCtx: AudioContext | null = null;
  private sharedCtxIssued = false;
  private foleyMasterGain: GainNode | null = null;
  private foleyMasterGainCtx: AudioContext | null = null;
  private foleyNoiseBuffer: AudioBuffer | null = null;

  private closeStandaloneFoleyCtx(): void {
    if (!this.foleyCtx) return;
    // BẢO VỆ: không bao giờ đóng AudioContext đã chia sẻ cho bgmEngine / ambientSynth!
    if (this.sharedCtxIssued && this.foleyCtx === this.sharedCtx) {
      return;
    }
    const stale = this.foleyCtx;
    this.foleyCtx = null;
    this.foleyNoiseBuffer = null;
    if (this.foleyMasterGainCtx === stale) {
      this.foleyMasterGain = null;
      this.foleyMasterGainCtx = null;
    }
    try {
      if (stale.state !== 'closed' && typeof stale.close === 'function') {
        void stale.close().catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  /**
   * Trả về 1 `AudioContext` duy nhất dùng chung giữa SFX/Foley, `bgmEngine` và `ambientSynth`.
   * Không bao giờ bị `closeStandaloneFoleyCtx()` đóng giữa chừng khi đã cấp phát.
   */
  public getSharedAudioContext(): AudioContext | null {
    disableHowlerAutoSuspendSafely();
    if (this.sharedCtx && this.sharedCtx.state !== 'closed') {
      this.sharedCtxIssued = true;
      return this.sharedCtx;
    }
    const ctx = this.getWebAudioContext();
    if (ctx) {
      this.sharedCtx = ctx;
      this.sharedCtxIssued = true;
    }
    return ctx;
  }

  private getWebAudioContext(): AudioContext | null {
    try {
      // Nếu đã cấp sharedCtx sống thì luôn dùng lại đúng context đó
      if (this.sharedCtx && this.sharedCtx.state !== 'closed') {
        return this.sharedCtx;
      }
      // Ưu tiên khởi tạo & dùng chung duy nhất 1 AudioContext của Howler
      if (!this.howl) {
        this.init();
      }
      const howlerCtx = (Howler as { ctx?: AudioContext } | undefined)?.ctx;
      if (
        howlerCtx &&
        howlerCtx.state !== 'closed' &&
        typeof howlerCtx.createGain === 'function' &&
        typeof howlerCtx.createOscillator === 'function'
      ) {
        if (this.foleyCtx && this.foleyCtx !== howlerCtx) {
          this.closeStandaloneFoleyCtx();
        }
        return howlerCtx;
      }
      if (this.foleyCtx && this.foleyCtx.state !== 'closed') return this.foleyCtx;
      if (typeof window === 'undefined') return null;
      const AudioCtor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (typeof AudioCtor !== 'function') return null;
      this.foleyCtx = new AudioCtor();
      return this.foleyCtx;
    } catch {
      return null;
    }
  }

  private ensureFoleyMasterGain(ctx: AudioContext): GainNode | null {
    if (this.foleyMasterGain && this.foleyMasterGainCtx === ctx) {
      return this.foleyMasterGain;
    }
    if (typeof ctx.createGain !== 'function') return null;
    try {
      const master = ctx.createGain();
      const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      if (master.gain) {
        if (typeof master.gain.setValueAtTime === 'function') {
          master.gain.setValueAtTime(FOLEY_MASTER_GAIN_MAX, now);
        }
        master.gain.value = FOLEY_MASTER_GAIN_MAX;
      }
      master.connect(ctx.destination);
      this.foleyMasterGain = master;
      this.foleyMasterGainCtx = ctx;
      return master;
    } catch {
      return null;
    }
  }

  public getFoleyMasterGain(): GainNode | null {
    const ctx = this.getWebAudioContext();
    if (!ctx) return this.foleyMasterGain;
    return this.ensureFoleyMasterGain(ctx);
  }

  private getPaperNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.foleyNoiseBuffer && this.foleyNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.foleyNoiseBuffer;
    }
    if (typeof ctx.createBuffer !== 'function') return null;
    const length = Math.max(512, Math.floor(ctx.sampleRate * 0.07));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Softly shaped pink-ish paper rustle impulse
      const t = i / length;
      const env = Math.sin(Math.PI * t);
      channel[i] = (Math.random() * 2 - 1) * env;
    }
    this.foleyNoiseBuffer = buf;
    return buf;
  }

  private buildHowl(): Howl | null {
    const base = getBaseUrl();
    try {
      return new Howl({
        src: [`${base}assets/sfx/sfx.webm`, `${base}assets/sfx/sfx.mp3`],
        sprite: this.spriteMap,
        volume: this.muted ? 0 : this.volumePercent / 100,
        preload: true,
        html5: false,
      });
    } catch {
      return null;
    }
  }

  /**
   * Safari iOS (TU-03, BA-04): phục hồi AudioContext từ 'suspended'/'interrupted'
   * và đồng bộ audioSession ('ambient' khi chỉ SFX, 'playback' khi có BGM/synth/trackPlayer).
   */
  public resumeAudioContext(): void {
    syncAudioSession();
    try {
      const ctx =
        this.sharedCtx ??
        (Howler as { ctx?: { state?: string; resume?: () => Promise<void> } } | undefined)?.ctx;
      if (ctx && (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {
          // Bỏ qua nếu chưa có thao tác chạm
        });
      }
    } catch {
      // Môi trường không có Web Audio (test node)
    }
  }

  public unlock(): void {
    this.init();
    this.resumeAudioContext();
  }

  private bindLifecycleListeners(): void {
    if (this.lifecycleBound) return;
    this.lifecycleBound = true;
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.resumeAudioContext();
        }
      });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pageshow', () => this.resumeAudioContext());
      window.addEventListener('touchend', () => this.resumeAudioContext(), { passive: true });
    }
  }

  public init(): void {
    disableHowlerAutoSuspendSafely();
    syncAudioSession();
    this.bindLifecycleListeners();
    if (this.howl) return;
    // The first cue must be playable at once, so build with the built-in offsets,
    // then rebuild if `sfx.json` turns out to differ (X-04).
    this.howl = this.buildHowl();
    const howlerCtx = (Howler as { ctx?: AudioContext } | undefined)?.ctx;
    if (howlerCtx && this.foleyCtx && this.foleyCtx !== howlerCtx) {
      this.closeStandaloneFoleyCtx();
    }
    void this.syncManifest();
  }

  public syncManifest(): Promise<SfxSpriteMap> {
    if (!this.manifestPromise) this.manifestPromise = this.loadManifest();
    return this.manifestPromise;
  }

  private async loadManifest(): Promise<SfxSpriteMap> {
    const base = getBaseUrl();
    try {
      if (typeof fetch !== 'function') return this.spriteMap;
      const resp = await fetch(`${base}assets/sfx/sfx.json`);
      if (!resp.ok) return this.spriteMap;
      const data = (await resp.json()) as { sprite?: SfxSpriteMap };
      if (data && data.sprite && typeof data.sprite === 'object') {
        const merged: SfxSpriteMap = { ...DEFAULT_SFX_SPRITE, ...data.sprite };
        const changed = JSON.stringify(merged) !== JSON.stringify(this.spriteMap);
        this.spriteMap = merged;
        // A Howl keeps the sprite map it was constructed with: rebuild it so new offsets take effect.
        if (changed && this.howl) {
          const stale = this.howl;
          this.howl = this.buildHowl();
          this.activeVoices = this.activeVoices.filter((v) => v.target !== 'base');
          try {
            stale.unload();
          } catch {
            // Ignore: the stale instance is being discarded anyway
          }
        }
      }
    } catch {
      // Fallback to built-in DEFAULT_SFX_SPRITE if offline or in unit test
    }
    return this.spriteMap;
  }

  private async loadThemeManifest(): Promise<ThemeManifestFile | null> {
    if (this.themeManifestCache) return this.themeManifestCache;
    if (!this.themeManifestPromise) {
      this.themeManifestPromise = (async () => {
        try {
          if (typeof fetch !== 'function') return null;
          const resp = await fetch(`${getBaseUrl()}vault/atmosphere/sfx/sfx-manifest.json`);
          if (!resp.ok) return null;
          const parsed = (await resp.json()) as ThemeManifestFile;
          if (parsed && typeof parsed === 'object') {
            this.themeManifestCache = parsed;
            return parsed;
          }
          return null;
        } catch {
          return null;
        } finally {
          if (!this.themeManifestCache) {
            this.themeManifestPromise = null;
          }
        }
      })();
    }
    return this.themeManifestPromise;
  }

  private unloadThemeHowl(): void {
    const stale = this.themeHowl;
    this.themeHowl = null;
    this.themeSpriteMap = null;
    this.themeHowlReady = false;
    this.themeHowlFailed = false;
    this.activeVoices = this.activeVoices.filter((v) => v.target !== 'theme');
    if (stale) {
      try {
        stale.unload();
      } catch {
        // ignore
      }
    }
  }

  public getAtmosphereProfile(): AtmosphereId {
    return this.atmosphere;
  }

  /**
   * Mô hình 2 lớp `Howl`:
   * - Giữ nguyên `baseHowl` (và `this.spriteMap`) cho 7 cue hệ thống và Bản 0 (`standard`).
   * - Nạp lười `themeHowl` (`html5: false`, `${base}vault/atmosphere/sfx/${id}.m4a` + `sfx-manifest.json`)
   *   CHỈ cho 5 cue tương tác (`tap`, `correct`, `wrong`, `streak`/`combo`, `flip`/`page`).
   * - Trước khi tải xong hoặc khi lỗi mạng -> rơi tức thì về bộ tổng hợp WebAudio 0 KB tương ứng.
   */
  public async setAtmosphereProfile(id: AtmosphereId): Promise<void> {
    if (id === this.atmosphere && (id === 'standard' || this.themeHowl)) {
      return;
    }
    const token = ++this.themeLoadToken;
    this.atmosphere = id;
    this.unloadThemeHowl();

    if (id === 'standard') {
      return;
    }

    const manifest = await this.loadThemeManifest();
    if (token !== this.themeLoadToken || this.atmosphere !== id) {
      return;
    }

    const themeEntry = manifest?.themes?.[id];
    const rawSprite = themeEntry?.sprite;
    if (!rawSprite || typeof rawSprite !== 'object') {
      this.themeHowlFailed = true;
      return;
    }

    const mappedSprite: SfxSpriteMap = {};
    for (const [k, v] of Object.entries(rawSprite)) {
      if (THEME_INTERACTIVE_CUES.has(k as SfxName)) {
        mappedSprite[k] = v;
      }
    }
    if (mappedSprite.streak && !mappedSprite.combo) {
      mappedSprite.combo = mappedSprite.streak;
    }
    if (mappedSprite.flip && !mappedSprite.page) {
      mappedSprite.page = mappedSprite.flip;
    }

    const srcPath = `${getBaseUrl()}vault/atmosphere/sfx/${id}.m4a`;
    try {
      let loadedDuringCtor = false;
      const howl = new Howl({
        src: [srcPath],
        sprite: mappedSprite,
        volume: this.muted ? 0 : this.volumePercent / 100,
        preload: true,
        html5: false,
        onload: () => {
          if (token !== this.themeLoadToken) return;
          if (!this.themeHowl || this.themeHowl === howl) {
            loadedDuringCtor = true;
            this.themeHowlReady = true;
            this.themeHowlFailed = false;
          }
        },
        onloaderror: () => {
          if (token !== this.themeLoadToken) return;
          if (!this.themeHowl || this.themeHowl === howl) {
            this.themeHowlReady = false;
            this.themeHowlFailed = true;
          }
        },
      });
      this.themeSpriteMap = mappedSprite;
      this.themeHowl = howl;
      if (loadedDuringCtor) {
        this.themeHowlReady = true;
        this.themeHowlFailed = false;
      } else {
        const stateFn = (howl as unknown as { state?: () => string }).state;
        if (typeof stateFn === 'function' && stateFn.call(howl) === 'loaded') {
          this.themeHowlReady = true;
        }
      }
    } catch {
      this.themeHowlFailed = true;
    }
  }

  public getSpriteMap(): SfxSpriteMap {
    return this.spriteMap;
  }

  public setVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this.volumePercent = clamped;
    const gain = this.muted ? 0 : clamped / 100;
    if (this.howl) {
      this.howl.volume(gain);
    }
    if (this.themeHowl) {
      this.themeHowl.volume(gain);
    }
  }

  public getVolume(): number {
    return this.volumePercent;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const gain = muted ? 0 : this.volumePercent / 100;
    if (this.howl) {
      this.howl.mute(muted);
      this.howl.volume(gain);
    }
    if (this.themeHowl) {
      this.themeHowl.mute(muted);
      this.themeHowl.volume(gain);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setExamMode(exam: boolean): void {
    this.examMode = exam;
  }

  public setBlocked(blocked: boolean): void {
    this.blocked = blocked;
  }

  public getActiveVoiceCount(now = Date.now()): number {
    this.activeVoices = this.activeVoices.filter((v) => v.endsAt > now);
    return this.activeVoices.length;
  }

  private playThemeWebAudioFallback(
    space: Exclude<AtmosphereId, 'standard'>,
    name: SfxName,
    rate: number,
  ): number | null {
    const ctx = this.getWebAudioContext();
    if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') {
      return null;
    }
    const master = this.ensureFoleyMasterGain(ctx);
    if (!master) return null;

    try {
      if ((ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {});
      }
      const profile = THEME_SYNTH_PROFILES[space];
      const cue = normalizeThemeCue(name);
      const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      const peakGain = Math.min(FOLEY_TARGET_GAIN * 1.4, FOLEY_TARGET_GAIN * 1.4 * (this.volumePercent / 100));
      if (peakGain <= 0) return null;

      const scheduleTone = (freqStart: number, freqEnd: number, startOffset: number, durSec: number, gainScale = 1) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = profile.wave;
        const t0 = now + startOffset;
        const t1 = t0 + durSec;
        osc.frequency.setValueAtTime(Math.max(40, freqStart * rate), t0);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * rate), t1);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(Math.min(FOLEY_MASTER_GAIN_MAX, peakGain * gainScale), t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t1);

        osc.connect(gain);
        gain.connect(master);
        osc.start(t0);
        osc.stop(t1 + 0.005);
      };

      if (cue === 'tap') {
        scheduleTone(profile.tapFreq[0], profile.tapFreq[1], 0, 0.045, 0.85);
      } else if (cue === 'correct') {
        scheduleTone(profile.correctFreqs[0], profile.correctFreqs[0] * 1.02, 0, 0.09, 1);
        scheduleTone(profile.correctFreqs[1], profile.correctFreqs[1] * 1.02, 0.08, 0.14, 1);
      } else if (cue === 'wrong') {
        scheduleTone(profile.wrongFreq[0], profile.wrongFreq[1], 0, 0.14, 0.75);
      } else if (cue === 'streak') {
        scheduleTone(profile.streakFreqs[0], profile.streakFreqs[0], 0, 0.08, 0.9);
        scheduleTone(profile.streakFreqs[1], profile.streakFreqs[1], 0.07, 0.09, 0.95);
        scheduleTone(profile.streakFreqs[2], profile.streakFreqs[2], 0.14, 0.16, 1);
      } else {
        scheduleTone(profile.flipFreq[0], profile.flipFreq[1], 0, 0.07, 0.8);
      }

      return ++this.syntheticVoiceSeq;
    } catch {
      return null;
    }
  }

  private enforceVoiceLimit(now: number): void {
    this.activeVoices = this.activeVoices.filter((v) => v.endsAt > now);
    while (this.activeVoices.length >= MAX_CONCURRENT_VOICES) {
      const oldest = this.activeVoices.shift();
      if (!oldest) break;
      const howlRef = oldest.target === 'theme' ? this.themeHowl : this.howl;
      if (howlRef && typeof (howlRef as { stop?: (id?: number) => void }).stop === 'function') {
        try {
          (howlRef as { stop: (id?: number) => void }).stop(oldest.id);
        } catch {
          // ignore
        }
      }
    }
  }

  public play(name: SfxName, options?: PlaySfxOptions): number | null {
    if (this.muted || this.volumePercent <= 0) return null;
    if (this.blocked || options?.blockedBySpeechOrTrack) return null;

    const isExam = this.examMode || options?.examMode;
    // docs/10-MOTION-AND-SOUND.md §3: Exam mode tắt mọi SFX trừ timeup / countdownEnd
    if (isExam && name !== 'timeup' && name !== 'countdownEnd') {
      return null;
    }

    const baseRate =
      options?.rate && options.rate > 0
        ? options.rate
        : options?.combo && options.combo > 0
        ? options.scale === 'pentatonic'
          ? computePentatonicComboRate(options.combo)
          : computeComboRate(options.combo)
        : 1;
    const useJitter =
      options?.jitter === true ||
      (options?.jitter !== false && options?.rate === undefined && options?.combo === undefined && JITTER_CUES.has(name));
    const jitterFactor = useJitter ? 0.96 + Math.random() * 0.08 : 1;
    const finalRate = Number(Math.max(0.5, Math.min(2.5, baseRate * jitterFactor)).toFixed(4));

    // Mô hình 2 lớp: CHỈ 5 cue tương tác (+ alias) đi qua themeHowl / fallback WebAudio 0 KB khi rời Bản 0.
    // 7 cue hệ thống LUÔN đi qua baseHowl để không bao giờ bị rơi về 'tap'.
    if (this.atmosphere !== 'standard' && THEME_INTERACTIVE_CUES.has(name)) {
      const canUseThemeHowl =
        Boolean(this.themeHowl) &&
        Boolean(this.themeSpriteMap) &&
        !this.themeHowlFailed &&
        (this.themeHowlReady ||
          (typeof (this.themeHowl as unknown as { state?: () => string }).state === 'function' &&
            (this.themeHowl as unknown as { state: () => string }).state() === 'loaded'));

      if (canUseThemeHowl && this.themeHowl && this.themeSpriteMap) {
        const themeCue = name in this.themeSpriteMap ? name : normalizeThemeCue(name);
        if (themeCue in this.themeSpriteMap) {
          const now = Date.now();
          this.enforceVoiceLimit(now);
          try {
            const soundId = this.themeHowl.play(themeCue);
            if (typeof soundId === 'number') {
              if (finalRate !== 1) {
                this.themeHowl.rate(finalRate, soundId);
              }
              const cueDur = this.themeSpriteMap[themeCue]?.[1] ?? 180;
              const estMs = Math.max(40, Math.round(cueDur / finalRate));
              this.activeVoices.push({ id: soundId, endsAt: now + estMs, target: 'theme' });
              return soundId;
            }
          } catch {
            // rơi xuống WebAudio 0 KB bên dưới
          }
        }
      }

      // Chưa tải xong themeHowl hoặc lỗi mạng -> tổng hợp WebAudio 0 KB tức thì qua foleyMasterGain
      return this.playThemeWebAudioFallback(this.atmosphere, name, finalRate);
    }

    if (!this.howl) {
      this.init();
    }
    if (!this.howl) return null;

    const now = Date.now();
    this.enforceVoiceLimit(now);

    const cueKey = name in this.spriteMap ? name : 'tap';

    try {
      const soundId = this.howl.play(cueKey);
      if (typeof soundId === 'number') {
        if (finalRate !== 1) {
          this.howl.rate(finalRate, soundId);
        }
        const cueDur = this.spriteMap[cueKey]?.[1] ?? 150;
        const estMs = Math.max(40, Math.round(cueDur / finalRate));
        this.activeVoices.push({ id: soundId, endsAt: now + estMs, target: 'base' });
        return soundId;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Phát âm Foley xúc giác siêu nhẹ tổng hợp tức thì bằng WebAudio (02-CO-CHE §4.1):
   * - 'keycap': tiếng phím tactile êm (~24 ms)
   * - 'pageTurn': tiếng lật giấy nhẹ (~65 ms)
   * Định tuyến qua `foleyMasterGain` (<= -1 dBFS).
   */
  public playFoley(cue: FoleyCue, options?: PlayFoleyOptions): boolean {
    if (this.muted || this.volumePercent <= 0) return false;
    if (this.blocked || options?.blockedBySpeechOrTrack) return false;

    const isExam = this.examMode || options?.examMode;
    if (isExam) return false;

    const allowFoley = options?.allowFoleySfx ?? getCurrentFxCapabilities(false).allowFoleySfx;
    if (!allowFoley) return false;

    const ctx = this.getWebAudioContext();
    if (!ctx) return false;

    const master = this.ensureFoleyMasterGain(ctx);
    if (!master) return false;

    try {
      if ((ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {});
      }

      const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      const peakGain = Math.min(FOLEY_TARGET_GAIN, FOLEY_TARGET_GAIN * (this.volumePercent / 100));
      if (peakGain <= 0) return false;

      if (cue === 'keycap') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const jitter = 0.96 + Math.random() * 0.08;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(125 * jitter, now + 0.024);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakGain, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

        osc.connect(gain);
        gain.connect(master);
        osc.start(now);
        osc.stop(now + 0.03);
        return true;
      }

      // 'pageTurn': tiếng lật giấy nhẹ bằng dải ồn lọc bandpass trượt tần số
      const noiseBuf = this.getPaperNoiseBuffer(ctx);
      if (noiseBuf && typeof ctx.createBufferSource === 'function' && typeof ctx.createBiquadFilter === 'function') {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.4, now);
        filter.frequency.setValueAtTime(1200, now);
        filter.frequency.exponentialRampToValueAtTime(2400, now + 0.065);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakGain * 0.9, now + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start(now);
        src.stop(now + 0.07);
        return true;
      }

      // Fallback mượt khi môi trường WebAudio tối giản không có createBufferSource
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain * 0.65, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.062);
      return true;
    } catch {
      return false;
    }
  }
}

export const sfxEngine = new SfxEngine();

export function getSharedAudioContext(): AudioContext | null {
  return sfxEngine.getSharedAudioContext();
}

export function playSfx(name: SfxName, options?: PlaySfxOptions): number | null {
  return sfxEngine.play(name, options);
}

export function playFoley(cue: FoleyCue, options?: PlayFoleyOptions): boolean {
  return sfxEngine.playFoley(cue, options);
}
