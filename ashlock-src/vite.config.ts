import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: {
    outDir: '../ashlock',
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] }
      }
    }
  }
});
