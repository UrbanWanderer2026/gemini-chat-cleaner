import { RpcError } from '../shared/types';

export interface SerialQueueOptions<TItem> {
  minDelayMs: number;
  maxDelayMs: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  itemTimeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: SerialQueueProgress<TItem>) => void;
}

export interface SerialQueueProgress<TItem> {
  total: number;
  completed: number;
  failed: number;
  currentItem: TItem;
}

export interface SerialQueueFailure<TItem> {
  item: TItem;
  error: Error;
}

export interface SerialQueueResult<TItem, TOut> {
  succeeded: Array<{ item: TItem; value: TOut }>;
  failed: Array<SerialQueueFailure<TItem>>;
  aborted: boolean;
}

/**
 * Generic rate-limited serial queue shared across MaZiqc, hNvQHb, and GzXR5e (PLAN V1.2 §1.4).
 * Supports jittered inter-item delay, exponential backoff retry, per-item timeout, and AbortSignal.
 */
export async function runSerialQueue<TItem, TOut>(
  items: TItem[],
  worker: (item: TItem, signal?: AbortSignal) => Promise<TOut>,
  options: SerialQueueOptions<TItem>,
): Promise<SerialQueueResult<TItem, TOut>> {
  const maxRetries = options.maxRetries ?? 2;
  const baseBackoffMs = options.baseBackoffMs ?? 500;
  const itemTimeoutMs = options.itemTimeoutMs ?? 15000;
  const signal = options.signal;

  const succeeded: Array<{ item: TItem; value: TOut }> = [];
  const failed: Array<SerialQueueFailure<TItem>> = [];
  let aborted = false;

  for (let idx = 0; idx < items.length; idx += 1) {
    if (signal?.aborted) {
      aborted = true;
      break;
    }

    if (idx > 0) {
      const delay = computeJitter(options.minDelayMs, options.maxDelayMs);
      if (delay > 0) {
        const wasAborted = await sleepWithAbort(delay, signal);
        if (wasAborted) {
          aborted = true;
          break;
        }
      }
    }

    const item = items[idx];
    let attempt = 0;
    let lastError: Error | null = null;
    let done = false;

    while (attempt <= maxRetries && !done) {
      if (signal?.aborted) {
        aborted = true;
        break;
      }

      try {
        const value = await withTimeout(
          () => worker(item, signal),
          itemTimeoutMs,
          signal,
        );
        if (signal?.aborted) {
          aborted = true;
          break;
        }
        succeeded.push({ item, value });
        done = true;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        lastError = error;

        // Do not retry auth/invalid-id errors or explicit aborts
        if (
          signal?.aborted ||
          (error instanceof RpcError &&
            (error.code === 'AUTH_EXPIRED' ||
              error.code === 'MISSING_CREDENTIALS' ||
              error.code === 'INVALID_RPC_ID'))
        ) {
          break;
        }

        attempt += 1;
        if (attempt <= maxRetries) {
          const backoff = baseBackoffMs * Math.pow(2, attempt - 1);
          const wasAborted = await sleepWithAbort(backoff, signal);
          if (wasAborted) {
            aborted = true;
            break;
          }
        }
      }
    }

    if (aborted) {
      break;
    }

    if (!done && lastError) {
      failed.push({ item, error: lastError });
    }

    options.onProgress?.({
      total: items.length,
      completed: succeeded.length,
      failed: failed.length,
      currentItem: item,
    });
  }

  return { succeeded, failed, aborted };
}

function computeJitter(minMs: number, maxMs: number): number {
  if (maxMs <= minMs) {
    return Math.max(0, minMs);
  }
  return minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(false);
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  if (timeoutMs <= 0) {
    return fn();
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const onAbort = (): void => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error('Operation aborted'));
      }
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        reject(new RpcError('NETWORK_ERROR', `单条操作超时（>${timeoutMs}ms）`));
      }
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });

    fn().then(
      (val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
          resolve(val);
        }
      },
      (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
          reject(err);
        }
      },
    );
  });
}
