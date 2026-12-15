import { createServerFn } from '@tanstack/react-start';

import { useAppSession } from '@/lib/session';
import { validateOmnitronToken } from '@/lib/token-validation';

export const omnitronTokenSetter = createServerFn({
  method: 'POST',
})
  .inputValidator((data: string) => validateOmnitronToken(data))
  .handler(async ({ data }) => {
    const session = await useAppSession();

    await session.update({
      omnitronToken: data,
    });

    return new Response(null, { status: 204 });
  });
