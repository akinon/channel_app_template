// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { resolveApiUrl } from '@/lib/api-url';
import { getErrorStatus } from '@/lib/http-error';

const BASE = 'http://0.0.0.0:8007';

function expectRejected(path: unknown, base = BASE) {
  let caught: unknown;

  try {
    resolveApiUrl(path as string, base);
  } catch (error) {
    caught = error;
  }

  expect(caught, `expected "${String(path)}" to be rejected`).toBeInstanceOf(
    Error
  );
  expect(getErrorStatus(caught)).toBe(400);
}

describe('resolveApiUrl: only relative /api/ paths on the API origin', () => {
  it.each([
    ['/api/dashboard', `${BASE}/api/dashboard`],
    ['/api/dashboard?x=1', `${BASE}/api/dashboard?x=1`],
    ['/api/flows?page=2', `${BASE}/api/flows?page=2`],
    ['/api/flows?offset=0&limit=20', `${BASE}/api/flows?offset=0&limit=20`],
    [
      '/api/exports/price/price_differences_20261214_121248.csv',
      `${BASE}/api/exports/price/price_differences_20261214_121248.csv`,
    ],
    ['/api/task-status/abc-123', `${BASE}/api/task-status/abc-123`],
    ['/api/reports/search?q=..', `${BASE}/api/reports/search?q=..`],
    ['/api/files/report..csv', `${BASE}/api/files/report..csv`],
  ])('accepts relative API path %s', (path, expected) => {
    expect(resolveApiUrl(path, BASE).toString()).toBe(expected);
  });

  it('keeps the base origin when API_URL is a remote https host', () => {
    const url = resolveApiUrl('/api/flows', 'https://api.example.com');

    expect(url.toString()).toBe('https://api.example.com/api/flows');
  });

  it.each([
    ['absolute https URL', 'https://evil.example/x'],
    ['absolute http URL', 'http://evil.example/api/x'],
    ['absolute URL with /api/ path', 'https://evil.example/api/dashboard'],
    ['protocol-relative URL', '//evil.example/x'],
    ['protocol-relative URL with /api/', '//evil.example/api/x'],
    ['backslash prefix', '\\\\evil.example/x'],
    ['single backslash prefix', '\\evil.example'],
    ['mixed slash prefix', '/\\evil.example/api/x'],
    ['backslash inside the path', '/api\\..\\..\\evil'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['data scheme', 'data:text/plain,hello'],
    ['path outside /api/', '/admin/'],
    ['bare /api without slash', '/api'],
    ['relative path without slash', 'api/dashboard'],
    ['empty path', ''],
    ['dot-dot segment', '/api/../admin'],
    ['trailing dot-dot segment', '/api/flows/..'],
    ['dot-dot escaping to another host-looking path', '/api/../../evil'],
    ['percent-encoded dot-dot (lowercase)', '/api/%2e%2e/admin'],
    ['percent-encoded dot-dot (uppercase)', '/api/%2E%2E/admin'],
    ['half-encoded dot-dot', '/api/.%2e/admin'],
    ['half-encoded dot-dot (reverse)', '/api/%2e./admin'],
    ['encoded slash with dot-dot', '/api/%2e%2e%2fadmin'],
    ['double-encoded dot-dot', '/api/%252e%252e/admin'],
    ['tab hidden in dot-dot', '/api/.\t./admin'],
    ['newline in path', '/api/flows\n'],
    ['leading whitespace', ' /api/flows'],
    ['malformed percent encoding', '/api/%E0%A4%A'],
  ])('rejects %s', (_, path) => {
    expectRejected(path);
  });

  it.each([[undefined], [null], [42], [{ path: '/api/x' }]])(
    'rejects non-string path %s',
    (path) => {
      expectRejected(path);
    }
  );

  it('never returns a URL whose origin differs from the base origin', () => {
    const candidates = [
      '/api/dashboard',
      '/api/flows?next=https://evil.example',
      '/api/x#https://evil.example',
    ];

    candidates.forEach((path) => {
      expect(resolveApiUrl(path, BASE).origin).toBe(new URL(BASE).origin);
    });
  });
});
