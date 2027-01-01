import { describe, expect, it } from 'vitest';
import { FilterSelectionStore } from '../../src/selection/filterStore';
import type { ChatItem } from '../../src/shared/types';

function makeChat(id: string, title: string, isPinned = false, updatedAt = 1767139200000): ChatItem {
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

    // Invalid regex must not throw; returns empty list and surfaces error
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

    // Unlock pinned protection -> now c_1 can be selected
    store.setProtectPinned(false);
    store.toggleSelect('c_1');
    expect(store.isSelected('c_1')).toBe(true);

    // Re-enabling pinned protection immediately deselects pinned items
    store.setProtectPinned(true);
    expect(store.isSelected('c_1')).toBe(false);
  });

  it('supports invertSelection and Shift+Click range selection respecting pinned lock', () => {
    const store = new FilterSelectionStore();
    store.setItems(SAMPLE_CHATS);

    // Click c_2, then Shift+Click c_4 -> selects c_2, c_3, c_4
    store.selectWithShift('c_2', false);
    store.selectWithShift('c_4', true);
    expect(store.getSelectedIds()).toEqual(['c_2', 'c_3', 'c_4']);

    // Invert selection on visible items (pinned c_1 remains unselected)
    store.invertVisibleSelection();
    expect(store.getSelectedIds()).toEqual(['c_5']);

    // Clear selection
    store.clearSelection();
    expect(store.getSelectedIds()).toEqual([]);
  });

  it('computes windowed slice bounds for large lists (1000+ items)', () => {
    const store = new FilterSelectionStore();
    const bigList = Array.from({ length: 1200 }, (_, i) =>
      makeChat(`c_${i}`, `Chat #${i}`),
    );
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
