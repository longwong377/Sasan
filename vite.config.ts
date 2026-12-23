import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, test: { testTimeout: 120000 } } as never);
