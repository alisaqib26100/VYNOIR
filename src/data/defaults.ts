import vynoirBottleImg from '../assets/images/vynoir-bottle.jpg';
import vynoirLogoImg from '../assets/images/vynoir-logo.png';
import { Product, Review, StoreSettings } from '../types';

export const VYNOIR_LOGO_PATH = vynoirLogoImg;

export const VYNOIR_BOTTLE_PATH = vynoirBottleImg;

export const STORAGE_KEYS = {
  PRODUCTS: 'vynoir_products_v1',
  CART: 'vynoir_cart_v1',
  ADMIN_KEY: 'vynoir_main_admin_key_v1',
  SUB_ADMINS: 'vynoir_sub_admins_v1',
  ADMIN_SESSION: 'vynoir_admin_session_v1',
  SETTINGS: 'vynoir_store_settings_v2',
  REVIEWS: 'vynoir_reviews_v1',
} as const;

export const DEFAULT_CITY_DELIVERY_CHARGES = [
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

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  whatsappNumber: '03027274010',
  bankName: 'UBL (United Bank Limited)',
  bankAccountTitle: 'VYNOIR Perfume',
  bankAccountNumber: '0553390397223',
  walletName: '',
  walletNumber: '',
  instagramHandle: 'vynoir.perfume',
  email: 'info@vynoir.store',
  city: 'Lahore · Karachi · Islamabad',
  cityDeliveryCharges: DEFAULT_CITY_DELIVERY_CHARGES,
  defaultDeliveryCharge: 250,
  freeDeliveryThreshold: 10000,
};

export const DEFAULT_PRODUCTS: Product[] = [];

export const DEFAULT_REVIEWS: Review[] = [];

export function formatPKR(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rs. ${safeAmount.toLocaleString('en-PK')}`;
}

export function toWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('0092')) {
    return digits.slice(2);
  }
  return digits;
}

export function formatPakistanPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('92') && digits.length === 12) {
    const local = `0${digits.slice(2)}`;
    return `${local.slice(0, 4)}-${local.slice(4)}`;
  }
  if (digits.startsWith('03') && digits.length === 11) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return raw;
}

export function toInstagramUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://instagram.com/vynoir.perfume';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleanHandle = trimmed.replace(/^@/, '').replace(/^instagram\.com\//i, '');
  return `https://instagram.com/${cleanHandle}`;
}

export function formatInstagramDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '@vynoir.perfume';
  const cleaned = trimmed
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/^@/, '');
  return `@${cleaned}`;
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    if (parsed === null || parsed === undefined) {
      return fallback;
    }
    if (Array.isArray(fallback) && !Array.isArray(parsed)) {
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or storage restriction errors silently
  }
}
