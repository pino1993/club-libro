/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      // Service worker nostro (src/sw.ts) per ricevere le notifiche push.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // Icone generate da public/favicon.svg con `npm run icons`.
      manifest: {
        name: 'Club del Libro',
        short_name: 'Club Libro',
        description: 'Proposte, estrazione del libro del mese, incontri e voti del nostro club.',
        lang: 'it',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#7B2D3B',
        background_color: '#F7F1E6',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        // Solo la shell e i font latini: i dati Supabase passano sempre dalla rete.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}', '**/*-latin-wght-*.woff2'],
      },
    }),
  ],
  test: {
    environment: 'node',
    exclude: ['**/node_modules/**', 'tests/e2e/**'],
  },
})
