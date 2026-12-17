import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  base: '/blessed/',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        app: resolve(root, 'index.html'),
        welcome: resolve(root, 'welcome/index.html'),
      },
    },
  },
  optimizeDeps: {
    noDiscovery: true,
  },
})
