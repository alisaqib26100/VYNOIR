import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import { createRequire } from 'module';
import os from 'os';
import path from 'path';
import {
  BlobAccessError,
  BlobStoreNotFoundError,
  BlobStoreSuspendedError,
  del,
  list,
  put,
} from '@vercel/blob';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type AdNetwork = 'adsense' | 'adsterra' | 'custom';
export type AdSlotId = 'topBanner' | 'midCatalog' | 'beforeFooter' | 'stickyBottom';
export type StorageMode = 'blob' | 'redis' | 'file' | 'ephemeral_vercel';

export interface ProductRecord {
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

export interface CityDeliveryChargeRecord {
  city: string;
  charge: number;
}

export interface StoreSettingsRecord {
  whatsappNumber: string;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  walletName: string;
  walletNumber: string;
  instagramHandle: string;
  email: string;
  city: string;
  cityDeliveryCharges?: CityDeliveryChargeRecord[];
  defaultDeliveryCharge?: number;
  freeDeliveryThreshold?: number;
}

export interface AdSlotRecord {
  id: AdSlotId;
  label: string;
  recommendedSize: string;
  enabled: boolean;
  network: AdNetwork;
  renderMode: 'auto' | 'direct' | 'iframe';
  code: string;
}

export interface AdConfigRecord {
  enabled: boolean;
  showSlotGuides: boolean;
  adsenseClientId: string;
  adsTxt: string;
  headCode: string;
  bodyCode: string;
  slots: Record<AdSlotId, AdSlotRecord>;
}

export interface ReviewRecord {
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

export interface SubAdminPermissionsRecord {
  manageProducts: boolean;
  viewOrders: boolean;
  viewMessages: boolean;
  viewAnalytics: boolean;
}

export interface SubAdminRecord {
  id: string;
  username: string;
  label: string;
  passwordHash: string;
  permissions: SubAdminPermissionsRecord;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface DailyAnalyticsStat {
  date: string;
  visits: number;
  pageViews: number;
  clicks: number;
  whatsapp: number;
  orders: number;
}

export interface ProductClickStat {
  productId: string;
  productName: string;
  clicks: number;
  addToCart: number;
}

export type AnalyticsEventType =
  | 'visit'
  | 'page_view'
  | 'product_click'
  | 'add_to_cart'
  | 'whatsapp_click'
  | 'checkout_click'
  | 'category_click';

export interface RecentAnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  label: string;
  device: 'mobile' | 'desktop' | 'tablet';
  source: string;
  timestamp: string;
}

export interface AnalyticsSummary {
  totalVisits: number;
  totalPageViews: number;
  totalClicks: number;
  productClicks: number;
  addToCartClicks: number;
  whatsappClicks: number;
  checkoutClicks: number;
  deviceCounts: {
    mobile: number;
    desktop: number;
    tablet: number;
  };
  sourceCounts: Record<string, number>;
  topProducts: Record<string, ProductClickStat>;
  dailyStats: Record<string, DailyAnalyticsStat>;
  recentEvents: RecentAnalyticsEvent[];
  lastUpdatedAt: string | null;
}

export interface CustomerOrderRecord {
  id: string;
  orderRef: string;
  customerId?: string;
  customerEmail?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentMethod: 'cod' | 'bank';
  itemsSummary: string;
  itemCount: number;
  totalPKR: number;
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  photoUrl?: string;
  provider: 'email' | 'google';
  passwordHash?: string;
  googleUid?: string;
  createdAt: string;
  lastLoginAt?: string;
  loginCount?: number;
  lastDevice?: 'mobile' | 'desktop' | 'tablet';
}

export interface ChatMessageRecord {
  id: string;
  sender: 'customer' | 'admin';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface ChatThreadRecord {
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhotoUrl?: string;
  messages: ChatMessageRecord[];
  unreadByAdmin: number;
  unreadByCustomer: number;
  updatedAt: string;
}

interface StoreDatabase {
  storeVersion: number;
  superAdminUid: string | null;
  adminKeyHash: string | null;
  sessionSecret: string | null;
  products: ProductRecord[];
  settings: StoreSettingsRecord;
  adConfig: AdConfigRecord;
  reviews: ReviewRecord[];
  subAdmins: SubAdminRecord[];
  analytics: AnalyticsSummary;
  customerOrders: CustomerOrderRecord[];
  customers: CustomerRecord[];
  chatThreads: Record<string, ChatThreadRecord>;
}

interface SessionPayload {
  scope: 'admin';
  jti: string;
  role: 'main' | 'sub';
  username: string;
  label: string;
  firebaseUid?: string;
  email?: string;
  subAdminId?: string;
  permissions?: SubAdminPermissionsRecord;
  iat: number;
  exp: number;
}

interface CustomerSessionPayload {
  scope: 'customer';
  jti: string;
  customerId: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  adminSession?: SessionPayload;
}

interface CustomerAuthenticatedRequest extends Request {
  customerSession?: CustomerSessionPayload;
}

const VYNOIR_BOTTLE_PATH = '/assets/aistudio/IMG-20261107-WA0001_dadc5239.jpg';

const DEFAULT_CITY_DELIVERY_CHARGES: CityDeliveryChargeRecord[] = [
  { city: 'Lahore', charge: 200 },
  { city: 'Karachi', charge: 250 },
  { city: 'Islamabad', charge: 250 },
  { city: 'Rawalpindi', charge: 250 },
  { city: 'Faisalabad', charge: 250 },
  { city: 'Multan', charge: 250 },
  { city: 'Peshawar', charge: 300 },
  { city: 'Quetta', charge: 350 },
  { city: 'Sialkot', charge: 250 },
  { city: 'Gujranwala', charge: 250 },
  { city: 'Hyderabad', charge: 250 },
];

function sanitizeCityDeliveryCharges(input: unknown): CityDeliveryChargeRecord[] {
  if (!Array.isArray(input)) {
    return DEFAULT_CITY_DELIVERY_CHARGES.map((c) => ({ ...c }));
  }
  const seen = new Set<string>();
  const result: CityDeliveryChargeRecord[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as { city?: unknown; charge?: unknown };
    const city = typeof raw.city === 'string' ? raw.city.trim().slice(0, 60) : '';
    const charge = Math.round(Number(raw.charge));
    if (!city || !Number.isFinite(charge) || charge < 0 || charge > 100_000) continue;
    const key = city.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ city, charge });
    if (result.length >= 100) break;
  }
  return result;
}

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
  cityDeliveryCharges: DEFAULT_CITY_DELIVERY_CHARGES.map((c) => ({ ...c })),
  defaultDeliveryCharge: 250,
  freeDeliveryThreshold: 10000,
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

function createEmptyAnalytics(): AnalyticsSummary {
  return {
    totalVisits: 0,
    totalPageViews: 0,
    totalClicks: 0,
    productClicks: 0,
    addToCartClicks: 0,
    whatsappClicks: 0,
    checkoutClicks: 0,
    deviceCounts: {
      mobile: 0,
      desktop: 0,
      tablet: 0,
    },
    sourceCounts: {},
    topProducts: {},
    dailyStats: {},
    recentEvents: [],
    lastUpdatedAt: null,
  };
}

function parseValidRedisPair(rawUrl: string, rawToken: string): { url: string; token: string } | null {
  const url = rawUrl.trim().replace(/\/+$/, '');
  const token = rawToken.trim();
  if (!url || !token) return null;
  try {
    const parsed = new URL(url);
    if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || !parsed.hostname) {
      return null;
    }
    return { url, token };
  } catch {
    return null;
  }
}

function getRedisCredentials(): { url: string; token: string } | null {
  const directCandidates: Array<[string | undefined, string | undefined]> = [
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
    [process.env.STORAGE_REST_API_URL, process.env.STORAGE_REST_API_TOKEN],
    [process.env.REDIS_REST_API_URL, process.env.REDIS_REST_API_TOKEN],
  ];
  for (const [u, t] of directCandidates) {
    if (u && t) {
      const valid = parseValidRedisPair(u, t);
      if (valid) return valid;
    }
  }

  // Auto-detect custom-prefix Vercel Marketplace Upstash/KV variables (e.g. VYNOIR_KV_REST_API_URL)
  for (const key of Object.keys(process.env)) {
    if (key.endsWith('_REST_API_URL')) {
      const tokenKey = `${key.slice(0, -'_REST_API_URL'.length)}_REST_API_TOKEN`;
      const valid = parseValidRedisPair(process.env[key] || '', process.env[tokenKey] || '');
      if (valid) return valid;
    }
    if (key.endsWith('_REDIS_REST_URL')) {
      const tokenKey = `${key.slice(0, -'_REDIS_REST_URL'.length)}_REDIS_REST_TOKEN`;
      const valid = parseValidRedisPair(process.env[key] || '', process.env[tokenKey] || '');
      if (valid) return valid;
    }
  }

  return null;
}

let rejectedBlobTokenHash = '';

function normalizeBlobTokenRaw(raw: string | undefined): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  if (/^BLOB_READ_WRITE_TOKEN\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace(/^BLOB_READ_WRITE_TOKEN\s*=/i, '').trim();
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

function hashTokenFingerprint(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf-8').digest('hex');
}

function getBlobToken(): string {
  const cleaned = normalizeBlobTokenRaw(process.env.BLOB_READ_WRITE_TOKEN);
  if (!cleaned) return '';
  // Genuine Vercel Blob tokens always follow vercel_blob_rw_<storeId>_<secret>
  if (!/^vercel_blob_rw_[A-Za-z0-9]+_[A-Za-z0-9_-]{10,}$/.test(cleaned)) {
    return '';
  }
  if (rejectedBlobTokenHash && hashTokenFingerprint(cleaned) === rejectedBlobTokenHash) {
    return '';
  }
  return cleaned;
}

function isBlobAuthError(err: unknown): boolean {
  if (
    err instanceof BlobAccessError ||
    err instanceof BlobStoreNotFoundError ||
    err instanceof BlobStoreSuspendedError
  ) {
    return true;
  }
  const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    name === 'BlobAccessError' ||
    name === 'BlobStoreNotFoundError' ||
    name === 'BlobStoreSuspendedError' ||
    /access denied|valid token|store not found|store suspended/i.test(msg)
  );
}

function handleBlobError(err: unknown, token: string, context: string): boolean {
  if (isBlobAuthError(err)) {
    const fp = hashTokenFingerprint(token);
    if (rejectedBlobTokenHash !== fp) {
      rejectedBlobTokenHash = fp;
      console.warn(
        `Vercel Blob token was rejected during ${context}; falling back to local/secondary storage until a valid BLOB_READ_WRITE_TOKEN is configured.`
      );
    }
    return true;
  }
  console.warn(`Vercel Blob ${context} fallback:`, err instanceof Error ? err.message : String(err));
  return false;
}

function getBlobStatePrefix(token: string): string {
  const tag = crypto
    .createHmac('sha256', token)
    .update('vynoir-blob-prefix-v1', 'utf-8')
    .digest('hex')
    .slice(0, 24);
  return `vynoir-state/${tag}/`;
}

function getBlobStateEncryptionKey(token: string): Buffer {
  return crypto
    .createHmac('sha256', token)
    .update('vynoir-blob-aes-v1', 'utf-8')
    .digest();
}

function encryptBlobState(plaintext: string, token: string): string {
  const key = getBlobStateEncryptionKey(token);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf-8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `vynoir-enc-v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('base64')}`;
}

