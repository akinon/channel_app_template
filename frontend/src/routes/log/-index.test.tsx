import { AkinonUiProvider } from '@akinon/ui-system';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { formatDateTime } from '@/lib/date';
import { getContext } from '@/providers/query';
import { createTranslator, translate } from '@/test/utils';

import tr from '../../../public/locales/tr/translations.json';
import { Route as LogRoute } from './index';

const TRANSACTION_ID = '0b6c8f8e-8d2a-4c1e-9f57-2b8f0c7d5a11';

// Every way the frontend can reach the API is recorded here.
const api = vi.hoisted(() => ({
  calls: [] as Array<string>,
  respond: (path: string): unknown => {
    void path;
    return { total: 0, items: [] };
  },
}));
const openLog = vi.hoisted(() => vi.fn());
const page = vi.hoisted(() => ({
  flows: { items: [] as Array<Record<string, unknown>>, total: 0 },
  language: 'en',
}));

vi.mock('@/lib/mutator', () => ({
  mutator: (path: string) => {
    api.calls.push(path);
    return Promise.resolve(api.respond(path));
  },
}));

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      api.calls.push(path);
      return Promise.resolve(api.respond(path));
    },
}));

vi.mock('@/hooks/useOpenLog', () => ({
  useOpenLog: () => openLog,
}));

vi.mock('@akinon/app-client', () => ({
  useAppClient: () => ({ showToast: vi.fn(), navigate: vi.fn() }),
}));

const translateTr = createTranslator(tr);

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({
    t: page.language === 'tr' ? translateTr : translate,
    i18n: { language: page.language },
  }),
}));

function flowRequests() {
  return api.calls.filter((path) => path.startsWith('/api/flows?'));
}

// Longer than the filter bar's debounce, so a late request would show up.
function settle() {
  return act(() => new Promise((resolve) => setTimeout(resolve, 400)));
}

beforeEach(() => {
  api.calls = [];
  api.respond = (path) =>
    path.startsWith('/api/flows?') ? page.flows : { total: 0, items: [] };
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  focusManager.setFocused(undefined);
});

