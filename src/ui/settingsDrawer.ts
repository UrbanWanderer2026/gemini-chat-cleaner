import type { Locale } from '../shared/prefs';
import type { RpcIdConfig } from '../shared/rpcConfig';
import {
  activeElementInRoot,
  deepActiveElement,
  focusTrapRedirect,
} from './focusTrap';
import { t } from './i18n';

export interface SettingsDrawerCallbacks {
  getLocale: () => Locale;
  getSavedLocale: () => Locale | undefined;
  getShowFloatingButton: () => boolean;
  onSaveLocale: (locale: Locale | undefined) => void;
  onToggleFloatingButton: (show: boolean) => void;
  onSaveRpcConfig: (cfg: Partial<RpcIdConfig>) => RpcIdConfig;
  onGetRpcConfig: () => RpcIdConfig;
  onCopyFilter: () => Promise<boolean>;
  onTestConnectivity: () => Promise<string>;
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

  public open(expandAdvanced = false): void {
    this.openFlag = true;
    const rootNode = this.root.getRootNode();
    this.previouslyFocused = deepActiveElement(
      rootNode instanceof ShadowRoot || rootNode instanceof Document ? rootNode : document,
    );
    this.render(expandAdvanced);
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

  private render(expandAdvanced = false): void {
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

    // Advanced diagnostics (default collapsed; auto-expanded when reached from an error banner).
    const advanced = document.createElement('details');
    advanced.className = 'gcc-advanced';
    advanced.open = expandAdvanced;
    const summary = document.createElement('summary');
    summary.textContent = t(locale, 'settings.advanced');
    const advancedHint = document.createElement('p');
    advancedHint.className = 'gcc-settings-hint';
    advancedHint.textContent = t(locale, 'settings.advancedHint');

    const advancedBtns = document.createElement('div');
    advancedBtns.className = 'gcc-modal-actions';
    advancedBtns.style.justifyContent = 'flex-start';

    const copyFilterBtn = this.makeBtn(t(locale, 'settings.copyFilter'), 'gcc-btn', () => {
      void this.callbacks.onCopyFilter().then(
        (ok) => {
          copyFilterBtn.textContent = t(locale, ok ? 'confirm.copied' : 'confirm.copyFailed');
          window.setTimeout(() => {
            copyFilterBtn.textContent = t(locale, 'settings.copyFilter');
          }, 1500);
        },
        () => {
          copyFilterBtn.textContent = t(locale, 'confirm.copyFailed');
          window.setTimeout(() => {
            copyFilterBtn.textContent = t(locale, 'settings.copyFilter');
          }, 1500);
        },
      );
    });

    const testBtn = this.makeBtn(t(locale, 'settings.testConnectivity'), 'gcc-btn', () => {
      testBtn.disabled = true;
      testBtn.textContent = t(locale, 'settings.testing');
      void this.callbacks.onTestConnectivity().then(
        (message) => {
          resultSpan.textContent = message;
          testBtn.disabled = false;
          testBtn.textContent = t(locale, 'settings.testConnectivity');
        },
        (err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          resultSpan.textContent = t(locale, 'settings.testFail', { message: msg });
          testBtn.disabled = false;
          testBtn.textContent = t(locale, 'settings.testConnectivity');
        },
      );
    });

    const resultSpan = document.createElement('span');
    resultSpan.className = 'gcc-settings-hint';
    resultSpan.style.margin = '4px 0 0';

    advancedBtns.append(copyFilterBtn, testBtn);
    advanced.append(summary, advancedHint, advancedBtns, resultSpan);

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
      advanced,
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
      // Shadow DOM safe active-element lookup (see focusTrap.ts).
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
    }
  }

  private restoreFocus(): void {
    if (this.previouslyFocused && this.previouslyFocused.isConnected) {
      this.previouslyFocused.focus();
    }
  }
}
