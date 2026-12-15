import type { FullpageApplicationConfig } from '@akinon/app-client';
import { AppClientProvider } from '@akinon/app-client';
import { AkinonUiProvider } from '@akinon/ui-system';

import { MENU_ITEMS } from '@/constants/menu';
import { getRouter } from '@/router';

export const AkinonProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const config: FullpageApplicationConfig = {
    isDev: process.env.NODE_ENV === 'development',
    forceRedirect: true,
    menu: MENU_ITEMS,
    navigation: {
      navigate: ({ path }) => {
        getRouter().navigate({ to: path });
      },
    },
  };

  return (
    <AkinonUiProvider>
      <AppClientProvider config={config}>{children}</AppClientProvider>
    </AkinonUiProvider>
  );
};
