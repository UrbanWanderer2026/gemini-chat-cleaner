import { RpcError } from '../shared/types';

const RPC_ID_REGEX = /^[A-Za-z0-9]{5,8}$/;
const XSSI_PREFIX = ")]}'";

/**
 * Validates that an rpcId matches the strict alphanumeric whitelist format.
 */
export function isValidRpcId(rpcId: string): boolean {
  return RPC_ID_REGEX.test(rpcId);
}

/**
 * Encodes a single batchexecute call into application/x-www-form-urlencoded body.
 * f.req MUST be a 3-layer nested array: [[[rpcId, jsonPayload, null, "generic"]]].
 */
export function encodeBatchExecuteForm(
  rpcId: string,
  payload: unknown,
  atToken: string,
): string {
  if (!isValidRpcId(rpcId)) {
    throw new RpcError('INVALID_RPC_ID', `Invalid rpcId format: ${rpcId}`);
  }

  const envelope = [[[rpcId, JSON.stringify(payload), null, 'generic']]];
  const params = new URLSearchParams();
  params.set('f.req', JSON.stringify(envelope));
  params.set('at', atToken);
  return params.toString();
}

/**
 * Parses Google's XSSI-prefixed, length-chunked batchexecute response
 * and extracts the decoded JSON payload for `expectedRpcId`.
 */
export function parseBatchExecuteResponse(
  rawText: string,
  expectedRpcId: string,
): unknown {
  const cleaned = rawText.startsWith(XSSI_PREFIX)
    ? rawText.slice(XSSI_PREFIX.length)
    : rawText;

  const lines = cleaned.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^\d+$/.test(line) || !line.startsWith('[')) {
      continue;
    }

    let parsedChunk: unknown;
    try {
      parsedChunk = JSON.parse(line);
    } catch {
      continue;
    }

    if (!Array.isArray(parsedChunk)) {
      continue;
    }

    for (const frame of parsedChunk) {
      if (!Array.isArray(frame) || frame[0] !== 'wrb.fr' || frame[1] !== expectedRpcId) {
        continue;
      }

      const wrbStatus = frame[5];
      if (isAuthExpiredStatus(wrbStatus)) {
        throw new RpcError(
          'AUTH_EXPIRED',
          'Gemini 会话鉴权已失效（wrb.fr 状态 7），请刷新页面后重试。',
        );
      }

      const dataStr = frame[2];
      if (typeof dataStr !== 'string') {
        throw new RpcError(
          'PARSE_ERROR',
          `RPC ${expectedRpcId} 返回空数据体（wrbStatus=${JSON.stringify(wrbStatus)}）。`,
        );
      }

      try {
        return JSON.parse(dataStr);
      } catch {
        throw new RpcError(
          'PARSE_ERROR',
          `RPC ${expectedRpcId} 内层 JSON 解析失败。`,
        );
      }
    }
  }

  throw new RpcError(
    'PARSE_ERROR',
    `响应中未找到匹配 ${expectedRpcId} 的 wrb.fr 数据帧。`,
  );
}

function isAuthExpiredStatus(wrbStatus: unknown): boolean {
  if (wrbStatus === 7) {
    return true;
  }
  if (Array.isArray(wrbStatus) && wrbStatus[0] === 7) {
    return true;
  }
  return false;
}
