import { afterEach, describe, expect, it } from 'vitest';
import type { JuiceEvent, SkinId, SkinModule } from './types';
import { CORE_JUICE_EVENTS, SKIN_IDS } from './types';
import {
  SKIN_REGISTRY,
  listRegisteredSkinIds,
  loadSkinModule,
  registerSkinLoader,
  resetSkinRegistryForTests,
} from './registry';
import {
  REQUIRED_LOFI_SCENE_TOKENS,
  REQUIRED_SKIN_TOKENS,
  checkCoreJuiceEvents,
  findRawColorsInData,
  validateSkinModule,
  validateSkinTokens,
} from './validate';

function createValidSkinModule(id: SkinId = 'standard'): SkinModule {
  const juice: Partial<Record<JuiceEvent, NonNullable<SkinModule['juice'][JuiceEvent]>>> = {};
  for (const ev of CORE_JUICE_EVENTS) {
    juice[ev] = {
      sound: { cue: ev.replace('.', '_'), pitch: 'fixed' },
      copy: { pool: ['Tốt lắm'] },
    };
  }

  return {
    id,
    voice: {
      name: 'Phòng thi',
      tagline: 'Tờ đề giấy, bút chì, dấu đỏ chuẩn thi',
      judgement: {
        PERFECT: 'Xuất sắc',
        GREAT: 'Rất tốt',
        GOOD: 'Đạt',
        NEAR: 'Gần đúng',
        MISS: 'Chưa đúng',
      },
      rankLabel: {
        SSS: 'Tuyệt đối',
        SS: 'Xuất chúng',
        S: 'Xuất sắc',
        A: 'Giỏi',
        B: 'Khá',
        C: 'Đạt',
        D: 'Cố gắng',
      },
      praisePool: ['Chuẩn xác'],
      missPool: ['Xem lại đáp án nhé'],
      comboPrefix: 'Chuỗi',
      emptyPrompt: 'Bắt đầu làm bài',
      errorFallback: 'Thử lại sau',
    },
    motion: {
      spring: {
        snap: { stiffness: 600, damping: 30 },
        punch: { stiffness: 900, damping: 18 },
        follow: { stiffness: 400, damping: 40 },
        soft: { stiffness: 180, damping: 22 },
      },
      dur: {
        press: 60,
        hover: 120,
        flip: 450,
        deal: 320,
        dealStagger: 60,
        flyOut: 260,
        wrongShake: 240,
        route: 260,
      },
      easing: {
        out: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        in: 'cubic-bezier(0.4, 0, 1, 1)',
        inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
      },
      card: {
        tiltMax: 2,
        tiltMaxHero: 4,
        idleAmp: 0,
        idlePeriod: 6000,
        followK: 30,
        tiltK: 20,
        perspective: 800,
      },
      shake: { maxPx: 3, maxMs: 120 },
      routeStyle: 'page-turn',
    },
    juice,
    sound: {
      bank: {
        ui_tap: { src: 'synth', synth: 'tap', gainDb: -14 },
      },
    },
    fonts: {
      display: 'Source Serif 4',
      ui: 'Be Vietnam Pro',
      body: 'Source Serif 4',
      num: 'Cousine',
      faces: [],
    },
    slots: {},
    assets: {
      basePath: `/vault/skins/${id}/`,
    },
  };
}

function buildCompleteTokenMap(skinId?: SkinId): Record<string, string> {
  const map: Record<string, string> = {};
  for (const tok of REQUIRED_SKIN_TOKENS) {
    map[tok] = '1px';
  }
  if (skinId === 'lofi') {
    for (const tok of REQUIRED_LOFI_SCENE_TOKENS) {
      map[tok] = '1px';
    }
  }
  return map;
}

