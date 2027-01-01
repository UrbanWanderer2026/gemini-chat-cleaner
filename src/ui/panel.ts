import type { Locale } from '../shared/prefs';
import type { RpcIdConfig } from '../shared/rpcConfig';
import type { ChatItem } from '../shared/types';
import { localDateInputToMs } from '../selection/dateInput';
import type { QuickChip, SortOrder, TimePreset } from '../selection/filterStore';
import { ConfirmModal, type ConfirmModalOptions } from './confirmModal';
import { t, type I18nKey, type I18nParams, type I18nStatus } from './i18n';
import { SettingsDrawer } from './settingsDrawer';
import { accountPathLabel } from './state';

export interface PanelCallbacks {
  onReload: () => void;
  onStopTask: () => void;
  onClose: () => void;
  onResumeLoad: () => void;
  onTogglePanel: () => void;
  onSearchChange: (query: string) => void;
  onRegexToggle: (useRegex: boolean) => void;
  onProtectPinnedToggle: (protect: boolean) => void;
  onToggleSelect: (chatId: string, shiftKey: boolean) => void;
  onSelectAll: () => void;
  onSelectAllUnpinned: () => void;
  onInvertSelection: () => void;
  onClearSelection: () => void;
  onLoadMoreWindow: () => void;
  onExportOnly: () => void;
  onExportAndDelete: () => void;
  onDeleteSelected: () => void;
  onRetryFailed: () => void;
  onResumeDelete: () => void;
  onRefreshSidebar: () => void;
  onSaveLocale: (locale: Locale | undefined) => void;
  onToggleFloatingButton: (show: boolean) => void;
  onSaveRpcConfig: (cfg: Partial<RpcIdConfig>) => RpcIdConfig;
  onGetRpcConfig: () => RpcIdConfig;
  onGetShowFloatingButton: () => boolean;
  onGetSavedLocale: () => Locale | undefined;
  onTimePresetChange: (preset: TimePreset) => void;
  onCustomRangeChange: (afterMs?: number, beforeMs?: number) => void;
  onSortOrderChange: (order: SortOrder) => void;
  onChipChange: (chip: QuickChip) => void;
  onMinimizeTask: () => void;
  onExpandTask: () => void;
  onOpenDiagnostics: () => void;
  onCopyFilter: () => Promise<boolean>;
  onTestConnectivity: () => Promise<string>;
}

export interface PanelConfirmOptions {
  title: string;
  description: string;
  items: ChatItem[];
  highRisk: boolean;
  confirmLabel: string;
  safetyAnchor?: { pinned: number; unselected: number };
  summaryText?: string;
  onConfirm: () => void;
}

interface RenderWindowParams {
  items: ChatItem[];
  totalCount: number;
  visibleCount: number;
  hasMore: boolean;
  isSelected: (chatId: string) => boolean;
  isSelectable: (item: ChatItem) => boolean;
}

const HOST_ID = 'gemini-chat-cleaner-root';

