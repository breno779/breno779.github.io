import { defineConfig } from 'vite';
// O jogo pronto vai para /futebol-v2/, que o GitHub Pages publica direto.
export default defineConfig({
  base: './',
  build: { outDir: '../futebol-v2', emptyOutDir: true, chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { port: 5199 },
});
