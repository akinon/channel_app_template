import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AlarmsResponse } from '@/api/schemas';
import { formatDateTime } from '@/lib/date';
import { renderWithProviders, translate } from '@/test/utils';

import { Route } from './index';

const NOW = new Date('2026-12-14T12:00:00Z');
const FAILING_TX = '0b6c8f8e-8d2a-4c1e-9f57-2b8f0c7d5a11';

const RESPONSE: AlarmsResponse = {
  items: [
    {
      type: 'rejected_rows',
      severity: 'warning',
      flow_name: 'Insert Products',
      message: '12 rows rejected',
      last_run_at: '2026-12-14T11:55:00Z',
      transaction_id: null,
      details: {
        rejected_count: 12,
        window_minutes: 60,
        threshold: 1,
        top_reasons: [{ reason: 'Invalid barcode', count: 12 }],
      },
    },
    {
      type: 'failing',
      severity: 'critical',
      flow_name: 'Update Stocks',
      message: 'Last run failed',
      last_run_at: '2026-12-14T10:00:00Z',
      transaction_id: FAILING_TX,
      details: {},
    },
    {
      type: 'never_ran',
      severity: 'warning',
      flow_name: 'Update Prices',
      message: 'Never ran',
      last_run_at: null,
      transaction_id: null,
      details: { max_silence_minutes: 30 },
    },
  ],
  counts: { critical: 1, warning: 2 },
  evaluated_at: '2026-12-14T11:59:00Z',
};

interface AlarmsState {
  data?: AlarmsResponse;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}

const state = vi.hoisted(() => ({ current: {} as AlarmsState }));
const openLog = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useAlarms', () => ({
  useAlarms: () => state.current,
}));

vi.mock('@/hooks/useOpenLog', () => ({
  useOpenLog: () => openLog,
}));

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en' } }),
}));

function setAlarms(overrides: Partial<AlarmsState>) {
  state.current = {
    data: RESPONSE,
    isPending: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  };
}

function renderPage() {
  const Page = Route.options.component!;

  return renderWithProviders(<Page />);
}

function getRows() {
  return screen
    .getAllByRole('row')
    .filter((row) => row.querySelector('td') !== null);
}

describe('Alarm page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    openLog.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists active alarms with critical ones first', () => {
    setAlarms({});
    renderPage();

    const rows = getRows();

    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText('Critical')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Update Stocks')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Update Prices')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Insert Products')).toBeInTheDocument();
  });

  it('shows localized descriptions and the last run as relative time', () => {
    setAlarms({});
    renderPage();

    const [failing, neverRan, rejected] = getRows();

    expect(
      within(failing).getByText('The last run ended with an error.')
    ).toBeInTheDocument();
    expect(within(failing).getByText('2 hours ago')).toBeInTheDocument();
    expect(within(neverRan).getByText('Never')).toBeInTheDocument();
    expect(
      within(rejected).getByText(
        'Rejected rows in the last 1 h: 12 (threshold: 1).'
      )
    ).toBeInTheDocument();
    expect(
      within(rejected).getByText('Invalid barcode (12)')
    ).toBeInTheDocument();
    expect(within(rejected).getByText('5 minutes ago')).toBeInTheDocument();
  });

  it('shows the summary counts and the evaluation time', () => {
    setAlarms({});
    renderPage();

    expect(screen.getByText('Critical: 1')).toBeInTheDocument();
    expect(screen.getByText('Warning: 2')).toBeInTheDocument();
    expect(
      screen.getByText(
        `Last evaluated: ${formatDateTime(RESPONSE.evaluated_at, 'en')}`
      )
    ).toBeInTheDocument();
  });

  it('offers "Open log" only for alarms with a transaction', () => {
    setAlarms({});
    renderPage();

    const [failing, neverRan, rejected] = getRows();

    expect(within(neverRan).queryByText('Open log')).not.toBeInTheDocument();
    expect(within(rejected).queryByText('Open log')).not.toBeInTheDocument();

    fireEvent.click(within(failing).getByText('Open log'));

    expect(openLog).toHaveBeenCalledWith(FAILING_TX);
  });

  it('refreshes on demand', () => {
    const refetch = vi.fn();
    setAlarms({ refetch });
    renderPage();

    fireEvent.click(screen.getByText('Refresh'));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state with the last evaluation time', () => {
    setAlarms({
      data: { ...RESPONSE, items: [], counts: { critical: 0, warning: 0 } },
    });
    renderPage();

    expect(screen.getByText('No active alarms')).toBeInTheDocument();
    expect(
      screen.getByText(
        `Last evaluated: ${formatDateTime(RESPONSE.evaluated_at, 'en')}`
      )
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('row')).toHaveLength(0);
  });

  it('shows an error state with a retry action', () => {
    const refetch = vi.fn();
    setAlarms({
      data: undefined,
      isError: true,
      error: new Error('Service Unavailable'),
      refetch,
    });
    renderPage();

    expect(screen.getByText('Alarms could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Service Unavailable')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Try again'));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('keeps showing alarms when a background refresh fails', () => {
    setAlarms({ isError: true, error: new Error('Bad Gateway') });
    renderPage();

    expect(getRows()).toHaveLength(3);
    expect(screen.getByText('Refresh failed: Bad Gateway')).toBeInTheDocument();
  });
});
