import { copyFileSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// Where the app is served from: '/' by default, '/tagy/' on GitHub Pages.
const base = process.env.TAGY_BASE ?? '/'

/*
 * GitHub Pages can't send custom headers or fall back to index.html, so the
 * build puts the Content-Security-Policy from public/_headers in a <meta> tag
 * and copies index.html to 404.html, which Pages serves for app routes.
 */
function staticHost(): Plugin {
  return {
    name: 'tagy-static-host',
    apply: 'build',
    transformIndexHtml() {
      const csp = readFileSync('public/_headers', 'utf8').match(
        /Content-Security-Policy: (.+)/,
      )![1]!
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            // frame-ancestors only works as a header.
            content: csp.trim().replace(/ frame-ancestors [^;]+;/, ''),
          },
          injectTo: 'head-prepend',
        },
        {
          tag: 'meta',
          attrs: { name: 'referrer', content: 'no-referrer' },
          injectTo: 'head-prepend',
        },
      ]
    },
    writeBundle(options) {
      copyFileSync(`${options.dir}/index.html`, `${options.dir}/404.html`)
    },
  }
}

export default defineConfig({
  base,
  plugins: [
    staticHost(),
    react(),
    tailwindcss(),
    // Offline after the first visit: the service worker precaches the app
    // shell, fonts and the PDF engine. Updates wait for the user (prompt),
    // so a new version never reloads the page mid-edit.
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Tagy — free invoice maker',
        short_name: 'Tagy',
        description: 'Free invoice maker. No account — your invoices stay in this browser.',
        theme_color: '#111214',
        background_color: '#ECEEF1',
        display: 'standalone',
        start_url: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        globIgnores: ['404.html'],
        // The PDF engine chunk is ~1.2 MB; keep it available offline.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ],
  build: {
    // The largest chunk is the PDF engine (~1.2 MB, 450 KB gzipped), which
    // loads only when a PDF is first downloaded. The start chunk is ~180 KB.
    chunkSizeWarningLimit: 1300,
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // The PDF engine is only imported on demand; pre-bundle it so the first
  // download in development doesn't trigger a dependency re-optimise reload.
  optimizeDeps: {
    include: ['@react-pdf/renderer'],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
