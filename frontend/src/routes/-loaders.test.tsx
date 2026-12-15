import { describe, expect, it, vi } from 'vitest';

import { getContext } from '@/providers/query';

import { Route as AlarmRoute } from './alarm/index';
import { Route as DashboardRoute } from './dashboard/index';
import { Route as HomeRoute } from './index';
import { Route as LogRoute } from './log/index';
import { Route as ReportRoute } from './report/index';
import { Route as NotForSaleReportRoute } from './report/list-products-not-reflected-in-sales/index';
import { Route as TriggerRoute } from './trigger/index';

// Every way the frontend can reach the API is recorded here.
const apiCalls = vi.hoisted(() => [] as Array<string>);

vi.mock('@/lib/mutator', () => ({
  mutator: (path: string) => {
    apiCalls.push(path);
    return Promise.resolve([]);
  },
}));

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      apiCalls.push(path);
      return Promise.resolve([]);
    },
}));

const ROUTES = [
  ['home', HomeRoute],
  ['dashboard', DashboardRoute],
  ['log', LogRoute],
  ['report', ReportRoute],
  ['not reflected in sales report', NotForSaleReportRoute],
  ['alarm', AlarmRoute],
  ['trigger', TriggerRoute],
] as const;

describe('route loaders', () => {
  // Loaders also run during server rendering and on hover preloads, so a
  // request there would come on top of the one the page makes itself.
  it.each(ROUTES)('the %s loader makes no API request', async (_, route) => {
    apiCalls.length = 0;
    const { queryClient } = getContext();

    const loaderData = await route.options.loader?.({
      context: { queryClient },
      deps: {},
    } as never);

    expect(apiCalls).toEqual([]);
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(loaderData).toHaveProperty('crumb');
  });
});
