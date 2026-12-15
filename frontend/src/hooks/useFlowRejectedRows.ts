import { keepPreviousData, useQuery } from '@tanstack/react-query';

import {
  getGetFlowEventsApiFlowsFlowIdEventsGetQueryKey,
  getGetFlowEventsApiFlowsFlowIdEventsGetUrl,
} from '@/api/flows/flows';
import type { LogEntityEventsResponse } from '@/api/schemas';
import { useClientMutator } from '@/hooks/useClientMutator';
import { buildRejectedRowsParams } from '@/lib/rejected-rows';

interface Pagination {
  page: number;
  size: number;
}

/** One page of the rows the marketplace rejected in a flow run. */
export function useFlowRejectedRows(
  flowId: string,
  pagination: Pagination,
  enabled: boolean
) {
  const clientMutator = useClientMutator();
  const params = buildRejectedRowsParams(pagination);

  return useQuery({
    queryKey: getGetFlowEventsApiFlowsFlowIdEventsGetQueryKey(flowId, params),
    queryFn: () =>
      clientMutator({
        path: getGetFlowEventsApiFlowsFlowIdEventsGetUrl(flowId, params),
      }) as Promise<LogEntityEventsResponse>,
    enabled: enabled && Boolean(flowId),
    placeholderData: keepPreviousData,
  });
}
