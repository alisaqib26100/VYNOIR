import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AdNetwork = 'adsense' | 'adsterra' | 'custom';
type AdSlotId = 'topBanner' | 'midCatalog' | 'beforeFooter' | 'stickyBottom';

interface ProductRecord {
  id: string;
  name: string;
  price: number;
  category: string;
  image: string;
  description: string;
  size: string;
  notes?: string;
  longevity?: string;
  imageTone?: 'royale' | 'noir' | 'amber' | 'musk' | 'neutral';
  createdAt: string;
}

interface StoreSettingsRecord {
  whatsappNumber: string;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  walletName: string;
  walletNumber: string;
  instagramHandle: string;
  email: string;
  city: string;
}

interface AdSlotRecord {
  id: AdSlotId;
  label: string;
  recommendedSize: string;
  enabled: boolean;
  network: AdNetwork;
  renderMode: 'auto' | 'direct' | 'iframe';
  code: string;
}

interface AdConfigRecord {
  enabled: boolean;
  showSlotGuides: boolean;
  adsenseClientId: string;
  adsTxt: string;
  headCode: string;
  bodyCode: string;
  slots: Record<AdSlotId, AdSlotRecord>;
}

interface ReviewRecord {
  id: string;
  author: string;
  city: string;
  role: string;
  productName: string;
  rating: number;
  comment: string;
  date: string;
  verified: boolean;
}

interface SubAdminRecord {
  id: string;
  username: string;
  label: string;
  passwordHash: string;
  createdAt: string;
}

interface StoreDatabase {
  adminKeyHash: string | null;
  products: ProductRecord[];
  settings: StoreSettingsRecord;
  adConfig: AdConfigRecord;
  reviews: ReviewRecord[];
  subAdmins: SubAdminRecord[];
}

interface SessionPayload {
  jti: string;
  role: 'main' | 'sub';
  username: string;
  label: string;
  subAdminId?: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  adminSession?: SessionPayload;
}

const VYNOIR_BOTTLE_PATH = '/assets/aistudio/IMG-20261107-WA0001_dadc5239.jpg';

const DEFAULT_SETTINGS: StoreSettingsRecord = {
  whatsappNumber: '03027274010',
  bankName: 'UBL (United Bank Limited)',
  bankAccountTitle: 'VYNOIR Perfume',
  bankAccountNumber: '0553390397223',
  walletName: '',
  walletNumber: '',
  instagramHandle: 'vynoir.perfume',
  email: 'concierge@vynoir.store',
  city: 'Lahore · Karachi · Islamabad',
};

const DEFAULT_PRODUCTS: ProductRecord[] = [
  {
    id: 'vynoir-oud-royale',
    name: 'VYNOIR Oud Royale',
    price: 8500,
    category: 'Oud',
    size: '100 ml',
    image: VYNOIR_BOTTLE_PATH,
    imageTone: 'royale',
    notes: 'Smoked Saffron · Cambodian Oud · Dark Sandalwood',
    longevity: '14+ Hours',
    description:
      'An authoritative signature built on aged Cambodian oud and crimson saffron. Deep, resinous, and unmistakably regal — formulated to project effortlessly through cool Lahore evenings and grand formal occasions.',
    createdAt: '2026-01-10T10:00:00.000Z',
  },
  {
    id: 'vynoir-noir-intense',
    name: 'VYNOIR Noir Intense',
    price: 7200,
    category: 'Oriental',
    size: '100 ml',
    image: VYNOIR_BOTTLE_PATH,
    imageTone: 'noir',
    notes: 'Black Cardamom · Obsidian Leather · Roasted Tonka',
    longevity: '12+ Hours',
    description:
      'Velvety darkness bottled in Eau de Parfum concentration. Opens with crisp black cardamom and bitter bergamot before settling into supple dark leather, smoky incense, and warm tonka bean.',
    createdAt: '2026-01-12T10:00:00.000Z',
  },
  {
    id: 'vynoir-amber-gold',
    name: 'VYNOIR Amber Gold',
    price: 7800,
    category: 'Amber',
    size: '100 ml',
    image: VYNOIR_BOTTLE_PATH,
    imageTone: 'amber',
    notes: 'Golden Ambergris · Madagascar Vanilla · Benzoin Resin',
    longevity: '12+ Hours',
    description:
      'Luminous, warm, and deeply enveloping. Liquid ambergris melts into toasted Madagascar vanilla and golden labdanum, leaving an opulent trail that lingers from dusk until morning.',
    createdAt: '2026-01-14T10:00:00.000Z',
  },
  {
    id: 'vynoir-fresh-musk',
    name: 'VYNOIR Fresh Musk',
    price: 6400,
    category: 'Fresh',
    size: '100 ml',
    image: VYNOIR_BOTTLE_PATH,
    imageTone: 'musk',
    notes: 'Calabrian Bergamot · White Musk · Atlas Cedarwood',
    longevity: '10+ Hours',
    description:
      'Tailored for Pakistan’s warm daytime climate without sacrificing longevity. Sparkling bergamot and crushed neroli rest atop sheer white musk and clean cedar for refined everyday distinction.',
    createdAt: '2026-01-16T10:00:00.000Z',
  },
];

