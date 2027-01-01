import { buildBatchExecuteUrl, extractAccountPath } from '../protocol/accountPath';
import { encodeBatchExecuteForm, isValidRpcId } from '../protocol/batchexecute';
import { isSameWindowMessage, isValidBridgeRequest } from '../shared/bridgeGuards';
import { loadRpcConfigFromStorage } from '../shared/rpcConfig';
import {
  BRIDGE_CHANNEL,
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

/**
 * Dynamic RPC whitelist resolved internally from same-origin validated config
 * (supports settings hot-override while enforcing /^[A-Za-z0-9]{5,8}$/).
 */
function isAllowedRpcId(rpcId: string): boolean {
  if (!isValidRpcId(rpcId)) {
    return false;
  }
  const cfg = loadRpcConfigFromStorage(window.localStorage);
  return rpcId === cfg.listChats || rpcId === cfg.readChat || rpcId === cfg.deleteChat;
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
): Promise<void> {
  if (!isAllowedRpcId(rpcId)) {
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

function initMainWorldBridge(): void {
  if (window.__GEMINI_CHAT_CLEANER_MAIN_LOADED__) {
    return;
  }
  window.__GEMINI_CHAT_CLEANER_MAIN_LOADED__ = true;

  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (!isSameWindowMessage(event) || !isValidBridgeRequest(event.data)) {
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
        hl: creds ? creds.hl : 'en',
      });
      return;
    }

    void handleRpcCall(req.requestId, req.rpcId, req.payload);
  });
}

initMainWorldBridge();
