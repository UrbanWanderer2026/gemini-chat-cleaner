import type { ChatItem } from '../shared/types';

export interface WindowSlice {
  items: ChatItem[];
  start: number;
  total: number;
  hasMore: boolean;
}

export type TimePreset = 'all' | 'older_7d' | 'older_30d' | 'older_90d' | 'custom';
export type SortOrder = 'newest' | 'oldest';
export type QuickChip = 'none' | 'short_title';

export interface TimeFilter {
  preset: TimePreset;
  /** Reference "now" for age calculations (injectable for deterministic tests). */
  nowMs: number;
  /** Custom range lower bound (inclusive), epoch ms. */
  customAfterMs?: number;
  /** Custom range upper bound (inclusive), epoch ms. */
  customBeforeMs?: number;
}

export interface SelectionSummary {
  totalLoaded: number;
  selectedCount: number;
  selectedPinnedCount: number;
  retainedPinnedCount: number;
  retainedUnselectedCount: number;
}

export const SHORT_TITLE_MAX_LENGTH = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Pure state store for Slice 2:
 * - Keyword & optional regex filtering
 * - Time-range presets + custom range + sort order + quick chips
 * - Default Fail-Safe pinned protection lock
 * - Single toggle, select-all, select-all-unpinned, invert, clear, Shift range
 * - Windowed pagination slicing for 60fps rendering on 1,000+ conversations
 */
export class FilterSelectionStore {
  private allItems: ChatItem[] = [];
  private visibleItems: ChatItem[] = [];
  private readonly selectedIds = new Set<string>();
  private query = '';
  private useRegex = false;
  private regexError: string | null = null;
  private protectPinned = true;
  private lastAnchorId: string | null = null;
  private timeFilter: TimeFilter = { preset: 'all', nowMs: Date.now() };
  private sortOrder: SortOrder = 'newest';
  private chip: QuickChip = 'none';

  public setItems(items: ChatItem[]): void {
    this.allItems = items.slice();
    const validIds = new Set(items.map((item) => item.chatId));
    for (const id of Array.from(this.selectedIds)) {
      if (!validIds.has(id)) {
        this.selectedIds.delete(id);
      }
    }
    this.recomputeVisible();
    this.enforcePinnedProtection();
  }

  public getAllItems(): ChatItem[] {
    return this.allItems;
  }

  public getVisibleItems(): ChatItem[] {
    return this.visibleItems;
  }

  public getWindowSlice(offset: number, limit: number): WindowSlice {
    const safeOffset = Math.max(0, offset);
    const safeLimit = Math.max(1, limit);
    const sliced = this.visibleItems.slice(safeOffset, safeOffset + safeLimit);
    return {
      items: sliced,
      start: safeOffset,
      total: this.visibleItems.length,
      hasMore: safeOffset + sliced.length < this.visibleItems.length,
    };
  }

  public setQuery(query: string): void {
    this.query = query;
    this.recomputeVisible();
  }

  public getQuery(): string {
    return this.query;
  }

  public setUseRegex(useRegex: boolean): void {
    this.useRegex = useRegex;
    this.recomputeVisible();
  }

  public isUseRegex(): boolean {
    return this.useRegex;
  }

  public getRegexError(): string | null {
    return this.regexError;
  }

  public setTimeFilter(filter: TimeFilter): void {
    this.timeFilter = filter;
    this.recomputeVisible();
  }

  public getTimeFilter(): TimeFilter {
    return this.timeFilter;
  }

  public setSortOrder(order: SortOrder): void {
    this.sortOrder = order;
    this.recomputeVisible();
  }

  public getSortOrder(): SortOrder {
    return this.sortOrder;
  }

  public setChip(chip: QuickChip): void {
    this.chip = chip;
    this.recomputeVisible();
  }

  public getChip(): QuickChip {
    return this.chip;
  }

  public setProtectPinned(protectPinned: boolean): void {
    this.protectPinned = protectPinned;
    this.enforcePinnedProtection();
  }

  public isProtectPinned(): boolean {
    return this.protectPinned;
  }

  public isSelectable(item: ChatItem): boolean {
    return !(this.protectPinned && item.isPinned);
  }

  public isSelected(chatId: string): boolean {
    return this.selectedIds.has(chatId);
  }

  public getSelectedIds(): string[] {
    return this.allItems
      .filter((item) => this.selectedIds.has(item.chatId))
      .map((item) => item.chatId);
  }

  public getSelectedItems(): ChatItem[] {
    return this.allItems.filter((item) => this.selectedIds.has(item.chatId));
  }

  public getSelectedCount(): number {
    return this.selectedIds.size;
  }

  public toggleSelect(chatId: string): void {
    const item = this.allItems.find((c) => c.chatId === chatId);
    if (!item || !this.isSelectable(item)) {
      return;
    }

    if (this.selectedIds.has(chatId)) {
      this.selectedIds.delete(chatId);
    } else {
      this.selectedIds.add(chatId);
    }
    this.lastAnchorId = chatId;
  }

