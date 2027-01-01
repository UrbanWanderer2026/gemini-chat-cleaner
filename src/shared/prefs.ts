/**
 * User preferences persisted in same-origin localStorage under the `gcc_v2_`
 * namespace. All reads/writes are wrapped in try/catch so private/incognito
 * browsing (where localStorage access can throw) degrades gracefully to
 * in-memory defaults instead of crashing the extension.
 */

export type Locale = 'zh-CN' | 'en';

export type RpcOverrideKey = 'list' | 'delete' | 'read';

export interface UserPrefs {
  /** Explicit language override; undefined means auto-detect from page/browser. */
  locale?: Locale;
  showFloatingButton: boolean;
  rpcOverrides: Partial<Record<RpcOverrideKey, string>>;
}

export const PREFS_STORAGE_KEY = 'gcc_v2_prefs';

export const DEFAULT_USER_PREFS: UserPrefs = {
  showFloatingButton: true,
  rpcOverrides: {},
};

const RPC_OVERRIDE_KEYS: readonly RpcOverrideKey[] = ['list', 'delete', 'read'];

/**
 * Loads and normalizes prefs, falling back to defaults on missing/corrupt data.
 */
export function loadUserPrefs(storage: Pick<Storage, 'getItem'>): UserPrefs {
  try {
    const raw = storage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_USER_PREFS, rpcOverrides: {} };
    }
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return normalizeUserPrefs(parsed);
  } catch {
    return { ...DEFAULT_USER_PREFS, rpcOverrides: {} };
  }
}

/**
 * Normalizes, persists, and returns the effective prefs. Persistence failures
 * (quota / private mode) are swallowed — the returned in-memory value still works.
 */
export function saveUserPrefs(
  storage: Pick<Storage, 'setItem'>,
  prefs: UserPrefs,
): UserPrefs {
  const normalized = normalizeUserPrefs(prefs);
  try {
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore quota/private-mode restrictions gracefully.
  }
  return normalized;
}

export function normalizeUserPrefs(input: Partial<UserPrefs>): UserPrefs {
  const locale: Locale | undefined =
    input.locale === 'zh-CN' || input.locale === 'en' ? input.locale : undefined;
  const showFloatingButton = input.showFloatingButton !== false;

  const rpcOverrides: Partial<Record<RpcOverrideKey, string>> = {};
  const rawOverrides = input.rpcOverrides;
  if (rawOverrides && typeof rawOverrides === 'object') {
    for (const key of RPC_OVERRIDE_KEYS) {
      const value = (rawOverrides as Record<string, unknown>)[key];
      if (typeof value === 'string') {
        rpcOverrides[key] = value;
      }
    }
  }

  return { locale, showFloatingButton, rpcOverrides };
}
