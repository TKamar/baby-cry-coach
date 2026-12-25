import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The stage 0 lab (docs/specs/2026-12-24-stage0-sensor-feasibility.md): a local test page on the
// owner's computer. vite.config.ts never references it, so `npm run build`, the PWA and the
// deployed app never include it or its model files.
export default defineConfig({
  root: fileURLToPath(new URL('./lab', import.meta.url)),
  plugins: [react(), tailwindcss()],
  server: { port: 5174, strictPort: true },
})
