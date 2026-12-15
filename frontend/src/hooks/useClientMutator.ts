import { useServerFn } from '@tanstack/react-start';

import { fetcher } from '@/lib/rpc';

export const useClientMutator = () => {
  const clientMutator = useServerFn(fetcher);

  return ({
    path,
    data,
    method = 'GET',
    otherOptions,
  }: {
    path: string;
    data?: any;
    method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'GET';
    otherOptions?: RequestInit;
  }) => {
    return clientMutator({
      data: {
        path,
        options: {
          body: data ? JSON.stringify(data) : undefined,
          method,
          ...otherOptions,
        },
      },
    });
  };
};