async function openLogPage(url: string) {
  const rootRoute = createRootRoute();
  const logRoute = LogRoute.update({
    id: '/log/',
    path: '/log/',
    getParentRoute: () => rootRoute,
  } as never);
  const { queryClient } = getContext();
  const router = createRouter({
    routeTree: rootRoute.addChildren([logRoute]),
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <AkinonUiProvider>
        <RouterProvider router={router} />
      </AkinonUiProvider>
    </QueryClientProvider>
  );

  await screen.findByText(
    page.language === 'tr' ? 'Channel App Günlükleri' : 'Channel App Logs'
  );
}

describe('Log page opened from an alarm', () => {
  beforeEach(() => {
    openLog.mockReset();
    page.flows = { items: [], total: 0 };
    page.language = 'en';
  });

  it('shows only the run of the linked transaction', async () => {
    await openLogPage(`/log?transaction_id=${TRANSACTION_ID}`);
    await settle();

    expect(flowRequests()).toEqual([
      `/api/flows?limit=20&offset=0&transaction_id=${TRANSACTION_ID}`,
    ]);
    expect(
      screen.getByText(`Transaction: ${TRANSACTION_ID}`)
    ).toBeInTheDocument();
  });

  it('goes back to all logs on "Show all logs"', async () => {
    await openLogPage(`/log?transaction_id=${TRANSACTION_ID}`);

    fireEvent.click(screen.getByText('Show all logs'));

    expect(openLog).toHaveBeenCalledWith();
  });

  it('ignores an invalid transaction id', async () => {
    await openLogPage('/log?transaction_id=not-a-uuid');
    await waitFor(() => expect(flowRequests()).toHaveLength(1));

    expect(flowRequests()[0]).not.toContain('transaction_id');
    expect(screen.queryByText(/^Transaction:/)).not.toBeInTheDocument();
  });
});

describe('Log list', () => {
  const STARTED_AT = '2026-12-14T14:27:06Z';

  function flowItem(overrides: Record<string, unknown>) {
    return {
      id: 'flow-1',
      transaction_id: TRANSACTION_ID,
      flow_name: 'Insert Products',
      flow_author: 'System',
      started_at: STARTED_AT,
      ended_at: STARTED_AT,
      status: 'SUCCESS',
      s3_key: null,
      failed_rows_count: 0,
      reasons_summary: null,
      ...overrides,
    };
  }

  beforeEach(() => {
    page.language = 'en';
    page.flows = {
      total: 2,
      items: [
        flowItem({
          id: 'flow-1',
          flow_name: 'Insert Products',
          failed_rows_count: 1,
        }),
        flowItem({
          id: 'flow-2',
          flow_name: 'Update Stocks',
          failed_rows_count: 0,
        }),
      ],
    };
  });

  async function rowOf(flowName: string) {
    return (await screen.findByText(flowName)).closest('tr')!;
  }

  it('shows how many rows the marketplace rejected per flow', async () => {
    await openLogPage('/log');
    const insertRow = await rowOf('Insert Products');

    expect(
      screen.getByRole('columnheader', { name: 'Rejected rows' })
    ).toBeInTheDocument();
    expect(within(insertRow).getByText('1')).toBeInTheDocument();
    expect(
      within(await rowOf('Update Stocks')).getByText('—')
    ).toBeInTheDocument();
  });

  it('shows status, author and dates in the current language', async () => {
    page.language = 'tr';
    await openLogPage('/log');

    const row = await rowOf('Insert Products');

    expect(within(row).getByText('Başarılı')).toBeInTheDocument();
    expect(within(row).getByText('Sistem')).toBeInTheDocument();
    expect(
      within(row).getAllByText(formatDateTime(STARTED_AT, 'tr'))
    ).toHaveLength(2);
    expect(within(row).queryByText('SUCCESS')).not.toBeInTheDocument();
  });
});

describe('Log page: one /api/flows request per page open', () => {
  beforeEach(() => {
    page.language = 'en';
    page.flows = {
      total: 25,
      items: Array.from({ length: 20 }, (_, index) => ({
        id: `flow-${index + 1}`,
        transaction_id: TRANSACTION_ID,
        flow_name: `Flow ${index + 1}`,
        flow_author: 'System',
        started_at: '2026-12-14T14:27:06Z',
        ended_at: null,
        status: 'SUCCESS',
        s3_key: null,
        failed_rows_count: 0,
        reasons_summary: null,
      })),
    };
  });

  it('does not fetch from the route loader', async () => {
    // The loader also runs during server rendering and on hover preloads.
    const { queryClient } = getContext();

    await LogRoute.options.loader?.({
      context: { queryClient },
      deps: { transactionId: undefined },
    } as never);

    expect(api.calls).toEqual([]);
  });

  it('calls /api/flows exactly once per page open', async () => {
    await openLogPage('/log');
    await screen.findByText('Flow 1');
    await settle();

    expect(flowRequests()).toEqual(['/api/flows?limit=20&offset=0']);
  });

  it('does not call the API again when the window regains focus', async () => {
    await openLogPage('/log');
    await screen.findByText('Flow 1');

    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 10 * 60 * 1000);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await settle();

    expect(flowRequests()).toHaveLength(1);
  });

  it('loads the list again with the refresh button', async () => {
    await openLogPage('/log');
    await screen.findByText('Flow 1');

    fireEvent.click(screen.getByText('REFRESH'));

    await waitFor(() => expect(flowRequests()).toHaveLength(2));
    expect(flowRequests()[1]).toBe('/api/flows?limit=20&offset=0');
  });

  it('loads the next page of flows', async () => {
    await openLogPage('/log');
    await screen.findByText('Flow 1');

    // Akitable shows the same pager above and below the table.
    const [nextPage] = screen.getAllByTitle('Next Page');
    fireEvent.click(within(nextPage).getByRole('button'));

    await waitFor(() =>
      expect(flowRequests().at(-1)).toBe('/api/flows?limit=20&offset=20')
    );
  });
});

describe('Log page with a saved filter', () => {
  beforeEach(() => {
    page.language = 'en';
    page.flows = { items: [], total: 0 };
  });

  // Saves a filter the way a user does: type it, let the filter bar store
  // it, then leave the page.
  async function saveFlowAuthorFilter(author: string) {
    await openLogPage('/log');
    fireEvent.change(screen.getByPlaceholderText('Flow Author'), {
      target: { value: author },
    });
    await settle();
    cleanup();
    api.calls = [];
  }

  it('sends one request that already carries the saved filter', async () => {
    await saveFlowAuthorFilter('System');

    await openLogPage('/log');
    await waitFor(() => expect(flowRequests()).toHaveLength(1));
    await settle();

    expect(flowRequests()).toEqual([
      '/api/flows?limit=20&offset=0&flow_author=System',
    ]);
  });

  it('sends one unfiltered request when no filter is saved', async () => {
    await openLogPage('/log');
    await waitFor(() => expect(flowRequests()).toHaveLength(1), {
      timeout: 1000,
    });
    await settle();

    expect(flowRequests()).toEqual(['/api/flows?limit=20&offset=0']);
  });

  it('opens a linked transaction at once and ignores the saved filter', async () => {
    await saveFlowAuthorFilter('System');

    await openLogPage(`/log?transaction_id=${TRANSACTION_ID}`);
    await waitFor(() => expect(flowRequests()).toHaveLength(1), {
      timeout: 200,
    });
    await settle();

    expect(flowRequests()).toEqual([
      `/api/flows?limit=20&offset=0&transaction_id=${TRANSACTION_ID}`,
    ]);
  });
});
