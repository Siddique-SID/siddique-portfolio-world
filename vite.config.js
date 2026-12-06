import { defineConfig } from 'vite';
// base './' keeps every asset path relative, so the build runs from any folder or static host.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 } });
