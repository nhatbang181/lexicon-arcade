import { afterEach, describe, expect, it } from 'vitest';
import type { JuiceEnv, SkinModule } from '../../skins/_contract/types';
import { DEFAULT_JUICE } from '../../skins/_contract/defaults';
import { resolveJuice } from './resolve';
import {
  getJuiceLevel,
  juice,
  reportAnswer,
  resetJuiceBusForTests,
  setJuiceEnvProvider,
  setJuiceExecutor,
  setJuiceLevel,
  setJuiceSkinProvider,
  useJuice,
} from './index';

function makeEnv(overrides: Partial<JuiceEnv> = {}): JuiceEnv {
  return {
    skin: 'standard',
    juiceLevel: 'full',
    reducedMotion: false,
    examLock: false,
    calm: false,
    fxTier: 'full',
    bgmPlaying: false,
    learningAudioActive: false,
    outputLatencyMs: 20,
    consecutiveCorrect: 0,
    tabHidden: false,
    ...overrides,
  };
}

describe('design/juice/resolve', () => {
  it('merges skin override with DEFAULT_JUICE without mutating defaults', () => {
    const customSkin: Pick<SkinModule, 'juice'> = {
      juice: {
        'ui.tap': {
          sound: { cue: 'custom_tap', pitch: 'fixed', gainDb: -2, quantize: 'none' },
        },
      },
    };
    const tapPlan = resolveJuice('ui.tap', {}, makeEnv(), customSkin);
    expect(tapPlan.recipe.sound?.cue).toBe('custom_tap');
    expect(DEFAULT_JUICE['ui.tap'].sound?.cue).toBe('tap');

    const fallbackPlan = resolveJuice('answer.perfect', { combo: 3 }, makeEnv(), customSkin);
    expect(fallbackPlan.recipe.sound?.cue).toBe(DEFAULT_JUICE['answer.perfect'].sound?.cue);
    expect(fallbackPlan.suppressed).toBe(false);
  });

  it('G20: suppresses everything when tabHidden is true', () => {
    const plan = resolveJuice('answer.perfect', { combo: 5 }, makeEnv({ tabHidden: true }));
    expect(plan.suppressed).toBe(true);
    expect(plan.suppressReason).toBe('tab-hidden');
    expect(plan.recipe).toEqual({});
    expect(plan.intensityScale).toBe(0);
  });

  it('G16: examLock keeps only visual ui.tap and timer.*, suppresses answer.* and others', () => {
    const tap = resolveJuice('ui.tap', {}, makeEnv({ examLock: true }));
    expect(tap.suppressed).toBe(false);
    expect(tap.recipe.motion).toBeDefined();
    expect(tap.recipe.sound).toBeUndefined();
    expect(tap.recipe.vfx).toBeUndefined();
    expect(tap.recipe.haptic).toBeUndefined();

    const timerWarn = resolveJuice('timer.warn', {}, makeEnv({ examLock: true }));
    expect(timerWarn.suppressed).toBe(false);
    expect(timerWarn.recipe.sound?.cue).toBe('tick');

    const timerEnd = resolveJuice('timer.end', {}, makeEnv({ examLock: true }));
    expect(timerEnd.suppressed).toBe(false);
    expect(timerEnd.recipe.sound?.cue).toBe('countdownEnd');

    const ans = resolveJuice('answer.perfect', { combo: 5 }, makeEnv({ examLock: true }));
    expect(ans.suppressed).toBe(true);
    expect(ans.suppressReason).toBe('exam-lock');
    expect(ans.recipe).toEqual({});

    const combo = resolveJuice('combo.milestone', { combo: 10 }, makeEnv({ examLock: true }));
    expect(combo.suppressed).toBe(true);
  });

  it('G15: calm zone keeps only sound/copy (color via CSS), strips motion/vfx/screen/haptic/stamp and quantize', () => {
    const plan = resolveJuice(
      'answer.perfect',
      { combo: 4 },
      makeEnv({ calm: true, bgmPlaying: true, beatDistanceMs: 20, beatEighthMs: 50 }),
    );
    expect(plan.suppressed).toBe(false);
    expect(plan.recipe.sound).toBeDefined();
    expect(plan.recipe.copy).toBeDefined();
    expect(plan.recipe.motion).toBeUndefined();
    expect(plan.recipe.vfx).toBeUndefined();
    expect(plan.recipe.screen).toBeUndefined();
    expect(plan.recipe.haptic).toBeUndefined();
    expect(plan.recipe.stamp).toBeUndefined();
    expect(plan.accentDelayMs).toBe(0);

    // Event with only motion gets suppressed in calm zone
    const route = resolveJuice('route.enter', {}, makeEnv({ calm: true }));
    expect(route.suppressed).toBe(true);
    expect(route.suppressReason).toBe('calm-zone');
  });

  it('G17: learningAudioActive strips sound from all events', () => {
    const plan = resolveJuice('answer.perfect', {}, makeEnv({ learningAudioActive: true }));
    expect(plan.recipe.sound).toBeUndefined();
    expect(plan.recipe.motion).toBeDefined();
  });

  it('G18 & G19: juiceLevel light/off and reducedMotion degrade cleanly and strip WAAPI transform', () => {
    const light = resolveJuice('combo.milestone', { combo: 10 }, makeEnv({ juiceLevel: 'light' }));
    expect(light.recipe.screen).toBeUndefined();
    expect(light.intensityScale).toBe(0.5);
    const origVfx = DEFAULT_JUICE['combo.milestone'].vfx!;
    expect(light.recipe.vfx?.count[1]).toBe(Math.round(origVfx.count[1] * 0.5));

    const off = resolveJuice('answer.perfect', {}, makeEnv({ juiceLevel: 'off' }));
    expect(off.recipe.motion).toBeUndefined();
    expect(off.recipe.vfx).toBeUndefined();
    expect(off.recipe.screen).toBeUndefined();
    expect(off.recipe.haptic).toBeUndefined();
    expect(off.recipe.sound).toBeDefined();
    expect(off.intensityScale).toBe(0);

    const offMotionOnly = resolveJuice('route.enter', {}, makeEnv({ juiceLevel: 'off' }));
    expect(offMotionOnly.suppressed).toBe(true);
    expect(offMotionOnly.suppressReason).toBe('juice-off');

    // G19: reducedMotion strips transform keyframes and screen shake/hitstop/flash
    const reduced = resolveJuice('answer.perfect', {}, makeEnv({ reducedMotion: true, juiceLevel: 'full' }));
    expect(reduced.recipe.screen).toBeUndefined();
    if (reduced.recipe.motion) {
      for (const frame of reduced.recipe.motion.keyframes) {
        expect('transform' in frame).toBe(false);
      }
    }
    expect(reduced.intensityScale).toBe(0.5);
  });

  it('G10: scales positive answer.* intensity & particles to 0.7 after 20 consecutive correct, resets at milestone', () => {
    const normal = resolveJuice('answer.perfect', {}, makeEnv({ consecutiveCorrect: 19 }));
    expect(normal.intensityScale).toBe(1);

    const decayed = resolveJuice('answer.perfect', {}, makeEnv({ consecutiveCorrect: 20 }));
    expect(decayed.intensityScale).toBe(0.7);
    const baseMax = DEFAULT_JUICE['answer.perfect'].vfx!.count[1];
    expect(decayed.recipe.vfx?.count[1]).toBe(Math.round(baseMax * 0.7));

    // Reset at milestone -> full intensity
    const milestone = resolveJuice('combo.milestone', { combo: 20 }, makeEnv({ consecutiveCorrect: 25 }));
    expect(milestone.intensityScale).toBe(1);

    // answer.miss is not scaled by G10
    const miss = resolveJuice('answer.miss', {}, makeEnv({ consecutiveCorrect: 25 }));
    expect(miss.intensityScale).toBe(1);
  });

  it('G2: never quantizes L1 tap/select; quantizes eighth/stamp only when beatDistanceMs <= beatEighthMs and latency <= 80ms', () => {
    const beatEnv = makeEnv({
      skin: 'phonk',
      bgmPlaying: true,
      beatDistanceMs: 32,
      beatEighthMs: 50,
      outputLatencyMs: 40,
    });

    // L1 tap & card.select NEVER quantize
    expect(resolveJuice('ui.tap', {}, beatEnv).accentDelayMs).toBe(0);
    expect(resolveJuice('card.select', {}, beatEnv).accentDelayMs).toBe(0);

    // combo.milestone has quantize: 'eighth' and stamp -> gets quantized
    const quantized = resolveJuice('combo.milestone', { combo: 10 }, beatEnv);
    expect(quantized.accentDelayMs).toBe(32);

    // Too far from beat (> beatEighthMs) -> 0
    const tooFar = resolveJuice('combo.milestone', { combo: 10 }, makeEnv({ ...beatEnv, beatDistanceMs: 65 }));
    expect(tooFar.accentDelayMs).toBe(0);

    // Bluetooth high latency (> 80ms) -> 0 and audio quantize disabled
    const bt = resolveJuice('combo.milestone', { combo: 10 }, makeEnv({ ...beatEnv, outputLatencyMs: 120 }));
    expect(bt.accentDelayMs).toBe(0);
    expect(bt.recipe.sound?.quantize).toBe('none');
  });
});

