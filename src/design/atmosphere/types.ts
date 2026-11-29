import type { JuiceLevel, SkinId } from '../../skins/_contract/types';
import { SKIN_IDS, isSkinId } from '../../skins/_contract/types';

export type AtmosphereId = SkinId;
export type NoiseColor = 'brown' | 'pink' | 'white';
export type BeatMode = 'off' | 'gamma40' | 'alpha10';
export type SleepTimerMinutes = 0 | 25 | 50;
export type AtmosphereTone = 'light' | 'dark';
export type BeatVisualMode = 'auto' | 'offset' | 'off';

export interface AtmospherePrefs {
  atmosphere: AtmosphereId;
  bgmEnabled: boolean;
  /** 0..100 (chỉ áp dụng PC; iOS ẩn slider & dùng nút bật/tắt lớp + phím cứng) */
  bgmVolume: number;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  /** Tiếng ồn tập trung dùng chung cho mọi skin (thay thế không gian brainwave cũ) */
  focusNoise: boolean;
  noiseColor: NoiseColor;
  /** Mặc định 'off' theo C-AT-04 / C-AT-16 (ẩn sau Nâng cao) */
  beatMode: BeatMode;
  wearingHeadphones: boolean;
  /** Công tắc "Qua tab khác vẫn phát" — mặc định FALSE (C-AT-07) */
  playInBackground: boolean;
  /** Công tắc "Siêu mượt" (giữ tương thích ngược, đồng bộ với juiceLevel) */
  ultraSmooth: boolean;
  /** Mức hiệu ứng Skin Studio: Đầy / Nhẹ / Tắt (D-SK-03 / G18) */
  juiceLevel: JuiceLevel;
  /** Nhịp hình ảnh cho Phonk */
  beatVisualMode: BeatVisualMode;
  /** Bù trễ nhịp hình ảnh (-300..+100 ms) */
  beatOffsetMs: number;
  /** Nghiêng thẻ theo con quay (tắt mặc định, opt-in) */
  gyroTilt: boolean;
  sleepTimerMin: SleepTimerMinutes;
}

export const DEFAULT_ATMOSPHERE_PREFS: AtmospherePrefs = {
  atmosphere: 'standard',
  bgmEnabled: false,
  bgmVolume: 45,
  ambienceEnabled: false,
  ambienceVolume: 35,
  focusNoise: false,
  noiseColor: 'brown',
  beatMode: 'off',
  wearingHeadphones: false,
  playInBackground: false,
  ultraSmooth: false,
  juiceLevel: 'full',
  beatVisualMode: 'auto',
  beatOffsetMs: 0,
  gyroTilt: false,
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
  emblemPath: string | null;
  uiIcons: { streak: string; xp: string; focus: string } | null;
  particleSprites: [string, string] | null;
  soundSpritePath: string | null;
}

export const ATMOSPHERE_IDS: readonly AtmosphereId[] = SKIN_IDS;

export const ATMOSPHERE_PRESETS: Readonly<Record<AtmosphereId, AtmospherePresetMeta>> = {
  standard: {
    id: 'standard',
    name: 'Phòng thi giấy',
    tagline: 'Tờ đề giấy, bút chì, dấu đỏ chuẩn thi',
    tone: 'light',
    hasBgmPlaylist: false,
    hasAmbience: false,
    hasSynthNoise: true,
    emblemPath: null,
    uiIcons: null,
    particleSprites: null,
    soundSpritePath: null,
  },
  phonk: {
    id: 'phonk',
    name: 'Nhịp đêm (Phonk)',
    tagline: 'Đêm tốc độ, bass mạnh, tem rơi đúng phách',
    tone: 'dark',
    hasBgmPlaylist: true,
    hasAmbience: false,
    hasSynthNoise: true,
    emblemPath: 'icons/emblem-phonk.webp',
    uiIcons: {
      streak: 'icons/phonk/streak.webp',
      xp: 'icons/phonk/xp.webp',
      focus: 'icons/phonk/focus.webp',
    },
    particleSprites: ['vfx/phonk-streak.webp', 'vfx/phonk-spark.webp'],
    soundSpritePath: 'sfx/phonk.m4a',
  },
  lofi: {
    id: 'lofi',
    name: 'Góc học mưa (Lofi)',
    tagline: 'Phòng đêm mưa, đèn ấm, sổ tay êm tai',
    tone: 'light',
    hasBgmPlaylist: true,
    hasAmbience: true,
    hasSynthNoise: true,
    emblemPath: 'icons/emblem-lofi.webp',
    uiIcons: {
      streak: 'icons/lofi/streak.webp',
      xp: 'icons/lofi/xp.webp',
      focus: 'icons/lofi/focus.webp',
    },
    particleSprites: ['vfx/lofi-rain.webp', 'vfx/lofi-bokeh.webp'],
    soundSpritePath: 'sfx/lofi.m4a',
  },
  pixel: {
    id: 'pixel',
    name: 'Hành trình Pixel',
    tagline: 'Bản đồ RPG 16-bit, hộp thoại và điểm kinh nghiệm',
    tone: 'dark',
    hasBgmPlaylist: false,
    hasAmbience: false,
    hasSynthNoise: true,
    emblemPath: null,
    uiIcons: null,
    particleSprites: null,
    soundSpritePath: null,
  },
};

