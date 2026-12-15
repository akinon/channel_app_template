import '@akinon/fonts-jost-variable/wght-italic.css';
import '@akinon/ui-utils';
import '@akinon/fonts-jost-variable';
import '@akinon/fonts-jost-variable/wght.css';
import '@akinon/ui-normalize';

import { useAppClient } from '@akinon/app-client';
import { Icon } from '@akinon/icons';
import { PageContent } from '@akinon/ui-layout';
import type { QueryClient } from '@tanstack/react-query';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Suspense, useEffect, useState } from 'react';

import { Breadcrumb } from '@/components/breadcrumb';
import { PageHeading } from '@/components/page-heading';
import { useShellLocale } from '@/hooks/useShellLocale';
import { omnitronTokenSetter } from '@/lib/omnitron-token';
import { getContext } from '@/providers/query';

interface MyRouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Channel App - Akinon',
      },
    ],
    links: [
      {
        rel: 'icon',
        href: '/favicon.svg',
        type: 'image/svg+xml',
      },
    ],
  }),
  pendingComponent: () => (
    <div className="h-full flex items-center justify-center">
      <Icon icon="refresh" />
    </div>
  ),
  loader: () => ({
    crumb: 'channel_app',
  }),
  shellComponent: RootDocument,
});

function RootDocument() {
  const { isLoading, data } = useAppClient();
  const locale = useShellLocale();
  const setOmnitronToken = useServerFn(omnitronTokenSetter);
  const [isTokenSet, setIsTokenSet] = useState(false);

  useEffect(() => {
    if (data?.omnitronToken) {
      setOmnitronToken({ data: data.omnitronToken })
        .then((response) => {
          if (response.ok) {
            setIsTokenSet(true);
          }
        })
        .catch((error: unknown) => {
          console.error('Omnitron token could not be stored:', error);
        });
    }
  }, [data?.omnitronToken]);

  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body>
        {isLoading !== false || !isTokenSet ? (
          <div className="h-full flex items-center justify-center">
            <Icon icon="refresh" />
          </div>
        ) : (
          <>
            <Breadcrumb />

            <PageHeading />

            <PageContent className="px-7.5 py-10">
              <Suspense
                fallback={
                  <div className="h-full flex items-center justify-center">
                    <Icon icon="refresh" />
                  </div>
                }
              >
                <HydrationBoundary state={dehydrate(getContext().queryClient)}>
                  <Outlet />
                </HydrationBoundary>
              </Suspense>
            </PageContent>
          </>
        )}

        <Scripts />
      </body>
    </html>
  );
}
