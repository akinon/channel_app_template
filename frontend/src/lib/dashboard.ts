import type { DashboardResponse } from '@/api/schemas';

export const DASHBOARD_STAT_KEYS = [
  'total_sku',
  'total_sku_on_sale',
  'total_product_stocks',
] as const;

export type DashboardStatKey = (typeof DASHBOARD_STAT_KEYS)[number];

export interface DashboardStat {
  key: DashboardStatKey;
  label: string;
  value: number;
  tooltip: string;
  footer?: string;
}

function padTime(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatRequestTime(date: Date): string {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(padTime)
    .join(':');
}

/**
 * Cards shown on the Dashboard: read-only counts from Omnitron. The total
 * stock quantity is intentionally not shown.
 */
export function buildDashboardStats(
  summary: DashboardResponse,
  fetchedAt: Date | null,
  t: (key: string) => string
): Array<DashboardStat> {
  const footer = fetchedAt
    ? `${t('dashboard.request_time_prefix')}: ${formatRequestTime(fetchedAt)}`
    : undefined;

  return DASHBOARD_STAT_KEYS.map((key) => ({
    key,
    label: t(`dashboard.stat.${key}`),
    value: summary[key],
    tooltip: t(`dashboard.stat.${key}_tooltip`),
    ...(footer ? { footer } : {}),
  }));
}
