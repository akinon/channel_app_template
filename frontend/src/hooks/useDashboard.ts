import { useSuspenseQuery } from '@tanstack/react-query';

import {
  getDashboardApiDashboardGetQueryKey,
  getDashboardApiDashboardGetUrl,
} from '@/api/dashboard/dashboard';
import type { DashboardResponse } from '@/api/schemas';
import { PAGE_DATA_STALE_TIME_MS } from '@/constants/query';
import { useClientMutator } from '@/hooks/useClientMutator';

/**
 * Dashboard counts. This is the only place that requests /api/dashboard, so a
 * page open costs exactly one request: no loader prefetch (it would
 * also run during SSR and on hover preloads) and no refetch on window focus.
 */
export function useDashboard() {
  const clientMutator = useClientMutator();

  return useSuspenseQuery({
    queryKey: getDashboardApiDashboardGetQueryKey(),
    queryFn: () =>
      clientMutator({
        path: getDashboardApiDashboardGetUrl(),
      }) as Promise<DashboardResponse>,
    refetchOnWindowFocus: false,
    staleTime: PAGE_DATA_STALE_TIME_MS,
  });
}
