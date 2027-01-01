import type { RpcIdConfig } from '../shared/rpcConfig';
import type { ChatItem } from '../shared/types';

export interface PanelCallbacks {
  onReload: () => void;
  onStopTask: () => void;
  onClose: () => void;
  onResumeLoad: () => void;
  onSearchChange: (query: string) => void;
  onRegexToggle: (useRegex: boolean) => void;
  onProtectPinnedToggle: (protect: boolean) => void;
  onToggleSelect: (chatId: string, shiftKey: boolean) => void;
  onSelectAll: () => void;
  onInvertSelection: () => void;
  onClearSelection: () => void;
  onLoadMoreWindow: () => void;
  onExportOnly: () => void;
  onExportAndDelete: () => void;
  onDeleteSelected: () => void;
  onRetryFailed: () => void;
  onRefreshSidebar: () => void;
  onSaveRpcConfig: (cfg: Partial<RpcIdConfig>) => RpcIdConfig;
  onGetRpcConfig: () => RpcIdConfig;
}

export interface ConfirmModalOptions {
  title: string;
  description: string;
  items: ChatItem[];
  highRisk: boolean;
  confirmLabel: string;
  onConfirm: () => void;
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
  .gcc-title-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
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
  .gcc-input {
    flex: 1;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 6px 10px;
    font-size: 12px;
    color: #0f172a;
    outline: none;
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
  .gcc-sel-btns { display: flex; align-items: center; gap: 5px; }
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
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .gcc-footer-left { font-size: 12px; font-weight: 600; color: #0f172a; }
  .gcc-footer-actions { display: flex; align-items: center; gap: 6px; }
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
    max-width: 380px;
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
`;

export class ChatListPanel {
  private readonly host: HTMLDivElement;
  private readonly drawer: HTMLDivElement;
  private readonly countBadge: HTMLSpanElement;
  private readonly progressTrack: HTMLDivElement;
  private readonly statusText: HTMLSpanElement;
  private readonly reloadBtn: HTMLButtonElement;
  private readonly stopBtn: HTMLButtonElement;
  private readonly resumeBtn: HTMLButtonElement;
  private readonly searchInput: HTMLInputElement;
  private readonly regexCheckbox: HTMLInputElement;
  private readonly protectPinnedCheckbox: HTMLInputElement;
  private readonly errorBox: HTMLDivElement;
  private readonly syncBanner: HTMLDivElement;
  private readonly syncText: HTMLSpanElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly listEl: HTMLUListElement;
  private readonly selectedCountEl: HTMLSpanElement;
  private readonly exportBtn: HTMLButtonElement;
  private readonly exportDeleteBtn: HTMLButtonElement;
  private readonly deleteBtn: HTMLButtonElement;
  private readonly modalBackdrop: HTMLDivElement;
  private readonly modalBox: HTMLDivElement;
  private readonly callbacks: PanelCallbacks;

  private visible = false;
  private modalOpen = false;
  private accountPath = '';
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  constructor(callbacks: PanelCallbacks) {
    this.callbacks = callbacks;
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
    this.drawer.setAttribute('aria-label', 'Gemini 对话清理助手');

    // Header
    const header = document.createElement('div');
    header.className = 'gcc-header';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'gcc-title-wrap';
    const titleEl = document.createElement('h2');
    titleEl.className = 'gcc-title';
    titleEl.textContent = 'Gemini 对话清理助手';
    this.countBadge = document.createElement('span');
    this.countBadge.className = 'gcc-badge';
    this.countBadge.textContent = '0 条';
    titleWrap.append(titleEl, this.countBadge);

    const actions = document.createElement('div');
    actions.className = 'gcc-actions';

    this.reloadBtn = this.makeBtn('重新加载', 'gcc-btn', () => callbacks.onReload());
    this.stopBtn = this.makeBtn('停止', 'gcc-btn gcc-btn-danger-soft', () => callbacks.onStopTask());
    this.stopBtn.style.display = 'none';

    const settingsBtn = this.makeBtn('⚙', 'gcc-btn', () => this.openSettingsModal());
    settingsBtn.title = 'RPC ID 热覆盖设置';

    const closeBtn = this.makeBtn('×', 'gcc-btn gcc-btn-close', () => callbacks.onClose());
    closeBtn.title = '关闭面板 (Esc)';

    actions.append(this.reloadBtn, this.stopBtn, settingsBtn, closeBtn);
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
    this.searchInput.placeholder = '按标题关键词搜索（150ms 防抖，支持 Shift 连选）...';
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
    regexLabel.append(this.regexCheckbox, document.createTextNode('正则'));
    searchRow.append(this.searchInput, regexLabel);

    const selRow = document.createElement('div');
    selRow.className = 'gcc-sel-row';

    const selBtns = document.createElement('div');
    selBtns.className = 'gcc-sel-btns';
    selBtns.append(
      this.makeBtn('全选', 'gcc-btn', () => callbacks.onSelectAll()),
      this.makeBtn('反选', 'gcc-btn', () => callbacks.onInvertSelection()),
      this.makeBtn('清空', 'gcc-btn', () => callbacks.onClearSelection()),
    );

    const pinLabel = document.createElement('label');
    pinLabel.className = 'gcc-check-label';
    this.protectPinnedCheckbox = document.createElement('input');
    this.protectPinnedCheckbox.type = 'checkbox';
    this.protectPinnedCheckbox.checked = true;
    this.protectPinnedCheckbox.addEventListener('change', () =>
      callbacks.onProtectPinnedToggle(this.protectPinnedCheckbox.checked),
    );
    pinLabel.append(this.protectPinnedCheckbox, document.createTextNode('保护置顶'));

    selRow.append(selBtns, pinLabel);
    toolbar.append(searchRow, selRow);

    // Status bar
    const statusBar = document.createElement('div');
    statusBar.className = 'gcc-status-bar';
    this.statusText = document.createElement('span');
    this.statusText.textContent = '等待加载全量历史对话...';
    this.retryBtn = this.makeBtn('重试失败项', 'gcc-btn gcc-btn-danger-soft', () =>
      callbacks.onRetryFailed(),
    );
    this.retryBtn.style.display = 'none';

    this.resumeBtn = this.makeBtn('继续加载', 'gcc-btn gcc-btn-primary', () =>
      callbacks.onResumeLoad(),
    );
    this.resumeBtn.style.display = 'none';

    const statusActions = document.createElement('div');
    statusActions.className = 'gcc-sel-btns';
    statusActions.append(this.retryBtn, this.resumeBtn);
    statusBar.append(this.statusText, statusActions);

    // Error & Sync banners
    this.errorBox = document.createElement('div');
    this.errorBox.className = 'gcc-banner gcc-error hidden';

    this.syncBanner = document.createElement('div');
    this.syncBanner.className = 'gcc-banner gcc-sync hidden';
    this.syncText = document.createElement('span');
    const syncRefreshBtn = this.makeBtn('一键刷新同步侧栏', 'gcc-btn', () =>
      callbacks.onRefreshSidebar(),
    );
    this.syncBanner.append(this.syncText, syncRefreshBtn);

    // Chat list
    this.listEl = document.createElement('ul');
    this.listEl.className = 'gcc-list';

    // Action Footer
    const footer = document.createElement('div');
    footer.className = 'gcc-footer';
    this.selectedCountEl = document.createElement('span');
    this.selectedCountEl.className = 'gcc-footer-left';
    this.selectedCountEl.textContent = '已选 0 条';

    const footerActions = document.createElement('div');
    footerActions.className = 'gcc-footer-actions';
    this.exportBtn = this.makeBtn('导出 MD', 'gcc-btn', () => callbacks.onExportOnly());
    this.exportDeleteBtn = this.makeBtn('导出并删除', 'gcc-btn gcc-btn-primary', () =>
      callbacks.onExportAndDelete(),
    );
    this.deleteBtn = this.makeBtn('批量删除', 'gcc-btn gcc-btn-danger', () =>
      callbacks.onDeleteSelected(),
    );
    footerActions.append(this.exportBtn, this.exportDeleteBtn, this.deleteBtn);
    footer.append(this.selectedCountEl, footerActions);

    // Modal overlay
    this.modalBackdrop = document.createElement('div');
    this.modalBackdrop.className = 'gcc-modal-backdrop hidden';
    this.modalBox = document.createElement('div');
    this.modalBox.className = 'gcc-modal';
    this.modalBackdrop.appendChild(this.modalBox);

    this.drawer.append(
      header,
      this.progressTrack,
      toolbar,
      statusBar,
      this.errorBox,
      this.syncBanner,
      this.listEl,
      footer,
      this.modalBackdrop,
    );
    shadow.appendChild(this.drawer);
    document.documentElement.appendChild(this.host);
    this.updateSelectionSummary(0, false);
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public isModalOpen(): boolean {
    return this.modalOpen;
  }

  public show(): void {
    this.visible = true;
    this.drawer.classList.remove('hidden');
  }

  public hide(): void {
    this.closeModal();
    this.visible = false;
    this.drawer.classList.add('hidden');
  }

  public setAccountPath(accountPath: string): void {
    this.accountPath = accountPath;
  }

  public setBusy(busy: boolean, message: string): void {
    this.reloadBtn.disabled = busy;
    this.stopBtn.style.display = busy ? 'inline-block' : 'none';
    this.progressTrack.classList.toggle('active', busy);
    this.statusText.textContent = message;
  }

  public setError(message: string | null): void {
    if (!message) {
      this.errorBox.textContent = '';
      this.errorBox.classList.add('hidden');
      return;
    }
    this.errorBox.textContent = message;
    this.errorBox.classList.remove('hidden');
  }

  public setSyncBanner(message: string | null): void {
    if (!message) {
      this.syncText.textContent = '';
      this.syncBanner.classList.add('hidden');
      return;
    }
    this.syncText.textContent = message;
    this.syncBanner.classList.remove('hidden');
  }

  public setRetryFailedCount(count: number): void {
    if (count > 0) {
      this.retryBtn.textContent = `重试失败项 (${count})`;
      this.retryBtn.style.display = 'inline-block';
    } else {
      this.retryBtn.style.display = 'none';
    }
  }

  public setResumeLoad(visible: boolean): void {
    this.resumeBtn.style.display = visible ? 'inline-block' : 'none';
  }

  public updateSelectionSummary(selectedCount: number, busy: boolean): void {
    this.selectedCountEl.textContent = `已选 ${selectedCount} 条`;
    const disabled = busy || selectedCount === 0;
    this.exportBtn.disabled = disabled;
    this.exportDeleteBtn.disabled = disabled;
    this.deleteBtn.disabled = disabled;
  }

  public renderWindow(params: {
    items: ChatItem[];
    totalCount: number;
    visibleCount: number;
    hasMore: boolean;
    isSelected: (chatId: string) => boolean;
    isSelectable: (item: ChatItem) => boolean;
  }): void {
    this.countBadge.textContent =
      params.visibleCount === params.totalCount
        ? `${params.totalCount} 条`
        : `${params.visibleCount} / ${params.totalCount} 条`;

    this.listEl.textContent = '';

    if (params.items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'gcc-empty';
      empty.textContent =
        params.totalCount === 0 ? '当前未加载到对话记录。' : '没有匹配当前筛选条件的对话。';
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
        this.makeBtn(`展开更多（剩余 ${remaining} 条）`, 'gcc-btn', () =>
          this.callbacks.onLoadMoreWindow(),
        ),
      );
      fragment.appendChild(moreLi);
    }

    this.listEl.appendChild(fragment);
  }

  public openConfirmModal(opts: ConfirmModalOptions): void {
    this.closeModal();
    this.modalOpen = true;
    this.modalBox.textContent = '';

    const heading = document.createElement('h3');
    heading.textContent = opts.title;

    const desc = document.createElement('p');
    desc.textContent = opts.description;

    const preview = document.createElement('ol');
    preview.className = 'gcc-preview-list';
    const previewItems = opts.items.slice(0, 8);
    for (const item of previewItems) {
      const li = document.createElement('li');
      li.textContent = item.isPinned ? `[已置顶] ${item.title}` : item.title;
      preview.appendChild(li);
    }
    if (opts.items.length > 8) {
      const more = document.createElement('li');
      more.textContent = `……以及其余 ${opts.items.length - 8} 条对话`;
      preview.appendChild(more);
    }

    const actions = document.createElement('div');
    actions.className = 'gcc-modal-actions';
    const cancelBtn = this.makeBtn('取消 (Esc)', 'gcc-btn', () => this.closeModal());
    const confirmBtn = this.makeBtn(opts.confirmLabel, 'gcc-btn gcc-btn-danger', () => {
      this.closeModal();
      opts.onConfirm();
    });

    this.modalBox.append(heading, desc, preview);

    if (opts.highRisk) {
      const guardBox = document.createElement('div');
      guardBox.className = 'gcc-field';
      const guardHint = document.createElement('p');
      guardHint.textContent = `高危操作保护（>=20 条或含置顶）：请等待 3 秒冷却，或直接输入待删数量 ${opts.items.length} 解锁。`;

      const countInput = document.createElement('input');
      countInput.type = 'text';
      countInput.className = 'gcc-input';
      countInput.placeholder = `输入 ${opts.items.length} 立即解锁`;

      let remainingSec = 3;
      confirmBtn.disabled = true;
      confirmBtn.textContent = `${opts.confirmLabel} (${remainingSec}s)`;

      const unlock = (): void => {
        if (this.cooldownTimer) {
          clearInterval(this.cooldownTimer);
          this.cooldownTimer = null;
        }
        confirmBtn.disabled = false;
        confirmBtn.textContent = opts.confirmLabel;
      };

      countInput.addEventListener('input', () => {
        if (countInput.value.trim() === String(opts.items.length)) {
          unlock();
        }
      });

      this.cooldownTimer = setInterval(() => {
        remainingSec -= 1;
        if (remainingSec <= 0) {
          unlock();
        } else {
          confirmBtn.textContent = `${opts.confirmLabel} (${remainingSec}s)`;
        }
      }, 1000);

      guardBox.append(guardHint, countInput);
      this.modalBox.appendChild(guardBox);
    }

    actions.append(cancelBtn, confirmBtn);
    this.modalBox.appendChild(actions);
    this.modalBackdrop.classList.remove('hidden');
  }

  public openSettingsModal(): void {
    this.closeModal();
    this.modalOpen = true;
    this.modalBox.textContent = '';

    const cfg = this.callbacks.onGetRpcConfig();
    const heading = document.createElement('h3');
    heading.textContent = 'RPC ID 热覆盖设置';
    const desc = document.createElement('p');
    desc.textContent =
      '若未来 Google 变更 batchexecute 接口 ID，可在此热覆盖（严格校验 5–8 位字母数字，留空恢复默认）。';

    const listInput = this.makeField('对话列表 (默认 MaZiqc)', cfg.listChats);
    const readInput = this.makeField('读取对话 (默认 hNvQHb)', cfg.readChat);
    const delInput = this.makeField('删除对话 (默认 GzXR5e)', cfg.deleteChat);

    const actions = document.createElement('div');
    actions.className = 'gcc-modal-actions';
    const cancelBtn = this.makeBtn('取消', 'gcc-btn', () => this.closeModal());
    const resetBtn = this.makeBtn('恢复默认', 'gcc-btn', () => {
      this.callbacks.onSaveRpcConfig({});
      this.closeModal();
    });
    const saveBtn = this.makeBtn('保存', 'gcc-btn gcc-btn-primary', () => {
      this.callbacks.onSaveRpcConfig({
        listChats: listInput.input.value.trim(),
        readChat: readInput.input.value.trim(),
        deleteChat: delInput.input.value.trim(),
      });
      this.closeModal();
    });

    actions.append(cancelBtn, resetBtn, saveBtn);
    this.modalBox.append(heading, desc, listInput.wrap, readInput.wrap, delInput.wrap, actions);
    this.modalBackdrop.classList.remove('hidden');
  }

  public closeModal(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
    this.modalOpen = false;
    this.modalBackdrop.classList.add('hidden');
    this.modalBox.textContent = '';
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
    checkbox.title = selectable ? '勾选对话（按住 Shift 可区间连选）' : '置顶对话已锁定保护';
    checkbox.addEventListener('click', (event: MouseEvent) => {
      this.callbacks.onToggleSelect(item.chatId, event.shiftKey);
    });

    const body = document.createElement('div');
    body.className = 'gcc-item-body';

    const top = document.createElement('div');
    top.className = 'gcc-item-top';

    const link = document.createElement('a');
    link.className = 'gcc-item-title';
    link.textContent = item.title;
    link.href = `${this.accountPath}/app/${encodeURIComponent(item.chatId.replace(/^c_/, ''))}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    top.appendChild(link);

    if (item.isPinned) {
      const pin = document.createElement('span');
      pin.className = 'gcc-pin-tag';
      pin.textContent = item.pinnedUncertain ? '置顶保护(异常格式)' : '已置顶';
      top.appendChild(pin);
    }

    const meta = document.createElement('div');
    meta.className = 'gcc-item-meta';
    meta.textContent = formatTimestamp(item.updatedAt);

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

  private makeField(
    labelText: string,
    initialValue: string,
  ): { wrap: HTMLLabelElement; input: HTMLInputElement } {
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
}

function formatTimestamp(ms: number): string {
  if (!ms || !Number.isFinite(ms)) {
    return '时间未知';
  }
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