const DEFAULT_AD_CONFIG: AdConfigRecord = {
  enabled: true,
  showSlotGuides: false,
  adsenseClientId: '',
  adsTxt: '',
  headCode: '',
  bodyCode: '',
  slots: {
    topBanner: {
      id: 'topBanner',
      label: 'Top Leaderboard (Below Hero)',
      recommendedSize: '728×90 / 970×90 / Responsive',
      enabled: true,
      network: 'adsense',
      renderMode: 'auto',
      code: '',
    },
    midCatalog: {
      id: 'midCatalog',
      label: 'Mid-Page Banner (Between Collection & Reviews)',
      recommendedSize: '728×90 / Native Banner / Responsive',
      enabled: true,
      network: 'adsterra',
      renderMode: 'auto',
      code: '',
    },
    beforeFooter: {
      id: 'beforeFooter',
      label: 'Pre-Footer Banner (Above Footer)',
      recommendedSize: '728×90 / 300×250 / Responsive',
      enabled: true,
      network: 'adsense',
      renderMode: 'auto',
      code: '',
    },
    stickyBottom: {
      id: 'stickyBottom',
      label: 'Sticky Bottom Bar (Compact Dismissible)',
      recommendedSize: '320×50 / 728×90 Mobile & Desktop Bar',
      enabled: false,
      network: 'adsterra',
      renderMode: 'auto',
      code: '',
    },
  },
};

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'vynoir-store.json');

// Session signing key: read from env or generate a strong per-process 256-bit secret in memory
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const revokedTokens = new Map<string, number>();

// Simple per-IP rate limiting for auth & public mutation endpoints
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

// Cryptographic password & admin key helpers (scrypt + constant-time comparison)
function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyHashedSecret(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvAdminKey(): string {
  return (process.env.ADMIN_KEY || '').trim();
}

function createSignedToken(payload: Omit<SessionPayload, 'jti' | 'iat' | 'exp'>): string {
  const now = Date.now();
  const fullPayload: SessionPayload = {
    ...payload,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySignedToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf-8');
  const sigBufB = Buffer.from(expectedSig, 'utf-8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    if (revokedTokens.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function createInitialDb(): StoreDatabase {
  return {
    adminKeyHash: null,
    products: DEFAULT_PRODUCTS.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS },
    adConfig: {
      ...DEFAULT_AD_CONFIG,
      slots: {
        topBanner: { ...DEFAULT_AD_CONFIG.slots.topBanner },
        midCatalog: { ...DEFAULT_AD_CONFIG.slots.midCatalog },
        beforeFooter: { ...DEFAULT_AD_CONFIG.slots.beforeFooter },
        stickyBottom: { ...DEFAULT_AD_CONFIG.slots.stickyBottom },
      },
    },
    reviews: [],
    subAdmins: [],
  };
}

let storeDb: StoreDatabase = createInitialDb();

function loadStoreDbFromDisk(): StoreDatabase {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return createInitialDb();
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    const base = createInitialDb();
    return {
      adminKeyHash: typeof parsed.adminKeyHash === 'string' ? parsed.adminKeyHash : null,
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : base.products,
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
      },
      adConfig: {
        ...base.adConfig,
        ...(parsed.adConfig || {}),
        slots: {
          topBanner: {
            ...base.adConfig.slots.topBanner,
            ...(parsed.adConfig?.slots?.topBanner || {}),
          },
          midCatalog: {
            ...base.adConfig.slots.midCatalog,
            ...(parsed.adConfig?.slots?.midCatalog || {}),
          },
          beforeFooter: {
            ...base.adConfig.slots.beforeFooter,
            ...(parsed.adConfig?.slots?.beforeFooter || {}),
          },
          stickyBottom: {
            ...base.adConfig.slots.stickyBottom,
            ...(parsed.adConfig?.slots?.stickyBottom || {}),
          },
        },
      },
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      subAdmins: Array.isArray(parsed.subAdmins) ? parsed.subAdmins : [],
    };
  } catch {
    return createInitialDb();
  }
}

