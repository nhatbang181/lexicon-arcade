import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { db } from '../../core/storage/db';
import { resetDuckingCoordinatorForTests } from '../../core/audio/duckingCoordinator';
import {
  ATMOSPHERE_KV_KEY,
  ATMOSPHERE_LS_KEY,
  AtmosphereProvider,
  ThemeProvider,
  useAtmosphere,
  useTheme,
} from '../../app/providers';
import {
  ATMOSPHERE_CACHE_NAMES,
  ATMOSPHERE_IDS,
  AtmosphereBackdrop,
  AtmospherePill,
  SKIN_CACHE_NAMES,
  ThemeAccentIcon,
  clearAtmosphereCache,
  clearUnusedSkinCache,
  migrateAtmosphereId,
  migrateAtmospherePrefs,
} from './index';

const Harness: React.FC = () => {
  const atmo = useAtmosphere();
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <AtmosphereBackdrop />
      <AtmospherePill variant="desktop" />
      <AtmospherePill variant="mobile" />
      <div data-testid="eff-atmo">{atmo.effectiveAtmosphere}</div>
      <div data-testid="saved-atmo">{atmo.prefs.atmosphere}</div>
      <div data-testid="focus-noise">{String(atmo.prefs.focusNoise)}</div>
      <div data-testid="theme-val">{theme}</div>
      <button type="button" data-testid="btn-lofi" onClick={() => atmo.setAtmosphere('lofi')}>
        lofi
      </button>
      <button type="button" data-testid="btn-phonk" onClick={() => atmo.setAtmosphere('phonk')}>
        phonk
      </button>
      <button type="button" data-testid="btn-pixel" onClick={() => atmo.setAtmosphere('pixel')}>
        pixel
      </button>
      <button
        type="button"
        data-testid="btn-exam-on"
        onClick={() => atmo.setExamLock(true, 'x1')}
      >
        exam-on
      </button>
      <button
        type="button"
        data-testid="btn-exam-off"
        onClick={() => atmo.setExamLock(false, 'x1')}
      >
        exam-off
      </button>
      <button type="button" data-testid="btn-theme-light" onClick={() => setTheme('light')}>
        light
      </button>
      <button
        type="button"
        data-testid="btn-reading-r1"
        onClick={() => atmo.setReadingRoute('r1')}
      >
        r1
      </button>
      <button type="button" data-testid="btn-open-drawer" onClick={atmo.openDrawer}>
        open
      </button>
      <ThemeAccentIcon
        slot="streak"
        size={32}
        fallback={<span data-testid="streak-fallback">SVG</span>}
      />
    </div>
  );
};

