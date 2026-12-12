import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import wasm from "vite-plugin-wasm";
import topLevelAwait from "vite-plugin-top-level-await";

export default defineConfig(({ command }) => ({
  // The app sits at the top of its address on Vercel and on your laptop, but
  // under /hot-read/ on GitHub Pages. Vercel sets VERCEL by itself.
  base: process.env.VITE_BASE_URL || (command === 'serve' || process.env.VERCEL ? '/' : '/hot-read/'),
  plugins: [react(), wasm(), topLevelAwait()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        ws: true,
      },
    },
  },
  worker: {
    plugins: () => [
      wasm(),
      topLevelAwait()
    ]
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@cornerstonejs/tools": "@cornerstonejs/tools/dist/umd/index.js"
    },
  },
}));