function persistStoreDb(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tempFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(storeDb, null, 2), 'utf-8');
    fs.renameSync(tempFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist VYNOIR store database:', err);
  }
}

// Validation helpers
function isSafeImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 400_000) return false;
  if (trimmed.startsWith('/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeImageTone(
  tone: unknown
): 'royale' | 'noir' | 'amber' | 'musk' | 'neutral' {
  if (
    tone === 'royale' ||
    tone === 'noir' ||
    tone === 'amber' ||
    tone === 'musk' ||
    tone === 'neutral'
  ) {
    return tone;
  }
  return 'neutral';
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

function buildHeadInjection(cfg: AdConfigRecord): string {
  if (!cfg.enabled) return '';

  const normalizedClientId = extractAdSenseClientId(cfg.adsenseClientId, cfg.headCode);
  const chunks: string[] = [];
  const hasExplicitAdSenseScript =
    /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/i.test(cfg.headCode);
  const hasExplicitMetaTag = /name=["']google-adsense-account["']/i.test(cfg.headCode);

  if (normalizedClientId && !hasExplicitMetaTag) {
    chunks.push(`<meta name="google-adsense-account" content="${normalizedClientId}" />`);
  }

  if (normalizedClientId && !hasExplicitAdSenseScript) {
    chunks.push(
      `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        normalizedClientId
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

function injectAdScriptsIntoHtml(html: string, cfg: AdConfigRecord): string {
  const headInjection = buildHeadInjection(cfg);
  if (!headInjection) return html;
  return html.replace('</head>', `${headInjection}  </head>`);
}

function isAssetOrApiPath(pathname: string): boolean {
  if (pathname.startsWith('/api/')) return true;
  return /\.(js|mjs|cjs|ts|tsx|css|map|json|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|xml|txt)$/i.test(
    pathname
  );
}

// Express Auth Middlewares
function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const payload = verifySignedToken(match[1].trim());
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  // Live check: if Sub-Admin was revoked by Main Admin, block immediately on every device
  if (payload.role === 'sub') {
    const activeSub = storeDb.subAdmins.find((sa) => sa.id === payload.subAdminId);
    if (!activeSub) {
      res.status(401).json({ error: 'Your Sub-Admin access has been revoked.' });
      return;
    }
  }

  req.adminSession = payload;
  next();
}

function requireMainAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAdmin(req, res, () => {
    if (req.adminSession?.role !== 'main') {
      res.status(403).json({ error: 'Only the Main Admin can perform this action.' });
      return;
    }
    next();
  });
}

async function startServer() {
  storeDb = loadStoreDbFromDisk();

  const app = express();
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

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // =========================================================================
  // PUBLIC STOREFRONT & VERIFICATION ROUTES
  // =========================================================================

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, mode: isProd ? 'production' : 'development' });
  });

  // Live Storefront State (Products/Prices, Settings, Ads, Reviews — identical for every visitor)
  app.get('/api/store', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      products: storeDb.products,
      settings: storeDb.settings,
      adConfig: storeDb.adConfig,
      reviews: storeDb.reviews,
    });
  });

  // Public Customer Review Submission (No Google Account Needed)
  app.post('/api/reviews', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`review:${ip}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many reviews submitted. Please try again later.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const author = typeof body.author === 'string' ? body.author.trim().slice(0, 80) : '';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 60) : '';
    const role =
      typeof body.role === 'string' && body.role.trim()
        ? body.role.trim().slice(0, 80)
        : 'Verified Customer';
    const productName =
      typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1000) : '';
    const rating = Math.round(Number(body.rating));

    if (!author || !city || !productName || comment.length < 2) {
      res.status(400).json({ error: 'Please complete all required review fields.' });
      return;
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }

    const monthYear = new Date().toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const newReview: ReviewRecord = {
      id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      author,
      city,
      role,
      productName,
      rating,
      comment,
      date: monthYear,
      verified: true,
    };

    storeDb.reviews = [newReview, ...storeDb.reviews].slice(0, 100);
    persistStoreDb();
    res.status(201).json({ review: newReview });
  });

  // Dynamic ads.txt route for Google AdSense & Adsterra domain verification
  app.get('/ads.txt', (_req, res) => {
    const normalizedClientId = extractAdSenseClientId(
      storeDb.adConfig.adsenseClientId,
      storeDb.adConfig.headCode
    );
    const content = buildAdsTxtContent(normalizedClientId, storeDb.adConfig.adsTxt);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    if (!content) {
      res
        .status(200)
        .send('# VYNOIR Perfume ads.txt — configure your AdSense Publisher ID in Admin Dashboard\n');
      return;
    }
    res.status(200).send(`${content}\n`);
  });

  // Real AdSense / Adsterra server-side verification status endpoint
  app.get('/api/ads-status', (_req, res) => {
    const cfg = storeDb.adConfig;
    const normalizedClientId = extractAdSenseClientId(cfg.adsenseClientId, cfg.headCode);
    const headSnippet = buildHeadInjection(cfg);
    const adsTxtContent = buildAdsTxtContent(normalizedClientId, cfg.adsTxt);
    res.json({
      cloudDocExists: true,
      enabled: cfg.enabled,
      adsenseClientId: normalizedClientId,
      hasServerHeadScript:
        /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/i.test(headSnippet),
      hasMetaAccountTag: /name=["']google-adsense-account["']/i.test(headSnippet),
      hasCustomHeadCode: cfg.headCode.trim().length > 0,
      hasAdsTxt: adsTxtContent.length > 0,
      adsTxtPreview: adsTxtContent,
    });
  });

  // =========================================================================
  // ADMIN & SUB-ADMIN AUTHENTICATION ROUTES (ZERO GOOGLE ACCOUNT REQUIRED)
  // =========================================================================

  app.get('/api/admin/status', (_req, res) => {
    const envKeyConfigured = getEnvAdminKey().length > 0;
    const needsSetup = !envKeyConfigured && !storeDb.adminKeyHash;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ needsSetup, envKeyConfigured });
  });

  // One-time Main Admin Key setup (locks immediately once claimed or when ADMIN_KEY env is set)
  app.post('/api/admin/setup', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`setup:${ip}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    if (getEnvAdminKey().length > 0 || storeDb.adminKeyHash) {
      res.status(409).json({
        error: 'Main Admin Key is already configured. Please sign in with your Admin Key.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const adminKey = typeof body.adminKey === 'string' ? body.adminKey.trim() : '';
    if (adminKey.length < 4 || adminKey.length > 100) {
      res.status(400).json({ error: 'Admin Key must be between 4 and 100 characters.' });
      return;
    }

    storeDb.adminKeyHash = hashSecret(adminKey);
    persistStoreDb();

    const token = createSignedToken({
      role: 'main',
      username: 'Main Admin',
      label: 'Store Owner',
    });

    res.status(201).json({
      token,
      session: {
        role: 'main',
        username: 'Main Admin',
        label: 'Store Owner',
        loggedInAt: new Date().toISOString(),
      },
    });
  });

  // Main Admin Login with Admin Key (works from any device, no Google account)
  app.post('/api/admin/login/main', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 10 minutes.' });
      return;
    }

    const envKey = getEnvAdminKey();
    if (!envKey && !storeDb.adminKeyHash) {
      res.status(400).json({
        error: 'Main Admin Key has not been set up yet. Please set your Admin Key first.',
        needsSetup: true,
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const adminKey = typeof body.adminKey === 'string' ? body.adminKey.trim() : '';
    if (!adminKey) {
      res.status(400).json({ error: 'Please enter your Main Admin Key.' });
      return;
    }

    const valid = envKey
      ? timingSafeTextEqual(adminKey, envKey)
      : storeDb.adminKeyHash
        ? verifyHashedSecret(adminKey, storeDb.adminKeyHash)
        : false;

    if (!valid) {
      res.status(401).json({ error: 'Incorrect Admin Key. Please try again.' });
      return;
    }

    const token = createSignedToken({
      role: 'main',
      username: 'Main Admin',
      label: 'Store Owner',
    });

    res.json({
      token,
      session: {
        role: 'main',
        username: 'Main Admin',
        label: 'Store Owner',
        loggedInAt: new Date().toISOString(),
      },
    });
  });

  // Sub-Admin Login with Username + Password (works from ANY phone/laptop, no Google account)
  app.post('/api/admin/login/sub', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 10 minutes.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const username =
      typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Please enter both Username and Password.' });
      return;
    }

    const match = storeDb.subAdmins.find((sa) => sa.username.toLowerCase() === username);
    if (!match || !verifyHashedSecret(password, match.passwordHash)) {
      res.status(401).json({ error: 'Invalid Sub-Admin username or password.' });
      return;
    }

    const token = createSignedToken({
      role: 'sub',
      username: match.username,
      label: match.label,
      subAdminId: match.id,
    });

    res.json({
      token,
      session: {
        role: 'sub',
        username: match.username,
        label: match.label,
        subAdminId: match.id,
        loggedInAt: new Date().toISOString(),
      },
    });
  });

  app.post('/api/admin/logout', requireAdmin, (req: AuthenticatedRequest, res) => {
    if (req.adminSession) {
      revokedTokens.set(req.adminSession.jti, req.adminSession.exp);
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/me', requireAdmin, (req: AuthenticatedRequest, res) => {
    const s = req.adminSession!;
    res.json({
      session: {
        role: s.role,
        username: s.username,
        label: s.label,
        subAdminId: s.subAdminId,
        loggedInAt: new Date(s.iat).toISOString(),
      },
    });
  });

  // =========================================================================
  // PROTECTED PRODUCT ROUTES (MAIN ADMIN + SUB-ADMINS)
  // =========================================================================

  app.post('/api/admin/products', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const price = Math.round(Number(body.price));
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '';
    const size = typeof body.size === 'string' ? body.size.trim().slice(0, 40) : '';
    const image =
      typeof body.image === 'string' && body.image.trim()
        ? body.image.trim()
        : VYNOIR_BOTTLE_PATH;
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 300) : undefined;
    const longevity =
      typeof body.longevity === 'string' && body.longevity.trim()
        ? body.longevity.trim().slice(0, 60)
        : '12+ Hours';

    if (!name || !category || !size || !description) {
      res.status(400).json({ error: 'Name, category, size, and description are required.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) {
      res.status(400).json({ error: 'Price must be a valid positive number.' });
      return;
    }
    if (!isSafeImageUrl(image)) {
      res.status(400).json({ error: 'Invalid image URL or unsupported image format.' });
      return;
    }

    const created: ProductRecord = {
      id: `vynoir-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name,
      price,
      category,
      size,
      image,
      description,
      notes: notes || undefined,
      longevity,
      imageTone: sanitizeImageTone(body.imageTone),
      createdAt: new Date().toISOString(),
    };

    storeDb.products = [created, ...storeDb.products];
    persistStoreDb();
    res.status(201).json({ product: created, products: storeDb.products });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const productId = String(req.params.id || '').trim();
    const index = storeDb.products.findIndex((p) => p.id === productId);
    if (index === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const existing = storeDb.products[index];
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const price = Math.round(Number(body.price));
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '';
    const size = typeof body.size === 'string' ? body.size.trim().slice(0, 40) : '';
    const image =
      typeof body.image === 'string' && body.image.trim()
        ? body.image.trim()
        : existing.image;
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 300) : undefined;
    const longevity =
      typeof body.longevity === 'string' && body.longevity.trim()
        ? body.longevity.trim().slice(0, 60)
        : existing.longevity || '12+ Hours';

    if (!name || !category || !size || !description) {
      res.status(400).json({ error: 'Name, category, size, and description are required.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) {
      res.status(400).json({ error: 'Price must be a valid positive number.' });
      return;
    }
    if (!isSafeImageUrl(image)) {
      res.status(400).json({ error: 'Invalid image URL or unsupported image format.' });
      return;
    }

    const updated: ProductRecord = {
      ...existing,
      name,
      price,
      category,
      size,
      image,
      description,
      notes: notes || undefined,
      longevity,
      imageTone: sanitizeImageTone(body.imageTone ?? existing.imageTone),
    };

    storeDb.products[index] = updated;
    persistStoreDb();
    res.json({ product: updated, products: storeDb.products });
  });

  app.post('/api/admin/products/bulk-price', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const price = Math.round(Number(body.price));
    if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) {
      res.status(400).json({ error: 'Enter a valid positive PKR price.' });
      return;
    }

    storeDb.products = storeDb.products.map((p) => ({ ...p, price }));
    persistStoreDb();
    res.json({ products: storeDb.products });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const productId = String(req.params.id || '').trim();
    const before = storeDb.products.length;
    storeDb.products = storeDb.products.filter((p) => p.id !== productId);
    if (storeDb.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    persistStoreDb();
    res.json({ products: storeDb.products });
  });

  // =========================================================================
  // MAIN ADMIN ONLY ROUTES: SUB-ADMINS, SETTINGS, ADS, ADMIN KEY
  // =========================================================================

  app.get('/api/admin/subadmins', requireMainAdmin, (_req, res) => {
    const safeList = storeDb.subAdmins.map(({ id, username, label, createdAt }) => ({
      id,
      username,
      label,
      createdAt,
    }));
    res.json({ subAdmins: safeList });
  });

  app.post('/api/admin/subadmins', requireMainAdmin, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const label =
      typeof body.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 80)
        : rawUsername;

    if (!/^[a-z0-9._-]{3,40}$/.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3–40 characters (letters, numbers, dots, underscores, or hyphens).',
      });
      return;
    }
    if (password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'Password must be between 4 and 100 characters.' });
      return;
    }
    if (storeDb.subAdmins.some((sa) => sa.username.toLowerCase() === rawUsername)) {
      res.status(409).json({ error: `Username "${rawUsername}" already exists.` });
      return;
    }

    const record: SubAdminRecord = {
      id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username: rawUsername,
      label,
      passwordHash: hashSecret(password),
      createdAt: new Date().toISOString(),
    };

    storeDb.subAdmins = [record, ...storeDb.subAdmins];
    persistStoreDb();

    const safeList = storeDb.subAdmins.map(({ id, username, label: l, createdAt }) => ({
      id,
      username,
      label: l,
      createdAt,
    }));

    res.status(201).json({
      subAdmin: {
        id: record.id,
        username: record.username,
        label: record.label,
        createdAt: record.createdAt,
      },
      subAdmins: safeList,
    });
  });

  app.delete('/api/admin/subadmins/:id', requireMainAdmin, (req, res) => {
    const subId = String(req.params.id || '').trim();
    const before = storeDb.subAdmins.length;
    storeDb.subAdmins = storeDb.subAdmins.filter((sa) => sa.id !== subId);
    if (storeDb.subAdmins.length === before) {
      res.status(404).json({ error: 'Sub-Admin not found.' });
      return;
    }
    persistStoreDb();
    const safeList = storeDb.subAdmins.map(({ id, username, label, createdAt }) => ({
      id,
      username,
      label,
      createdAt,
    }));
    res.json({ subAdmins: safeList });
  });

  app.put('/api/admin/settings', requireMainAdmin, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const whatsappNumber =
      typeof body.whatsappNumber === 'string'
        ? body.whatsappNumber.replace(/[^\d]/g, '').slice(0, 30)
        : '';
    const bankName = typeof body.bankName === 'string' ? body.bankName.trim().slice(0, 100) : '';
    const bankAccountTitle =
      typeof body.bankAccountTitle === 'string' ? body.bankAccountTitle.trim().slice(0, 100) : '';
    const bankAccountNumber =
      typeof body.bankAccountNumber === 'string' ? body.bankAccountNumber.trim().slice(0, 60) : '';

    if (whatsappNumber.length < 10) {
      res.status(400).json({ error: 'Please provide a valid WhatsApp phone number.' });
      return;
    }
    if (!bankName || !bankAccountTitle || bankAccountNumber.length < 4) {
      res.status(400).json({ error: 'Bank name, account title, and account number are required.' });
      return;
    }

    storeDb.settings = {
      whatsappNumber,
      bankName,
      bankAccountTitle,
      bankAccountNumber,
      walletName: typeof body.walletName === 'string' ? body.walletName.trim().slice(0, 60) : '',
      walletNumber:
        typeof body.walletNumber === 'string' ? body.walletNumber.trim().slice(0, 40) : '',
      instagramHandle:
        typeof body.instagramHandle === 'string'
          ? body.instagramHandle.trim().slice(0, 200)
          : storeDb.settings.instagramHandle,
      email:
        typeof body.email === 'string'
          ? body.email.trim().slice(0, 120)
          : storeDb.settings.email,
      city:
        typeof body.city === 'string'
          ? body.city.trim().slice(0, 120)
          : storeDb.settings.city,
    };

    persistStoreDb();
    res.json({ settings: storeDb.settings });
  });

  app.put('/api/admin/ads', requireMainAdmin, (req, res) => {
    const body = (req.body || {}) as Partial<AdConfigRecord>;
    const headCode = typeof body.headCode === 'string' ? body.headCode.slice(0, 15_000) : '';
    const bodyCode = typeof body.bodyCode === 'string' ? body.bodyCode.slice(0, 15_000) : '';
    const rawClientId =
      typeof body.adsenseClientId === 'string' ? body.adsenseClientId.trim().slice(0, 80) : '';
    const normalizedClientId = extractAdSenseClientId(rawClientId, headCode) || rawClientId;
    const adsTxt = typeof body.adsTxt === 'string' ? body.adsTxt.slice(0, 5000) : '';

    const sanitizeSlot = (slotId: AdSlotId, incoming?: Partial<AdSlotRecord>): AdSlotRecord => {
      const base = DEFAULT_AD_CONFIG.slots[slotId];
      const network: AdNetwork =
        incoming?.network === 'adsense' ||
        incoming?.network === 'adsterra' ||
        incoming?.network === 'custom'
          ? incoming.network
          : base.network;
      const renderMode: 'auto' | 'direct' | 'iframe' =
        incoming?.renderMode === 'auto' ||
        incoming?.renderMode === 'direct' ||
        incoming?.renderMode === 'iframe'
          ? incoming.renderMode
          : base.renderMode;
      return {
        id: slotId,
        label:
          typeof incoming?.label === 'string' && incoming.label.trim()
            ? incoming.label.trim().slice(0, 120)
            : base.label,
        recommendedSize:
          typeof incoming?.recommendedSize === 'string'
            ? incoming.recommendedSize.slice(0, 80)
            : base.recommendedSize,
        enabled: typeof incoming?.enabled === 'boolean' ? incoming.enabled : base.enabled,
        network,
        renderMode,
        code: typeof incoming?.code === 'string' ? incoming.code.slice(0, 12_000) : '',
      };
    };

    storeDb.adConfig = {
      enabled: typeof body.enabled === 'boolean' ? body.enabled : true,
      showSlotGuides: typeof body.showSlotGuides === 'boolean' ? body.showSlotGuides : false,
      adsenseClientId: normalizedClientId,
      adsTxt,
      headCode,
      bodyCode,
      slots: {
        topBanner: sanitizeSlot('topBanner', body.slots?.topBanner),
        midCatalog: sanitizeSlot('midCatalog', body.slots?.midCatalog),
        beforeFooter: sanitizeSlot('beforeFooter', body.slots?.beforeFooter),
        stickyBottom: sanitizeSlot('stickyBottom', body.slots?.stickyBottom),
      },
    };

    persistStoreDb();
    res.json({ adConfig: storeDb.adConfig });
  });

  app.put('/api/admin/key', requireMainAdmin, (req, res) => {
    if (getEnvAdminKey().length > 0) {
      res.status(400).json({
        error:
          'Main Admin Key is controlled by the ADMIN_KEY server secret. Update ADMIN_KEY in your hosting/AI Studio Secrets to change it.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const currentKey = typeof body.currentKey === 'string' ? body.currentKey.trim() : '';
    const newKey = typeof body.newKey === 'string' ? body.newKey.trim() : '';

    if (!currentKey || !storeDb.adminKeyHash || !verifyHashedSecret(currentKey, storeDb.adminKeyHash)) {
      res.status(401).json({ error: 'Current Admin Key is incorrect.' });
      return;
    }
    if (newKey.length < 4 || newKey.length > 100) {
      res.status(400).json({ error: 'New Admin Key must be between 4 and 100 characters.' });
      return;
    }

    storeDb.adminKeyHash = hashSecret(newKey);
    persistStoreDb();
    res.json({ ok: true });
  });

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
        const withAds = injectAdScriptsIntoHtml(rawTemplate, storeDb.adConfig);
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
        const withAds = injectAdScriptsIntoHtml(rawTemplate, storeDb.adConfig);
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
