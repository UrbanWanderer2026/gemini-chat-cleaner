import type { Locale } from '../shared/prefs';
import type { ChatItem } from '../shared/types';
import {
  activeElementInRoot,
  deepActiveElement,
  focusTrapRedirect,
} from './focusTrap';
import { t } from './i18n';
import { accountPathLabel } from './state';

export interface ConfirmModalOptions {
  locale: Locale;
  title: string;
  description: string;
  items: ChatItem[];
  highRisk: boolean;
  confirmLabel: string;
  accountPath: string;
  /** Positive safety anchor: how many chats are being safely kept. */
  safetyAnchor?: { pinned: number; unselected: number };
  /** Pre-rendered plain-text deletion summary for one-click copy. */
  summaryText?: string;
  onConfirm: () => void;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Standalone high-risk confirmation modal. Owns its backdrop, applies
 * `role="dialog"` / `aria-modal="true"`, traps Tab focus, and restores focus
 * to the previously focused element on close. Re-openable with fresh options.
 */
export class ConfirmModal {
  private readonly root: HTMLElement;
  private readonly box: HTMLDivElement;
  private options: ConfirmModalOptions | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;
  private previouslyFocused: HTMLElement | null = null;
  private openFlag = false;

  constructor(container: ShadowRoot | HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'gcc-modal-backdrop hidden';

    this.box = document.createElement('div');
    this.box.className = 'gcc-modal';
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-modal', 'true');
    this.root.appendChild(this.box);

    container.appendChild(this.root);
  }

  public isOpen(): boolean {
    return this.openFlag;
  }

  public open(options: ConfirmModalOptions): void {
    this.clearCooldown();
    this.options = options;
    this.openFlag = true;
    const rootNode = this.root.getRootNode();
    this.previouslyFocused = deepActiveElement(
      rootNode instanceof ShadowRoot || rootNode instanceof Document ? rootNode : document,
    );
    this.render();
    this.root.classList.remove('hidden');
    document.addEventListener('keydown', this.handleKeydown, true);
    this.focusFirst();
  }

  public close(): void {
    if (!this.openFlag) {
      return;
    }
    this.clearCooldown();
    this.openFlag = false;
    document.removeEventListener('keydown', this.handleKeydown, true);
    this.root.classList.add('hidden');
    this.box.textContent = '';
    const onClose = this.options?.onClose;
    this.options = null;
    onClose?.();
    this.restoreFocus();
  }

