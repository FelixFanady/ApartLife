import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://160.19.167.37:8080',
        changeOrigin: true,
      },
      '/healthz': {
        target: 'http://160.19.167.37:8080',
        changeOrigin: true,
      },
    },
  },
})
