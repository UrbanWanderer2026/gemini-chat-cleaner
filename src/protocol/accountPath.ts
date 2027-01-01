import type { WizCredentials } from '../shared/types';

const MULTI_ACCOUNT_PREFIX_RE = /^(\/u\/\d+)(?:\/|$)/;

/**
 * Extracts multi-account path prefix ("/u/N") from a Gemini pathname,
 * or returns "" for the default account.
 */
export function extractAccountPath(pathname: string): string {
  const match = MULTI_ACCOUNT_PREFIX_RE.exec(pathname);
  return match ? match[1] : '';
}

/**
 * Builds the same-origin batchexecute endpoint URL with required query parameters.
 */
export function buildBatchExecuteUrl(
  creds: WizCredentials,
  rpcId: string,
  reqId: number,
): string {
  const prefix = creds.accountPath;
  const params = new URLSearchParams({
    rpcids: rpcId,
    'source-path': `${prefix}/app`,
    bl: creds.bl,
    'f.sid': creds.fSid,
    hl: creds.hl || 'en',
    _reqid: String(reqId),
    rt: 'c',
  });

  return `${prefix}/_/BardChatUi/data/batchexecute?${params.toString()}`;
}
