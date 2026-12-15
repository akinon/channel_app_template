import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useShellLocale } from '@/hooks/useShellLocale';
import { LOCALE_RELOAD_GUARD_KEY, LOCALE_STORAGE_KEY } from '@/lib/locale';

const shell = vi.hoisted(() => ({
  data: undefined as undefined | { locale?: string },
  listeners: [] as Array<(locale: string) => void>,
}));
const changeLanguage = vi.hoisted(() => vi.fn());
const setAkidateLocale = vi.hoisted(() => vi.fn());
const libraryI18n = vi.hoisted(() => ({ lng: 'en' }));

vi.mock('@akinon/app-client', () => {
  const onLocaleChange = (callback: (locale: string) => void) => {
    shell.listeners.push(callback);
    return () => {
      shell.listeners = shell.listeners.filter((item) => item !== callback);
    };
  };

  return {
    useAppClient: () => ({ data: shell.data, onLocaleChange }),
  };
});

vi.mock('@akinon/akilocale/react', () => ({
  i18n: { changeLanguage },
}));

vi.mock('@akinon/akidate', () => ({
  akidate: { setLocale: setAkidateLocale },
}));

vi.mock('@akinon/akifilter', () => ({
  i18n: libraryI18n,
}));

function switchShellLanguage(locale: string) {
  act(() => {
    shell.listeners.forEach((listener) => listener(locale));
  });
}

describe('useShellLocale', () => {
  const reload = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    shell.data = undefined;
    shell.listeners = [];
    libraryI18n.lng = 'en';
    reload.mockReset();
    changeLanguage.mockReset();
    setAkidateLocale.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses English when the shell sent nothing and nothing is stored', () => {
    const { result } = renderHook(() => useShellLocale({ reload }));

    expect(result.current).toBe('en');
    expect(changeLanguage).toHaveBeenLastCalledWith('en');
    expect(setAkidateLocale).toHaveBeenLastCalledWith('en');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('keeps the last shell language after the page reloads', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'tr');
    libraryI18n.lng = 'tr';

    const { result } = renderHook(() => useShellLocale({ reload }));

    expect(result.current).toBe('tr');
    expect(changeLanguage).toHaveBeenLastCalledWith('tr');
    expect(setAkidateLocale).toHaveBeenLastCalledWith('tr');
    expect(reload).not.toHaveBeenCalled();
  });

  it('prefers the locale in the shell data and remembers it', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
    shell.data = { locale: 'tr-TR' };

    const { result } = renderHook(() => useShellLocale({ reload }));

    expect(result.current).toBe('tr');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('tr');
  });

  it('follows a language switch in the shell and remembers it', () => {
    const { result } = renderHook(() => useShellLocale({ reload }));

    switchShellLanguage('tr');

    expect(result.current).toBe('tr');
    expect(changeLanguage).toHaveBeenLastCalledWith('tr');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('tr');
  });

  it('reloads once so table and filter texts switch language too', () => {
    renderHook(() => useShellLocale({ reload }));

    switchShellLanguage('tr');
    switchShellLanguage('tr');

    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(LOCALE_RELOAD_GUARD_KEY)).toBe('tr');
  });

  it('does not reload again after a reload for the same language', () => {
    sessionStorage.setItem(LOCALE_RELOAD_GUARD_KEY, 'tr');
    shell.data = { locale: 'tr' };

    renderHook(() => useShellLocale({ reload }));

    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reload when the table and filter texts already match', () => {
    libraryI18n.lng = 'tr';
    shell.data = { locale: 'tr' };

    renderHook(() => useShellLocale({ reload }));

    expect(reload).not.toHaveBeenCalled();
  });

  it('still switches the app language when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    const { result } = renderHook(() => useShellLocale({ reload }));

    switchShellLanguage('tr');

    expect(result.current).toBe('tr');
    expect(changeLanguage).toHaveBeenLastCalledWith('tr');
    expect(reload).not.toHaveBeenCalled();
  });

  it('ignores languages the app does not support', () => {
    const { result } = renderHook(() => useShellLocale({ reload }));

    switchShellLanguage('de');

    expect(result.current).toBe('en');
    expect(reload).not.toHaveBeenCalled();
  });
});
