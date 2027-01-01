import {
  DEFAULT_RPC_IDS,
  RpcError,
  type ChatItem,
  type ListChatsPage,
} from '../shared/types';

export type RpcInvoker = (rpcId: string, payload: unknown) => Promise<unknown>;

export interface FetchAllChatsOptions {
  pageSize?: number;
  rpcId?: string;
  minDelayMs?: number;
  maxDelayMs?: number;
  maxPages?: number;
  signal?: AbortSignal;
  onProgress?: (loadedCount: number, pageCount: number, batch: ChatItem[]) => void;
}

export interface FetchAllChatsResult {
  items: ChatItem[];
  pageCount: number;
  stoppedEarly: boolean;
}

/**
 * Builds the MaZiqc request payload verified in Gate 0.
 */
export function buildListChatsPayload(
  pageSize: number,
  cursor: string | null,
): unknown[] {
  return [pageSize, cursor, [0, null, 1]];
}

/**
 * Parses a single MaZiqc page using the Gate 0 verified array schema:
 * - topArr[1]: nextCursor (string | null)
 * - topArr[2]: items array
 *   - item[0]: chatId ("c_...")
 *   - item[1]: title
 *   - item[5]: [epochSeconds, nanos]
 *   - item[9]: chatType (2 = normal chat)
 *   - item[10]: optional pinned marker (Fail-Safe locked on unexpected format)
 */
export function parseListChatsPage(topArr: unknown): ListChatsPage {
  if (!Array.isArray(topArr)) {
    throw new RpcError('PARSE_ERROR', 'MaZiqc 响应顶层结构不是数组。');
  }

  const rawCursor = topArr[1];
  const nextCursor = typeof rawCursor === 'string' && rawCursor.length > 0 ? rawCursor : null;

  const rawItems = topArr[2];
  if (rawItems === null || rawItems === undefined) {
    return { items: [], nextCursor };
  }
  if (!Array.isArray(rawItems)) {
    throw new RpcError('PARSE_ERROR', 'MaZiqc 响应 topArr[2] 不是对话列表数组。');
  }

  const items: ChatItem[] = [];
  for (const rawItem of rawItems) {
    if (!Array.isArray(rawItem)) {
      continue;
    }

    const chatId = typeof rawItem[0] === 'string' ? rawItem[0] : '';
    if (!chatId) {
      continue;
    }

    const title = typeof rawItem[1] === 'string' && rawItem[1].trim().length > 0
      ? rawItem[1]
      : '(无标题对话)';

    const updatedAt = extractUpdatedAtMs(rawItem[5]);
    const chatType = typeof rawItem[9] === 'number' ? rawItem[9] : null;
    const { isPinned, pinnedUncertain } = evaluatePinnedFailSafe(rawItem);

    items.push({
      chatId,
      title,
      updatedAt,
      isPinned,
      pinnedUncertain,
      chatType,
    });
  }

  return { items, nextCursor };
}

/**
 * Fetches all conversations via MaZiqc cursor pagination with jittered throttling
 * (default 150–250ms per V1.2 plan) and mid-run AbortSignal support.
 */
export async function fetchAllChats(
  invokeRpc: RpcInvoker,
  options: FetchAllChatsOptions = {},
): Promise<FetchAllChatsResult> {
  const pageSize = options.pageSize ?? 50;
  const rpcId = options.rpcId ?? DEFAULT_RPC_IDS.LIST_CHATS;
  const minDelayMs = options.minDelayMs ?? 150;
  const maxDelayMs = options.maxDelayMs ?? 250;
  const maxPages = options.maxPages ?? 200;
  const signal = options.signal;

  const items: ChatItem[] = [];
  const seenIds = new Set<string>();
  const seenCursors = new Set<string>();

  let cursor: string | null = null;
  let pageCount = 0;
  let stoppedEarly = false;

  while (pageCount < maxPages) {
    if (signal?.aborted) {
      stoppedEarly = true;
      break;
    }

    if (pageCount > 0) {
      const delay = computeJitterDelay(minDelayMs, maxDelayMs);
      if (delay > 0) {
        const aborted = await sleepWithAbort(delay, signal);
        if (aborted) {
          stoppedEarly = true;
          break;
        }
      }
    }

    const payload = buildListChatsPayload(pageSize, cursor);
    const rawPage = await invokeRpc(rpcId, payload);
    const page = parseListChatsPage(rawPage);
    pageCount += 1;

    const newBatch: ChatItem[] = [];
    for (const item of page.items) {
      if (!seenIds.has(item.chatId)) {
        seenIds.add(item.chatId);
        items.push(item);
        newBatch.push(item);
      }
    }

    options.onProgress?.(items.length, pageCount, newBatch);

    if (signal?.aborted) {
      stoppedEarly = true;
      break;
    }

    if (!page.nextCursor || seenCursors.has(page.nextCursor)) {
      break;
    }

    seenCursors.add(page.nextCursor);
    cursor = page.nextCursor;
  }

  return { items, pageCount, stoppedEarly };
}

function extractUpdatedAtMs(rawTs: unknown): number {
  if (Array.isArray(rawTs) && typeof rawTs[0] === 'number' && Number.isFinite(rawTs[0])) {
    return rawTs[0] * 1000;
  }
  return 0;
}

/**
 * Fail-Safe pinned detection (PLAN V1.2 §1.5):
 * - Missing / null / false / 0 at pinned slot -> not pinned.
 * - true / 1 -> pinned.
 * - Any unexpected non-boolean/non-null structure -> Fail-Safe to pinned + uncertain.
 */
function evaluatePinnedFailSafe(rawItem: unknown[]): {
  isPinned: boolean;
  pinnedUncertain: boolean;
} {
  if (rawItem.length <= 10) {
    return { isPinned: false, pinnedUncertain: false };
  }

  const marker = rawItem[10];
  if (marker === null || marker === undefined || marker === false || marker === 0) {
    return { isPinned: false, pinnedUncertain: false };
  }
  if (marker === true || marker === 1) {
    return { isPinned: true, pinnedUncertain: false };
  }

  return { isPinned: true, pinnedUncertain: true };
}

function computeJitterDelay(minMs: number, maxMs: number): number {
  if (maxMs <= minMs) {
    return Math.max(0, minMs);
  }
  return minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(true);
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(false);
    }, ms);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
