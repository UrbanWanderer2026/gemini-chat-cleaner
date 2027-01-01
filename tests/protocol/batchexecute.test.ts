import { describe, expect, it } from 'vitest';
import {
  encodeBatchExecuteForm,
  isValidRpcId,
  parseBatchExecuteResponse,
} from '../../src/protocol/batchexecute';
import { RpcError } from '../../src/shared/types';
import {
  MAZIQC_PAGE_1_PAYLOAD,
  wrapBatchExecuteEnvelope,
} from '../fixtures/maziqc.fixture';

describe('batchexecute protocol', () => {
  it('validates rpcId format strictly against /^[A-Za-z0-9]{5,8}$/', () => {
    expect(isValidRpcId('MaZiqc')).toBe(true);
    expect(isValidRpcId('hNvQHb')).toBe(true);
    expect(isValidRpcId('GzXR5e')).toBe(true);
    expect(isValidRpcId('abc12')).toBe(true);
    expect(isValidRpcId('abcd1234')).toBe(true);

    expect(isValidRpcId('ab12')).toBe(false);
    expect(isValidRpcId('tooLongRpcId9')).toBe(false);
    expect(isValidRpcId('MaZ_qc')).toBe(false);
    expect(isValidRpcId('MaZiqc&foo=1')).toBe(false);
    expect(isValidRpcId('')).toBe(false);
  });

  it('encodes f.req as 3-layer nested array with at CSRF token', () => {
    const formBody = encodeBatchExecuteForm('MaZiqc', [10, null, [0, null, 1]], 'TEST_AT_TOKEN');
    const params = new URLSearchParams(formBody);

    expect(params.get('at')).toBe('TEST_AT_TOKEN');
    const fReqRaw = params.get('f.req');
    expect(fReqRaw).not.toBeNull();

    const parsed = JSON.parse(fReqRaw!) as unknown[];
    expect(Array.isArray(parsed)).toBe(true);
    expect(Array.isArray(parsed[0])).toBe(true);
    const innerCall = (parsed[0] as unknown[])[0] as unknown[];
    expect(innerCall[0]).toBe('MaZiqc');
    expect(innerCall[1]).toBe(JSON.stringify([10, null, [0, null, 1]]));
    expect(innerCall[2]).toBeNull();
    expect(innerCall[3]).toBe('generic');
  });

  it('rejects invalid rpcId during encoding', () => {
    expect(() => encodeBatchExecuteForm('../bad', [], 'AT')).toThrowError(RpcError);
  });

  it('parses Google XSSI-prefixed length-chunked wrb.fr response', () => {
    const raw = wrapBatchExecuteEnvelope('MaZiqc', MAZIQC_PAGE_1_PAYLOAD);
    const data = parseBatchExecuteResponse(raw, 'MaZiqc');
    expect(data).toEqual(MAZIQC_PAGE_1_PAYLOAD);
  });

  it('throws AUTH_EXPIRED when wrb.fr returns auth error status [7]', () => {
    const raw = wrapBatchExecuteEnvelope('MaZiqc', null, [7]);
    expect(() => parseBatchExecuteResponse(raw, 'MaZiqc')).toThrowError(RpcError);
    try {
      parseBatchExecuteResponse(raw, 'MaZiqc');
    } catch (err) {
      expect(err).toBeInstanceOf(RpcError);
      expect((err as RpcError).code).toBe('AUTH_EXPIRED');
    }
  });

  it('throws PARSE_ERROR when response contains no matching wrb.fr frame', () => {
    expect(() => parseBatchExecuteResponse(")]}'\n\n2\n[]\n", 'MaZiqc')).toThrowError(RpcError);
  });
});
