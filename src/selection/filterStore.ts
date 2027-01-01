import type { ChatItem } from '../shared/types';

export interface WindowSlice {
  items: ChatItem[];
  start: number;
  total: number;
  hasMore: boolean;
}

/**
 * Pure state store for Slice 2:
 * - Keyword & optional regex filtering
 * - Default Fail-Safe pinned protection lock
 * - Single toggle, select-all, invert, clear, and Shift+Click range selection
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

  private recomputeVisible(): void {
    const trimmed = this.query.trim();
    this.regexError = null;

    if (!trimmed) {
      this.visibleItems = this.allItems.slice();
      return;
    }

    if (this.useRegex) {
      try {
        const regex = new RegExp(trimmed, 'i');
        this.visibleItems = this.allItems.filter((item) => regex.test(item.title));
      } catch (err) {
        this.regexError = err instanceof Error ? err.message : '正则表达式语法错误';
        this.visibleItems = [];
      }
      return;
    }

    const lower = trimmed.toLowerCase();
    this.visibleItems = this.allItems.filter((item) =>
      item.title.toLowerCase().includes(lower),
    );
  }
}
