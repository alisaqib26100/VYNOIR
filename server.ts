import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createVynoirApiApp,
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
  // CRAWLABLE STATIC HTML PAGES (Contact & Store Policies)
  // Served directly without JS so search engines can verify business details.
  // =========================================================================
  const STATIC_PAGE_ROUTES: Record<string, string> = {
    '/contact': 'contact.html',
    '/pages/contact': 'contact.html',
    '/policies/contact-information': 'contact.html',
    '/privacy-policy': 'privacy-policy.html',
    '/policies/privacy-policy': 'privacy-policy.html',
    '/terms': 'terms-of-service.html',
    '/policies/terms-of-service': 'terms-of-service.html',
    '/shipping-policy': 'shipping-policy.html',
    '/policies/shipping-policy': 'shipping-policy.html',
  };

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const normalizedPath = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
    const htmlFile = STATIC_PAGE_ROUTES[normalizedPath];
    if (!htmlFile) {
      next();
      return;
    }
    const candidatePath = path.resolve(__dirname, isProd ? 'dist' : 'public', htmlFile);
    if (!fs.existsSync(candidatePath)) {
      next();
      return;
    }
    res
      .status(200)
      .set({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      })
      .sendFile(candidatePath);
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC BUNDLE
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
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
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
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
          })
          .end(rawTemplate);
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
