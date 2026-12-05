import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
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
      '/test-gateway': 'http://localhost:3000', // the built-in payment test gateway is a PHP page
    },
  },
})
