export const FLOW_STATUSES = {
  SUCCESS: 'success',
  FAILURE: 'error',
  IN_PROGRESS: 'info-1',
  WAITING: 'info-2',
  PENDING: 'info-3',
};

// Only the statuses the flows API returns.
export const STATUS_OPTIONS = [
  { value: '', labelKey: 'log.list.status_all' },
  { value: 'SUCCESS', labelKey: 'log.status.success' },
  { value: 'FAILURE', labelKey: 'log.status.failure' },
  { value: 'IN_PROGRESS', labelKey: 'log.status.in_progress' },
] as const;

export function getStatusOptions(t: (key: string) => string) {
  return STATUS_OPTIONS.map(({ value, labelKey }) => ({
    value,
    label: t(labelKey),
  }));
}
