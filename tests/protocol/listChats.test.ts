import { describe, expect, it, vi } from 'vitest';
import {
  buildListChatsPayload,
  fetchAllChats,
  parseListChatsPage,
} from '../../src/protocol/listChats';
import {
  MAZIQC_PAGE_1_PAYLOAD,
  MAZIQC_PAGE_2_FINAL_PAYLOAD,
  MAZIQC_PINNED_FAILSAFE_PAYLOAD,
} from '../fixtures/maziqc.fixture';
import listChatsV2 from '../fixtures/listChats-v2.json';

const NEW_PAGE_CURSOR_PAYLOAD: unknown[] = [
  null,
  null,
  [
    ['c_v2_001', 'Demo Chat Alpha', null, null, null, [1767139200, 0], null, null, null, 2, null],
    ['c_v2_002', 'Demo Chat Beta', null, null, null, [1767052800, 0], null, null, null, null, null],
  ],
];

describe('listChats (MaZiqc) V2', () => {
  it('builds the verified V2 MaZiqc payload for first page and cursor page', () => {
    expect(buildListChatsPayload(50, null)).toEqual([
      50,
      null,
      [null, null, 1, null, null, null, null, null, null, 1],
    ]);
    expect(buildListChatsPayload(50, 'CURSOR_PAGE_2_TOKEN')).toEqual([
      50,
      'CURSOR_PAGE_2_TOKEN',
      [null, null, 1, null, null, null, null, null, null, 1],
    ]);
  });

  it('parses V2 page: nextCursor at topArr[1], updatedAt from item[5][0]*1000', () => {
    const page = parseListChatsPage(listChatsV2.page1WithCursor);

    expect(page.nextCursor).toBe('CURSOR_V2_P2');
    expect(page.items).toHaveLength(2);
    expect(page.items[0]).toEqual({
      chatId: 'c_v2_001',
      title: 'Demo Chat Alpha',
      updatedAt: 1767139200 * 1000,
      isPinned: false,
      pinnedUncertain: false,
      chatType: 2,
    });
  });

  it('does NOT misjudge pinned when slot[9] (type) is null', () => {
    const page = parseListChatsPage(listChatsV2.page1WithCursor);

    // slot[9] is null -> chatType must be null, and item must NOT be locked as pinned.
    expect(page.items[1].chatType).toBeNull();
    expect(page.items[1].isPinned).toBe(false);
    expect(page.items[1].pinnedUncertain).toBe(false);
  });

  it('keeps V1 pinned Fail-Safe semantics (true/malformed -> pinned, null -> normal)', () => {
    const page = parseListChatsPage(MAZIQC_PINNED_FAILSAFE_PAYLOAD);

    expect(page.items).toHaveLength(3);
    expect(page.items[0].isPinned).toBe(true);
    expect(page.items[0].pinnedUncertain).toBe(false);
    expect(page.items[1].isPinned).toBe(true);
    expect(page.items[1].pinnedUncertain).toBe(true);
    expect(page.items[2].isPinned).toBe(false);
    expect(page.items[2].pinnedUncertain).toBe(false);
  });

  it('reports loadEndReason "exhausted" after cursor pagination completes', async () => {
    const invokeRpc = vi
      .fn()
      .mockResolvedValueOnce(MAZIQC_PAGE_1_PAYLOAD)
      .mockResolvedValueOnce(MAZIQC_PAGE_2_FINAL_PAYLOAD);

    const progressUpdates: Array<{ loaded: number; page: number }> = [];
    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
      onProgress: (loaded, page) => progressUpdates.push({ loaded, page }),
    });

    expect(invokeRpc).toHaveBeenCalledTimes(2);
    expect(result.items.map((c) => c.chatId)).toEqual(['c_demo_001', 'c_demo_002', 'c_demo_003']);
    expect(result.loadEndReason).toBe('exhausted');
    expect(result.nextCursor).toBeNull();
    expect(result.pagesFetched).toBe(2);
    expect(progressUpdates).toEqual([
      { loaded: 2, page: 1 },
      { loaded: 3, page: 2 },
    ]);
  });

  it('reports loadEndReason "max_pages_reached" and exposes resume nextCursor', async () => {
    const invokeRpc = vi.fn().mockResolvedValue(listChatsV2.page1WithCursor);

    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
      maxPages: 1,
    });

    expect(result.pagesFetched).toBe(1);
    expect(result.loadEndReason).toBe('max_pages_reached');
    expect(result.nextCursor).toBe('CURSOR_V2_P2');
  });

  it('reports loadEndReason "cursor_loop" when the same cursor repeats', async () => {
    const invokeRpc = vi.fn().mockResolvedValue(listChatsV2.pageLoopCursor);

    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
    });

    expect(result.loadEndReason).toBe('cursor_loop');
  });

  it('reports loadEndReason "aborted" when AbortSignal triggers mid-run', async () => {
    const controller = new AbortController();
    const onProgress = vi.fn();
    const invokeRpc = vi.fn().mockImplementation(async () => {
      controller.abort();
      return MAZIQC_PAGE_1_PAYLOAD;
    });

    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
      signal: controller.signal,
      onProgress,
    });

    expect(invokeRpc).toHaveBeenCalledTimes(1);
    expect(onProgress).not.toHaveBeenCalled();
    expect(result.items).toHaveLength(0);
    expect(result.loadEndReason).toBe('aborted');
  });

  it('reports loadEndReason "error" and preserves the thrown error', async () => {
    const boom = new Error('network boom');
    const invokeRpc = vi.fn().mockRejectedValue(boom);

    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
    });

    expect(result.loadEndReason).toBe('error');
    expect(result.error).toBe(boom);
    expect(result.items).toHaveLength(0);
    expect(result.pagesFetched).toBe(0);
  });

  it('resumes from startCursor and de-duplicates existingIds', async () => {
    const invokeRpc = vi.fn().mockResolvedValueOnce(NEW_PAGE_CURSOR_PAYLOAD);

    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
      startCursor: 'CURSOR_V2_P2',
      existingIds: ['c_v2_001'],
    });

    expect(invokeRpc).toHaveBeenCalledWith('MaZiqc', [
      50,
      'CURSOR_V2_P2',
      [null, null, 1, null, null, null, null, null, null, 1],
    ]);
    // c_v2_001 is already loaded -> only c_v2_002 is appended.
    expect(result.items.map((c) => c.chatId)).toEqual(['c_v2_002']);
    expect(result.loadEndReason).toBe('exhausted');
  });
});
