import React, { Component, Suspense } from 'react';
import type { SkinSlots } from '../../skins/_contract/types';
import { useSkin } from './useSkin';

export type SkinSlotName = keyof SkinSlots;

export interface SlotHostProps {
  name: SkinSlotName;
  slotProps?: Record<string, unknown>;
  fallback: React.ReactNode;
}

interface SlotBoundaryState {
  hasError: boolean;
}

class SlotErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  SlotBoundaryState
> {
  state: SlotBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SlotBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Rơi an toàn về giao diện mặc định nếu slot của skin lỗi
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Nạp và hiển thị slot lười của skin hiện tại.
 * Nếu skin chưa cung cấp slot này hoặc chunk bị lỗi -> rơi mượt về `fallback` (chế độ nhẹ an toàn).
 */
export const SlotHost: React.FC<SlotHostProps> = ({ name, slotProps, fallback }) => {
  const { id, slots } = useSkin();
  const SlotComp = slots[name];

  if (!SlotComp) {
    return <>{fallback}</>;
  }

  return (
    <SlotErrorBoundary key={`${id}:${name}`} fallback={fallback}>
      <Suspense fallback={fallback}>
        <SlotComp {...(slotProps ?? {})} />
      </Suspense>
    </SlotErrorBoundary>
  );
};