function decryptBlobState(payload: string, token: string): string | null {
  const trimmed = payload.trim();
  if (!trimmed.startsWith('vynoir-enc-v1:')) return null;
  const parts = trimmed.split(':');
  if (parts.length !== 4) return null;
  const [, ivHex, tagHex, cipherB64] = parts;
  if (!ivHex || !tagHex || !cipherB64) return null;
  try {
    const key = getBlobStateEncryptionKey(token);
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const ciphertext = Buffer.from(cipherB64, 'base64');
    if (iv.length !== 12 || authTag.length !== 16) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf-8');
  } catch {
    return null;
  }
}

interface ParsedBlobStateMeta {
  url: string;
  pathname: string;
  seq: number;
  storeVersion: number;
  uploadedAtMs: number;
}

function parseBlobStateEntry(entry: {
  url: string;
  pathname: string;
  uploadedAt: Date | string;
}): ParsedBlobStateMeta | null {
  const match = entry.pathname.match(/db-(\d+)-v(\d+)-[a-f0-9]+\.enc$/i);
  if (!match) return null;
  const seq = Number(match[1]);
  const storeVersion = Number(match[2]);
  if (!Number.isFinite(seq) || !Number.isFinite(storeVersion)) return null;
  const uploadedAtMs =
    entry.uploadedAt instanceof Date
      ? entry.uploadedAt.getTime()
      : new Date(entry.uploadedAt).getTime() || 0;
  return {
    url: entry.url,
    pathname: entry.pathname,
    seq,
    storeVersion,
    uploadedAtMs,
  };
}

function sortBlobStateEntriesDesc(entries: ParsedBlobStateMeta[]): ParsedBlobStateMeta[] {
  return [...entries].sort((a, b) => {
    if (b.seq !== a.seq) return b.seq - a.seq;
    return b.uploadedAtMs - a.uploadedAtMs;
  });
}

function isDeletableProductBlobUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname.toLowerCase().endsWith('.blob.vercel-storage.com')) return false;
    if (!parsed.pathname.startsWith('/products/')) return false;
    return true;
  } catch {
    return false;
  }
}

async function deleteProductBlobIfUnused(imageUrl: string | undefined): Promise<boolean> {
  if (!imageUrl || !isDeletableProductBlobUrl(imageUrl)) return false;
  const token = getBlobToken();
  if (!token) return false;
  const stillReferenced = storeDb.products.some((p) => p.image === imageUrl);
  if (stillReferenced) return false;
  try {
    await del(imageUrl, { token });
    return true;
  } catch (err) {
    handleBlobError(err, token, 'image delete');
    return false;
  }
}

export function getStorageMode(): StorageMode {
  if (getBlobToken()) return 'blob';
  if (getRedisCredentials()) return 'redis';
  if (process.env.VERCEL) return 'ephemeral_vercel';
  return 'file';
}

const REDIS_STORE_KEY = 'vynoir:store:v1';
const REDIS_VERSION_KEY = 'vynoir:store:version';
const REDIS_IMAGE_PREFIX = 'vynoir:img:';

// Use /tmp on serverless read-only platforms (Vercel) and ./data on standard Node servers
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'vynoir-data')
  : path.resolve(__dirname, '..', 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'vynoir-store.json');
const IMAGES_DIR = path.resolve(DATA_DIR, 'images');

// 30-day session TTL; signing key is read from env, or persisted in shared DB so multi-instance
// serverless deployments (Vercel) validate tokens seamlessly across cold starts.
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_COOKIE = 'vynoir_admin_session';
const CUSTOMER_SESSION_COOKIE = 'vynoir_customer_session';
const FALLBACK_PROCESS_SECRET = crypto.randomBytes(32).toString('hex');
const revokedTokens = new Map<string, number>();

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  return Boolean(process.env.VERCEL);
}

function parseCookieValue(req: Request, name: string): string {
  const raw = req.headers.cookie;
  if (!raw) return '';
  const parts = raw.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const encoded = encodeURIComponent(token);
  const cookie = isHttpsRequest(req)
    ? `${ADMIN_SESSION_COOKIE}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    : `${ADMIN_SESSION_COOKIE}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
  res.append('Set-Cookie', cookie);
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const cookie = isHttpsRequest(req)
    ? `${ADMIN_SESSION_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned`
    : `${ADMIN_SESSION_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax`;
  res.append('Set-Cookie', cookie);
}

function setCustomerSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const encoded = encodeURIComponent(token);
  const cookie = isHttpsRequest(req)
    ? `${CUSTOMER_SESSION_COOKIE}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    : `${CUSTOMER_SESSION_COOKIE}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
  res.append('Set-Cookie', cookie);
}

function clearCustomerSessionCookie(req: Request, res: Response): void {
  const cookie = isHttpsRequest(req)
    ? `${CUSTOMER_SESSION_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned`
    : `${CUSTOMER_SESSION_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax`;
  res.append('Set-Cookie', cookie);
}

function verifyCookieCsrf(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const xrw = String(req.headers['x-requested-with'] || '').trim();
  if (xrw === 'XMLHttpRequest') {
    return true;
  }
  const origin = String(req.headers.origin || '').trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (origin && host) {
    try {
      return new URL(origin).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  return false;
}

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

function detectRequestDevice(req: Request): 'mobile' | 'desktop' | 'tablet' {
  const ua = String(req.headers['user-agent'] || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/.test(ua)) return 'mobile';
  return 'desktop';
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


function getEnvAdminKey(): string {
  return (
    process.env.ADMIN_KEY ||
    process.env.VYNOIR_ADMIN_KEY ||
    process.env.MAIN_ADMIN_KEY ||
    process.env.ADMIN_PASSCODE ||
    process.env.ADMIN_PASSWORD ||
    ''
  ).trim();
}

function isAdminKeyConfigured(): boolean {
  return Boolean(getEnvAdminKey() || storeDb.adminKeyHash);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf-8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf-8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyMainAdminKey(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  const envKey = getEnvAdminKey();
  if (envKey) {
    return timingSafeStringEqual(trimmed, envKey);
  }
  if (storeDb.adminKeyHash) {
    return verifyHashedSecret(trimmed, storeDb.adminKeyHash);
  }
  return false;
}

const DEFAULT_SUB_ADMIN_PERMISSIONS: SubAdminPermissionsRecord = {
  manageProducts: true,
  viewOrders: false,
  viewMessages: false,
  viewAnalytics: false,
};

function normalizeSubAdminPermissions(input: unknown): SubAdminPermissionsRecord {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_SUB_ADMIN_PERMISSIONS };
  }
  const raw = input as Partial<SubAdminPermissionsRecord>;
  return {
    manageProducts: Boolean(raw.manageProducts),
    viewOrders: Boolean(raw.viewOrders),
    viewMessages: Boolean(raw.viewMessages),
    viewAnalytics: Boolean(raw.viewAnalytics),
  };
}

function toSafeSubAdmin(sa: SubAdminRecord) {
  return {
    id: sa.id,
    username: sa.username,
    label: sa.label,
    permissions: normalizeSubAdminPermissions(sa.permissions),
    active: sa.active !== false,
    createdAt: sa.createdAt,
    updatedAt: sa.updatedAt || sa.createdAt,
  };
}

function getActiveSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret) return envSecret;
  const envAdminKey = getEnvAdminKey();
  if (envAdminKey) {
    return crypto
      .createHmac('sha256', 'vynoir-admin-session-v2')
      .update(envAdminKey, 'utf-8')
      .digest('hex');
  }
  if (storeDb.sessionSecret && storeDb.sessionSecret.length >= 32) {
    return storeDb.sessionSecret;
  }
  return FALLBACK_PROCESS_SECRET;
}

function createSignedToken(
  payload: Omit<SessionPayload, 'scope' | 'jti' | 'iat' | 'exp'>
): string {
  const now = Date.now();
  const fullPayload: SessionPayload = {
    ...payload,
    scope: 'admin',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getActiveSessionSecret())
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
    .createHmac('sha256', getActiveSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf-8');
  const sigBufB = Buffer.from(expectedSig, 'utf-8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as Partial<SessionPayload>;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    if (parsed.scope !== 'admin' && (parsed.role !== 'main' && parsed.role !== 'sub')) {
      return null;
    }
    if ((parsed as { scope?: string }).scope === 'customer') {
      return null;
    }
    if (!parsed.jti || revokedTokens.has(parsed.jti)) {
      return null;
    }
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

function createCustomerToken(
  payload: Omit<CustomerSessionPayload, 'scope' | 'jti' | 'iat' | 'exp'>
): string {
  const now = Date.now();
  const fullPayload: CustomerSessionPayload = {
    ...payload,
    scope: 'customer',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getActiveSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyCustomerToken(token: string): CustomerSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getActiveSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf-8');
  const sigBufB = Buffer.from(expectedSig, 'utf-8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as Partial<CustomerSessionPayload>;
    if (!parsed || parsed.scope !== 'customer' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp || !parsed.jti || revokedTokens.has(parsed.jti)) {
      return null;
    }
    if (!parsed.customerId || !parsed.email) {
      return null;
    }
    return parsed as CustomerSessionPayload;
  } catch {
    return null;
  }
}

let cachedFirebaseWebApiKey: string | null = null;

function loadFirebaseWebApiKey(): string {
  if (cachedFirebaseWebApiKey) return cachedFirebaseWebApiKey;

  const envKey = (
    process.env.FIREBASE_WEB_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    ''
  ).trim();
  if (envKey) {
    cachedFirebaseWebApiKey = envKey;
    return envKey;
  }

  try {
    const req = createRequire(import.meta.url);
    const cfg = req('../firebase-applet-config.json') as { apiKey?: string };
    if (typeof cfg?.apiKey === 'string' && cfg.apiKey.trim()) {
      cachedFirebaseWebApiKey = cfg.apiKey.trim();
      return cachedFirebaseWebApiKey;
    }
  } catch {
    // Fallback to fs paths below
  }

  const candidatePaths = [
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidatePaths) {
    try {
      if (!fs.existsSync(cfgPath)) continue;
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
      if (typeof parsed.apiKey === 'string' && parsed.apiKey.trim()) {
        cachedFirebaseWebApiKey = parsed.apiKey.trim();
        return cachedFirebaseWebApiKey;
      }
    } catch {
      // Try next candidate
    }
  }

  return '';
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  photoUrl?: string;
}

const verifiedFirebaseTokenCache = new Map<
  string,
  { user: VerifiedFirebaseUser; expiresAt: number }
>();

async function verifyFirebaseIdTokenWithGoogle(
  idToken: string
): Promise<VerifiedFirebaseUser | null> {
  const apiKey = loadFirebaseWebApiKey();
  if (!apiKey || !idToken) return null;

  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
  const cached = verifiedFirebaseTokenCache.get(tokenHash);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    const verifiedUser: VerifiedFirebaseUser = {
      uid: user.localId,
      email: user.email.trim().toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
      name: (user.displayName || user.email.split('@')[0] || 'VYNOIR Member').trim().slice(0, 80),
      photoUrl: typeof user.photoUrl === 'string' ? user.photoUrl.trim().slice(0, 500) : undefined,
    };

    if (verifiedFirebaseTokenCache.size > 200) {
      verifiedFirebaseTokenCache.clear();
    }
    verifiedFirebaseTokenCache.set(tokenHash, {
      user: verifiedUser,
      expiresAt: Date.now() + 60_000,
    });
    return verifiedUser;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function toPublicCustomerProfile(c: CustomerRecord) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone || '',
    address: c.address || '',
    photoUrl: c.photoUrl,
    provider: c.provider,
    createdAt: c.createdAt,
  };
}

function buildAdminCustomerList() {
  const customers = storeDb.customers
    .map((c) => {
      const myOrders = storeDb.customerOrders.filter(
        (o) =>
          o.customerId === c.id ||
          (o.customerEmail && o.customerEmail.toLowerCase() === c.email.toLowerCase())
      );
      const totalSpentPKR = myOrders.reduce((sum, o) => sum + (Number(o.totalPKR) || 0), 0);
      const thread = storeDb.chatThreads[c.id];
      return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone || '',
        address: c.address || '',
        photoUrl: c.photoUrl,
        provider: c.provider,
        createdAt: c.createdAt,
        lastLoginAt: c.lastLoginAt || c.createdAt,
        loginCount: Math.max(1, Number(c.loginCount) || 1),
        lastDevice: c.lastDevice || 'desktop',
        orderCount: myOrders.length,
        totalSpentPKR,
        messageCount: thread?.messages.length || 0,
      };
    })
    .sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));

  return {
    customers,
    totalCustomers: customers.length,
    totalLogins: customers.reduce((sum, c) => sum + c.loginCount, 0),
    googleCount: customers.filter((c) => c.provider === 'google').length,
    emailCount: customers.filter((c) => c.provider === 'email').length,
  };
}

