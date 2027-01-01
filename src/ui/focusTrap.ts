/**
 * Shadow DOM safe focus-trap helpers shared by the confirmation modal and the
 * settings drawer.
 *
 * In a Shadow DOM, `document.activeElement` is the shadow HOST element, not
 * the focused control inside it. Checking `box.contains(document.activeElement)`
 * is therefore always false and forces focus back to the first/last control on
 * every Tab press. Reading `activeElement` from the dialog's own root node
 * (`ShadowRoot.activeElement`) fixes both the trap and focus restoration.
 */

export interface FocusTrapState {
  shiftKey: boolean;
  activeInside: boolean;
  activeIsFirst: boolean;
  activeIsLast: boolean;
}

export type FocusTrapRedirect = 'first' | 'last' | null;

export function focusTrapRedirect(state: FocusTrapState): FocusTrapRedirect {
  if (state.shiftKey) {
    if (!state.activeInside || state.activeIsFirst) {
      return 'last';
    }
    return null;
  }
  if (!state.activeInside || state.activeIsLast) {
    return 'first';
  }
  return null;
}

export function activeElementInRoot(root: Document | ShadowRoot): Element | null {
  return root.activeElement ?? null;
}

function isFocusableElement(el: Element | null): el is HTMLElement {
  return el !== null && typeof (el as HTMLElement).focus === 'function';
}

/**
 * Walks nested shadow roots to find the real focused element. Falls back to
 * the root's active element when nothing is focused inside shadows.
 */
export function deepActiveElement(root: Document | ShadowRoot): HTMLElement | null {
  let active: Element | null = activeElementInRoot(root);
  let current: HTMLElement | null = isFocusableElement(active) ? active : null;
  while (current && current.shadowRoot && current.shadowRoot.activeElement) {
    const inner = current.shadowRoot.activeElement;
    current = isFocusableElement(inner) ? inner : null;
  }
  return current;
}
