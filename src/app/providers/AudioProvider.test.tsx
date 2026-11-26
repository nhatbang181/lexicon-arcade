// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AudioProvider, useAudio } from './AudioProvider';
import { db } from '../../core/storage/db';
import { profileRepo } from '../../core/storage/repos/profileRepo';

vi.mock('../../core/audio/sfx', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core/audio/sfx')>();
  return {
    ...actual,
    sfxEngine: {
      init: vi.fn(),
      setVolume: vi.fn(),
      setMuted: vi.fn(),
      play: vi.fn(),
    },
  };
});

function AudioProbe() {
  const { sfxVolume, muted, setSfxVolume, toggleMute } = useAudio();
  return (
    <div>
      <span data-testid="vol">{sfxVolume}</span>
      <span data-testid="muted">{String(muted)}</span>
      <button type="button" onClick={() => setSfxVolume(78)}>
        set-78
      </button>
      <button type="button" onClick={toggleMute}>
        toggle-mute
      </button>
    </div>
  );
}

describe('AudioProvider · giữ nguyên sfxVolume khi reload lúc đang muted', () => {
  beforeEach(async () => {
    localStorage.clear();
    await db.open();
    await Promise.all([db.profile.clear(), db.kv.clear()]);
    await profileRepo.getOrCreate();
  });

  afterEach(() => {
    cleanup();
  });

  it('reload lúc muted = true không ghi đè mất sfxVolume đã lưu trước đó', async () => {
    const first = render(
      <AudioProvider>
        <AudioProbe />
      </AudioProvider>,
    );

    // Đặt âm lượng 78% rồi tắt tiếng
    fireEvent.click(screen.getByText('set-78'));
    expect(screen.getByTestId('vol').textContent).toBe('78');
    expect(screen.getByTestId('muted').textContent).toBe('false');

    fireEvent.click(screen.getByText('toggle-mute'));
    expect(screen.getByTestId('muted').textContent).toBe('true');
    expect(screen.getByTestId('vol').textContent).toBe('78');

    // Chờ IndexedDB cập nhật xong
    await waitFor(async () => {
      const p = await profileRepo.get();
      expect(p?.sfxVolume).toBe(78);
      const kvMute = await db.kv.get('audio.muted');
      expect(kvMute?.value).toBe(true);
    });

    // Mô phỏng reload trang (unmount + mount mới)
    first.unmount();

    render(
      <AudioProvider>
        <AudioProbe />
      </AudioProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('muted').textContent).toBe('true');
      expect(screen.getByTestId('vol').textContent).toBe('78');
    });

    // Bật tiếng lại phải khôi phục đúng 78%
    await act(async () => {
      fireEvent.click(screen.getByText('toggle-mute'));
    });
    expect(screen.getByTestId('muted').textContent).toBe('false');
    expect(screen.getByTestId('vol').textContent).toBe('78');
  });
});
