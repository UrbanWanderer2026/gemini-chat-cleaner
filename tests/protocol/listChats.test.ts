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

describe('listChats (MaZiqc)', () => {
  it('builds MaZiqc payload for first page and cursor page', () => {
    expect(buildListChatsPayload(50, null)).toEqual([50, null, [0, null, 1]]);
    expect(buildListChatsPayload(50, 'CURSOR_PAGE_2_TOKEN')).toEqual([
      50,
      'CURSOR_PAGE_2_TOKEN',
      [0, null, 1],
    ]);
  });

  it('parses verified Gate 0 schema: topArr[1]=nextCursor, topArr[2]=items, item[5][0]*1000=updatedAt', () => {
    const page = parseListChatsPage(MAZIQC_PAGE_1_PAYLOAD);

    expect(page.nextCursor).toBe('CURSOR_PAGE_2_TOKEN');
    expect(page.items).toHaveLength(2);
    expect(page.items[0]).toEqual({
      chatId: 'c_demo_001',
      title: 'Sample Chat Alpha',
      updatedAt: 1767139200 * 1000,
      isPinned: false,
      pinnedUncertain: false,
      chatType: 2,
    });
    expect(page.items[1].chatId).toBe('c_demo_002');
  });

  it('applies Fail-Safe pinned locking when pinned metadata is true or malformed', () => {
    const page = parseListChatsPage(MAZIQC_PINNED_FAILSAFE_PAYLOAD);

    expect(page.items).toHaveLength(3);
    // Explicitly pinned
    expect(page.items[0].isPinned).toBe(true);
    expect(page.items[0].pinnedUncertain).toBe(false);
    // Malformed pinned metadata -> Fail-Safe locked
    expect(page.items[1].isPinned).toBe(true);
    expect(page.items[1].pinnedUncertain).toBe(true);
    // Explicitly normal
    expect(page.items[2].isPinned).toBe(false);
    expect(page.items[2].pinnedUncertain).toBe(false);
  });

  it('paginates across multiple pages until nextCursor is null and reports progress', async () => {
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
    expect(result.stoppedEarly).toBe(false);
    expect(progressUpdates).toEqual([
      { loaded: 2, page: 1 },
      { loaded: 3, page: 2 },
    ]);
  });

  it('stops cleanly mid-pagination when AbortSignal is triggered', async () => {
    const controller = new AbortController();
    const invokeRpc = vi.fn().mockImplementation(async () => {
      controller.abort();
      return MAZIQC_PAGE_1_PAYLOAD;
    });

    const result = await fetchAllChats(invokeRpc, {
      pageSize: 50,
      minDelayMs: 0,
      maxDelayMs: 0,
      signal: controller.signal,
    });

    expect(invokeRpc).toHaveBeenCalledTimes(1);
    expect(result.items).toHaveLength(2);
    expect(result.stoppedEarly).toBe(true);
  });
});
