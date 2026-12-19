import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// In dev, /api/* is proxied to the FastAPI backend, so no CORS setup is needed.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Override with BACKEND_URL when port 8000 is taken, e.g. BACKEND_URL=http://127.0.0.1:8010
    proxy: { '/api': process.env.BACKEND_URL || 'http://127.0.0.1:8000' },
  },
})
