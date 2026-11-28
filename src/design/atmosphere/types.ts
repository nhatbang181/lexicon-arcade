export type AtmosphereId = 'standard' | 'ocean' | 'lofi' | 'brainwave' | 'phonk';
export type NoiseColor = 'brown' | 'pink' | 'white';
export type BeatMode = 'off' | 'gamma40' | 'alpha10';
export type SleepTimerMinutes = 0 | 25 | 50;
export type AtmosphereTone = 'light' | 'dark';

export interface AtmospherePrefs {
  atmosphere: AtmosphereId;
  bgmEnabled: boolean;
  /** 0..100 (chỉ áp dụng PC; iOS ẩn slider & dùng nút bật/tắt lớp + phím cứng) */
  bgmVolume: number;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  noiseColor: NoiseColor;
  /** Mặc định 'off' theo C-AT-04 / C-AT-16 */
  beatMode: BeatMode;
  wearingHeadphones: boolean;
  /** Công tắc "Qua tab khác vẫn phát" — mặc định FALSE (C-AT-07) */
  playInBackground: boolean;
  /** Công tắc "Siêu mượt" (tắt hiệu ứng chuyển động nền, giữ màu/nhạc/icon) */
  ultraSmooth: boolean;
  sleepTimerMin: SleepTimerMinutes;
}

export const DEFAULT_ATMOSPHERE_PREFS: AtmospherePrefs = {
  atmosphere: 'standard',
  bgmEnabled: false,
  bgmVolume: 45,
  ambienceEnabled: false,
  ambienceVolume: 35,
  noiseColor: 'brown',
  beatMode: 'off',
  wearingHeadphones: false,
  playInBackground: false,
  ultraSmooth: false,
  sleepTimerMin: 0,
};

export interface AtmospherePresetMeta {
  id: AtmosphereId;
  name: string;
  tagline: string;
  tone: AtmosphereTone;
  hasBgmPlaylist: boolean;
  hasAmbience: boolean;
  hasSynthNoise: boolean;
  /** Đường dẫn tương đối dưới /vault/atmosphere/ cho huy hiệu 3D & 3 icon nhấn */
  emblemPath: string | null;
  uiIcons: { streak: string; xp: string; focus: string } | null;
  particleSprites: [string, string] | null;
  soundSpritePath: string | null;
}

export const ATMOSPHERE_IDS: readonly AtmosphereId[] = [
  'standard',
  'ocean',
  'lofi',
  'brainwave',
  'phonk',
] as const;

export const ATMOSPHERE_PRESETS: Readonly<Record<AtmosphereId, AtmospherePresetMeta>> = {
  standard: {
    id: 'standard',
    name: 'Phòng thi',
    tagline: 'Trắng trơn như thi thật',
    tone: 'light',
    hasBgmPlaylist: false,
    hasAmbience: false,
    hasSynthNoise: false,
    emblemPath: null,
    uiIcons: null,
    particleSprites: null,
    soundSpritePath: null,
  },
  ocean: {
    id: 'ocean',
    name: 'Biển nắng',
    tagline: 'Trời xanh nước trong, sóng dịu',
    tone: 'light',
    hasBgmPlaylist: true,
    hasAmbience: true,
    hasSynthNoise: false,
    emblemPath: 'icons/emblem-ocean.webp',
    uiIcons: {
      streak: 'icons/ocean/streak.webp',
      xp: 'icons/ocean/xp.webp',
      focus: 'icons/ocean/focus.webp',
    },
    particleSprites: ['vfx/ocean-sparkle.webp', 'vfx/ocean-bubble.webp'],
    soundSpritePath: 'sfx/ocean.m4a',
  },
  lofi: {
    id: 'lofi',
    name: 'Lofi quán quen',
    tagline: 'Giấy ấm, mưa rơi, nhạc êm',
    tone: 'light',
    hasBgmPlaylist: true,
    hasAmbience: true,
    hasSynthNoise: false,
    emblemPath: 'icons/emblem-lofi.webp',
    uiIcons: {
      streak: 'icons/lofi/streak.webp',
      xp: 'icons/lofi/xp.webp',
      focus: 'icons/lofi/focus.webp',
    },
    particleSprites: ['vfx/lofi-rain.webp', 'vfx/lofi-bokeh.webp'],
    soundSpritePath: 'sfx/lofi.m4a',
  },
  brainwave: {
    id: 'brainwave',
    name: 'Cực quang êm',
    tagline: 'Rừng thông, tiếng ồn dễ tập trung',
    tone: 'dark',
    hasBgmPlaylist: false,
    hasAmbience: true,
    hasSynthNoise: true,
    emblemPath: 'icons/emblem-brainwave.webp',
    uiIcons: {
      streak: 'icons/brainwave/streak.webp',
      xp: 'icons/brainwave/xp.webp',
      focus: 'icons/brainwave/focus.webp',
    },
    particleSprites: ['vfx/brainwave-aurora.webp', 'vfx/brainwave-orb.webp'],
    soundSpritePath: 'sfx/brainwave.m4a',
  },
  phonk: {
    id: 'phonk',
    name: 'Phonk Tokyo',
    tagline: 'Ôn nhanh, đèn neon cuốn',
    tone: 'dark',
    hasBgmPlaylist: true,
    hasAmbience: false,
    hasSynthNoise: false,
    emblemPath: 'icons/emblem-phonk.webp',
    uiIcons: {
      streak: 'icons/phonk/streak.webp',
      xp: 'icons/phonk/xp.webp',
      focus: 'icons/phonk/focus.webp',
    },
    particleSprites: ['vfx/phonk-streak.webp', 'vfx/phonk-spark.webp'],
    soundSpritePath: 'sfx/phonk.m4a',
  },
};

export function isAtmosphereId(value: unknown): value is AtmosphereId {
  return typeof value === 'string' && (ATMOSPHERE_IDS as readonly string[]).includes(value);
}
