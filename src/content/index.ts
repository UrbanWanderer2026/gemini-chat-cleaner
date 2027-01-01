import { callGeminiRpc, ensureMainWorldReady } from '../bridge/client';
import { fetchAllChats } from '../protocol/listChats';
import { isTogglePanelMessage } from '../shared/bridgeGuards';
import { RpcError, type ChatItem } from '../shared/types';
import { ChatListPanel } from '../ui/panel';

let panel: ChatListPanel | null = null;
let currentAbortController: AbortController | null = null;
let loadedItems: ChatItem[] = [];
let hasLoadedOnce = false;

function isContextInvalidatedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('Extension context invalidated');
}

function getOrCreatePanel(): ChatListPanel {
  if (panel) {
    return panel;
  }

  panel = new ChatListPanel({
    onReload: () => {
      void startLoadingChats();
    },
    onStopLoading: () => {
      currentAbortController?.abort();
    },
    onClose: () => {
      currentAbortController?.abort();
      panel?.hide();
    },
  });

  return panel;
}

async function startLoadingChats(): Promise<void> {
  const ui = getOrCreatePanel();
  currentAbortController?.abort();
  const controller = new AbortController();
  currentAbortController = controller;

  const isStale = (): boolean => currentAbortController !== controller;

  loadedItems = [];
  ui.setError(null);
  ui.renderItems([]);
  ui.setLoading(true, '正在与页面主世界建立 PING/PONG 桥接...');

  try {
    const handshake = await ensureMainWorldReady();
    if (isStale() || controller.signal.aborted) {
      return;
    }

    ui.setAccountPath(handshake.accountPath);

    if (!handshake.hasCredentials) {
      throw new RpcError(
        'MISSING_CREDENTIALS',
        '页面凭证尚未就绪（WIZ_global_data.SNlM0e 缺失），请确认已登录并刷新 Gemini 页面。',
      );
    }

    ui.setLoading(true, '已连接，正在分页拉取全量对话...');

    const result = await fetchAllChats(callGeminiRpc, {
      pageSize: 50,
      minDelayMs: 150,
      maxDelayMs: 250,
      signal: controller.signal,
      onProgress: (loadedCount, pageCount, batch) => {
        if (isStale() || controller.signal.aborted) {
          return;
        }
        if (batch.length > 0) {
          loadedItems = loadedItems.concat(batch);
          ui.renderItems(loadedItems);
        }
        ui.setLoading(
          true,
          `正在加载：已拉取 ${loadedCount} 条（第 ${pageCount} 页）...`,
        );
      },
    });

    if (isStale()) {
      return;
    }

    loadedItems = result.items;
    ui.renderItems(loadedItems);

    if (result.stopReason === 'completed') {
      hasLoadedOnce = true;
      ui.setLoading(
        false,
        `全量加载完成：共 ${result.items.length} 条对话（${result.pageCount} 页）`,
      );
    } else if (result.stopReason === 'max_pages') {
      ui.setLoading(
        false,
        `已触发最大页数保护（${result.pageCount} 页）：当前展示 ${result.items.length} 条`,
      );
    } else if (result.stopReason === 'cursor_loop') {
      ui.setLoading(
        false,
        `检测到重复分页游标并已中止：当前展示 ${result.items.length} 条`,
      );
    } else {
      ui.setLoading(
        false,
        `已停止加载：当前保留 ${result.items.length} 条（共 ${result.pageCount} 页）`,
      );
    }
  } catch (err) {
    if (isStale()) {
      return;
    }
    if (isContextInvalidatedError(err)) {
      ui.setError('扩展已更新或重载（Extension context invalidated），请刷新当前 Gemini 页面。');
    } else if (err instanceof RpcError) {
      ui.setError(err.message);
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      ui.setError(`加载失败：${msg}`);
    }
    ui.setLoading(false, '加载中断');
  } finally {
    if (currentAbortController === controller) {
      currentAbortController = null;
    }
  }
}

function handleTogglePanel(): void {
  const ui = getOrCreatePanel();
  if (ui.isVisible()) {
    currentAbortController?.abort();
    ui.hide();
    return;
  }

  ui.show();
  if (!hasLoadedOnce) {
    void startLoadingChats();
  }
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
          panel?.setError('扩展上下文已失效，请刷新页面后重试。');
        }
      }
    });
  } catch (err) {
    if (isContextInvalidatedError(err)) {
      // Safe no-op on invalidated extension context
    }
  }
}

registerRuntimeListener();
