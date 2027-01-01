import { parseBatchExecuteResponse } from '../protocol/batchexecute';
import { isSameWindowMessage, isValidBridgeResponse } from '../shared/bridgeGuards';
import {
  BRIDGE_CHANNEL,
  RpcError,
  type BridgeRequest,
  type BridgeResponse,
} from '../shared/types';

interface PendingEntry {
  resolve: (res: BridgeResponse) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const pendingRequests = new Map<string, PendingEntry>();
let listenerAttached = false;
let requestCounter = 0;

function generateRequestId(): string {
  requestCounter += 1;
  return `gcc_${Date.now()}_${requestCounter}`;
}

function ensureListener(): void {
  if (listenerAttached) {
    return;
  }
  listenerAttached = true;

  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (!isSameWindowMessage(event) || !isValidBridgeResponse(event.data)) {
      return;
    }

    const entry = pendingRequests.get(event.data.requestId);
    if (!entry) {
      return;
    }

    clearTimeout(entry.timer);
    pendingRequests.delete(event.data.requestId);
    entry.resolve(event.data);
  });
}

function sendBridgeRequest(
  request: BridgeRequest,
  timeoutMs: number,
): Promise<BridgeResponse> {
  ensureListener();

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingRequests.delete(request.requestId);
      reject(
        new RpcError(
          'BRIDGE_TIMEOUT',
          '与页面 MAIN world 桥接超时，请刷新 Gemini 页面后重试。',
        ),
      );
    }, timeoutMs);

    pendingRequests.set(request.requestId, { resolve, reject, timer });
    window.postMessage(request, window.location.origin);
  });
}

/**
 * Performs an async PING/PONG readiness handshake with mainWorld.ts
 * to eliminate injection timing races.
 */
export async function ensureMainWorldReady(
  maxAttempts = 8,
  attemptTimeoutMs = 400,
): Promise<{ hasCredentials: boolean; accountPath: string; hl: string }> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const res = await sendBridgeRequest(
        {
          channel: BRIDGE_CHANNEL,
          direction: 'ISOLATED_TO_MAIN',
          requestId: generateRequestId(),
          type: 'PING',
        },
        attemptTimeoutMs,
      );

      if (res.type === 'PONG' && res.ok) {
        return {
          hasCredentials: res.hasCredentials,
          accountPath: res.accountPath,
          hl: res.hl,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }

    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  throw (
    lastError ??
    new RpcError('BRIDGE_TIMEOUT', '未能连接页面主世界脚本，请刷新页面后重试。')
  );
}

/**
 * Sends a Gemini batchexecute RPC call through the MAIN world bridge
 * and decodes the wrb.fr response payload.
 */
export async function callGeminiRpc(
  rpcId: string,
  payload: unknown,
  options: { timeoutMs?: number } = {},
): Promise<unknown> {
  const timeoutMs = options.timeoutMs ?? 15000;

  const res = await sendBridgeRequest(
    {
      channel: BRIDGE_CHANNEL,
      direction: 'ISOLATED_TO_MAIN',
      requestId: generateRequestId(),
      type: 'RPC_CALL',
      rpcId,
      payload,
    },
    timeoutMs,
  );

  if (res.type !== 'RPC_RESULT') {
    throw new RpcError('PARSE_ERROR', '收到非预期的桥接响应类型。');
  }

  if (!res.ok) {
    throw new RpcError(res.errorCode, res.errorMessage, res.httpStatus);
  }

  return parseBatchExecuteResponse(res.rawText, rpcId);
}
