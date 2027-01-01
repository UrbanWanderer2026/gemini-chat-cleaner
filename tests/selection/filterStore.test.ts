import { describe, expect, it } from 'vitest';
import { FilterSelectionStore } from '../../src/selection/filterStore';
import type { ChatItem } from '../../src/shared/types';

function makeChat(
  id: string,
  title: string,
  isPinned = false,
  updatedAt = 1767139200000,
): ChatItem {
  return {
    chatId: id,
    title,
    updatedAt,
    isPinned,
    pinnedUncertain: false,
    chatType: 2,
  };
}

const SAMPLE_CHATS: ChatItem[] = [
  makeChat('c_1', 'Pinned Architecture Plan', true, 1767139500000),
  makeChat('c_2', 'LangGraph Agent Notes', false, 1767139400000),
  makeChat('c_3', 'Python Async Tutorial', false, 1767139300000),
  makeChat('c_4', 'LangGraph vs ADK Review', false, 1767139200000),
  makeChat('c_5', 'Weekend Trip Packing', false, 1767139100000),
];

describe('FilterSelectionStore', () => {
  it('filters by case-insensitive keyword and supports regex mode with graceful invalid regex handling', () => {
    const store = new FilterSelectionStore();
    store.setItems(SAMPLE_CHATS);

    store.setQuery('langgraph');
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['c_2', 'c_4']);
    expect(store.getRegexError()).toBeNull();

    store.setUseRegex(true);
    store.setQuery('^Python|Packing$');
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['c_3', 'c_5']);
    expect(store.getRegexError()).toBeNull();

    store.setQuery('[unclosed');
    expect(store.getVisibleItems()).toEqual([]);
    expect(store.getRegexError()).not.toBeNull();
  });

  it('protects pinned items by default and unlocks them when protectPinned is disabled', () => {
    const store = new FilterSelectionStore();
    store.setItems(SAMPLE_CHATS);

    expect(store.isProtectPinned()).toBe(true);
    store.toggleSelect('c_1'); // pinned -> blocked
    expect(store.isSelected('c_1')).toBe(false);

    store.selectAllVisible();
    expect(store.getSelectedIds()).toEqual(['c_2', 'c_3', 'c_4', 'c_5']);

    store.setProtectPinned(false);
    store.toggleSelect('c_1');
    expect(store.isSelected('c_1')).toBe(true);

    store.setProtectPinned(true);
    expect(store.isSelected('c_1')).toBe(false);
  });

  it('supports invertSelection and Shift+Click range selection respecting pinned lock', () => {
    const store = new FilterSelectionStore();
    store.setItems(SAMPLE_CHATS);

    store.selectWithShift('c_2', false);
    store.selectWithShift('c_4', true);
    expect(store.getSelectedIds()).toEqual(['c_2', 'c_3', 'c_4']);

    store.invertVisibleSelection();
    expect(store.getSelectedIds()).toEqual(['c_5']);

    store.clearSelection();
    expect(store.getSelectedIds()).toEqual([]);
  });

  it('computes windowed slice bounds for large lists (1000+ items)', () => {
    const store = new FilterSelectionStore();
    const bigList = Array.from({ length: 1200 }, (_, i) => makeChat(`c_${i}`, `Chat #${i}`));
    store.setItems(bigList);

    const win = store.getWindowSlice(0, 60);
    expect(win.items).toHaveLength(60);
    expect(win.total).toBe(1200);
    expect(win.hasMore).toBe(true);

    const winEnd = store.getWindowSlice(1180, 60);
    expect(winEnd.items).toHaveLength(20);
    expect(winEnd.hasMore).toBe(false);
  });
});

