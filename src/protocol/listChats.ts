import {
  RpcError,
  SLICE1_RPC_IDS,
  type ChatItem,
  type ListChatsPage,
  type LoadEndReason,
} from '../shared/types';

export type RpcInvoker = (rpcId: string, payload: unknown) => Promise<unknown>;

export interface FetchAllChatsOptions {
  pageSize?: number;
  rpcId?: string;
  minDelayMs?: number;
  maxDelayMs?: number;
  maxPages?: number;
  signal?: AbortSignal;
  /** Resume cursor: begin pagination from this cursor instead of the first page. */
  startCursor?: string | null;
  /** Already-loaded chatIds used to de-duplicate on resume. */
  existingIds?: string[];
  onProgress?: (loadedCount: number, pageCount: number, batch: ChatItem[]) => void;
}

export interface FetchAllChatsResult {
  items: ChatItem[];
  /** Cursor to resume from; null when the source was exhausted. */
  nextCursor: string | null;
  pagesFetched: number;
  loadEndReason: LoadEndReason;
  /** Present when loadEndReason === 'error'. */
  error?: unknown;
}

/** Gate 0 verified MaZiqc response indices. */
const MAZIQC_TOP_INDEX = {
  NEXT_CURSOR: 1,
  ITEMS: 2,
} as const;

/**
 * Gate 0 verified MaZiqc response item indices.
 *
 * IMPORTANT (V2 anti-misjudgment): `CHAT_TYPE` (slot 9) is a nullable type
 * marker (2 = standard chat, null = non-standard) and MUST NOT be used as the
 * pinned signal. Pinned status lives at `PINNED_MARKER` (slot 10). A null
 * `CHAT_TYPE` is normal for many conversations and must never lock a chat
 * as pinned.
 */
const MAZIQC_ITEM_INDEX = {
  CHAT_ID: 0,
  TITLE: 1,
  UPDATED_AT_TUPLE: 5,
  CHAT_TYPE: 9,
  PINNED_MARKER: 10,
} as const;

/**
 * Builds the MaZiqc request payload verified in the V2 real-device probe.
 * The trailing filter array `[null, null, 1, null, null, null, null, null, null, 1]`
 * returns a full page with a valid `hasNextCursor`, unlike the V1 payload
 * `[0, null, 1]` which was truncated server-side at ~9 items.
 */
export function buildListChatsPayload(
  pageSize: number,
  cursor: string | null,
): unknown[] {
  return [pageSize, cursor, [null, null, 1, null, null, null, null, null, null, 1]];
}

/**
 * Parses a single MaZiqc page using the Gate 0 verified array schema.
 */
export function parseListChatsPage(topArr: unknown): ListChatsPage {
  if (!Array.isArray(topArr)) {
    throw new RpcError('PARSE_ERROR', 'MaZiqc 响应顶层结构不是数组。');
  }

  const rawCursor = topArr[MAZIQC_TOP_INDEX.NEXT_CURSOR];
  const nextCursor = typeof rawCursor === 'string' && rawCursor.length > 0 ? rawCursor : null;

  const rawItems = topArr[MAZIQC_TOP_INDEX.ITEMS];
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

    const chatId = typeof rawItem[MAZIQC_ITEM_INDEX.CHAT_ID] === 'string'
      ? rawItem[MAZIQC_ITEM_INDEX.CHAT_ID]
      : '';
    if (!chatId) {
      continue;
    }

    const rawTitle = rawItem[MAZIQC_ITEM_INDEX.TITLE];
    const title = typeof rawTitle === 'string' && rawTitle.trim().length > 0
      ? rawTitle
      : '(无标题对话)';

    const updatedAt = extractUpdatedAtMs(rawItem[MAZIQC_ITEM_INDEX.UPDATED_AT_TUPLE]);
    const rawType = rawItem[MAZIQC_ITEM_INDEX.CHAT_TYPE];
    const chatType = typeof rawType === 'number' ? rawType : null;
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
 * Fetches conversations via MaZiqc cursor pagination with jittered throttling
 * (default 150–250ms), mid-run AbortSignal support, and resume/de-dup support.
 */
export async function fetchAllChats(
  invokeRpc: RpcInvoker,
  options: FetchAllChatsOptions = {},
): Promise<FetchAllChatsResult> {
  const pageSize = options.pageSize ?? 50;
  const rpcId = options.rpcId ?? SLICE1_RPC_IDS.LIST_CHATS;
  const minDelayMs = options.minDelayMs ?? 150;
  const maxDelayMs = options.maxDelayMs ?? 250;
  const maxPages = options.maxPages ?? 200;
  const signal = options.signal;

  const items: ChatItem[] = [];
  const seenIds = new Set<string>(options.existingIds ?? []);
  const seenCursors = new Set<string>();

  let cursor: string | null = options.startCursor ?? null;
  let pagesFetched = 0;

  while (pagesFetched < maxPages) {
    if (signal?.aborted) {
      return { items, nextCursor: cursor, pagesFetched, loadEndReason: 'aborted' };
    }

    if (pagesFetched > 0) {
      const delay = computeJitterDelay(minDelayMs, maxDelayMs);
      if (delay > 0) {
        const aborted = await sleepWithAbort(delay, signal);
        if (aborted) {
          return { items, nextCursor: cursor, pagesFetched, loadEndReason: 'aborted' };
        }
      }
    }

    const payload = buildListChatsPayload(pageSize, cursor);

    let rawPage: unknown;
    try {
      rawPage = await invokeRpc(rpcId, payload);
    } catch (err) {
      return { items, nextCursor: cursor, pagesFetched, loadEndReason: 'error', error: err };
    }

    // Check abort BEFORE mutating state or emitting progress for an in-flight response.
    if (signal?.aborted) {
      return { items, nextCursor: cursor, pagesFetched, loadEndReason: 'aborted' };
    }

    const page = parseListChatsPage(rawPage);
    pagesFetched += 1;

    const newBatch: ChatItem[] = [];
    for (const item of page.items) {
      if (!seenIds.has(item.chatId)) {
        seenIds.add(item.chatId);
        items.push(item);
        newBatch.push(item);
      }
    }

    options.onProgress?.(items.length, pagesFetched, newBatch);

    if (!page.nextCursor) {
      return { items, nextCursor: null, pagesFetched, loadEndReason: 'exhausted' };
    }

    if (seenCursors.has(page.nextCursor)) {
      return { items, nextCursor: page.nextCursor, pagesFetched, loadEndReason: 'cursor_loop' };
    }

    seenCursors.add(page.nextCursor);
    cursor = page.nextCursor;
  }

  return { items, nextCursor: cursor, pagesFetched, loadEndReason: 'max_pages_reached' };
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
  if (rawItem.length <= MAZIQC_ITEM_INDEX.PINNED_MARKER) {
    return { isPinned: false, pinnedUncertain: false };
  }

  const marker = rawItem[MAZIQC_ITEM_INDEX.PINNED_MARKER];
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