  private render(): void {
    const options = this.options;
    if (!options) {
      return;
    }
    const {
      locale,
      title,
      description,
      items,
      highRisk,
      confirmLabel,
      accountPath,
      safetyAnchor,
      summaryText,
    } = options;

    this.box.setAttribute('aria-label', title);

    const heading = document.createElement('h3');
    heading.textContent = title;

    const desc = document.createElement('p');
    desc.textContent = description;

    // Explicit account path line (multi-account safety).
    const account = document.createElement('p');
    account.className = 'gcc-modal-account';
    account.textContent = t(locale, 'confirm.accountPath', {
      path: accountPathLabel(accountPath, t(locale, 'confirm.accountDefault')),
    });

    const preview = document.createElement('ol');
    preview.className = 'gcc-preview-list';
    const previewItems = items.slice(0, 8);
    for (const item of previewItems) {
      const li = document.createElement('li');
      li.textContent = item.isPinned
        ? `[${t(locale, 'item.pinned')}] ${item.title}`
        : item.title;
      preview.appendChild(li);
    }
    if (items.length > 8) {
      const more = document.createElement('li');
      more.textContent = t(locale, 'confirm.moreItems', { count: items.length - 8 });
      preview.appendChild(more);
    }

    this.box.append(heading, desc, account);

    // Positive safety anchor: what is being safely retained.
    if (safetyAnchor) {
      const anchor = document.createElement('p');
      anchor.className = 'gcc-safe-anchor';
      anchor.textContent = t(locale, 'confirm.safeAnchor', {
        pinned: safetyAnchor.pinned,
        unselected: safetyAnchor.unselected,
      });
      this.box.appendChild(anchor);
    }

    this.box.appendChild(preview);

    // One-click copy of the deletion title/time summary.
    if (summaryText) {
      const copyBtn = this.makeBtn(t(locale, 'confirm.copySummary'), 'gcc-btn', () => {
        void copyToClipboard(summaryText).then((ok) => {
          copyBtn.textContent = t(locale, ok ? 'confirm.copied' : 'confirm.copyFailed');
          window.setTimeout(() => {
            copyBtn.textContent = t(locale, 'confirm.copySummary');
          }, 1500);
        });
      });
      this.box.appendChild(copyBtn);
    }

    const actions = document.createElement('div');
    actions.className = 'gcc-modal-actions';
    const cancelBtn = this.makeBtn(t(locale, 'confirm.cancel'), 'gcc-btn', () => this.close());
    const confirmBtn = this.makeBtn(confirmLabel, 'gcc-btn gcc-btn-danger', () => {
      this.close();
      options.onConfirm();
    });

    if (highRisk) {
      const guardBox = document.createElement('div');
      guardBox.className = 'gcc-field';
      const guardHint = document.createElement('p');
      guardHint.textContent = t(locale, 'confirm.highRiskHint', { count: items.length });

      const countInput = document.createElement('input');
      countInput.type = 'text';
      countInput.inputMode = 'numeric';
      countInput.className = 'gcc-input';
      countInput.placeholder = t(locale, 'confirm.typeCountPlaceholder', { count: items.length });

      let remainingSec = 3;
      confirmBtn.disabled = true;
      confirmBtn.textContent = t(locale, 'confirm.confirmLabelCooldown', {
        label: confirmLabel,
        seconds: remainingSec,
      });

      const unlock = (): void => {
        this.clearCooldown();
        confirmBtn.disabled = false;
        confirmBtn.textContent = confirmLabel;
      };

      countInput.addEventListener('input', () => {
        if (countInput.value.trim() === String(items.length)) {
          unlock();
        }
      });

      this.cooldownTimer = setInterval(() => {
        remainingSec -= 1;
        if (remainingSec <= 0) {
          unlock();
        } else {
          confirmBtn.textContent = t(locale, 'confirm.confirmLabelCooldown', {
            label: confirmLabel,
            seconds: remainingSec,
          });
        }
      }, 1000);

      guardBox.append(guardHint, countInput);
      this.box.appendChild(guardBox);
    }

    actions.append(cancelBtn, confirmBtn);
    this.box.appendChild(actions);
  }

  private makeBtn(text: string, className: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private handleKeydown = (event: KeyboardEvent): void => {
    if (!this.openFlag) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }

    if (event.key === 'Tab') {
      const focusables = this.getFocusable();
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      // Shadow DOM safe: document.activeElement is the shadow host, so read
      // the active element from the dialog's own root node instead.
      const rootNode = this.box.getRootNode();
      const active =
        rootNode instanceof ShadowRoot || rootNode instanceof Document
          ? activeElementInRoot(rootNode)
          : document.activeElement;
      const redirect = focusTrapRedirect({
        shiftKey: event.shiftKey,
        activeInside: active !== null && this.box.contains(active),
        activeIsFirst: active === first,
        activeIsLast: active === last,
      });
      if (redirect === 'first') {
        event.preventDefault();
        first.focus();
      } else if (redirect === 'last') {
        event.preventDefault();
        last.focus();
      }
    }
  };

  private getFocusable(): HTMLElement[] {
    return Array.from(this.box.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (el) => !el.hasAttribute('disabled'),
    );
  }

  private focusFirst(): void {
    const first = this.getFocusable()[0];
    if (first) {
      first.focus();
    } else {
      this.box.setAttribute('tabindex', '-1');
      this.box.focus();
    }
  }

  private restoreFocus(): void {
    if (this.previouslyFocused && this.previouslyFocused.isConnected) {
      this.previouslyFocused.focus();
    }
  }

  private clearCooldown(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }
}

/**
 * Copies text and resolves to `true` only when one of the copy paths actually
 * succeeded, so the UI never claims "Copied" when both paths failed.
 */
async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path.
    }
  }
  return fallbackCopy(text);
}

function fallbackCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}
