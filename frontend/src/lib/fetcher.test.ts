// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { extractApiErrorMessage, requestApi } from '@/lib/fetcher';
import { getErrorStatus } from '@/lib/http-error';

const TOKEN = 'channel-token-123';
const BASE = 'http://0.0.0.0:8007';

vi.mock('@/lib/session', () => ({
  useAppSession: vi.fn(() =>
    Promise.resolve({ data: { omnitronToken: TOKEN } })
  ),
}));

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

async function captureError(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  throw new Error('expected promise to reject');
}

describe('requestApi: the token is only sent to the API origin', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    'https://evil.example/x',
    '//evil.example/x',
    '\\\\evil.example/x',
    '/api/../admin',
    '/api/%2e%2e/admin',
  ])('rejects %s with 400 and never sends the token', async (path) => {
    const error = await captureError(requestApi({ path }, BASE));

    expect(getErrorStatus(error)).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the token only to the API origin and keeps the query string', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    const result = await requestApi(
      { path: '/api/dashboard?x=1', options: { method: 'GET' } },
      BASE
    );

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/api/dashboard?x=1`);
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      `Token ${TOKEN}`
    );
  });

  it('returns an ArrayBuffer for blob downloads', async () => {
    fetchMock.mockResolvedValue(
      new Response('sku,price\nA,1\n', {
        headers: { 'Content-Type': 'text/csv' },
      })
    );

    const result = await requestApi(
      {
        path: '/api/exports/price/price_differences_20261214_121248.csv',
        options: { headers: { responseType: 'blob' } as HeadersInit },
      },
      BASE
    );

    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(new TextDecoder().decode(result as ArrayBuffer)).toBe(
      'sku,price\nA,1\n'
    );
  });

  it('returns null for an empty success body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(requestApi({ path: '/api/flows' }, BASE)).resolves.toBeNull();
  });
});

describe('API error handling: readable messages for any error body', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses a string detail as the error message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { detail: 'No products found' },
        { status: 404, statusText: 'Not Found' }
      )
    );

    const error = await captureError(
      requestApi({ path: '/api/reports/not-for-sale-products' }, BASE)
    );

    expect((error as Error).message).toBe('No products found');
    expect(getErrorStatus(error)).toBe(404);
  });

  it('joins FastAPI validation errors as "loc: msg"', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          detail: [
            {
              loc: ['body', 'items', 0, 'price'],
              msg: 'Field required',
              type: 'missing',
            },
            {
              loc: ['query', 'limit'],
              msg: 'Input should be a valid integer',
              type: 'int_parsing',
            },
          ],
        },
        { status: 422, statusText: 'Unprocessable Entity' }
      )
    );

    const error = await captureError(
      requestApi({ path: '/api/reports/differences/price' }, BASE)
    );

    expect((error as Error).message).toBe(
      'items.0.price: Field required, limit: Input should be a valid integer'
    );
    expect(getErrorStatus(error)).toBe(422);
  });

  it('falls back to the status text for a non-JSON body', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad Gateway</html>', {
        status: 502,
        statusText: 'Bad Gateway',
        headers: { 'Content-Type': 'text/html' },
      })
    );

    const error = await captureError(requestApi({ path: '/api/flows' }, BASE));

    expect((error as Error).message).toBe('Bad Gateway');
    expect(getErrorStatus(error)).toBe(502);
  });

  it('describes network failures without a status so they can be retried', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const error = await captureError(requestApi({ path: '/api/flows' }, BASE));

    expect((error as Error).message).toMatch(/fetch failed/);
    expect(getErrorStatus(error)).toBeUndefined();
  });

  describe('extractApiErrorMessage', () => {
    it.each([
      [
        'string detail',
        jsonResponse({ detail: 'Task not found' }, { status: 404 }),
        'Task not found',
      ],
      [
        'validation list with string loc',
        jsonResponse(
          { detail: [{ loc: 'body', msg: 'Invalid body' }] },
          { status: 422 }
        ),
        'body: Invalid body',
      ],
      [
        'validation list without loc',
        jsonResponse(
          { detail: [{ msg: 'Something is wrong' }] },
          { status: 422 }
        ),
        'Something is wrong',
      ],
      [
        'object detail with message',
        jsonResponse({ detail: { message: 'Locked' } }, { status: 423 }),
        'Locked',
      ],
      [
        'top-level message',
        jsonResponse({ message: 'Forbidden for channel' }, { status: 403 }),
        'Forbidden for channel',
      ],
      [
        'empty body',
        new Response('', { status: 500, statusText: 'Internal Server Error' }),
        'Internal Server Error',
      ],
      [
        'unknown JSON shape',
        jsonResponse(
          { foo: 'bar' },
          { status: 400, statusText: 'Bad Request' }
        ),
        'Bad Request',
      ],
      [
        'no status text',
        new Response('oops', { status: 500 }),
        'Request failed with status 500',
      ],
    ])('handles %s', async (_, response, expected) => {
      await expect(extractApiErrorMessage(response)).resolves.toBe(expected);
    });
  });
});
