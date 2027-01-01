import { callGeminiRpc, ensureMainWorldReady } from '../bridge/client';
import {
  exportChatsToZip,
  LARGE_EXPORT_WARNING_THRESHOLD,
  runExportAndDelete,
  triggerZipDownload,
} from '../exporter/exportAndDelete';
import { isHighRiskDeleteBatch, runDeleteQueue } from '../protocol/deleteChat';
import { fetchAllChats } from '../protocol/listChats';
import { BATCHEXECUTE_DEVTOOLS_FILTER, probeListConnectivity } from '../protocol/probe';
import { FilterSelectionStore, type TimePreset } from '../selection/filterStore';
import { isTogglePanelMessage } from '../shared/bridgeGuards';
import { loadUserPrefs, saveUserPrefs, type Locale } from '../shared/prefs';
import {
  loadRpcConfigFromStorage,
  saveRpcConfigToStorage,
  type RpcIdConfig,
} from '../shared/rpcConfig';
import { RpcError, type ChatItem } from '../shared/types';
import { detectInitialLocale, t, type I18nKey, type I18nParams, type I18nStatus } from '../ui/i18n';
import { ChatListPanel } from '../ui/panel';
import { accountPathLabel } from '../ui/state';
import {
  formatDeletionSummaryText,
  reconcileDeleteSession,
} from '../queue/deleteSession';

const WINDOW_STEP = 60;

const store = new FilterSelectionStore();
let panel: ChatListPanel | null = null;
let activeAbortController: AbortController | null = null;
let hasLoadedOnce = false;
let windowLimit = WINDOW_STEP;
let lastFailedDeleteItems: ChatItem[] = [];
let resumeCursor: string | null = null;
let currentAccountPath = '';
let taskMinimized = false;
let lastTaskProgress = { completed: 0, total: 0, failed: 0 };
let consecutiveHttp400 = 0;

/** Error banner state kept as an i18n descriptor so it can be re-rendered on locale change. */
interface ErrorBannerState {
  key?: I18nKey;
  params?: I18nParams;
  raw?: string;
  showDiagnostics: boolean;
}

let lastErrorState: ErrorBannerState | null = null;
let lastSyncState: I18nStatus | null = null;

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
  if (!panel) {
    return;
  }
  panel.setLocale(currentLocale);
  renderErrorState();
  renderSyncState();
}

function currentAccountLabel(): string {
  return accountPathLabel(currentAccountPath, t(currentLocale, 'confirm.accountDefault'));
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

function setStatus(
  ui: ChatListPanel,
  busy: boolean,
  key: I18nKey,
  params?: I18nParams,
): void {
  ui.setBusy(busy, { key, params });
}

function errorStateText(state: ErrorBannerState): string {
  return state.raw !== undefined
    ? state.raw
    : t(currentLocale, state.key ?? 'err.generic', state.params);
}

function setErrorState(ui: ChatListPanel, state: ErrorBannerState | null): void {
  lastErrorState = state;
  if (!state) {
    ui.setError(null);
    return;
  }
  ui.setError(errorStateText(state), state.showDiagnostics);
}

function renderErrorState(): void {
  if (!panel) {
    return;
  }
  if (!lastErrorState) {
    panel.setError(null);
    return;
  }
  panel.setError(errorStateText(lastErrorState), lastErrorState.showDiagnostics);
}

function clearError(ui: ChatListPanel | null): void {
  lastErrorState = null;
  ui?.setError(null);
}

function setSyncState(ui: ChatListPanel, state: I18nStatus | null): void {
  lastSyncState = state;
  ui.setSyncBanner(state ? t(currentLocale, state.key, state.params) : null);
}

function renderSyncState(): void {
  if (!panel) {
    return;
  }
  if (!lastSyncState) {
    panel.setSyncBanner(null);
    return;
  }
  panel.setSyncBanner(t(currentLocale, lastSyncState.key, lastSyncState.params));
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
    setErrorState(ui, {
      key: 'err.regex',
      params: { message: regexErr },
      showDiagnostics: false,
    });
  }
}

