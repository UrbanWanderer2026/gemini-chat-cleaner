import { callGeminiRpc, ensureMainWorldReady } from '../bridge/client';
import {
  exportChatsToZip,
  LARGE_EXPORT_WARNING_THRESHOLD,
  runExportAndDelete,
  triggerZipDownload,
} from '../exporter/exportAndDelete';
import { isHighRiskDeleteBatch, runDeleteQueue } from '../protocol/deleteChat';
import { fetchAllChats } from '../protocol/listChats';
import { FilterSelectionStore } from '../selection/filterStore';
import { isTogglePanelMessage } from '../shared/bridgeGuards';
import { loadUserPrefs, saveUserPrefs, type Locale } from '../shared/prefs';
import {
  loadRpcConfigFromStorage,
  saveRpcConfigToStorage,
  type RpcIdConfig,
} from '../shared/rpcConfig';
import { RpcError, type ChatItem } from '../shared/types';
import { detectInitialLocale, t } from '../ui/i18n';
import { ChatListPanel } from '../ui/panel';

const WINDOW_STEP = 60;

const store = new FilterSelectionStore();
let panel: ChatListPanel | null = null;
let activeAbortController: AbortController | null = null;
let hasLoadedOnce = false;
let windowLimit = WINDOW_STEP;
let lastFailedDeleteItems: ChatItem[] = [];
let resumeCursor: string | null = null;

// Locale + prefs state (persisted under gcc_v2_ namespace with try/catch).
const safeStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore private-mode / quota errors gracefully.
    }
  },
};

let savedLocale: Locale | undefined = loadUserPrefs(safeStorage).locale;
let interfaceLocale: string | undefined;
let currentLocale: Locale = savedLocale ?? detectInitialLocale(undefined, navigator.language);

function getEffectiveLocale(): Locale {
  return savedLocale ?? detectInitialLocale(interfaceLocale, navigator.language);
}

function applyLocale(next: Locale): void {
  if (currentLocale === next) {
    return;
  }
  currentLocale = next;
  panel?.setLocale(currentLocale);
}

function isContextInvalidatedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('Extension context invalidated');
}

function getRpcConfig(): RpcIdConfig {
  return loadRpcConfigFromStorage(safeStorage);
}

function getShowFloatingButton(): boolean {
  return loadUserPrefs(safeStorage).showFloatingButton;
}

function renderListView(): void {
  const ui = getOrCreatePanel();
  const win = store.getWindowSlice(0, windowLimit);
  ui.renderWindow({
    items: win.items,
    totalCount: store.getAllItems().length,
    visibleCount: win.total,
    hasMore: win.hasMore,
    isSelected: (id) => store.isSelected(id),
    isSelectable: (item) => store.isSelectable(item),
  });
  ui.updateSelectionSummary(store.getSelectedCount(), activeAbortController !== null);
  const regexErr = store.getRegexError();
  if (regexErr) {
    ui.setError(t(currentLocale, 'err.regex', { message: regexErr }));
  }
}

