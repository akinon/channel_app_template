import { focusManager } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getContext } from '@/providers/query';
import { renderWithProviders, translate } from '@/test/utils';

import { Route } from './index';

const PRODUCTS = [
  {
    pk: 7,
    name: 'Fixture Product',
    sku: 'FXTR-PRDCT-007-Black',
    created_date: '2026-12-14T10:00:00Z',
    modified_date: '2026-12-14T11:00:00Z',
  },
];

// Every way the frontend can reach the API is recorded here.
const apiCalls = vi.hoisted(() => [] as Array<string>);

vi.mock('@/lib/mutator', () => ({
  mutator: (path: string) => {
    apiCalls.push(path);
    return Promise.resolve(PRODUCTS);
  },
}));

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      apiCalls.push(path);
      return Promise.resolve(PRODUCTS);
    },
}));

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en' } }),
}));

async function openReportPage() {
  const { queryClient } = getContext();

  await Route.options.loader?.({ context: { queryClient } } as never);

  const Page = Route.options.component!;
  renderWithProviders(<Page />, { queryClient });

  await screen.findByText('FXTR-PRDCT-007-Black');
}

describe('Not reflected in sales report: one request per page open', () => {
  beforeEach(() => {
    apiCalls.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    focusManager.setFocused(undefined);
  });

  it('does not fetch from the route loader', async () => {
    // The loader also runs during server rendering and on hover preloads.
    const { queryClient } = getContext();

    await Route.options.loader?.({ context: { queryClient } } as never);

    expect(apiCalls).toEqual([]);
  });

  it('calls the report API exactly once per page open', async () => {
    await openReportPage();

    expect(apiCalls).toEqual(['/api/reports/not-for-sale-products?limit=100']);
  });

  it('does not call the API again when the window regains focus', async () => {
    await openReportPage();

    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 10 * 60 * 1000);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(apiCalls).toHaveLength(1);
  });
});
