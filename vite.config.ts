import { resolveBuildSha } from './scripts/build-sha.ts';
import { legacyLayers } from './scripts/legacy-layers.ts';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import { fileURLToPath, URL } from 'node:url';
const buildSha = resolveBuildSha();
export default defineConfig({
  define: { __BUILD_SHA__: JSON.stringify(buildSha) },
  plugins: [
    {
      name: 'component-catalogue-document',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          // Keep this SPA document from resolving to root components.json.
          const [pathname, query] = (request.url ?? '').split('?');
          if (request.method === 'GET' && pathname === '/components')
            request.url = `/index.html${query ? `?${query}` : ''}`;
          next();
        });
      },
    },
    tanstackRouter({
      target: 'react',
      routesDirectory: './src/app/routes',
      generatedRouteTree: './src/app/routeTree.gen.ts',
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
    legacyLayers(),
    {
      name: 'font-license-notices',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'assets/font-licenses.txt',
          source: readFileSync(
            new URL(
              './src/shared/branding/fonts/GoogleSans-OFL.txt',
              import.meta.url,
            ),
            'utf8',
          ),
        });
        this.emitFile({
          type: 'asset',
          fileName: 'assets/katex-license.txt',
          source: readFileSync(
            new URL('./node_modules/katex/LICENSE', import.meta.url),
            'utf8',
          ),
        });
      },
    },
    {
      name: 'public-index-files',
      generateBundle() {
        for (const fileName of [
          'robots.txt',
          'sitemap.xml',
          'reminders-sw.js',
          'miki-192.png',
        ]) {
          this.emitFile({
            type: 'asset',
            fileName,
            source: readFileSync(
              new URL(`./public/${fileName}`, import.meta.url),
            ),
          });
        }
      },
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: {
      '/backend-api': {
        target: 'https://api.mental.kg',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/backend-api/, '/api/v1'),
        cookieDomainRewrite: '',
        cookiePathRewrite: '/',
        headers: { Origin: 'https://mental.kg' },
      },
      '/auth-api': {
        target: 'https://api.mental.kg',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/auth-api/, '/api/v1'),
        cookieDomainRewrite: '',
        cookiePathRewrite: '/',
        headers: { Origin: 'https://mental.kg' },
      },
    },
  },
  build: {
    // Older iPhones (iOS 13+), Android WebView/Opera/Samsung on Chromium 80+ and
    // many TV browsers: modern syntax is rewritten for them at build time.
    target: ['chrome80', 'safari13', 'firefox78', 'edge80'],
    cssTarget: ['chrome80', 'safari13', 'firefox78'],
    sourcemap: false,
    copyPublicDir: false,
  },
});
