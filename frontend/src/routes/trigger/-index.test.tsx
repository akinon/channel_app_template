import { focusManager } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getContext } from '@/providers/query';
import { renderWithProviders, translate } from '@/test/utils';

import { Route } from './index';

const TASKS = [
  { name: 'channel_app_template.tasks.insert_products', args: [] },
  { name: 'channel_app_template.tasks.update_stocks', args: [] },
];

// Every way the frontend can reach the API is recorded here.
const apiCalls = vi.hoisted(() => [] as Array<string>);

vi.mock('@/lib/mutator', () => ({
  mutator: (path: string) => {
    apiCalls.push(path);
    return Promise.resolve(TASKS);
  },
}));

vi.mock('@/hooks/useClientMutator', () => ({
  useClientMutator:
    () =>
    ({ path }: { path: string }) => {
      apiCalls.push(path);
      return Promise.resolve(TASKS);
    },
}));

vi.mock('@akinon/app-client', () => ({
  useAppClient: () => ({ showToast: vi.fn() }),
}));

vi.mock('@akinon/akilocale/react', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en' } }),
}));

async function openTriggerPage() {
  const { queryClient } = getContext();

  await Route.options.loader?.({ context: { queryClient } } as never);

  const Page = Route.options.component!;
  renderWithProviders(<Page />, { queryClient });

  await screen.findByText('channel_app_template.tasks.insert_products');
}

describe('Trigger page: one /api/task-list request per page open', () => {
  beforeEach(() => {
    apiCalls.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    focusManager.setFocused(undefined);
  });

  it('does not fetch from the route loader', async () => {
    // The loader also runs during server rendering and on hover preloads.
    const { queryClient } = getContext();

    await Route.options.loader?.({ context: { queryClient } } as never);

    expect(apiCalls).toEqual([]);
  });

  it('calls /api/task-list exactly once per page open', async () => {
    await openTriggerPage();

    expect(apiCalls).toEqual(['/api/task-list']);
  });

  it('does not call the API again when the window regains focus', async () => {
    await openTriggerPage();

    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 10 * 60 * 1000);

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(apiCalls).toHaveLength(1);
  });
});
