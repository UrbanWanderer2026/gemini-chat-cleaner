import { describe, expect, it } from 'vitest';
import {
  DEFAULT_USER_PREFS,
  PREFS_STORAGE_KEY,
  loadUserPrefs,
  normalizeUserPrefs,
  saveUserPrefs,
  type UserPrefs,
} from '../../src/shared/prefs';

class MemoryStorage {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  get(key: string): string | undefined {
    return this.map.get(key);
  }
}

describe('prefs', () => {
  it('uses the gcc_v2_ namespace key', () => {
    expect(PREFS_STORAGE_KEY).toBe('gcc_v2_prefs');
  });

  it('returns defaults when storage is empty', () => {
    const prefs = loadUserPrefs(new MemoryStorage());
    expect(prefs).toEqual({ ...DEFAULT_USER_PREFS, rpcOverrides: {} });
  });

  it('normalizes and loads saved prefs', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({
        locale: 'en',
        showFloatingButton: false,
        rpcOverrides: { list: 'MaZiqc', delete: 'GzXR5e', read: 'hNvQHb' },
      }),
    );

    const prefs = loadUserPrefs(storage);
    expect(prefs.locale).toBe('en');
    expect(prefs.showFloatingButton).toBe(false);
    expect(prefs.rpcOverrides).toEqual({
      list: 'MaZiqc',
      delete: 'GzXR5e',
      read: 'hNvQHb',
    });
  });

  it('falls back to defaults when getItem throws (private mode)', () => {
    const throwing: Pick<Storage, 'getItem'> = {
      getItem: () => {
        throw new Error('SecurityError: localStorage disabled');
      },
    };
    expect(loadUserPrefs(throwing)).toEqual({ ...DEFAULT_USER_PREFS, rpcOverrides: {} });
  });

  it('falls back to defaults on corrupt JSON', () => {
    const storage = new MemoryStorage();
    storage.setItem(PREFS_STORAGE_KEY, '{not-valid-json');
    expect(loadUserPrefs(storage)).toEqual({ ...DEFAULT_USER_PREFS, rpcOverrides: {} });
  });

  it('persists normalized prefs and returns the effective value', () => {
    const storage = new MemoryStorage();
    const input: UserPrefs = {
      locale: 'zh-CN',
      showFloatingButton: false,
      rpcOverrides: { list: 'Abc12345' },
    };

    const saved = saveUserPrefs(storage, input);
    expect(saved).toEqual(input);
    expect(storage.get(PREFS_STORAGE_KEY)).toBe(JSON.stringify(input));
  });

  it('swallows setItem failures without throwing', () => {
    const throwing: Pick<Storage, 'setItem'> = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const result = saveUserPrefs(throwing, { ...DEFAULT_USER_PREFS, rpcOverrides: {} });
    expect(result.showFloatingButton).toBe(true);
  });

  it('drops invalid locale and non-string rpc overrides during normalization', () => {
    const normalized = normalizeUserPrefs({
      locale: 'fr-FR' as unknown as UserPrefs['locale'],
      showFloatingButton: false,
      rpcOverrides: { list: 123 as unknown as string, delete: 'GzXR5e' },
    });
    expect(normalized.locale).toBeUndefined();
    expect(normalized.rpcOverrides).toEqual({ delete: 'GzXR5e' });
  });
});
