// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { resetFxTierForTests, resetMotionPrefForTest, setMotionPref } from '../fx';
import { resetJuiceBusForTests, setJuiceExecutor } from '../juice';
import {
  CardTilt,
  ChoiceCard,
  FlashCard,
  GameCard,
  HubCard,
  ResultCard,
  clampTilt,
  getAwakeCardCount,
  isCardTickerRunning,
  quantizeValue,
  resetCardTickerForTests,
  sleepCard,
  wakeCard,
} from './index';

describe('Card Feel Kit — ticker 0 rAF khi ngủ, ChoiceCard G1, CardTilt G19/calm, FlashCard 3D safe', () => {
  beforeEach(() => {
    resetCardTickerForTests();
    resetMotionPrefForTest();
    resetFxTierForTests('full');
    resetJuiceBusForTests();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    resetCardTickerForTests();
    resetMotionPrefForTest();
    resetJuiceBusForTests();
  });

  it('ticker rAF chung tự ngủ về 0 rAF ngay khi mọi thẻ trả false (hội tụ xong)', () => {
    const callbacks: Array<FrameRequestCallback> = [];
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      callbacks.push(cb);
      return callbacks.length;
    });
    const cafSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);

    expect(isCardTickerRunning()).toBe(false);
    expect(getAwakeCardCount()).toBe(0);

    let frames = 0;
    wakeCard('card-1', () => {
      frames += 1;
      return frames < 2; // ngủ ở khung thứ 2
    });

    expect(isCardTickerRunning()).toBe(true);
    expect(getAwakeCardCount()).toBe(1);
    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Khung 1 -> còn thức -> đặt khung 2
    callbacks[0](16);
    expect(rafSpy).toHaveBeenCalledTimes(2);
    expect(getAwakeCardCount()).toBe(1);

    // Khung 2 -> trả false -> tự ngủ, KHÔNG gọi thêm rAF
    callbacks[1](32);
    expect(getAwakeCardCount()).toBe(0);
    expect(isCardTickerRunning()).toBe(false);
    expect(rafSpy).toHaveBeenCalledTimes(2);

    // sleepCard chủ động huỷ rAF đang chờ
    wakeCard('card-2', () => true);
    expect(isCardTickerRunning()).toBe(true);
    sleepCard('card-2');
    expect(isCardTickerRunning()).toBe(false);
    expect(cafSpy).toHaveBeenCalled();
  });

  it('ChoiceCard gắn data-ui="choice" và data-pressed="true" tức thì trong pointerdown (< 1 frame)', () => {
    const events: string[] = [];
    setJuiceExecutor((plan) => events.push(plan.event));

    render(<ChoiceCard indexLabel="A" label="sustainable" state="idle" />);
    const btn = screen.getByRole('button');
    expect(btn.getAttribute('data-ui')).toBe('choice');
    expect(btn.getAttribute('data-state')).toBe('idle');
    expect(btn.hasAttribute('data-pressed')).toBe(false);

    fireEvent.pointerDown(btn);
    expect(btn.getAttribute('data-pressed')).toBe('true');

    fireEvent.pointerUp(btn);
    expect(btn.hasAttribute('data-pressed')).toBe(false);

    fireEvent.click(btn);
    expect(events).toContain('card.select');
  });

  it('CardTilt không áp transform khi calm hoặc reducedMotion, và giới hạn touch-tilt <= 6°', () => {
    const { container, rerender } = render(
      <CardTilt calm>
        <div>Nội dung yên tĩnh</div>
      </CardTilt>,
    );
    const tiltEl = container.querySelector('[data-skin-tilt="true"]') as HTMLElement;
    expect(tiltEl.style.touchAction).toBe('pan-y');

    fireEvent.pointerMove(tiltEl, { clientX: 90, clientY: 10, pointerType: 'mouse' });
    expect(getAwakeCardCount()).toBe(0);
    expect(tiltEl.style.transform).toBe('');

    setMotionPref({ prefReducedMotion: true });
    rerender(
      <CardTilt calm={false}>
        <div>Giảm chuyển động</div>
      </CardTilt>,
    );
    fireEvent.pointerMove(tiltEl, { clientX: 90, clientY: 10, pointerType: 'mouse' });
    expect(getAwakeCardCount()).toBe(0);
    expect(tiltEl.style.transform).toBe('');

    expect(clampTilt(18, 6)).toBe(6);
    expect(clampTilt(-18, 6)).toBe(-6);
    expect(quantizeValue(7.3, 4)).toBe(8);
  });

  it('FlashCard tách lớp preserve-3d an toàn Safari (không overflow/opacity<1/filter) và fallback crossfade khi reducedMotion', () => {
    const { container, rerender } = render(
      <FlashCard front={<span>Mặt trước</span>} back={<span>Mặt sau</span>} flipped={false} />,
    );
    const flipper = container.querySelector('[data-live-card-flipper="3d"]') as HTMLElement;
    expect(flipper).toBeTruthy();
    expect(flipper.style.transformStyle).toBe('preserve-3d');
    expect(flipper.style.overflow).toBe('');
    expect(flipper.style.opacity).toBe('');
    expect(flipper.style.filter).toBe('');

    const back = container.querySelector('[data-face="back"]') as HTMLElement;
    expect(back.style.transform).toBe('rotateY(180deg)');
    expect(back.getAttribute('aria-hidden')).toBe('true');

    setMotionPref({ prefReducedMotion: true });
    rerender(<FlashCard front={<span>Mặt trước</span>} back={<span>Mặt sau</span>} flipped />);
    const crossfade = container.querySelector('[data-live-card-flipper="crossfade"]') as HTMLElement;
    expect(crossfade).toBeTruthy();
    expect(crossfade.style.transform).toBe('');
    expect(screen.getByText('Mặt sau')).toBeTruthy();
  });

  it('GameCard, HubCard và ResultCard gắn đúng data-ui hook và hiển thị xếp hạng trình diễn', () => {
    render(
      <div>
        <GameCard data-testid="gc">Thẻ chung</GameCard>
        <HubCard data-testid="hc">Thẻ sảnh</HubCard>
        <ResultCard data-testid="rc" rank="S" sessionScore={320} sessionTarget={225}>
          <span>Kết quả</span>
        </ResultCard>
      </div>,
    );

    expect(screen.getByTestId('gc').getAttribute('data-ui')).toBe('card');
    expect(screen.getByTestId('hc').getAttribute('data-ui')).toBe('hub-item');
    expect(screen.getByTestId('rc').getAttribute('data-ui')).toBe('result');
    expect(screen.getByTestId('result-rank-badge').textContent).toBe('S');
  });
});
