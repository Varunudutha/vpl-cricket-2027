import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
function backend(mode) {
  if (mode !== 'spectator') return ''
  const value = process.env.VITE_RENDER_URL || ''
  if (!/^https:\/\/[a-z0-9-]+\.onrender\.com\/?$/.test(value))
    throw Error('Set VITE_RENDER_URL to your Render HTTPS origin.')
  return new URL(value).origin
}
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: mode === 'practice' ? 'dist-practice' : 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-core': ['react', 'react-dom'],
          motion: ['framer-motion'],
          validation: ['zod'],
        },
      },
    },
  },
  define: { __BACKEND__: JSON.stringify(backend(mode)), __PRACTICE__: JSON.stringify(mode === 'practice') },
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },
}))
