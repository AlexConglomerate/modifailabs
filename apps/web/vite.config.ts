import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/rpc': 'http://localhost:3011',
      '/ws': { target: 'ws://localhost:3011', ws: true },
    },
  },
})