function createInitialDb(): StoreDatabase {
  return {
    storeVersion: Date.now(),
    superAdminUid: null,
    adminKeyHash: null,
    sessionSecret: crypto.randomBytes(32).toString('hex'),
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
    analytics: createEmptyAnalytics(),
    customerOrders: [],
    customers: [],
    chatThreads: {},
  };
}

function hydrateStoreDb(parsed: Partial<StoreDatabase>): StoreDatabase {
  const base = createInitialDb();
  const rawAnalytics = (parsed.analytics || {}) as Partial<AnalyticsSummary>;
  const hydratedSubAdmins: SubAdminRecord[] = Array.isArray(parsed.subAdmins)
    ? parsed.subAdmins.map((sa) => ({
        ...sa,
        permissions: normalizeSubAdminPermissions((sa as Partial<SubAdminRecord>).permissions),
        active: (sa as Partial<SubAdminRecord>).active !== false,
        updatedAt: (sa as Partial<SubAdminRecord>).updatedAt || sa.createdAt,
      }))
    : [];
  const parsedVersion = Number(parsed.storeVersion);
  return {
    storeVersion:
      Number.isFinite(parsedVersion) && parsedVersion > 0 ? parsedVersion : base.storeVersion,
    superAdminUid: typeof parsed.superAdminUid === 'string' ? parsed.superAdminUid : null,
    adminKeyHash: typeof parsed.adminKeyHash === 'string' ? parsed.adminKeyHash : null,
    sessionSecret:
      typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
        ? parsed.sessionSecret
        : base.sessionSecret,
    products: Array.isArray(parsed.products) ? parsed.products : base.products,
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
    subAdmins: hydratedSubAdmins,
    analytics: {
      totalVisits: Number(rawAnalytics.totalVisits) || 0,
      totalPageViews: Number(rawAnalytics.totalPageViews) || 0,
      totalClicks: Number(rawAnalytics.totalClicks) || 0,
      productClicks: Number(rawAnalytics.productClicks) || 0,
      addToCartClicks: Number(rawAnalytics.addToCartClicks) || 0,
      whatsappClicks: Number(rawAnalytics.whatsappClicks) || 0,
      checkoutClicks: Number(rawAnalytics.checkoutClicks) || 0,
      deviceCounts: {
        mobile: Number(rawAnalytics.deviceCounts?.mobile) || 0,
        desktop: Number(rawAnalytics.deviceCounts?.desktop) || 0,
        tablet: Number(rawAnalytics.deviceCounts?.tablet) || 0,
      },
      sourceCounts:
        rawAnalytics.sourceCounts && typeof rawAnalytics.sourceCounts === 'object'
          ? rawAnalytics.sourceCounts
          : {},
      topProducts:
        rawAnalytics.topProducts && typeof rawAnalytics.topProducts === 'object'
          ? rawAnalytics.topProducts
          : {},
      dailyStats:
        rawAnalytics.dailyStats && typeof rawAnalytics.dailyStats === 'object'
          ? rawAnalytics.dailyStats
          : {},
      recentEvents: Array.isArray(rawAnalytics.recentEvents) ? rawAnalytics.recentEvents : [],
      lastUpdatedAt:
        typeof rawAnalytics.lastUpdatedAt === 'string' ? rawAnalytics.lastUpdatedAt : null,
    },
    customerOrders: Array.isArray(parsed.customerOrders) ? parsed.customerOrders : [],
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    chatThreads:
      parsed.chatThreads && typeof parsed.chatThreads === 'object' ? parsed.chatThreads : {},
  };
}

function loadStoreDbFromDisk(): StoreDatabase {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return createInitialDb();
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    return hydrateStoreDb(JSON.parse(raw) as Partial<StoreDatabase>);
  } catch {
    return createInitialDb();
  }
}

let storeDb: StoreDatabase = loadStoreDbFromDisk();
let lastCloudSyncAt = 0;
let lastBlobStateUrl = '';
let lastBlobSeq = 0;
const CLOUD_PUBLIC_CACHE_MS = 3000;

async function listSortedBlobStates(token: string): Promise<ParsedBlobStateMeta[]> {
  const prefix = getBlobStatePrefix(token);
  const { blobs } = await list({ prefix, limit: 50, token });
  const parsed: ParsedBlobStateMeta[] = [];
  for (const b of blobs) {
    const meta = parseBlobStateEntry(b);
    if (meta) parsed.push(meta);
  }
  return sortBlobStateEntriesDesc(parsed);
}

async function ensureStoreLoaded(forceFresh = false): Promise<StoreDatabase> {
  const blobToken = getBlobToken();
  if (blobToken) {
    const now = Date.now();
    if (!forceFresh && lastCloudSyncAt > 0 && now - lastCloudSyncAt < CLOUD_PUBLIC_CACHE_MS) {
      return storeDb;
    }

    try {
      const sorted = await listSortedBlobStates(blobToken);
      const newest = sorted[0];
      if (!newest) {
        lastCloudSyncAt = Date.now();
        return storeDb;
      }
      if (newest.seq > lastBlobSeq) {
        lastBlobSeq = newest.seq;
      }
      if (newest.url === lastBlobStateUrl) {
        lastCloudSyncAt = Date.now();
        return storeDb;
      }

      const res = await fetch(newest.url, { cache: 'no-store' });
      if (res.ok) {
        const encryptedPayload = await res.text();
        const decryptedJson = decryptBlobState(encryptedPayload, blobToken);
        if (decryptedJson) {
          storeDb = hydrateStoreDb(JSON.parse(decryptedJson) as Partial<StoreDatabase>);
          lastBlobStateUrl = newest.url;
          lastCloudSyncAt = Date.now();
        }
      }
    } catch (err) {
      const authFailed = handleBlobError(err, blobToken, 'store read');
      if (!authFailed) {
        return storeDb;
      }
      // Fall through seamlessly to Redis / local disk when Blob token is rejected
    }

    if (getBlobToken()) {
      return storeDb;
    }
  }

  const redis = getRedisCredentials();
  if (!redis) {
    return storeDb;
  }

  const now = Date.now();
  if (!forceFresh && lastCloudSyncAt > 0 && now - lastCloudSyncAt < CLOUD_PUBLIC_CACHE_MS) {
    return storeDb;
  }

  try {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(REDIS_STORE_KEY)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${redis.token}`,
      },
      cache: 'no-store',
    });

    if (res.ok) {
      const data = (await res.json()) as { result?: string | null };
      if (typeof data.result === 'string' && data.result.trim()) {
        storeDb = hydrateStoreDb(JSON.parse(data.result) as Partial<StoreDatabase>);
      }
      lastCloudSyncAt = Date.now();
    }
  } catch (err) {
    console.error('Upstash Redis read fallback to memory:', err);
  }

  return storeDb;
}

const sseStoreClients = new Set<Response>();
const MAX_SSE_CLIENTS = 500;

function setNoCacheHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function buildPublicStorefrontPayload() {
  return {
    version: storeDb.storeVersion || 1,
    products: storeDb.products,
    settings: storeDb.settings,
    adConfig: storeDb.adConfig,
    reviews: storeDb.reviews,
    storageMode: getStorageMode(),
  };
}

function broadcastStorefrontUpdate(): void {
  if (sseStoreClients.size === 0) return;
  const frame = `event: store_updated\ndata: ${JSON.stringify(buildPublicStorefrontPayload())}\n\n`;
  for (const client of sseStoreClients) {
    try {
      client.write(frame);
    } catch {
      sseStoreClients.delete(client);
    }
  }
}

async function readLatestStoreVersion(): Promise<number> {
  const blobToken = getBlobToken();
  if (blobToken) {
    try {
      const sorted = await listSortedBlobStates(blobToken);
      const newest = sorted[0];
      if (newest && newest.storeVersion > 0) {
        return newest.storeVersion;
      }
    } catch (err) {
      handleBlobError(err, blobToken, 'version check');
    }
    if (getBlobToken()) {
      return storeDb.storeVersion || 1;
    }
  }

  const redis = getRedisCredentials();
  if (!redis) {
    return storeDb.storeVersion || 1;
  }
  try {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(REDIS_VERSION_KEY)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${redis.token}`,
      },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { result?: string | number | null };
      const parsed = Number(data.result);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to in-memory version
  }
  await ensureStoreLoaded(true);
  return storeDb.storeVersion || 1;
}

async function persistStoreDb(bumpStoreVersion = false): Promise<void> {
  if (!storeDb.sessionSecret || storeDb.sessionSecret.length < 32) {
    storeDb.sessionSecret = crypto.randomBytes(32).toString('hex');
  }
  if (bumpStoreVersion) {
    storeDb.storeVersion = Math.max(Date.now(), (storeDb.storeVersion || 0) + 1);
  }

  const serialized = JSON.stringify(storeDb);
  const blobToken = getBlobToken();
  const redis = getRedisCredentials();

  if (blobToken) {
    try {
      const seq = Math.max(Date.now(), lastBlobSeq + 1);
      lastBlobSeq = seq;
      const prefix = getBlobStatePrefix(blobToken);
      const pathname = `${prefix}db-${seq}-v${storeDb.storeVersion || 1}-${crypto
        .randomBytes(4)
        .toString('hex')}.enc`;
      const encrypted = encryptBlobState(serialized, blobToken);
      const blob = await put(pathname, encrypted, {
        access: 'public',
        addRandomSuffix: false,
        contentType: 'text/plain; charset=utf-8',
        cacheControlMaxAge: 60,
        token: blobToken,
      });
      lastBlobStateUrl = blob.url;
      lastCloudSyncAt = Date.now();

      // Prune older encrypted state snapshots, keeping newest 2 so concurrent readers never 404
      try {
        const sorted = await listSortedBlobStates(blobToken);
        const staleUrls = sorted.slice(2).map((entry) => entry.url);
        if (staleUrls.length > 0) {
          await del(staleUrls, { token: blobToken });
        }
      } catch {
        // Non-fatal cleanup error
      }
    } catch (err) {
      handleBlobError(err, blobToken, 'store write');
    }
  }
  if (!getBlobToken() && redis) {
    try {
      const res = await fetch(redis.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', REDIS_STORE_KEY, serialized]),
      });
      if (res.ok) {
        lastCloudSyncAt = Date.now();
        if (bumpStoreVersion) {
          // Write version AFTER store data so every domain/instance reads committed state
          await fetch(redis.url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${redis.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(['SET', REDIS_VERSION_KEY, String(storeDb.storeVersion)]),
          }).catch(() => {});
        }
      } else {
        console.error('Upstash Redis write failed with status:', res.status);
      }
    } catch (err) {
      console.error('Failed to persist VYNOIR store to Upstash Redis:', err);
    }
  }

  // Also persist locally when writable (standard Node / Cloud Run / warm container)
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tempFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(storeDb, null, 2), 'utf-8');
    fs.renameSync(tempFile, STORE_FILE);
  } catch (err) {
    if (!blobToken && !redis) {
      console.error('Failed to persist VYNOIR store database to disk:', err);
    }
  }

  if (bumpStoreVersion) {
    broadcastStorefrontUpdate();
  }
}

