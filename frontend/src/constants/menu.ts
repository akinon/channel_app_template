export interface MenuItem {
  path: 'dashboard' | 'log' | 'report' | 'alarm' | 'trigger';
  label: { en: string; tr: string };
}

/** Shell menu; labels match each page's title in `public/locales`. */
export const MENU_ITEMS: Array<MenuItem> = [
  {
    label: { en: 'Dashboard', tr: 'Gösterge Paneli' },
    path: 'dashboard',
  },
  {
    label: { en: 'Log', tr: 'Günlük' },
    path: 'log',
  },
  {
    label: { en: 'Report', tr: 'Rapor' },
    path: 'report',
  },
  {
    label: { en: 'Alarm', tr: 'Alarm' },
    path: 'alarm',
  },
  {
    label: { en: 'Trigger', tr: 'Tetikleyici' },
    path: 'trigger',
  },
];
