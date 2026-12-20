import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works on any static host or sub-path.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Listening Coach',
        short_name: 'Listening Coach',
        description: 'Helps parents understand what a crying baby needs',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: './',
        background_color: '#020617',
        theme_color: '#020617',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,json}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    // Unit tests only. Playwright specs in e2e/ run with `npm run test:e2e`.
    include: ['src/**/*.test.ts'],
  },
})
