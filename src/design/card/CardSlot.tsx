import React from 'react';

export interface CardSlotProps extends React.HTMLAttributes<HTMLDivElement> {
  uiHook?: string;
  interactive?: boolean;
  disabled?: boolean;
  calm?: boolean;
  children: React.ReactNode;
}

/**
 * Lớp ngoài cùng của Card Feel Kit: quản lý ngữ nghĩa, tiêu điểm bàn phím,
 * `data-ui` và gắn `data-pressed` tức thì trong `pointerdown` (< 1 khung hình, G1).
 */
export const CardSlot = React.forwardRef<HTMLDivElement, CardSlotProps>(
  (
    {
      uiHook = 'card',
      interactive = false,
      disabled = false,
      calm = false,
      className = '',
      style,
      onClick,
      onKeyDown,
      onPointerDown,
      onPointerUp,
      onPointerCancel,
      onPointerLeave,
      role,
      tabIndex,
      children,
      ...rest
    },
    ref,
  ) => {
    const isInteractive = interactive && !disabled;

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (isInteractive) {
        e.currentTarget.setAttribute('data-pressed', 'true');
      }
      onPointerDown?.(e);
    };

    const clearPressed = (el: HTMLDivElement) => {
      if (el.hasAttribute('data-pressed')) {
        el.removeAttribute('data-pressed');
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      clearPressed(e.currentTarget);
      onPointerUp?.(e);
    };

    const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
      clearPressed(e.currentTarget);
      onPointerCancel?.(e);
    };

    const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
      clearPressed(e.currentTarget);
      onPointerLeave?.(e);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || !isInteractive || !onClick) return;
      if (e.target !== e.currentTarget) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
      }
    };

    return (
      <div
        ref={ref}
        data-ui={uiHook}
        data-calm-zone={calm ? 'true' : undefined}
        role={isInteractive ? (role ?? 'button') : role}
        tabIndex={isInteractive ? (tabIndex ?? 0) : tabIndex}
        aria-disabled={disabled || undefined}
        onClick={disabled ? undefined : onClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        className={`relative ${isInteractive ? 'cursor-pointer select-none' : ''} ${className}`}
        style={{
          touchAction: isInteractive ? 'pan-y' : undefined,
          ...style,
        }}
        {...rest}
      >
        {children}
      </div>
    );
  },
);

CardSlot.displayName = 'CardSlot';
