import { describe, expect, it, vi } from 'vitest';
import { runSerialQueue } from '../../src/queue/serialQueue';
import { RpcError } from '../../src/shared/types';

describe('serialQueue', () => {
  it('processes items serially, retries transient errors, and reports progress', async () => {
    let failOnce = true;
    const worker = vi.fn().mockImplementation(async (item: string) => {
      if (item === 'b' && failOnce) {
        failOnce = false;
        throw new Error('transient network blip');
      }
      return `ok:${item}`;
    });

    const updates: Array<{ completed: number; failed: number }> = [];
    const res = await runSerialQueue(['a', 'b', 'c'], worker, {
      minDelayMs: 0,
      maxDelayMs: 0,
      maxRetries: 2,
      baseBackoffMs: 1,
      onProgress: (p) => updates.push({ completed: p.completed, failed: p.failed }),
    });

    expect(res.aborted).toBe(false);
    expect(res.failed).toHaveLength(0);
    expect(res.succeeded.map((s) => s.value)).toEqual(['ok:a', 'ok:b', 'ok:c']);
    expect(worker).toHaveBeenCalledTimes(4); // b retried once
    expect(updates).toEqual([
      { completed: 1, failed: 0 },
      { completed: 2, failed: 0 },
      { completed: 3, failed: 0 },
    ]);
  });

  it('does not retry AUTH_EXPIRED and retains failed items', async () => {
    const worker = vi.fn().mockRejectedValue(new RpcError('AUTH_EXPIRED', 'expired'));
    const res = await runSerialQueue(['a'], worker, {
      minDelayMs: 0,
      maxDelayMs: 0,
      maxRetries: 3,
      baseBackoffMs: 1,
    });

    expect(worker).toHaveBeenCalledTimes(1);
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0].item).toBe('a');
  });

  it('aborts cleanly when AbortSignal fires mid-queue', async () => {
    const controller = new AbortController();
    const worker = vi.fn().mockImplementation(async (item: string) => {
      if (item === 'a') {
        controller.abort();
      }
      return item;
    });

    const res = await runSerialQueue(['a', 'b', 'c'], worker, {
      minDelayMs: 0,
      maxDelayMs: 0,
      signal: controller.signal,
    });

    expect(res.aborted).toBe(true);
    expect(worker).toHaveBeenCalledTimes(1);
  });

  it('breaks circuit on per-item timeout', async () => {
    const worker = vi.fn().mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 200)),
    );

    const res = await runSerialQueue(['slow'], worker, {
      minDelayMs: 0,
      maxDelayMs: 0,
      maxRetries: 0,
      itemTimeoutMs: 20,
    });

    expect(res.failed).toHaveLength(1);
    expect(res.failed[0].error.message).toContain('超时');
  });
});
