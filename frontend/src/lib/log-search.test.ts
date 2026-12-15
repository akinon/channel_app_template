// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { buildFlowQueryParams, parseLogSearch } from '@/lib/log-search';

const TRANSACTION_ID = '0b6c8f8e-8d2a-4c1e-9f57-2b8f0c7d5a11';

describe('parseLogSearch: the Log page accepts a transaction id in the URL', () => {
  it('accepts a transaction id', () => {
    expect(parseLogSearch({ transaction_id: TRANSACTION_ID })).toEqual({
      transaction_id: TRANSACTION_ID,
    });
  });

  it('accepts upper-case ids and trims whitespace', () => {
    expect(
      parseLogSearch({ transaction_id: ` ${TRANSACTION_ID.toUpperCase()} ` })
    ).toEqual({ transaction_id: TRANSACTION_ID.toUpperCase() });
  });

  it.each([
    [{}],
    [{ transaction_id: '' }],
    [{ transaction_id: 'not-a-uuid' }],
    [{ transaction_id: 42 }],
    [{ transaction_id: [TRANSACTION_ID] }],
    [{ other: 'x' }],
  ])('ignores %o', (search) => {
    const parsed = parseLogSearch(search);

    // The key must be present so it overrides the raw URL value.
    expect(parsed).toHaveProperty('transaction_id', undefined);
  });
});

describe('buildFlowQueryParams: a linked transaction filters the flow list', () => {
  const pagination = { page: 2, size: 20 };
  const filters = { flow_name: 'Insert Products', status: 'FAILURE' };

  it('uses the filter values and pagination', () => {
    expect(buildFlowQueryParams(pagination, filters)).toEqual({
      limit: 20,
      offset: 20,
      flow_name: 'Insert Products',
      status: 'FAILURE',
    });
  });

  it('shows only the linked transaction, ignoring stored filters', () => {
    expect(buildFlowQueryParams(pagination, filters, TRANSACTION_ID)).toEqual({
      limit: 20,
      offset: 20,
      transaction_id: TRANSACTION_ID,
    });
  });
});
