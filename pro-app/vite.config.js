import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Preserved Professional View built automatically during root `npm run build`
// Reads root envDir (so Vercel's VITE_WEB3FORMS_ACCESS_KEY works in both views).
export default defineConfig({
  base: './',
  envDir: '..',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../dist/pro',
    emptyOutDir: true,
  },
})
