import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import { seoPlugin } from './build/seo-plugin'

export default defineConfig({
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    seoPlugin(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Vite < 8 pre-bundles `unkernel` away from its colocated `unkernel.wasm` asset.
  optimizeDeps: {
    exclude: ['unkernel'],
  },
  // Load .env from the monorepo root so frontend (VITE_*) and API settings live in one file.
  // Only VITE_-prefixed variables are exposed to the browser.
  envDir: path.resolve(__dirname, '../..'),
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
