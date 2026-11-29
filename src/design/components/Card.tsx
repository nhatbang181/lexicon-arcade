import React from 'react';
import { juice } from '../juice';
import { Button, type SkillColor } from './Button';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  skillAccent?: SkillColor;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  elevated?: boolean;
}

const skillVarMap: Record<SkillColor, string> = {
  vocab: 'var(--color-vocab)',
  listening: 'var(--color-listening)',
  reading: 'var(--color-reading)',
  writing: 'var(--color-writing)',
  speaking: 'var(--color-speaking)',
  exam: 'var(--color-exam)',
  info: 'var(--color-info)',
};

const INTERACTIVE_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary']);

function hasNestedInteractive(node: React.ReactNode): boolean {
  let found = false;
  React.Children.forEach(node, (child) => {
    if (found || !React.isValidElement(child)) return;
    const type = child.type;
    const props = child.props as Record<string, unknown>;
    if (typeof type === 'string' && INTERACTIVE_TAGS.has(type)) {
      found = true;
      return;
    }
    if (type === Button || props.role === 'button' || props.role === 'link' || typeof props.onClick === 'function') {
      found = true;
      return;
    }
    if (props.children && hasNestedInteractive(props.children as React.ReactNode)) {
      found = true;
    }
  });
  return found;
}

export const Card: React.FC<CardProps> = ({
  skillAccent,
  padding = 'md',
  interactive = false,
  elevated = true,
  className = '',
  style,
  children,
  onClick,
  onKeyDown,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  role,
  tabIndex,
  ...rest
}) => {
  const padClass = {
    none: 'p-0',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  }[padding];

  const isClickable = interactive || typeof onClick === 'function';
  const nestedInteractive = isClickable && hasNestedInteractive(children);
  const attachButtonRole = isClickable && !nestedInteractive;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !isClickable || !onClick) return;
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
    }
  };

  // Chỉ dùng longhand cho màu viền: trộn shorthand `borderColor` với `border*Color` làm React cảnh báo khi rerender.
  // `style.borderColor` của nơi gọi được bung ra 3 cạnh trên/phải/dưới (cạnh trái giữ màu nhấn kỹ năng như trước).
  const { borderColor: styleBorderColor, ...restStyle } = style ?? {};
  const sideColor = styleBorderColor ?? 'var(--color-border)';

  return (
    <div
      data-ui="card"
      role={attachButtonRole ? (role ?? 'button') : role}
      tabIndex={attachButtonRole ? (tabIndex ?? 0) : tabIndex}
      onPointerDown={(e) => {
        if (isClickable) e.currentTarget.setAttribute('data-pressed', 'true');
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        e.currentTarget.removeAttribute('data-pressed');
        onPointerUp?.(e);
      }}
      onPointerCancel={(e) => {
        e.currentTarget.removeAttribute('data-pressed');
        onPointerCancel?.(e);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.removeAttribute('data-pressed');
        onPointerLeave?.(e);
      }}
      onClick={
        onClick
          ? (e) => {
              if (isClickable) juice('ui.tap', { anchor: e.currentTarget });
              onClick(e);
            }
          : undefined
      }
      onKeyDown={isClickable ? handleKeyDown : onKeyDown}
      className={`rounded-[var(--radius-lg)] border transition-transform duration-150 ${padClass} ${
        isClickable ? 'cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]' : ''
      } ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        borderTopColor: sideColor,
        borderRightColor: sideColor,
        borderBottomColor: sideColor,
        borderLeftWidth: skillAccent ? '4px' : '1px',
        borderLeftColor: skillAccent ? skillVarMap[skillAccent] : 'var(--color-border)',
        boxShadow: elevated ? 'var(--shadow-card)' : 'none',
        ...restStyle,
      }}
      {...rest}
    >
      {children}
    </div>
  );
};