function getOrCreatePanel(): ChatListPanel {
  if (panel) {
    return panel;
  }

  panel = new ChatListPanel(
    {
      onReload: () => {
        void startLoadingChats(false);
      },
      onStopTask: () => {
        activeAbortController?.abort();
      },
      onClose: () => {
        activeAbortController?.abort();
        panel?.hide();
      },
      onResumeLoad: () => {
        void startLoadingChats(true);
      },
      onTogglePanel: () => {
        handleTogglePanel();
      },
      onSearchChange: (query) => {
        windowLimit = WINDOW_STEP;
        store.setQuery(query);
        if (!store.getRegexError()) {
          panel?.setError(null);
        }
        renderListView();
      },
      onRegexToggle: (useRegex) => {
        windowLimit = WINDOW_STEP;
        store.setUseRegex(useRegex);
        if (!store.getRegexError()) {
          panel?.setError(null);
        }
        renderListView();
      },
      onProtectPinnedToggle: (protect) => {
        store.setProtectPinned(protect);
        renderListView();
      },
      onToggleSelect: (chatId, shiftKey) => {
        store.selectWithShift(chatId, shiftKey);
        renderListView();
      },
      onSelectAll: () => {
        store.selectAllVisible();
        renderListView();
      },
      onInvertSelection: () => {
        store.invertVisibleSelection();
        renderListView();
      },
      onClearSelection: () => {
        store.clearSelection();
        renderListView();
      },
      onLoadMoreWindow: () => {
        windowLimit += WINDOW_STEP;
        renderListView();
      },
      onExportOnly: () => {
        const selected = store.getSelectedItems();
        if (selected.length === 0) {
          return;
        }
        if (selected.length > LARGE_EXPORT_WARNING_THRESHOLD) {
          panel?.openConfirmModal({
            title: t(currentLocale, 'confirm.exportTitle', { count: selected.length }),
            description: t(currentLocale, 'confirm.exportDesc', {
              threshold: LARGE_EXPORT_WARNING_THRESHOLD,
            }),
            items: selected,
            highRisk: false,
            confirmLabel: t(currentLocale, 'confirm.exportConfirm'),
            onConfirm: () => {
              void startExportOnly(selected);
            },
          });
        } else {
          void startExportOnly(selected);
        }
      },
      onExportAndDelete: () => {
        const selected = store.getSelectedItems();
        if (selected.length === 0) {
          return;
        }
        const highRisk = isHighRiskDeleteBatch(selected);
        panel?.openConfirmModal({
          title: t(currentLocale, 'confirm.exportDeleteTitle', { count: selected.length }),
          description: t(currentLocale, 'confirm.exportDeleteDesc'),
          items: selected,
          highRisk,
          confirmLabel: t(currentLocale, 'confirm.exportDeleteConfirm'),
          onConfirm: () => {
            void startExportAndDelete(selected);
          },
        });
      },
      onDeleteSelected: () => {
        const selected = store.getSelectedItems();
        if (selected.length === 0) {
          return;
        }
        panel?.openConfirmModal({
          title: t(currentLocale, 'confirm.deleteTitle', { count: selected.length }),
          description: t(currentLocale, 'confirm.deleteDesc'),
          items: selected,
          highRisk: isHighRiskDeleteBatch(selected),
          confirmLabel: t(currentLocale, 'confirm.deleteConfirm'),
          onConfirm: () => {
            void startDeleteBatch(selected);
          },
        });
      },
      onRetryFailed: () => {
        if (lastFailedDeleteItems.length === 0) {
          return;
        }
        const retryBatch = lastFailedDeleteItems.slice();
        void startDeleteBatch(retryBatch);
      },
      onRefreshSidebar: () => {
        window.location.reload();
      },
      onSaveLocale: (locale) => {
        savedLocale = locale;
        const prefs = loadUserPrefs(safeStorage);
        saveUserPrefs(safeStorage, { ...prefs, locale });
        applyLocale(getEffectiveLocale());
      },
      onToggleFloatingButton: (show) => {
        const prefs = loadUserPrefs(safeStorage);
        saveUserPrefs(safeStorage, { ...prefs, showFloatingButton: show });
        if (panel && !panel.isVisible()) {
          panel.setFloatingButtonVisible(show);
        }
      },
      onSaveRpcConfig: (overrides) => saveRpcConfigToStorage(safeStorage, overrides),
      onGetRpcConfig: () => getRpcConfig(),
      onGetShowFloatingButton: () => getShowFloatingButton(),
      onGetSavedLocale: () => savedLocale,
    },
    currentLocale,
  );

  panel.setFloatingButtonVisible(getShowFloatingButton());
  return panel;
}

