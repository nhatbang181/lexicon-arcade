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
  ThemeAccentIcon,
  clearAtmosphereCache,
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
      <div data-testid="theme-val">{theme}</div>
      <button type="button" data-testid="btn-lofi" onClick={() => atmo.setAtmosphere('lofi')}>
        lofi
      </button>
      <button type="button" data-testid="btn-phonk" onClick={() => atmo.setAtmosphere('phonk')}>
        phonk
      </button>
      <button type="button" data-testid="btn-ocean" onClick={() => atmo.setAtmosphere('ocean')}>
        ocean
      </button>
      <button
        type="button"
        data-testid="btn-brainwave"
        onClick={() => atmo.setAtmosphere('brainwave')}
      >
        brainwave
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

describe('Atmosphere Studio v2.1 — UI, examLock, Drawer 5 khối, ThemeAccentIcon & Cache', () => {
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

  it('mặc định Bản 0 (standard + light) và đổi đủ 5 không gian với CSS Ambient Mesh 0 KB', async () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('eff-atmo').textContent).toBe('standard');
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('standard');
    expect(screen.queryByTestId('atmosphere-backdrop')).toBeNull();
    expect(screen.getByTestId('streak-fallback')).toBeTruthy();

    fireEvent.click(screen.getByTestId('btn-ocean'));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('ocean');
    expect(screen.getByTestId('atmosphere-backdrop').className).toContain('atmosphere-mesh-ocean');
    expect(screen.getByTestId('atmosphere-backdrop').querySelector('img')).toBeNull();

    fireEvent.click(screen.getByTestId('btn-brainwave'));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('brainwave');
    expect(screen.getByTestId('atmosphere-backdrop').className).toContain(
      'atmosphere-mesh-brainwave',
    );
    expect(screen.getByTestId('atmosphere-breathe-ring')).toBeTruthy();

    fireEvent.click(screen.getByTestId('btn-phonk'));
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('phonk');
    expect(screen.getByTestId('atmosphere-backdrop').className).toContain('atmosphere-mesh-phonk');
  });

  it('examLock cưỡng chế standard + data-mode=exam, KHÔNG ghi đè db.kv / localStorage và giữ vững khi ThemeProvider cập nhật', async () => {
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

    // Bật examLock (vào X1)
    fireEvent.click(screen.getByTestId('btn-exam-on'));
    expect(screen.getByTestId('eff-atmo').textContent).toBe('standard');
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('standard');
    expect(document.documentElement.getAttribute('data-mode')).toBe('exam');

    // ThemeProvider chạy effect setTheme('light') cũng KHÔNG được xoá nhầm data-mode="exam"
    fireEvent.click(screen.getByTestId('btn-theme-light'));
    expect(document.documentElement.getAttribute('data-mode')).toBe('exam');

    // Kho lưu trữ vẫn giữ nguyên 'lofi'
    expect(localStorage.getItem(ATMOSPHERE_LS_KEY)).toBe('lofi');
    const rowDuringExam = await db.kv.get(ATMOSPHERE_KV_KEY);
    expect((rowDuringExam?.value as { atmosphere?: string } | undefined)?.atmosphere).toBe('lofi');

    // Thoát X1 -> khôi phục đúng 'lofi' và gỡ data-mode="exam"
    fireEvent.click(screen.getByTestId('btn-exam-off'));
    expect(screen.getByTestId('eff-atmo').textContent).toBe('lofi');
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('lofi');
    expect(document.documentElement.getAttribute('data-mode')).toBeNull();
  });

  it('AtmosphereDrawer có đúng 5 khối (không có ảnh nền), điều hướng mũi tên không đóng ngăn và ẩn slider trên iOS', async () => {
    // Giả lập iOS: el.volume read-only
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

    // Đủ 5 khối, không có chữ "Ảnh nền"
    expect(screen.getByTestId('atmosphere-block-spaces')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-transport')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-layers')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-sleep')).toBeTruthy();
    expect(screen.getByTestId('atmosphere-block-smooth')).toBeTruthy();
    expect(drawer.textContent).not.toContain('Ảnh nền');

    // Đủ 5 ô radio mang data-atmosphere
    for (const id of ATMOSPHERE_IDS) {
      const opt = screen.getByTestId(`atmosphere-option-${id}`);
      expect(opt.getAttribute('role')).toBe('radio');
      expect(opt.getAttribute('data-atmosphere')).toBe(id);
    }

    // Phím mũi tên phải đổi ngay sang ocean và KHÔNG đóng drawer
    const standardRadio = screen.getByTestId('atmosphere-option-standard');
    fireEvent.keyDown(standardRadio, { key: 'ArrowRight' });
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('ocean');
    expect(screen.getByTestId('atmosphere-drawer')).toBeTruthy();

    // iOS ẩn slider âm lượng, hiện hướng dẫn nút âm lượng máy
    expect(screen.queryByTestId('atmosphere-slider-music')).toBeNull();
    expect(drawer.textContent).toContain('Dùng nút âm lượng máy');

    // Chọn Cực quang êm -> hiện 3 chip Nâu / Hồng / Trắng & Nhịp rì rì · đang thử
    fireEvent.click(screen.getByTestId('atmosphere-option-brainwave'));
    expect(drawer.textContent).toContain('Nâu');
    expect(drawer.textContent).toContain('Hồng');
    expect(drawer.textContent).toContain('Trắng');
    expect(drawer.textContent).toContain('Nhịp rì rì · đang thử');
  });

  it('ThemeAccentIcon giữ icon gốc ở Bản 0, hiển thị 3D webp kích thước cố định khi bật chủ đề và rơi về SVG khi lỗi ảnh', () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <Harness />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    // Ở standard luôn dùng fallback
    expect(screen.getByTestId('streak-fallback')).toBeTruthy();

    // Sang ocean -> hiển thị img 32x32
    fireEvent.click(screen.getByTestId('btn-ocean'));
    const img = document.querySelector('img[src*="vault/atmosphere/icons/ocean/streak.webp"]');
    expect(img).toBeTruthy();
    expect(img?.getAttribute('width')).toBe('32');
    expect(img?.getAttribute('height')).toBe('32');
    expect(img?.getAttribute('alt')).toBe('');

    // Kích hoạt onError -> rơi về fallback SVG sạch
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

  it('clearAtmosphereCache xoá đúng 3 cache (ui, bgm, audio) mà không đụng Dexie', async () => {
    await db.kv.put({ key: ATMOSPHERE_KV_KEY, value: { atmosphere: 'ocean' } });
    const deleted: string[] = [];
    vi.stubGlobal('caches', {
      delete: vi.fn(async (name: string) => {
        deleted.push(name);
        return true;
      }),
    });

    await clearAtmosphereCache();
    expect(deleted).toEqual([...ATMOSPHERE_CACHE_NAMES]);
    expect(deleted).toEqual([
      'lexicon-atmosphere-ui',
      'lexicon-atmosphere-bgm',
      'lexicon-audio',
    ]);

    // Dexie không hề bị xóa
    const row = await db.kv.get(ATMOSPHERE_KV_KEY);
    expect((row?.value as { atmosphere?: string } | undefined)?.atmosphere).toBe('ocean');
  });
});
