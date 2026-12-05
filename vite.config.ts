import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1500, rollupOptions: { output: { manualChunks: id => (id.includes('node_modules/three') ? 'three' : undefined) } } },
});
