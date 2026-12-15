import { fetcher } from './rpc';

export const mutator = async <T>(
  path: string,
  options?: RequestInit
): Promise<T> => {
  const { body, method, headers, credentials } = options || {};

  const response = await fetcher({
    data: {
      path,
      options: {
        body: body ? JSON.stringify(body) : undefined,
        method,
        headers,
        credentials,
      },
    },
  });

  return response as unknown as T;
};
