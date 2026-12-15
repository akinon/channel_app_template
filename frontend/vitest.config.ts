import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    server: {
      deps: {
        // Akinon UI packages use extensionless ESM imports; let Vite resolve
        // them (same reason as `ssr.noExternal` in vite.config.ts).
        inline: [/@akinon\//],
      },
    },
  },
});
