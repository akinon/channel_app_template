import { focusManager } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getContext } from '@/providers/query';
import { renderWithProviders, translate } from '@/test/utils';

import { Route } from './index';

const SUMMARY = {
  total_sku: 120,
  total_sku_on_sale: 95,
  total_product_stocks: 118,
};

// Every way the frontend can reach the API is recorded here.
const apiCalls = vi.hoisted(() => [] as Array<string>);

vi.mock('@/lib/mutator', () => ({
  mutator: (path: string) => {
    apiCalls.push(path);
    return Promise.resolve(SUMMARY);
  },
}));

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      apiCalls.push(path);
      return Promise.resolve(SUMMARY);
    },
}));

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en' } }),
}));

async function openDashboardPage() {
  const { queryClient } = getContext();

  await Route.options.loader?.({ context: { queryClient } } as never);

  const Page = Route.options.component!;
  renderWithProviders(<Page />, { queryClient });

  await screen.findByText('120');
}

describe('Dashboard page: one /api/dashboard request per page open', () => {
  beforeEach(() => {
    apiCalls.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    focusManager.setFocused(undefined);
  });

  it('does not fetch from the route loader', async () => {
    // The loader also runs during SSR and on hover preloads ("intent"), so a
    // prefetch there is an extra /api/dashboard call per page open.
    const { queryClient } = getContext();

    await Route.options.loader?.({ context: { queryClient } } as never);

    expect(apiCalls).toEqual([]);
  });

  it('calls /api/dashboard exactly once per page open', async () => {
    await openDashboardPage();

    expect(apiCalls).toEqual(['/api/dashboard']);
  });

  it('sends no query parameters', async () => {
    await openDashboardPage();

    expect(apiCalls.every((path) => !path.includes('?'))).toBe(true);
  });

  it('does not call the API again when the window regains focus', async () => {
    await openDashboardPage();

    // Make the cached data stale, then simulate the iframe regaining focus.
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 10 * 60 * 1000);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(apiCalls).toEqual(['/api/dashboard']);
  });

  it('renders the three metrics and not the removed total stock quantity', async () => {
    await openDashboardPage();

    expect(screen.getByText('95')).toBeInTheDocument();
    expect(screen.getByText('118')).toBeInTheDocument();
    expect(screen.getByText('Total SKU')).toBeInTheDocument();
    expect(screen.queryByText(/total stock quantity/i)).not.toBeInTheDocument();
  });
});