export function getStoreAdConfig(): AdConfigRecord {
  return storeDb.adConfig;
}

// Get current date key in Pakistan Standard Time (YYYY-MM-DD)
function getPktDateKey(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    if (/^\d{4}-\d{2}-\d{2}$/.test(parts)) return parts;
  } catch {
    // Fallback below
  }
  return new Date().toISOString().slice(0, 10);
}

function pruneOldDailyStats(dailyStats: Record<string, DailyAnalyticsStat>): void {
  const keys = Object.keys(dailyStats).sort();
  if (keys.length <= 30) return;
  const toDelete = keys.slice(0, keys.length - 30);
  for (const k of toDelete) {
    delete dailyStats[k];
  }
}

function ensureTodayBucket(analytics: AnalyticsSummary): DailyAnalyticsStat {
  const dateKey = getPktDateKey();
  if (!analytics.dailyStats[dateKey]) {
    analytics.dailyStats[dateKey] = {
      date: dateKey,
      visits: 0,
      pageViews: 0,
      clicks: 0,
      whatsapp: 0,
      orders: 0,
    };
    pruneOldDailyStats(analytics.dailyStats);
  }
  return analytics.dailyStats[dateKey];
}

// =========================================================================
// PERMANENT UPLOADED PRODUCT IMAGE STORE (Disk + Dedicated Upstash Redis Key)
// Stores each uploaded image independently under `vynoir:img:<id>` so product
// photos stay permanently across reloads & devices without bloating store JSON.
// =========================================================================

interface StoredImageRecord {
  mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  data: string; // pure base64 payload
}

const IMAGE_ID_REGEX = /^[a-zA-Z0-9_-]{6,80}$/;
const uploadedImageCache = new Map<string, StoredImageRecord>();
const MAX_CACHED_IMAGES = 60;

function cacheUploadedImage(id: string, record: StoredImageRecord): void {
  if (uploadedImageCache.size >= MAX_CACHED_IMAGES) {
    const oldestKey = uploadedImageCache.keys().next().value;
    if (oldestKey) uploadedImageCache.delete(oldestKey);
  }
  uploadedImageCache.set(id, record);
}

function resolveConfinedImagePath(id: string): string | null {
  if (!IMAGE_ID_REGEX.test(id)) return null;
  const resolved = path.resolve(IMAGES_DIR, `${id}.json`);
  if (!resolved.startsWith(IMAGES_DIR + path.sep)) return null;
  return resolved;
}

function normalizeImageMime(
  rawExt: string
): 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | null {
  const lower = rawExt.toLowerCase();
  if (lower === 'png') return 'image/png';
  if (lower === 'jpg' || lower === 'jpeg') return 'image/jpeg';
  if (lower === 'webp') return 'image/webp';
  if (lower === 'gif') return 'image/gif';
  return null;
}

function extensionForImageMime(
  mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'
): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  return 'jpg';
}

function sanitizeProductBlobPath(
  productId: string,
  fileName: string,
  mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'
): string {
  const safeId =
    productId
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64) || 'new';
  const ext = extensionForImageMime(mime);
  const baseRaw = path.basename(fileName || `photo.${ext}`);
  const stem = baseRaw
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  const safeFileName = `${stem || 'photo'}.${ext}`;
  return `products/${safeId}-${Date.now()}-${safeFileName}`;
}

async function persistUploadedDataUrl(
  imageValue: string,
  options?: { productId?: string; fileName?: string; maxBytes?: number }
): Promise<string> {
  const trimmed = imageValue.trim();
  const match = trimmed.match(
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i
  );
  if (!match) return trimmed;

  const mime = normalizeImageMime(match[1]);
  const base64Data = match[2];
  if (!mime || !base64Data) return trimmed;

  const maxBytes = options?.maxBytes ?? 3 * 1024 * 1024;
  const rawBuffer = Buffer.from(base64Data, 'base64');
  if (rawBuffer.length === 0 || rawBuffer.length > maxBytes) {
    throw new Error(
      `Uploaded image exceeds maximum size (${Math.round(maxBytes / (1024 * 1024))} MB).`
    );
  }

  // Priority 1: Upload directly to Vercel Blob Storage (permanent https://...blob.vercel-storage.com/... URL)
  const blobToken = getBlobToken();
  if (blobToken) {
    const pathname = sanitizeProductBlobPath(
      options?.productId || 'new',
      options?.fileName || `photo.${extensionForImageMime(mime)}`,
      mime
    );
    try {
      const blob = await put(pathname, rawBuffer, {
        access: 'public',
        addRandomSuffix: false,
        contentType: mime,
        token: blobToken,
      });
      return blob.url;
    } catch (err) {
      const authFailed = handleBlobError(err, blobToken, 'image upload');
      if (!authFailed) {
        throw err;
      }
      // Fall through cleanly to Redis / local disk fallback
    }
  }

  if (rawBuffer.length > 650_000) {
    throw new Error('Uploaded image exceeds maximum size (650 KB after compression).');
  }

  // On ephemeral Vercel without Blob or Redis, keep the compact optimized data URL embedded
  // directly in the product record so it never 404s on another serverless instance.
  const redis = getRedisCredentials();
  if (!redis && process.env.VERCEL) {
    return trimmed;
  }

  const imgId = `img-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const record: StoredImageRecord = { mime, data: base64Data };
  cacheUploadedImage(imgId, record);

  const serialized = JSON.stringify(record);
  let savedToRedis = false;
  if (redis) {
    try {
      const res = await fetch(redis.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', `${REDIS_IMAGE_PREFIX}${imgId}`, serialized]),
      });
      if (res.ok) {
        savedToRedis = true;
      } else {
        console.error('Upstash Redis image write failed with status:', res.status);
      }
    } catch (err) {
      console.error('Failed to persist uploaded image to Upstash Redis:', err);
    }
  }

  let savedToDisk = false;
  const diskPath = resolveConfinedImagePath(imgId);
  if (diskPath) {
    try {
      if (!fs.existsSync(IMAGES_DIR)) {
        fs.mkdirSync(IMAGES_DIR, { recursive: true });
      }
      const tmp = `${diskPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, serialized, 'utf-8');
      fs.renameSync(tmp, diskPath);
      savedToDisk = true;
    } catch (err) {
      if (!redis) {
        console.error('Failed to persist uploaded image to disk:', err);
      }
    }
  }

  if (redis && !savedToRedis) {
    return trimmed;
  }
  if (!redis && !savedToDisk) {
    return trimmed;
  }

  return `/api/images/${imgId}`;
}

async function loadUploadedImage(id: string): Promise<StoredImageRecord | null> {
  if (!IMAGE_ID_REGEX.test(id)) return null;

  const cached = uploadedImageCache.get(id);
  if (cached) return cached;

  const diskPath = resolveConfinedImagePath(id);
  if (diskPath) {
    try {
      if (fs.existsSync(diskPath)) {
        const parsed = JSON.parse(fs.readFileSync(diskPath, 'utf-8')) as Partial<StoredImageRecord>;
        if (parsed.mime && typeof parsed.data === 'string' && parsed.data.length > 0) {
          const rec: StoredImageRecord = { mime: parsed.mime, data: parsed.data };
          cacheUploadedImage(id, rec);
          return rec;
        }
      }
    } catch {
      // Fallback to Redis below
    }
  }

  const redis = getRedisCredentials();
  if (redis) {
    try {
      const res = await fetch(
        `${redis.url}/get/${encodeURIComponent(`${REDIS_IMAGE_PREFIX}${id}`)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${redis.token}` },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const payload = (await res.json()) as { result?: string | null };
        if (typeof payload.result === 'string' && payload.result.trim()) {
          const parsed = JSON.parse(payload.result) as Partial<StoredImageRecord>;
          if (parsed.mime && typeof parsed.data === 'string' && parsed.data.length > 0) {
            const rec: StoredImageRecord = { mime: parsed.mime, data: parsed.data };
            cacheUploadedImage(id, rec);
            return rec;
          }
        }
      }
    } catch {
      // Ignore transient lookup error
    }
  }

  return null;
}

// Validation helpers
function isSafeImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 900_000) return false;
  if (trimmed.startsWith('/assets/')) return true;
  if (/^\/api\/images\/[a-zA-Z0-9_-]{6,80}$/.test(trimmed)) return true;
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

export function injectAdScriptsIntoHtml(html: string, cfg: AdConfigRecord): string {
  const headInjection = buildHeadInjection(cfg);
  if (!headInjection) return html;
  return html.replace('</head>', `${headInjection}  </head>`);
}

export function isAssetOrApiPath(pathname: string): boolean {
  if (pathname.startsWith('/api/')) return true;
  return /\.(js|mjs|cjs|ts|tsx|css|map|json|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|xml|txt)$/i.test(
    pathname
  );
}

// Express Auth Middlewares (async-safe, always loads fresh state from Redis)
async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await ensureStoreLoaded(true);

    const header = req.headers.authorization || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    const bearerToken = match ? match[1].trim() : '';
    const cookieToken = !bearerToken ? parseCookieValue(req, ADMIN_SESSION_COOKIE) : '';

    if (!bearerToken && !cookieToken) {
      res.status(401).json({ error: 'Authentication required. Please sign in with your Admin Key.' });
      return;
    }

    if (!bearerToken && cookieToken && !verifyCookieCsrf(req)) {
      res.status(403).json({ error: 'Cross-site request blocked. Please reload and try again.' });
      return;
    }

    const activeToken = bearerToken || cookieToken;
    const payload = verifySignedToken(activeToken);
    if (!payload) {
      if (cookieToken) {
        clearAdminSessionCookie(req, res);
      }
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    // Live check: if Sub-Admin was revoked or set Inactive by Main Admin, block immediately
    if (payload.role === 'sub') {
      const activeSub = storeDb.subAdmins.find((sa) => sa.id === payload.subAdminId);
      if (!activeSub) {
        if (cookieToken) clearAdminSessionCookie(req, res);
        res.status(401).json({ error: 'Your Sub-Admin access has been revoked.' });
        return;
      }
      if (activeSub.active === false) {
        if (cookieToken) clearAdminSessionCookie(req, res);
        res.status(401).json({ error: 'Your Sub-Admin account is currently inactive.' });
        return;
      }
      payload.permissions = normalizeSubAdminPermissions(activeSub.permissions);
    }

    req.adminSession = payload;
    next();
  } catch (err) {
    next(err);
  }
}

function requireMainAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  void requireAdmin(req, res, (err?: unknown) => {
    if (err) {
      next(err);
      return;
    }
    if (req.adminSession?.role !== 'main') {
      res.status(403).json({ error: 'Only the Super Admin can perform this action.' });
      return;
    }
    next();
  });
}

function requireAdminPermission(
  permission: keyof SubAdminPermissionsRecord
): (req: AuthenticatedRequest, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    void requireAdmin(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      if (req.adminSession?.role === 'main') {
        next();
        return;
      }
      if (req.adminSession?.permissions?.[permission]) {
        next();
        return;
      }
      res.status(403).json({
        error: `Permission denied: your Sub-Admin role does not include "${permission}".`,
      });
    });
  };
}

async function requireCustomer(
  req: CustomerAuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await ensureStoreLoaded(true);

    const header = req.headers.authorization || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    const bearerToken = match ? match[1].trim() : '';
    const cookieToken = !bearerToken ? parseCookieValue(req, CUSTOMER_SESSION_COOKIE) : '';

    if (!bearerToken && !cookieToken) {
      res.status(401).json({ error: 'Please sign in to your VYNOIR account first.' });
      return;
    }

    if (!bearerToken && cookieToken && !verifyCookieCsrf(req)) {
      res.status(403).json({ error: 'Cross-site request blocked. Please reload and try again.' });
      return;
    }

    const payload = verifyCustomerToken(bearerToken || cookieToken);
    if (!payload) {
      if (cookieToken) {
        clearCustomerSessionCookie(req, res);
      }
      res.status(401).json({ error: 'Your session expired. Please sign in again.' });
      return;
    }

    const exists = storeDb.customers.find((c) => c.id === payload.customerId);
    if (!exists) {
      if (cookieToken) {
        clearCustomerSessionCookie(req, res);
      }
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }

    req.customerSession = payload;
    next();
  } catch (err) {
    next(err);
  }
}

