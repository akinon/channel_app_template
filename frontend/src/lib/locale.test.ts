// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  normalizeLocale,
  readStoredLocale,
  resolveLocale,
  shouldReloadForLibraries,
  storeLocale,
} from '@/lib/locale';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));

  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
} as unknown as Storage;

describe('normalizeLocale', () => {
  it.each([
    ['en', 'en'],
    ['tr', 'tr'],
    ['TR', 'tr'],
    ['tr-TR', 'tr'],
    ['en_US', 'en'],
  ])('reads %s as %s', (value, expected) => {
    expect(normalizeLocale(value)).toBe(expected);
  });

  it.each([['de'], [''], [undefined], [null], [42]])(
    'ignores unsupported value %s',
    (value) => {
      expect(normalizeLocale(value)).toBeUndefined();
    }
  );
});

describe('resolveLocale', () => {
  it('prefers the locale sent by the shell', () => {
    expect(resolveLocale('tr', 'en')).toBe('tr');
  });

  it('falls back to the last locale received from the shell', () => {
    expect(resolveLocale(undefined, 'tr')).toBe('tr');
    expect(resolveLocale('de', 'tr')).toBe('tr');
  });

  it('uses English when nothing is known', () => {
    expect(resolveLocale(undefined, undefined)).toBe('en');
  });
});

describe('stored locale', () => {
  it('is read from the key the Akinon libraries use', () => {
    expect(readStoredLocale(memoryStorage({ locale: 'tr' }))).toBe('tr');
    expect(readStoredLocale(memoryStorage({ locale: 'xx' }))).toBeUndefined();
    expect(readStoredLocale(memoryStorage())).toBeUndefined();
  });

  it('is written for the Akinon libraries and confirmed', () => {
    const storage = memoryStorage();

    expect(storeLocale('tr', storage)).toBe(true);
    expect(storage.getItem('locale')).toBe('tr');
  });

  it('never throws when storage is blocked', () => {
    expect(readStoredLocale(brokenStorage)).toBeUndefined();
    expect(storeLocale('tr', brokenStorage)).toBe(false);
    expect(readStoredLocale(undefined)).toBeUndefined();
    expect(storeLocale('tr', undefined)).toBe(false);
  });
});

describe('shouldReloadForLibraries', () => {
  const base = {
    libraryLocale: 'en',
    locale: 'tr' as const,
    isStored: true,
    lastReloadLocale: undefined,
  };

  it('reloads once when the libraries loaded another language', () => {
    expect(shouldReloadForLibraries(base)).toBe(true);
  });

  it('does not reload when the libraries already use the language', () => {
    expect(shouldReloadForLibraries({ ...base, libraryLocale: 'tr' })).toBe(
      false
    );
  });

  it('does not reload when the language could not be stored', () => {
    expect(shouldReloadForLibraries({ ...base, isStored: false })).toBe(false);
  });

  it('does not reload twice for the same language', () => {
    expect(shouldReloadForLibraries({ ...base, lastReloadLocale: 'tr' })).toBe(
      false
    );
  });

  it('allows a reload for a different language later', () => {
    expect(
      shouldReloadForLibraries({
        ...base,
        libraryLocale: 'tr',
        locale: 'en',
        lastReloadLocale: 'tr',
      })
    ).toBe(true);
  });
});
