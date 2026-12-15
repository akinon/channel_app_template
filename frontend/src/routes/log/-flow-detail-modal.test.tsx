import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as FlowsApi from '@/api/flows/flows';
import type { LogEntityEventRead } from '@/api/schemas';
import { renderWithProviders, translate } from '@/test/utils';
import type { Flow } from '@/types/log';

import FlowDetailModal from './-flow-detail-modal';

const FLOW_ID = '7d3f0a52-0c11-4a0e-9a8e-5f2b8c6d1e90';

const flow: Flow = {
  id: FLOW_ID,
  flow_name: 'Insert Products',
  created_at: '2026-12-14T14:27:00Z',
  status: 'SUCCESS',
  failed_rows_count: 1,
  reasons_summary: { 'E2E: marketplace rejected this SKU': 1 },
};

function rejectedEvent(index: number): LogEntityEventRead {
  return {
    id: index,
    entity_type: 'sku',
    entity_id: `SKU-${index}`,
    step_name: 'send_products',
    event_kind: 'failed',
    summary: { reason: `Reason ${index}` },
    created_at: '2026-12-14T14:27:06Z',
  };
}

const api = vi.hoisted(() => ({
  calls: [] as Array<string>,
  respond: (() => ({ total: 0, items: [] })) as (
    offset: number,
    limit: number
  ) => { total: number; items: Array<unknown> },
}));

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      api.calls.push(path);
      const query = new URLSearchParams(path.split('?')[1]);
      return Promise.resolve(
        api.respond(Number(query.get('offset')), Number(query.get('limit')))
      );
    },
}));

vi.mock('@/lib/mutator', () => ({
  mutator: () => Promise.resolve([]),
}));

vi.mock('@/api/flows/flows', async (importOriginal) => ({
  ...(await importOriginal<typeof FlowsApi>()),
  useGetFlowStepsApiFlowsFlowIdStepsGet: () => ({
    data: [],
    isFetching: false,
    isPending: false,
    isError: false,
    error: null,
  }),
}));

vi.mock('@akinon/app-client', () => ({
  useAppClient: () => ({ showToast: vi.fn() }),
}));

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en' } }),
}));

function renderModal(overrides: Partial<Flow> = {}, onClose = vi.fn()) {
  return renderWithProviders(
    <FlowDetailModal
      flow={{ ...flow, ...overrides }}
      isFlowDetailModalOpen
      handleCloseFlowDetailModal={onClose}
      onOpenPayload={vi.fn()}
    />
  );
}

function eventCalls() {
  return api.calls.filter((path) => path.includes('/events'));
}

describe('Flow detail: rejected rows', () => {
  beforeEach(() => {
    api.calls = [];
    api.respond = () => ({
      total: 1,
      items: [
        {
          id: 11,
          entity_type: 'sku',
          entity_id: 'FXTR-PRDCT-007-Black',
          step_name: 'send_products',
          event_kind: 'failed',
          summary: { reason: 'E2E: marketplace rejected this SKU' },
          created_at: '2026-12-14T14:27:06Z',
        },
      ],
    });
  });

  it('lists each rejected row with entity, step and reason', async () => {
    renderModal();

    const cell = await screen.findByText('FXTR-PRDCT-007-Black');
    const row = cell.closest('tr')!;

    expect(within(row).getByText('SKU')).toBeInTheDocument();
    expect(within(row).getByText('send_products')).toBeInTheDocument();
    expect(
      within(row).getByText('E2E: marketplace rejected this SKU')
    ).toBeInTheDocument();
    expect(eventCalls()).toEqual([
      `/api/flows/${FLOW_ID}/events?kind=failed&limit=20&offset=0`,
    ]);
  });

  it('summarises the rejection reasons with their counts', async () => {
    renderModal({
      failed_rows_count: 3,
      reasons_summary: { 'Invalid barcode': 2, 'Price too low': 1 },
    });

    expect(await screen.findByText('Invalid barcode (2)')).toBeInTheDocument();
    expect(screen.getByText('Price too low (1)')).toBeInTheDocument();
    expect(screen.getByText('Rejected rows: 3')).toBeInTheDocument();
  });

  it('hides the section and loads nothing when no row was rejected', () => {
    renderModal({ failed_rows_count: 0, reasons_summary: null });

    expect(screen.queryByText(/^Rejected rows/)).not.toBeInTheDocument();
    expect(eventCalls()).toEqual([]);
  });

  it('loads the next page of rejected rows', async () => {
    api.respond = (offset, limit) => ({
      total: 25,
      items: Array.from({ length: Math.min(limit, 25 - offset) }, (_, index) =>
        rejectedEvent(offset + index + 1)
      ),
    });
    renderModal({ failed_rows_count: 25 });

    const firstRow = await screen.findByText('SKU-1');
    const section = firstRow.closest('.akinon-card') as HTMLElement;

    // Akitable shows the same pager above and below the table.
    const [nextPage] = within(section).getAllByTitle('Next Page');
    fireEvent.click(within(nextPage).getByRole('button'));

    expect(await screen.findByText('SKU-21')).toBeInTheDocument();
    expect(screen.queryByText('SKU-1')).not.toBeInTheDocument();
    expect(eventCalls().at(-1)).toBe(
      `/api/flows/${FLOW_ID}/events?kind=failed&limit=20&offset=20`
    );
  });

  it('explains when the rejected rows are no longer available', async () => {
    api.respond = () => ({ total: 0, items: [] });
    renderModal({ failed_rows_count: 2 });

    expect(
      await screen.findByText('No rejected rows were found for this run.')
    ).toBeInTheDocument();
  });

  it('closes with a translated Close button instead of OK and Cancel', () => {
    const onClose = vi.fn();
    renderModal({ failed_rows_count: 0 }, onClose);

    fireEvent.click(screen.getByText('Close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('OK')).not.toBeInTheDocument();
    expect(screen.queryByText('Cancel')).not.toBeInTheDocument();
  });
});
