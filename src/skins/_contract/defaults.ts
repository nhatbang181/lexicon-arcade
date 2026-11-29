import type { JuiceEvent, JuiceRecipe, MotionGrammar, SkinVoice } from './types';

/**
 * Tham số chuyển động nền theo Balatro-Feel (02-KIEN-TRUC §4).
 * Chỉ animate `transform` + `opacity` (và `clipPath` ngắn cho chuyển màn).
 */
export const DEFAULT_MOTION: Readonly<MotionGrammar> = {
  spring: {
    punch: { stiffness: 900, damping: 18, mass: 1 },
    snap: { stiffness: 600, damping: 30, mass: 1 },
    follow: { stiffness: 400, damping: 40, mass: 1 },
    soft: { stiffness: 180, damping: 22, mass: 1 },
  },
  dur: {
    press: 90,
    hover: 140,
    flip: 450,
    deal: 320,
    dealStagger: 60,
    flyOut: 260,
    wrongShake: 280,
    route: 240,
  },
  easing: {
    out: 'cubic-bezier(0.22, 1, 0.36, 1)',
    in: 'cubic-bezier(0.55, 0, 1, 0.45)',
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
  card: {
    tiltMax: 6,
    tiltMaxHero: 10,
    idleAmp: 2,
    idlePeriod: 4200,
    followK: 30,
    tiltK: 20,
    perspective: 800,
  },
  shake: {
    maxPx: 4,
    maxMs: 250,
  },
  routeStyle: 'page-turn',
};

/**
 * Bản đồ công thức phản hồi mặc định phủ đủ mọi sự kiện trong ALL_JUICE_EVENTS.
 * Tuân thủ G2 (L1 không quantize), G5/G7/G14 (sai không rung màn/hitstop/flash), 0 màu cứng.
 */
export const DEFAULT_JUICE: Readonly<Record<JuiceEvent, JuiceRecipe>> = {
  'ui.tap': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(0.97)' }, { transform: 'scale(1)' }],
      durationMs: 90,
      spring: 'snap',
    },
    sound: { cue: 'tap', pitch: 'random-small', gainDb: -4, quantize: 'none' },
    haptic: 6,
  },
  'ui.toggle': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }],
      durationMs: 110,
      spring: 'snap',
    },
    sound: { cue: 'tap', pitch: 'random-small', gainDb: -5, quantize: 'none' },
    haptic: 6,
  },
  'ui.nav': {
    motion: {
      target: 'anchor',
      keyframes: [{ opacity: 0.85, transform: 'translateY(2px)' }, { opacity: 1, transform: 'translateY(0)' }],
      durationMs: 140,
      spring: 'soft',
    },
    sound: { cue: 'tap', pitch: 'random-small', gainDb: -6, quantize: 'none' },
  },
  'card.hover': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'translateY(0)' }, { transform: 'translateY(-2px)' }],
      durationMs: 140,
      spring: 'follow',
    },
    sound: { cue: 'tap', pitch: 'random-small', gainDb: -12, quantize: 'none' },
  },
  'card.select': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(0.96)' }, { transform: 'scale(1.02)' }, { transform: 'scale(1)' }],
      durationMs: 140,
      spring: 'snap',
    },
    sound: { cue: 'tap', pitch: 'random-small', gainDb: -3, quantize: 'none' },
    haptic: 8,
  },
  'card.deselect': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1.02)' }, { transform: 'scale(1)' }],
      durationMs: 110,
      spring: 'soft',
    },
    sound: { cue: 'tap', pitch: 'random-small', gainDb: -8, quantize: 'none' },
  },
  'card.flip': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }],
      durationMs: 450,
      spring: 'snap',
    },
    sound: { cue: 'flip', pitch: 'random-small', gainDb: -3, quantize: 'none' },
    haptic: 8,
  },
  'card.deal': {
    motion: {
      target: 'anchor',
      keyframes: [
        { opacity: 0, transform: 'translateY(14px) scale(0.96)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      durationMs: 320,
      spring: 'soft',
    },
    sound: { cue: 'flip', pitch: 'random-small', gainDb: -6, quantize: 'none' },
  },
  'card.discard': {
    motion: {
      target: 'anchor',
      keyframes: [
        { opacity: 1, transform: 'translateX(0) scale(1)' },
        { opacity: 0, transform: 'translateX(24px) scale(0.94)' },
      ],
      durationMs: 260,
      spring: 'snap',
    },
    sound: { cue: 'flip', pitch: 'random-small', gainDb: -6, quantize: 'none' },
  },
  'answer.perfect': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
      durationMs: 220,
      spring: 'punch',
    },
    sound: { cue: 'correct', pitch: 'combo-pentatonic', gainDb: 0, quantize: 'none' },
    vfx: { preset: 'spark', count: [10, 18], from: 'anchor' },
    screen: { hitstopMs: 60 },
    haptic: 14,
    copy: { pool: ['Chuẩn xác!', 'Quá chuẩn!', 'Gọn gàng!'], aria: true },
  },
  'answer.great': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }],
      durationMs: 200,
      spring: 'snap',
    },
    sound: { cue: 'correct', pitch: 'combo-pentatonic', gainDb: -1, quantize: 'none' },
    vfx: { preset: 'spark', count: [6, 12], from: 'anchor' },
    haptic: 10,
    copy: { pool: ['Tốt lắm!', 'Đúng rồi!'], aria: true },
  },
  'answer.good': {
    motion: {
      target: 'anchor',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
      durationMs: 180,
      spring: 'soft',
    },
    sound: { cue: 'correct', pitch: 'combo-pentatonic', gainDb: -2, quantize: 'none' },
    vfx: { preset: 'dot', count: [4, 8], from: 'anchor' },
    haptic: 8,
    copy: { pool: ['Ổn rồi!', 'Đã nắm!'], aria: true },
  },
  'answer.near': {
    motion: {
      target: 'anchor',
      keyframes: [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(3px)' },
        { transform: 'translateX(0)' },
      ],
      durationMs: 200,
      spring: 'soft',
    },
    sound: { cue: 'highlight', pitch: 'fixed', gainDb: -3, quantize: 'none' },
    // 03 §3 dòng 5: 5–6 hạt spark nhẹ (ít hơn answer.good 4–8 chấm, không haptic) — skin vẫn ghi đè được.
    vfx: { preset: 'spark', count: [5, 6], from: 'anchor' },
    copy: { pool: ['Gần đúng rồi!', 'Suýt nữa thôi!'], aria: true },
  },
  'answer.miss': {
    motion: {
      target: 'anchor',
      keyframes: [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(5px)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(0)' },
      ],
      durationMs: 280,
      spring: 'snap',
    },
    sound: { cue: 'wrong', pitch: 'fixed', gainDb: -3, quantize: 'none' },
    copy: { pool: ['Chưa đúng, xem lại nhé!', 'Thử lại ở lượt sau nhé!'], aria: true },
  },
  'answer.reveal': {
    motion: {
      target: 'anchor',
      keyframes: [{ opacity: 0.7, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
      durationMs: 200,
      spring: 'soft',
    },
    sound: { cue: 'highlight', pitch: 'fixed', gainDb: -4, quantize: 'none' },
  },
  'combo.step': {
    motion: {
      target: 'combo',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }],
      durationMs: 180,
      spring: 'punch',
    },
    sound: { cue: 'correct', pitch: 'combo-pentatonic', gainDb: -4, quantize: 'eighth' },
  },
  'combo.milestone': {
    motion: {
      target: 'combo',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.24)' }, { transform: 'scale(1)' }],
      durationMs: 280,
      spring: 'punch',
    },
    sound: { cue: 'streak', pitch: 'combo-pentatonic', gainDb: 0, quantize: 'eighth' },
    vfx: { preset: 'burst', count: [14, 24], from: 'stage' },
    screen: { shakePx: 3, shakeMs: 180, hitstopMs: 110 },
    haptic: [14, 24, 20],
    copy: { pool: ['Chuỗi ấn tượng!', 'Giữ vững phong độ!'], aria: true },
    stamp: { slot: 'stage', component: 'ComboStamp' },
  },
  'combo.break': {
    motion: {
      target: 'combo',
      keyframes: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0.6, transform: 'scale(0.92)' }, { opacity: 1, transform: 'scale(1)' }],
      durationMs: 200,
      spring: 'soft',
    },
  },
  'score.tick': {
    motion: {
      target: 'hud',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
      durationMs: 140,
      spring: 'snap',
    },
    sound: { cue: 'tap', pitch: 'fixed', gainDb: -10, quantize: 'none' },
  },
  'score.mult': {
    motion: {
      target: 'hud',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
      durationMs: 200,
      spring: 'punch',
    },
    sound: { cue: 'highlight', pitch: 'combo-pentatonic', gainDb: -4, quantize: 'eighth' },
  },
  'score.total': {
    motion: {
      target: 'hud',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
      durationMs: 240,
      spring: 'punch',
    },
    sound: { cue: 'sessionDone', pitch: 'fixed', gainDb: -2, quantize: 'none' },
    vfx: { preset: 'spark', count: [12, 20], from: 'stage' },
  },
  'session.start': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
      durationMs: 240,
      spring: 'soft',
    },
    sound: { cue: 'flip', pitch: 'fixed', gainDb: -5, quantize: 'none' },
  },
  'session.section': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0.85, transform: 'translateX(8px)' }, { opacity: 1, transform: 'translateX(0)' }],
      durationMs: 220,
      spring: 'soft',
    },
    sound: { cue: 'flip', pitch: 'fixed', gainDb: -5, quantize: 'none' },
  },
  'session.end': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0.9, transform: 'scale(0.98)' }, { opacity: 1, transform: 'scale(1)' }],
      durationMs: 260,
      spring: 'soft',
    },
    sound: { cue: 'sessionDone', pitch: 'fixed', gainDb: 0, quantize: 'none' },
    vfx: { preset: 'confetti', count: [24, 40], from: 'stage' },
    haptic: [14, 24, 18],
    copy: { pool: ['Hoàn thành phiên luyện!'], aria: true },
  },
  'session.rank': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0, transform: 'scale(1.18)' }, { opacity: 1, transform: 'scale(1)' }],
      durationMs: 300,
      spring: 'punch',
    },
    sound: { cue: 'sessionDone', pitch: 'fixed', gainDb: 0, quantize: 'eighth' },
    vfx: { preset: 'confetti', count: [36, 56], from: 'stage' },
    screen: { shakePx: 3, shakeMs: 200, flashMs: 100, hitstopMs: 170 },
    haptic: [16, 28, 24],
    stamp: { slot: 'stage', component: 'RankStamp' },
  },
  'timer.warn': {
    motion: {
      target: 'hud',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
      durationMs: 160,
      spring: 'snap',
    },
    sound: { cue: 'tick', pitch: 'fixed', gainDb: -6, quantize: 'none' },
  },
  'timer.end': {
    motion: {
      target: 'hud',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }],
      durationMs: 220,
      spring: 'snap',
    },
    sound: { cue: 'countdownEnd', pitch: 'fixed', gainDb: 0, quantize: 'none' },
    haptic: [20, 40, 20],
    copy: { pool: ['Hết giờ!'], aria: true },
  },
  'level.up': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'scale(1)' }],
      durationMs: 320,
      spring: 'punch',
    },
    sound: { cue: 'levelUp', pitch: 'fixed', gainDb: 0, quantize: 'none' },
    vfx: { preset: 'confetti', count: [32, 52], from: 'stage' },
    screen: { shakePx: 3, shakeMs: 220, flashMs: 110, hitstopMs: 160 },
    haptic: [20, 30, 28],
    copy: { pool: ['Lên cấp mới!'], aria: true },
    stamp: { slot: 'stage', component: 'LevelUpStamp' },
  },
  unlock: {
    motion: {
      target: 'anchor',
      keyframes: [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'scale(1.04)' }, { opacity: 1, transform: 'scale(1)' }],
      durationMs: 280,
      spring: 'punch',
    },
    sound: { cue: 'levelUp', pitch: 'fixed', gainDb: -1, quantize: 'none' },
    vfx: { preset: 'spark', count: [16, 24], from: 'anchor' },
    copy: { pool: ['Mở khoá mới!'], aria: true },
  },
  'streak.day': {
    motion: {
      target: 'hud',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
      durationMs: 260,
      spring: 'punch',
    },
    sound: { cue: 'streak', pitch: 'fixed', gainDb: 0, quantize: 'none' },
    vfx: { preset: 'spark', count: [14, 22], from: 'anchor' },
    copy: { pool: ['Giữ chuỗi ngày thành công!'], aria: true },
  },
  'boss.enter': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'scale(1)' }],
      durationMs: 300,
      spring: 'punch',
    },
    sound: { cue: 'streak', pitch: 'fixed', gainDb: -1, quantize: 'none' },
    screen: { shakePx: 3, shakeMs: 180 },
    copy: { pool: ['Thử thách xuất hiện!'], aria: true },
  },
  'boss.hit': {
    motion: {
      target: 'anchor',
      keyframes: [
        { transform: 'translateX(0) scale(1)' },
        { transform: 'translateX(-4px) scale(0.97)' },
        { transform: 'translateX(4px) scale(1.02)' },
        { transform: 'translateX(0) scale(1)' },
      ],
      durationMs: 220,
      spring: 'punch',
    },
    sound: { cue: 'correct', pitch: 'combo-pentatonic', gainDb: 0, quantize: 'none' },
    vfx: { preset: 'spark', count: [12, 20], from: 'anchor' },
    screen: { shakePx: 3, shakeMs: 150, hitstopMs: 100 },
  },
  'boss.defeat': {
    motion: {
      target: 'stage',
      keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }],
      durationMs: 320,
      spring: 'punch',
    },
    sound: { cue: 'levelUp', pitch: 'fixed', gainDb: 0, quantize: 'none' },
    vfx: { preset: 'confetti', count: [32, 54], from: 'stage' },
    screen: { shakePx: 4, shakeMs: 220, flashMs: 100, hitstopMs: 180 },
    copy: { pool: ['Vượt qua thử thách!'], aria: true },
    stamp: { slot: 'stage', component: 'BossClearStamp' },
  },
  'calm.enter': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0.96 }, { opacity: 1 }],
      durationMs: 180,
      spring: 'soft',
    },
  },
  'calm.exit': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0.96 }, { opacity: 1 }],
      durationMs: 180,
      spring: 'soft',
    },
  },
  'route.enter': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
      durationMs: 240,
      spring: 'soft',
    },
  },
  'route.exit': {
    motion: {
      target: 'stage',
      keyframes: [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-6px)' }],
      durationMs: 180,
      spring: 'soft',
    },
  },
};

