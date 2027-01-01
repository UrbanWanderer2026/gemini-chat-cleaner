import type { ChatItem } from '../shared/types';

export interface PanelCallbacks {
  onReload: () => void;
  onStopLoading: () => void;
  onClose: () => void;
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
    width: 420px;
    max-width: calc(100vw - 32px);
    background: #ffffff;
    color: #1f2937;
    border: 1px solid #e5e7eb;
    border-radius: 14px;
    box-shadow: 0 18px 40px rgba(15, 23, 42, 0.18);
    display: flex;
    flex-direction: column;
    z-index: 2147483647;
    overflow: hidden;
  }
  .gcc-drawer.hidden {
    display: none;
  }
  .gcc-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    border-bottom: 1px solid #e5e7eb;
    background: #f8fafc;
  }
  .gcc-title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .gcc-title {
    font-size: 15px;
    font-weight: 600;
    color: #0f172a;
    margin: 0;
    white-space: nowrap;
  }
  .gcc-badge {
    font-size: 12px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 999px;
    background: #e0f2fe;
    color: #0369a1;
  }
  .gcc-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .gcc-btn {
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    border-radius: 8px;
    padding: 5px 10px;
    font-size: 12px;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .gcc-btn:hover {
    background: #f1f5f9;
  }
  .gcc-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .gcc-btn-danger {
    border-color: #fca5a5;
    background: #fef2f2;
    color: #b91c1c;
  }
  .gcc-btn-danger:hover {
    background: #fee2e2;
  }
  .gcc-btn-close {
    width: 28px;
    height: 28px;
    padding: 0;
    font-size: 16px;
    line-height: 1;
  }
  .gcc-progress-track {
    height: 3px;
    width: 100%;
    background: #e2e8f0;
    overflow: hidden;
    display: none;
  }
  .gcc-progress-track.active {
    display: block;
  }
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
  .gcc-status-bar {
    padding: 10px 16px;
    font-size: 12px;
    color: #475569;
    background: #ffffff;
    border-bottom: 1px solid #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .gcc-error {
    margin: 10px 16px 0;
    padding: 10px 12px;
    border-radius: 8px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    font-size: 12px;
    line-height: 1.5;
  }
  .gcc-error.hidden {
    display: none;
  }
  .gcc-list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 12px 16px;
    margin: 0;
    list-style: none;
  }
  .gcc-empty {
    padding: 36px 16px;
    text-align: center;
    color: #64748b;
    font-size: 13px;
  }
  .gcc-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border: 1px solid #f1f5f9;
    border-radius: 10px;
    margin-bottom: 8px;
    background: #ffffff;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .gcc-item:hover {
    border-color: #cbd5e1;
    background: #f8fafc;
  }
  .gcc-item-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }
  .gcc-item-title {
    font-size: 13px;
    font-weight: 500;
    color: #0f172a;
    text-decoration: none;
    line-height: 1.4;
    word-break: break-word;
  }
  .gcc-item-title:hover {
    color: #1d4ed8;
    text-decoration: underline;
  }
  .gcc-pin-tag {
    flex-shrink: 0;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 6px;
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fde68a;
  }
  .gcc-item-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: #64748b;
  }
`;

export class ChatListPanel {
  private readonly host: HTMLDivElement;
  private readonly drawer: HTMLDivElement;
  private readonly countBadge: HTMLSpanElement;
  private readonly progressTrack: HTMLDivElement;
  private readonly statusText: HTMLSpanElement;
  private readonly reloadBtn: HTMLButtonElement;
  private readonly stopBtn: HTMLButtonElement;
  private readonly errorBox: HTMLDivElement;
  private readonly listEl: HTMLUListElement;
  private visible = false;
  private accountPath = '';

  constructor(callbacks: PanelCallbacks) {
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

    this.reloadBtn = document.createElement('button');
    this.reloadBtn.type = 'button';
    this.reloadBtn.className = 'gcc-btn';
    this.reloadBtn.textContent = '重新加载';
    this.reloadBtn.addEventListener('click', () => callbacks.onReload());

    this.stopBtn = document.createElement('button');
    this.stopBtn.type = 'button';
    this.stopBtn.className = 'gcc-btn gcc-btn-danger';
    this.stopBtn.textContent = '停止加载';
    this.stopBtn.style.display = 'none';
    this.stopBtn.addEventListener('click', () => callbacks.onStopLoading());

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'gcc-btn gcc-btn-close';
    closeBtn.textContent = '×';
    closeBtn.title = '关闭面板';
    closeBtn.addEventListener('click', () => callbacks.onClose());

    actions.append(this.reloadBtn, this.stopBtn, closeBtn);
    header.append(titleWrap, actions);

    this.progressTrack = document.createElement('div');
    this.progressTrack.className = 'gcc-progress-track';
    this.progressTrack.setAttribute('role', 'progressbar');
    this.progressTrack.setAttribute('aria-label', '正在加载对话列表');
    const progressBar = document.createElement('div');
    progressBar.className = 'gcc-progress-bar';
    this.progressTrack.appendChild(progressBar);

    const statusBar = document.createElement('div');
    statusBar.className = 'gcc-status-bar';
    this.statusText = document.createElement('span');
    this.statusText.textContent = '等待加载全量历史对话...';
    statusBar.appendChild(this.statusText);

    this.errorBox = document.createElement('div');
    this.errorBox.className = 'gcc-error hidden';

    this.listEl = document.createElement('ul');
    this.listEl.className = 'gcc-list';

    this.drawer.append(header, this.progressTrack, statusBar, this.errorBox, this.listEl);
    shadow.appendChild(this.drawer);
    document.documentElement.appendChild(this.host);
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public show(): void {
    this.visible = true;
    this.drawer.classList.remove('hidden');
  }

  public hide(): void {
    this.visible = false;
    this.drawer.classList.add('hidden');
  }

  public setAccountPath(accountPath: string): void {
    this.accountPath = accountPath;
  }

  public setLoading(loading: boolean, message: string): void {
    this.reloadBtn.disabled = loading;
    this.stopBtn.style.display = loading ? 'inline-block' : 'none';
    this.progressTrack.classList.toggle('active', loading);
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

  public renderItems(items: ChatItem[]): void {
    this.countBadge.textContent = `${items.length} 条`;
    this.listEl.textContent = '';

    if (items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'gcc-empty';
      empty.textContent = '当前未加载到对话记录。';
      this.listEl.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of items) {
      fragment.appendChild(this.createChatRow(item));
    }
    this.listEl.appendChild(fragment);
  }

  private createChatRow(item: ChatItem): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'gcc-item';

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

    const timeSpan = document.createElement('span');
    timeSpan.textContent = formatTimestamp(item.updatedAt);

    meta.appendChild(timeSpan);
    li.append(top, meta);
    return li;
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
