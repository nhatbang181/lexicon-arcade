import type { ComponentType, LazyExoticComponent } from 'react';

export type SkinId = 'standard' | 'phonk' | 'lofi' | 'pixel';

export const SKIN_IDS: readonly SkinId[] = ['standard', 'phonk', 'lofi', 'pixel'] as const;

export type SkillKind = 'vocab' | 'listening' | 'reading' | 'writing' | 'speaking';

export type Judgement = 'PERFECT' | 'GREAT' | 'GOOD' | 'NEAR' | 'MISS';

export type Rank = 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C' | 'D';

export type JuiceLevel = 'full' | 'light' | 'off';

export type JuiceEvent =
  | 'ui.tap'
  | 'ui.toggle'
  | 'ui.nav'
  | 'card.hover'
  | 'card.select'
  | 'card.deselect'
  | 'card.flip'
  | 'card.deal'
  | 'card.discard'
  | 'answer.perfect'
  | 'answer.great'
  | 'answer.good'
  | 'answer.near'
  | 'answer.miss'
  | 'answer.reveal'
  | 'combo.step'
  | 'combo.milestone'
  | 'combo.break'
  | 'score.tick'
  | 'score.mult'
  | 'score.total'
  | 'session.start'
  | 'session.section'
  | 'session.end'
  | 'session.rank'
  | 'timer.warn'
  | 'timer.end'
  | 'level.up'
  | 'unlock'
  | 'streak.day'
  | 'boss.enter'
  | 'boss.hit'
  | 'boss.defeat'
  | 'calm.enter'
  | 'calm.exit'
  | 'route.enter'
  | 'route.exit';

export const CORE_JUICE_EVENTS: readonly JuiceEvent[] = [
  'ui.tap',
  'card.select',
  'answer.perfect',
  'answer.miss',
  'combo.milestone',
  'session.rank',
  'route.enter',
] as const;

export const ALL_JUICE_EVENTS: readonly JuiceEvent[] = [
  'ui.tap',
  'ui.toggle',
  'ui.nav',
  'card.hover',
  'card.select',
  'card.deselect',
  'card.flip',
  'card.deal',
  'card.discard',
  'answer.perfect',
  'answer.great',
  'answer.good',
  'answer.near',
  'answer.miss',
  'answer.reveal',
  'combo.step',
  'combo.milestone',
  'combo.break',
  'score.tick',
  'score.mult',
  'score.total',
  'session.start',
  'session.section',
  'session.end',
  'session.rank',
  'timer.warn',
  'timer.end',
  'level.up',
  'unlock',
  'streak.day',
  'boss.enter',
  'boss.hit',
  'boss.defeat',
  'calm.enter',
  'calm.exit',
  'route.enter',
  'route.exit',
] as const;

export interface JuiceContext {
  anchor?: Element | DOMRect | null;
  combo?: number;
  skill?: SkillKind;
  /** 0..1, ví dụ % vượt mục tiêu */
  magnitude?: number;
  /** Chữ tuỳ biến (ví dụ "x10") */
  label?: string;
  rank?: Rank;
  /** Toạ độ chạm (cho sóng xung kích kiểu Magic Tiles 3) */
  point?: { x: number; y: number } | null;
}

export interface AnswerReport {
  correct: boolean;
  /** 1 = lần đầu, 2+ = làm lại */
  attempt?: number;
  hintUsed?: boolean;
  /** 0..1 — >= 0.5 khi sai được tính là NEAR */
  partial?: number;
  bandDifficulty?: number;
  combo?: number;
  anchor?: Element | DOMRect | null;
  skill?: SkillKind;
}

export interface Spring {
  stiffness: number;
  damping: number;
  mass?: number;
}

export interface MotionGrammar {
  spring: {
    snap: Spring;
    punch: Spring;
    follow: Spring;
    soft: Spring;
  };
  dur: {
    press: number;
    hover: number;
    flip: number;
    deal: number;
    dealStagger: number;
    flyOut: number;
    wrongShake: number;
    route: number;
  };
  easing: {
    out: string;
    in: string;
    inOut: string;
  };
  /** Pixel: số khung lượng tử hoá (4); skin khác: undefined */
  steps?: number;
  quantizePx?: number;
  quantizeDeg?: number;
  card: {
    tiltMax: number;
    tiltMaxHero: number;
    idleAmp: number;
    idlePeriod: number;
    followK: number;
    tiltK: number;
    perspective: number;
  };
  shake: {
    maxPx: number;
    maxMs: number;
  };
  routeStyle: 'page-turn' | 'slash' | 'dissolve' | 'iris-pixel';
}

export interface JuiceMotionSpec {
  target: 'anchor' | 'stage' | 'hud' | 'combo';
  keyframes: Keyframe[];
  durationMs: number;
  easing?: string;
  spring?: keyof MotionGrammar['spring'];
}

