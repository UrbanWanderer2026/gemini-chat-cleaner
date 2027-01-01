import { describe, expect, it, vi } from 'vitest';
import {
  buildDeleteChatPayload,
  isHighRiskDeleteBatch,
  runDeleteQueue,
} from '../../src/protocol/deleteChat';
import type { ChatItem } from '../../src/shared/types';

function makeChat(id: string, isPinned = false): ChatItem {
  return {
    chatId: id,
    title: `Chat ${id}`,
    updatedAt: 1767139200000,
    isPinned,
    pinnedUncertain: false,
    chatType: 2,
  };
}

describe('deleteChat (GzXR5e)', () => {
  it('encodes delete payload as single-element array [chatId]', () => {
    expect(buildDeleteChatPayload('c_abc123')).toEqual(['c_abc123']);
  });

  it('flags batches with >=20 items or any pinned chat as high risk', () => {
    expect(isHighRiskDeleteBatch([makeChat('c_1'), makeChat('c_2')])).toBe(false);
    expect(isHighRiskDeleteBatch([makeChat('c_1', true)])).toBe(true);
    const twenty = Array.from({ length: 20 }, (_, i) => makeChat(`c_${i}`));
    expect(isHighRiskDeleteBatch(twenty)).toBe(true);
  });

  it('deletes chats serially via GzXR5e and isolates failures', async () => {
    const invokeRpc = vi.fn().mockImplementation(async (_rpcId: string, payload: unknown) => {
      const [id] = payload as [string];
      if (id === 'c_bad') {
        throw new Error('server rejected');
      }
      return [];
    });

    const result = await runDeleteQueue(
      [makeChat('c_1'), makeChat('c_bad'), makeChat('c_2')],
      invokeRpc,
      { minDelayMs: 0, maxDelayMs: 0, maxRetries: 0 },
    );

    expect(result.succeeded.map((s) => s.item.chatId)).toEqual(['c_1', 'c_2']);
    expect(result.failed.map((f) => f.item.chatId)).toEqual(['c_bad']);
  });
});
