import type { ChatItem } from '../shared/types';

/** Minimal structural contract so reconcile/format stay decoupled from serialQueue internals. */
interface ChatLike {
  chatId: string;
}

export interface ReconcileQueueResult<T extends ChatLike> {
  succeeded: Array<{ item: T; value?: unknown }>;
  failed: Array<{ item: T; error?: unknown }>;
  aborted: boolean;
}

/**
 * Reconciles a delete queue result against the ids the user originally
 * requested. Succeeded ids are dropped; failed ids and any ids that were never
 * reached (because the queue was aborted) remain selected for a future retry.
 */
export function reconcileDeleteSession<T extends ChatLike>(
  requestedIds: string[],
  queueResult: ReconcileQueueResult<T>,
): string[] {
  const succeededIds = new Set(queueResult.succeeded.map((s) => s.item.chatId));
  const seen = new Set<string>();
  const remaining: string[] = [];

  for (const id of requestedIds) {
    if (succeededIds.has(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    remaining.push(id);
  }

  return remaining;
}

function formatTimestamp(epochMs: number): string {
  const date = new Date(epochMs);
  if (Number.isNaN(date.getTime())) {
    return '----';
  }
  // Local wall-clock time, matching the timestamps rendered in the panel list
  // (toISOString() would print UTC and drift by the local offset, e.g. 8h in UTC+8).
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Produces a plain-text title + timestamp summary of the chats about to be
 * deleted, so the user can copy it to the clipboard before confirming.
 */
export function formatDeletionSummaryText(
  chats: ChatItem[],
  accountLabel: string,
  locale: 'zh-CN' | 'en',
): string {
  const isZh = locale === 'zh-CN';
  const header = isZh ? 'Gemini 对话清理 — 待删除清单' : 'Gemini Chat Cleaner — Deletion List';
  const account = isZh ? `账号: ${accountLabel}` : `Account: ${accountLabel}`;
  const count = isZh ? `共 ${chats.length} 条` : `Total: ${chats.length}`;

  const lines: string[] = [header, account, count, '─'.repeat(28)];
  chats.forEach((chat, idx) => {
    lines.push(`${idx + 1}. [${formatTimestamp(chat.updatedAt)}] ${chat.title}`);
  });

  return lines.join('\n');
}
