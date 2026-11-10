import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import { fileURLToPath, URL } from 'node:url';
// Боевая сборка: `vite build` -> dist/ (корень сайта, без моков).
// Демо: `vite build --mode demo` -> dist/demo/ (сайт на /demo/, с моками, см. src/shared/config/env.ts).
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    base: demo ? '/demo/' : '/',
    plugins: [
      {
        name: 'component-catalogue-document',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((request, _response, next) => {
            // MSW navigation passthrough can lose the HTML Accept header.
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
      sourcemap: false,
      // Демо берёт public/ (там mockServiceWorker.js для MSW); боевая сборка его не копирует.
      copyPublicDir: demo,
      outDir: demo ? 'dist/demo' : 'dist',
    },
  };
});
