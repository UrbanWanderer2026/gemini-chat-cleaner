import { RpcError } from '../shared/types';
import type { RpcInvoker } from './listChats';

export const DEFAULT_READ_CHAT_RPC_ID = 'hNvQHb';

export interface ChatTurn {
  responseId: string;
  userText: string;
  assistantText: string;
  timestampMs: number;
}

export interface ChatTranscript {
  chatId: string;
  title: string;
  updatedAt: number;
  turns: ChatTurn[];
}

/**
 * Builds the hNvQHb payload verified in Gate 0.
 */
export function buildReadChatPayload(chatId: string, maxTurns = 100): unknown[] {
  return [chatId, maxTurns, null, 1, [0], [4], null, 1];
}

/**
 * Parses hNvQHb response and reverses Gate 0's reverse-chronological turn array
 * into strict ascending chronological order for Markdown export.
 */
export function parseReadChatTurns(data: unknown): ChatTurn[] {
  if (!Array.isArray(data)) {
    throw new RpcError('PARSE_ERROR', 'hNvQHb 响应顶层结构不是数组。');
  }

  const rawTurns = data[0];
  if (rawTurns === null || rawTurns === undefined) {
    return [];
  }
  if (!Array.isArray(rawTurns)) {
    throw new RpcError('PARSE_ERROR', 'hNvQHb 响应 data[0] 不是轮次数组。');
  }

  const parsed: Array<{ turn: ChatTurn; originalIndex: number }> = [];

  for (let i = 0; i < rawTurns.length; i += 1) {
    const rawTurn = rawTurns[i];
    if (!Array.isArray(rawTurn)) {
      continue;
    }

    const ids = Array.isArray(rawTurn[0]) ? rawTurn[0] : [];
    const responseId = typeof ids[1] === 'string' ? ids[1] : `turn_${i}`;

    const userText = extractUserPrompt(rawTurn[2]);
    const assistantText = extractAssistantReply(rawTurn[3]);
    const timestampMs = extractTimestampMs(rawTurn[4]);

    parsed.push({
      turn: {
        responseId,
        userText,
        assistantText,
        timestampMs,
      },
      originalIndex: i,
    });
  }

  // Gate 0 verified: hNvQHb returns turns newest-first.
  // Sort ascending by timestampMs; when timestamps tie/missing, reverse original order.
  parsed.sort((a, b) => {
    if (a.turn.timestampMs !== b.turn.timestampMs) {
      return a.turn.timestampMs - b.turn.timestampMs;
    }
    return b.originalIndex - a.originalIndex;
  });

  return parsed.map((entry) => entry.turn);
}

export async function readChatTranscript(
  invokeRpc: RpcInvoker,
  chat: { chatId: string; title: string; updatedAt: number },
  rpcId: string = DEFAULT_READ_CHAT_RPC_ID,
): Promise<ChatTranscript> {
  const raw = await invokeRpc(rpcId, buildReadChatPayload(chat.chatId));
  const turns = parseReadChatTurns(raw);
  return {
    chatId: chat.chatId,
    title: chat.title,
    updatedAt: chat.updatedAt,
    turns,
  };
}

function extractUserPrompt(rawUserBlock: unknown): string {
  if (Array.isArray(rawUserBlock) && Array.isArray(rawUserBlock[0])) {
    const parts = rawUserBlock[0].filter((p): p is string => typeof p === 'string' && p.length > 0);
    if (parts.length > 0) {
      return parts.join('\n');
    }
  }
  return '[无纯文本提示词（可能包含附件或图片）]';
}

function extractAssistantReply(rawAssistantBlock: unknown): string {
  // Primary candidate block: turn[3][0][0] -> [rcId, [textParts...], ...]
  if (Array.isArray(rawAssistantBlock) && Array.isArray(rawAssistantBlock[0])) {
    const candidate = rawAssistantBlock[0][0];
    if (Array.isArray(candidate)) {
      const contentSlot = candidate[1];
      if (Array.isArray(contentSlot)) {
        const texts = contentSlot.filter((p): p is string => typeof p === 'string' && p.length > 0);
        if (texts.length > 0) {
          return texts.join('\n\n');
        }
      } else if (typeof contentSlot === 'string' && contentSlot.length > 0) {
        return contentSlot;
      }
    }
  }
  return '[无纯文本回复内容（可能包含富媒体或卡片组件）]';
}

function extractTimestampMs(rawTs: unknown): number {
  if (Array.isArray(rawTs) && typeof rawTs[0] === 'number' && Number.isFinite(rawTs[0])) {
    return rawTs[0] * 1000;
  }
  return 0;
}
