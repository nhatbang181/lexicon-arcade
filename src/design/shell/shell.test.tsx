// @vitest-environment jsdom
import { lazy } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { SkinModule } from '../../skins/_contract/types';
import { DEFAULT_JUICE, DEFAULT_MOTION, DEFAULT_VOICE } from '../../skins/_contract/defaults';
import { registerSkinLoader, resetSkinRegistryForTests } from '../../skins/_contract/registry';
import { AtmosphereProvider, ThemeProvider } from '../../app/providers';
import { resetJuiceBusForTests } from '../juice';
import {
  GameHud,
  PlayStage,
  RouteTransition,
  SkinPicker,
  SlotHost,
  resetSkinLoaderCacheForTests,
  useSkin,
} from './index';

function SkinProbe() {
  const skin = useSkin();
  return (
    <div>
      <span data-testid="skin-id">{skin.id}</span>
      <span data-testid="skin-lite">{String(skin.fallbackLite)}</span>
      <span data-testid="skin-voice">{skin.voice.name}</span>
      <SlotHost name="HudSkin" fallback={<span data-testid="slot-fallback">FALLBACK_HUD</span>} />
    </div>
  );
}

describe('design/shell — useSkin, SlotHost fallback, GameHud, PlayStage, RouteTransition, SkinPicker', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSkinRegistryForTests();
    resetSkinLoaderCacheForTests();
    resetJuiceBusForTests();
    document.documentElement.removeAttribute('data-atmosphere');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetSkinRegistryForTests();
    resetSkinLoaderCacheForTests();
    resetJuiceBusForTests();
  });

  it('useSkin & SlotHost rơi an toàn về chế độ nhẹ (fallbackLite) khi chunk skin trả null hoặc slot lỗi', async () => {
    const BrokenSlot = lazy(async () => ({
      default: () => {
        throw new Error('slot-crash');
      },
    }));

    const brokenModule: SkinModule = {
      id: 'standard',
      voice: { ...DEFAULT_VOICE, name: 'Giấy thử nghiệm' },
      motion: DEFAULT_MOTION,
      juice: DEFAULT_JUICE,
      sound: { bank: {} },
      fonts: { display: 'sans-serif', ui: 'sans-serif', body: 'sans-serif', num: 'monospace', faces: [] },
      slots: { HudSkin: BrokenSlot },
      assets: { basePath: '/vault/skins/standard' },
    };

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    registerSkinLoader('standard', async () => brokenModule);

    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <SkinProbe />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('skin-voice').textContent).toBe('Giấy thử nghiệm');
      expect(screen.getByTestId('slot-fallback')).toBeTruthy();
    });
  });

  it('GameHud & PlayStage gắn đúng data-ui="hud" và data-ui="stage", giữ chiều cao HUD 56px', () => {
    render(
      <ThemeProvider>
        <AtmosphereProvider>
          <GameHud left={<span>Trái</span>} right={<span>Phải</span>} />
          <PlayStage>
            <RouteTransition routeKey="/play/v1">
              <span>Nội dung câu hỏi</span>
            </RouteTransition>
          </PlayStage>
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    const hud = document.querySelector('[data-ui="hud"]') as HTMLElement;
    expect(hud).toBeTruthy();
    expect(hud.className).toContain('h-14');

    const stage = document.querySelector('[data-ui="stage"]') as HTMLElement;
    expect(stage).toBeTruthy();
    expect(stage.textContent).toContain('Nội dung câu hỏi');
  });

  it('SkinPicker hiển thị 4 thẻ deck, hỗ trợ xem trước 3 giây, phím mũi tên, xác nhận và hỏi lại khi đang chơi', async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <ThemeProvider>
        <AtmosphereProvider>
          <SkinPicker open onClose={onClose} />
        </AtmosphereProvider>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('skin-picker-dialog')).toBeTruthy();
    expect(screen.getByTestId('skin-picker-card-standard')).toBeTruthy();
    expect(screen.getByTestId('skin-picker-card-phonk')).toBeTruthy();
    expect(screen.getByTestId('skin-picker-card-lofi')).toBeTruthy();
    expect(screen.getByTestId('skin-picker-card-pixel')).toBeTruthy();

    // Điều hướng phím mũi tên sang Phonk -> xem trước tức thì
    fireEvent.keyDown(screen.getByTestId('skin-picker-card-standard'), { key: 'ArrowRight' });
    expect(document.documentElement.getAttribute('data-atmosphere')).toBe('phonk');

    // Bấm "Chọn sân này" -> lưu Phonk và đóng
    fireEvent.click(screen.getByTestId('skin-picker-confirm'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('lexicon:atmosphere')).toBe('phonk');

    // Khi đang ở trong phiên chơi -> hỏi "Đổi sau khi xong phiên?" (BA-SK-17)
    onClose.mockClear();
    rerender(
      <ThemeProvider>
        <AtmosphereProvider>
          <SkinPicker open onClose={onClose} inPlaySession />
        </AtmosphereProvider>
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByTestId('skin-picker-card-pixel'));
    fireEvent.click(screen.getByTestId('skin-picker-confirm'));
    expect(screen.getByTestId('skin-picker-inplay-confirm')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
