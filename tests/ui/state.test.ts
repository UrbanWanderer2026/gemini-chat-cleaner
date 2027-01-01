import { describe, expect, it } from 'vitest';
import { accountPathLabel, createInitialUiState } from '../../src/ui/state';

describe('ui state helpers', () => {
  it('labels the default account explicitly instead of leaving the badge blank', () => {
    // Regression: the top header badge was hidden for the default account,
    // so users could not tell which account the panel was operating on.
    expect(accountPathLabel('', '默认账号')).toBe('默认账号');
    expect(accountPathLabel('', 'Default account')).toBe('Default account');
  });

  it('keeps explicit multi-account paths verbatim', () => {
    expect(accountPathLabel('/u/1', '默认账号')).toBe('/u/1');
    expect(accountPathLabel('/u/0/', '默认账号')).toBe('/u/0/');
  });

  it('creates the initial UI state with a locale', () => {
    const state = createInitialUiState('en');
    expect(state.locale).toBe('en');
    expect(state.visible).toBe(false);
  });
});