export interface JuiceSoundSpec {
  cue: string;
  pitch?: 'combo-pentatonic' | 'random-small' | 'fixed';
  gainDb?: number;
  /** quantize chỉ có tác dụng cho âm đuôi/tem khi beatClock active & outputLatency <= 80ms */
  quantize?: 'eighth' | 'none';
}

export interface JuiceVfxSpec {
  preset: string;
  count: [min: number, max: number];
  from: 'anchor' | 'stage';
}

export interface JuiceScreenSpec {
  shakePx?: number;
  shakeMs?: number;
  flashMs?: number;
  hitstopMs?: number;
}

export interface JuiceRecipe {
  motion?: JuiceMotionSpec;
  sound?: JuiceSoundSpec;
  vfx?: JuiceVfxSpec;
  screen?: JuiceScreenSpec;
  haptic?: number | number[];
  copy?: { pool: string[]; aria?: boolean };
  stamp?: { slot: 'anchor' | 'stage'; component: string };
}

export interface SynthRecipe {
  kind: 'osc' | 'noise' | 'zzfx';
  wave?: OscillatorType;
  freqHz?: number;
  endFreqHz?: number;
  durationMs: number;
  gainDb?: number;
  filterHz?: number;
  /** Tham số mảng cho ZzFX (Pixel) */
  zzfxParams?: readonly (number | undefined)[];
}

export interface SoundBankEntry {
  src: 'sprite' | 'synth';
  ids?: string[];
  synth?: string;
  gainDb: number;
}

export interface SoundKit {
  bank: Record<string, SoundBankEntry>;
  /** Đường dẫn tương đối dưới /vault/skins/<id>/... (Howler html5:false) */
  sprite?: string;
  spriteMap?: Record<string, [number, number]>;
  synthRecipes?: Record<string, SynthRecipe>;
  bgm?: {
    playlist: string[];
    beatgrid?: string;
    defaultOn: boolean;
    gainDbVsSfx: number;
  };
  ambience?: {
    layers: { id: string; src: string; loopA: number; loopB: number }[];
  };
  scaleKey?: string;
}

export interface SkinFontFaceSpec {
  family: string;
  weight: string;
  style?: 'normal' | 'italic';
  /** Đường dẫn tương đối dưới /vault/skins/<id>/fonts/... */
  src: string;
  unicodeRange?: string;
  role: 'display' | 'ui' | 'body' | 'num' | 'hand' | 'deco';
}

export interface SkinFonts {
  display: string;
  ui: string;
  body: string;
  num: string;
  hand?: string;
  deco?: string;
  faces: SkinFontFaceSpec[];
}

export interface SkinVoice {
  name: string;
  tagline: string;
  judgement: Record<Judgement, string>;
  rankLabel: Record<Rank, string>;
  praisePool: string[];
  missPool: string[];
  comboPrefix: string;
  emptyPrompt: string;
  errorFallback: string;
}

export interface SkinSlots {
  Backdrop?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  HubLayout?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  TodayLayout?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  HudSkin?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  ModeIntro?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  StageFrame?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  ResultView?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  LevelUpView?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
  SkinPreview?: LazyExoticComponent<ComponentType<Record<string, unknown>>>;
}

export interface SkinAssetManifest {
  basePath: string;
  fonts?: string[];
  sprites?: string[];
  textures?: string[];
  artwork?: string[];
}

export interface SkinModule {
  id: SkinId;
  voice: SkinVoice;
  motion: MotionGrammar;
  juice: Partial<Record<JuiceEvent, JuiceRecipe>>;
  sound: SoundKit;
  fonts: SkinFonts;
  slots: SkinSlots;
  assets: SkinAssetManifest;
}

export interface BeatGridSection {
  fromBeat: number;
  energy: 'intro' | 'build' | 'drop' | 'break';
}

export interface BeatGridTrack {
  track: string;
  bpm: number;
  offsetSec: number;
  feel: 'half' | 'full';
  key?: string;
  sections?: BeatGridSection[];
}

export interface JuiceEnv {
  skin: SkinId;
  juiceLevel: JuiceLevel;
  reducedMotion: boolean;
  examLock: boolean;
  calm: boolean;
  fxTier: 'exam' | 'reduced' | 'low' | 'medium' | 'full';
  bgmPlaying: boolean;
  learningAudioActive: boolean;
  outputLatencyMs?: number;
  beatDistanceMs?: number;
  beatEighthMs?: number;
  consecutiveCorrect?: number;
  tabHidden?: boolean;
}

export interface ResolvedJuicePlan {
  event: JuiceEvent;
  recipe: JuiceRecipe;
  context: JuiceContext;
  /** Độ trễ quantize (ms) chỉ áp cho âm đuôi / tem; tiếng chạm L1 luôn 0 */
  accentDelayMs: number;
  /** Hệ số giảm cường độ do quen (G10) hoặc mức Nhẹ (G18) */
  intensityScale: number;
  /** Cờ để execute không chặn input hoặc bỏ qua hoàn toàn */
  suppressed: boolean;
  suppressReason?: string;
}

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && (SKIN_IDS as readonly string[]).includes(value);
}
