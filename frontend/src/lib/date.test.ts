// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { formatDateTime } from '@/lib/date';

// A local time, so the expectations do not depend on the machine's timezone.
const LOCAL_DATE = new Date(2026, 11, 14, 14, 27, 6);

describe('formatDateTime', () => {
  it('formats dates in Turkish as day.month.year and 24-hour time', () => {
    expect(formatDateTime(LOCAL_DATE.toISOString(), 'tr')).toBe(
      '14.12.2026 14:27:06'
    );
  });

  it('formats dates in English in the English style', () => {
    expect(formatDateTime(LOCAL_DATE.toISOString(), 'en')).toBe(
      '12/14/2026, 2:27:06 PM'
    );
  });

  it('accepts timestamps and Date objects', () => {
    expect(formatDateTime(LOCAL_DATE.getTime(), 'tr')).toBe(
      '14.12.2026 14:27:06'
    );
    expect(formatDateTime(LOCAL_DATE, 'tr')).toBe('14.12.2026 14:27:06');
  });

  it.each([[null], [undefined], [''], ['not-a-date']])(
    'shows a dash for %s',
    (value) => {
      expect(formatDateTime(value, 'tr')).toBe('—');
    }
  );

  it('falls back to English for an unknown locale tag', () => {
    expect(formatDateTime(LOCAL_DATE, 'not a locale!')).toBe(
      '12/14/2026, 2:27:06 PM'
    );
  });
});
