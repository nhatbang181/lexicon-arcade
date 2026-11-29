// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedJuicePlan, SoundKit } from '../../skins/_contract/types';
import {
  acquireAudioPriority,
  resetDuckingCoordinatorForTests,
} from '../../core/audio/duckingCoordinator';
import { resetMotionPrefForTest, setMotionPref } from '../fx/motionPref';
import {
  executeJuicePlan,
  juice,
  resetJuiceBusForTests,
  resetJuiceExecutorForTests,
  restoreDefaultJuiceExecutor,
  setJuiceRuntimeSignals,
  setJuiceSfxEngineForTests,
  setJuiceSkinProvider,
} from './index';

function makeMockAnim() {
  return {
    playState: 'running',
    currentTime: 0,
    onfinish: null as null | (() => void),
    oncancel: null as null | (() => void),
    effect: { getTiming: () => ({ duration: 220 }) },
    finish: vi.fn(),
    cancel: vi.fn(),
  } as unknown as Animation;
}

describe('design/juice/execute — WAAPI, sfxEngine/sfxBank, fxCanvas, haptic, G4/G15/G17/G19', () => {
  beforeEach(() => {
    resetJuiceBusForTests();
    resetJuiceExecutorForTests();
    resetDuckingCoordinatorForTests();
    resetMotionPrefForTest();
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('data-reduced-motion');
    document.documentElement.removeAttribute('data-exam-lock');
    document.documentElement.removeAttribute('data-mode');
    document.documentElement.setAttribute('data-atmosphere', 'standard');
  });

  afterEach(() => {
    vi.useRealTimers();
    resetJuiceBusForTests();
    resetJuiceExecutorForTests();
    resetDuckingCoordinatorForTests();
    resetMotionPrefForTest();
  });

  it('thực thi WAAPI transform/opacity, phát SFX qua sfxEngine + sfxBank, bắn hạt, haptic và aria-live', () => {
    const anchor = document.createElement('button');
    const mockAnim = makeMockAnim();
    const animateSpy = vi.fn(() => mockAnim);
    anchor.animate = animateSpy as unknown as typeof anchor.animate;
    anchor.getBoundingClientRect = () =>
      ({ left: 100, top: 120, width: 120, height: 48, right: 220, bottom: 168, x: 100, y: 120, toJSON: () => ({}) }) as DOMRect;
    document.body.appendChild(anchor);

    const sfxPlay = vi.fn((_name: string, _opts?: { rate?: number }) => 1);
    const emitSpy = vi.fn(() => 10);
    const hapticSpy = vi.fn(() => true);

    const soundKit: SoundKit = {
      bank: {
        correct: { src: 'sprite', ids: ['c1', 'c2'], gainDb: 0 },
      },
    };

    const plan: ResolvedJuicePlan = {
      event: 'answer.perfect',
      context: { anchor, combo: 2 },
      accentDelayMs: 0,
      intensityScale: 1,
      suppressed: false,
      recipe: {
        motion: {
          target: 'anchor',
          keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
          durationMs: 220,
        },
        sound: { cue: 'correct', pitch: 'combo-pentatonic', gainDb: 0, quantize: 'none' },
        vfx: { preset: 'spark', count: [10, 10], from: 'anchor' },
        haptic: 14,
        copy: { pool: ['Chuẩn xác!'], aria: true },
      },
    };

    executeJuicePlan(plan, {
      sfxEngine: { play: sfxPlay },
      emitFn: emitSpy,
      hapticFn: hapticSpy,
      getSoundKit: () => soundKit,
      isReducedMotion: () => false,
    });

    expect(animateSpy).toHaveBeenCalledTimes(1);
    const [frames, opts] = animateSpy.mock.calls[0] as unknown as [Keyframe[], KeyframeAnimationOptions];
    expect(frames.length).toBe(3);
    expect(opts.iterations).toBe(1);
    expect(opts.duration).toBe(220);

    // SFX đi qua sfxEngine với rate ngũ cung (combo=2 -> +4 bán cung)
    expect(sfxPlay).toHaveBeenCalledTimes(1);
    expect(sfxPlay.mock.calls[0][0]).toBe('correct');
    expect((sfxPlay.mock.calls[0][1] as { rate?: number }).rate).toBeCloseTo(Math.pow(2, 4 / 12), 3);

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith('spark', { x: 160, y: 144, count: 10 });
    expect(hapticSpy).toHaveBeenCalledWith(14);

    const live = document.getElementById('lexicon-juice-live');
    expect(live?.getAttribute('aria-live')).toBe('polite');
    expect(live?.textContent).toBe('Chuẩn xác!');
  });

  it('G19: reducedMotion chặn toàn bộ WAAPI transform, screen shake/flash và hạt', () => {
    const anchor = document.createElement('div');
    const animateSpy = vi.fn(() => makeMockAnim());
    anchor.animate = animateSpy as unknown as typeof anchor.animate;
    document.body.appendChild(anchor);

    const stage = document.createElement('div');
    stage.setAttribute('data-ui', 'stage');
    const stageAnimateSpy = vi.fn(() => makeMockAnim());
    stage.animate = stageAnimateSpy as unknown as typeof stage.animate;
    document.body.appendChild(stage);

    const emitSpy = vi.fn(() => 0);

    const plan: ResolvedJuicePlan = {
      event: 'combo.milestone',
      context: { anchor, combo: 10 },
      accentDelayMs: 0,
      intensityScale: 1,
      suppressed: false,
      recipe: {
        motion: {
          target: 'anchor',
          keyframes: [
            { opacity: 0.8, transform: 'scale(1)' },
            { opacity: 1, transform: 'scale(1.2)' },
          ],
          durationMs: 240,
        },
        vfx: { preset: 'burst', count: [12, 12], from: 'stage' },
        screen: { shakePx: 3, shakeMs: 180, flashMs: 100 },
      },
    };

    executeJuicePlan(plan, {
      emitFn: emitSpy,
      isReducedMotion: () => true,
    });

    // Anchor chỉ giữ opacity, 0 transform
    expect(animateSpy).toHaveBeenCalledTimes(1);
    const [frames] = animateSpy.mock.calls[0] as unknown as [Keyframe[]];
    for (const f of frames) {
      expect('transform' in f).toBe(false);
      expect('opacity' in f).toBe(true);
    }
    expect(stageAnimateSpy).not.toHaveBeenCalled();
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('G17 + bus runtime: learningAudioActive từ duckingCoordinator tắt âm thanh juice nhưng vẫn giữ motion', () => {
    restoreDefaultJuiceExecutor();
    const sfxPlay = vi.fn(() => 1);
    setJuiceSfxEngineForTests({ play: sfxPlay });
    setJuiceSkinProvider(() => null);
    setJuiceRuntimeSignals({
      skin: 'standard',
      juiceLevel: 'full',
      examLock: false,
      bgmPlaying: false,
    });

    const release = acquireAudioPriority('listening');
    const plan = juice('answer.perfect', { combo: 2 });
    expect(plan.recipe.sound).toBeUndefined();
    expect(sfxPlay).not.toHaveBeenCalled();
    release();

    const planAfter = juice('answer.perfect', { combo: 2 });
    expect(planAfter.recipe.sound).toBeDefined();
    expect(sfxPlay).toHaveBeenCalledTimes(1);
  });

  it('G2: quantize âm đuôi theo accentDelayMs, nhưng tiếng chạm L1 luôn phát tức thì 0ms', () => {
    vi.useFakeTimers();
    const sfxPlay = vi.fn((_name: string, _opts?: { rate?: number }) => 1);

    const plan: ResolvedJuicePlan = {
      event: 'combo.milestone',
      context: { combo: 5 },
      accentDelayMs: 35,
      intensityScale: 1,
      suppressed: false,
      recipe: {
        sound: { cue: 'streak', pitch: 'combo-pentatonic', quantize: 'eighth' },
      },
    };

    executeJuicePlan(plan, { sfxEngine: { play: sfxPlay }, isReducedMotion: () => false });
    expect(sfxPlay).not.toHaveBeenCalled();
    vi.advanceTimersByTime(35);
    expect(sfxPlay).toHaveBeenCalledTimes(1);
    expect(sfxPlay.mock.calls[0][0]).toBe('streak');
  });

  it('INV-SK-07: không bắn hạt chồng lên vùng calm zone ([data-ui="passage"])', () => {
    const passage = document.createElement('article');
    passage.setAttribute('data-ui', 'passage');
    passage.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    document.body.appendChild(passage);

    const emitSpy = vi.fn(() => 10);
    executeJuicePlan(
      {
        event: 'answer.perfect',
        context: { point: { x: 120, y: 120 } },
        accentDelayMs: 0,
        intensityScale: 1,
        suppressed: false,
        recipe: { vfx: { preset: 'spark', count: [8, 8], from: 'anchor' } },
      },
      { emitFn: emitSpy, isReducedMotion: () => false },
    );
    expect(emitSpy).not.toHaveBeenCalled();
  });

  const plan = (
    event: ResolvedJuicePlan['event'],
    context: ResolvedJuicePlan['context'],
    recipe: ResolvedJuicePlan['recipe'] = {},
  ): ResolvedJuicePlan => ({
    event,
    context,
    accentDelayMs: 0,
    intensityScale: 1,
    suppressed: false,
    recipe,
  });

  it('chữ nổi: ctx.label (+N XP) của answer.* đi qua numberPop, tắt trong calm zone, reduced-motion và với sự kiện ui.*', () => {
    const popSpy = vi.fn(() => true);
    const base = { numberPopFn: popSpy, emitFn: vi.fn(() => 0), isReducedMotion: () => false };

    executeJuicePlan(plan('answer.perfect', { label: '+5 XP', point: { x: 300, y: 200 } }), base);
    expect(popSpy).toHaveBeenCalledTimes(1);
    expect(popSpy.mock.calls[0]).toMatchObject(['+5 XP', { forceMilestone: false }]);

    executeJuicePlan(plan('level.up', { label: 'LÊN TẦNG!', point: { x: 300, y: 200 } }), base);
    expect(popSpy.mock.calls[1]).toMatchObject(['LÊN TẦNG!', { forceMilestone: true, durationMs: 900 }]);

    executeJuicePlan(plan('ui.toggle', { label: 'Lofi', point: { x: 300, y: 200 } }), base);
    expect(popSpy).toHaveBeenCalledTimes(2);

    executeJuicePlan(plan('answer.perfect', { label: '+5 XP', point: { x: 300, y: 200 } }), {
      ...base,
      isReducedMotion: () => true,
    });
    expect(popSpy).toHaveBeenCalledTimes(2);

    const passage = document.createElement('article');
    passage.setAttribute('data-ui', 'passage');
    passage.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 600, height: 600, right: 600, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    document.body.appendChild(passage);
    executeJuicePlan(plan('answer.perfect', { label: '+5 XP', point: { x: 300, y: 200 } }), base);
    expect(popSpy).toHaveBeenCalledTimes(2);
  });

  it('answer.near không có vfx trong công thức vẫn bắn hạt nhẹ; answer.perfect bị governor cắt haptic vẫn rung nhẹ', () => {
    const emitSpy = vi.fn(() => 5);
    const hapticSpy = vi.fn(() => true);
    const deps = { emitFn: emitSpy, hapticFn: hapticSpy, isReducedMotion: () => false };

    executeJuicePlan(plan('answer.near', { point: { x: 300, y: 200 } }), deps);
    expect(emitSpy).toHaveBeenCalledTimes(1);
    const emitted = emitSpy.mock.calls[0] as unknown as [string, { count: number }];
    expect(emitted[1].count).toBeGreaterThanOrEqual(5);

    executeJuicePlan(plan('answer.perfect', { point: { x: 300, y: 200 } }), deps);
    expect(hapticSpy).toHaveBeenCalledWith(14);

    // Công thức đã có haptic thì dùng đúng haptic đó, không bù thêm
    hapticSpy.mockClear();
    executeJuicePlan(plan('answer.perfect', { point: { x: 300, y: 200 } }, { haptic: 20 }), deps);
    expect(hapticSpy).toHaveBeenCalledTimes(1);
    expect(hapticSpy).toHaveBeenCalledWith(20);

    // answer.miss không bao giờ được bù haptic/hạt
    hapticSpy.mockClear();
    emitSpy.mockClear();
    executeJuicePlan(plan('answer.miss', { point: { x: 300, y: 200 } }), deps);
    expect(hapticSpy).not.toHaveBeenCalled();
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('G19 + reducedMotion qua motionPref chặn transform ngay từ tầng bus', () => {
    restoreDefaultJuiceExecutor();
    setMotionPref({ prefReducedMotion: true });
    const plan = juice('ui.tap', {});
    expect(plan.recipe.motion).toBeUndefined();
  });
});
