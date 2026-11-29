import { describe, expect, it } from 'vitest';
import { ALL_JUICE_EVENTS, CORE_JUICE_EVENTS } from './types';
import { DEFAULT_JUICE, DEFAULT_MOTION, DEFAULT_VOICE, getDefaultJuiceRecipe } from './defaults';

describe('skins/_contract/defaults', () => {
  it('DEFAULT_MOTION matches Balatro-Feel baseline parameters', () => {
    expect(DEFAULT_MOTION.card.followK).toBe(30);
    expect(DEFAULT_MOTION.card.tiltK).toBe(20);
    expect(DEFAULT_MOTION.card.perspective).toBe(800);

    expect(DEFAULT_MOTION.spring.punch).toMatchObject({ stiffness: 900, damping: 18 });
    expect(DEFAULT_MOTION.spring.snap).toMatchObject({ stiffness: 600, damping: 30 });
    expect(DEFAULT_MOTION.spring.follow).toMatchObject({ stiffness: 400, damping: 40 });
    expect(DEFAULT_MOTION.spring.soft).toMatchObject({ stiffness: 180, damping: 22 });

    expect(DEFAULT_MOTION.dur.flip).toBe(450);
    expect(DEFAULT_MOTION.dur.deal).toBe(320);
    expect(DEFAULT_MOTION.dur.dealStagger).toBe(60);
    expect(DEFAULT_MOTION.dur.flyOut).toBe(260);
    expect(DEFAULT_MOTION.dur.wrongShake).toBe(280);

    expect(DEFAULT_MOTION.shake.maxPx).toBeLessThanOrEqual(4);
    expect(DEFAULT_MOTION.shake.maxMs).toBeLessThanOrEqual(250);
  });

  it('DEFAULT_JUICE covers every event in ALL_JUICE_EVENTS (37 events) and CORE_JUICE_EVENTS', () => {
    expect(Object.keys(DEFAULT_JUICE).length).toBe(ALL_JUICE_EVENTS.length);
    for (const event of ALL_JUICE_EVENTS) {
      expect(DEFAULT_JUICE[event]).toBeDefined();
      expect(getDefaultJuiceRecipe(event)).toEqual(DEFAULT_JUICE[event]);
    }
    for (const coreEvent of CORE_JUICE_EVENTS) {
      expect(DEFAULT_JUICE[coreEvent]).toBeDefined();
    }
  });

  it('DEFAULT_JUICE enforces G2 (L1 no quantize), G5/G7/G14 (answer.miss no shake/hitstop/flash), and transform/opacity-only keyframes', () => {
    expect(DEFAULT_JUICE['ui.tap'].sound?.quantize).toBe('none');
    expect(DEFAULT_JUICE['card.select'].sound?.quantize).toBe('none');
    expect(DEFAULT_JUICE['answer.miss'].screen).toBeUndefined();
    expect(DEFAULT_JUICE['answer.miss'].sound?.pitch).toBe('fixed');

    const forbiddenProps = new Set(['boxShadow', 'filter', 'backgroundPosition', 'width', 'height', 'top', 'left']);
    for (const event of ALL_JUICE_EVENTS) {
      const recipe = DEFAULT_JUICE[event];
      if (recipe.motion) {
        for (const frame of recipe.motion.keyframes) {
          for (const key of Object.keys(frame)) {
            expect(forbiddenProps.has(key)).toBe(false);
          }
        }
      }
      if (recipe.screen?.shakePx !== undefined) {
        expect(recipe.screen.shakePx).toBeLessThanOrEqual(4);
      }
      if (recipe.screen?.shakeMs !== undefined) {
        expect(recipe.screen.shakeMs).toBeLessThanOrEqual(250);
      }
      if (recipe.screen?.flashMs !== undefined) {
        expect(recipe.screen.flashMs).toBeLessThanOrEqual(120);
      }
    }
  });

  it("DEFAULT_JUICE['answer.near'] có 5–6 hạt spark nhẹ, ít hơn answer.good, không haptic", () => {
    const near = DEFAULT_JUICE['answer.near'].vfx;
    const good = DEFAULT_JUICE['answer.good'].vfx;
    expect(near).toEqual({ preset: 'spark', count: [5, 6], from: 'anchor' });
    expect(near!.count[1]).toBeLessThan(good!.count[1]);
    expect(DEFAULT_JUICE['answer.near'].haptic).toBeUndefined();
  });

  it('DEFAULT_VOICE has complete clean Vietnamese copy with zero internal jargon', () => {
    const jargon = /\b(Juice|VFX|SFX|BGM|BPM|FPS|LUFS|latency|hitstop|FSRS|SRS|API|R2)\b/i;
    const allStrings = [
      DEFAULT_VOICE.name,
      DEFAULT_VOICE.tagline,
      DEFAULT_VOICE.comboPrefix,
      DEFAULT_VOICE.emptyPrompt,
      DEFAULT_VOICE.errorFallback,
      ...Object.values(DEFAULT_VOICE.judgement),
      ...Object.values(DEFAULT_VOICE.rankLabel),
      ...DEFAULT_VOICE.praisePool,
      ...DEFAULT_VOICE.missPool,
    ];
    expect(allStrings.length).toBeGreaterThan(15);
    for (const text of allStrings) {
      expect(text.trim().length).toBeGreaterThan(0);
      expect(jargon.test(text)).toBe(false);
    }
    expect(Object.keys(DEFAULT_VOICE.judgement).sort()).toEqual(['GOOD', 'GREAT', 'MISS', 'NEAR', 'PERFECT']);
    expect(Object.keys(DEFAULT_VOICE.rankLabel).sort()).toEqual(['A', 'B', 'C', 'D', 'S', 'SS', 'SSS']);
  });
});
