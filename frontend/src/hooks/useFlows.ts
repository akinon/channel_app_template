import { useQuery } from '@tanstack/react-query';

import {
  getGetFlowsApiFlowsGetQueryKey,
  getGetFlowsApiFlowsGetUrl,
} from '@/api/flows/flows';
import type {
  GetFlowsApiFlowsGetParams,
  LogFlowsResponse,
} from '@/api/schemas';
import { useClientMutator } from '@/hooks/useClientMutator';

/**
 * The Log page's flow list. This is the only place that requests /api/flows,
 * so a page open costs one request: no loader prefetch (it would also run
 * during server rendering and on hover preloads) and no refetch on window
 * focus. Filters, pagination and the refresh button still fetch as needed.
 * `enabled` holds the first request back until the saved filter is known.
 */
export function useFlows(params: GetFlowsApiFlowsGetParams, enabled = true) {
  const clientMutator = useClientMutator();

  return useQuery({
    queryKey: getGetFlowsApiFlowsGetQueryKey(params),
    queryFn: () =>
      clientMutator({
        path: getGetFlowsApiFlowsGetUrl(params),
      }) as Promise<LogFlowsResponse>,
    refetchOnWindowFocus: false,
    enabled,
  });
}