  public selectWithShift(chatId: string, shiftKey: boolean): void {
    if (!shiftKey || !this.lastAnchorId) {
      this.toggleSelect(chatId);
      return;
    }

    const startIdx = this.visibleItems.findIndex((c) => c.chatId === this.lastAnchorId);
    const endIdx = this.visibleItems.findIndex((c) => c.chatId === chatId);

    if (startIdx === -1 || endIdx === -1) {
      this.toggleSelect(chatId);
      return;
    }

    const [from, to] = startIdx <= endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
    for (let i = from; i <= to; i += 1) {
      const item = this.visibleItems[i];
      if (this.isSelectable(item)) {
        this.selectedIds.add(item.chatId);
      }
    }
    this.lastAnchorId = chatId;
  }

  public selectAllVisible(): void {
    for (const item of this.visibleItems) {
      if (this.isSelectable(item)) {
        this.selectedIds.add(item.chatId);
      }
    }
  }

  /**
   * Selects every non-pinned item across ALL loaded conversations (not just
   * the visible window), guaranteeing zero pinned chats are selected.
   */
  public selectAllUnpinned(): void {
    for (const item of this.allItems) {
      if (!item.isPinned) {
        this.selectedIds.add(item.chatId);
      }
    }
    this.lastAnchorId = null;
  }

  public invertVisibleSelection(): void {
    for (const item of this.visibleItems) {
      if (!this.isSelectable(item)) {
        continue;
      }
      if (this.selectedIds.has(item.chatId)) {
        this.selectedIds.delete(item.chatId);
      } else {
        this.selectedIds.add(item.chatId);
      }
    }
  }

  public clearSelection(): void {
    this.selectedIds.clear();
    this.lastAnchorId = null;
  }

  public removeItemsByIds(deletedIds: Set<string>): void {
    if (deletedIds.size === 0) {
      return;
    }
    this.allItems = this.allItems.filter((item) => !deletedIds.has(item.chatId));
    for (const id of deletedIds) {
      this.selectedIds.delete(id);
    }
    this.recomputeVisible();
  }

  public getSelectionSummary(): SelectionSummary {
    let selectedCount = 0;
    let selectedPinnedCount = 0;
    let retainedPinnedCount = 0;
    let retainedUnselectedCount = 0;

    for (const item of this.allItems) {
      const selected = this.selectedIds.has(item.chatId);
      if (selected) {
        selectedCount += 1;
        if (item.isPinned) {
          selectedPinnedCount += 1;
        }
      } else if (item.isPinned) {
        retainedPinnedCount += 1;
      } else {
        retainedUnselectedCount += 1;
      }
    }

    return {
      totalLoaded: this.allItems.length,
      selectedCount,
      selectedPinnedCount,
      retainedPinnedCount,
      retainedUnselectedCount,
    };
  }

  private enforcePinnedProtection(): void {
    if (!this.protectPinned) {
      return;
    }
    for (const item of this.allItems) {
      if (item.isPinned) {
        this.selectedIds.delete(item.chatId);
      }
    }
  }

  private matchesTimeFilter(item: ChatItem): boolean {
    const filter = this.timeFilter;
    if (filter.preset === 'all') {
      return true;
    }
    // Safety: items without a valid updatedAt never match an age/custom filter
    // (better to skip deletion than to delete something of unknown age).
    if (!item.updatedAt || !Number.isFinite(item.updatedAt) || item.updatedAt <= 0) {
      return false;
    }

    const now = filter.nowMs;
    switch (filter.preset) {
      case 'older_7d':
        return item.updatedAt < now - 7 * DAY_MS;
      case 'older_30d':
        return item.updatedAt < now - 30 * DAY_MS;
      case 'older_90d':
        return item.updatedAt < now - 90 * DAY_MS;
      case 'custom':
        if (filter.customAfterMs !== undefined && item.updatedAt < filter.customAfterMs) {
          return false;
        }
        if (filter.customBeforeMs !== undefined && item.updatedAt > filter.customBeforeMs) {
          return false;
        }
        return true;
      default:
        return true;
    }
  }

  private matchesChip(item: ChatItem): boolean {
    if (this.chip === 'none') {
      return true;
    }
    if (this.chip === 'short_title') {
      return item.title.trim().length <= SHORT_TITLE_MAX_LENGTH;
    }
    return true;
  }

  private recomputeVisible(): void {
    const trimmed = this.query.trim();
    this.regexError = null;

    let list = this.allItems.filter((item) => this.matchesTimeFilter(item));
    list = list.filter((item) => this.matchesChip(item));

    if (trimmed) {
      if (this.useRegex) {
        try {
          const regex = new RegExp(trimmed, 'i');
          list = list.filter((item) => regex.test(item.title));
        } catch (err) {
          this.regexError = err instanceof Error ? err.message : '正则表达式语法错误';
          list = [];
        }
      } else {
        const lower = trimmed.toLowerCase();
        list = list.filter((item) => item.title.toLowerCase().includes(lower));
      }
    }

    this.visibleItems = this.sortItems(list);
  }

  private sortItems(list: ChatItem[]): ChatItem[] {
    const sorted = list.slice();
    const newestFirst = this.sortOrder === 'newest';
    sorted.sort((a, b) => {
      const diff = newestFirst ? b.updatedAt - a.updatedAt : a.updatedAt - b.updatedAt;
      if (diff !== 0) {
        return diff;
      }
      return a.title.localeCompare(b.title);
    });
    return sorted;
  }
}
