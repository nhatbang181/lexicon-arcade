import React from 'react';
import { SlotHost } from './SlotHost';

export interface PlayStageProps {
  children: React.ReactNode;
  examMode?: boolean;
  calm?: boolean;
  className?: string;
  slotMeta?: Record<string, unknown>;
}

/**
 * Sân chơi chính (`data-ui="stage"`).
 * Là đích nhận chuyển động/hiệu ứng mức sân chơi từ Juice Bus (không bao giờ rung `body`),
 * không thêm dải đệm cao phía trên thẻ câu hỏi ở di động để giữ `cardTop <= 80px` (BA-SK-23).
 */
export const PlayStage: React.FC<PlayStageProps> = ({
  children,
  examMode = false,
  calm = false,
  className = '',
  slotMeta,
}) => {
  const defaultStage = (
    <main
      data-ui="stage"
      data-exam-stage={examMode ? 'true' : undefined}
      data-calm-zone={calm ? 'true' : undefined}
      className={`flex-1 ${className}`}
    >
      {children}
    </main>
  );

  // Một cây JSX ổn định bất kể examMode: đổi `examLock` giữa phiên không được swap SlotHost <-> main
  // (remount làm game con mất state, ví dụ essayMode của W1). Skin nhận `examMode` qua slotProps để tự giữ sân chơi phẳng.
  return (
    <SlotHost
      name="StageFrame"
      slotProps={{ children, examMode, calm, ...(slotMeta ?? {}) }}
      fallback={defaultStage}
    />
  );
};