async function startLoadingChats(resume = false): Promise<void> {
  const ui = getOrCreatePanel();
  activeAbortController?.abort();
  const controller = new AbortController();
  activeAbortController = controller;
  const isStale = (): boolean => activeAbortController !== controller;

  const baseItems: ChatItem[] = resume ? store.getAllItems() : [];
  const startCursor: string | null = resume ? resumeCursor : null;

  if (!resume) {
    windowLimit = WINDOW_STEP;
    store.setItems([]);
    resumeCursor = null;
  }

  ui.setError(null);
  ui.setSyncBanner(null);
  ui.setRetryFailedCount(0);
  ui.setResumeLoad(false);
  renderListView();
  ui.setBusy(true, t(currentLocale, 'status.connecting'));

  try {
    const handshake = await ensureMainWorldReady();
    if (isStale() || controller.signal.aborted) {
      return;
    }

    interfaceLocale = handshake.hl;
    applyLocale(getEffectiveLocale());
    ui.setAccountPath(handshake.accountPath);

    if (!handshake.hasCredentials) {
      throw new RpcError(
        'MISSING_CREDENTIALS',
        t(currentLocale, 'err.credentials'),
      );
    }

    ui.setBusy(true, t(currentLocale, 'status.fetching'));
    const cfg = getRpcConfig();
    let accumulated: ChatItem[] = baseItems.slice();

    const result = await fetchAllChats(callGeminiRpc, {
      rpcId: cfg.listChats,
      pageSize: 50,
      minDelayMs: 150,
      maxDelayMs: 250,
      signal: controller.signal,
      startCursor,
      existingIds: baseItems.map((c) => c.chatId),
      onProgress: (loadedCount, pageCount, batch) => {
        if (isStale() || controller.signal.aborted) {
          return;
        }
        if (batch.length > 0) {
          accumulated = accumulated.concat(batch);
          store.setItems(accumulated);
          renderListView();
        }
        ui.setBusy(true, t(currentLocale, 'status.loading', { loaded: loadedCount, page: pageCount }));
      },
    });

    if (isStale()) {
      return;
    }

    const finalItems = baseItems.concat(result.items);
    store.setItems(finalItems);
    resumeCursor = result.nextCursor;

    if (result.loadEndReason === 'error') {
      handleError(ui, result.error);
      ui.setBusy(false, t(currentLocale, 'status.loadError'));
      ui.setResumeLoad(false);
      return;
    }

    if (result.loadEndReason === 'exhausted') {
      hasLoadedOnce = true;
      ui.setBusy(false, t(currentLocale, 'status.loadedAll', { count: finalItems.length }));
      ui.setResumeLoad(false);
    } else if (result.loadEndReason === 'max_pages_reached') {
      hasLoadedOnce = true;
      ui.setBusy(false, t(currentLocale, 'status.maxPages', { count: finalItems.length }));
      ui.setResumeLoad(result.nextCursor !== null);
    } else if (result.loadEndReason === 'cursor_loop') {
      hasLoadedOnce = true;
      ui.setBusy(false, t(currentLocale, 'status.cursorLoop', { count: finalItems.length }));
      ui.setResumeLoad(false);
    } else {
      // aborted
      ui.setBusy(false, t(currentLocale, 'status.abortedLoad', { count: finalItems.length }));
      ui.setResumeLoad(result.nextCursor !== null);
    }
  } catch (err) {
    if (isStale()) {
      return;
    }
    handleError(ui, err);
    ui.setBusy(false, t(currentLocale, 'status.loadInterrupted'));
    ui.setResumeLoad(false);
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
      renderListView();
    }
  }
}

async function startDeleteBatch(items: ChatItem[]): Promise<void> {
  const ui = getOrCreatePanel();
  activeAbortController?.abort();
  const controller = new AbortController();
  activeAbortController = controller;
  const isStale = (): boolean => activeAbortController !== controller;

  lastFailedDeleteItems = [];
  ui.setError(null);
  ui.setRetryFailedCount(0);
  ui.setBusy(true, `准备限流删除 ${items.length} 条对话（按 Esc 可随时中止）...`);
  ui.updateSelectionSummary(store.getSelectedCount(), true);

  try {
    const cfg = getRpcConfig();
    const res = await runDeleteQueue(items, callGeminiRpc, {
      rpcId: cfg.deleteChat,
      minDelayMs: 300,
      maxDelayMs: 600,
      signal: controller.signal,
      onProgress: (p) => {
        if (!isStale()) {
          ui.setBusy(
            true,
            `正在删除：成功 ${p.completed} / 失败 ${p.failed} / 共 ${p.total}（按 Esc 中止）`,
          );
        }
      },
    });

    if (isStale()) {
      return;
    }

    applyDeleteOutcome(ui, res.succeeded.map((s) => s.item), res.failed, res.aborted);
  } catch (err) {
    if (!isStale()) {
      handleError(ui, err);
      ui.setBusy(false, '删除中断');
    }
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
      renderListView();
    }
  }
}

