import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createVynoirApiApp,
  getStoreAdConfig,
  injectAdScriptsIntoHtml,
  isAssetOrApiPath,
} from './api/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isDevCommand =
    process.env.NODE_ENV === 'development' ||
    process.argv.some((arg) => arg.includes('--port') || arg.includes('--dev'));
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (!isDevCommand && fs.existsSync(distIndexPath));
  // Honor Cloud Run's PORT env var in production; keep 3000 in dev preview (nginx owns 8080).
  const PORT = isProd ? Number(process.env.PORT) || 3000 : 3000;

  const app = createVynoirApiApp(isProd ? 'production' : 'development');

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC BUNDLE + SERVER <head> ADS
  // =========================================================================

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (isAssetOrApiPath(req.path)) {
        res.status(404).end();
        return;
      }
      try {
        const rawTemplate = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const withAds = injectAdScriptsIntoHtml(rawTemplate, getStoreAdConfig());
        const transformed = await vite.transformIndexHtml(req.originalUrl, withAds);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
          })
          .end(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    app.use(express.static(distDir, { index: false }));

    app.get('*', (req, res) => {
      if (isAssetOrApiPath(req.path)) {
        res.status(404).end();
        return;
      }
      try {
        const rawTemplate = fs.readFileSync(distIndexPath, 'utf-8');
        const withAds = injectAdScriptsIntoHtml(rawTemplate, getStoreAdConfig());
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
          })
          .end(withAds);
      } catch {
        res.status(500).send('Unable to load VYNOIR storefront.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `VYNOIR Perfume server (${isProd ? 'production' : 'development'}) listening on http://0.0.0.0:${PORT}`
    );
  });
}

void startServer();
