// @vitest-environment node
import { describe, expect, it } from 'vitest';

import type { LogEntityEventRead } from '@/api/schemas';
import {
  buildRejectedRowsParams,
  formatRejectedRowsCount,
  getEntityTypeLabel,
  toReasonCounts,
  toRejectedRows,
} from '@/lib/rejected-rows';
import { createTranslator, translate } from '@/test/utils';

import tr from '../../public/locales/tr/translations.json';

const translateTr = createTranslator(tr);

function event(
  overrides: Partial<LogEntityEventRead> = {}
): LogEntityEventRead {
  return {
    id: 1,
    entity_type: 'sku',
    entity_id: 'FXTR-PRDCT-007-Black',
    step_name: 'send_products',
    event_kind: 'failed',
    summary: { reason: 'E2E: marketplace rejected this SKU' },
    created_at: '2026-12-14T14:27:06Z',
    ...overrides,
  };
}

describe('rejected rows table', () => {
  it('maps a rejected row to entity, step and reason', () => {
    expect(toRejectedRows([event()], translate)).toEqual([
      {
        key: '1',
        entityType: 'sku',
        entityTypeLabel: 'SKU',
        entityId: 'FXTR-PRDCT-007-Black',
        stepName: 'send_products',
        reason: 'E2E: marketplace rejected this SKU',
        createdAt: '2026-12-14T14:27:06Z',
      },
    ]);
  });

  it.each([
    ['sku', 'SKU', 'SKU'],
    ['product', 'Product', 'Ürün'],
    ['order_number', 'Order no.', 'Sipariş no.'],
    ['remote_id', 'Remote ID', 'Pazaryeri ID'],
  ])('labels the %s entity type', (entityType, english, turkish) => {
    expect(getEntityTypeLabel(entityType, translate)).toBe(english);
    expect(getEntityTypeLabel(entityType, translateTr)).toBe(turkish);
  });

  it('shows an unknown entity type as it is', () => {
    expect(getEntityTypeLabel('barcode', translate)).toBe('barcode');
  });

  it.each([
    ['no summary', null],
    ['summary without reason', { stock: 3 }],
    ['blank reason', { reason: '  ' }],
    ['non-text reason', { reason: 42 }],
  ])('explains a missing reason (%s)', (_, summary) => {
    expect(toRejectedRows([event({ summary })], translate)[0].reason).toBe(
      'No reason given'
    );
  });

  it('returns no rows for no events', () => {
    expect(toRejectedRows([], translate)).toEqual([]);
  });
});

describe('reasons summary', () => {
  it('lists reasons with their counts, most frequent first', () => {
    expect(
      toReasonCounts({
        'Price too low': 2,
        'Invalid barcode': 5,
        'Missing image': 2,
      })
    ).toEqual([
      { reason: 'Invalid barcode', count: 5 },
      { reason: 'Missing image', count: 2 },
      { reason: 'Price too low', count: 2 },
    ]);
  });

  it.each([[null], [undefined], ['x'], [[1, 2]]])(
    'is empty for %s',
    (summary) => {
      expect(toReasonCounts(summary)).toEqual([]);
    }
  );

  it('skips entries without a positive count', () => {
    expect(toReasonCounts({ ok: 1, zero: 0, text: 'many' })).toEqual([
      { reason: 'ok', count: 1 },
    ]);
  });
});

describe('rejected rows count in the flow list', () => {
  it.each([
    [3, '3'],
    [0, '—'],
    [undefined, '—'],
    [null, '—'],
  ])('shows %s as "%s"', (count, expected) => {
    expect(formatRejectedRowsCount(count)).toBe(expected);
  });
});

describe('rejected rows request', () => {
  it('asks for failed rows of the current page', () => {
    expect(buildRejectedRowsParams({ page: 1, size: 20 })).toEqual({
      kind: 'failed',
      limit: 20,
      offset: 0,
    });
    expect(buildRejectedRowsParams({ page: 3, size: 50 })).toEqual({
      kind: 'failed',
      limit: 50,
      offset: 100,
    });
  });

  it('never asks for more than the API allows per page', () => {
    expect(buildRejectedRowsParams({ page: 2, size: 250 })).toEqual({
      kind: 'failed',
      limit: 100,
      offset: 100,
    });
  });
});
