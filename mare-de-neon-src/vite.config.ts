import { defineConfig } from "vite";

// Build output is written to the sibling `mare-de-neon/` folder at the repo
// root, which is the public URL served by GitHub Pages
// (https://breno779.github.io/mare-de-neon/). `base: "./"` keeps all asset
// references relative so the game works from any nested path.
export default defineConfig({
  base: "./",
  build: {
    outDir: "../mare-de-neon",
    emptyOutDir: true,
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 2000,
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
