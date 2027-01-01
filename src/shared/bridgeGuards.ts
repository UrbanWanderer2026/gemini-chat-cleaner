import {
  BRIDGE_CHANNEL,
  type BridgeRequest,
  type BridgeResponse,
  type RpcErrorCode,
  type TogglePanelMessage,
} from './types';

const VALID_ERROR_CODES = new Set<string>([
  'AUTH_EXPIRED',
  'MISSING_CREDENTIALS',
  'INVALID_RPC_ID',
  'NETWORK_ERROR',
  'PARSE_ERROR',
  'BRIDGE_TIMEOUT',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function hasBridgeEnvelope(
  data: unknown,
  direction: 'ISOLATED_TO_MAIN' | 'MAIN_TO_ISOLATED',
): data is Record<string, unknown> {
  return (
    isRecord(data) &&
    data['channel'] === BRIDGE_CHANNEL &&
    data['direction'] === direction &&
    typeof data['requestId'] === 'string' &&
    data['requestId'].length > 0
  );
}

export function isSameWindowMessage(event: MessageEvent<unknown>): boolean {
  return event.source === window && event.origin === window.location.origin;
}

export function isValidBridgeRequest(data: unknown): data is BridgeRequest {
  if (!hasBridgeEnvelope(data, 'ISOLATED_TO_MAIN')) {
    return false;
  }

  if (data['type'] === 'PING') {
    return true;
  }

  if (data['type'] === 'RPC_CALL') {
    return typeof data['rpcId'] === 'string' && 'payload' in data;
  }

  return false;
}

export function isValidBridgeResponse(data: unknown): data is BridgeResponse {
  if (!hasBridgeEnvelope(data, 'MAIN_TO_ISOLATED')) {
    return false;
  }

  if (data['type'] === 'PONG') {
    return (
      data['ok'] === true &&
      typeof data['hasCredentials'] === 'boolean' &&
      typeof data['accountPath'] === 'string' &&
      typeof data['hl'] === 'string'
    );
  }

  if (data['type'] === 'RPC_RESULT') {
    if (data['ok'] === true) {
      return typeof data['rawText'] === 'string' && typeof data['httpStatus'] === 'number';
    }
    if (data['ok'] === false) {
      return (
        typeof data['errorCode'] === 'string' &&
        VALID_ERROR_CODES.has(data['errorCode']) &&
        typeof data['errorMessage'] === 'string' &&
        (data['httpStatus'] === undefined || typeof data['httpStatus'] === 'number')
      );
    }
  }

  return false;
}

export function isTogglePanelMessage(data: unknown): data is TogglePanelMessage {
  return isRecord(data) && 'type' in data && data['type'] === 'TOGGLE_PANEL';
}

export type { RpcErrorCode };
