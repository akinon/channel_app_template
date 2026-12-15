import { useSuspenseQuery } from '@tanstack/react-query';

import {
  getListRegisteredTaskApiTaskListGetQueryKey,
  getListRegisteredTaskApiTaskListGetUrl,
} from '@/api/tasks/tasks';
import { PAGE_DATA_STALE_TIME_MS } from '@/constants/query';
import { useClientMutator } from '@/hooks/useClientMutator';
import type { TaskListItem } from '@/types/trigger';

/**
 * Tasks that can be triggered. This is the only place that requests
 * /api/task-list, so a page open costs one request: no loader prefetch and
 * no refetch on window focus.
 */
export function useRegisteredTasks() {
  const clientMutator = useClientMutator();

  return useSuspenseQuery({
    queryKey: getListRegisteredTaskApiTaskListGetQueryKey(),
    queryFn: () =>
      clientMutator({
        path: getListRegisteredTaskApiTaskListGetUrl(),
      }) as Promise<Array<TaskListItem>>,
    refetchOnWindowFocus: false,
    staleTime: PAGE_DATA_STALE_TIME_MS,
  });
}
