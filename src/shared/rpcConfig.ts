import { isValidRpcId } from '../protocol/batchexecute';

export interface RpcIdConfig {
  listChats: string;
  readChat: string;
  deleteChat: string;
}

export const DEFAULT_RPC_CONFIG: RpcIdConfig = {
  listChats: 'MaZiqc',
  readChat: 'hNvQHb',
  deleteChat: 'GzXR5e',
};

export const RPC_OVERRIDE_STORAGE_KEY = 'gcc_rpc_overrides_v1';

/**
 * Validates and merges optional user hot-overrides with safe defaults.
 * Any invalid rpcId (not matching /^[A-Za-z0-9]{5,8}$/) falls back to default.
 */
export function resolveRpcConfig(overrides?: Partial<RpcIdConfig> | null): RpcIdConfig {
  return {
    listChats:
      overrides?.listChats && isValidRpcId(overrides.listChats)
        ? overrides.listChats
        : DEFAULT_RPC_CONFIG.listChats,
    readChat:
      overrides?.readChat && isValidRpcId(overrides.readChat)
        ? overrides.readChat
        : DEFAULT_RPC_CONFIG.readChat,
    deleteChat:
      overrides?.deleteChat && isValidRpcId(overrides.deleteChat)
        ? overrides.deleteChat
        : DEFAULT_RPC_CONFIG.deleteChat,
  };
}

export function loadRpcConfigFromStorage(storage: Pick<Storage, 'getItem'>): RpcIdConfig {
  try {
    const raw = storage.getItem(RPC_OVERRIDE_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_RPC_CONFIG };
    }
    const parsed = JSON.parse(raw) as Partial<RpcIdConfig>;
    return resolveRpcConfig(parsed);
  } catch {
    return { ...DEFAULT_RPC_CONFIG };
  }
}

export function saveRpcConfigToStorage(
  storage: Pick<Storage, 'setItem'>,
  overrides: Partial<RpcIdConfig>,
): RpcIdConfig {
  const resolved = resolveRpcConfig(overrides);
  try {
    storage.setItem(RPC_OVERRIDE_STORAGE_KEY, JSON.stringify(resolved));
  } catch {
    // Ignore quota/storage restrictions gracefully
  }
  return resolved;
}
