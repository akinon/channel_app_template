import type { AlarmRead } from '@/api/schemas';
import type { Translate } from '@/types/i18n';

const MISSING_VALUE = '—';
const MAX_REJECTION_REASONS = 3;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;
const FALLBACK_LOCALE = 'en';

const SEVERITY_RANK: Record<string, number> = {
  critical: 0,
  warning: 1,
};
const UNKNOWN_SEVERITY_RANK = Object.keys(SEVERITY_RANK).length;

// Akinon Tag statuses: "error" is red, "info-1" is orange.
const SEVERITY_TAG_STATUS = {
  critical: 'error',
  warning: 'info-1',
} as const;

export type AlarmTagStatus =
  | (typeof SEVERITY_TAG_STATUS)[keyof typeof SEVERITY_TAG_STATUS]
  | 'empty';

export interface AlarmDescription {
  title: string;
  description: string;
  reasons: Array<string>;
}

export interface AlarmRow extends AlarmDescription {
  key: string;
  severity: string;
  severityLabel: string;
  tagStatus: AlarmTagStatus;
  flowName: string;
  lastRunAt: string | null;
  transactionId: string | null;
}

function toNonNegativeNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

function formatCount(value: unknown): string {
  const count = toNonNegativeNumber(value);

  return count === undefined ? MISSING_VALUE : String(count);
}

function joinDurationParts(parts: Array<string | false>): string {
  return parts.filter(Boolean).join(' ');
}

/** Formats a number of minutes as "45 min", "2 h 5 min" or "3 d 4 h". */
export function formatDurationMinutes(minutes: unknown, t: Translate): string {
  const value = toNonNegativeNumber(minutes);

  if (value === undefined) return MISSING_VALUE;

  const total = Math.round(value);

  if (total >= MINUTES_PER_DAY) {
    const days = Math.floor(total / MINUTES_PER_DAY);
    const hours = Math.floor((total % MINUTES_PER_DAY) / MINUTES_PER_HOUR);

    return joinDurationParts([
      t('alarm.duration.days', { value: days }),
      hours > 0 && t('alarm.duration.hours', { value: hours }),
    ]);
  }

  if (total >= MINUTES_PER_HOUR) {
    const hours = Math.floor(total / MINUTES_PER_HOUR);
    const rest = total % MINUTES_PER_HOUR;

    return joinDurationParts([
      t('alarm.duration.hours', { value: hours }),
      rest > 0 && t('alarm.duration.minutes', { value: rest }),
    ]);
  }

  return t('alarm.duration.minutes', { value: total });
}

function formatRejectionReasons(topReasons: unknown): Array<string> {
  if (!Array.isArray(topReasons)) return [];

  return topReasons
    .filter(
      (item): item is { reason: string; count: unknown } =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { reason?: unknown }).reason === 'string'
    )
    .slice(0, MAX_REJECTION_REASONS)
    .map(({ reason, count }) => `${reason} (${formatCount(count)})`);
}

/**
 * Builds the localized title and description of an alarm from its `type` and
 * `details`. The backend `message` (English) is only used for unknown types.
 */
export function describeAlarm(
  alarm: AlarmRead,
  t: Translate
): AlarmDescription {
  const details: Record<string, unknown> = alarm.details ?? {};

  switch (alarm.type) {
    case 'stale':
      return {
        title: t('alarm.type.stale'),
        description: t('alarm.message.stale', {
          silent: formatDurationMinutes(details.silent_minutes, t),
          max: formatDurationMinutes(details.max_silence_minutes, t),
        }),
        reasons: [],
      };
    case 'never_ran':
      return {
        title: t('alarm.type.never_ran'),
        description: t('alarm.message.never_ran', {
          max: formatDurationMinutes(details.max_silence_minutes, t),
        }),
        reasons: [],
      };
    case 'failing':
      return {
        title: t('alarm.type.failing'),
        description: t('alarm.message.failing'),
        reasons: [],
      };
    case 'rejected_rows':
      return {
        title: t('alarm.type.rejected_rows'),
        description: t('alarm.message.rejected_rows', {
          rejected: formatCount(details.rejected_count),
          window: formatDurationMinutes(details.window_minutes, t),
          threshold: formatCount(details.threshold),
        }),
        reasons: formatRejectionReasons(details.top_reasons),
      };
    default:
      return {
        title: String(alarm.type),
        description: alarm.message?.trim()
          ? alarm.message
          : t('alarm.message.unknown'),
        reasons: [],
      };
  }
}

function isKnownSeverity(
  severity: string
): severity is keyof typeof SEVERITY_TAG_STATUS {
  return severity in SEVERITY_TAG_STATUS;
}

export function getSeverityLabel(severity: string, t: Translate): string {
  return isKnownSeverity(severity) ? t(`alarm.severity.${severity}`) : severity;
}

export function getSeverityTagStatus(severity: string): AlarmTagStatus {
  return isKnownSeverity(severity) ? SEVERITY_TAG_STATUS[severity] : 'empty';
}

function getSeverityRank(severity: string): number {
  return SEVERITY_RANK[severity] ?? UNKNOWN_SEVERITY_RANK;
}

function getLastRunTime(alarm: AlarmRead): number {
  const time = alarm.last_run_at ? Date.parse(alarm.last_run_at) : Number.NaN;

  // A flow that never ran counts as the oldest.
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

/** Critical first, then the oldest last run first. Does not mutate input. */
export function sortAlarms(alarms: ReadonlyArray<AlarmRead>): Array<AlarmRead> {
  return [...alarms].sort(
    (a, b) =>
      getSeverityRank(a.severity) - getSeverityRank(b.severity) ||
      getLastRunTime(a) - getLastRunTime(b)
  );
}

export function toAlarmRows(
  alarms: ReadonlyArray<AlarmRead>,
  t: Translate
): Array<AlarmRow> {
  return sortAlarms(alarms).map((alarm, index) => ({
    key: `${alarm.type}:${alarm.flow_name}:${index}`,
    severity: alarm.severity,
    severityLabel: getSeverityLabel(alarm.severity, t),
    tagStatus: getSeverityTagStatus(alarm.severity),
    flowName: alarm.flow_name,
    lastRunAt: alarm.last_run_at ?? null,
    transactionId: alarm.transaction_id ?? null,
    ...describeAlarm(alarm, t),
  }));
}

function createRelativeTimeFormat(locale: string) {
  try {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  } catch {
    return new Intl.RelativeTimeFormat(FALLBACK_LOCALE, { numeric: 'auto' });
  }
}

/** Localized relative time ("5 minutes ago"); null without a valid date. */
export function formatRelativeTime(
  iso: string | null | undefined,
  now: Date,
  locale: string
): string | null {
  if (!iso) return null;

  const time = Date.parse(iso);

  if (Number.isNaN(time)) return null;

  const seconds = Math.round((time - now.getTime()) / 1000);
  const absSeconds = Math.abs(seconds);
  const formatter = createRelativeTimeFormat(locale);

  if (absSeconds < SECONDS_PER_MINUTE)
    return formatter.format(seconds, 'second');

  if (absSeconds < SECONDS_PER_HOUR)
    return formatter.format(Math.round(seconds / SECONDS_PER_MINUTE), 'minute');

  if (absSeconds < SECONDS_PER_DAY)
    return formatter.format(Math.round(seconds / SECONDS_PER_HOUR), 'hour');

  return formatter.format(Math.round(seconds / SECONDS_PER_DAY), 'day');
}