describe('design/juice/index public API', () => {
  afterEach(() => {
    resetJuiceBusForTests();
  });

  it('exposes juice, reportAnswer, useJuice, setJuiceLevel, setJuiceExecutor, setJuiceEnvProvider', () => {
    expect(useJuice()).toBe(juice);
    expect(getJuiceLevel()).toBe('full');

    setJuiceLevel('light');
    expect(getJuiceLevel()).toBe('light');

    const executed: string[] = [];
    setJuiceExecutor((plan) => {
      executed.push(plan.event);
    });
    setJuiceEnvProvider(() => makeEnv({ juiceLevel: getJuiceLevel() }));
    setJuiceSkinProvider(() => null);

    const plan = juice('ui.tap', {});
    expect(plan.event).toBe('ui.tap');
    expect(executed).toEqual(['ui.tap']);

    const judged = reportAnswer({ correct: true, attempt: 1, hintUsed: false, combo: 3 });
    expect(judged).toEqual({ judgement: 'PERFECT', event: 'answer.perfect' });
    expect(executed).toEqual(['ui.tap', 'answer.perfect']);

    const missed = reportAnswer({ correct: false });
    expect(missed).toEqual({ judgement: 'MISS', event: 'answer.miss' });
    expect(executed).toEqual(['ui.tap', 'answer.perfect', 'answer.miss']);
  });
});
