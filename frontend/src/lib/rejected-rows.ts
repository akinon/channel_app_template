import type {
  GetFlowEventsApiFlowsFlowIdEventsGetParams,
  LogEntityEventRead,
} from '@/api/schemas';
import type { Translate } from '@/types/i18n';

/** The events API returns at most this many rows per request. */
export const REJECTED_ROWS_MAX_PAGE_SIZE = 100;

const MISSING_VALUE = '—';

const ENTITY_TYPE_LABEL_KEYS: Record<string, string> = {
  sku: 'log.rejected_rows.entity_type.sku',
  product: 'log.rejected_rows.entity_type.product',
  order_number: 'log.rejected_rows.entity_type.order_number',
  remote_id: 'log.rejected_rows.entity_type.remote_id',
};

export interface RejectedRow {
  key: string;
  entityType: string;
  entityTypeLabel: string;
  entityId: string;
  stepName: string;
  reason: string;
  createdAt: string;
}

export interface ReasonCount {
  reason: string;
  count: number;
}

interface Pagination {
  page: number;
  size: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getReason(summary: unknown): string | undefined {
  if (!isRecord(summary) || typeof summary.reason !== 'string')
    return undefined;

  return summary.reason.trim() ? summary.reason : undefined;
}

/** "SKU", "Product", "Order no." ...; unknown types are shown as they are. */
export function getEntityTypeLabel(entityType: string, t: Translate): string {
  return Object.hasOwn(ENTITY_TYPE_LABEL_KEYS, entityType)
    ? t(ENTITY_TYPE_LABEL_KEYS[entityType])
    : entityType;
}

export function toRejectedRows(
  events: ReadonlyArray<LogEntityEventRead>,
  t: Translate
): Array<RejectedRow> {
  return events.map((event) => ({
    key: String(event.id),
    entityType: event.entity_type,
    entityTypeLabel: getEntityTypeLabel(event.entity_type, t),
    entityId: event.entity_id,
    stepName: event.step_name,
    reason: getReason(event.summary) ?? t('log.rejected_rows.no_reason'),
    createdAt: event.created_at,
  }));
}

/** The flow's `{ reason: count }` summary, most frequent reason first. */
export function toReasonCounts(summary: unknown): Array<ReasonCount> {
  if (!isRecord(summary)) return [];

  return Object.entries(summary)
    .filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === 'number' && entry[1] > 0
    )
    .map(([reason, count]) => ({ reason, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0)
    );
}

/** Rejected rows count in the flow list; no rejections are shown as "—". */
export function formatRejectedRowsCount(count: unknown): string {
  return typeof count === 'number' && count > 0 ? String(count) : MISSING_VALUE;
}

export function buildRejectedRowsParams(
  pagination: Pagination
): GetFlowEventsApiFlowsFlowIdEventsGetParams {
  const limit = Math.min(pagination.size, REJECTED_ROWS_MAX_PAGE_SIZE);

  return {
    kind: 'failed',
    limit,
    offset: (pagination.page - 1) * limit,
  };
}
