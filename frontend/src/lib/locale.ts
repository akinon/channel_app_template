import { Akilocale, AKILOCALE_STORAGE_KEY } from '@akinon/akilocale';

export const SUPPORTED_LOCALES = ['en', 'tr'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** The key Akinon libraries (akitable, akifilter) read their language from. */
export const LOCALE_STORAGE_KEY = AKILOCALE_STORAGE_KEY;

/** Remembers the language the page was last reloaded for, per tab. */
export const LOCALE_RELOAD_GUARD_KEY = 'channel-app:locale-reload';

type StorageKind = 'localStorage' | 'sessionStorage';

function getBrowserStorage(kind: StorageKind): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window[kind];
  } catch {
    // Accessing storage throws when it is blocked (e.g. sandboxed iframes).
    return undefined;
  }
}

/** Reads a language tag like "tr", "tr-TR" or "en_US" as a supported locale. */
export function normalizeLocale(value: unknown): Locale | undefined {
  if (typeof value !== 'string') return undefined;

  const language = value.trim().toLowerCase().split(/[-_]/)[0];

  return SUPPORTED_LOCALES.find((locale) => locale === language);
}

/**
 * The UI language: the locale the shell sent, else the last one it sent
 * (stored), else English.
 */
export function resolveLocale(shellLocale: unknown, storedLocale: unknown) {
  return (
    normalizeLocale(shellLocale) ??
    normalizeLocale(storedLocale) ??
    DEFAULT_LOCALE
  );
}

export function readStoredLocale(storage?: Storage): Locale | undefined {
  try {
    const target = storage ?? getBrowserStorage('localStorage');

    return normalizeLocale(target?.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return undefined;
  }
}

/**
 * Stores the locale where the Akinon libraries read it (`Akilocale`), and
 * returns whether it was really stored.
 */
export function storeLocale(locale: Locale, storage?: Storage): boolean {
  try {
    if (storage) storage.setItem(LOCALE_STORAGE_KEY, locale);
    else Akilocale.setLanguage(locale);

    return readStoredLocale(storage) === locale;
  } catch {
    return false;
  }
}

export function readReloadGuard(): string | undefined {
  try {
    return (
      getBrowserStorage('sessionStorage')?.getItem(LOCALE_RELOAD_GUARD_KEY) ??
      undefined
    );
  } catch {
    return undefined;
  }
}

/** Returns whether the guard was written; without it, never reload. */
export function writeReloadGuard(locale: Locale): boolean {
  try {
    const storage = getBrowserStorage('sessionStorage');

    storage?.setItem(LOCALE_RELOAD_GUARD_KEY, locale);

    return storage?.getItem(LOCALE_RELOAD_GUARD_KEY) === locale;
  } catch {
    return false;
  }
}

interface LibraryReloadState {
  /** Language akitable/akifilter picked when they were loaded. */
  libraryLocale: unknown;
  locale: Locale;
  /** Whether `locale` is stored, so the libraries pick it after a reload. */
  isStored: boolean;
  lastReloadLocale: string | undefined;
}

/**
 * akitable and akifilter read their language once, when they are loaded, and
 * offer no way to change it. A reload is needed when they use another
 * language, but only once per language so it can never loop.
 */
export function shouldReloadForLibraries({
  libraryLocale,
  locale,
  isStored,
  lastReloadLocale,
}: LibraryReloadState): boolean {
  return (
    isStored &&
    (normalizeLocale(libraryLocale) ?? DEFAULT_LOCALE) !== locale &&
    lastReloadLocale !== locale
  );
}
