import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function devEngineAssetsPlugin(): Plugin {
  const cacheRoot = resolve(import.meta.dirname, '../../.cache/dev-engine');
  return {
    name: 'dev-engine-assets',
    configureServer(server) {
      server.middlewares.use('/dev-engine', (req, res, next) => {
        const reqPath = (req.url ?? '').split('?')[0] ?? '';
        if (!existsSync(cacheRoot)) {
          next();
          return;
        }

        const sendFile = (filePath: string, contentType: string): boolean => {
          if (!existsSync(filePath)) return false;
          res.statusCode = 200;
          res.setHeader('Content-Type', contentType);
          res.end(readFileSync(filePath));
          return true;
        };

        if (reqPath === '/engine-manifest.json') {
          if (sendFile(join(cacheRoot, 'engine-manifest.json'), 'application/json')) return;
        } else if (reqPath === '/scripts/core.json') {
          if (sendFile(join(cacheRoot, 'scripts', 'core.json'), 'application/json')) return;
        } else if (reqPath === '/setcodes.json') {
          if (sendFile(join(cacheRoot, 'setcodes.json'), 'application/json')) return;
        } else if (reqPath === '/cards.cdb') {
          if (sendFile(join(cacheRoot, 'cards.cdb'), 'application/octet-stream')) return;
        } else {
          const match = /^\/scripts\/(c\d+\.lua)$/u.exec(reqPath);
          if (match?.[1] !== undefined) {
            const name = match[1];
            if (
              sendFile(
                join(cacheRoot, 'CardScripts', 'official', name),
                'text/plain; charset=utf-8',
              )
            ) {
              return;
            }
            if (sendFile(join(cacheRoot, 'CardScripts', name), 'text/plain; charset=utf-8')) {
              return;
            }
          }
        }

        res.statusCode = 404;
        res.end('Not found');
      });
    },
  };
}

function cloudflareHeadersPlugin(assetOrigin: string): Plugin {
  return {
    name: 'cloudflare-headers',
    closeBundle() {
      const origin = assetOrigin.trim();
      const imgSrc = origin ? `'self' data: ${origin}` : `'self' data:`;
      const connectSrc = origin ? `'self' ${origin}` : `'self'`;

      const content = [
        '/*',
        `  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src ${imgSrc}; connect-src ${connectSrc}; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`,
        '  X-Content-Type-Options: nosniff',
        '  X-Frame-Options: DENY',
        '  Referrer-Policy: strict-origin-when-cross-origin',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
        '',
      ].join('\n');

      writeFileSync(resolve(import.meta.dirname, 'dist/_headers'), content, 'utf8');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  return {
    plugins: [
      react(),
      tailwindcss(),
      devEngineAssetsPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'script',
        manifest: false,
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              urlPattern: /\/images\/.*\.webp$/u,
              handler: 'CacheFirst',
              options: {
                cacheName: 'ygo-gaia-card-images',
                expiration: {
                  maxEntries: 1500,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
            {
              urlPattern: /\.wasm$/u,
              handler: 'CacheFirst',
              options: {
                cacheName: 'ygo-gaia-engine-wasm',
                expiration: {
                  maxEntries: 8,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
            {
              urlPattern: /(\/scripts\/.*\.(json|lua)|\/data\/cards\..*\.cdb)$/u,
              handler: 'CacheFirst',
              options: {
                cacheName: 'ygo-gaia-engine-assets',
                expiration: {
                  maxEntries: 1000,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
      }),
      cloudflareHeadersPlugin(env.VITE_ASSET_ORIGIN ?? ''),
    ],
    worker: {
      format: 'es',
    },
    build: {
      manifest: true,
    },
  };
});