export function createVynoirApiApp(modeLabel?: string): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  // =========================================================================
  // PUBLIC STOREFRONT & VERIFICATION ROUTES
  // =========================================================================

  // Permanent Uploaded Product Image Endpoint (Immutable Cache, Safe MIME Only)
  app.get('/api/images/:id', async (req, res) => {
    const id = String(req.params.id || '').trim();
    const record = await loadUploadedImage(id);
    if (!record) {
      res.status(404).send('Image not found');
      return;
    }
    const buf = Buffer.from(record.data, 'base64');
    res.setHeader('Content-Type', record.mime);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  });

  app.get('/api/health', async (_req, res) => {
    await ensureStoreLoaded(false);
    res.status(200).json({
      ok: true,
      mode: modeLabel || (process.env.VERCEL ? 'vercel' : process.env.NODE_ENV || 'production'),
      storageMode: getStorageMode(),
    });
  });

  // Live Storefront State (Always fresh from shared storage, zero CDN caching — NO PII/secrets!)
  app.get('/api/store', async (_req, res) => {
    await ensureStoreLoaded(true);
    setNoCacheHeaders(res);
    res.json(buildPublicStorefrontPayload());
  });

  // Ultra-lightweight storefront version check (~30 bytes) for instant multi-domain/serverless sync
  app.get('/api/store/version', async (_req, res) => {
    const version = await readLatestStoreVersion();
    setNoCacheHeaders(res);
    res.json({
      version,
      storageMode: getStorageMode(),
    });
  });

  // Real-time Server-Sent Events (SSE) stream for immediate storefront updates across all clients
  app.get('/api/store/stream', async (req, res) => {
    await ensureStoreLoaded(true);
    setNoCacheHeaders(res);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const initPayload = {
      ...buildPublicStorefrontPayload(),
      serverless: Boolean(process.env.VERCEL),
    };
    res.write(`event: store_init\ndata: ${JSON.stringify(initPayload)}\n\n`);

    // On Vercel serverless functions, return cleanly after init so clients seamlessly use fast version sync
    if (process.env.VERCEL || sseStoreClients.size >= MAX_SSE_CLIENTS) {
      res.end();
      return;
    }

    sseStoreClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseStoreClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseStoreClients.delete(res);
    });
  });

  // Public Storefront Visit & Click Analytics Collector (Rate-Limited & Privacy-Safe)
  app.post('/api/analytics/event', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`analytics:${ip}`, 150, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawType = typeof body.type === 'string' ? body.type.trim() : '';
    const validTypes: AnalyticsEventType[] = [
      'visit',
      'page_view',
      'product_click',
      'add_to_cart',
      'whatsapp_click',
      'checkout_click',
      'category_click',
    ];
    if (!validTypes.includes(rawType as AnalyticsEventType)) {
      res.status(400).json({ ok: false, error: 'Invalid event type.' });
      return;
    }
    const eventType = rawType as AnalyticsEventType;

    const rawDevice = typeof body.device === 'string' ? body.device.trim().toLowerCase() : 'desktop';
    const device: 'mobile' | 'desktop' | 'tablet' =
      rawDevice === 'mobile' || rawDevice === 'tablet' ? rawDevice : 'desktop';

    const source =
      typeof body.source === 'string' && body.source.trim()
        ? body.source.trim().replace(/[^a-zA-Z0-9._\-\s]/g, '').slice(0, 40) || 'Direct'
        : 'Direct';

    const label =
      typeof body.label === 'string' ? body.label.trim().slice(0, 100) : eventType;
    const productId =
      typeof body.productId === 'string' ? body.productId.trim().slice(0, 80) : '';
    const productName =
      typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';

    await ensureStoreLoaded(true);
    const analytics = storeDb.analytics;
    const today = ensureTodayBucket(analytics);

    if (eventType === 'visit') {
      analytics.totalVisits += 1;
      analytics.totalPageViews += 1;
      today.visits += 1;
      today.pageViews += 1;
      analytics.deviceCounts[device] = (analytics.deviceCounts[device] || 0) + 1;
      analytics.sourceCounts[source] = (analytics.sourceCounts[source] || 0) + 1;
    } else if (eventType === 'page_view') {
      analytics.totalPageViews += 1;
      today.pageViews += 1;
    } else {
      analytics.totalClicks += 1;
      today.clicks += 1;

      if (eventType === 'product_click') {
        analytics.productClicks += 1;
        if (productId && productName) {
          const existing = analytics.topProducts[productId] || {
            productId,
            productName,
            clicks: 0,
            addToCart: 0,
          };
          existing.productName = productName;
          existing.clicks += 1;
          analytics.topProducts[productId] = existing;
        }
      } else if (eventType === 'add_to_cart') {
        analytics.addToCartClicks += 1;
        if (productId && productName) {
          const existing = analytics.topProducts[productId] || {
            productId,
            productName,
            clicks: 0,
            addToCart: 0,
          };
          existing.productName = productName;
          existing.addToCart += 1;
          analytics.topProducts[productId] = existing;
        }
      } else if (eventType === 'whatsapp_click') {
        analytics.whatsappClicks += 1;
        today.whatsapp += 1;
      } else if (eventType === 'checkout_click') {
        analytics.checkoutClicks += 1;
        today.orders += 1;
      }
    }

    const nowIso = new Date().toISOString();
    analytics.lastUpdatedAt = nowIso;
    analytics.recentEvents = [
      {
        id: `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: eventType,
        label: productName || label || eventType,
        device,
        source,
        timestamp: nowIso,
      },
      ...analytics.recentEvents,
    ].slice(0, 40);

    await persistStoreDb();
    res.status(200).json({ ok: true });
  });

  // Public Customer Order Lead Logging (Saved securely on server; readable ONLY by Main Admin)
  app.post('/api/orders', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`order:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many requests.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const orderRef =
      typeof body.orderRef === 'string' && body.orderRef.trim()
        ? body.orderRef.trim().slice(0, 32)
        : `VYN-${Math.floor(1000 + Math.random() * 9000)}`;
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 100) : '';
    const customerPhone =
      typeof body.customerPhone === 'string' ? body.customerPhone.trim().slice(0, 40) : '';
    const customerAddress =
      typeof body.customerAddress === 'string' ? body.customerAddress.trim().slice(0, 300) : '';
    const paymentMethod: 'cod' | 'bank' = body.paymentMethod === 'bank' ? 'bank' : 'cod';
    const itemsSummary =
      typeof body.itemsSummary === 'string' ? body.itemsSummary.trim().slice(0, 500) : '';
    const itemCount = Math.max(1, Math.min(99, Math.round(Number(body.itemCount) || 1)));
    const totalPKR = Math.max(0, Math.min(10_000_000, Math.round(Number(body.totalPKR) || 0)));

    if (!itemsSummary) {
      res.status(400).json({ ok: false, error: 'Order items are required.' });
      return;
    }

    await ensureStoreLoaded(true);

    // If customer is signed in, attach their verified customerId & email to the order
    let linkedCustomerId: string | undefined;
    let linkedCustomerEmail: string | undefined;
    const authHeader = req.headers.authorization || '';
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const orderBearerToken = bearerMatch ? bearerMatch[1].trim() : '';
    const orderCookieToken =
      !orderBearerToken && verifyCookieCsrf(req)
        ? parseCookieValue(req, CUSTOMER_SESSION_COOKIE)
        : '';
    const orderCustomerToken = orderBearerToken || orderCookieToken;
    if (orderCustomerToken) {
      const cSession = verifyCustomerToken(orderCustomerToken);
      if (cSession) {
        linkedCustomerId = cSession.customerId;
        linkedCustomerEmail = cSession.email;
        const linkedCustomer = storeDb.customers.find((c) => c.id === cSession.customerId);
        if (linkedCustomer) {
          if (!linkedCustomer.phone && customerPhone) linkedCustomer.phone = customerPhone;
          if (!linkedCustomer.address && customerAddress) linkedCustomer.address = customerAddress;
        }
      }
    }

    const record: CustomerOrderRecord = {
      id: `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      orderRef,
      customerId: linkedCustomerId,
      customerEmail: linkedCustomerEmail,
      customerName: customerName || 'WhatsApp Customer',
      customerPhone: customerPhone || 'Shared on WhatsApp',
      customerAddress: customerAddress || 'Shared on WhatsApp',
      paymentMethod,
      itemsSummary,
      itemCount,
      totalPKR,
      createdAt: new Date().toISOString(),
    };

    storeDb.customerOrders = [record, ...storeDb.customerOrders].slice(0, 200);
    const today = ensureTodayBucket(storeDb.analytics);
    storeDb.analytics.checkoutClicks += 1;
    storeDb.analytics.totalClicks += 1;
    today.clicks += 1;
    today.orders += 1;
    storeDb.analytics.lastUpdatedAt = record.createdAt;

    await persistStoreDb();
    res.status(201).json({ ok: true, orderId: record.id, order: record });
  });

  // =========================================================================
  // CUSTOMER ACCOUNT AUTH (EMAIL/PASSWORD + GOOGLE) & PRIVATE 1-ON-1 CHAT
  // =========================================================================

  app.post('/api/customer/register', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`cust_auth:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    await ensureStoreLoaded(true);

    if (storeDb.customers.some((c) => c.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please Sign In.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const created: CustomerRecord = {
      id: `cust-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      name,
      email,
      phone,
      address: '',
      provider: 'email',
      passwordHash: hashSecret(password),
      createdAt: nowIso,
      lastLoginAt: nowIso,
      loginCount: 1,
      lastDevice: detectRequestDevice(req),
    };

    storeDb.customers = [created, ...storeDb.customers].slice(0, 2000);
    await persistStoreDb();

    const token = createCustomerToken({
      customerId: created.id,
      email: created.email,
      name: created.name,
    });

    setCustomerSessionCookie(req, res, token);
    res.status(201).json({
      token,
      profile: toPublicCustomerProfile(created),
    });
  });

  app.post('/api/customer/login', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`cust_auth:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 10 minutes.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }

    await ensureStoreLoaded(true);

    const existing = storeDb.customers.find((c) => c.email.toLowerCase() === email);
    if (!existing || !existing.passwordHash || !verifyHashedSecret(password, existing.passwordHash)) {
      if (existing && existing.provider === 'google' && !existing.passwordHash) {
        res.status(401).json({
          error: 'This email is registered with Google Sign-In. Please continue with Google.',
        });
        return;
      }
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    existing.lastLoginAt = new Date().toISOString();
    existing.loginCount = Math.max(0, Number(existing.loginCount) || 0) + 1;
    existing.lastDevice = detectRequestDevice(req);
    await persistStoreDb();

    const token = createCustomerToken({
      customerId: existing.id,
      email: existing.email,
      name: existing.name,
    });

    setCustomerSessionCookie(req, res, token);
    res.json({
      token,
      profile: toPublicCustomerProfile(existing),
    });
  });

  app.post('/api/customer/auth/google', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`cust_auth:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Missing Google sign-in token.' });
      return;
    }

    const verified = await verifyFirebaseIdTokenWithGoogle(idToken);
    if (!verified) {
      res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.' });
      return;
    }

    await ensureStoreLoaded(true);

    const nowIso = new Date().toISOString();
    const device = detectRequestDevice(req);
    let customer = storeDb.customers.find(
      (c) => c.email.toLowerCase() === verified.email || c.googleUid === verified.uid
    );

    if (!customer) {
      customer = {
        id: `cust-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
        name: verified.name,
        email: verified.email,
        phone: '',
        address: '',
        photoUrl: verified.photoUrl,
        provider: 'google',
        googleUid: verified.uid,
        createdAt: nowIso,
        lastLoginAt: nowIso,
        loginCount: 1,
        lastDevice: device,
      };
      storeDb.customers = [customer, ...storeDb.customers].slice(0, 2000);
    } else {
      customer.googleUid = verified.uid;
      if (verified.photoUrl) customer.photoUrl = verified.photoUrl;
      if (!customer.name && verified.name) customer.name = verified.name;
      customer.lastLoginAt = nowIso;
      customer.loginCount = Math.max(0, Number(customer.loginCount) || 0) + 1;
      customer.lastDevice = device;
    }

    await persistStoreDb();

    const token = createCustomerToken({
      customerId: customer.id,
      email: customer.email,
      name: customer.name,
    });

    setCustomerSessionCookie(req, res, token);
    res.json({
      token,
      profile: toPublicCustomerProfile(customer),
    });
  });

  // Silent 30-day customer session restore from HttpOnly cookie (returns HTTP 200 even when signed out)
  app.get('/api/customer/session', async (req, res) => {
    await ensureStoreLoaded(true);
    setNoCacheHeaders(res);

    const cookieToken = parseCookieValue(req, CUSTOMER_SESSION_COOKIE);
    if (!cookieToken) {
      res.json({ authenticated: false, profile: null });
      return;
    }

    const payload = verifyCustomerToken(cookieToken);
    if (!payload) {
      clearCustomerSessionCookie(req, res);
      res.json({ authenticated: false, profile: null });
      return;
    }

    const customer = storeDb.customers.find((c) => c.id === payload.customerId);
    if (!customer) {
      clearCustomerSessionCookie(req, res);
      res.json({ authenticated: false, profile: null });
      return;
    }

    const myOrders = storeDb.customerOrders.filter(
      (o) =>
        o.customerId === customer.id ||
        (o.customerEmail && o.customerEmail.toLowerCase() === customer.email.toLowerCase())
    );
    const thread = storeDb.chatThreads[customer.id];

    res.json({
      authenticated: true,
      token: cookieToken,
      profile: toPublicCustomerProfile(customer),
      orders: myOrders,
      unreadMessages: thread?.unreadByCustomer || 0,
    });
  });

  app.get('/api/customer/me', requireCustomer, (req: CustomerAuthenticatedRequest, res) => {
    const cId = req.customerSession!.customerId;
    const customer = storeDb.customers.find((c) => c.id === cId);
    if (!customer) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const myOrders = storeDb.customerOrders.filter(
      (o) =>
        o.customerId === customer.id ||
        (o.customerEmail && o.customerEmail.toLowerCase() === customer.email.toLowerCase())
    );
    const thread = storeDb.chatThreads[customer.id];
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      profile: toPublicCustomerProfile(customer),
      orders: myOrders,
      unreadMessages: thread?.unreadByCustomer || 0,
    });
  });

  app.put('/api/customer/profile', requireCustomer, async (req: CustomerAuthenticatedRequest, res) => {
    const cId = req.customerSession!.customerId;
    const customer = storeDb.customers.find((c) => c.id === cId);
    if (!customer) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : customer.name;
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : customer.phone;
    const address =
      typeof body.address === 'string' ? body.address.trim().slice(0, 300) : customer.address;

    if (name.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }

    customer.name = name;
    customer.phone = phone;
    customer.address = address;
    if (storeDb.chatThreads[cId]) {
      storeDb.chatThreads[cId].customerName = name;
    }
    await persistStoreDb();
    res.json({ profile: toPublicCustomerProfile(customer) });
  });

  app.post('/api/customer/logout', async (req, res) => {
    await ensureStoreLoaded(false);
    const header = req.headers.authorization || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    const bearerToken = match ? match[1].trim() : '';
    const cookieToken = parseCookieValue(req, CUSTOMER_SESSION_COOKIE);

    if (!bearerToken && cookieToken && !verifyCookieCsrf(req)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }

    const tokenToRevoke = bearerToken || cookieToken;
    if (tokenToRevoke) {
      const payload = verifyCustomerToken(tokenToRevoke);
      if (payload) {
        revokedTokens.set(payload.jti, payload.exp);
      }
    }
    clearCustomerSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Strictly Private 1-on-1 Chat: Customer can ONLY read/write their OWN thread!
  app.get('/api/customer/messages', requireCustomer, async (req: CustomerAuthenticatedRequest, res) => {
    const cId = req.customerSession!.customerId;
    const thread = storeDb.chatThreads[cId];
    if (thread && thread.unreadByCustomer > 0) {
      thread.unreadByCustomer = 0;
      await persistStoreDb();
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      messages: thread?.messages || [],
    });
  });

  app.post('/api/customer/messages', requireCustomer, async (req: CustomerAuthenticatedRequest, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`cust_msg:${ip}`, 40, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Please wait a moment before sending another message.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1000) : '';
    if (!text) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const cId = req.customerSession!.customerId;
    const customer = storeDb.customers.find((c) => c.id === cId);
    if (!customer) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const newMsg: ChatMessageRecord = {
      id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      sender: 'customer',
      senderName: customer.name,
      text,
      createdAt: nowIso,
    };

    const existing = storeDb.chatThreads[cId] || {
      customerId: cId,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhotoUrl: customer.photoUrl,
      messages: [],
      unreadByAdmin: 0,
      unreadByCustomer: 0,
      updatedAt: nowIso,
    };

    existing.customerName = customer.name;
    existing.customerEmail = customer.email;
    existing.customerPhotoUrl = customer.photoUrl;
    existing.messages = [...existing.messages, newMsg].slice(-200);
    existing.unreadByAdmin += 1;
    existing.unreadByCustomer = 0;
    existing.updatedAt = nowIso;
    storeDb.chatThreads[cId] = existing;

    await persistStoreDb();
    res.status(201).json({ message: newMsg, messages: existing.messages });
  });

  // Public Customer Review Submission (No Google Account Needed)
  app.post('/api/reviews', async (req, res) => {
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

    await ensureStoreLoaded(true);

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
    await persistStoreDb(true);
    res.status(201).json({ review: newReview, version: storeDb.storeVersion });
  });

  // Dynamic ads.txt route for Google AdSense & Adsterra domain verification
  app.get('/ads.txt', async (_req, res) => {
    await ensureStoreLoaded(true);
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
  app.get('/api/ads-status', async (_req, res) => {
    await ensureStoreLoaded(false);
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
  // ADMIN AUTHENTICATION:
  //   1. MAIN ADMIN: ADMIN KEY ONLY (process.env.ADMIN_KEY or salted scrypt hash)
  //   2. SUB-ADMIN: USERNAME + SALTED SCRYPT HASHED PASSWORD
  // =========================================================================

  app.get('/api/admin/status', async (_req, res) => {
    await ensureStoreLoaded(true);
    const storageMode = getStorageMode();
    const configured = isAdminKeyConfigured();
    setNoCacheHeaders(res);
    res.json({
      mainAdminAuthMode: 'key',
      adminKeyConfigured: configured,
      canClaimKey: !configured,
      adminKeyManagedByEnv: Boolean(getEnvAdminKey()),
      storageMode,
    });
  });

  const buildAdminBootstrapPayload = (
    role: 'main' | 'sub',
    permissions?: SubAdminPermissionsRecord
  ) => {
    const isMain = role === 'main';
    const canReadAnalytics =
      isMain || Boolean(permissions?.viewAnalytics) || Boolean(permissions?.viewOrders);
    const canReadMessages = isMain || Boolean(permissions?.viewMessages);

    const threads = canReadMessages
      ? Object.values(storeDb.chatThreads).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
    const totalUnread = threads.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0);

    return {
      subAdmins: isMain ? storeDb.subAdmins.map(toSafeSubAdmin) : [],
      analyticsData: canReadAnalytics
        ? {
            analytics:
              isMain || permissions?.viewAnalytics ? storeDb.analytics : createEmptyAnalytics(),
            customerOrders: isMain || permissions?.viewOrders ? storeDb.customerOrders : [],
            storageMode: getStorageMode(),
            envKeyConfigured: Boolean(getEnvAdminKey()),
          }
        : null,
      threads,
      totalUnread,
      customersData: isMain ? buildAdminCustomerList() : null,
    };
  };

  // Single-request Admin Dashboard refresh endpoint (avoids spawning multiple serverless instances)
  app.get('/api/admin/bootstrap', requireAdmin, (req: AuthenticatedRequest, res) => {
    const s = req.adminSession!;
    setNoCacheHeaders(res);
    res.json(buildAdminBootstrapPayload(s.role, s.permissions));
  });

  // Silent session restore from HttpOnly cookie (returns HTTP 200 even when logged out — zero noisy 401s)
  app.get('/api/admin/session', async (req, res) => {
    await ensureStoreLoaded(true);
    setNoCacheHeaders(res);

    const cookieToken = parseCookieValue(req, ADMIN_SESSION_COOKIE);
    if (!cookieToken) {
      res.json({ authenticated: false, session: null });
      return;
    }

    const payload = verifySignedToken(cookieToken);
    if (!payload) {
      clearAdminSessionCookie(req, res);
      res.json({ authenticated: false, session: null });
      return;
    }

    if (payload.role === 'sub') {
      const activeSub = storeDb.subAdmins.find((sa) => sa.id === payload.subAdminId);
      if (!activeSub || activeSub.active === false) {
        clearAdminSessionCookie(req, res);
        res.json({ authenticated: false, session: null });
        return;
      }
      payload.permissions = normalizeSubAdminPermissions(activeSub.permissions);
    }

    res.json({
      authenticated: true,
      token: cookieToken,
      session: {
        role: payload.role,
        username: payload.username,
        label: payload.label,
        subAdminId: payload.subAdminId,
        permissions: payload.permissions,
        loggedInAt: new Date(payload.iat).toISOString(),
      },
      bootstrap: buildAdminBootstrapPayload(payload.role, payload.permissions),
    });
  });

  // One-time Main Admin Key setup (locks itself immediately once claimed or whenever ADMIN_KEY env is set)
  app.post('/api/admin/claim-key', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin_claim:${ip}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 10 minutes.' });
      return;
    }

    await ensureStoreLoaded(true);
    if (isAdminKeyConfigured()) {
      res.status(409).json({
        error: 'Main Admin Key pehle se set hai. Sirf apni Admin Key se login karein.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const adminKey = typeof body.adminKey === 'string' ? body.adminKey.trim() : '';
    if (adminKey.length < 4 || adminKey.length > 128) {
      res.status(400).json({ error: 'Admin Key kam az kam 4 characters ka hona chahiye.' });
      return;
    }

    storeDb.adminKeyHash = hashSecret(adminKey);
    await persistStoreDb();

    const token = createSignedToken({
      role: 'main',
      username: 'Main Admin',
      label: 'Main Admin',
    });
    setAdminSessionCookie(req, res, token);

    res.status(201).json({
      token,
      session: {
        role: 'main',
        username: 'Main Admin',
        label: 'Main Admin',
        loggedInAt: new Date().toISOString(),
      },
      bootstrap: buildAdminBootstrapPayload('main'),
    });
  });

  // Main Admin Login via Admin Key ONLY
  app.post('/api/admin/login', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin_key_login:${ip}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 10 minutes.' });
      return;
    }

    await ensureStoreLoaded(true);

    if (!isAdminKeyConfigured()) {
      res.status(400).json({
        error: 'Admin Key abhi set nahi hui. Pehle apni Admin Key set karein.',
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

    if (!verifyMainAdminKey(adminKey)) {
      res.status(401).json({ error: 'Admin Key ghalat hai. Dobara check karein.' });
      return;
    }

    const token = createSignedToken({
      role: 'main',
      username: 'Main Admin',
      label: 'Main Admin',
    });
    setAdminSessionCookie(req, res, token);

    res.json({
      token,
      session: {
        role: 'main',
        username: 'Main Admin',
        label: 'Main Admin',
        loggedInAt: new Date().toISOString(),
      },
      bootstrap: buildAdminBootstrapPayload('main'),
    });
  });

  // Main Admin ONLY: Change Admin Key (when not overridden by server ADMIN_KEY env var)
  app.post('/api/admin/change-key', requireMainAdmin, async (req, res) => {
    if (getEnvAdminKey()) {
      res.status(400).json({
        error:
          'Admin Key is managed by the server ADMIN_KEY environment variable. Update ADMIN_KEY in your hosting settings to change it.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const currentKey = typeof body.currentKey === 'string' ? body.currentKey.trim() : '';
    const newKey = typeof body.newKey === 'string' ? body.newKey.trim() : '';

    if (!currentKey || !verifyMainAdminKey(currentKey)) {
      res.status(401).json({ error: 'Current Admin Key ghalat hai.' });
      return;
    }
    if (newKey.length < 4 || newKey.length > 128) {
      res.status(400).json({ error: 'New Admin Key kam az kam 4 characters ka hona chahiye.' });
      return;
    }

    storeDb.adminKeyHash = hashSecret(newKey);
    await persistStoreDb();
    res.json({ ok: true });
  });

  // Sub-Admin Login with Username + Hashed Password (ZERO Firebase Account Required)
  app.post('/api/admin/login/sub', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 10 minutes.' });
      return;
    }

    await ensureStoreLoaded(true);

    const body = (req.body || {}) as Record<string, unknown>;
    const username =
      typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Please enter both Username and Password.' });
      return;
    }

    const match = storeDb.subAdmins.find(
      (sa) => sa.username.trim().toLowerCase() === username
    );
    if (!match || !verifyHashedSecret(password, match.passwordHash)) {
      res.status(401).json({ error: 'Sub-Admin username ya password ghalat hai.' });
      return;
    }

    if (match.active === false) {
      res.status(403).json({
        error: 'Your Sub-Admin account is currently Inactive. Please contact the Main Admin.',
      });
      return;
    }

    const perms = normalizeSubAdminPermissions(match.permissions);
    const token = createSignedToken({
      role: 'sub',
      username: match.username,
      label: match.label,
      subAdminId: match.id,
      permissions: perms,
    });
    setAdminSessionCookie(req, res, token);

    res.json({
      token,
      session: {
        role: 'sub',
        username: match.username,
        label: match.label,
        subAdminId: match.id,
        permissions: perms,
        loggedInAt: new Date().toISOString(),
      },
      bootstrap: buildAdminBootstrapPayload('sub', perms),
    });
  });

  app.post('/api/admin/logout', requireAdmin, (req: AuthenticatedRequest, res) => {
    if (req.adminSession) {
      revokedTokens.set(req.adminSession.jti, req.adminSession.exp);
    }
    clearAdminSessionCookie(req, res);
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
        permissions: s.permissions,
        loggedInAt: new Date(s.iat).toISOString(),
      },
    });
  });

  // =========================================================================
  // PROTECTED PRODUCT IMAGE UPLOAD & DELETE (VERCEL BLOB STORAGE)
  // Pathname format: products/{productId}-{Date.now()}-{fileName}
  // =========================================================================

  app.post(
    '/api/upload',
    requireAdminPermission('manageProducts'),
    async (req: AuthenticatedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const productId = typeof body.productId === 'string' ? body.productId.trim() : 'new';
      const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : 'photo.webp';

      const match = dataUrl.match(
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i
      );
      if (!match) {
        res.status(400).json({ error: 'Only PNG, JPG, WebP, or GIF images are allowed.' });
        return;
      }

      const mime = normalizeImageMime(match[1]);
      const base64Data = match[2];
      if (!mime || !base64Data) {
        res.status(400).json({ error: 'Unsupported image format.' });
        return;
      }

      const rawBuffer = Buffer.from(base64Data, 'base64');
      if (rawBuffer.length === 0 || rawBuffer.length > 3 * 1024 * 1024) {
        res.status(400).json({ error: 'Image must be smaller than 3 MB.' });
        return;
      }

      const blobToken = getBlobToken();
      const pathname = sanitizeProductBlobPath(productId, fileName, mime);

      if (blobToken) {
        try {
          const blob = await put(pathname, rawBuffer, {
            access: 'public',
            addRandomSuffix: false,
            contentType: mime,
            token: blobToken,
          });
          res.status(201).json({
            url: blob.url,
            pathname: blob.pathname,
            storage: 'blob',
          });
          return;
        } catch (err) {
          const authFailed = handleBlobError(err, blobToken, 'image upload');
          if (!authFailed) {
            res.status(502).json({
              error: 'Image could not be uploaded to Vercel Blob Storage. Please try again.',
            });
            return;
          }
          // Token was rejected — fall through cleanly to local/Redis storage fallback
        }
      }

      // Fallback when BLOB_READ_WRITE_TOKEN is not configured or rejected (e.g. local dev server)
      try {
        const fallbackUrl = await persistUploadedDataUrl(dataUrl, {
          productId,
          fileName,
          maxBytes: 650_000,
        });
        res.status(201).json({
          url: fallbackUrl,
          pathname,
          storage: getStorageMode(),
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Could not store uploaded image.',
        });
      }
    }
  );

  app.delete(
    '/api/upload',
    requireAdminPermission('manageProducts'),
    async (req: AuthenticatedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const imageUrl = typeof body.url === 'string' ? body.url.trim() : '';

      if (!imageUrl) {
        res.status(400).json({ error: 'Missing image URL to delete.' });
        return;
      }

      if (!isDeletableProductBlobUrl(imageUrl)) {
        res.status(400).json({ error: 'Only uploaded product Blob URLs can be deleted.' });
        return;
      }

      const blobToken = getBlobToken();
      if (!blobToken) {
        res.json({ ok: true, deleted: false });
        return;
      }

      try {
        await del(imageUrl, { token: blobToken });
        res.json({ ok: true, deleted: true });
      } catch (err) {
        const authFailed = handleBlobError(err, blobToken, 'image delete');
        if (authFailed) {
          res.json({ ok: true, deleted: false });
          return;
        }
        res.status(502).json({ error: 'Failed to delete image from Vercel Blob Storage.' });
      }
    }
  );

  // =========================================================================
  // PROTECTED PRODUCT ROUTES (SUPER ADMIN OR SUB-ADMIN WITH manageProducts)
  // =========================================================================

  app.post(
    '/api/admin/products',
    requireAdminPermission('manageProducts'),
    async (req: AuthenticatedRequest, res) => {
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

    const newProductId = `vynoir-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    let persistedImageUrl = image;
    try {
      persistedImageUrl = await persistUploadedDataUrl(image, {
        productId: newProductId,
        fileName: 'product.webp',
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Uploaded image could not be saved.',
      });
      return;
    }

    const created: ProductRecord = {
      id: newProductId,
      name,
      price,
      category,
      size,
      image: persistedImageUrl,
      description,
      notes: notes || undefined,
      longevity,
      imageTone: sanitizeImageTone(body.imageTone),
      createdAt: new Date().toISOString(),
    };

    storeDb.products = [created, ...storeDb.products];
    await persistStoreDb(true);
    res.status(201).json({
      product: created,
      products: storeDb.products,
      version: storeDb.storeVersion,
    });
  });

  app.put(
    '/api/admin/products/:id',
    requireAdminPermission('manageProducts'),
    async (req: AuthenticatedRequest, res) => {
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

      let persistedImageUrl = image;
      try {
        persistedImageUrl = await persistUploadedDataUrl(image, {
          productId,
          fileName: 'product.webp',
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Uploaded image could not be saved.',
        });
        return;
      }

      const previousImageUrl = existing.image;
      const updated: ProductRecord = {
        ...existing,
        name,
        price,
        category,
        size,
        image: persistedImageUrl,
        description,
        notes: notes || undefined,
        longevity,
        imageTone: sanitizeImageTone(body.imageTone ?? existing.imageTone),
      };

      storeDb.products[index] = updated;
      await persistStoreDb(true);
      if (previousImageUrl !== persistedImageUrl) {
        await deleteProductBlobIfUnused(previousImageUrl);
      }
      res.json({
        product: updated,
        products: storeDb.products,
        version: storeDb.storeVersion,
      });
    }
  );

  app.post(
    '/api/admin/products/bulk-price',
    requireAdminPermission('manageProducts'),
    async (req: AuthenticatedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const price = Math.round(Number(body.price));
      if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) {
        res.status(400).json({ error: 'Enter a valid positive PKR price.' });
        return;
      }

      storeDb.products = storeDb.products.map((p) => ({ ...p, price }));
      await persistStoreDb(true);
      res.json({ products: storeDb.products, version: storeDb.storeVersion });
    }
  );

  app.delete(
    '/api/admin/products/:id',
    requireAdminPermission('manageProducts'),
    async (req: AuthenticatedRequest, res) => {
      const productId = String(req.params.id || '').trim();
      const target = storeDb.products.find((p) => p.id === productId);
      if (!target) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      storeDb.products = storeDb.products.filter((p) => p.id !== productId);
      await persistStoreDb(true);
      await deleteProductBlobIfUnused(target.image);
      res.json({ products: storeDb.products, version: storeDb.storeVersion });
    }
  );

  // =========================================================================
  // ANALYTICS, ORDERS, MESSAGES & SUPER ADMIN ONLY ROUTES
  // =========================================================================

  app.get('/api/admin/analytics', requireAdmin, (req: AuthenticatedRequest, res) => {
    const isMain = req.adminSession?.role === 'main';
    const perms = req.adminSession?.permissions;
    if (!isMain && !perms?.viewAnalytics && !perms?.viewOrders) {
      res.status(403).json({ error: 'Permission denied for analytics and orders.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      analytics: isMain || perms?.viewAnalytics ? storeDb.analytics : createEmptyAnalytics(),
      customerOrders: isMain || perms?.viewOrders ? storeDb.customerOrders : [],
      storageMode: getStorageMode(),
      envKeyConfigured: Boolean(getEnvAdminKey()),
    });
  });

  // Super Admin ONLY: Registered & Logged-in Customer Directory (Never exposes password hashes!)
  app.get('/api/admin/customers', requireMainAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildAdminCustomerList());
  });

  app.delete('/api/admin/customers/:id', requireMainAdmin, async (req, res) => {
    const customerId = String(req.params.id || '').trim();
    const before = storeDb.customers.length;
    storeDb.customers = storeDb.customers.filter((c) => c.id !== customerId);
    if (storeDb.customers.length === before) {
      res.status(404).json({ error: 'Customer account not found.' });
      return;
    }
    await persistStoreDb();
    res.json(buildAdminCustomerList());
  });

  // Private Customer Messages Inbox (Super Admin OR Sub-Admin with viewMessages)
  app.get(
    '/api/admin/messages',
    requireAdminPermission('viewMessages'),
    (_req: AuthenticatedRequest, res) => {
      const threads = Object.values(storeDb.chatThreads).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
      const totalUnread = threads.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ threads, totalUnread });
    }
  );

  app.post(
    '/api/admin/messages/:customerId/read',
    requireAdminPermission('viewMessages'),
    async (req: AuthenticatedRequest, res) => {
      const customerId = String(req.params.customerId || '').trim();
      const thread = storeDb.chatThreads[customerId];
      if (!thread) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }
      if (thread.unreadByAdmin > 0) {
        thread.unreadByAdmin = 0;
        await persistStoreDb();
      }
      res.json({ thread });
    }
  );

  app.post(
    '/api/admin/messages/:customerId/reply',
    requireAdminPermission('viewMessages'),
    async (req: AuthenticatedRequest, res) => {
      const customerId = String(req.params.customerId || '').trim();
      const thread = storeDb.chatThreads[customerId];
      if (!thread) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1000) : '';
      if (!text) {
        res.status(400).json({ error: 'Reply message cannot be empty.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const reply: ChatMessageRecord = {
        id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        sender: 'admin',
        senderName: 'VYNOIR Admin',
        text,
        createdAt: nowIso,
      };

      thread.messages = [...thread.messages, reply].slice(-200);
      thread.unreadByAdmin = 0;
      thread.unreadByCustomer += 1;
      thread.updatedAt = nowIso;

      await persistStoreDb();
      const threads = Object.values(storeDb.chatThreads).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
      res.status(201).json({ reply, thread, threads });
    }
  );

  app.delete('/api/admin/messages/:customerId', requireMainAdmin, async (req, res) => {
    const customerId = String(req.params.customerId || '').trim();
    if (!storeDb.chatThreads[customerId]) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    delete storeDb.chatThreads[customerId];
    await persistStoreDb();
    const threads = Object.values(storeDb.chatThreads).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    res.json({ threads });
  });

  app.delete('/api/admin/orders/:id', requireMainAdmin, async (req, res) => {
    const orderId = String(req.params.id || '').trim();
    const before = storeDb.customerOrders.length;
    storeDb.customerOrders = storeDb.customerOrders.filter((o) => o.id !== orderId);
    if (storeDb.customerOrders.length === before) {
      res.status(404).json({ error: 'Order record not found.' });
      return;
    }
    await persistStoreDb();
    res.json({ customerOrders: storeDb.customerOrders });
  });

  app.post('/api/admin/analytics/reset', requireMainAdmin, async (_req, res) => {
    storeDb.analytics = createEmptyAnalytics();
    await persistStoreDb();
    res.json({ analytics: storeDb.analytics });
  });

  app.get('/api/admin/subadmins', requireMainAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ subAdmins: storeDb.subAdmins.map(toSafeSubAdmin) });
  });

  // Super Admin syncs Firestore `subAdmins` hashed documents into backend auth store
  app.post('/api/admin/subadmins/sync', requireMainAdmin, async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const incomingList = Array.isArray(body.subAdmins) ? body.subAdmins : [];
    const hashPattern = /^[a-f0-9]{32}:[a-f0-9]{128}$/;

    const byId = new Map<string, SubAdminRecord>(storeDb.subAdmins.map((sa) => [sa.id, sa]));
    let changed = false;

    for (const item of incomingList.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const raw = item as Record<string, unknown>;
      const id = typeof raw.id === 'string' ? raw.id.trim() : '';
      const username = typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : '';
      const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 80) : username;
      const passwordHash = typeof raw.passwordHash === 'string' ? raw.passwordHash.trim() : '';
      if (!/^[a-zA-Z0-9_-]{3,128}$/.test(id)) continue;
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) continue;
      if (!hashPattern.test(passwordHash)) continue;

      byId.set(id, {
        id,
        username,
        label,
        passwordHash,
        permissions: normalizeSubAdminPermissions(raw.permissions),
        active: raw.active !== false,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      });
      changed = true;
    }

    if (changed) {
      storeDb.subAdmins = Array.from(byId.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      await persistStoreDb();
    }

    res.json({ subAdmins: storeDb.subAdmins.map(toSafeSubAdmin) });
  });

  app.post('/api/admin/subadmins', requireMainAdmin, async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const label =
      typeof body.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 80)
        : rawUsername;
    const permissions = normalizeSubAdminPermissions(body.permissions);
    const active = body.active !== false;

    if (!/^[a-z0-9._-]{3,40}$/.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3–40 characters (letters, numbers, dots, underscores, or hyphens).',
      });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (storeDb.subAdmins.some((sa) => sa.username.toLowerCase() === rawUsername)) {
      res.status(409).json({ error: `Username "${rawUsername}" already exists.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const record: SubAdminRecord = {
      id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username: rawUsername,
      label,
      passwordHash: hashSecret(password),
      permissions,
      active,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    storeDb.subAdmins = [record, ...storeDb.subAdmins];
    await persistStoreDb();

    res.status(201).json({
      subAdmin: toSafeSubAdmin(record),
      passwordHashForFirestore: record.passwordHash,
      subAdmins: storeDb.subAdmins.map(toSafeSubAdmin),
    });
  });

  app.patch('/api/admin/subadmins/:id', requireMainAdmin, async (req, res) => {
    const subId = String(req.params.id || '').trim();
    const existing = storeDb.subAdmins.find((sa) => sa.id === subId);
    if (!existing) {
      res.status(404).json({ error: 'Sub-Admin not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    let updatedPasswordHash: string | undefined;

    if (typeof body.label === 'string' && body.label.trim()) {
      existing.label = body.label.trim().slice(0, 80);
    }
    if (typeof body.active === 'boolean') {
      existing.active = body.active;
    }
    if (body.permissions && typeof body.permissions === 'object') {
      existing.permissions = normalizeSubAdminPermissions(body.permissions);
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
      if (body.newPassword.length < 6 || body.newPassword.length > 100) {
        res.status(400).json({ error: 'New password must be at least 6 characters long.' });
        return;
      }
      updatedPasswordHash = hashSecret(body.newPassword);
      existing.passwordHash = updatedPasswordHash;
    }

    existing.updatedAt = new Date().toISOString();
    await persistStoreDb();

    res.json({
      subAdmin: toSafeSubAdmin(existing),
      passwordHashForFirestore: updatedPasswordHash,
      subAdmins: storeDb.subAdmins.map(toSafeSubAdmin),
    });
  });

  app.delete('/api/admin/subadmins/:id', requireMainAdmin, async (req, res) => {
    const subId = String(req.params.id || '').trim();
    const before = storeDb.subAdmins.length;
    storeDb.subAdmins = storeDb.subAdmins.filter((sa) => sa.id !== subId);
    if (storeDb.subAdmins.length === before) {
      res.status(404).json({ error: 'Sub-Admin not found.' });
      return;
    }
    await persistStoreDb();
    res.json({ subAdmins: storeDb.subAdmins.map(toSafeSubAdmin) });
  });

  app.put('/api/admin/settings', requireMainAdmin, async (req, res) => {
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

    const hasCityCharges = Array.isArray(body.cityDeliveryCharges);
    const nextCityCharges = hasCityCharges
      ? sanitizeCityDeliveryCharges(body.cityDeliveryCharges)
      : storeDb.settings.cityDeliveryCharges || DEFAULT_CITY_DELIVERY_CHARGES.map((c) => ({ ...c }));

    const rawDefaultCharge = Number(body.defaultDeliveryCharge);
    const nextDefaultCharge =
      body.defaultDeliveryCharge !== undefined &&
      Number.isFinite(rawDefaultCharge) &&
      rawDefaultCharge >= 0 &&
      rawDefaultCharge <= 100_000
        ? Math.round(rawDefaultCharge)
        : storeDb.settings.defaultDeliveryCharge ?? 250;

    const rawFreeThreshold = Number(body.freeDeliveryThreshold);
    const nextFreeThreshold =
      body.freeDeliveryThreshold !== undefined &&
      Number.isFinite(rawFreeThreshold) &&
      rawFreeThreshold >= 0 &&
      rawFreeThreshold <= 1_000_000
        ? Math.round(rawFreeThreshold)
        : storeDb.settings.freeDeliveryThreshold ?? 10000;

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
      cityDeliveryCharges: nextCityCharges,
      defaultDeliveryCharge: nextDefaultCharge,
      freeDeliveryThreshold: nextFreeThreshold,
    };

    await persistStoreDb(true);
    res.json({ settings: storeDb.settings, version: storeDb.storeVersion });
  });

  app.put('/api/admin/ads', requireMainAdmin, async (req, res) => {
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

    await persistStoreDb(true);
    res.json({ adConfig: storeDb.adConfig, version: storeDb.storeVersion });
  });
  return app;
}

const vercelApiApp = createVynoirApiApp();
export default vercelApiApp;
