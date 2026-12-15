import { useQuery } from '@tanstack/react-query';

import {
  getGetAlarmsApiAlarmsGetQueryKey,
  getGetAlarmsApiAlarmsGetUrl,
} from '@/api/alarms/alarms';
import type { AlarmsResponse } from '@/api/schemas';
import { useClientMutator } from '@/hooks/useClientMutator';

export const ALARMS_REFETCH_INTERVAL_MS = 60_000;

/**
 * Active alarms, refreshed every minute while the page is visible and with
 * the Refresh button; not again when the window regains focus.
 */
export function useAlarms() {
  const clientMutator = useClientMutator();

  return useQuery({
    queryKey: getGetAlarmsApiAlarmsGetQueryKey(),
    queryFn: () =>
      clientMutator({
        path: getGetAlarmsApiAlarmsGetUrl(),
      }) as Promise<AlarmsResponse>,
    refetchInterval: ALARMS_REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: false,
  });
}
