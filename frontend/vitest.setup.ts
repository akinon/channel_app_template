import '@testing-library/jest-dom/vitest';

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  // antd's responsive grid relies on matchMedia, which jsdom lacks.
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

// Node 25+ defines its own `localStorage`/`sessionStorage` globals, which are
// empty without `--localstorage-file` and hide jsdom's. Use jsdom's storage so
// tests behave like a browser.
const jsdomWindow = (globalThis as { jsdom?: { window: Window } }).jsdom
  ?.window;

if (jsdomWindow) {
  (['localStorage', 'sessionStorage'] as const).forEach((key) => {
    if (!globalThis[key]) {
      Object.defineProperty(globalThis, key, {
        configurable: true,
        value: jsdomWindow[key],
      });
    }
  });
}
