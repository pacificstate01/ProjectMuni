import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // Recharts y dependencias (d3, victory, etc.) — chunk más pesado
            if (id.includes('recharts') || id.includes('d3-') || id.includes('victory')) {
              return 'charts'
            }
            // React core — muy estable, se cachea bien
            if (id.includes('react-dom') || id.includes('react/')) {
              return 'vendor'
            }
            // Router
            if (id.includes('react-router')) {
              return 'router'
            }
          }
        },
      },
    },
  },
})