export function isAtmosphereId(value: unknown): value is AtmosphereId {
  return isSkinId(value);
}

/**
 * Di trú lựa chọn cũ từ Atmosphere v2.1 sang Skin Studio (D-SK-01 / 02-KIEN-TRUC §9):
 * - `ocean` -> `lofi`
 * - `brainwave` -> `lofi` + bật `focusNoise = true`
 */
export function migrateAtmosphereId(raw: unknown): { id: AtmosphereId; migratedFrom?: 'ocean' | 'brainwave' } {
  if (isAtmosphereId(raw)) return { id: raw };
  if (raw === 'ocean') return { id: 'lofi', migratedFrom: 'ocean' };
  if (raw === 'brainwave') return { id: 'lofi', migratedFrom: 'brainwave' };
  return { id: 'standard' };
}

export function migrateAtmospherePrefs(raw: Partial<Record<string, unknown>> | null | undefined): AtmospherePrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ATMOSPHERE_PREFS };
  const { id, migratedFrom } = migrateAtmosphereId(raw.atmosphere);
  const focusNoise =
    typeof raw.focusNoise === 'boolean'
      ? raw.focusNoise
      : migratedFrom === 'brainwave'
        ? true
        : DEFAULT_ATMOSPHERE_PREFS.focusNoise;
  const ultraSmooth = typeof raw.ultraSmooth === 'boolean' ? raw.ultraSmooth : DEFAULT_ATMOSPHERE_PREFS.ultraSmooth;
  const juiceLevel: JuiceLevel =
    raw.juiceLevel === 'full' || raw.juiceLevel === 'light' || raw.juiceLevel === 'off'
      ? raw.juiceLevel
      : ultraSmooth
        ? 'light'
        : DEFAULT_ATMOSPHERE_PREFS.juiceLevel;
  const beatVisualMode: BeatVisualMode =
    raw.beatVisualMode === 'auto' || raw.beatVisualMode === 'offset' || raw.beatVisualMode === 'off'
      ? raw.beatVisualMode
      : DEFAULT_ATMOSPHERE_PREFS.beatVisualMode;
  const beatOffsetMs =
    typeof raw.beatOffsetMs === 'number' && Number.isFinite(raw.beatOffsetMs)
      ? Math.max(-300, Math.min(100, Math.round(raw.beatOffsetMs)))
      : DEFAULT_ATMOSPHERE_PREFS.beatOffsetMs;
  const sleepTimerMin: SleepTimerMinutes =
    raw.sleepTimerMin === 25 || raw.sleepTimerMin === 50 ? raw.sleepTimerMin : 0;
  const noiseColor: NoiseColor =
    raw.noiseColor === 'pink' || raw.noiseColor === 'white' || raw.noiseColor === 'brown'
      ? raw.noiseColor
      : DEFAULT_ATMOSPHERE_PREFS.noiseColor;
  const beatMode: BeatMode =
    raw.beatMode === 'gamma40' || raw.beatMode === 'alpha10' || raw.beatMode === 'off'
      ? raw.beatMode
      : DEFAULT_ATMOSPHERE_PREFS.beatMode;

  return {
    atmosphere: id,
    bgmEnabled: typeof raw.bgmEnabled === 'boolean' ? raw.bgmEnabled : DEFAULT_ATMOSPHERE_PREFS.bgmEnabled,
    bgmVolume:
      typeof raw.bgmVolume === 'number' && Number.isFinite(raw.bgmVolume)
        ? Math.max(0, Math.min(100, Math.round(raw.bgmVolume)))
        : DEFAULT_ATMOSPHERE_PREFS.bgmVolume,
    ambienceEnabled:
      typeof raw.ambienceEnabled === 'boolean' ? raw.ambienceEnabled : DEFAULT_ATMOSPHERE_PREFS.ambienceEnabled,
    ambienceVolume:
      typeof raw.ambienceVolume === 'number' && Number.isFinite(raw.ambienceVolume)
        ? Math.max(0, Math.min(100, Math.round(raw.ambienceVolume)))
        : DEFAULT_ATMOSPHERE_PREFS.ambienceVolume,
    focusNoise,
    noiseColor,
    beatMode,
    wearingHeadphones:
      typeof raw.wearingHeadphones === 'boolean'
        ? raw.wearingHeadphones
        : DEFAULT_ATMOSPHERE_PREFS.wearingHeadphones,
    playInBackground:
      typeof raw.playInBackground === 'boolean'
        ? raw.playInBackground
        : DEFAULT_ATMOSPHERE_PREFS.playInBackground,
    ultraSmooth,
    juiceLevel,
    beatVisualMode,
    beatOffsetMs,
    gyroTilt: typeof raw.gyroTilt === 'boolean' ? raw.gyroTilt : DEFAULT_ATMOSPHERE_PREFS.gyroTilt,
    sleepTimerMin,
  };
}