export function getDefaultJuiceRecipe(event: JuiceEvent): JuiceRecipe {
  return DEFAULT_JUICE[event];
}

/**
 * Giọng văn mặc định tiếng Việt sạch, 0 thuật ngữ nội bộ.
 */
export const DEFAULT_VOICE: Readonly<SkinVoice> = {
  name: 'Phòng thi',
  tagline: 'Tờ đề giấy, bút chì, dấu đỏ chuẩn thi',
  judgement: {
    PERFECT: 'Chuẩn',
    GREAT: 'Tốt',
    GOOD: 'Ổn',
    NEAR: 'Gần đúng',
    MISS: 'Chưa đúng',
  },
  rankLabel: {
    SSS: 'Xuất sắc tuyệt đối',
    SS: 'Xuất sắc',
    S: 'Rất tốt',
    A: 'Khá giỏi',
    B: 'Ổn định',
    C: 'Đang tiến bộ',
    D: 'Cố gắng lên',
  },
  praisePool: ['Làm tốt lắm!', 'Chuẩn xác từng ý!', 'Giữ vững nhịp này nhé!', 'Chắc tay rồi đấy!'],
  missPool: ['Chưa khớp lắm, xem kỹ gợi ý nhé.', 'Không sao, nhớ chỗ này cho lượt sau.', 'Ghi chú lại để lần sau chắc điểm.'],
  comboPrefix: 'Chuỗi',
  emptyPrompt: 'Chọn một bài luyện để bắt đầu nhé.',
  errorFallback: 'Có chút trục trặc nhỏ, bạn thử lại nhé.',
};
