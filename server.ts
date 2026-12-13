import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

interface CachedAdConfig {
  enabled: boolean;
  adsenseClientId: string;
  adsTxt: string;
  headCode: string;
  bodyCode: string;
  fetchedAt: number;
  cloudDocExists: boolean;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

function extractAdSenseClientId(clientId: string, headCode: string): string {
  const combined = `${clientId || ''} ${headCode || ''}`;
  const match = combined.match(/(ca-pub-\d{10,20})/i);
  if (match) return match[1];
  const pubOnly = combined.match(/(pub-\d{10,20})/i);
  if (pubOnly) return `ca-${pubOnly[1]}`;
  return '';
}

function buildAdsTxtContent(clientId: string, customAdsTxt: string): string {
  const lines: string[] = [];
  if (clientId) {
    const pubId = clientId.replace(/^ca-/i, '');
    lines.push(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0`);
  }
  const extra = (customAdsTxt || '').trim();
  if (extra) {
    extra.split('\n').forEach((line) => {
      const cleaned = line.trim();
      if (cleaned && !lines.includes(cleaned)) {
        lines.push(cleaned);
      }
    });
  }
  return lines.join('\n');
}

function parseFirestoreString(
  fields: Record<string, { stringValue?: string; booleanValue?: boolean }> | undefined,
  key: string
): string {
  return fields?.[key]?.stringValue ?? '';
}

function parseFirestoreBool(
  fields: Record<string, { stringValue?: string; booleanValue?: boolean }> | undefined,
  key: string,
  fallback: boolean
): boolean {
  const val = fields?.[key]?.booleanValue;
  return typeof val === 'boolean' ? val : fallback;
}

const CACHE_TTL_MS = 60_000;
let adConfigCache: CachedAdConfig | null = null;

async function getLiveAdConfig(forceRefresh = false): Promise<CachedAdConfig> {
  const now = Date.now();
  if (!forceRefresh && adConfigCache && now - adConfigCache.fetchedAt < CACHE_TTL_MS) {
    return adConfigCache;
  }

  const fallback: CachedAdConfig = {
    enabled: false,
    adsenseClientId: '',
    adsTxt: '',
    headCode: '',
    bodyCode: '',
    fetchedAt: now,
    cloudDocExists: false,
  };

  const fbConfig = loadFirebaseConfig();
  if (!fbConfig?.projectId) {
    adConfigCache = fallback;
    return fallback;
  }

  const dbId = fbConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fbConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/adConfig/public`;

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(1500),
    });

    if (!response.ok) {
      adConfigCache = fallback;
      return fallback;
    }

    const payload = (await response.json()) as {
      fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
    };

    const enabled = parseFirestoreBool(payload.fields, 'enabled', true);
    const rawClientId = parseFirestoreString(payload.fields, 'adsenseClientId');
    const headCode = parseFirestoreString(payload.fields, 'headCode');
    const bodyCode = parseFirestoreString(payload.fields, 'bodyCode');
    const adsTxt = parseFirestoreString(payload.fields, 'adsTxt');
    const normalizedClientId = extractAdSenseClientId(rawClientId, headCode);

    adConfigCache = {
      enabled,
      adsenseClientId: normalizedClientId,
      adsTxt,
      headCode,
      bodyCode,
      fetchedAt: now,
      cloudDocExists: true,
    };
    return adConfigCache;
  } catch {
    adConfigCache = adConfigCache ? { ...adConfigCache, fetchedAt: now } : fallback;
    return adConfigCache;
  }
}

