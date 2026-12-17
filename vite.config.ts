import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/blessed/',
  plugins: [react()],
  optimizeDeps: {
    noDiscovery: true,
  },
})