function buildConfirmSummary(items: ChatItem[]): string {
  return formatDeletionSummaryText(items, currentAccountLabel(), currentLocale);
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
          clearError(panel);
        }
        renderListView();
      },
      onRegexToggle: (useRegex) => {
        windowLimit = WINDOW_STEP;
        store.setUseRegex(useRegex);
        if (!store.getRegexError()) {
          clearError(panel);
        }
        renderListView();
      },
      onProtectPinnedToggle: (protect) => {
        store.setProtectPinned(protect);
        renderListView();
      },
      onTimePresetChange: (preset) => {
        applyTimeFilter(preset, undefined, undefined);
      },
      onCustomRangeChange: (afterMs, beforeMs) => {
        applyTimeFilter('custom', afterMs, beforeMs);
      },
      onSortOrderChange: (order) => {
        store.setSortOrder(order);
        renderListView();
      },
      onChipChange: (chip) => {
        store.setChip(chip);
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
      onSelectAllUnpinned: () => {
        store.selectAllUnpinned();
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
        const summary = store.getSelectionSummary();
        panel?.openConfirmModal({
          title: t(currentLocale, 'confirm.exportDeleteTitle', { count: selected.length }),
          description: t(currentLocale, 'confirm.exportDeleteDesc'),
          items: selected,
          highRisk,
          confirmLabel: t(currentLocale, 'confirm.exportDeleteConfirm'),
          safetyAnchor: {
            pinned: summary.retainedPinnedCount,
            unselected: summary.retainedUnselectedCount,
          },
          summaryText: buildConfirmSummary(selected),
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
        const summary = store.getSelectionSummary();
        panel?.openConfirmModal({
          title: t(currentLocale, 'confirm.deleteTitle', { count: selected.length }),
          description: t(currentLocale, 'confirm.deleteDesc'),
          items: selected,
          highRisk: isHighRiskDeleteBatch(selected),
          confirmLabel: t(currentLocale, 'confirm.deleteConfirm'),
          safetyAnchor: {
            pinned: summary.retainedPinnedCount,
            unselected: summary.retainedUnselectedCount,
          },
          summaryText: buildConfirmSummary(selected),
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
      onResumeDelete: () => {
        const remaining = store.getSelectedItems();
        if (remaining.length === 0) {
          return;
        }
        void startDeleteBatch(remaining);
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
      onMinimizeTask: () => {
        taskMinimized = true;
        panel?.setCapsule(
          true,
          lastTaskProgress.completed,
          lastTaskProgress.total,
          lastTaskProgress.failed,
        );
        panel?.hide();
      },
      onExpandTask: () => {
        taskMinimized = false;
        panel?.setCapsule(false, 0, 0, 0);
        panel?.show();
      },
      onOpenDiagnostics: () => {
        panel?.openSettings(true);
      },
      onCopyFilter: async () => copyText(BATCHEXECUTE_DEVTOOLS_FILTER),
      onTestConnectivity: async () => {
        try {
          const cfg = getRpcConfig();
          const res = await probeListConnectivity(callGeminiRpc, cfg.listChats);
          if (res.ok) {
            return t(currentLocale, 'settings.testOk', { count: res.itemCount });
          }
          return t(currentLocale, 'settings.testFail', {
            message: res.errorMessage ?? res.errorCode ?? 'unknown',
          });
        } catch (err) {
          // Never leave the "Testing..." button stuck if the probe throws
          // (e.g. an invalid rpcId rejected before any request is sent).
          const msg = err instanceof Error ? err.message : String(err);
          return t(currentLocale, 'settings.testFail', { message: msg });
        }
      },
    },
    currentLocale,
  );

  panel.setFloatingButtonVisible(getShowFloatingButton());
  return panel;
}

function applyTimeFilter(
  preset: TimePreset,
  customAfterMs?: number,
  customBeforeMs?: number,
): void {
  store.setTimeFilter({
    preset,
    nowMs: Date.now(),
    customAfterMs,
    customBeforeMs,
  });
  windowLimit = WINDOW_STEP;
  renderListView();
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

  setErrorState(ui, null);
  setSyncState(ui, null);
  ui.setRetryFailedCount(0);
  ui.setResumeLoad(false);
  ui.setMinimizeEnabled(false);
  renderListView();
  setStatus(ui, true, 'status.connecting');

  try {
    const handshake = await ensureMainWorldReady();
    if (isStale() || controller.signal.aborted) {
      return;
    }

    interfaceLocale = handshake.hl;
    applyLocale(getEffectiveLocale());
    currentAccountPath = handshake.accountPath;
    ui.setAccountPath(handshake.accountPath);

    if (!handshake.hasCredentials) {
      throw new RpcError('MISSING_CREDENTIALS', t(currentLocale, 'err.credentials'));
    }

    setStatus(ui, true, 'status.fetching');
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
        setStatus(ui, true, 'status.loading', { loaded: loadedCount, page: pageCount });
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
      setStatus(ui, false, 'status.loadError');
      ui.setResumeLoad(false);
      return;
    }

    if (result.loadEndReason === 'exhausted') {
      hasLoadedOnce = true;
      setStatus(ui, false, 'status.loadedAll', { count: finalItems.length });
      ui.setResumeLoad(false);
    } else if (result.loadEndReason === 'max_pages_reached') {
      hasLoadedOnce = true;
      setStatus(ui, false, 'status.maxPages', { count: finalItems.length });
      ui.setResumeLoad(result.nextCursor !== null);
    } else if (result.loadEndReason === 'cursor_loop') {
      hasLoadedOnce = true;
      setStatus(ui, false, 'status.cursorLoop', { count: finalItems.length });
      ui.setResumeLoad(false);
    } else {
      // aborted
      setStatus(ui, false, 'status.abortedLoad', { count: finalItems.length });
      ui.setResumeLoad(result.nextCursor !== null);
    }
  } catch (err) {
    if (isStale()) {
      return;
    }
    handleError(ui, err);
    setStatus(ui, false, 'status.loadInterrupted');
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

  const requestedIds = items.map((i) => i.chatId);
  lastFailedDeleteItems = [];
  taskMinimized = false;
  lastTaskProgress = { completed: 0, total: items.length, failed: 0 };
  setErrorState(ui, null);
  ui.setRetryFailedCount(0);
  ui.setResumeDeleteCount(0);
  ui.setCapsule(false, 0, 0, 0);
  ui.setMinimizeEnabled(true);
  setStatus(ui, true, 'task.deletePreparing', { count: items.length });
  ui.updateSelectionSummary(store.getSelectedCount(), true);

  try {
    const cfg = getRpcConfig();
    const res = await runDeleteQueue(items, callGeminiRpc, {
      rpcId: cfg.deleteChat,
      minDelayMs: 300,
      maxDelayMs: 600,
      signal: controller.signal,
      onProgress: (p) => {
        if (isStale()) {
          return;
        }
        lastTaskProgress = { completed: p.completed, total: p.total, failed: p.failed };
        if (taskMinimized) {
          ui.setCapsule(true, p.completed, p.total, p.failed);
        } else {
          setStatus(ui, true, 'task.deleteProgress', {
            ok: p.completed,
            fail: p.failed,
            total: p.total,
          });
        }
      },
    });

    if (isStale()) {
      return;
    }

    const remainingIds = reconcileDeleteSession(requestedIds, res);
    applyDeleteOutcome(ui, remainingIds, res.succeeded.map((s) => s.item), res.failed, res.aborted);
  } catch (err) {
    if (!isStale()) {
      handleError(ui, err);
      setStatus(ui, false, 'status.loadInterrupted');
      ui.setCapsule(false, 0, 0, 0);
      taskMinimized = false;
    }
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
      ui.setMinimizeEnabled(false);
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

  setErrorState(ui, null);
  setStatus(ui, true, 'task.exportPreparing', { count: items.length });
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
          setStatus(ui, true, 'task.exportProgress', {
            completed: p.completed,
            failed: p.failed,
            total: p.total,
          });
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
      setStatus(ui, false, 'task.exportAborted', { count: res.fileCount });
    } else if (res.failed.length > 0) {
      setErrorState(ui, {
        key: 'task.exportPartialFail',
        params: { count: res.failed.length, ok: res.fileCount },
        showDiagnostics: false,
      });
      setStatus(ui, false, 'task.exportPartialDone', {
        ok: res.fileCount,
        fail: res.failed.length,
      });
    } else {
      setStatus(ui, false, 'task.exportDone', { count: res.fileCount });
    }
  } catch (err) {
    if (!isStale()) {
      handleError(ui, err);
      setStatus(ui, false, 'task.exportInterrupted');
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

  const requestedIds = items.map((i) => i.chatId);
  lastFailedDeleteItems = [];
  taskMinimized = false;
  lastTaskProgress = { completed: 0, total: items.length, failed: 0 };
  setErrorState(ui, null);
  ui.setRetryFailedCount(0);
  ui.setResumeDeleteCount(0);
  ui.setCapsule(false, 0, 0, 0);
  ui.setMinimizeEnabled(true);
  setStatus(ui, true, 'task.exportDeletePreparing', { count: items.length });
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
          setStatus(ui, true, 'task.exportStageProgress', {
            completed: p.completed,
            total: p.total,
            failed: p.failed,
          });
        }
      },
      onZipReady: (zipBytes, filename) => {
        triggerZipDownload(zipBytes, filename);
      },
      onDeleteProgress: (p) => {
        if (!isStale()) {
          lastTaskProgress = { completed: p.completed, total: p.total, failed: p.failed };
          if (taskMinimized) {
            ui.setCapsule(true, p.completed, p.total, p.failed);
          } else {
            setStatus(ui, true, 'task.exportDeleteDeleting', {
              completed: p.completed,
              total: p.total,
              failed: p.failed,
            });
          }
        }
      },
    });

    if (isStale()) {
      return;
    }

    if (res.blockedDeletionDueToExportFailure) {
      if (res.exportResult.aborted) {
        setErrorState(ui, { key: 'err.exportBlockedAborted', showDiagnostics: false });
      } else {
        setErrorState(ui, {
          key: 'err.exportBlockedFailed',
          params: { count: res.exportResult.failed.length },
          showDiagnostics: false,
        });
      }
      setStatus(ui, false, 'status.deleteBlocked');
      ui.setCapsule(false, 0, 0, 0);
      taskMinimized = false;
      return;
    }

    if (res.deleteResult) {
      const remainingIds = reconcileDeleteSession(requestedIds, res.deleteResult);
      applyDeleteOutcome(
        ui,
        remainingIds,
        res.deleteResult.succeeded.map((s) => s.item),
        res.deleteResult.failed,
        res.deleteResult.aborted,
      );
    }
  } catch (err) {
    if (!isStale()) {
      handleError(ui, err);
      setStatus(ui, false, 'task.exportDeleteInterrupted');
      ui.setCapsule(false, 0, 0, 0);
      taskMinimized = false;
    }
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
      ui.setMinimizeEnabled(false);
      renderListView();
    }
  }
}

