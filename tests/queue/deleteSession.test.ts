import { describe, expect, it } from 'vitest';
import {
  formatDeletionSummaryText,
  reconcileDeleteSession,
} from '../../src/queue/deleteSession';
import type { ChatItem } from '../../src/shared/types';

function chat(id: string, title: string, updatedAt = 1767139200000): ChatItem {
  return { chatId: id, title, updatedAt, isPinned: false, pinnedUncertain: false, chatType: 2 };
}

describe('reconcileDeleteSession', () => {
  it('removes succeeded ids and keeps failed + unreached (aborted) ids selected', () => {
    const remaining = reconcileDeleteSession(
      ['a', 'b', 'c', 'd', 'e'],
      {
        succeeded: [{ item: { chatId: 'a' } }, { item: { chatId: 'c' } }],
        failed: [{ item: { chatId: 'b' } }],
        aborted: true,
      },
    );
    expect(remaining).toEqual(['b', 'd', 'e']);
  });

  it('keeps all ids when nothing succeeded', () => {
    const remaining = reconcileDeleteSession(['a', 'b'], {
      succeeded: [],
      failed: [{ item: { chatId: 'a' } }, { item: { chatId: 'b' } }],
      aborted: true,
    });
    expect(remaining).toEqual(['a', 'b']);
  });

  it('returns empty when every requested id succeeded', () => {
    const remaining = reconcileDeleteSession(['a', 'b'], {
      succeeded: [{ item: { chatId: 'a' } }, { item: { chatId: 'b' } }],
      failed: [],
      aborted: false,
    });
    expect(remaining).toEqual([]);
  });

  it('deduplicates the remaining list while preserving first-seen order', () => {
    const remaining = reconcileDeleteSession(['a', 'b', 'a', 'c'], {
      succeeded: [],
      failed: [],
      aborted: true,
    });
    expect(remaining).toEqual(['a', 'b', 'c']);
  });
});

function localStamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

describe('formatDeletionSummaryText', () => {
  it('renders Chinese summary with account, count and per-chat timestamp lines', () => {
    const t1 = 1767139200000;
    const t2 = 1767225600000;
    const text = formatDeletionSummaryText(
      [chat('c_1', 'Alpha Plan', t1), chat('c_2', 'Beta Notes', t2)],
      '/u/1/',
      'zh-CN',
    );
    expect(text).toContain('Gemini 对话清理 — 待删除清单');
    expect(text).toContain('账号: /u/1/');
    expect(text).toContain('共 2 条');
    expect(text).toContain(`1. [${localStamp(t1)}] Alpha Plan`);
    expect(text).toContain(`2. [${localStamp(t2)}] Beta Notes`);
  });

  it('formats timestamps in local wall-clock time (same as panel list), not UTC', () => {
    const localMs = new Date(2027, 0, 1, 21, 10).getTime();
    const text = formatDeletionSummaryText([chat('c_1', 'Local Time', localMs)], '', 'zh-CN');
    expect(text).toContain('1. [2027-01-01 21:10] Local Time');
  });

  it('renders English summary', () => {
    const text = formatDeletionSummaryText([chat('c_1', 'Alpha Plan')], 'Default account', 'en');
    expect(text).toContain('Gemini Chat Cleaner — Deletion List');
    expect(text).toContain('Account: Default account');
    expect(text).toContain('Total: 1');
  });

  it('formats unknown timestamps safely without throwing', () => {
    const text = formatDeletionSummaryText([chat('c_1', 'Broken Date', Number.NaN)], '', 'en');
    expect(text).toContain('[----] Broken Date');
  });
});
