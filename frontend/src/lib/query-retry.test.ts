// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { createHttpError } from '@/lib/http-error';
import { MAX_QUERY_RETRIES, shouldRetryQuery } from '@/lib/query-retry';
import { getContext } from '@/providers/query';

describe('shouldRetryQuery: no retries for 4xx, bounded retries otherwise', () => {
  it.each([400, 401, 403, 404, 409, 422, 429])(
    'does not retry a %i response',
    (status) => {
      expect(shouldRetryQuery(0, createHttpError('client error', status))).toBe(
        false
      );
    }
  );

  it.each([500, 502, 503, 504])(
    'retries a %i response at most MAX_QUERY_RETRIES times',
    (status) => {
      const error = createHttpError('server error', status);

      expect(shouldRetryQuery(0, error)).toBe(true);
      expect(shouldRetryQuery(MAX_QUERY_RETRIES, error)).toBe(false);
    }
  );

  it('retries network errors (no status) at most MAX_QUERY_RETRIES times', () => {
    const error = new TypeError('fetch failed');

    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(MAX_QUERY_RETRIES, error)).toBe(false);
  });

  it('keeps retries small', () => {
    expect(MAX_QUERY_RETRIES).toBeGreaterThanOrEqual(1);
    expect(MAX_QUERY_RETRIES).toBeLessThanOrEqual(2);
  });
});

describe('QueryClient defaults: retry policy applies to every query', () => {
  it('calls the API only once when it answers 404', async () => {
    const { queryClient } = getContext();
    const queryFn = vi.fn(() =>
      Promise.reject(createHttpError('Not Found', 404))
    );

    await expect(
      queryClient.fetchQuery({ queryKey: ['404'], queryFn, retryDelay: 0 })
    ).rejects.toThrow('Not Found');
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('retries a 5xx response a bounded number of times', async () => {
    const { queryClient } = getContext();
    const queryFn = vi.fn(() =>
      Promise.reject(createHttpError('Bad Gateway', 502))
    );

    await expect(
      queryClient.fetchQuery({ queryKey: ['502'], queryFn, retryDelay: 0 })
    ).rejects.toThrow('Bad Gateway');
    expect(queryFn).toHaveBeenCalledTimes(MAX_QUERY_RETRIES + 1);
  });

  it('resolves an empty report ([]) without retrying', async () => {
    const { queryClient } = getContext();
    const queryFn = vi.fn(() => Promise.resolve([]));

    await expect(
      queryClient.fetchQuery({ queryKey: ['empty'], queryFn })
    ).resolves.toEqual([]);
    expect(queryFn).toHaveBeenCalledTimes(1);
  });
});
