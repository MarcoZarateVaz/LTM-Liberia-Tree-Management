import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const pagesBase = process.env.PAGES_BASE || '/'
const escapedBase = pagesBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default defineConfig({
  base: pagesBase,
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'LTM — Liberia Tree Management',
        short_name: 'LTM',
        description: 'Plantation oversight and field inspections',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#163D2E',
        background_color: '#f5f7f5',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        navigateFallbackAllowlist: [new RegExp(`^${escapedBase}(?:index\\.html)?(?:\\?|$)`)],
      },
    }),
  ],
})
