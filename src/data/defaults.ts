import { AdConfig, Product, Review, StoreSettings } from '../types';

export const VYNOIR_LOGO_PATH =
  '/assets/aistudio/file_00000000ebb0820b9da50255d5ca4bd5_793be1fa.png';

export const VYNOIR_BOTTLE_PATH =
  '/assets/aistudio/IMG-20261107-WA0001_dadc5239.jpg';

export const STORAGE_KEYS = {
  PRODUCTS: 'vynoir_products_v1',
  CART: 'vynoir_cart_v1',
  ADMIN_KEY: 'vynoir_main_admin_key_v1',
  SUB_ADMINS: 'vynoir_sub_admins_v1',
  ADMIN_SESSION: 'vynoir_admin_session_v1',
  SETTINGS: 'vynoir_store_settings_v2',
  REVIEWS: 'vynoir_reviews_v1',
  ADS: 'vynoir_ads_config_v1',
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
  email: 'concierge@vynoir.store',
  city: 'Lahore · Karachi · Islamabad',
  cityDeliveryCharges: DEFAULT_CITY_DELIVERY_CHARGES,
  defaultDeliveryCharge: 250,
  freeDeliveryThreshold: 10000,
};

export const DEFAULT_PRODUCTS: Product[] = [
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

export const DEFAULT_REVIEWS: Review[] = [
  {
    id: 'rev-1',
    author: 'Hamza Tariq',
    city: 'Lahore',
    role: 'Architect, DHA Phase 6',
    productName: 'VYNOIR Oud Royale',
    rating: 5,
    comment:
      'Wore Oud Royale to a winter walima in Lahore and could still smell the smoked saffron and oud on my sherwani the next afternoon. Easily rivals imported niche houses at triple the price.',
    date: 'November 2026',
    verified: true,
  },
  {
    id: 'rev-2',
    author: 'Zainab Farooq',
    city: 'Islamabad',
    role: 'Creative Director, F-7',
    productName: 'VYNOIR Amber Gold',
    rating: 5,
    comment:
      'Rich, warm, and never cloying. Amber Gold settles into this creamy Madagascar vanilla and ambergris trail that lasts a full 12-hour workday. The matte-black keepsake box felt truly luxurious.',
    date: 'November 2026',
    verified: true,
  },
  {
    id: 'rev-3',
    author: 'Bilal Siddiqui',
    city: 'Karachi',
    role: 'Financial Analyst, Clifton',
    productName: 'VYNOIR Fresh Musk',
    rating: 5,
    comment:
      'Most fresh perfumes vanish in Karachi humidity within an hour. Fresh Musk stays crisp on my collar from my morning commute until evening meetings without ever feeling heavy.',
    date: 'October 2026',
    verified: true,
  },
  {
    id: 'rev-4',
    author: 'Saad Mahmood',
    city: 'Rawalpindi',
    role: 'Software Engineer, Bahria Town',
    productName: 'VYNOIR Noir Intense',
    rating: 5,
    comment:
      'Black cardamom and dark leather done with real restraint. Three sprays are plenty for an entire dinner evening, and the Cash on Delivery arrived in 48 hours securely packed.',
    date: 'October 2026',
    verified: true,
  },
  {
    id: 'rev-5',
    author: 'Ayesha Kamran',
    city: 'Lahore',
    role: 'Interior Stylist, Gulberg',
    productName: 'VYNOIR Oud Royale',
    rating: 5,
    comment:
      'Bought Oud Royale as an anniversary gift for my husband and ended up borrowing it myself. The opening is smooth with zero harsh alcohol smell, and the silver-foil packaging needs no gift wrap.',
    date: 'October 2026',
    verified: true,
  },
  {
    id: 'rev-6',
    author: 'Usman Javed',
    city: 'Faisalabad',
    role: 'Textile Exporter',
    productName: 'VYNOIR Noir Intense',
    rating: 4,
    comment:
      'Very classy evening scent with serious projection in the first four hours and a warm tonka dry-down after. Best local luxury perfume brand I have ordered in Pakistan so far.',
    date: 'September 2026',
    verified: true,
  },
  {
    id: 'rev-7',
    author: 'Hina Rashid',
    city: 'Islamabad',
    role: 'Consultant, E-7',
    productName: 'VYNOIR Fresh Musk',
    rating: 5,
    comment:
      'Clean, effortless, and refined. People at the office keep asking what perfume I am wearing. Ordering on WhatsApp was quick and the team confirmed my address within minutes.',
    date: 'September 2026',
    verified: true,
  },
  {
    id: 'rev-8',
    author: 'Danyal Afridi',
    city: 'Peshawar',
    role: 'Physician, Hayatabad',
    productName: 'VYNOIR Amber Gold',
    rating: 5,
    comment:
      'Ordered Amber Gold after a friend recommended VYNOIR. The longevity on fabric easily crosses 14 hours, and the atomizer sprays a super fine, even mist like high-end French bottles.',
    date: 'August 2026',
    verified: true,
  },
];

export const DEFAULT_AD_CONFIG: AdConfig = {
  enabled: true,
  showSlotGuides: false,
  adsenseClientId: '',
  adsTxt: '',
  headCode: '',
  bodyCode: '',
  slots: {
    topBanner: {
      id: 'topBanner',
      label: 'Below Hero Leaderboard',
      recommendedSize: '728×90 / Responsive',
      enabled: true,
      network: 'adsense',
      renderMode: 'auto',
      code: '',
    },
    midCatalog: {
      id: 'midCatalog',
      label: 'Mid-Page Native / Display (Between Collection & Reviews)',
      recommendedSize: 'Responsive / Native / 728×90',
      enabled: true,
      network: 'adsterra',
      renderMode: 'auto',
      code: '',
    },
    beforeFooter: {
      id: 'beforeFooter',
      label: 'Pre-Footer Display Banner',
      recommendedSize: '728×90 / 300×250',
      enabled: true,
      network: 'adsense',
      renderMode: 'auto',
      code: '',
    },
    stickyBottom: {
      id: 'stickyBottom',
      label: 'Compact Sticky Bottom Banner (Dismissible)',
      recommendedSize: '320×50 / 728×90',
      enabled: false,
      network: 'adsterra',
      renderMode: 'auto',
      code: '',
    },
  },
};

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

export function extractAdSenseClientId(clientId: string, headCode: string): string {
  const combined = `${clientId || ''} ${headCode || ''}`;
  const match = combined.match(/(ca-pub-\d{10,20})/i);
  if (match) return match[1];
  const pubOnly = combined.match(/(pub-\d{10,20})/i);
  if (pubOnly) return `ca-${pubOnly[1]}`;
  return clientId.trim();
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
