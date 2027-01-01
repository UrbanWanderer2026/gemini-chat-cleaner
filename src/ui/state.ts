import type { Locale } from '../shared/prefs';
import type { LoadEndReason } from '../shared/types';

/**
 * Single source of truth for the panel's rendered UI state. The panel reads
 * from one `PanelUiState` instance instead of scattering flags across fields,
 * making the view deterministic and easy to reason about.
 */
export interface PanelUiState {
  visible: boolean;
  busy: boolean;
  statusMessage: string;
  errorMessage: string | null;
  syncMessage: string | null;
  /** Multi-account path prefix ("" for default, "/u/N" otherwise). */
  accountPath: string;
  selectedCount: number;
  retryFailedCount: number;
  resumeVisible: boolean;
  locale: Locale;
  loadEndReason: LoadEndReason | null;
}

export function createInitialUiState(locale: Locale): PanelUiState {
  return {
    visible: false,
    busy: false,
    statusMessage: '',
    errorMessage: null,
    syncMessage: null,
    accountPath: '',
    selectedCount: 0,
    retryFailedCount: 0,
    resumeVisible: false,
    locale,
    loadEndReason: null,
  };
}

/**
 * Human-readable account label. Empty path means the default account.
 */
export function accountPathLabel(accountPath: string, defaultLabel: string): string {
  return accountPath ? accountPath : defaultLabel;
}
