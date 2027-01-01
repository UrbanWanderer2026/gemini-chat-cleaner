/**
 * Shared interface contracts across protocol, bridge, background, and UI layers.
 * Owned by Agent 1 (PM & Architect).
 */

export const BRIDGE_CHANNEL = 'GEMINI_CHAT_CLEANER_BRIDGE' as const;

export const SLICE1_RPC_IDS = {
  LIST_CHATS: 'MaZiqc',
} as const;

export type RpcErrorCode =
  | 'AUTH_EXPIRED'
  | 'MISSING_CREDENTIALS'
  | 'INVALID_RPC_ID'
  | 'NETWORK_ERROR'
  | 'PARSE_ERROR'
  | 'BRIDGE_TIMEOUT';

/**
 * Why a full-history load stopped. Shared by protocol layer and the UI
 * so the panel can render the exact termination reason and offer resume.
 */
export type LoadEndReason =
  | 'exhausted'
  | 'max_pages_reached'
  | 'cursor_loop'
  | 'aborted'
  | 'error';

export class RpcError extends Error {
  public readonly code: RpcErrorCode;
  public readonly status?: number;

  constructor(code: RpcErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'RpcError';
    this.code = code;
    this.status = status;
  }
}

export interface ChatItem {
  chatId: string;
  title: string;
  /** Epoch milliseconds (derived from MaZiqc item[5][0] * 1000). */
  updatedAt: number;
  /** Fail-Safe: true when explicitly pinned OR when pinned field format is unexpected. */
  isPinned: boolean;
  /** True when isPinned was conservatively set due to malformed/unknown pinned metadata. */
  pinnedUncertain: boolean;
  /** Raw chat type marker (e.g., 2 for standard conversation). */
  chatType: number | null;
}

export interface ListChatsPage {
  items: ChatItem[];
  nextCursor: string | null;
}

export interface WizCredentials {
  /** CSRF token (WIZ_global_data.SNlM0e) sent as form field `at`. */
  at: string;
  /** Build label (WIZ_global_data.cfb2h) sent as query param `bl`. */
  bl: string;
  /** Session ID (WIZ_global_data.FdrFJe) sent as query param `f.sid`. */
  fSid: string;
  /** Interface locale (WIZ_global_data.TuX5cc) sent as query param `hl`. */
  hl: string;
  /** Account path prefix: "" for default account or "/u/N" for multi-account. */
  accountPath: string;
}

export type BridgeRequest =
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: 'ISOLATED_TO_MAIN';
      requestId: string;
      type: 'PING';
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: 'ISOLATED_TO_MAIN';
      requestId: string;
      type: 'RPC_CALL';
      rpcId: string;
      payload: unknown;
    };

export type BridgeResponse =
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: 'MAIN_TO_ISOLATED';
      requestId: string;
      type: 'PONG';
      ok: true;
      hasCredentials: boolean;
      accountPath: string;
      /** Interface locale (WIZ_global_data.TuX5cc) for language detection. */
      hl: string;
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: 'MAIN_TO_ISOLATED';
      requestId: string;
      type: 'RPC_RESULT';
      ok: true;
      rawText: string;
      httpStatus: number;
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: 'MAIN_TO_ISOLATED';
      requestId: string;
      type: 'RPC_RESULT';
      ok: false;
      errorCode: RpcErrorCode;
      errorMessage: string;
      httpStatus?: number;
    };

export interface TogglePanelMessage {
  type: 'TOGGLE_PANEL';
}
