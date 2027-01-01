import { runSerialQueue, type SerialQueueProgress, type SerialQueueResult } from '../queue/serialQueue';
import type { ChatItem } from '../shared/types';
import type { RpcInvoker } from './listChats';

export const DEFAULT_DELETE_RPC_ID = 'GzXR5e';

export interface DeleteQueueOptions {
  rpcId?: string;
  minDelayMs?: number;
  maxDelayMs?: number;
  maxRetries?: number;
  itemTimeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: SerialQueueProgress<ChatItem>) => void;
}

/**
 * Builds GzXR5e (/BardFrontendService.DeleteConversation) payload: ["c_<CID>"].
 */
export function buildDeleteChatPayload(chatId: string): [string] {
  return [chatId];
}

export async function deleteSingleChat(
  invokeRpc: RpcInvoker,
  chatId: string,
  rpcId: string = DEFAULT_DELETE_RPC_ID,
): Promise<void> {
  await invokeRpc(rpcId, buildDeleteChatPayload(chatId));
}

/**
 * Deletes a batch of conversations serially with 450ms +/- 150ms (300–600ms) jitter per PLAN V1.2.
 */
export function runDeleteQueue(
  items: ChatItem[],
  invokeRpc: RpcInvoker,
  options: DeleteQueueOptions = {},
): Promise<SerialQueueResult<ChatItem, void>> {
  const rpcId = options.rpcId ?? DEFAULT_DELETE_RPC_ID;
  return runSerialQueue(
    items,
    (item) => deleteSingleChat(invokeRpc, item.chatId, rpcId),
    {
      minDelayMs: options.minDelayMs ?? 300,
      maxDelayMs: options.maxDelayMs ?? 600,
      maxRetries: options.maxRetries ?? 2,
      itemTimeoutMs: options.itemTimeoutMs ?? 15000,
      signal: options.signal,
      onProgress: options.onProgress,
    },
  );
}

/**
 * Determines whether a delete batch triggers High-Risk Confirmation (PLAN V1.2 §1.5):
 * >= 20 chats OR contains any pinned chat.
 */
export function isHighRiskDeleteBatch(items: ChatItem[]): boolean {
  return items.length >= 20 || items.some((item) => item.isPinned);
}
