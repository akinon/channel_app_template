import { createHttpError } from '@/lib/http-error';

export const API_PATH_PREFIX = '/api/';

const INVALID_API_PATH_MESSAGE =
  'Invalid API path: only relative paths under /api/ are allowed.';

// The WHATWG URL parser silently drops tabs/newlines and trims spaces, which
// could turn ".\t." into "..". Reject whitespace and control characters.
const FORBIDDEN_CHARACTERS = /[\s\p{Cc}\\]/u;
const MAX_DECODE_ROUNDS = 3;

function rejectPath(): never {
  throw createHttpError(INVALID_API_PATH_MESSAGE, 400);
}

function getPathname(path: string): string {
  return path.split(/[?#]/, 1)[0];
}

function hasDotDotSegment(pathname: string): boolean {
  return pathname.split('/').some((segment) => segment === '..');
}

/**
 * Checks the raw path and its percent-decoded forms for ".." segments, so
 * "%2e%2e", ".%2e", "%2e%2e%2f" and double-encoded variants are rejected too.
 */
function hasTraversal(pathname: string): boolean {
  let current = pathname;

  for (let round = 0; round <= MAX_DECODE_ROUNDS; round++) {
    if (hasDotDotSegment(current) || current.includes('\\')) return true;

    let decoded: string;

    try {
      decoded = decodeURIComponent(current);
    } catch {
      return true;
    }

    if (decoded === current) return false;

    current = decoded;
  }

  return true;
}

/**
 * Resolves a caller-supplied API path against the API base URL.
 *
 * Only relative paths under `/api/` are accepted. Anything that could point the
 * request (and the channel token sent with it) at another origin or outside the
 * API is rejected with a 400 error before any request is made.
 */
export function resolveApiUrl(path: string, base: string): URL {
  if (typeof path !== 'string' || !path.startsWith(API_PATH_PREFIX))
    rejectPath();

  if (FORBIDDEN_CHARACTERS.test(path)) rejectPath();

  if (hasTraversal(getPathname(path))) rejectPath();

  const baseUrl = new URL(base);
  const url = new URL(path, baseUrl);

  if (url.origin !== baseUrl.origin) rejectPath();

  if (!url.pathname.startsWith(API_PATH_PREFIX)) rejectPath();

  return url;
}
