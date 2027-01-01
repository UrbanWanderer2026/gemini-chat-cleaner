import type { Locale } from '../shared/prefs';
import type { RpcIdConfig } from '../shared/rpcConfig';
import { t } from './i18n';

export interface SettingsDrawerCallbacks {
  getLocale: () => Locale;
  getSavedLocale: () => Locale | undefined;
  getShowFloatingButton: () => boolean;
  onSaveLocale: (locale: Locale | undefined) => void;
  onToggleFloatingButton: (show: boolean) => void;
  onSaveRpcConfig: (cfg: Partial<RpcIdConfig>) => RpcIdConfig;
  onGetRpcConfig: () => RpcIdConfig;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Standalone settings drawer (language, floating button, RPC hot-override).
 * Reuses the panel's shared modal styles and applies the same accessibility
 * guarantees as ConfirmModal (dialog role, focus trap, focus return).
 */
export class SettingsDrawer {
  private readonly root: HTMLElement;
  private readonly box: HTMLDivElement;
  private readonly callbacks: SettingsDrawerCallbacks;
  private previouslyFocused: HTMLElement | null = null;
  private openFlag = false;

  constructor(
    container: ShadowRoot | HTMLElement,
    callbacks: SettingsDrawerCallbacks,
  ) {
    this.callbacks = callbacks;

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

  public open(): void {
    this.openFlag = true;
    this.previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.render();
    this.root.classList.remove('hidden');
    document.addEventListener('keydown', this.handleKeydown, true);
    this.focusFirst();
  }

  public close(): void {
    if (!this.openFlag) {
      return;
    }
    this.openFlag = false;
    document.removeEventListener('keydown', this.handleKeydown, true);
    this.root.classList.add('hidden');
    this.box.textContent = '';
    this.callbacks.onClose();
    this.restoreFocus();
  }

  private render(): void {
    this.box.textContent = '';
    const locale = this.callbacks.getLocale();
    const savedLocale = this.callbacks.getSavedLocale();
    const showFloatingButton = this.callbacks.getShowFloatingButton();
    const cfg = this.callbacks.onGetRpcConfig();

    this.box.setAttribute('aria-label', t(locale, 'settings.title'));

    const heading = document.createElement('h3');
    heading.textContent = t(locale, 'settings.title');

    const languageWrap = document.createElement('label');
    languageWrap.className = 'gcc-field';
    const languageLabel = document.createElement('span');
    languageLabel.textContent = t(locale, 'settings.language');
    const languageSelect = document.createElement('select');
    languageSelect.className = 'gcc-input';

    const autoOption = document.createElement('option');
    autoOption.value = 'auto';
    autoOption.textContent = t(locale, 'settings.auto');
    const zhOption = document.createElement('option');
    zhOption.value = 'zh-CN';
    zhOption.textContent = '中文';
    const enOption = document.createElement('option');
    enOption.value = 'en';
    enOption.textContent = 'English';

    languageSelect.append(autoOption, zhOption, enOption);
    languageSelect.value = savedLocale ?? 'auto';
    languageWrap.append(languageLabel, languageSelect);

    const floatWrap = document.createElement('label');
    floatWrap.className = 'gcc-check-label';
    const floatCheckbox = document.createElement('input');
    floatCheckbox.type = 'checkbox';
    floatCheckbox.checked = showFloatingButton;
    floatWrap.append(
      floatCheckbox,
      document.createTextNode(t(locale, 'settings.floatingButton')),
    );

    const rpcHeading = document.createElement('p');
    rpcHeading.className = 'gcc-settings-subheading';
    rpcHeading.textContent = t(locale, 'settings.rpcSection');
    const rpcHint = document.createElement('p');
    rpcHint.className = 'gcc-settings-hint';
    rpcHint.textContent = t(locale, 'settings.rpcHint');

    const listInput = this.makeField(t(locale, 'settings.rpcList'), cfg.listChats);
    const readInput = this.makeField(t(locale, 'settings.rpcRead'), cfg.readChat);
    const delInput = this.makeField(t(locale, 'settings.rpcDelete'), cfg.deleteChat);

    const actions = document.createElement('div');
    actions.className = 'gcc-modal-actions';
    const cancelBtn = this.makeBtn(t(locale, 'confirm.cancel'), 'gcc-btn', () => this.close());
    const resetBtn = this.makeBtn(t(locale, 'settings.reset'), 'gcc-btn', () => {
      this.callbacks.onSaveLocale(undefined);
      this.callbacks.onToggleFloatingButton(true);
      this.callbacks.onSaveRpcConfig({});
      this.close();
    });
    const saveBtn = this.makeBtn(t(locale, 'settings.save'), 'gcc-btn gcc-btn-primary', () => {
      const selected = languageSelect.value;
      this.callbacks.onSaveLocale(selected === 'auto' ? undefined : (selected as Locale));
      this.callbacks.onToggleFloatingButton(floatCheckbox.checked);
      this.callbacks.onSaveRpcConfig({
        listChats: listInput.input.value.trim(),
        readChat: readInput.input.value.trim(),
        deleteChat: delInput.input.value.trim(),
      });
      this.close();
    });
    actions.append(cancelBtn, resetBtn, saveBtn);

    this.box.append(
      heading,
      languageWrap,
      floatWrap,
      rpcHeading,
      rpcHint,
      listInput.wrap,
      readInput.wrap,
      delInput.wrap,
      actions,
    );
  }

  private makeField(labelText: string, initialValue: string): {
    wrap: HTMLLabelElement;
    input: HTMLInputElement;
  } {
    const wrap = document.createElement('label');
    wrap.className = 'gcc-field';
    const span = document.createElement('span');
    span.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'gcc-input';
    input.value = initialValue;
    wrap.append(span, input);
    return { wrap, input };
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
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !this.box.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !this.box.contains(active)) {
        event.preventDefault();
        first.focus();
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
    }
  }

  private restoreFocus(): void {
    if (this.previouslyFocused && document.contains(this.previouslyFocused)) {
      this.previouslyFocused.focus();
    }
  }
}