function applyDeleteOutcome(
  ui: ChatListPanel,
  remainingIds: string[],
  succeededItems: ChatItem[],
  failedEntries: Array<{ item: ChatItem; error: Error }>,
  aborted: boolean,
): void {
  const deletedIds = new Set(succeededItems.map((i) => i.chatId));
  store.removeItemsByIds(deletedIds);

  lastFailedDeleteItems = failedEntries.map((f) => f.item);
  ui.setRetryFailedCount(lastFailedDeleteItems.length);
  ui.setResumeDeleteCount(remainingIds.length);

  taskMinimized = false;
  ui.setCapsule(false, 0, 0, 0);

  if (failedEntries.length > 0) {
    const firstErr = failedEntries[0].error.message;
    setErrorState(ui, {
      key: 'task.deleteFailed',
      params: { count: failedEntries.length, message: firstErr },
      showDiagnostics: false,
    });
  }

  if (succeededItems.length > 0) {
    const currentPath = window.location.pathname;
    const deletedCurrent = succeededItems.some((item) =>
      currentPath.includes(item.chatId.replace(/^c_/, '')),
    );
    setSyncState(ui, {
      key: deletedCurrent ? 'banner.syncDeletedCurrent' : 'banner.syncDeleted',
      params: { count: succeededItems.length },
    });
  }

  setStatus(ui, false, 'task.deleteResult', {
    prefix: t(currentLocale, aborted ? 'task.deleteAborted' : 'task.deleteDone'),
    ok: succeededItems.length,
    fail: failedEntries.length,
  });
}

