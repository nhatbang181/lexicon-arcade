import { describe, expect, it, vi } from 'vitest';
import { CALM_ZONE_SELECTOR, isEditableTarget, isInCalmZone } from './calm';

describe('design/juice/calm', () => {
  it('detects input, textarea, select, and contenteditable targets as editable', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'textarea' })).toBe(true);
    expect(isEditableTarget({ tagName: 'SELECT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', getAttribute: (k) => (k === 'contenteditable' ? 'true' : null) })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', getAttribute: (k) => (k === 'contenteditable' ? '' : null) })).toBe(true);
    expect(isEditableTarget({ tagName: 'BUTTON', isContentEditable: false, getAttribute: () => null })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget(undefined)).toBe(false);
  });

  it('detects calm zone from examLock, explicitCalm, data-ui="passage", data-calm-zone, or closest() match', () => {
    expect(isInCalmZone({ examLock: true })).toBe(true);
    expect(isInCalmZone({ explicitCalm: true })).toBe(true);
    expect(
      isInCalmZone({
        target: {
          tagName: 'ARTICLE',
          getAttribute: (k) => (k === 'data-ui' ? 'passage' : null),
        },
      }),
    ).toBe(true);
    expect(
      isInCalmZone({
        target: {
          tagName: 'SECTION',
          getAttribute: (k) => (k === 'data-calm-zone' ? 'true' : null),
        },
      }),
    ).toBe(true);

    const closest = vi.fn((sel: string) => (sel === CALM_ZONE_SELECTOR ? {} : null));
    expect(
      isInCalmZone({
        target: {
          tagName: 'SPAN',
          getAttribute: () => null,
          closest,
        },
      }),
    ).toBe(true);
    expect(closest).toHaveBeenCalledWith(CALM_ZONE_SELECTOR);

    expect(
      isInCalmZone({
        target: {
          tagName: 'BUTTON',
          getAttribute: () => 'choice',
          closest: () => null,
        },
      }),
    ).toBe(false);
    expect(isInCalmZone({})).toBe(false);
  });
});
