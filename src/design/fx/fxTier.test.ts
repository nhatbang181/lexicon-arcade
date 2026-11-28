// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  detectInitialHardwareTier,
  getFxCapabilities,
  getRuntimeFxTier,
  isInteractionPaused,
  pauseForInteraction,
  reportFrameSample,
  resetFxTierForTests,
  resolveFxTier,
} from './fxTier';
import { resolveAtmosphereColors, resolveCelebrationColors } from './emit';
import { resetMotionPrefForTest, setMotionPref } from './motionPref';

describe('Phase 7 · Hệ 4 Mức Hiệu Năng Thích Ứng (Tier 0..3)', () => {
  beforeEach(() => {
    resetMotionPrefForTest();
    resetFxTierForTests('full');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ánh xạ chính xác tierLevel 0..3 và năng lực của từng mức (02-CO-CHE §4.2)', () => {
    const t3 = getFxCapabilities('full');
    expect(t3.tierLevel).toBe(3);
    expect(t3.allowFoilSingleCard).toBe(true);
    expect(t3.allowFoleySfx).toBe(true);
    expect(t3.allowScrollBackdropBlur).toBe(true);
    expect(t3.allowListBlendMode).toBe(true);
    expect(t3.allowE2Living).toBe(true);
    expect(t3.maxParticles).toBe(40);
    expect(t3.maxConfetti).toBe(120);

    const t2 = getFxCapabilities('medium');
    expect(t2.tierLevel).toBe(2);
    expect(t2.allowFoilSingleCard).toBe(false);
    expect(t2.allowFoleySfx).toBe(true);
    expect(t2.allowScrollBackdropBlur).toBe(false);
    expect(t2.allowListBlendMode).toBe(false);
    expect(t2.allowE2Living).toBe(false);
    expect(t2.maxParticles).toBe(18);
    expect(t2.maxConfetti).toBe(40);

    const t1Low = getFxCapabilities('low');
    expect(t1Low.tierLevel).toBe(1);
    expect(t1Low.allowFoilSingleCard).toBe(false);
    expect(t1Low.allowFoleySfx).toBe(true);
    expect(t1Low.maxParticles).toBe(0);
    expect(t1Low.maxConfetti).toBe(0);
    expect(t1Low.allowE0).toBe(true);

    const t1Reduced = getFxCapabilities('reduced');
    expect(t1Reduced.tierLevel).toBe(1);
    expect(t1Reduced.allowFoilSingleCard).toBe(false);
    expect(t1Reduced.allowFoleySfx).toBe(false);
    expect(t1Reduced.allowShake).toBe(false);
    expect(t1Reduced.maxParticles).toBe(0);
    expect(t1Reduced.maxConfetti).toBe(0);

    const t0 = getFxCapabilities('exam');
    expect(t0.tierLevel).toBe(0);
    expect(t0.allowE0).toBe(false);
    expect(t0.allowShake).toBe(false);
    expect(t0.allowE1Slide).toBe(false);
    expect(t0.allowE2Living).toBe(false);
    expect(t0.allowFoilSingleCard).toBe(false);
    expect(t0.allowFoleySfx).toBe(false);
    expect(t0.allowParticles).toBe(false);
    expect(t0.maxParticles).toBe(0);
    expect(t0.maxConfetti).toBe(0);
  });

  it('tự động hạ bậc mượt Tier 3 -> Tier 2 khi >= 3 frame > 28ms trong 5s, và -> Tier 1 khi >= 3 frame > 50ms', () => {
    resetFxTierForTests('full');
    expect(getRuntimeFxTier()).toBe('full');

    // 2 frame > 28ms: chưa hạ bậc
    reportFrameSample(30, 1000);
    reportFrameSample(31, 1050);
    expect(getRuntimeFxTier()).toBe('full');

    // Frame thứ 3 > 28ms trong cửa sổ 5s: hạ ngay Tier 3 ('full') -> Tier 2 ('medium')
    reportFrameSample(32, 1100);
    expect(getRuntimeFxTier()).toBe('medium');
    expect(getFxCapabilities(getRuntimeFxTier()).tierLevel).toBe(2);

    // 2 frame > 50ms: vẫn giữ Tier 2 ('medium')
    reportFrameSample(55, 2000);
    reportFrameSample(58, 2100);
    expect(getRuntimeFxTier()).toBe('medium');

    // Frame thứ 3 > 50ms trong cửa sổ 5s: hạ ngay Tier 2 ('medium') -> Tier 1 ('low')
    reportFrameSample(60, 2200);
    expect(getRuntimeFxTier()).toBe('low');
    expect(getFxCapabilities(getRuntimeFxTier()).tierLevel).toBe(1);
  });

  it('giữ cooldown 30s trước khi nâng bậc trở lại khi khung hình ổn định >= 55fps', () => {
    vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(8);
    Object.defineProperty(navigator, 'deviceMemory', { value: 8, configurable: true });

    resetFxTierForTests('full');
    // Gây tụt xuống Tier 1 tại t = 2200
    reportFrameSample(55, 2000);
    reportFrameSample(58, 2100);
    reportFrameSample(60, 2200);
    expect(getRuntimeFxTier()).toBe('low');

    // Trong vòng < 30s sau hạ bậc (t = 12000..12240): ổn định 60fps nhưng chưa hết cooldown -> vẫn 'low'
    for (let i = 0; i < 15; i++) {
      reportFrameSample(16, 12000 + i * 16);
    }
    expect(getRuntimeFxTier()).toBe('low');

    // Sau 30s kể từ t = 2200 (t = 33000..33240): ổn định >= 55fps -> nâng 'low' -> 'medium'
    for (let i = 0; i < 15; i++) {
      reportFrameSample(16, 33000 + i * 16);
    }
    expect(getRuntimeFxTier()).toBe('medium');

    // Sau thêm 30s cooldown (t = 64000..64240): phần cứng tốt -> nâng 'medium' -> 'full'
    for (let i = 0; i < 15; i++) {
      reportFrameSample(16, 64000 + i * 16);
    }
    expect(getRuntimeFxTier()).toBe('full');
  });

  it('detectInitialHardwareTier chỉ bật full khi cores > 4 && mem > 4', () => {
    const coresSpy = vi.spyOn(navigator, 'hardwareConcurrency', 'get');
    coresSpy.mockReturnValue(8);
    Object.defineProperty(navigator, 'deviceMemory', { value: 8, configurable: true });
    expect(detectInitialHardwareTier()).toBe('full');

    coresSpy.mockReturnValue(4);
    expect(detectInitialHardwareTier()).toBe('medium');

    coresSpy.mockReturnValue(8);
    Object.defineProperty(navigator, 'deviceMemory', { value: 4, configurable: true });
    expect(detectInitialHardwareTier()).toBe('medium');
  });

  it('resolveFxTier ưu tiên Exam > Reduced > disableParticles > runtime', () => {
    expect(resolveFxTier({ examMode: true, reducedMotion: true, runtime: 'full' })).toBe('exam');
    expect(resolveFxTier({ examMode: false, reducedMotion: true, runtime: 'full' })).toBe('reduced');
    setMotionPref({ disableParticles: true });
    expect(resolveFxTier({ examMode: false, reducedMotion: false, runtime: 'full' })).toBe('low');
  });

  it('Governor v2: ánh xạ đúng 3 capability ambient (allowAmbientCanvas, ambientFpsCap 0/24/30, ambientDprCap 1.0)', () => {
    const t3 = getFxCapabilities('full');
    expect(t3.allowAmbientCanvas).toBe(true);
    expect(t3.ambientFpsCap).toBe(30);
    expect(t3.ambientDprCap).toBe(1.0);

    const t2 = getFxCapabilities('medium');
    expect(t2.allowAmbientCanvas).toBe(true);
    expect(t2.ambientFpsCap).toBe(24);
    expect(t2.ambientDprCap).toBe(1.0);

    for (const tier of ['low', 'reduced', 'exam'] as const) {
      const caps = getFxCapabilities(tier);
      expect(caps.allowAmbientCanvas).toBe(false);
      expect(caps.ambientFpsCap).toBe(0);
      expect(caps.ambientDprCap).toBe(1.0);
    }
  });

  it('Governor v2: pauseForInteraction(120) tạm đóng băng vẽ trong đúng cửa sổ tương tác', () => {
    resetFxTierForTests('full');
    expect(isInteractionPaused(1000)).toBe(false);

    pauseForInteraction(120, 1000);
    expect(isInteractionPaused(1000)).toBe(true);
    expect(isInteractionPaused(1119)).toBe(true);
    expect(isInteractionPaused(1120)).toBe(false);

    // Gọi nối dài cửa sổ khi người học bấm liên tiếp
    pauseForInteraction(120, 1050);
    expect(isInteractionPaused(1169)).toBe(true);
    expect(isInteractionPaused(1170)).toBe(false);
  });

  it('emit.ts & celebrate.ts đọc bảng màu động theo data-atmosphere (gồm --color-listening)', () => {
    const root = document.documentElement;
    root.style.setProperty('--color-info', '#075985');
    root.style.setProperty('--color-reading', '#065F46');
    root.style.setProperty('--color-writing', '#854000');
    root.style.setProperty('--color-listening', '#5CE1E6');
    root.style.setProperty('--color-vocab', '#D896FF');
    root.style.setProperty('--color-speaking', '#FF82D1');
    root.style.setProperty('--color-correct', '#4ADE80');

    root.setAttribute('data-atmosphere', 'lofi');
    expect(resolveAtmosphereColors('confetti')).toEqual(['#075985', '#854000']);
    expect(resolveCelebrationColors()).toEqual(['#075985', '#854000']);

    root.setAttribute('data-atmosphere', 'pixel');
    root.style.setProperty('--color-partial', '#FFCD75');
    expect(resolveAtmosphereColors('confetti')).toEqual(['#075985', '#4ADE80', '#FFCD75']);
    expect(resolveCelebrationColors()).toEqual(['#075985', '#4ADE80', '#FFCD75']);

    root.setAttribute('data-atmosphere', 'phonk');
    expect(resolveAtmosphereColors('spark')).toEqual(['#D896FF', '#075985', '#FF82D1']);
    expect(resolveCelebrationColors()).toEqual(['#D896FF', '#075985', '#FF82D1']);

    root.setAttribute('data-atmosphere', 'standard');
    expect(resolveCelebrationColors()).toContain('#5CE1E6');

    root.removeAttribute('data-atmosphere');
  });
});
