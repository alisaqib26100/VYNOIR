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

export interface SubAdminPermissions {
  manageProducts: boolean;
  viewOrders: boolean;
  viewMessages: boolean;
  viewAnalytics: boolean;
}

export interface SubAdmin {
  id: string;
  username: string;
  label: string;
  permissions: SubAdminPermissions;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminSession {
  role: 'main' | 'sub';
  username: string;
  label?: string;
  firebaseUid?: string;
  email?: string;
  subAdminId?: string;
  permissions?: SubAdminPermissions;
  loggedInAt: string;
}

export interface CityDeliveryCharge {
  city: string;
  charge: number;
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
  cityDeliveryCharges?: CityDeliveryCharge[];
  defaultDeliveryCharge?: number;
  freeDeliveryThreshold?: number;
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

export type StorageMode = 'blob' | 'redis' | 'file' | 'ephemeral_vercel';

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

export interface RecentAnalyticsEvent {
  id: string;
  type:
    | 'visit'
    | 'page_view'
    | 'product_click'
    | 'add_to_cart'
    | 'whatsapp_click'
    | 'checkout_click'
    | 'category_click';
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
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentMethod: 'cod' | 'bank';
  itemsSummary: string;
  itemCount: number;
  totalPKR: number;
  createdAt: string;
}

export interface AdminAnalyticsPayload {
  analytics: AnalyticsSummary;
  customerOrders: CustomerOrderRecord[];
  storageMode: StorageMode;
  envKeyConfigured: boolean;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  photoUrl?: string;
  provider: 'email' | 'google';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'admin';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface ChatThreadSummary {
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhotoUrl?: string;
  messages: ChatMessage[];
  unreadByAdmin: number;
  unreadByCustomer: number;
  updatedAt: string;
}

export interface AdminCustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  photoUrl?: string;
  provider: 'email' | 'google';
  createdAt: string;
  lastLoginAt: string;
  loginCount: number;
  lastDevice: 'mobile' | 'desktop' | 'tablet';
  orderCount: number;
  totalSpentPKR: number;
  messageCount: number;
}

export interface AdminCustomersPayload {
  customers: AdminCustomerRecord[];
  totalCustomers: number;
  totalLogins: number;
  googleCount: number;
  emailCount: number;
}

export interface AdminBootstrapPayload {
  subAdmins: SubAdmin[];
  analyticsData: AdminAnalyticsPayload | null;
  threads: ChatThreadSummary[];
  totalUnread: number;
  customersData: AdminCustomersPayload | null;
}

