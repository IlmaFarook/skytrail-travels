import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../public',
    emptyOutDir: false,
    manifest: true,
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/test-gateway': 'http://localhost:3000',
    },
  },
})
