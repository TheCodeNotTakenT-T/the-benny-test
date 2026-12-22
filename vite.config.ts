import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  // No polyfill: it fetches, and the site is served with a rule that blocks every fetch.
  build: { outDir: '../dist', emptyOutDir: true, modulePreload: { polyfill: false } },
});
