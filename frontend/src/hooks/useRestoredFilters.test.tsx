import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FILTER_RESTORE_TIMEOUT_MS,
  useRestoredFilters,
} from '@/hooks/useRestoredFilters';

describe('useRestoredFilters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is ready as soon as the filter bar reports its restored values', () => {
    const { result } = renderHook(() => useRestoredFilters(true));

    expect(result.current.isRestored).toBe(false);

    act(() => result.current.handleFiltersChange({ flow_author: 'System' }));

    expect(result.current.isRestored).toBe(true);
    expect(result.current.filters).toEqual({ flow_author: 'System' });
  });

  it('stops waiting when the filter bar reports nothing', () => {
    const { result } = renderHook(() => useRestoredFilters(true));

    act(() => vi.advanceTimersByTime(FILTER_RESTORE_TIMEOUT_MS - 1));
    expect(result.current.isRestored).toBe(false);

    act(() => vi.advanceTimersByTime(1));
    expect(result.current.isRestored).toBe(true);
    expect(result.current.filters).toEqual({});
  });

  it('waits for the debounced restore before giving up', () => {
    // The filter bar reports a saved filter after its 300 ms debounce.
    expect(FILTER_RESTORE_TIMEOUT_MS).toBeGreaterThan(300);
  });

  it('waits again when the filter bar is shown again', () => {
    const { result, rerender } = renderHook(
      ({ isShown }) => useRestoredFilters(isShown),
      { initialProps: { isShown: true } }
    );

    act(() => vi.advanceTimersByTime(FILTER_RESTORE_TIMEOUT_MS));
    expect(result.current.isRestored).toBe(true);

    rerender({ isShown: false });
    expect(result.current.isRestored).toBe(false);

    rerender({ isShown: true });
    expect(result.current.isRestored).toBe(false);

    act(() => vi.advanceTimersByTime(FILTER_RESTORE_TIMEOUT_MS));
    expect(result.current.isRestored).toBe(true);
  });
});
