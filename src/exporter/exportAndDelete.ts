import { runDeleteQueue } from '../protocol/deleteChat';
import type { RpcInvoker } from '../protocol/listChats';
import {
  DEFAULT_READ_CHAT_RPC_ID,
  readChatTranscript,
  type ChatTranscript,
} from '../protocol/readChat';
import {
  runSerialQueue,
  type SerialQueueProgress,
  type SerialQueueResult,
} from '../queue/serialQueue';
import type { ChatItem } from '../shared/types';
import { createStoreZip } from './storeZip';
import { buildSafeMarkdownFilename, transcriptToMarkdown } from './toMarkdown';

export const LARGE_EXPORT_WARNING_THRESHOLD = 100;
export const BLOB_REVOKE_DELAY_MS = 60_000;

export interface ExportBatchOptions {
  readRpcId?: string;
  minDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: SerialQueueProgress<ChatItem>) => void;
}

export interface ExportBatchResult {
  zipBytes: Uint8Array;
  fileCount: number;
  failed: Array<{ item: ChatItem; error: Error }>;
  aborted: boolean;
}

export interface ExportAndDeleteOptions {
  readRpcId?: string;
  deleteRpcId?: string;
  exportMinDelayMs?: number;
  exportMaxDelayMs?: number;
  deleteMinDelayMs?: number;
  deleteMaxDelayMs?: number;
  signal?: AbortSignal;
  onExportProgress?: (progress: SerialQueueProgress<ChatItem>) => void;
  onDeleteProgress?: (progress: SerialQueueProgress<ChatItem>) => void;
  onZipReady: (zipBytes: Uint8Array, filename: string) => void;
}

export interface ExportAndDeleteResult {
  exportResult: ExportBatchResult;
  deleteResult: SerialQueueResult<ChatItem, void> | null;
  blockedDeletionDueToExportFailure: boolean;
}

/**
 * Exports selected chats to a Store-mode Markdown ZIP archive using 300ms +/- 100ms
 * (200–400ms) rate-limited serial queue per PLAN V1.2 §1.4.
 */
export async function exportChatsToZip(
  items: ChatItem[],
  invokeRpc: RpcInvoker,
  options: ExportBatchOptions = {},
): Promise<ExportBatchResult> {
  const readRpcId = options.readRpcId ?? DEFAULT_READ_CHAT_RPC_ID;

  const queueResult = await runSerialQueue<ChatItem, ChatTranscript>(
    items,
    (item) => readChatTranscript(invokeRpc, item, readRpcId),
    {
      minDelayMs: options.minDelayMs ?? 200,
      maxDelayMs: options.maxDelayMs ?? 400,
      maxRetries: 2,
      signal: options.signal,
      onProgress: options.onProgress,
    },
  );

  const entries = queueResult.succeeded.map(({ value }) => ({
    filename: buildSafeMarkdownFilename(value),
    content: transcriptToMarkdown(value),
  }));

  const zipBytes = createStoreZip(entries);

  return {
    zipBytes,
    fileCount: entries.length,
    failed: queueResult.failed,
    aborted: queueResult.aborted,
  };
}

/**
 * Export-then-Delete workflow (PLAN V1.2 Slice 4):
 * - Exports all chats first and triggers ZIP download.
 * - Strictly BLOCKS deletion if any export fails or if aborted mid-export.
 */
export async function runExportAndDelete(
  items: ChatItem[],
  invokeRpc: RpcInvoker,
  options: ExportAndDeleteOptions,
): Promise<ExportAndDeleteResult> {
  const exportResult = await exportChatsToZip(items, invokeRpc, {
    readRpcId: options.readRpcId,
    minDelayMs: options.exportMinDelayMs,
    maxDelayMs: options.exportMaxDelayMs,
    signal: options.signal,
    onProgress: options.onExportProgress,
  });

  if (exportResult.aborted || exportResult.failed.length > 0) {
    return {
      exportResult,
      deleteResult: null,
      blockedDeletionDueToExportFailure: true,
    };
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  options.onZipReady(exportResult.zipBytes, `gemini-chats-backup-${stamp}.zip`);

  const deleteResult = await runDeleteQueue(items, invokeRpc, {
    rpcId: options.deleteRpcId,
    minDelayMs: options.deleteMinDelayMs,
    maxDelayMs: options.deleteMaxDelayMs,
    signal: options.signal,
    onProgress: options.onDeleteProgress,
  });

  return {
    exportResult,
    deleteResult,
    blockedDeletionDueToExportFailure: false,
  };
}

/**
 * Triggers browser download with 60s delayed ObjectURL revocation to prevent truncation
 * on large ZIP archives (PLAN V1.2 §1.3).
 */
export function triggerZipDownload(zipBytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);
  const blob = new Blob([copy.buffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), BLOB_REVOKE_DELAY_MS);
}
