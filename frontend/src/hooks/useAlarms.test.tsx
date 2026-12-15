import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ALARMS_REFETCH_INTERVAL_MS, useAlarms } from '@/hooks/useAlarms';
import { getContext } from '@/providers/query';

const RESPONSE = {
  items: [],
  counts: { critical: 0, warning: 0 },
  evaluated_at: '2026-12-14T12:00:00Z',
};

const apiCalls = vi.hoisted(() => [] as Array<string>);

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      apiCalls.push(path);
      return Promise.resolve(RESPONSE);
    },
}));

function wrapper({ children }: { children: ReactNode }) {
  const { queryClient } = getContext();

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useAlarms', () => {
  beforeEach(() => {
    apiCalls.length = 0;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    focusManager.setFocused(undefined);
  });

  it('loads the active alarms from /api/alarms', async () => {
    const { result } = renderHook(() => useAlarms(), { wrapper });

    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(apiCalls).toEqual(['/api/alarms']);
    expect(result.current.data).toEqual(RESPONSE);
  });

  it('refreshes itself every 60 seconds', async () => {
    renderHook(() => useAlarms(), { wrapper });

    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(apiCalls).toHaveLength(1);

    await act(() =>
      vi.advanceTimersByTimeAsync(ALARMS_REFETCH_INTERVAL_MS - 1)
    );
    expect(apiCalls).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(apiCalls).toHaveLength(2);

    await act(() => vi.advanceTimersByTimeAsync(ALARMS_REFETCH_INTERVAL_MS));
    expect(apiCalls).toHaveLength(3);
    expect(ALARMS_REFETCH_INTERVAL_MS).toBe(60_000);
  });

  it('does not reload when the window regains focus', async () => {
    renderHook(() => useAlarms(), { wrapper });

    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(apiCalls).toHaveLength(1);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(apiCalls).toHaveLength(1);
  });
});