describe('Skin Studio Atmosphere — 4 skin, di trú ocean/brainwave, examLock, Drawer & Cache', () => {
  beforeEach(async () => {
    resetDuckingCoordinatorForTests();
    localStorage.clear();
    document.documentElement.removeAttribute('data-atmosphere');
    document.documentElement.removeAttribute('data-mode');
    document.documentElement.removeAttribute('data-exam-lock');
    document.documentElement.setAttribute('data-theme', 'light');
    await db.kv.delete(ATMOSPHERE_KV_KEY);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    resetDuckingCoordinatorForTests();
  });

  it('mặc định Phòng thi (standard) và đổi đủ 4 skin (standard, phonk, lofi, pixel)', () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    expect(ATMOSPHERE_IDS).toEqual(['standard', 'phonk', 'lofi', 'pixel']);
    expect(screen.getByTestId('eff-atmo').textContent).toBe('standard');
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('standard');
    expect(screen.queryByTestId('atmosphere-backdrop')).toBeNull();
    expect(screen.getByTestId('streak-fallback')).toBeTruthy();

    fireEvent.click(screen.getByTestId('btn-phonk'));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('phonk');
    expect(screen.getByTestId('atmosphere-backdrop').className).toContain('atmosphere-mesh-phonk');
    expect(screen.getByTestId('atmosphere-backdrop').querySelector('img')).toBeNull();

    fireEvent.click(screen.getByTestId('btn-lofi'));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('lofi');
    expect(screen.getByTestId('atmosphere-backdrop').className).toContain('atmosphere-mesh-lofi');

    fireEvent.click(screen.getByTestId('btn-pixel'));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('pixel');
    expect(screen.getByTestId('atmosphere-backdrop').className).toContain('atmosphere-mesh-pixel');
  });

  it('di trú pref cũ: ocean -> lofi (focusNoise=false) và brainwave -> lofi + focusNoise=true', async () => {
    expect(migrateAtmosphereId('ocean')).toEqual({ id: 'lofi', migratedFrom: 'ocean' });
    expect(migrateAtmosphereId('brainwave')).toEqual({ id: 'lofi', migratedFrom: 'brainwave' });
    expect(migrateAtmosphereId('pixel')).toEqual({ id: 'pixel' });
    expect(migrateAtmosphereId('unknown-id')).toEqual({ id: 'standard' });

    const fromOcean = migrateAtmospherePrefs({ atmosphere: 'ocean' });
    expect(fromOcean.atmosphere).toBe('lofi');
    expect(fromOcean.focusNoise).toBe(false);

    const fromBrainwave = migrateAtmospherePrefs({ atmosphere: 'brainwave', noiseColor: 'pink' });
    expect(fromBrainwave.atmosphere).toBe('lofi');
    expect(fromBrainwave.focusNoise).toBe(true);
    expect(fromBrainwave.noiseColor).toBe('pink');

    // Hydrate từ db.kv chứa dữ liệu brainwave cũ
    await db.kv.put({ key: ATMOSPHERE_KV_KEY, value: { atmosphere: 'brainwave', noiseColor: 'white' } });
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('eff-atmo').textContent).toBe('lofi');
      expect(screen.getByTestId('focus-noise').textContent).toBe('true');
      expect(document.documentElement.getAttribute('data-atmosphere')).toBe('lofi');
      expect(localStorage.getItem(ATMOSPHERE_LS_KEY)).toBe('lofi');
    });
  });

  it('examLock cưỡng chế standard + data-mode=exam, KHÔNG ghi đè db.kv / localStorage', async () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByTestId('btn-lofi'));
    await waitFor(async () => {
      expect(localStorage.getItem(ATMOSPHERE_LS_KEY)).toBe('lofi');
      const row = await db.kv.get(ATMOSPHERE_KV_KEY);
      expect((row?.value as { atmosphere?: string } | undefined)?.atmosphere).toBe('lofi');
    });

    fireEvent.click(screen.getByTestId('btn-exam-on'));
    expect(screen.getByTestId('eff-atmo').textContent).toBe('standard');
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('standard');
    expect(document.documentElement.getAttribute('data-mode')).toBe('exam');

    fireEvent.click(screen.getByTestId('btn-theme-light'));
    expect(document.documentElement.getAttribute('data-mode')).toBe('exam');

    expect(localStorage.getItem(ATMOSPHERE_LS_KEY)).toBe('lofi');
    const rowDuringExam = await db.kv.get(ATMOSPHERE_KV_KEY);
    expect((rowDuringExam?.value as { atmosphere?: string } | undefined)?.atmosphere).toBe('lofi');

    fireEvent.click(screen.getByTestId('btn-exam-off'));
    expect(screen.getByTestId('eff-atmo').textContent).toBe('lofi');
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('lofi');
    expect(document.documentElement.getAttribute('data-mode')).toBeNull();
  });

  it('AtmosphereDrawer đủ 4 skin + 5 khối, hỗ trợ Tiếng ồn tập trung ở mọi skin và ẩn slider trên iOS', async () => {
    class IosAudioProbe {
      get volume() {
        return 1;
      }
      set volume(_v: number) {
        // read-only trên iOS
      }
    }
    vi.stubGlobal('Audio', IosAudioProbe);

    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByTestId('btn-open-drawer'));
    const drawer = await screen.findByTestId('atmosphere-drawer');
    expect(drawer).toBeTruthy();

    expect(screen.getByTestId('atmosphere-block-spaces')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-transport')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-layers')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-sleep')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-smooth')).toBeTruthy();
    expect(drawer.textContent).not.toContain('Ảnh nền');

    for (const id of ATMOSPHERE_IDS) {
      const opt = screen.getByTestId(`atmosphere-option-${id}`);
      expect(opt.getAttribute('role')).toBe('radio');
      expect(opt.getAttribute('data-atmosphere')).toBe(id);
    }

    // Phím mũi tên phải đổi ngay sang phonk và KHÔNG đóng drawer
    const standardRadio = screen.getByTestId('atmosphere-option-standard');
    fireEvent.keyDown(standardRadio, { key: 'ArrowRight' });
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('phonk');
    expect(screen.getByTestId('atmosphere-drawer')).toBeTruthy();

    // iOS ẩn slider âm lượng, hiện hướng dẫn nút âm lượng máy
    expect(screen.queryByTestId('atmosphere-slider-music')).toBeNull();
    expect(drawer.textContent).toContain('Dùng nút âm lượng máy');

    // Bật Tiếng ồn tập trung (dùng được ở mọi skin) -> hiện 3 màu tiếng ồn & nút Nâng cao
    fireEvent.click(screen.getByTestId('atmosphere-toggle-focus-noise'));
    expect(drawer.textContent).toContain('Nâu');
    expect(drawer.textContent).toContain('Hồng');
    expect(drawer.textContent).toContain('Trắng');
    expect(drawer.textContent).not.toContain('Nhịp rì rì · đang thử');

    fireEvent.click(screen.getByTestId('atmosphere-noise-advanced-toggle'));
    expect(drawer.textContent).toContain('Nhịp rì rì · đang thử');
  });

  it('ThemeAccentIcon giữ icon gốc ở Phòng thi, hiện 3D webp ở Lofi và rơi về SVG khi lỗi ảnh', () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('streak-fallback')).toBeTruthy();

    fireEvent.click(screen.getByTestId('btn-lofi'));
    const img = document.querySelector('img[src*="vault/atmosphere/icons/lofi/streak.webp"]');
    expect(img).toBeTruthy();
    expect(img?.getAttribute('width')).toBe('32');
    expect(img?.getAttribute('height')).toBe('32');
    expect(img?.getAttribute('alt')).toBe('');

    fireEvent.error(img!);
    expect(screen.getByTestId('streak-fallback')).toBeTruthy();
  });

  it('Phonk gặp tuyến đọc dài (R1) hiện gợi ý nhẹ và nút 1 chạm chuyển sang Lofi quán quen', () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByTestId('btn-phonk'));
    fireEvent.click(screen.getByTestId('btn-reading-r1'));

    const notice = screen.getByTestId('atmosphere-notice');
    expect(notice.textContent).toContain('Bài đọc dài nè, nhạc nhỏ lại xíu');

    fireEvent.click(screen.getByRole('button', { name: 'Lofi quán quen' }));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('lofi');
  });

  it('clearAtmosphereCache xoá toàn bộ cache (gồm lexicon-skin-assets & lexicon-skin-fonts) và clearUnusedSkinCache chỉ dọn skin khác', async () => {
    await db.kv.put({ key: ATMOSPHERE_KV_KEY, value: { atmosphere: 'lofi' } });
    const deletedCaches: string[] = [];
    const deletedUrls: string[] = [];

    const fakeEntries: Record<string, string[]> = {
      'lexicon-skin-assets': [
        'https://app.local/vault/skins/lofi/room.webp',
        'https://app.local/vault/skins/phonk/halftone.png',
        'https://app.local/vault/skins/pixel/tiles.png',
      ],
      'lexicon-skin-fonts': [
        'https://app.local/vault/skins/lofi/fonts/nunito.woff2',
        'https://app.local/vault/skins/phonk/fonts/anton.woff2',
      ],
    };

    vi.stubGlobal('caches', {
      delete: vi.fn(async (name: string) => {
        deletedCaches.push(name);
        return true;
      }),
      open: vi.fn(async (name: string) => ({
        keys: async () => (fakeEntries[name] ?? []).map((url) => ({ url })),
        delete: async (req: { url: string }) => {
          deletedUrls.push(req.url);
          return true;
        },
      })),
    });

    const removed = await clearUnusedSkinCache('lofi');
    expect(removed).toBe(3);
    expect(deletedUrls.sort()).toEqual([
      'https://app.local/vault/skins/phonk/fonts/anton.woff2',
      'https://app.local/vault/skins/phonk/halftone.png',
      'https://app.local/vault/skins/pixel/tiles.png',
    ]);

    await clearAtmosphereCache();
    expect(deletedCaches).toEqual([...ATMOSPHERE_CACHE_NAMES]);
    expect(SKIN_CACHE_NAMES).toEqual(['lexicon-skin-assets', 'lexicon-skin-fonts']);

    // Dexie không hề bị xoá
    const row = await db.kv.get(ATMOSPHERE_KV_KEY);
    expect((row?.value as { atmosphere?: string } | undefined)?.atmosphere).toBe('lofi');
  });
});