describe('FilterSelectionStore time/sort/chip (Slice 2)', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const NOW = 1767139200000;

  const TIME_CHATS: ChatItem[] = [
    makeChat('fresh', 'Fresh Chat', false, NOW - 1 * DAY_MS),
    makeChat('week', 'Week Old Chat', false, NOW - 10 * DAY_MS),
    makeChat('month', 'Month Old Chat', false, NOW - 45 * DAY_MS),
    makeChat('ancient', 'Ancient Chat', false, NOW - 120 * DAY_MS),
    makeChat('nodate', 'Missing Date Chat', false, 0),
  ];

  it('applies age presets and never matches items missing updatedAt', () => {
    const store = new FilterSelectionStore();
    store.setItems(TIME_CHATS);

    store.setTimeFilter({ preset: 'older_7d', nowMs: NOW });
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['week', 'month', 'ancient']);

    store.setTimeFilter({ preset: 'older_30d', nowMs: NOW });
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['month', 'ancient']);

    store.setTimeFilter({ preset: 'older_90d', nowMs: NOW });
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['ancient']);

    store.setTimeFilter({ preset: 'all', nowMs: NOW });
    expect(store.getVisibleItems()).toHaveLength(5);
  });

  it('supports custom range with inclusive bounds and open-ended sides', () => {
    const store = new FilterSelectionStore();
    store.setItems(TIME_CHATS);

    store.setTimeFilter({
      preset: 'custom',
      nowMs: NOW,
      customAfterMs: NOW - 50 * DAY_MS,
      customBeforeMs: NOW - 20 * DAY_MS,
    });
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['month']);

    store.setTimeFilter({ preset: 'custom', nowMs: NOW, customBeforeMs: NOW - 20 * DAY_MS });
    expect(store.getVisibleItems().map((c) => c.chatId)).toEqual(['month', 'ancient']);
  });

  it('sorts by newest/oldest using updatedAt', () => {
    const store = new FilterSelectionStore();
    store.setItems(TIME_CHATS);

    expect(store.getSortOrder()).toBe('newest');
    expect(store.getVisibleItems().map((c) => c.chatId)[0]).toBe('fresh');

    store.setSortOrder('oldest');
    expect(store.getVisibleItems().map((c) => c.chatId)[0]).toBe('nodate');
  });

  it('filters by short_title chip', () => {
    const store = new FilterSelectionStore();
    store.setItems([
      makeChat('short', 'Hi'),
      makeChat('long', 'An extremely long conversation title that exceeds the chip limit'),
      makeChat('empty', ''),
    ]);

    store.setChip('short_title');
    const ids = store.getVisibleItems().map((c) => c.chatId);
    expect(ids).toContain('short');
    expect(ids).toContain('empty');
    expect(ids).not.toContain('long');

    store.setChip('none');
    expect(store.getVisibleItems()).toHaveLength(3);
  });

  it('selectAllUnpinned selects all non-pinned items with zero pinned selected', () => {
    const store = new FilterSelectionStore();
    store.setItems([
      makeChat('p1', 'Pinned One', true, NOW - 1),
      makeChat('p2', 'Pinned Two', true, NOW - 2),
      makeChat('n1', 'Normal One', false, NOW - 3),
      makeChat('n2', 'Normal Two', false, NOW - 4),
    ]);

    store.selectAllUnpinned();
    expect(store.getSelectedIds()).toEqual(['n1', 'n2']);

    const summary = store.getSelectionSummary();
    expect(summary.selectedPinnedCount).toBe(0);
    expect(summary.retainedPinnedCount).toBe(2);
  });

  it('getSelectionSummary reports accurate loaded/selected/pinned/retained counts', () => {
    const store = new FilterSelectionStore();
    store.setItems([
      makeChat('p1', 'Pinned One', true, NOW - 1),
      makeChat('p2', 'Pinned Two', true, NOW - 2),
      makeChat('n1', 'Normal One', false, NOW - 3),
      makeChat('n2', 'Normal Two', false, NOW - 4),
      makeChat('n3', 'Normal Three', false, NOW - 5),
    ]);

    store.toggleSelect('n1');
    store.toggleSelect('n2');

    const summary = store.getSelectionSummary();
    expect(summary.totalLoaded).toBe(5);
    expect(summary.selectedCount).toBe(2);
    expect(summary.selectedPinnedCount).toBe(0);
    expect(summary.retainedPinnedCount).toBe(2);
    expect(summary.retainedUnselectedCount).toBe(1);
  });
});
