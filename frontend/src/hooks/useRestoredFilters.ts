import type { FieldValues } from '@akinon/akiform';
import { useCallback, useEffect, useState } from 'react';

/**
 * The filter bar (Akifilter) restores a saved filter from the browser and
 * reports it through `onValuesChange` after its 300 ms debounce. With nothing
 * saved it reports nothing at all, and it offers no other way to know that.
 * So the list waits for the first report, or this long when none comes.
 */
export const FILTER_RESTORE_TIMEOUT_MS = 500;

/**
 * Holds the filter bar's values and tells whether the saved filter (if any)
 * has been restored yet, so the first list request can already use it.
 * Restoring starts again each time the filter bar is shown.
 */
export function useRestoredFilters(isFilterBarShown: boolean) {
  const [filters, setFilters] = useState<FieldValues>({});
  const [isRestored, setIsRestored] = useState(false);

  useEffect(() => {
    if (!isFilterBarShown) {
      setIsRestored(false);
      return;
    }

    const timer = setTimeout(
      () => setIsRestored(true),
      FILTER_RESTORE_TIMEOUT_MS
    );

    return () => clearTimeout(timer);
  }, [isFilterBarShown]);

  const handleFiltersChange = useCallback((values: FieldValues) => {
    setFilters(values);
    setIsRestored(true);
  }, []);

  return { filters, isRestored, handleFiltersChange };
}
