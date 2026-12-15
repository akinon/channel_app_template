import { createServerFn } from '@tanstack/react-start';

import type { FetcherInput } from '@/lib/fetcher';
import { requestApi } from '@/lib/fetcher';
import { createHttpError } from '@/lib/http-error';

export const fetcher = createServerFn({
  method: 'POST',
})
  .inputValidator((input: unknown) => {
    if (
      typeof input !== 'object' ||
      input === null ||
      typeof (input as Partial<FetcherInput>).path !== 'string'
    ) {
      throw createHttpError('Invalid request: "path" must be a string.', 400);
    }

    return input as FetcherInput;
  })
  .handler(async ({ data }) => requestApi(data));
