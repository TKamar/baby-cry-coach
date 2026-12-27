import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/** The `/*` block of public/_headers (Cloudflare `_headers` format), so `vite preview` serves the production headers. */
function productionHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  let inAllPaths = false
  for (const line of readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    if (!/^\s/.test(line)) {
      inAllPaths = line.trim() === '/*'
    } else if (inAllPaths) {
      const colon = line.indexOf(':')
      headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
    }
  }
  return headers
}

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
  preview: {
    headers: productionHeaders(),
  },
  test: {
    environment: 'node',
    // Unit tests only (the app and the stage 0 lab). Playwright specs in e2e/ run with `npm run test:e2e`.
    include: ['src/**/*.test.ts', 'lab/**/*.test.ts'],
  },
})