function handleError(ui: ChatListPanel, err: unknown): void {
  const isParse = err instanceof RpcError && err.code === 'PARSE_ERROR';
  const isHttp400 = err instanceof RpcError && err.status === 400;
  consecutiveHttp400 = isHttp400 ? consecutiveHttp400 + 1 : 0;
  const showDiagnostics = isParse || consecutiveHttp400 >= 2;

  let state: ErrorBannerState;
  if (isContextInvalidatedError(err)) {
    state = { key: 'err.invalidated', showDiagnostics };
  } else if (err instanceof RpcError && err.code === 'MISSING_CREDENTIALS') {
    state = { key: 'err.credentials', showDiagnostics };
  } else if (err instanceof RpcError) {
    state = { raw: err.message, showDiagnostics };
  } else {
    const msg = err instanceof Error ? err.message : String(err);
    state = { key: 'err.generic', params: { message: msg }, showDiagnostics };
  }
  setErrorState(ui, state);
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
 * 1. Never intercept Esc typed into Gemini's own editors (native inputs/rich text).
 * 2. Abort running queue (works even while minimized to the corner capsule).
 * 3. Close open confirmation / settings modal.
 * 4. Hide panel.
 */
function registerEscPriorityStack(): void {
  window.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !panel) {
        return;
      }

      if (isNativeEditable(event.target)) {
        return;
      }

      if (activeAbortController) {
        event.preventDefault();
        activeAbortController.abort();
        return;
      }

      if (!panel.isVisible()) {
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

function isNativeEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return true;
  }
  return target.isContentEditable;
}

/**
 * Copies text and resolves to `true` only when a copy path actually
 * succeeded, so callers can show accurate feedback.
 */
async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path below.
    }
  }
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
