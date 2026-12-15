// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { sliceDataByPagination, toPaginatedData } from '@/lib/table';

describe('toPaginatedData: empty report results become an empty table', () => {
  it('turns an empty report ([]) into an empty table', () => {
    expect(toPaginatedData([])).toEqual({ count: 0, results: [] });
  });

  it.each([[undefined], [null], [{ detail: 'Not found' }], ['oops']])(
    'treats a non-array payload %s as empty',
    (payload) => {
      expect(toPaginatedData(payload)).toEqual({ count: 0, results: [] });
    }
  );

  it('keeps rows and counts them', () => {
    const rows = [{ pk: 1 }, { pk: 2 }];

    expect(toPaginatedData(rows)).toEqual({ count: 2, results: rows });
  });
});

describe('sliceDataByPagination', () => {
  it('returns the requested page and the total count', () => {
    const results = Array.from({ length: 25 }, (_, index) => ({ pk: index }));

    const page = sliceDataByPagination(
      { page: 2, size: 20 },
      { count: results.length, results }
    );

    expect(page.count).toBe(25);
    expect(page.results).toHaveLength(5);
    expect(page.results[0]).toEqual({ pk: 20 });
  });
});