describe('Skin Contract — registry & validate', () => {
  afterEach(() => {
    resetSkinRegistryForTests();
  });

  it('SKIN_REGISTRY có đủ 4 skin chuẩn và loadSkinModule rơi về null an toàn ở GS0', async () => {
    expect(listRegisteredSkinIds()).toEqual(SKIN_IDS);
    for (const id of SKIN_IDS) {
      expect(SKIN_REGISTRY[id].id).toBe(id);
      const loaded = await loadSkinModule(id, { skipCss: true });
      expect(loaded).toBeNull();
    }
    // Mã lạ (ocean/brainwave cũ) tự quy về standard an toàn
    expect(await loadSkinModule('ocean', { skipCss: true })).toBeNull();
    expect(await loadSkinModule('brainwave', { skipCss: true })).toBeNull();
  });

  it('registerSkinLoader cho phép gắn mô-đun và cache kết quả nạp lười', async () => {
    let calls = 0;
    const mod = createValidSkinModule('phonk');
    registerSkinLoader('phonk', async () => {
      calls += 1;
      return mod;
    });

    const first = await loadSkinModule('phonk', { skipCss: true });
    const second = await loadSkinModule('phonk', { skipCss: true });
    expect(first).toBe(mod);
    expect(second).toBe(mod);
    expect(calls).toBe(1);
  });

  it('loadSkinModule bắt lỗi an toàn nếu loader bị từ chối', async () => {
    registerSkinLoader('pixel', async () => {
      throw new Error('network failed');
    });
    const res = await loadSkinModule('pixel', { skipCss: true });
    expect(res).toBeNull();
  });

  it('validateSkinTokens kiểm đủ token bắt buộc cho cả skin thường và Lofi scene tokens', () => {
    const okStandard = validateSkinTokens(buildCompleteTokenMap('standard'), 'standard');
    expect(okStandard.ok).toBe(true);
    expect(okStandard.missing).toEqual([]);

    const missingLofiScene = validateSkinTokens(buildCompleteTokenMap('standard'), 'lofi');
    expect(missingLofiScene.ok).toBe(false);
    expect(missingLofiScene.missing).toEqual([...REQUIRED_LOFI_SCENE_TOKENS]);

    const okLofi = validateSkinTokens(buildCompleteTokenMap('lofi'), 'lofi');
    expect(okLofi.ok).toBe(true);
  });

  it('checkCoreJuiceEvents phát hiện thiếu bất kỳ sự kiện nào trong 7 CORE_JUICE_EVENTS', () => {
    const mod = createValidSkinModule('standard');
    expect(checkCoreJuiceEvents(mod.juice).ok).toBe(true);

    delete mod.juice['answer.miss'];
    delete mod.juice['route.enter'];
    const res = checkCoreJuiceEvents(mod.juice);
    expect(res.ok).toBe(false);
    expect(res.missing).toEqual(['answer.miss', 'route.enter']);
  });

  it('findRawColorsInData chặn mã màu hex/rgba trong dữ liệu TS (INV-SK-04)', () => {
    const clean = createValidSkinModule('standard');
    expect(findRawColorsInData(clean)).toEqual([]);

    const dirty = createValidSkinModule('phonk');
    dirty.voice.tagline = 'Đèn hậu #FF2E4D sáng rực';
    dirty.juice['ui.tap'] = {
      motion: {
        target: 'anchor',
        durationMs: 90,
        keyframes: [{ backgroundColor: 'rgba(255, 46, 77, 0.5)' }],
      },
    };
    const findings = findRawColorsInData(dirty);
    expect(findings.length).toBe(2);
    expect(findings.map((f) => f.match)).toEqual(['#FF2E4D', 'rgba(255, 46, 77, 0.5)']);
  });

  it('validateSkinModule đạt khi đủ 7 core event, 0 hex, đủ token và trần shake hợp lệ', () => {
    const mod = createValidSkinModule('lofi');
    const res = validateSkinModule(mod, buildCompleteTokenMap('lofi'));
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.missingCoreEvents).toEqual([]);
    expect(res.missingTokens).toEqual([]);
    expect(res.rawColors).toEqual([]);
  });

  it('validateSkinModule báo lỗi khi vượt trần shake, thiếu event lõi, thiếu token hoặc rò hex', () => {
    const mod = createValidSkinModule('pixel');
    mod.motion.shake = { maxPx: 8, maxMs: 400 };
    delete mod.juice['session.rank'];
    mod.voice.emptyPrompt = 'Màu #1a1c2c';
    const partialTokens = buildCompleteTokenMap('pixel');
    delete partialTokens['--color-brand'];

    const res = validateSkinModule(mod, partialTokens);
    expect(res.ok).toBe(false);
    expect(res.missingCoreEvents).toEqual(['session.rank']);
    expect(res.missingTokens).toEqual(['--color-brand']);
    expect(res.rawColors.length).toBe(1);
    expect(res.errors.some((e) => e.includes('maxPx=8'))).toBe(true);
    expect(res.errors.some((e) => e.includes('maxMs=400'))).toBe(true);
  });
});
