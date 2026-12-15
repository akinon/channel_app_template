import type { FieldValues } from '@akinon/akiform';

import type { GetFlowsApiFlowsGetParams } from '@/api/schemas';

export interface LogSearch {
  transaction_id?: string;
}

interface Pagination {
  page: number;
  size: number;
}

// The flows API only accepts UUIDs here and answers 422 otherwise.
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Search params of the Log page: `?transaction_id=<uuid>` opens one run.
 * The key is always returned (possibly undefined) because the router merges
 * the raw URL params into the validated ones; omitting it would let an
 * invalid value through.
 */
export function parseLogSearch(search: Record<string, unknown>): LogSearch {
  const { transaction_id: value } = search;
  const transactionId = typeof value === 'string' ? value.trim() : '';

  return {
    transaction_id: UUID_PATTERN.test(transactionId)
      ? transactionId
      : undefined,
  };
}

/**
 * Query params for /api/flows. A transaction id from the URL (e.g. "Open log"
 * on the Alarm page) shows only that run and ignores the stored filters.
 */
export function buildFlowQueryParams(
  pagination: Pagination,
  filters: FieldValues,
  transactionId?: string
): GetFlowsApiFlowsGetParams {
  const page = {
    limit: pagination.size,
    offset: (pagination.page - 1) * pagination.size,
  };

  return transactionId
    ? { ...page, transaction_id: transactionId }
    : { ...page, ...filters };
}
