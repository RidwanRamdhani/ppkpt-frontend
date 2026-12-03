import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Disamakan dengan APP_ORIGIN backend (http://localhost:3000) supaya
    // pengecekan Origin/CSRF lolos saat request lewat proxy.
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
      },
    },
  },
})
