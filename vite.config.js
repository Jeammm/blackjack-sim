import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022', // top-level await in plain.js
    chunkSizeWarningLimit: 1600,
    rollupOptions: { input: ['web/index.html', 'web/plain.html', 'web/how.html'] },
  },
});
