import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'push-sw.js', 'badge-96.png'],
      manifest: {
        name: 'SportSörKör',
        short_name: 'SportSörKör',
        description: 'SportSörKör – közös edzéskövető a csapatnak',
        lang: 'hu',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        start_url: '/',
        // más appból (Strava, óra appja, fájlkezelő) megosztott GPX/TCX/FIT fájl ide érkezik, a service worker veszi át
        share_target: {
          action: '/share-run',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'file', accept: ['.gpx', '.tcx', '.fit', 'application/gpx+xml', 'application/vnd.garmin.tcx+xml', 'application/octet-stream', 'application/xml', 'text/xml'] }] },
        },
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//], importScripts: ['push-sw.js'] },
    }),
  ],
})
