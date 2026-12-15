import { akidate } from '@akinon/akidate';
import { i18n as libraryI18n } from '@akinon/akifilter';
import { i18n } from '@akinon/akilocale/react';
import { useAppClient } from '@akinon/app-client';
import { useEffect, useRef, useState } from 'react';

import type { Locale } from '@/lib/locale';
import {
  DEFAULT_LOCALE,
  normalizeLocale,
  readReloadGuard,
  readStoredLocale,
  resolveLocale,
  shouldReloadForLibraries,
  storeLocale,
  writeReloadGuard,
} from '@/lib/locale';

interface UseShellLocaleOptions {
  reload?: () => void;
}

function reloadPage() {
  window.location.reload();
}

/**
 * Keeps the app language in sync with the shell.
 *
 * The shell may not send its locale on load (only `LOCALE_CHANGED` when the
 * user switches), so the last locale it sent is stored and used after a
 * reload. It is stored under the key akitable/akifilter read, and the page is
 * reloaded once when those libraries were loaded with another language.
 */
export function useShellLocale({
  reload = reloadPage,
}: UseShellLocaleOptions = {}): Locale {
  const { data, onLocaleChange } = useAppClient();
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);

  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  const shellLocale = (data as { locale?: unknown } | undefined)?.locale;

  useEffect(() => {
    const applyLocale = (next: Locale, shouldStore: boolean) => {
      setLocale(next);
      void i18n.changeLanguage(next);
      akidate.setLocale(next);

      if (shouldStore) storeLocale(next);

      const needsReload = shouldReloadForLibraries({
        libraryLocale: libraryI18n.lng,
        locale: next,
        isStored: readStoredLocale() === next,
        lastReloadLocale: readReloadGuard(),
      });

      if (needsReload && writeReloadGuard(next)) reloadRef.current();
    };

    applyLocale(
      resolveLocale(shellLocale, readStoredLocale()),
      normalizeLocale(shellLocale) !== undefined
    );

    return onLocaleChange((value) => {
      const next = normalizeLocale(value);

      if (next) applyLocale(next, true);
    });
  }, [shellLocale, onLocaleChange]);

  return locale;
}