const PANEL_STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .gcc-drawer {
    position: fixed;
    top: 16px;
    right: 16px;
    bottom: 16px;
    width: 440px;
    max-width: calc(100vw - 32px);
    background: #ffffff;
    color: #1f2937;
    border: 1px solid #e5e7eb;
    border-radius: 14px;
    box-shadow: 0 18px 40px rgba(15, 23, 42, 0.2);
    display: flex;
    flex-direction: column;
    z-index: 2147483647;
    overflow: hidden;
  }
  .gcc-drawer.hidden { display: none; }
  .gcc-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    border-bottom: 1px solid #e5e7eb;
    background: #f8fafc;
    gap: 8px;
  }
  .gcc-title-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
  .gcc-title { font-size: 14px; font-weight: 600; color: #0f172a; margin: 0; white-space: nowrap; }
  .gcc-badge {
    font-size: 11px;
    font-weight: 500;
    padding: 2px 7px;
    border-radius: 999px;
    background: #e0f2fe;
    color: #0369a1;
    white-space: nowrap;
  }
  .gcc-header-account {
    font-size: 11px;
    color: #475569;
    background: #f1f5f9;
    padding: 2px 7px;
    border-radius: 6px;
    white-space: nowrap;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .gcc-header-account.hidden { display: none; }
  .gcc-actions { display: flex; align-items: center; gap: 5px; }
  .gcc-btn {
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    border-radius: 7px;
    padding: 4px 9px;
    font-size: 12px;
    cursor: pointer;
    transition: background 0.15s ease;
    white-space: nowrap;
  }
  .gcc-btn:hover { background: #f1f5f9; }
  .gcc-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .gcc-btn-primary { border-color: #2563eb; background: #2563eb; color: #ffffff; }
  .gcc-btn-primary:hover { background: #1d4ed8; }
  .gcc-btn-danger { border-color: #ef4444; background: #dc2626; color: #ffffff; }
  .gcc-btn-danger:hover { background: #b91c1c; }
  .gcc-btn-danger-soft { border-color: #fca5a5; background: #fef2f2; color: #b91c1c; }
  .gcc-btn-danger-soft:hover { background: #fee2e2; }
  .gcc-btn-close { width: 26px; height: 26px; padding: 0; font-size: 16px; line-height: 1; }
  .gcc-btn:focus-visible, .gcc-input:focus-visible, .gcc-item-checkbox:focus-visible,
  .gcc-item-title:focus-visible, .gcc-float-btn:focus-visible, select:focus-visible,
  .gcc-filter-select:focus-visible, .gcc-date-input:focus-visible, .gcc-capsule-stop:focus-visible,
  summary:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  .gcc-progress-track {
    height: 3px;
    width: 100%;
    background: #e2e8f0;
    overflow: hidden;
    display: none;
  }
  .gcc-progress-track.active { display: block; }
  .gcc-progress-bar {
    height: 100%;
    width: 35%;
    background: #2563eb;
    border-radius: 2px;
    animation: gcc-indeterminate 1.2s ease-in-out infinite;
  }
  @keyframes gcc-indeterminate {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(380%); }
  }
  .gcc-toolbar {
    padding: 10px 14px;
    border-bottom: 1px solid #f1f5f9;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: #ffffff;
  }
  .gcc-search-row { display: flex; align-items: center; gap: 6px; }
  .gcc-filter-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .gcc-filter-label { font-size: 11px; color: #64748b; white-space: nowrap; }
  .gcc-filter-select {
    font-size: 12px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 4px 6px;
    color: #0f172a;
    background: #ffffff;
  }
  .gcc-date-input {
    font-size: 12px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 4px 6px;
    color: #0f172a;
    width: 132px;
  }
  .gcc-custom-range { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .gcc-custom-range.hidden { display: none; }
  .gcc-input {
    flex: 1;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 6px 10px;
    font-size: 12px;
    color: #0f172a;
    outline: none;
    min-width: 0;
  }
  .gcc-input:focus { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12); }
  .gcc-check-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: #475569;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
  }
  .gcc-sel-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .gcc-sel-btns { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
  .gcc-status-bar {
    padding: 8px 14px;
    font-size: 12px;
    color: #475569;
    background: #f8fafc;
    border-bottom: 1px solid #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .gcc-banner {
    margin: 8px 14px 0;
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 12px;
    line-height: 1.45;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .gcc-banner.hidden { display: none; }
  .gcc-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
  .gcc-sync { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; }
  .gcc-list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 12px 12px;
    margin: 0;
    list-style: none;
  }
  .gcc-empty { padding: 32px 16px; text-align: center; color: #64748b; font-size: 13px; }
  .gcc-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 9px 10px;
    border: 1px solid #f1f5f9;
    border-radius: 9px;
    margin-bottom: 6px;
    background: #ffffff;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .gcc-item:hover { border-color: #cbd5e1; background: #f8fafc; }
  .gcc-item.selected { border-color: #93c5fd; background: #eff6ff; }
  .gcc-item-checkbox { margin-top: 3px; cursor: pointer; flex-shrink: 0; }
  .gcc-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .gcc-item-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
  .gcc-item-title {
    font-size: 13px;
    font-weight: 500;
    color: #0f172a;
    text-decoration: none;
    line-height: 1.35;
    word-break: break-word;
  }
  .gcc-item-title:hover { color: #1d4ed8; text-decoration: underline; }
  .gcc-pin-tag {
    flex-shrink: 0;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 6px;
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fde68a;
  }
  .gcc-item-meta { font-size: 11px; color: #64748b; }
  .gcc-more-wrap { text-align: center; padding: 8px 0 4px; }
  .gcc-footer {
    padding: 10px 14px;
    border-top: 1px solid #e5e7eb;
    background: #f8fafc;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .gcc-footer-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .gcc-footer-left { font-size: 12px; font-weight: 600; color: #0f172a; }
  .gcc-zones { display: flex; flex-direction: column; gap: 8px; }
  .gcc-zone { display: flex; align-items: center; gap: 8px; border-radius: 8px; padding: 6px 8px; }
  .gcc-zone-safe { border: 1px solid #bbf7d0; background: #f0fdf4; }
  .gcc-zone-danger { border: 1px solid #fecaca; background: #fef2f2; }
  .gcc-zone-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
  .gcc-zone-safe .gcc-zone-label { color: #166534; }
  .gcc-zone-danger .gcc-zone-label { color: #991b1b; }
  .gcc-zone-btns { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .gcc-zone-hint { font-size: 11px; color: #991b1b; }
  .gcc-modal-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 10;
  }
  .gcc-modal-backdrop.hidden { display: none; }
  .gcc-modal {
    width: 100%;
    max-width: 400px;
    max-height: 100%;
    overflow-y: auto;
    background: #ffffff;
    border-radius: 12px;
    padding: 16px;
    box-shadow: 0 20px 40px rgba(15, 23, 42, 0.25);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .gcc-modal h3 { margin: 0; font-size: 15px; color: #0f172a; }
  .gcc-modal p { margin: 0; font-size: 12px; color: #475569; line-height: 1.5; }
  .gcc-modal-account {
    font-size: 11px;
    color: #0369a1;
    background: #e0f2fe;
    border-radius: 6px;
    padding: 4px 8px;
  }
  .gcc-safe-anchor {
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #065f46;
    border-radius: 8px;
    padding: 8px 10px;
    font-size: 12px;
    margin: 0;
  }
  .gcc-preview-list {
    margin: 0;
    padding: 8px 10px 8px 22px;
    max-height: 140px;
    overflow-y: auto;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    font-size: 12px;
    color: #334155;
  }
  .gcc-modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
  .gcc-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #334155; }
  .gcc-settings-subheading { margin: 4px 0 0; font-size: 12px; font-weight: 600; color: #0f172a; }
  .gcc-settings-hint { margin: 0 0 4px; font-size: 11px; color: #64748b; }
  .gcc-float-btn {
    position: fixed;
    right: 18px;
    bottom: 18px;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    border: 1px solid #2563eb;
    background: #2563eb;
    color: #ffffff;
    font-size: 18px;
    cursor: pointer;
    box-shadow: 0 8px 20px rgba(37, 99, 235, 0.35);
    z-index: 2147483646;
    display: none;
    align-items: center;
    justify-content: center;
  }
  .gcc-float-btn.visible { display: flex; }
  .gcc-capsule {
    position: fixed;
    right: 18px;
    bottom: 76px;
    display: flex;
    align-items: center;
    gap: 8px;
    background: #0f172a;
    color: #ffffff;
    border-radius: 999px;
    padding: 8px 12px;
    font-size: 12px;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.4);
    z-index: 2147483646;
    cursor: pointer;
    max-width: 260px;
  }
  .gcc-capsule.hidden { display: none; }
  .gcc-capsule-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .gcc-capsule-stop {
    border: 1px solid #fca5a5;
    background: #dc2626;
    color: #ffffff;
    border-radius: 999px;
    padding: 2px 10px;
    font-size: 12px;
    cursor: pointer;
  }
`;

export class ChatListPanel {
  private readonly host: HTMLDivElement;
  private readonly drawer: HTMLDivElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly countBadge: HTMLSpanElement;
  private readonly accountBadge: HTMLSpanElement;
  private readonly progressTrack: HTMLDivElement;
  private readonly statusText: HTMLSpanElement;
  private readonly reloadBtn: HTMLButtonElement;
  private readonly stopBtn: HTMLButtonElement;
  private readonly minimizeBtn: HTMLButtonElement;
  private readonly resumeBtn: HTMLButtonElement;
  private readonly searchInput: HTMLInputElement;
  private readonly regexCheckbox: HTMLInputElement;
  private readonly regexText: Text;
  private readonly protectPinnedCheckbox: HTMLInputElement;
  private readonly pinText: Text;
  private readonly errorBox: HTMLDivElement;
  private readonly syncBanner: HTMLDivElement;
  private readonly syncText: HTMLSpanElement;
  private readonly syncRefreshBtn: HTMLButtonElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly resumeDeleteBtn: HTMLButtonElement;
  private readonly listEl: HTMLUListElement;
  private readonly selectedCountEl: HTMLSpanElement;
  private readonly exportBtn: HTMLButtonElement;
  private readonly exportDeleteBtn: HTMLButtonElement;
  private readonly deleteBtn: HTMLButtonElement;
  private readonly floatBtn: HTMLButtonElement;
  private readonly timeSelect: HTMLSelectElement;
  private readonly timeLabelEl: HTMLSpanElement;
  private readonly customRangeWrap: HTMLDivElement;
  private readonly customAfterInput: HTMLInputElement;
  private readonly customBeforeInput: HTMLInputElement;
  private readonly sortLabelEl: HTMLSpanElement;
  private readonly sortBtn: HTMLButtonElement;
  private readonly chipLabelEl: HTMLSpanElement;
  private readonly chipSelect: HTMLSelectElement;
  private readonly capsule: HTMLDivElement;
  private readonly capsuleText: HTMLSpanElement;
  private readonly capsuleStopBtn: HTMLButtonElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly safeLabelEl: HTMLSpanElement;
  private readonly dangerLabelEl: HTMLSpanElement;
  private readonly dangerHintEl: HTMLSpanElement;
  private readonly callbacks: PanelCallbacks;
  private readonly confirmModal: ConfirmModal;
  private readonly settingsDrawer: SettingsDrawer;
  private readonly localeAppliers: Array<() => void> = [];
  private readonly timeOptionDefs: Array<{
    value: TimePreset;
    key: I18nKey;
    opt: HTMLOptionElement;
  }> = [];
  private readonly chipOptionDefs: Array<{
    value: QuickChip;
    key: I18nKey;
    opt: HTMLOptionElement;
  }> = [];

  private locale: Locale;
  private visible = false;
  private accountPath = '';
  private selectedCount = 0;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private sortOrder: SortOrder = 'newest';
  private status: I18nStatus = { key: 'status.waiting' };
  private lastRetryCount = 0;
  private lastResumeDeleteCount = 0;
  private lastCapsule = { visible: false, completed: 0, total: 0, failed: 0 };
  private lastRenderParams: RenderWindowParams | null = null;
  private lastError: { message: string; showDiagnostics: boolean } | null = null;
  private lastSyncMessage: string | null = null;

  constructor(callbacks: PanelCallbacks, initialLocale: Locale) {
    this.callbacks = callbacks;
    this.locale = initialLocale;
    const existing = document.getElementById(HOST_ID);
    if (existing) {
      existing.remove();
    }

    this.host = document.createElement('div');
    this.host.id = HOST_ID;
    const shadow = this.host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = PANEL_STYLES;
    shadow.appendChild(styleEl);

    this.drawer = document.createElement('div');
    this.drawer.className = 'gcc-drawer hidden';
    this.drawer.setAttribute('role', 'dialog');
    this.drawer.setAttribute('aria-label', t(this.locale, 'panel.title'));

    // Header
    const header = document.createElement('div');
    header.className = 'gcc-header';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'gcc-title-wrap';
    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'gcc-title';
    this.bindText(this.titleEl, 'panel.title');
    this.countBadge = document.createElement('span');
    this.countBadge.className = 'gcc-badge';
    this.countBadge.textContent = '0';
    this.accountBadge = document.createElement('span');
    this.accountBadge.className = 'gcc-header-account';
    titleWrap.append(this.titleEl, this.countBadge, this.accountBadge);

    const actions = document.createElement('div');
    actions.className = 'gcc-actions';

    this.reloadBtn = this.makeBtnKey('action.reload', 'gcc-btn', () => callbacks.onReload());
    this.stopBtn = this.makeBtnKey('action.stop', 'gcc-btn gcc-btn-danger-soft', () =>
      callbacks.onStopTask(),
    );
    this.stopBtn.style.display = 'none';

    this.minimizeBtn = this.makeBtnKey('progress.minimize', 'gcc-btn', () =>
      callbacks.onMinimizeTask(),
    );
    this.minimizeBtn.style.display = 'none';

    this.settingsBtn = this.makeBtn('⚙', 'gcc-btn', () => this.openSettings());
    this.bindTitle(this.settingsBtn, 'panel.settingsTitle');

    this.closeBtn = this.makeBtn('×', 'gcc-btn gcc-btn-close', () => callbacks.onClose());
    this.bindTitle(this.closeBtn, 'panel.closeTitle');

    actions.append(this.reloadBtn, this.stopBtn, this.minimizeBtn, this.settingsBtn, this.closeBtn);
    header.append(titleWrap, actions);

    // Progress bar
    this.progressTrack = document.createElement('div');
    this.progressTrack.className = 'gcc-progress-track';
    this.progressTrack.setAttribute('role', 'progressbar');
    const progressBar = document.createElement('div');
    progressBar.className = 'gcc-progress-bar';
    this.progressTrack.appendChild(progressBar);

    // Filter & Selection toolbar
    const toolbar = document.createElement('div');
    toolbar.className = 'gcc-toolbar';

    const searchRow = document.createElement('div');
    searchRow.className = 'gcc-search-row';
    this.searchInput = document.createElement('input');
    this.searchInput.type = 'search';
    this.searchInput.className = 'gcc-input';
    this.bindPlaceholder(this.searchInput, 'search.placeholder');
    this.searchInput.addEventListener('input', () => {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
      }
      this.searchTimer = setTimeout(() => {
        callbacks.onSearchChange(this.searchInput.value);
      }, 150);
    });

    const regexLabel = document.createElement('label');
    regexLabel.className = 'gcc-check-label';
    this.regexCheckbox = document.createElement('input');
    this.regexCheckbox.type = 'checkbox';
    this.regexCheckbox.addEventListener('change', () =>
      callbacks.onRegexToggle(this.regexCheckbox.checked),
    );
    this.regexText = document.createTextNode('');
    this.bindText(this.regexText, 'filter.regex');
    regexLabel.append(this.regexCheckbox, this.regexText);
    searchRow.append(this.searchInput, regexLabel);

    // Filter bar (time presets, custom range, sort, quick chip)
    const filterRow = document.createElement('div');
    filterRow.className = 'gcc-filter-row';

    this.timeLabelEl = document.createElement('span');
    this.timeLabelEl.className = 'gcc-filter-label';
    this.bindText(this.timeLabelEl, 'filter.timeLabel');

    this.timeSelect = document.createElement('select');
    this.timeSelect.className = 'gcc-filter-select';
    const timeOptions: Array<[TimePreset, I18nKey]> = [
      ['all', 'filter.timeAll'],
      ['older_7d', 'filter.time7d'],
      ['older_30d', 'filter.time30d'],
      ['older_90d', 'filter.time90d'],
      ['custom', 'filter.timeCustom'],
    ];
    for (const [value, key] of timeOptions) {
      const opt = document.createElement('option');
      opt.value = value;
      this.timeSelect.appendChild(opt);
      this.timeOptionDefs.push({ value, key, opt });
      const apply = (): void => {
        opt.textContent = t(this.locale, key);
      };
      apply();
      this.localeAppliers.push(apply);
    }
    this.timeSelect.addEventListener('change', () => {
      const preset = this.timeSelect.value as TimePreset;
      this.syncCustomRangeVisibility();
      callbacks.onTimePresetChange(preset);
    });

    this.customRangeWrap = document.createElement('div');
    this.customRangeWrap.className = 'gcc-custom-range hidden';
    this.customAfterInput = document.createElement('input');
    this.customAfterInput.type = 'date';
    this.customAfterInput.className = 'gcc-date-input';
    this.bindTitle(this.customAfterInput, 'filter.customAfter');
    this.customBeforeInput = document.createElement('input');
    this.customBeforeInput.type = 'date';
    this.customBeforeInput.className = 'gcc-date-input';
    this.bindTitle(this.customBeforeInput, 'filter.customBefore');
    const emitCustomRange = (): void => {
      callbacks.onCustomRangeChange(
        this.dateInputToMs(this.customAfterInput, true),
        this.dateInputToMs(this.customBeforeInput, false),
      );
    };
    this.customAfterInput.addEventListener('change', emitCustomRange);
    this.customBeforeInput.addEventListener('change', emitCustomRange);
    this.customRangeWrap.append(this.customAfterInput, this.customBeforeInput);

    this.sortLabelEl = document.createElement('span');
    this.sortLabelEl.className = 'gcc-filter-label';
    this.bindText(this.sortLabelEl, 'filter.sortLabel');
    this.sortBtn = this.makeBtn('', 'gcc-btn', () => {
      this.sortOrder = this.sortOrder === 'newest' ? 'oldest' : 'newest';
      this.applySortBtn();
      callbacks.onSortOrderChange(this.sortOrder);
    });
    this.localeAppliers.push(() => this.applySortBtn());

    this.chipLabelEl = document.createElement('span');
    this.chipLabelEl.className = 'gcc-filter-label';
    this.bindText(this.chipLabelEl, 'filter.chipLabel');
    this.chipSelect = document.createElement('select');
    this.chipSelect.className = 'gcc-filter-select';
    const chipOptions: Array<[QuickChip, I18nKey]> = [
      ['none', 'filter.chipNone'],
      ['short_title', 'filter.chipShortTitle'],
    ];
    for (const [value, key] of chipOptions) {
      const opt = document.createElement('option');
      opt.value = value;
      this.chipSelect.appendChild(opt);
      this.chipOptionDefs.push({ value, key, opt });
      const apply = (): void => {
        opt.textContent = t(this.locale, key);
      };
      apply();
      this.localeAppliers.push(apply);
    }
    this.chipSelect.addEventListener('change', () =>
      callbacks.onChipChange(this.chipSelect.value as QuickChip),
    );

    filterRow.append(
      this.timeLabelEl,
      this.timeSelect,
      this.customRangeWrap,
      this.sortLabelEl,
      this.sortBtn,
      this.chipLabelEl,
      this.chipSelect,
    );

    const selRow = document.createElement('div');
    selRow.className = 'gcc-sel-row';

    const selBtns = document.createElement('div');
    selBtns.className = 'gcc-sel-btns';
    selBtns.append(
      this.makeBtnKey('select.all', 'gcc-btn', () => callbacks.onSelectAll()),
      this.makeBtnKey('select.allUnpinned', 'gcc-btn', () => callbacks.onSelectAllUnpinned()),
      this.makeBtnKey('select.invert', 'gcc-btn', () => callbacks.onInvertSelection()),
      this.makeBtnKey('select.clear', 'gcc-btn', () => callbacks.onClearSelection()),
    );

    const pinLabel = document.createElement('label');
    pinLabel.className = 'gcc-check-label';
    this.protectPinnedCheckbox = document.createElement('input');
    this.protectPinnedCheckbox.type = 'checkbox';
    this.protectPinnedCheckbox.checked = true;
    this.protectPinnedCheckbox.addEventListener('change', () =>
      callbacks.onProtectPinnedToggle(this.protectPinnedCheckbox.checked),
    );
    this.pinText = document.createTextNode('');
    this.bindText(this.pinText, 'filter.protectPinned');
    pinLabel.append(this.protectPinnedCheckbox, this.pinText);

    selRow.append(selBtns, pinLabel);
    toolbar.append(searchRow, filterRow, selRow);

    // Status bar (top): load status + retry / resume-load / resume-delete entries
    const statusBar = document.createElement('div');
    statusBar.className = 'gcc-status-bar';
    this.statusText = document.createElement('span');
    this.applyStatus();

    this.retryBtn = this.makeBtn('', 'gcc-btn gcc-btn-danger-soft', () =>
      callbacks.onRetryFailed(),
    );
    this.retryBtn.style.display = 'none';

    this.resumeBtn = this.makeBtnKey('action.resume', 'gcc-btn gcc-btn-primary', () =>
      callbacks.onResumeLoad(),
    );
    this.resumeBtn.style.display = 'none';

    this.resumeDeleteBtn = this.makeBtn('', 'gcc-btn gcc-btn-primary', () =>
      callbacks.onResumeDelete(),
    );
    this.resumeDeleteBtn.style.display = 'none';

    const statusActions = document.createElement('div');
    statusActions.className = 'gcc-sel-btns';
    statusActions.append(this.retryBtn, this.resumeBtn, this.resumeDeleteBtn);
    statusBar.append(this.statusText, statusActions);

    // Error & Sync banners
    this.errorBox = document.createElement('div');
    this.errorBox.className = 'gcc-banner gcc-error hidden';

    this.syncBanner = document.createElement('div');
    this.syncBanner.className = 'gcc-banner gcc-sync hidden';
    this.syncText = document.createElement('span');
    this.syncRefreshBtn = this.makeBtnKey('banner.refresh', 'gcc-btn', () =>
      callbacks.onRefreshSidebar(),
    );
    this.syncBanner.append(this.syncText, this.syncRefreshBtn);

    // Chat list
    this.listEl = document.createElement('ul');
    this.listEl.className = 'gcc-list';

    // Action Footer (physically isolated safe / danger zones)
    const footer = document.createElement('div');
    footer.className = 'gcc-footer';

    const footerHead = document.createElement('div');
    footerHead.className = 'gcc-footer-head';
    this.selectedCountEl = document.createElement('span');
    this.selectedCountEl.className = 'gcc-footer-left';
    this.applySelectedCount();
    footerHead.append(this.selectedCountEl);

    const zones = document.createElement('div');
    zones.className = 'gcc-zones';

    const safeZone = document.createElement('div');
    safeZone.className = 'gcc-zone gcc-zone-safe';
    this.safeLabelEl = document.createElement('span');
    this.safeLabelEl.className = 'gcc-zone-label';
    this.bindText(this.safeLabelEl, 'zone.safe');
    const safeBtns = document.createElement('div');
    safeBtns.className = 'gcc-zone-btns';
    this.exportBtn = this.makeBtnKey('footer.exportOnly', 'gcc-btn', () =>
      callbacks.onExportOnly(),
    );
    this.exportDeleteBtn = this.makeBtnKey('footer.exportDelete', 'gcc-btn gcc-btn-primary', () =>
      callbacks.onExportAndDelete(),
    );
    safeBtns.append(this.exportBtn, this.exportDeleteBtn);
    safeZone.append(this.safeLabelEl, safeBtns);

    const dangerZone = document.createElement('div');
    dangerZone.className = 'gcc-zone gcc-zone-danger';
    this.dangerLabelEl = document.createElement('span');
    this.dangerLabelEl.className = 'gcc-zone-label';
    this.bindText(this.dangerLabelEl, 'zone.danger');
    const dangerBtns = document.createElement('div');
    dangerBtns.className = 'gcc-zone-btns';
    this.deleteBtn = this.makeBtnKey('footer.deleteDirect', 'gcc-btn gcc-btn-danger', () =>
      callbacks.onDeleteSelected(),
    );
    this.dangerHintEl = document.createElement('span');
    this.dangerHintEl.className = 'gcc-zone-hint';
    this.bindText(this.dangerHintEl, 'zone.dangerHint');
    dangerBtns.append(this.deleteBtn, this.dangerHintEl);
    dangerZone.append(this.dangerLabelEl, dangerBtns);

    zones.append(safeZone, dangerZone);
    footer.append(footerHead, zones);

    // Floating button (toggle)
    this.floatBtn = document.createElement('button');
    this.floatBtn.type = 'button';
    this.floatBtn.className = 'gcc-float-btn';
    this.floatBtn.textContent = '⚙';
    this.bindAriaLabel(this.floatBtn, 'panel.title');
    this.floatBtn.addEventListener('click', () => callbacks.onTogglePanel());

    // Progress capsule (page corner while task is minimized)
    this.capsule = document.createElement('div');
    this.capsule.className = 'gcc-capsule hidden';
    this.capsule.setAttribute('role', 'status');
    this.capsuleText = document.createElement('span');
    this.capsuleText.className = 'gcc-capsule-text';
    this.capsuleStopBtn = document.createElement('button');
    this.capsuleStopBtn.type = 'button';
    this.capsuleStopBtn.className = 'gcc-capsule-stop';
    this.bindText(this.capsuleStopBtn, 'action.stop');
    this.capsuleStopBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      callbacks.onStopTask();
    });
    this.capsule.append(this.capsuleText, this.capsuleStopBtn);
    this.capsule.addEventListener('click', () => callbacks.onExpandTask());

    this.drawer.append(
      header,
      this.progressTrack,
      toolbar,
      statusBar,
      this.errorBox,
      this.syncBanner,
      this.listEl,
      footer,
    );
    shadow.append(this.drawer, this.floatBtn, this.capsule);
    document.documentElement.appendChild(this.host);

    // Modals
    this.confirmModal = new ConfirmModal(shadow);
    this.settingsDrawer = new SettingsDrawer(shadow, {
      getLocale: () => this.locale,
      getSavedLocale: () => this.callbacks.onGetSavedLocale(),
      getShowFloatingButton: () => this.callbacks.onGetShowFloatingButton(),
      onSaveLocale: (locale) => this.callbacks.onSaveLocale(locale),
      onToggleFloatingButton: (show) => this.callbacks.onToggleFloatingButton(show),
      onSaveRpcConfig: (cfg) => this.callbacks.onSaveRpcConfig(cfg),
      onGetRpcConfig: () => this.callbacks.onGetRpcConfig(),
      onCopyFilter: () => this.callbacks.onCopyFilter(),
      onTestConnectivity: () => this.callbacks.onTestConnectivity(),
      onClose: () => {
        /* focus is restored by the drawer */
      },
    });

    this.applyAccountBadge();
    this.applyCapsule();
    this.updateSelectionSummary(0, false);
  }

  public getLocale(): Locale {
    return this.locale;
  }

  public setLocale(locale: Locale): void {
    if (this.locale === locale) {
      return;
    }
    this.locale = locale;
    this.refreshLocale();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public isModalOpen(): boolean {
    return this.confirmModal.isOpen() || this.settingsDrawer.isOpen();
  }

  public show(): void {
    this.visible = true;
    this.drawer.classList.remove('hidden');
    this.setFloatingButtonVisible(false);
  }

  public hide(): void {
    this.closeModal();
    this.visible = false;
    this.drawer.classList.add('hidden');
    if (this.callbacks.onGetShowFloatingButton()) {
      this.setFloatingButtonVisible(true);
    }
  }

  public setFloatingButtonVisible(visible: boolean): void {
    this.floatBtn.classList.toggle('visible', visible);
  }

  public setAccountPath(accountPath: string): void {
    this.accountPath = accountPath;
    this.applyAccountBadge();
  }

  public setBusy(busy: boolean, status: I18nStatus): void {
    this.status = status;
    this.reloadBtn.disabled = busy;
    this.stopBtn.style.display = busy ? 'inline-block' : 'none';
    this.progressTrack.classList.toggle('active', busy);
    this.applyStatus();
  }

  public setMinimizeEnabled(visible: boolean): void {
    this.minimizeBtn.style.display = visible ? 'inline-block' : 'none';
  }

  public setError(message: string | null, showDiagnostics = false): void {
    this.lastError = message ? { message, showDiagnostics } : null;
    this.renderErrorBox(message, showDiagnostics);
  }

  public setSyncBanner(message: string | null): void {
    this.lastSyncMessage = message;
    if (!message) {
      this.syncText.textContent = '';
      this.syncBanner.classList.add('hidden');
      return;
    }
    this.syncText.textContent = message;
    this.syncBanner.classList.remove('hidden');
  }

  public setRetryFailedCount(count: number): void {
    this.lastRetryCount = count;
    this.applyRetryBtn();
  }

  public setResumeLoad(visible: boolean): void {
    this.resumeBtn.style.display = visible ? 'inline-block' : 'none';
  }

  public setResumeDeleteCount(count: number): void {
    this.lastResumeDeleteCount = count;
    this.applyResumeDeleteBtn();
  }

  public setCapsule(visible: boolean, completed: number, total: number, failed = 0): void {
    this.lastCapsule = { visible, completed, total, failed };
    this.applyCapsule();
  }

  public updateSelectionSummary(selectedCount: number, busy: boolean): void {
    this.selectedCount = selectedCount;
    this.applySelectedCount();
    const disabled = busy || selectedCount === 0;
    this.exportBtn.disabled = disabled;
    this.exportDeleteBtn.disabled = disabled;
    this.deleteBtn.disabled = disabled;
  }

  public renderWindow(params: RenderWindowParams): void {
    this.lastRenderParams = params;
    this.countBadge.textContent =
      params.visibleCount === params.totalCount
        ? `${params.totalCount}`
        : `${params.visibleCount}/${params.totalCount}`;

    this.listEl.textContent = '';

    if (params.items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'gcc-empty';
      empty.textContent =
        params.totalCount === 0 ? t(this.locale, 'list.empty') : t(this.locale, 'list.noMatch');
      this.listEl.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of params.items) {
      fragment.appendChild(
        this.createChatRow(item, params.isSelected(item.chatId), params.isSelectable(item)),
      );
    }

    if (params.hasMore) {
      const moreLi = document.createElement('li');
      moreLi.className = 'gcc-more-wrap';
      const remaining = params.visibleCount - params.items.length;
      moreLi.appendChild(
        this.makeBtn(t(this.locale, 'list.loadMore', { remaining }), 'gcc-btn', () =>
          this.callbacks.onLoadMoreWindow(),
        ),
      );
      fragment.appendChild(moreLi);
    }

    this.listEl.appendChild(fragment);
  }

  public openConfirmModal(opts: PanelConfirmOptions): void {
    this.settingsDrawer.close();
    const full: ConfirmModalOptions = {
      locale: this.locale,
      title: opts.title,
      description: opts.description,
      items: opts.items,
      highRisk: opts.highRisk,
      confirmLabel: opts.confirmLabel,
      accountPath: this.accountPath,
      safetyAnchor: opts.safetyAnchor,
      summaryText: opts.summaryText,
      onConfirm: opts.onConfirm,
      onClose: () => {
        /* focus restored by modal */
      },
    };
    this.confirmModal.open(full);
  }

  public openSettings(expandAdvanced = false): void {
    this.confirmModal.close();
    this.settingsDrawer.open(expandAdvanced);
  }

  public closeModal(): void {
    if (this.confirmModal.isOpen()) {
      this.confirmModal.close();
    }
    if (this.settingsDrawer.isOpen()) {
      this.settingsDrawer.close();
    }
  }

  /** Re-applies every localized string and the dynamic view after a locale change. */
  private refreshLocale(): void {
    this.drawer.setAttribute('aria-label', t(this.locale, 'panel.title'));
    for (const apply of this.localeAppliers) {
      apply();
    }
    this.applyAccountBadge();
    this.applyStatus();
    this.applyRetryBtn();
    this.applyResumeDeleteBtn();
    this.applySelectedCount();
    this.applyCapsule();
    if (this.lastError) {
      this.renderErrorBox(this.lastError.message, this.lastError.showDiagnostics);
    }
    if (this.lastSyncMessage) {
      this.syncText.textContent = this.lastSyncMessage;
    }
    if (this.lastRenderParams) {
      this.renderWindow(this.lastRenderParams);
    }
  }

  private applyAccountBadge(): void {
    this.accountBadge.textContent = accountPathLabel(
      this.accountPath,
      t(this.locale, 'confirm.accountDefault'),
    );
    this.accountBadge.classList.remove('hidden');
  }

  private applyStatus(): void {
    this.statusText.textContent = t(this.locale, this.status.key, this.status.params);
  }

  private applySortBtn(): void {
    this.sortBtn.textContent = t(
      this.locale,
      this.sortOrder === 'newest' ? 'filter.sortNewest' : 'filter.sortOldest',
    );
  }

  private applyRetryBtn(): void {
    if (this.lastRetryCount > 0) {
      this.retryBtn.textContent = t(this.locale, 'action.retryFailedCount', {
        count: this.lastRetryCount,
      });
      this.retryBtn.style.display = 'inline-block';
    } else {
      this.retryBtn.style.display = 'none';
    }
  }

  private applyResumeDeleteBtn(): void {
    if (this.lastResumeDeleteCount > 0) {
      this.resumeDeleteBtn.textContent = t(this.locale, 'banner.retryRemaining', {
        count: this.lastResumeDeleteCount,
      });
      this.resumeDeleteBtn.style.display = 'inline-block';
    } else {
      this.resumeDeleteBtn.style.display = 'none';
    }
  }

  private applySelectedCount(): void {
    this.selectedCountEl.textContent = t(this.locale, 'footer.selected', {
      count: this.selectedCount,
    });
  }

  private applyCapsule(): void {
    const c = this.lastCapsule;
    this.capsuleText.textContent = t(this.locale, 'task.deleteProgress', {
      ok: c.completed,
      fail: c.failed,
      total: c.total,
    });
    this.capsule.classList.toggle('hidden', !c.visible);
  }

  private renderErrorBox(message: string | null, showDiagnostics: boolean): void {
    this.errorBox.textContent = '';
    if (!message) {
      this.errorBox.classList.add('hidden');
      return;
    }
    const text = document.createElement('span');
    text.textContent = message;
    this.errorBox.appendChild(text);
    if (showDiagnostics) {
      const btn = this.makeBtn(t(this.locale, 'err.openDiagnostics'), 'gcc-btn', () =>
        this.callbacks.onOpenDiagnostics(),
      );
      this.errorBox.appendChild(btn);
    }
    this.errorBox.classList.remove('hidden');
  }

  private bindText(
    target: Element | Text,
    key: I18nKey,
    params?: () => I18nParams,
  ): void {
    const apply = (): void => {
      target.textContent = t(this.locale, key, params ? params() : undefined);
    };
    apply();
    this.localeAppliers.push(apply);
  }

  private bindTitle(el: HTMLElement, key: I18nKey): void {
    const apply = (): void => {
      el.title = t(this.locale, key);
    };
    apply();
    this.localeAppliers.push(apply);
  }

  private bindPlaceholder(el: HTMLInputElement, key: I18nKey): void {
    const apply = (): void => {
      el.placeholder = t(this.locale, key);
    };
    apply();
    this.localeAppliers.push(apply);
  }

  private bindAriaLabel(el: HTMLElement, key: I18nKey): void {
    const apply = (): void => {
      el.setAttribute('aria-label', t(this.locale, key));
    };
    apply();
    this.localeAppliers.push(apply);
  }

  private syncCustomRangeVisibility(): void {
    const isCustom = this.timeSelect.value === 'custom';
    this.customRangeWrap.classList.toggle('hidden', !isCustom);
  }

  private dateInputToMs(input: HTMLInputElement, isAfter: boolean): number | undefined {
    // Local-midnight parsing: `<input type="date">.valueAsNumber` is UTC based
    // and shifts the range by the local UTC offset (8h in UTC+8).
    return localDateInputToMs(input.value, !isAfter);
  }

  private createChatRow(
    item: ChatItem,
    selected: boolean,
    selectable: boolean,
  ): HTMLLIElement {
    const li = document.createElement('li');
    li.className = selected ? 'gcc-item selected' : 'gcc-item';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'gcc-item-checkbox';
    checkbox.checked = selected;
    checkbox.disabled = !selectable;
    checkbox.title = selectable
      ? t(this.locale, 'item.selectableTitle')
      : t(this.locale, 'item.lockedTitle');
    checkbox.addEventListener('click', (event: MouseEvent) => {
      this.callbacks.onToggleSelect(item.chatId, event.shiftKey);
    });

    const body = document.createElement('div');
    body.className = 'gcc-item-body';

    const top = document.createElement('div');
    top.className = 'gcc-item-top';

    const link = document.createElement('a');
    link.className = 'gcc-item-title';
    link.textContent = item.title || t(this.locale, 'item.untitled');
    link.href = `${this.accountPath}/app/${encodeURIComponent(item.chatId.replace(/^c_/, ''))}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    top.appendChild(link);

    if (item.isPinned) {
      const pin = document.createElement('span');
      pin.className = 'gcc-pin-tag';
      pin.textContent = item.pinnedUncertain
        ? t(this.locale, 'item.pinnedUncertain')
        : t(this.locale, 'item.pinned');
      top.appendChild(pin);
    }

    const meta = document.createElement('div');
    meta.className = 'gcc-item-meta';
    meta.textContent = formatTimestamp(item.updatedAt, this.locale);

    body.append(top, meta);
    li.append(checkbox, body);
    return li;
  }

  private makeBtn(text: string, className: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private makeBtnKey(
    key: I18nKey,
    className: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    this.bindText(btn, key);
    btn.addEventListener('click', onClick);
    return btn;
  }
}

function formatTimestamp(ms: number, locale: Locale): string {
  if (!ms || !Number.isFinite(ms)) {
    return t(locale, 'time.unknown');
  }
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
