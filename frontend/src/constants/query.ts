/**
 * How long data fetched once per page open (Dashboard counts, reports) stays
 * fresh. Without it, a page that resumes slowly after loading would request
 * the same data a second time.
 */
export const PAGE_DATA_STALE_TIME_MS = 30_000;
