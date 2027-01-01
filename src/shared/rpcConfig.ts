import { isValidRpcId } from '../protocol/batchexecute';
import { loadUserPrefs, saveUserPrefs } from './prefs';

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

/**
 * Loads the rpcId config from the unified `gcc_v2_` prefs namespace.
 */
export function loadRpcConfigFromStorage(storage: Pick<Storage, 'getItem'>): RpcIdConfig {
  const prefs = loadUserPrefs(storage);
  return resolveRpcConfig({
    listChats: prefs.rpcOverrides.list,
    readChat: prefs.rpcOverrides.read,
    deleteChat: prefs.rpcOverrides.delete,
  });
}

/**
 * Persists rpcId overrides into the unified `gcc_v2_` prefs namespace while
 * preserving other prefs (locale / floating button).
 */
export function saveRpcConfigToStorage(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  overrides: Partial<RpcIdConfig>,
): RpcIdConfig {
  const prefs = loadUserPrefs(storage);
  const next = {
    ...prefs,
    rpcOverrides: {
      list: overrides.listChats,
      read: overrides.readChat,
      delete: overrides.deleteChat,
    },
  };
  saveUserPrefs(storage, next);
  return resolveRpcConfig({
    listChats: overrides.listChats,
    readChat: overrides.readChat,
    deleteChat: overrides.deleteChat,
  });
}
