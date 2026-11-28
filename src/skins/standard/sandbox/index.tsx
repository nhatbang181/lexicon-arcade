import React, { useEffect, useState } from 'react';
import '../skin.css';

const FRAMES = [
  '1 · Hôm nay',
  '2 · Sảnh',
  '3 · Chọn chế độ',
  '4 · Màn chơi',
  '5 · Đọc dài',
  '6 · Kết quả',
  '7 · Chọn sân',
] as const;

export const StandardSandbox: React.FC = () => {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    const prev = root.getAttribute('data-atmosphere');
    root.setAttribute('data-atmosphere', 'standard');
    return () => {
      if (prev) root.setAttribute('data-atmosphere', prev);
    };
  }, []);

  return (
    <div
      data-testid="skin-sandbox-standard"
      className="min-h-screen p-4 space-y-4"
      style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }}
    >
      <header
        data-ui="hud"
        className="p-3 border flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <h1 className="text-base font-bold">Bản thử giao diện · Phòng thi</h1>
        <span className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
          {FRAMES[frame]}
        </span>
      </header>
      <main
        data-ui="stage"
        className="p-4 border space-y-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
          Khung thử nghiệm nội bộ cho chặng thiết kế Phòng thi.
        </p>
        <div className="flex flex-wrap gap-2">
          {FRAMES.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setFrame(idx)}
              className="min-h-[44px] px-3 py-2 border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: idx === frame ? 'var(--color-brand)' : 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: idx === frame ? 'var(--color-on-accent)' : 'var(--color-text)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </main>
    </div>
  );
};

export default StandardSandbox;
