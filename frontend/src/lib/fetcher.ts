import { resolveApiUrl } from '@/lib/api-url';
import { createHttpError } from '@/lib/http-error';
import { useAppSession } from '@/lib/session';

export interface FetcherInput {
  path: string;
  options?: RequestInit;
}

// FastAPI prefixes validation locations with where the value came from.
const VALIDATION_LOCATION_SOURCES = new Set([
  'body',
  'query',
  'path',
  'header',
  'cookie',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatValidationLocation(loc: unknown): string {
  if (typeof loc === 'string') return loc;
  if (!Array.isArray(loc)) return '';

  const parts = loc.map(String);
  const withoutSource =
    parts.length > 1 && VALIDATION_LOCATION_SOURCES.has(parts[0])
      ? parts.slice(1)
      : parts;

  return withoutSource.join('.');
}

function formatValidationItem(item: unknown): string | undefined {
  if (typeof item === 'string') return item || undefined;
  if (!isRecord(item) || typeof item.msg !== 'string') return undefined;

  const location = formatValidationLocation(item.loc);

  return location ? `${location}: ${item.msg}` : item.msg;
}

/**
 * Builds a readable message from an API error body. Handles FastAPI's
 * `{ detail: string }`, validation lists (`{ detail: [{ loc, msg }] }`) and
 * `{ detail: { message } }` / `{ message }` shapes.
 */
export function formatErrorBody(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;

  const { detail, message } = body;

  if (typeof detail === 'string' && detail.trim()) return detail;

  if (Array.isArray(detail)) {
    const messages = detail
      .map(formatValidationItem)
      .filter((item): item is string => Boolean(item));

    if (messages.length) return messages.join(', ');
  }

  if (isRecord(detail) && typeof detail.message === 'string')
    return detail.message;

  if (typeof message === 'string' && message.trim()) return message;

  return undefined;
}

export async function extractApiErrorMessage(
  response: Response
): Promise<string> {
  const fallback =
    response.statusText || `Request failed with status ${response.status}`;

  try {
    const text = await response.text();

    return (text && formatErrorBody(JSON.parse(text))) || fallback;
  } catch {
    return fallback;
  }
}

export const fetcherFn = async (
  url: string,
  options: RequestInit = {
    method: 'GET',
  }
) => {
  const session = await useAppSession();

  if (!session.data.omnitronToken) {
    throw createHttpError('Omnitron token is missing in session.', 401);
  }

  const { headers, ...rest } = options;

  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Token ${session.data.omnitronToken}`,
        'Content-Type': 'application/json',
        ...headers,
      },
      ...rest,
    });
  } catch (error) {
    // Network failure: no status, so react-query may retry it.
    throw new Error(
      `API request failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }

  if (!response.ok) {
    const message = await extractApiErrorMessage(response);

    console.error('Fetch error:', {
      url,
      status: response.status,
      statusText: response.statusText,
      message,
    });

    throw createHttpError(message, response.status);
  }

  return response;
};

export function getApiBaseUrl(): string {
  // default to localhost 8007 in production
  // but can be overridden by environment variable for development
  return process.env.API_URL || 'http://0.0.0.0:8007';
}

/**
 * Proxies a request to the channel app API with the session's Omnitron token.
 * The path is validated first; an invalid path fails with 400 and no request
 * is sent.
 *
 * Resolves to the parsed JSON body (null when empty), or an ArrayBuffer for
 * blob downloads. Typed `any` so call sites can cast it to the
 * orval-generated response types.
 */
export async function requestApi(
  { path, options }: FetcherInput,
  base: string = getApiBaseUrl()
): Promise<any> {
  const url = resolveApiUrl(path, base);
  const response = await fetcherFn(url.toString(), options);

  const requestHeaders = options?.headers as
    | Record<string, unknown>
    | undefined;

  if (requestHeaders?.responseType === 'blob') {
    return response.arrayBuffer();
  }

  const text = await response.text();

  return text ? JSON.parse(text) : null;
}