async function startExportOnly(items: ChatItem[]): Promise<void> {
  const ui = getOrCreatePanel();
  activeAbortController?.abort();
  const controller = new AbortController();
  activeAbortController = controller;
  const isStale = (): boolean => activeAbortController !== controller;

  ui.setError(null);
  ui.setBusy(true, `正在限流导出 ${items.length} 条对话为 Markdown ZIP（按 Esc 中止）...`);
  ui.updateSelectionSummary(store.getSelectedCount(), true);

  try {
    const cfg = getRpcConfig();
    const res = await exportChatsToZip(items, callGeminiRpc, {
      readRpcId: cfg.readChat,
      minDelayMs: 200,
      maxDelayMs: 400,
      signal: controller.signal,
      onProgress: (p) => {
        if (!isStale()) {
          ui.setBusy(
            true,
            `正在导出：已完成 ${p.completed} / 失败 ${p.failed} / 共 ${p.total}（按 Esc 中止）`,
          );
        }
      },
    });

    if (isStale()) {
      return;
    }

    if (res.fileCount > 0) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      triggerZipDownload(res.zipBytes, `gemini-chats-backup-${stamp}.zip`);
    }

    if (res.aborted) {
      ui.setBusy(false, `导出已中止（已打包 ${res.fileCount} 条）`);
    } else if (res.failed.length > 0) {
      ui.setError(`有 ${res.failed.length} 条对话导出失败，其余 ${res.fileCount} 条已打包下载。`);
      ui.setBusy(false, `导出部分完成：成功 ${res.fileCount} / 失败 ${res.failed.length}`);
    } else {
      ui.setBusy(false, `导出完成：共 ${res.fileCount} 条 Markdown 已打包下载`);
    }
  } catch (err) {
    if (!isStale()) {
      handleError(ui, err);
      ui.setBusy(false, '导出中断');
    }
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
      renderListView();
    }
  }
}

async function startExportAndDelete(items: ChatItem[]): Promise<void> {
  const ui = getOrCreatePanel();
  activeAbortController?.abort();
  const controller = new AbortController();
  activeAbortController = controller;
  const isStale = (): boolean => activeAbortController !== controller;

  lastFailedDeleteItems = [];
  ui.setError(null);
  ui.setRetryFailedCount(0);
  ui.setBusy(true, `阶段 1/2：正在导出 ${items.length} 条对话（失败将自动阻断删除）...`);
  ui.updateSelectionSummary(store.getSelectedCount(), true);

  try {
    const cfg = getRpcConfig();
    const res = await runExportAndDelete(items, callGeminiRpc, {
      readRpcId: cfg.readChat,
      deleteRpcId: cfg.deleteChat,
      exportMinDelayMs: 200,
      exportMaxDelayMs: 400,
      deleteMinDelayMs: 300,
      deleteMaxDelayMs: 600,
      signal: controller.signal,
      onExportProgress: (p) => {
        if (!isStale()) {
          ui.setBusy(true, `阶段 1/2 导出中：${p.completed}/${p.total}（失败 ${p.failed}）`);
        }
      },
      onZipReady: (zipBytes, filename) => {
        triggerZipDownload(zipBytes, filename);
      },
      onDeleteProgress: (p) => {
        if (!isStale()) {
          ui.setBusy(true, `阶段 2/2 删除中：成功 ${p.completed}/${p.total}（失败 ${p.failed}）`);
        }
      },
    });

    if (isStale()) {
      return;
    }

    if (res.blockedDeletionDueToExportFailure) {
      ui.setError(
        res.exportResult.aborted
          ? '导出阶段已被用户中止，已自动阻断删除操作（零条对话被删）。'
          : `导出阶段有 ${res.exportResult.failed.length} 条失败，已自动阻断删除操作以防数据丢失。`,
      );
      ui.setBusy(false, '已阻断删除（导出未全部成功）');
      return;
    }

    if (res.deleteResult) {
      applyDeleteOutcome(
        ui,
        res.deleteResult.succeeded.map((s) => s.item),
        res.deleteResult.failed,
        res.deleteResult.aborted,
      );
    }
  } catch (err) {
    if (!isStale()) {
      handleError(ui, err);
      ui.setBusy(false, '导出并删除中断');
    }
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
      renderListView();
    }
  }
}

