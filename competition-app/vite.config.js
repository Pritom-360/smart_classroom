import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/app/',
  plugins: [
    react(),
    tailwindcss()
  ],
  build: {
    outDir: '../app',
    emptyOutDir: true
  },
  server: {
    host: 'localhost',
    strictPort: false,
    proxy: {
      '/api': 'http://localhost:3000',
      '/sitemap.xml': 'http://localhost:3000',
      '/s': 'http://localhost:3000'
    },
    hmr: {
      protocol: 'ws',
    }
  }
})
