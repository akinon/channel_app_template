import { createHttpError } from '@/lib/http-error';

export const OMNITRON_TOKEN_MAX_LENGTH = 256;

const OMNITRON_TOKEN_PATTERN = /^[A-Za-z0-9._-]+$/;

/**
 * Accepts only non-empty tokens of at most 256 characters from
 * `[A-Za-z0-9._-]`; anything else is rejected with a 400 error.
 */
export function validateOmnitronToken(token: unknown): string {
  const isValid =
    typeof token === 'string' &&
    token.length > 0 &&
    token.length <= OMNITRON_TOKEN_MAX_LENGTH &&
    OMNITRON_TOKEN_PATTERN.test(token);

  if (!isValid) throw createHttpError('Invalid Omnitron token format.', 400);

  return token;
}
