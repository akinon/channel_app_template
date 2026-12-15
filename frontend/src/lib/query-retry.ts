import { getErrorStatus } from '@/lib/http-error';

/** Retries for 5xx and network errors; 4xx responses are never retried. */
export const MAX_QUERY_RETRIES = 1;

function isClientError(status: number | undefined): boolean {
  return status !== undefined && status >= 400 && status < 500;
}

export function shouldRetryQuery(failureCount: number, error: unknown) {
  if (isClientError(getErrorStatus(error))) return false;

  return failureCount < MAX_QUERY_RETRIES;
}
