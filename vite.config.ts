import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        name: 'Pokédex Tracker',
        short_name: 'Pokédex',
        description: 'Offline-first Pokédex tracker with regional forms, Mega Evolutions, and dex entries.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#0b1120',
        theme_color: '#e11d48',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}', 'data/*.json'],
        // Keep artwork out of atomic Workbox precache; our SW progressively warms artwork/*.webp into pokedex-artwork-v1.
        globIgnores: ['artwork/**', 'api.php', 'config.php*', '.htaccess', 'dex.json'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api.php': {
        target: 'http://127.0.0.1:8088',
        changeOrigin: true,
      },
      '/dex.json': {
        target: 'http://127.0.0.1:8088',
        changeOrigin: true,
      },
    },
  },
});
