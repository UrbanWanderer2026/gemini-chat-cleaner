import { buildBatchExecuteUrl, extractAccountPath } from '../protocol/accountPath';
import { encodeBatchExecuteForm, isValidRpcId } from '../protocol/batchexecute';
import {
  BRIDGE_CHANNEL,
  DEFAULT_RPC_IDS,
  type BridgeRequest,
  type BridgeResponse,
  type RpcErrorCode,
  type WizCredentials,
} from '../shared/types';

declare global {
  interface Window {
    WIZ_global_data?: Record<string, unknown>;
    __GEMINI_CHAT_CLEANER_MAIN_LOADED__?: boolean;
  }
}

const BASE_ALLOWED_RPC_IDS = new Set<string>(Object.values(DEFAULT_RPC_IDS));

/**
 * Incrementing _reqid counter matching Google's batchexecute convention
 * (random 4-digit seed, incremented by 100000 per request).
 */
let currentReqId = 100000 + Math.floor(Math.random() * 9000);

function nextReqId(): number {
  currentReqId += 100000;
  return currentReqId;
}

function readWizCredentials(): WizCredentials | null {
  const wiz = window.WIZ_global_data;
  if (!wiz || typeof wiz !== 'object') {
    return null;
  }

  const at = typeof wiz['SNlM0e'] === 'string' ? wiz['SNlM0e'] : '';
  const bl = typeof wiz['cfb2h'] === 'string' ? wiz['cfb2h'] : '';
  const fSid = typeof wiz['FdrFJe'] === 'string' ? wiz['FdrFJe'] : '';
  const hl = typeof wiz['TuX5cc'] === 'string' ? wiz['TuX5cc'] : 'en';

  if (!at || !bl || !fSid) {
    return null;
  }

  return {
    at,
    bl,
    fSid,
    hl,
    accountPath: extractAccountPath(window.location.pathname),
  };
}

function isAllowedRpcId(rpcId: string, extraAllowed?: string[]): boolean {
  if (!isValidRpcId(rpcId)) {
    return false;
  }
  if (BASE_ALLOWED_RPC_IDS.has(rpcId)) {
    return true;
  }
  if (Array.isArray(extraAllowed)) {
    return extraAllowed.some((candidate) => candidate === rpcId && isValidRpcId(candidate));
  }
  return false;
}

function postResponse(response: BridgeResponse): void {
  window.postMessage(response, window.location.origin);
}

function postRpcError(
  requestId: string,
  errorCode: RpcErrorCode,
  errorMessage: string,
  httpStatus?: number,
): void {
  postResponse({
    channel: BRIDGE_CHANNEL,
    direction: 'MAIN_TO_ISOLATED',
    requestId,
    type: 'RPC_RESULT',
    ok: false,
    errorCode,
    errorMessage,
    httpStatus,
  });
}

async function handleRpcCall(
  requestId: string,
  rpcId: string,
  payload: unknown,
  allowedRpcIds?: string[],
): Promise<void> {
  if (!isAllowedRpcId(rpcId, allowedRpcIds)) {
    postRpcError(requestId, 'INVALID_RPC_ID', `未授权或格式非法的 rpcId: ${rpcId}`);
    return;
  }

  const creds = readWizCredentials();
  if (!creds) {
    postRpcError(
      requestId,
      'MISSING_CREDENTIALS',
      '未能读取 Gemini 页面凭证（WIZ_global_data.SNlM0e 缺失），请确认已登录并刷新页面。',
    );
    return;
  }

  try {
    const url = buildBatchExecuteUrl(creds, rpcId, nextReqId());
    const body = encodeBatchExecuteForm(rpcId, payload, creds.at);

    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'x-same-domain': '1',
      },
      body,
    });

    const rawText = await response.text();
    if (!response.ok) {
      const code: RpcErrorCode =
        response.status === 401 || response.status === 403 ? 'AUTH_EXPIRED' : 'NETWORK_ERROR';
      postRpcError(
        requestId,
        code,
        `Gemini RPC 请求失败（HTTP ${response.status}），请刷新页面或稍后重试。`,
        response.status,
      );
      return;
    }

    postResponse({
      channel: BRIDGE_CHANNEL,
      direction: 'MAIN_TO_ISOLATED',
      requestId,
      type: 'RPC_RESULT',
      ok: true,
      rawText,
      httpStatus: response.status,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    postRpcError(requestId, 'NETWORK_ERROR', `网络请求异常：${message}`);
  }
}

function isValidBridgeRequest(data: unknown): data is BridgeRequest {
  if (!data || typeof data !== 'object') {
    return false;
  }
  const obj = data as Record<string, unknown>;
  return (
    obj['channel'] === BRIDGE_CHANNEL &&
    obj['direction'] === 'ISOLATED_TO_MAIN' &&
    typeof obj['requestId'] === 'string' &&
    (obj['type'] === 'PING' || obj['type'] === 'RPC_CALL')
  );
}

function initMainWorldBridge(): void {
  if (window.__GEMINI_CHAT_CLEANER_MAIN_LOADED__) {
    return;
  }
  window.__GEMINI_CHAT_CLEANER_MAIN_LOADED__ = true;

  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.source !== window || event.origin !== window.location.origin) {
      return;
    }
    if (!isValidBridgeRequest(event.data)) {
      return;
    }

    const req = event.data;
    if (req.type === 'PING') {
      const creds = readWizCredentials();
      postResponse({
        channel: BRIDGE_CHANNEL,
        direction: 'MAIN_TO_ISOLATED',
        requestId: req.requestId,
        type: 'PONG',
        ok: true,
        hasCredentials: creds !== null,
        accountPath: creds ? creds.accountPath : extractAccountPath(window.location.pathname),
      });
      return;
    }

    void handleRpcCall(req.requestId, req.rpcId, req.payload, req.allowedRpcIds);
  });
}

initMainWorldBridge();
