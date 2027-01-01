import { describe, expect, it } from 'vitest';
import { buildBatchExecuteUrl, extractAccountPath } from '../../src/protocol/accountPath';
import type { WizCredentials } from '../../src/shared/types';

describe('accountPath', () => {
  it('returns empty string for default account paths', () => {
    expect(extractAccountPath('/app')).toBe('');
    expect(extractAccountPath('/app/c_123456')).toBe('');
    expect(extractAccountPath('/')).toBe('');
  });

  it('extracts /u/N prefix for multi-account paths', () => {
    expect(extractAccountPath('/u/0/app')).toBe('/u/0');
    expect(extractAccountPath('/u/2/app/c_abcdef')).toBe('/u/2');
    expect(extractAccountPath('/u/12/gems/view')).toBe('/u/12');
  });

  it('builds batchexecute URL for default account with required query params', () => {
    const creds: WizCredentials = {
      at: 'DUMMY_AT',
      bl: 'boq_assistant-bard-web-server_20261231.01_p0',
      fSid: '-1234567890',
      hl: 'zh-CN',
      accountPath: '',
    };

    const url = buildBatchExecuteUrl(creds, 'MaZiqc', 100420);
    const parsed = new URL(url, 'https://gemini.google.com');

    expect(parsed.pathname).toBe('/_/BardChatUi/data/batchexecute');
    expect(parsed.searchParams.get('rpcids')).toBe('MaZiqc');
    expect(parsed.searchParams.get('source-path')).toBe('/app');
    expect(parsed.searchParams.get('bl')).toBe(creds.bl);
    expect(parsed.searchParams.get('f.sid')).toBe(creds.fSid);
    expect(parsed.searchParams.get('hl')).toBe('zh-CN');
    expect(parsed.searchParams.get('_reqid')).toBe('100420');
    expect(parsed.searchParams.get('rt')).toBe('c');
  });

  it('builds batchexecute URL for multi-account /u/N with matching source-path', () => {
    const creds: WizCredentials = {
      at: 'DUMMY_AT',
      bl: 'boq_build_v1',
      fSid: '987654321',
      hl: 'en',
      accountPath: '/u/1',
    };

    const url = buildBatchExecuteUrl(creds, 'MaZiqc', 200420);
    const parsed = new URL(url, 'https://gemini.google.com');

    expect(parsed.pathname).toBe('/u/1/_/BardChatUi/data/batchexecute');
    expect(parsed.searchParams.get('source-path')).toBe('/u/1/app');
  });
});
