import { describe, expect, it, vi } from 'vitest';
import {
  BATCHEXECUTE_DEVTOOLS_FILTER,
  probeListConnectivity,
} from '../../src/protocol/probe';

const SINGLE_ITEM_PAGE: unknown[] = [
  null,
  'CURSOR_NEXT',
  [
    [
      'c_probe_001',
      'Probe Chat',
      null,
      null,
      null,
      [1767139200, 0],
      null,
      null,
      null,
      2,
      null,
    ],
  ],
];

describe('probeListConnectivity', () => {
  it('rejects an invalid rpcId before issuing any request', async () => {
    const invokeRpc = vi.fn();
    await expect(probeListConnectivity(invokeRpc, 'bad id!')).rejects.toMatchObject({
      code: 'INVALID_RPC_ID',
    });
    expect(invokeRpc).not.toHaveBeenCalled();
  });

  it('issues a pageSize=1 read-only probe and reports ok with item count', async () => {
    const invokeRpc = vi.fn().mockResolvedValue(SINGLE_ITEM_PAGE);
    const res = await probeListConnectivity(invokeRpc, 'MaZiqc');

    expect(invokeRpc).toHaveBeenCalledWith('MaZiqc', [
      1,
      null,
      [null, null, 1, null, null, null, null, null, null, 1],
    ]);
    expect(res.ok).toBe(true);
    expect(res.itemCount).toBe(1);
    expect(res.errorCode).toBeUndefined();
  });

  it('maps a schema parse failure into an ok:false PARSE_ERROR result', async () => {
    const invokeRpc = vi.fn().mockResolvedValue({ not: 'a valid page' });
    const res = await probeListConnectivity(invokeRpc, 'MaZiqc');

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('PARSE_ERROR');
    expect(res.itemCount).toBe(0);
  });

  it('maps a thrown non-RpcError into NETWORK_ERROR with the message', async () => {
    const invokeRpc = vi.fn().mockRejectedValue(new Error('boom'));
    const res = await probeListConnectivity(invokeRpc, 'MaZiqc');

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('NETWORK_ERROR');
    expect(res.errorMessage).toBe('boom');
  });

  it('reports an aborted result when the signal fires during the request', async () => {
    const controller = new AbortController();
    const invokeRpc = vi.fn().mockImplementation(async () => {
      controller.abort();
      return SINGLE_ITEM_PAGE;
    });
    const res = await probeListConnectivity(invokeRpc, 'MaZiqc', {
      signal: controller.signal,
    });

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('BRIDGE_TIMEOUT');
  });

  it('exports the batchexecute DevTools filter keyword', () => {
    expect(BATCHEXECUTE_DEVTOOLS_FILTER).toBe('batchexecute');
  });
});
