import { describe, expect, it } from 'vitest';
import {
  activeElementInRoot,
  deepActiveElement,
  focusTrapRedirect,
} from '../../src/ui/focusTrap';

describe('focusTrapRedirect', () => {
  it('lets Tab move naturally between interior controls', () => {
    expect(
      focusTrapRedirect({
        shiftKey: false,
        activeInside: true,
        activeIsFirst: false,
        activeIsLast: false,
      }),
    ).toBeNull();
  });

  it('wraps forward Tab from the last control to the first', () => {
    expect(
      focusTrapRedirect({
        shiftKey: false,
        activeInside: true,
        activeIsFirst: false,
        activeIsLast: true,
      }),
    ).toBe('first');
  });

  it('wraps Shift+Tab from the first control to the last', () => {
    expect(
      focusTrapRedirect({
        shiftKey: true,
        activeInside: true,
        activeIsFirst: true,
        activeIsLast: false,
      }),
    ).toBe('last');
  });

  it('pulls focus back in when the active element is outside the dialog', () => {
    // Regression: in Shadow DOM document.activeElement is the host element,
    // so `box.contains(document.activeElement)` was always false and every Tab
    // got forced back to the first/last control instead of walking the list.
    expect(
      focusTrapRedirect({
        shiftKey: false,
        activeInside: false,
        activeIsFirst: false,
        activeIsLast: false,
      }),
    ).toBe('first');
    expect(
      focusTrapRedirect({
        shiftKey: true,
        activeInside: false,
        activeIsFirst: false,
        activeIsLast: false,
      }),
    ).toBe('last');
  });

  it('keeps allowing wrap when the dialog has a single control', () => {
    expect(
      focusTrapRedirect({
        shiftKey: false,
        activeInside: true,
        activeIsFirst: true,
        activeIsLast: true,
      }),
    ).toBe('first');
  });
});

describe('activeElementInRoot / deepActiveElement', () => {
  it('reads activeElement from a ShadowRoot-like container', () => {
    const el = { tagName: 'BUTTON' } as unknown as Element;
    const shadowLike = { activeElement: el } as unknown as ShadowRoot;
    expect(activeElementInRoot(shadowLike)).toBe(el);
  });

  it('falls back to null when nothing is focused', () => {
    const shadowLike = { activeElement: null } as unknown as ShadowRoot;
    expect(activeElementInRoot(shadowLike)).toBeNull();
    expect(deepActiveElement(shadowLike)).toBeNull();
  });

  it('walks nested shadow roots to the real focused control', () => {
    const inner = { focus: () => undefined } as unknown as HTMLElement;
    const host = {
      focus: () => undefined,
      shadowRoot: { activeElement: inner },
    } as unknown as HTMLElement;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rootLike = { activeElement: host } as unknown as ShadowRoot;
    expect(deepActiveElement(rootLike)).toBe(inner);
  });

  it('returns the direct active control when it has no nested shadow root', () => {
    const control = { focus: () => undefined } as unknown as HTMLElement;
    const rootLike = { activeElement: control } as unknown as ShadowRoot;
    expect(deepActiveElement(rootLike)).toBe(control);
  });
});
