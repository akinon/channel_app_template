const MISSING_VALUE = '—';
const FALLBACK_LOCALE = 'en';

/**
 * Formats a date and time in the UI language, e.g. "14.12.2026 14:27:06" in
 * Turkish and "12/14/2026, 2:27:06 PM" in English. Used for every date shown
 * in the app so all pages look the same.
 */
export function formatDateTime(
  value: string | number | Date | null | undefined,
  locale: string
): string {
  if (value === null || value === undefined || value === '')
    return MISSING_VALUE;

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return MISSING_VALUE;

  try {
    return date.toLocaleString(locale);
  } catch {
    return date.toLocaleString(FALLBACK_LOCALE);
  }
}
