export interface Product {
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
  createdAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface SubAdmin {
  id: string;
  email: string;
  label: string;
  addedBy?: string;
  createdAt: string;
}

export interface AdminSession {
  role: 'main' | 'sub';
  username: string;
  email: string;
  uid: string;
  loggedInAt: string;
}

export interface StoreSettings {
  whatsappNumber: string;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  walletName?: string;
  walletNumber?: string;
  instagramHandle: string;
  email: string;
  city: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export interface Review {
  id: string;
  author: string;
  city: string;
  role: string;
  productName: string;
  rating: number;
  comment: string;
  date: string;
  verified: boolean;
  authorUid?: string;
}

export type AdNetwork = 'adsense' | 'adsterra' | 'custom';

export type AdSlotId = 'topBanner' | 'midCatalog' | 'beforeFooter' | 'stickyBottom';

export interface AdSlotConfig {
  id: AdSlotId;
  label: string;
  recommendedSize: string;
  enabled: boolean;
  network: AdNetwork;
  renderMode: 'auto' | 'direct' | 'iframe';
  code: string;
}

export interface AdConfig {
  enabled: boolean;
  showSlotGuides: boolean;
  adsenseClientId: string;
  adsTxt: string;
  headCode: string;
  bodyCode: string;
  slots: Record<AdSlotId, AdSlotConfig>;
}


