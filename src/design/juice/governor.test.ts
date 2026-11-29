import { describe, expect, it } from 'vitest';
import type { JuiceEvent, JuiceRecipe, ResolvedJuicePlan } from '../../skins/_contract/types';
import { createJuiceGovernor } from './governor';

function makePlan(
  event: JuiceEvent,
  recipe: JuiceRecipe,
  context: ResolvedJuicePlan['context'] = {},
  suppressed = false,
): ResolvedJuicePlan {
  return {
    event,
    recipe,
    context,
    accentDelayMs: 0,
    intensityScale: 1,
    suppressed,
  };
}

describe('design/juice/governor', () => {
  it('passes through suppressed plans untouched', () => {
    const gov = createJuiceGovernor();
    const plan = makePlan('answer.perfect', {}, {}, true);
    expect(gov.admit(plan, 1000)).toEqual(plan);
  });

  it('G5: enforces shake allowlist, <= 4px, <= 250ms, 20s global cooldown, and 0 for miss', () => {
    const gov = createJuiceGovernor();

    // answer.miss MUST NEVER shake even if recipe requests it
    const miss = gov.admit(
      makePlan('answer.miss', { screen: { shakePx: 4, shakeMs: 200 }, sound: { cue: 'wrong' } }),
      1_000,
    );
    expect(miss.recipe.screen).toBeUndefined();

    // combo.milestone < 10 -> no shake
    const lowCombo = gov.admit(
      makePlan('combo.milestone', { screen: { shakePx: 3, shakeMs: 150 } }, { combo: 5 }),
      2_000,
    );
    expect(lowCombo.recipe.screen?.shakePx).toBeUndefined();

    // session.rank A (< S) -> no shake
    const rankA = gov.admit(
      makePlan('session.rank', { screen: { shakePx: 3, shakeMs: 150 } }, { rank: 'A' }),
      3_000,
    );
    expect(rankA.recipe.screen?.shakePx).toBeUndefined();

    // combo.milestone >= 10 -> allowed, clamped to <= 4px and <= 250ms
    const combo10 = gov.admit(
      makePlan('combo.milestone', { screen: { shakePx: 9, shakeMs: 500 } }, { combo: 10 }),
      10_000,
    );
    expect(combo10.recipe.screen?.shakePx).toBe(4);
    expect(combo10.recipe.screen?.shakeMs).toBe(250);

    // Within 20s cooldown -> blocked even for boss.hit
    const tooSoon = gov.admit(
      makePlan('boss.hit', { screen: { shakePx: 3, shakeMs: 120 } }),
      25_000,
    );
    expect(tooSoon.recipe.screen?.shakePx).toBeUndefined();

    // After 20s cooldown (>= 30_000) -> allowed again for session.rank >= S
    const rankS = gov.admit(
      makePlan('session.rank', { screen: { shakePx: 3, shakeMs: 180 } }, { rank: 'S' }),
      30_000,
    );
    expect(rankS.recipe.screen?.shakePx).toBe(3);
    expect(rankS.recipe.screen?.shakeMs).toBe(180);

    // level.up after cooldown -> allowed
    const lvl = gov.admit(
      makePlan('level.up', { screen: { shakePx: 2, shakeMs: 150 } }),
      400_000,
    );
    expect(lvl.recipe.screen?.shakePx).toBe(2);
  });

  it('G6: caps flash <= 120ms, <= 1/s, and max 1 full-screen result flash per session', () => {
    const gov = createJuiceGovernor();

    const f1 = gov.admit(makePlan('boss.hit', { screen: { flashMs: 300 } }), 1_000);
    expect(f1.recipe.screen?.flashMs).toBe(120);

    // Within 1 second -> stripped
    const f2 = gov.admit(makePlan('boss.hit', { screen: { flashMs: 80 } }), 1_500);
    expect(f2.recipe.screen?.flashMs).toBeUndefined();

    // Result full-frame flash allowed once per session
    const r1 = gov.admit(makePlan('session.rank', { screen: { flashMs: 100 } }, { rank: 'SS' }), 5_000);
    expect(r1.recipe.screen?.flashMs).toBe(100);

    // Second result flash in same session -> stripped even after > 5 min
    const r2 = gov.admit(makePlan('session.end', { screen: { flashMs: 100 } }), 400_000);
    expect(r2.recipe.screen?.flashMs).toBeUndefined();

    // After resetSession -> allowed again
    gov.resetSession();
    const r3 = gov.admit(makePlan('session.rank', { screen: { flashMs: 90 } }, { rank: 'SSS' }), 800_000);
    expect(r3.recipe.screen?.flashMs).toBe(90);
  });

  it('G7: enforces hitstop caps (perfect <= 70ms, milestone <= 130ms, rank S+ <= 200ms, 0 for miss)', () => {
    const gov = createJuiceGovernor();

    const miss = gov.admit(makePlan('answer.miss', { screen: { hitstopMs: 80 } }), 1_000);
    expect(miss.recipe.screen).toBeUndefined();

    const perf = gov.admit(makePlan('answer.perfect', { screen: { hitstopMs: 120 } }), 2_000);
    expect(perf.recipe.screen?.hitstopMs).toBe(70);

    const mile = gov.admit(makePlan('combo.milestone', { screen: { hitstopMs: 250 } }, { combo: 10 }), 3_000);
    expect(mile.recipe.screen?.hitstopMs).toBe(130);

    const rankLow = gov.admit(makePlan('session.rank', { screen: { hitstopMs: 180 } }, { rank: 'B' }), 400_000);
    expect(rankLow.recipe.screen?.hitstopMs).toBeUndefined();

    const rankHigh = gov.admit(makePlan('session.rank', { screen: { hitstopMs: 300 } }, { rank: 'S' }), 800_000);
    expect(rankHigh.recipe.screen?.hitstopMs).toBe(200);
  });

  it('G8: enforces particle caps (<= 24 normal, <= 60 result, <= 150 live with 900ms TTL)', () => {
    const gov = createJuiceGovernor();

    // Normal burst capped at 24
    const b1 = gov.admit(makePlan('answer.perfect', { vfx: { preset: 'spark', count: [20, 40], from: 'anchor' } }), 1_000);
    expect(b1.recipe.vfx?.count).toEqual([20, 24]);

    // Result burst capped at 60
    const b2 = gov.admit(makePlan('session.end', { vfx: { preset: 'confetti', count: [50, 90], from: 'stage' } }), 1_100);
    expect(b2.recipe.vfx?.count).toEqual([50, 60]);

    // Live particles = 24 + 60 = 84; add another 60 -> 144; next normal gets only 6 remaining
    const b3 = gov.admit(makePlan('level.up', { vfx: { preset: 'confetti', count: [40, 60], from: 'stage' } }), 1_200);
    expect(b3.recipe.vfx?.count[1]).toBe(60); // 84 + 60 = 144 (note: level.up might be G11 throttled after session.end? Let's test via answer.perfect!)

    const b4 = gov.admit(makePlan('answer.perfect', { vfx: { preset: 'spark', count: [10, 24], from: 'anchor' } }), 1_300);
    expect(b4.recipe.vfx?.count).toEqual([6, 6]);

    // At 150 live -> next burst stripped completely
    const b5 = gov.admit(makePlan('answer.perfect', { vfx: { preset: 'spark', count: [4, 12], from: 'anchor' } }), 1_400);
    expect(b5.recipe.vfx).toBeUndefined();

    // After 900ms TTL expires -> budget freed
    const b6 = gov.admit(makePlan('answer.perfect', { vfx: { preset: 'spark', count: [10, 24], from: 'anchor' } }), 2_500);
    expect(b6.recipe.vfx?.count).toEqual([10, 24]);
  });

  it('G9: enforces max 3 active channels for repeating events and max 5 for rare events', () => {
    const gov = createJuiceGovernor();

    const repeating = gov.admit(
      makePlan('answer.perfect', {
        motion: { target: 'anchor', keyframes: [{ opacity: 1 }], durationMs: 120 },
        sound: { cue: 'correct' },
        vfx: { preset: 'spark', count: [6, 12], from: 'anchor' },
        copy: { pool: ['Tốt!'] },
        screen: { hitstopMs: 60 },
        haptic: 10,
      }),
      1_000,
    );
    const repeatingChannels = Object.keys(repeating.recipe).filter(
      (k) => k !== 'haptic' && repeating.recipe[k as keyof JuiceRecipe] !== undefined,
    );
    expect(repeatingChannels.length).toBeLessThanOrEqual(3);

    const rare = gov.admit(
      makePlan(
        'combo.milestone',
        {
          motion: { target: 'combo', keyframes: [{ opacity: 1 }], durationMs: 200 },
          sound: { cue: 'streak' },
          vfx: { preset: 'burst', count: [10, 20], from: 'stage' },
          stamp: { slot: 'stage', component: 'ComboStamp' },
          screen: { shakePx: 3, shakeMs: 150, hitstopMs: 110 },
          copy: { pool: ['Chuỗi 10!'] },
          haptic: [10, 20],
        },
        { combo: 10 },
      ),
      2_000,
    );
    const rareChannels = Object.keys(rare.recipe).filter(
      (k) => k !== 'haptic' && rare.recipe[k as keyof JuiceRecipe] !== undefined,
    );
    expect(rareChannels.length).toBeLessThanOrEqual(5);
  });

  it('G9: haptic không tính vào trần kênh — sự kiện lặp motion+sound+vfx+haptic giữ đủ 3 kênh + haptic', () => {
    const gov = createJuiceGovernor();
    const out = gov.admit(
      makePlan('answer.good', {
        motion: { target: 'anchor', keyframes: [{ opacity: 1 }, { opacity: 0.9 }], durationMs: 120 },
        sound: { cue: 'correct' },
        vfx: { preset: 'dot', count: [4, 8], from: 'anchor' },
        haptic: 8,
      }),
      1_000,
    );
    expect(out.recipe.motion).toBeDefined();
    expect(out.recipe.sound).toBeDefined();
    expect(out.recipe.vfx).toBeDefined();
    expect(out.recipe.haptic).toBe(8);

    // Thêm copy (kênh thứ 4) → copy bị cắt, haptic vẫn còn
    const four = gov.admit(
      makePlan('answer.perfect', {
        motion: { target: 'anchor', keyframes: [{ opacity: 1 }, { opacity: 0.9 }], durationMs: 120 },
        sound: { cue: 'correct' },
        vfx: { preset: 'spark', count: [6, 12], from: 'anchor' },
        copy: { pool: ['Tốt!'] },
        haptic: [10, 20],
      }),
      5_000,
    );
    expect(four.recipe.copy).toBeUndefined();
    expect(four.recipe.motion && four.recipe.sound && four.recipe.vfx).toBeTruthy();
    expect(four.recipe.haptic).toEqual([10, 20]);
  });

  it('G9: thông báo trợ năng (copy.aria) không bao giờ bị cắt, không chiếm chỗ kênh giác quan', () => {
    const gov = createJuiceGovernor();
    const out = gov.admit(
      makePlan('answer.good', {
        motion: { target: 'anchor', keyframes: [{ opacity: 1 }, { opacity: 0.9 }], durationMs: 120 },
        sound: { cue: 'correct' },
        vfx: { preset: 'dot', count: [4, 8], from: 'anchor' },
        copy: { pool: ['Đúng'], aria: true },
        haptic: 8,
      }),
      1_000,
    );
    expect(out.recipe.copy).toEqual({ pool: ['Đúng'], aria: true });
    expect(out.recipe.motion && out.recipe.sound && out.recipe.vfx).toBeTruthy();
    expect(out.recipe.haptic).toBe(8);
  });

  it('G11: throttles non-exempt major celebrations to <= 1 per 5 minutes while exempting combo milestones 5/10/20/50', () => {
    const gov = createJuiceGovernor();

    // First non-exempt major celebration (combo 15) -> allowed
    const m15 = gov.admit(
      makePlan(
        'combo.milestone',
        {
          motion: { target: 'combo', keyframes: [{ opacity: 1 }], durationMs: 200 },
          sound: { cue: 'streak' },
          stamp: { slot: 'stage', component: 'ComboStamp' },
          screen: { shakePx: 3, shakeMs: 150 },
        },
        { combo: 15 },
      ),
      10_000,
    );
    expect(m15.recipe.stamp).toBeDefined();

    // Another non-exempt major celebration 60s later (combo 25) -> downgraded (no stamp/screen)
    const m25 = gov.admit(
      makePlan(
        'combo.milestone',
        {
          motion: { target: 'combo', keyframes: [{ opacity: 1 }], durationMs: 200 },
          sound: { cue: 'streak' },
          stamp: { slot: 'stage', component: 'ComboStamp' },
          screen: { shakePx: 3, shakeMs: 150 },
        },
        { combo: 25 },
      ),
      70_000,
    );
    expect(m25.recipe.stamp).toBeUndefined();
    expect(m25.recipe.screen).toBeUndefined();
    expect(m25.recipe.sound).toBeDefined();

    // Exempt milestone (combo 20 and combo 50) -> ALWAYS keeps stamp even within 5 minutes!
    const m20 = gov.admit(
      makePlan(
        'combo.milestone',
        {
          motion: { target: 'combo', keyframes: [{ opacity: 1 }], durationMs: 200 },
          sound: { cue: 'streak' },
          stamp: { slot: 'stage', component: 'ComboStamp' },
        },
        { combo: 20 },
      ),
      80_000,
    );
    expect(m20.recipe.stamp).toBeDefined();

    // After 5 minutes (>= 310_000ms) -> non-exempt allowed again
    const m35 = gov.admit(
      makePlan(
        'combo.milestone',
        {
          motion: { target: 'combo', keyframes: [{ opacity: 1 }], durationMs: 200 },
          sound: { cue: 'streak' },
          stamp: { slot: 'stage', component: 'ComboStamp' },
        },
        { combo: 35 },
      ),
      310_000,
    );
    expect(m35.recipe.stamp).toBeDefined();

    // Covers getStats and reset
    expect(gov.getStats(310_000).lastMajorCelebrationAt).toBe(310_000);
    gov.reset();
    expect(gov.getStats(310_000).lastMajorCelebrationAt).toBe(-Infinity);
  });
});