function applyDeleteOutcome(
  ui: ChatListPanel,
  succeededItems: ChatItem[],
  failedEntries: Array<{ item: ChatItem; error: Error }>,
  aborted: boolean,
): void {
  const deletedIds = new Set(succeededItems.map((i) => i.chatId));
  store.removeItemsByIds(deletedIds);

  lastFailedDeleteItems = failedEntries.map((f) => f.item);
  ui.setRetryFailedCount(lastFailedDeleteItems.length);

  if (failedEntries.length > 0) {
    const firstErr = failedEntries[0].error.message;
    ui.setError(`有 ${failedEntries.length} 条删除失败（首个错误：${firstErr}），可点击「重试失败项」。`);
  }

  if (succeededItems.length > 0) {
    const currentPath = window.location.pathname;
    const deletedCurrent = succeededItems.some((item) =>
      currentPath.includes(item.chatId.replace(/^c_/, '')),
    );
    ui.setSyncBanner(
      deletedCurrent
        ? `已删除 ${succeededItems.length} 条（含当前打开会话）。为保护草稿未自动刷新，建议同步侧栏。`
        : `已删除 ${succeededItems.length} 条。为保护未发送草稿未自动刷新页面，可按需同步侧栏。`,
    );
  }

  const prefix = aborted ? '删除已中止' : '删除完成';
  ui.setBusy(false, `${prefix}：成功 ${succeededItems.length} 条，失败 ${failedEntries.length} 条`);
}

function handleError(ui: ChatListPanel, err: unknown): void {
  if (isContextInvalidatedError(err)) {
    ui.setError(t(currentLocale, 'err.invalidated'));
  } else if (err instanceof RpcError && err.code === 'MISSING_CREDENTIALS') {
    ui.setError(t(currentLocale, 'err.credentials'));
  } else if (err instanceof RpcError) {
    ui.setError(err.message);
  } else {
    const msg = err instanceof Error ? err.message : String(err);
    ui.setError(t(currentLocale, 'err.generic', { message: msg }));
  }
}

function handleTogglePanel(): void {
  const ui = getOrCreatePanel();
  if (ui.isVisible()) {
    activeAbortController?.abort();
    ui.hide();
    return;
  }
  ui.show();
  if (!hasLoadedOnce) {
    void startLoadingChats(false);
  }
}

/**
 * Esc priority stack:
 * 1. Abort running queue
 * 2. Close open confirmation / settings modal
 * 3. Hide panel
 */
function registerEscPriorityStack(): void {
  window.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !panel || !panel.isVisible()) {
        return;
      }

      if (activeAbortController) {
        event.preventDefault();
        activeAbortController.abort();
        return;
      }

      if (panel.isModalOpen()) {
        event.preventDefault();
        panel.closeModal();
        return;
      }

      event.preventDefault();
      panel.hide();
    },
    true,
  );
}

function registerRuntimeListener(): void {
  try {
    chrome.runtime.onMessage.addListener((message: unknown) => {
      try {
        if (isTogglePanelMessage(message)) {
          handleTogglePanel();
        }
      } catch (err) {
        if (isContextInvalidatedError(err)) {
          panel?.setError(t(currentLocale, 'err.invalidated'));
        }
      }
    });
  } catch (err) {
    if (isContextInvalidatedError(err)) {
      // Safe no-op on invalidated extension context
    }
  }
}

registerEscPriorityStack();
registerRuntimeListener();