function buildHeadInjection(cfg: CachedAdConfig): string {
  if (!cfg.enabled) return '';

  const chunks: string[] = [];
  const hasExplicitAdSenseScript = /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/i.test(
    cfg.headCode
  );
  const hasExplicitMetaTag = /name=["']google-adsense-account["']/i.test(cfg.headCode);

  if (cfg.adsenseClientId && !hasExplicitMetaTag) {
    chunks.push(
      `<meta name="google-adsense-account" content="${cfg.adsenseClientId}" />`
    );
  }

  if (cfg.adsenseClientId && !hasExplicitAdSenseScript) {
    chunks.push(
      `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        cfg.adsenseClientId
      )}" crossorigin="anonymous"></script>`
    );
  }

  if (cfg.headCode.trim()) {
    chunks.push(cfg.headCode.trim());
  }

  return chunks.length > 0
    ? `\n    <!-- VYNOIR Server-Side Ad Verification & Scripts -->\n    ${chunks.join('\n    ')}\n`
    : '';
}

function injectAdScriptsIntoHtml(html: string, cfg: CachedAdConfig): string {
  const headInjection = buildHeadInjection(cfg);
  let output = html;
  if (headInjection) {
    output = output.replace('</head>', `${headInjection}  </head>`);
  }
  return output;
}

function isAssetOrApiPath(pathname: string): boolean {
  if (pathname.startsWith('/api/')) return true;
  return /\.(js|mjs|cjs|ts|tsx|css|map|json|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|xml|txt)$/i.test(
    pathname
  );
}

async function startServer() {
  const app = express();
  // Always listen on port 3000 (nginx proxy owns port 8080 in container environments).
  const PORT = 3000;
  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isDevCommand =
    process.env.NODE_ENV === 'development' ||
    process.argv.some((arg) => arg.includes('--port') || arg.includes('--dev'));
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (!isDevCommand && fs.existsSync(distIndexPath));

  app.use(express.json());

  // Health endpoint for fast readiness probes
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, mode: isProd ? 'production' : 'development' });
  });

  // 1. Dynamic ads.txt route for Google AdSense & Adsterra domain verification
  app.get('/ads.txt', async (_req, res) => {
    const cfg = await getLiveAdConfig(true);
    const content = buildAdsTxtContent(cfg.adsenseClientId, cfg.adsTxt);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    if (!content) {
      res.status(200).send('# VYNOIR Perfume ads.txt — configure your AdSense Publisher ID in Admin Dashboard\n');
      return;
    }
    res.status(200).send(`${content}\n`);
  });

  // 2. Real AdSense / Adsterra server-side verification status endpoint
  app.get('/api/ads-status', async (_req, res) => {
    const cfg = await getLiveAdConfig(true);
    const headSnippet = buildHeadInjection(cfg);
    const adsTxtContent = buildAdsTxtContent(cfg.adsenseClientId, cfg.adsTxt);
    res.json({
      cloudDocExists: cfg.cloudDocExists,
      enabled: cfg.enabled,
      adsenseClientId: cfg.adsenseClientId,
      hasServerHeadScript: /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/i.test(
        headSnippet
      ),
      hasMetaAccountTag: /name=["']google-adsense-account["']/i.test(headSnippet),
      hasCustomHeadCode: cfg.headCode.trim().length > 0,
      hasAdsTxt: adsTxtContent.length > 0,
      adsTxtPreview: adsTxtContent,
    });
  });

  // 3. Bust server ad cache immediately after Admin saves changes
  app.post('/api/ads-cache-bust', async (_req, res) => {
    adConfigCache = null;
    const cfg = await getLiveAdConfig(true);
    res.json({ ok: true, adsenseClientId: cfg.adsenseClientId, enabled: cfg.enabled });
  });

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
        const rawTemplate = fs.readFileSync(
          path.resolve(__dirname, 'index.html'),
          'utf-8'
        );
        const cfg = await getLiveAdConfig();
        const withAds = injectAdScriptsIntoHtml(rawTemplate, cfg);
        const transformed = await vite.transformIndexHtml(req.originalUrl, withAds);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    app.use(express.static(distDir, { index: false }));

    app.get('*', async (req, res) => {
      if (isAssetOrApiPath(req.path)) {
        res.status(404).end();
        return;
      }
      try {
        const rawTemplate = fs.readFileSync(distIndexPath, 'utf-8');
        const cfg = await getLiveAdConfig();
        const withAds = injectAdScriptsIntoHtml(rawTemplate, cfg);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withAds);
      } catch {
        res.status(500).send('Unable to load VYNOIR storefront.');
      }
    });
  }

  // Warm ad config cache in background without delaying server startup
  void getLiveAdConfig();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `VYNOIR Perfume server (${isProd ? 'production' : 'development'}) listening on http://0.0.0.0:${PORT}`
    );
  });
}

void startServer();
