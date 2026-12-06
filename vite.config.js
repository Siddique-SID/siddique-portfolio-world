import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// base './' keeps every asset path relative, so the build runs from any folder or static host.
// index.html = the scroll-driven journey; play.html = the free-roam game; viewer.html = model check page.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500,
    rollupOptions: { input: { index: resolve(__dirname, 'index.html'), play: resolve(__dirname, 'play.html'), viewer: resolve(__dirname, 'viewer.html') } } },
});
