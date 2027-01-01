import { isValidRpcId } from './batchexecute';
import { buildListChatsPayload, parseListChatsPage, type RpcInvoker } from './listChats';
import { RpcError, type RpcErrorCode } from '../shared/types';

/** DevTools Network filter keyword for the same-origin batchexecute endpoint. */
export const BATCHEXECUTE_DEVTOOLS_FILTER = 'batchexecute';

export interface ProbeResult {
  ok: boolean;
  itemCount: number;
  errorCode?: RpcErrorCode;
  errorMessage?: string;
}

export interface ProbeOptions {
  signal?: AbortSignal;
}

/**
 * Single, read-only (pageSize=1) connectivity probe for the list RPC id.
 * It validates the rpcId format BEFORE issuing any request, then parses the
 * result through the same MaZiqc schema as the full loader so the diagnostic
 * exercises the real code path without mutating or deleting anything.
 */
export async function probeListConnectivity(
  invokeRpc: RpcInvoker,
  rpcId: string,
  options: ProbeOptions = {},
): Promise<ProbeResult> {
  if (!isValidRpcId(rpcId)) {
    throw new RpcError('INVALID_RPC_ID', `Invalid rpcId format: ${rpcId}`);
  }

  try {
    const raw = await invokeRpc(rpcId, buildListChatsPayload(1, null));

    if (options.signal?.aborted) {
      return { ok: false, itemCount: 0, errorCode: 'BRIDGE_TIMEOUT', errorMessage: 'Aborted' };
    }

    const page = parseListChatsPage(raw);
    return { ok: true, itemCount: page.items.length };
  } catch (err) {
    if (err instanceof RpcError) {
      return { ok: false, itemCount: 0, errorCode: err.code, errorMessage: err.message };
    }
    return {
      ok: false,
      itemCount: 0,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}
