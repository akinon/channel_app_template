import { AkinonUiProvider } from '@akinon/ui-system';
import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Suspense } from 'react';

import en from '../../public/locales/en/translations.json';
import { getContext } from '../providers/query';

type TranslationTree = { [key: string]: string | TranslationTree };

/**
 * Minimal i18next-style `t` backed by the real translation file, so tests
 * assert the strings users see (and fail when a key is missing).
 */
export function createTranslator(resources: TranslationTree = en) {
  return (key: string, options?: Record<string, unknown>): string => {
    const value = key
      .split('.')
      .reduce<unknown>(
        (node, part) =>
          node && typeof node === 'object'
            ? (node as TranslationTree)[part]
            : undefined,
        resources
      );

    if (typeof value !== 'string') return key;

    return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) =>
      options && options[name] !== undefined ? String(options[name]) : match
    );
  };
}

export const translate = createTranslator();

export function renderWithProviders(
  ui: ReactElement,
  { queryClient = getContext().queryClient }: { queryClient?: QueryClient } = {}
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AkinonUiProvider>
        <Suspense fallback={<div>suspense-fallback</div>}>{ui}</Suspense>
      </AkinonUiProvider>
    </QueryClientProvider>
  );
}
