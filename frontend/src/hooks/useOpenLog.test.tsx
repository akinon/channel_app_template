import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useOpenLog } from '@/hooks/useOpenLog';

const shellNavigate = vi.hoisted(() => vi.fn());
const routerNavigate = vi.hoisted(() => vi.fn());

vi.mock('@akinon/app-client', () => ({
  useAppClient: () => ({ navigate: shellNavigate }),
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => routerNavigate,
}));

const TRANSACTION_ID = '0b6c8f8e-8d2a-4c1e-9f57-2b8f0c7d5a11';

describe('useOpenLog', () => {
  beforeEach(() => {
    shellNavigate.mockReset();
    routerNavigate.mockReset();
  });

  it('opens the Log page filtered by the transaction', () => {
    const { result } = renderHook(() => useOpenLog());

    result.current(TRANSACTION_ID);

    expect(shellNavigate).toHaveBeenCalledWith({
      path: `/log?transaction_id=${TRANSACTION_ID}`,
    });
    expect(routerNavigate).toHaveBeenCalledWith({
      to: '/log',
      search: { transaction_id: TRANSACTION_ID },
    });
  });

  it('opens the unfiltered Log page without a transaction', () => {
    const { result } = renderHook(() => useOpenLog());

    result.current();

    expect(shellNavigate).toHaveBeenCalledWith({ path: '/log' });
    expect(routerNavigate).toHaveBeenCalledWith({ to: '/log', search: {} });
  });
});
