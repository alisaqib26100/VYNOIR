import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { BottomNavBar, BottomNavTab } from './components/BottomNavBar';
import { CartDrawer } from './components/CartDrawer';
import { CraftsmanshipSection } from './components/CraftsmanshipSection';
import { CustomerChatModal } from './components/CustomerChatModal';
import { CustomerProfileModal } from './components/CustomerProfileModal';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { LandingIntro } from './components/LandingIntro';
import { LegalDocType, LegalModal } from './components/LegalModal';
import { Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ReviewsSection } from './components/ReviewsSection';
import { ToastContainer } from './components/ToastContainer';
import { FloatingWhatsAppButton } from './components/WhatsAppIcon';
import {
  DEFAULT_STORE_SETTINGS,
  formatPKR,
  loadFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './data/defaults';
import {
  AdminAnalyticsPayload,
  AdminBootstrapPayload,
  AdminCustomersPayload,
  AdminSession,
  CartItem,
  ChatThreadSummary,
  CustomerOrderRecord,
  CustomerProfile,
  Product,
  Review,
  StoreSettings,
  SubAdmin,
  SubAdminPermissions,
  ToastMessage,
  ToastType,
} from './types';
import { trackAnalyticsEvent, trackStorefrontVisitOnce } from './utils/analytics';

function createSafeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isAdminUrlRequested(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path === '/admin' ||
    path === '/admin/' ||
    hash === '#admin' ||
    params.get('admin') === '1'
  );
}

function getRequestedAdminMode(): 'main' | 'sub' {
  if (typeof window === 'undefined') return 'main';
  const params = new URLSearchParams(window.location.search);
  return params.get('mode')?.toLowerCase() === 'sub' ? 'sub' : 'main';
}

export default function App() {
  // Server-Synced Global Storefront State (Same live prices & settings for every visitor)
  const [products, setProducts] = useState<Product[]>([]);
  const [storeLoaded, setStoreLoaded] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [serverReviews, setServerReviews] = useState<Review[]>([]);
  const [subAdmins, setSubAdmins] = useState<SubAdmin[]>([]);
  const [analyticsData, setAnalyticsData] = useState<AdminAnalyticsPayload | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Main Admin Private Customer Messages Inbox
  const [adminChatThreads, setAdminChatThreads] = useState<ChatThreadSummary[]>([]);
  const [adminUnreadMessages, setAdminUnreadMessages] = useState(0);
  const [loadingAdminMessages, setLoadingAdminMessages] = useState(false);

  // Main Admin Registered & Logged-In Customers Directory
  const [adminCustomersData, setAdminCustomersData] = useState<AdminCustomersPayload | null>(null);
  const [loadingAdminCustomers, setLoadingAdminCustomers] = useState(false);

  // Clean Admin Auth State (Main Admin Key / Sub-Admin Credentials — held strictly in memory)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(() => isAdminUrlRequested());
  const [adminLoginInitialMode, setAdminLoginInitialMode] = useState<'main' | 'sub'>(() =>
    getRequestedAdminMode()
  );
  const adminTokenRef = useRef<string | null>(null);

  // Customer Account Session & Bearer Token (held strictly in JS memory, never in localStorage/sessionStorage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [customerOrders, setCustomerOrders] = useState<CustomerOrderRecord[]>([]);
  const [unreadCustomerMessages, setUnreadCustomerMessages] = useState(0);

  // Personal Visitor Cart (browser-local, prices auto-synced to live server catalog)
  const [cart, setCart] = useState<CartItem[]>(() =>
    loadFromStorage<CartItem[]>(STORAGE_KEYS.CART, [])
  );

  // Storefront UI State
  const [showIntro, setShowIntro] = useState(() => !isAdminUrlRequested());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profilePromptReason, setProfilePromptReason] = useState<string | null>(null);
  const [returnToChatAfterAuth, setReturnToChatAfterAuth] = useState(false);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist visitor's personal shopping bag locally
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.CART, cart);
  }, [cart]);

  // Toast Notification Helpers
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = createSafeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
      }, 3800);
    },
    []
  );

  // Sync live catalog prices into cart & open product modal
  const applyLiveProducts = useCallback((nextProducts: Product[]) => {
    setProducts(nextProducts);
    const byId = new Map(nextProducts.map((p) => [p.id, p]));
    setCart((prev) =>
      prev
        .map((item) => {
          const latest = byId.get(item.product.id);
          return latest ? { ...item, product: latest } : null;
        })
        .filter((item): item is CartItem => item !== null)
    );
    setSelectedProduct((prev) => (prev ? byId.get(prev.id) ?? null : null));
  }, []);

  const storeVersionRef = useRef<number>(0);

  const notifyOtherTabs = useCallback((version?: number) => {
    if (typeof version === 'number' && version > storeVersionRef.current) {
      storeVersionRef.current = version;
    }
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel('vynoir_store_sync');
      ch.postMessage({ type: 'store_updated', version: storeVersionRef.current });
      ch.close();
    } catch {
      // Ignore if BroadcastChannel is unavailable
    }
  }, []);

  const applyStorePayload = useCallback(
    (data: {
      version?: number;
      products?: Product[];
      settings?: StoreSettings;
      reviews?: Review[];
    }) => {
      if (typeof data.version === 'number' && data.version > 0) {
        storeVersionRef.current = Math.max(storeVersionRef.current, data.version);
      }
      if (Array.isArray(data.products)) {
        applyLiveProducts(data.products);
      }
      if (data.settings) {
        setSettings({ ...DEFAULT_STORE_SETTINGS, ...data.settings });
      }
      if (Array.isArray(data.reviews)) {
        setServerReviews(data.reviews);
      }
    },
    [applyLiveProducts]
  );

  // Fetch global storefront data from server (cache-busted so every domain gets fresh data immediately)
  const fetchStorefront = useCallback(async () => {
    try {
      const res = await fetch(`/api/store?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        version?: number;
        products?: Product[];
        settings?: StoreSettings;
        reviews?: Review[];
      };
      applyStorePayload(data);
      setStoreLoaded(true);
    } catch {
      setStoreLoaded(true);
    }
  }, [applyStorePayload]);

  // Lightweight version check: only pulls full /api/store when Admin actually changed something
  const checkStoreVersionAndSync = useCallback(async () => {
    try {
      const res = await fetch(`/api/store/version?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: number };
      if (typeof data.version === 'number' && data.version !== storeVersionRef.current) {
        await fetchStorefront();
      }
    } catch {
      // Offline or transient error
    }
  }, [fetchStorefront]);

  useEffect(() => {
    trackStorefrontVisitOnce();
    void fetchStorefront();

    let sse: EventSource | null = null;
    let sseOpen = false;
    let sharedCloudStorage = false;
    let sseRetryTimer: number | null = null;
    let disposed = false;

    const connectSse = () => {
      if (disposed || typeof EventSource === 'undefined') return;
      try {
        const source = new EventSource('/api/store/stream');
        sse = source;

        const handlePayloadEvent = (event: MessageEvent) => {
          try {
            const parsed = JSON.parse(event.data) as {
              version?: number;
              products?: Product[];
              settings?: StoreSettings;
              reviews?: Review[];
              storageMode?: string;
              serverless?: boolean;
            };
            applyStorePayload(parsed);
            if (parsed.storageMode === 'blob' || parsed.storageMode === 'redis') {
              sharedCloudStorage = true;
            }
            if (parsed.serverless) {
              // On Vercel serverless, close stream cleanly; fast version sync handles instant updates
              sseOpen = false;
              source.close();
              return;
            }
            sseOpen = true;
          } catch {
            // Ignore malformed SSE payload
          }
        };

        source.addEventListener('store_init', handlePayloadEvent as EventListener);
        source.addEventListener('store_updated', handlePayloadEvent as EventListener);
        source.onerror = () => {
          sseOpen = false;
          source.close();
          if (!disposed && sseRetryTimer === null) {
            sseRetryTimer = window.setTimeout(() => {
              sseRetryTimer = null;
              connectSse();
            }, 8000);
          }
        };
      } catch {
        // Fallback to version sync below
      }
    };

    connectSse();

    // Instant cross-tab sync within the same browser (<10ms)
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('vynoir_store_sync');
        channel.onmessage = () => {
          void fetchStorefront();
        };
      } catch {
        channel = null;
      }
    }

    // Fast cross-domain / cross-device sync (works across vynoir.store, www.vynoir.store, Vercel, mobile)
    const syncTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (sseOpen && !sharedCloudStorage) return;
      void checkStoreVersionAndSync();
    }, 3000);

    const handleImmediateRefresh = () => {
      if (document.visibilityState === 'hidden') return;
      void checkStoreVersionAndSync();
    };

    window.addEventListener('focus', handleImmediateRefresh);
    window.addEventListener('online', handleImmediateRefresh);
    window.addEventListener('pageshow', handleImmediateRefresh);
    document.addEventListener('visibilitychange', handleImmediateRefresh);

    return () => {
      disposed = true;
      window.clearInterval(syncTimer);
      if (sseRetryTimer !== null) window.clearTimeout(sseRetryTimer);
      sse?.close();
      channel?.close();
      window.removeEventListener('focus', handleImmediateRefresh);
      window.removeEventListener('online', handleImmediateRefresh);
      window.removeEventListener('pageshow', handleImmediateRefresh);
      document.removeEventListener('visibilitychange', handleImmediateRefresh);
    };
  }, [applyStorePayload, checkStoreVersionAndSync, fetchStorefront]);

  useEffect(() => {
    adminTokenRef.current = adminToken;
  }, [adminToken]);

  const bootstrapLoadedRef = useRef(false);

  const applyAdminBootstrap = useCallback((bootstrap?: AdminBootstrapPayload | null) => {
    if (!bootstrap) return;
    setSubAdmins(Array.isArray(bootstrap.subAdmins) ? bootstrap.subAdmins : []);
    setAnalyticsData(bootstrap.analyticsData ?? null);
    setAdminChatThreads(Array.isArray(bootstrap.threads) ? bootstrap.threads : []);
    setAdminUnreadMessages(typeof bootstrap.totalUnread === 'number' ? bootstrap.totalUnread : 0);
    setAdminCustomersData(bootstrap.customersData ?? null);
  }, []);

  // Silently restore 30-day HttpOnly Admin/Sub-Admin session on page load so owner doesn't re-enter Admin Key
  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const res = await fetch('/api/admin/session', {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          token?: string;
          session?: AdminSession | null;
          bootstrap?: AdminBootstrapPayload;
        };
        if (active && data.authenticated && data.token && data.session) {
          adminTokenRef.current = data.token;
          if (data.bootstrap) {
            bootstrapLoadedRef.current = true;
            applyAdminBootstrap(data.bootstrap);
          }
          setAdminToken(data.token);
          setAdminSession(data.session);
        }
      } catch {
        // Offline or not logged in
      }
    };
    void restoreSession();
    return () => {
      active = false;
    };
  }, [applyAdminBootstrap]);

  // Silently restore 30-day HttpOnly Customer session on page load so customers stay signed in for 1 month
  useEffect(() => {
    let active = true;
    const restoreCustomerSession = async () => {
      try {
        const res = await fetch('/api/customer/session', {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          token?: string;
          profile?: CustomerProfile | null;
          orders?: CustomerOrderRecord[];
          unreadMessages?: number;
        };
        if (active && data.authenticated && data.token && data.profile) {
          setCustomerToken(data.token);
          setCustomerProfile(data.profile);
          if (Array.isArray(data.orders)) {
            setCustomerOrders(data.orders);
          }
          if (typeof data.unreadMessages === 'number') {
            setUnreadCustomerMessages(data.unreadMessages);
          }
        }
      } catch {
        // Offline or not signed in
      }
    };
    void restoreCustomerSession();
    return () => {
      active = false;
    };
  }, []);

  // Listen for direct /admin or #admin URL changes
  useEffect(() => {
    const handleUrlAdminTrigger = () => {
      if (isAdminUrlRequested()) {
        setAdminLoginInitialMode(getRequestedAdminMode());
        setShowIntro(false);
        setIsAdminOpen(true);
      }
    };

    window.addEventListener('hashchange', handleUrlAdminTrigger);
    window.addEventListener('popstate', handleUrlAdminTrigger);
    return () => {
      window.removeEventListener('hashchange', handleUrlAdminTrigger);
      window.removeEventListener('popstate', handleUrlAdminTrigger);
    };
  }, []);

  // Authenticated Admin API Helper
  const adminFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<{ ok: boolean; data?: T; error?: string }> => {
      const token = adminTokenRef.current || adminToken;
      if (!token) {
        return { ok: false, error: 'Please sign in to Admin Dashboard first.' };
      }

      try {
        const res = await fetch(url, {
          ...options,
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            Authorization: `Bearer ${token}`,
            ...(options.headers as Record<string, string> | undefined),
          },
        });

        const payload = (await res.json().catch(() => ({}))) as T & { error?: string };

        if (res.status === 401) {
          adminTokenRef.current = null;
          setAdminToken(null);
          setAdminSession(null);
          setSubAdmins([]);
          return {
            ok: false,
            error: payload.error || 'Session expired. Please sign in again.',
          };
        }

        if (!res.ok) {
          return { ok: false, error: payload.error || 'Request failed.' };
        }

        return { ok: true, data: payload };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [adminToken]
  );

  const fetchAdminAnalytics = useCallback(async () => {
    const canReadAnalytics =
      adminSession?.role === 'main' ||
      Boolean(adminSession?.permissions?.viewAnalytics) ||
      Boolean(adminSession?.permissions?.viewOrders);
    if (!canReadAnalytics || !adminToken) {
      setAnalyticsData(null);
      return;
    }
    setLoadingAnalytics(true);
    try {
      const result = await adminFetch<AdminAnalyticsPayload>('/api/admin/analytics');
      if (result.ok && result.data) {
        setAnalyticsData(result.data);
      }
    } finally {
      setLoadingAnalytics(false);
    }
  }, [
    adminSession?.role,
    adminSession?.permissions?.viewAnalytics,
    adminSession?.permissions?.viewOrders,
    adminToken,
    adminFetch,
  ]);

  const fetchAdminMessages = useCallback(async () => {
    const canReadMessages =
      adminSession?.role === 'main' || Boolean(adminSession?.permissions?.viewMessages);
    if (!canReadMessages || !adminToken) {
      setAdminChatThreads([]);
      setAdminUnreadMessages(0);
      return;
    }
    setLoadingAdminMessages(true);
    try {
      const result = await adminFetch<{
        threads: ChatThreadSummary[];
        totalUnread: number;
      }>('/api/admin/messages');
      if (result.ok && result.data) {
        setAdminChatThreads(result.data.threads || []);
        setAdminUnreadMessages(result.data.totalUnread || 0);
      }
    } finally {
      setLoadingAdminMessages(false);
    }
  }, [adminSession?.role, adminSession?.permissions?.viewMessages, adminToken, adminFetch]);

  const fetchAdminCustomers = useCallback(async () => {
    if (adminSession?.role !== 'main' || !adminToken) {
      setAdminCustomersData(null);
      return;
    }
    setLoadingAdminCustomers(true);
    try {
      const result = await adminFetch<AdminCustomersPayload>('/api/admin/customers');
      if (result.ok && result.data) {
        setAdminCustomersData(result.data);
      }
    } finally {
      setLoadingAdminCustomers(false);
    }
  }, [adminSession?.role, adminToken, adminFetch]);

  // Single-request dashboard bootstrap fallback (only fires if session exists without bootstrap data)
  useEffect(() => {
    if (!adminToken || !adminSession) {
      bootstrapLoadedRef.current = false;
      return;
    }
    if (bootstrapLoadedRef.current) return;
    bootstrapLoadedRef.current = true;
    void (async () => {
      const result = await adminFetch<AdminBootstrapPayload>('/api/admin/bootstrap');
      if (result.ok && result.data) {
        applyAdminBootstrap(result.data);
      }
    })();
  }, [adminSession, adminToken, adminFetch, applyAdminBootstrap]);

  // Customer Account Data Sync (Orders + Unread Admin Replies)
  const fetchCustomerMe = useCallback(async (tokenOverride?: string) => {
    const activeToken = tokenOverride ?? customerToken;
    if (!activeToken) return;
    try {
      const res = await fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.status === 401) {
        setCustomerToken(null);
        setCustomerProfile(null);
        setCustomerOrders([]);
        setUnreadCustomerMessages(0);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        profile?: CustomerProfile;
        orders?: CustomerOrderRecord[];
        unreadMessages?: number;
      };
      if (data.profile) setCustomerProfile(data.profile);
      if (Array.isArray(data.orders)) setCustomerOrders(data.orders);
      if (typeof data.unreadMessages === 'number') {
        setUnreadCustomerMessages(data.unreadMessages);
      }
    } catch {
      // Non-blocking sync
    }
  }, [customerToken]);

  useEffect(() => {
    if (!customerToken) return;
    void fetchCustomerMe(customerToken);
  }, [customerToken, fetchCustomerMe]);

  // Reviews strictly from live server (real customer reviews + Admin-managed reviews only)
  const reviews = serverReviews;

  // Derived Categories & Filtered Products
  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
    return ['All', ...unique];
  }, [products]);

  useEffect(() => {
    if (selectedCategory !== 'All' && !categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const qText = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!qText) return true;
      return (
        product.name.toLowerCase().includes(qText) ||
        product.category.toLowerCase().includes(qText) ||
        product.description.toLowerCase().includes(qText) ||
        product.size.toLowerCase().includes(qText) ||
        (product.notes ? product.notes.toLowerCase().includes(qText) : false)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  // Cart Actions
  const handleAddToCart = useCallback(
    (product: Product, quantity = 1) => {
      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id
              ? { ...item, product, quantity: item.quantity + quantity }
              : item
          );
        }
        return [...prev, { product, quantity }];
      });
      trackAnalyticsEvent('add_to_cart', {
        label: product.name,
        productId: product.id,
        productName: product.name,
      });
      notify(
        'success',
        'Added to your bag',
        `${quantity} × ${product.name} (${formatPKR(product.price * quantity)})`
      );
    },
    [notify]
  );

  const handleUpdateCartQuantity = useCallback((productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity: nextQty } : item
      )
    );
  }, []);

  const handleRemoveCartItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCart([]);
  }, []);

  // Admin Product CRUD Actions (Main Admin & Sub-Admins)
  const handleAddProduct = useCallback(
    async (newProductData: Omit<Product, 'id' | 'createdAt'>): Promise<boolean> => {
      const result = await adminFetch<{ product: Product; products: Product[]; version?: number }>(
        '/api/admin/products',
        {
          method: 'POST',
          body: JSON.stringify(newProductData),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Failed to add product', result.error || 'Please try again.');
        return false;
      }
      applyLiveProducts(result.data.products);
      notifyOtherTabs(result.data.version);
      notify(
        'success',
        'Product published globally',
        `${result.data.product.name} is now live for all visitors.`
      );
      return true;
    },
    [adminFetch, applyLiveProducts, notify, notifyOtherTabs]
  );

  const handleUpdateProduct = useCallback(
    async (updated: Product): Promise<boolean> => {
      const result = await adminFetch<{ product: Product; products: Product[]; version?: number }>(
        `/api/admin/products/${encodeURIComponent(updated.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(updated),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Update failed', result.error || 'Could not update product.');
        return false;
      }
      applyLiveProducts(result.data.products);
      notifyOtherTabs(result.data.version);
      notify(
        'success',
        'Photo & details saved',
        `${updated.name} is now ${formatPKR(updated.price)} for all visitors.`
      );
      return true;
    },
    [adminFetch, applyLiveProducts, notify, notifyOtherTabs]
  );

  const handleSetAllProductsPrice = useCallback(
    async (price: number) => {
      const result = await adminFetch<{ products: Product[]; version?: number }>(
        '/api/admin/products/bulk-price',
        {
          method: 'POST',
          body: JSON.stringify({ price }),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Bulk price update failed', result.error || 'Please try again.');
        return;
      }
      applyLiveProducts(result.data.products);
      notifyOtherTabs(result.data.version);
      notify(
        'success',
        `All perfumes set to ${formatPKR(price)}`,
        'Every visitor across all devices now sees this exact price.'
      );
    },
    [adminFetch, applyLiveProducts, notify, notifyOtherTabs]
  );

  const handleDeleteProduct = useCallback(
    async (productId: string) => {
      const target = products.find((p) => p.id === productId);
      const result = await adminFetch<{ products: Product[]; version?: number }>(
        `/api/admin/products/${encodeURIComponent(productId)}`,
        { method: 'DELETE' }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Delete failed', result.error || 'Could not delete product.');
        return;
      }
      applyLiveProducts(result.data.products);
      notifyOtherTabs(result.data.version);
      notify(
        'success',
        'Product deleted globally',
        target ? `${target.name} removed for all visitors.` : 'Product removed.'
      );
    },
    [adminFetch, applyLiveProducts, notify, notifyOtherTabs, products]
  );

  // Admin Product Image Upload & Delete via /api/upload (Vercel Blob Storage)
  const handleUploadProductImage = useCallback(
    async (payload: {
      productId: string;
      fileName: string;
      dataUrl: string;
    }): Promise<{ url: string; storage?: string } | null> => {
      const result = await adminFetch<{ url: string; pathname?: string; storage?: string }>(
        '/api/upload',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      if (!result.ok || !result.data?.url) {
        notify('error', 'Image upload failed', result.error || 'Could not upload image.');
        return null;
      }
      return { url: result.data.url, storage: result.data.storage };
    },
    [adminFetch, notify]
  );

  const handleDeleteUploadedImage = useCallback(
    async (url: string): Promise<boolean> => {
      const result = await adminFetch<{ ok: boolean; deleted?: boolean }>('/api/upload', {
        method: 'DELETE',
        body: JSON.stringify({ url }),
      });
      return Boolean(result.ok);
    },
    [adminFetch]
  );

  // Main Admin ONLY: Create, Update & Revoke Sub-Admin Accounts (Salted Hashed Password)
  const handleCreateSubAdmin = useCallback(
    async (
      username: string,
      password: string,
      label: string,
      permissions: SubAdminPermissions,
      active: boolean
    ) => {
      const result = await adminFetch<{
        subAdmin: SubAdmin;
        subAdmins: SubAdmin[];
      }>('/api/admin/subadmins', {
        method: 'POST',
        body: JSON.stringify({ username, password, label, permissions, active }),
      });
      if (!result.ok || !result.data) {
        notify('error', 'Failed to create Sub-Admin', result.error || 'Please try again.');
        return;
      }

      setSubAdmins(result.data.subAdmins);
      notify(
        'success',
        'Sub-Admin created',
        `@${result.data.subAdmin.username} can now sign in with Username & Password.`
      );
    },
    [adminFetch, notify]
  );

  const handleUpdateSubAdmin = useCallback(
    async (
      subAdminId: string,
      updates: {
        active?: boolean;
        permissions?: SubAdminPermissions;
        label?: string;
        newPassword?: string;
      }
    ) => {
      const result = await adminFetch<{
        subAdmin: SubAdmin;
        subAdmins: SubAdmin[];
      }>(`/api/admin/subadmins/${encodeURIComponent(subAdminId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (!result.ok || !result.data) {
        notify('error', 'Update failed', result.error || 'Could not update Sub-Admin.');
        return;
      }

      setSubAdmins(result.data.subAdmins);
      const statusNote =
        typeof updates.active === 'boolean'
          ? updates.active
            ? `@${result.data.subAdmin.username} is now Active.`
            : `@${result.data.subAdmin.username} is now Inactive and blocked immediately.`
          : `Settings updated for @${result.data.subAdmin.username}.`;
      notify('success', 'Sub-Admin updated', statusNote);
    },
    [adminFetch, notify]
  );

  const handleDeleteSubAdmin = useCallback(
    async (subAdminId: string) => {
      const result = await adminFetch<{ subAdmins: SubAdmin[] }>(
        `/api/admin/subadmins/${encodeURIComponent(subAdminId)}`,
        { method: 'DELETE' }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Failed to revoke Sub-Admin', result.error || 'Please try again.');
        return;
      }
      setSubAdmins(result.data.subAdmins);
      notify('success', 'Sub-Admin revoked', 'Access removed immediately.');
    },
    [adminFetch, notify]
  );

  const handleChangeAdminKey = useCallback(
    async (currentKey: string, newKey: string): Promise<boolean> => {
      const result = await adminFetch<{ ok: boolean }>('/api/admin/change-key', {
        method: 'POST',
        body: JSON.stringify({ currentKey, newKey }),
      });
      if (!result.ok) {
        notify('error', 'Could not update Admin Key', result.error || 'Please try again.');
        return false;
      }
      notify('success', 'Main Admin Key updated', 'Your new Admin Key is active immediately.');
      return true;
    },
    [adminFetch, notify]
  );

  // Main Admin ONLY: Store Contact, WhatsApp & Bank Account Settings
  const handleUpdateSettings = useCallback(
    async (updatedSettings: StoreSettings) => {
      const result = await adminFetch<{ settings: StoreSettings; version?: number }>(
        '/api/admin/settings',
        {
          method: 'PUT',
          body: JSON.stringify(updatedSettings),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Failed to save settings', result.error || 'Please try again.');
        return;
      }
      setSettings(result.data.settings);
      notifyOtherTabs(result.data.version);
      notify(
        'success',
        'WhatsApp & Bank saved globally',
        'All visitors now see your updated WhatsApp and UBL bank details.'
      );
    },
    [adminFetch, notify, notifyOtherTabs]
  );

  // Main Admin ONLY: Delete Order Lead & Reset Analytics Counters
  const handleDeleteCustomerOrder = useCallback(
    async (orderId: string) => {
      const result = await adminFetch<{ customerOrders: CustomerOrderRecord[] }>(
        `/api/admin/orders/${encodeURIComponent(orderId)}`,
        { method: 'DELETE' }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Delete failed', result.error || 'Could not remove order record.');
        return;
      }
      setAnalyticsData((prev) =>
        prev ? { ...prev, customerOrders: result.data!.customerOrders } : prev
      );
      notify('success', 'Order removed', 'Customer order entry deleted from dashboard.');
    },
    [adminFetch, notify]
  );

  const handleResetAnalytics = useCallback(async () => {
    const result = await adminFetch<{ analytics: AdminAnalyticsPayload['analytics'] }>(
      '/api/admin/analytics/reset',
      { method: 'POST' }
    );
    if (!result.ok || !result.data) {
      notify('error', 'Reset failed', result.error || 'Could not reset analytics.');
      return;
    }
    setAnalyticsData((prev) => (prev ? { ...prev, analytics: result.data!.analytics } : prev));
    notify('success', 'Analytics reset', 'Visit and click counters have been reset to zero.');
  }, [adminFetch, notify]);

  // Public Customer Review Creation (No Google Login Needed)
  const handleAddReview = useCallback(
    async (newReview: Omit<Review, 'id' | 'date' | 'verified'>) => {
      try {
        const res = await fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newReview),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          review?: Review;
          error?: string;
        };
        if (!res.ok || !payload.review) {
          notify('error', 'Could not publish review', payload.error || 'Please try again.');
          return;
        }
        setServerReviews((prev) => [payload.review!, ...prev]);
        notify('success', 'Thank you for your review', 'Your verified review is now live globally.');
      } catch {
        notify('error', 'Could not publish review', 'Please check your connection and try again.');
      }
    },
    [notify]
  );

  // Main Admin Review Management (Create, Edit, Delete)
  const handleAddAdminReview = useCallback(
    async (newReview: Omit<Review, 'id'>): Promise<boolean> => {
      const result = await adminFetch<{ reviews: Review[]; version?: number }>(
        '/api/admin/reviews',
        {
          method: 'POST',
          body: JSON.stringify(newReview),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Could not add review', result.error || 'Please try again.');
        return false;
      }
      setServerReviews(result.data.reviews);
      notifyOtherTabs(result.data.version);
      notify('success', 'Review published', 'Customer review is now live on your store.');
      return true;
    },
    [adminFetch, notify, notifyOtherTabs]
  );

  const handleUpdateAdminReview = useCallback(
    async (reviewId: string, updated: Omit<Review, 'id'>): Promise<boolean> => {
      const result = await adminFetch<{ reviews: Review[]; version?: number }>(
        `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
        {
          method: 'PUT',
          body: JSON.stringify(updated),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Could not update review', result.error || 'Please try again.');
        return false;
      }
      setServerReviews(result.data.reviews);
      notifyOtherTabs(result.data.version);
      notify('success', 'Review updated', 'Changes saved globally.');
      return true;
    },
    [adminFetch, notify, notifyOtherTabs]
  );

  const handleDeleteAdminReview = useCallback(
    async (reviewId: string): Promise<boolean> => {
      const result = await adminFetch<{ reviews: Review[]; version?: number }>(
        `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
        {
          method: 'DELETE',
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Could not delete review', result.error || 'Please try again.');
        return false;
      }
      setServerReviews(result.data.reviews);
      notifyOtherTabs(result.data.version);
      notify('success', 'Review deleted', 'Review removed from your storefront.');
      return true;
    },
    [adminFetch, notify, notifyOtherTabs]
  );

  // Admin Login Success Handler (Admin is accessed via /admin, #admin, or ?admin=1)
  const handleAdminLoginSuccess = (
    token: string,
    session: AdminSession,
    bootstrap?: AdminBootstrapPayload
  ) => {
    adminTokenRef.current = token;
    if (bootstrap) {
      bootstrapLoadedRef.current = true;
      applyAdminBootstrap(bootstrap);
    }
    setAdminToken(token);
    setAdminSession(session);
    setIsAdminOpen(true);
  };

  // Main Admin ONLY: Customer Messages Inbox Actions
  const handleMarkThreadRead = useCallback(
    async (customerId: string) => {
      const result = await adminFetch<{ thread: ChatThreadSummary }>(
        `/api/admin/messages/${encodeURIComponent(customerId)}/read`,
        { method: 'POST' }
      );
      if (result.ok && result.data?.thread) {
        setAdminChatThreads((prev) => {
          const updated = prev.map((t) =>
            t.customerId === customerId ? result.data!.thread : t
          );
          setAdminUnreadMessages(updated.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0));
          return updated;
        });
      }
    },
    [adminFetch]
  );

  const handleReplyCustomerMessage = useCallback(
    async (customerId: string, text: string): Promise<boolean> => {
      const result = await adminFetch<{ threads: ChatThreadSummary[] }>(
        `/api/admin/messages/${encodeURIComponent(customerId)}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ text }),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Reply failed', result.error || 'Could not send reply.');
        return false;
      }
      const nextThreads = result.data.threads || [];
      setAdminChatThreads(nextThreads);
      setAdminUnreadMessages(nextThreads.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0));
      return true;
    },
    [adminFetch, notify]
  );

  const handleDeleteChatThread = useCallback(
    async (customerId: string) => {
      const result = await adminFetch<{ threads: ChatThreadSummary[] }>(
        `/api/admin/messages/${encodeURIComponent(customerId)}`,
        { method: 'DELETE' }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Delete failed', result.error || 'Could not delete conversation.');
        return;
      }
      const nextThreads = result.data.threads || [];
      setAdminChatThreads(nextThreads);
      setAdminUnreadMessages(nextThreads.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0));
      notify('success', 'Conversation deleted', 'Private chat history removed.');
    },
    [adminFetch, notify]
  );

  const handleDeleteCustomerAccount = useCallback(
    async (customerId: string) => {
      const result = await adminFetch<AdminCustomersPayload>(
        `/api/admin/customers/${encodeURIComponent(customerId)}`,
        { method: 'DELETE' }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Remove failed', result.error || 'Could not remove customer record.');
        return;
      }
      setAdminCustomersData(result.data);
      notify('success', 'Customer removed', 'Customer record deleted from Admin directory.');
    },
    [adminFetch, notify]
  );

  // Customer Account Handlers
  const handleCustomerAuthSuccess = useCallback(
    (token: string, profile: CustomerProfile) => {
      setCustomerToken(token);
      setCustomerProfile(profile);
      setProfilePromptReason(null);
      notify('success', `Welcome, ${profile.name}`, 'Your VYNOIR account is active.');
      void fetchCustomerMe(token);
      if (returnToChatAfterAuth) {
        setReturnToChatAfterAuth(false);
        setIsProfileOpen(false);
        setIsChatOpen(true);
      }
    },
    [fetchCustomerMe, notify, returnToChatAfterAuth]
  );

  const handleCustomerLogout = useCallback(async () => {
    await fetch('/api/customer/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(customerToken ? { Authorization: `Bearer ${customerToken}` } : {}),
      },
    }).catch(() => undefined);
    setCustomerToken(null);
    setCustomerProfile(null);
    setCustomerOrders([]);
    setUnreadCustomerMessages(0);
    setIsChatOpen(false);
    notify('info', 'Signed out', 'You have been signed out of your VYNOIR account.');
  }, [customerToken, notify]);

  const handleCustomerSessionExpired = useCallback(() => {
    setCustomerToken(null);
    setCustomerProfile(null);
    setCustomerOrders([]);
    setUnreadCustomerMessages(0);
    setIsChatOpen(false);
    setProfilePromptReason('Your session expired. Please sign in again to continue chatting.');
    setReturnToChatAfterAuth(true);
    setIsProfileOpen(true);
  }, []);

  const handleCustomerOrderConfirmed = useCallback((order: CustomerOrderRecord) => {
    setCustomerOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
  }, []);

  // Bottom Navigation Bar Actions
  const activeBottomTab: BottomNavTab = isCartOpen
    ? 'cart'
    : isChatOpen
      ? 'messages'
      : isProfileOpen
        ? 'profile'
        : 'home';

  const handleBottomSelectHome = () => {
    setIsCartOpen(false);
    setIsChatOpen(false);
    setIsProfileOpen(false);
    setSelectedProduct(null);
    setActiveLegalDoc(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBottomSelectMessages = () => {
    setIsCartOpen(false);
    setIsProfileOpen(false);
    setIsChatOpen(true);
  };

  const handleBottomSelectCart = () => {
    setIsChatOpen(false);
    setIsProfileOpen(false);
    setIsCartOpen(true);
  };

  const handleBottomSelectProfile = () => {
    setIsCartOpen(false);
    setIsChatOpen(false);
    setProfilePromptReason(null);
    setReturnToChatAfterAuth(false);
    setIsProfileOpen(true);
    if (customerToken) {
      void fetchCustomerMe(customerToken);
    }
  };

  const handleAdminLogout = async () => {
    const activeToken = adminTokenRef.current || adminToken;
    if (activeToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${activeToken}`,
        },
      }).catch(() => undefined);
    }
    adminTokenRef.current = null;
    setAdminToken(null);
    setAdminSession(null);
    setSubAdmins([]);
    setAnalyticsData(null);
    setAdminChatThreads([]);
    setAdminUnreadMessages(0);
    setAdminCustomersData(null);
    setIsAdminOpen(false);
    notify('info', 'Signed out', 'You have been logged out of the Admin Dashboard.');
  };

  const scrollToCollection = () => {
    const el = document.getElementById('collection');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F1E8]">
      {/* Opening Luxury VYNOIR Landing Reveal */}
      {showIntro && <LandingIntro onComplete={handleIntroComplete} />}

      {/* Top Navigation Bar with Left 3-Line Menu Drawer */}
      <Navbar
        cartCount={cartCount}
        unreadMessages={unreadCustomerMessages}
        customerProfile={customerProfile}
        onSelectHome={handleBottomSelectHome}
        onOpenCart={handleBottomSelectCart}
        onOpenMessages={handleBottomSelectMessages}
        onOpenProfile={handleBottomSelectProfile}
        onOpenLegal={(doc) => setActiveLegalDoc(doc)}
      />

      {/* Main Content */}
      <main>
        {/* 1. Hero Section */}
        <Hero
          settings={settings}
          products={products}
          onExploreCollection={scrollToCollection}
        />

        {/* 2. Featured Collection Grid with Search & Category Filters */}
        <section id="collection" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-px w-8 bg-[#C9A45C]" />
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">Signature Eau de Parfum</p>
              </div>
              <h2 className="mt-3 font-serif text-3xl font-medium text-[#F5F1E8] sm:text-4xl lg:text-5xl">
                The VYNOIR Collection
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#9D968B]">
              Select any bottle to explore its fragrance profile, or add directly to your bag for
              seamless Cash on Delivery or{' '}
              {settings.bankName.split('(')[0].trim() || 'Bank'} Transfer via WhatsApp.
            </p>
          </div>

          {/* Search & Interactive Category Filter Toolbar */}
          <div className="mt-10 flex flex-col gap-4 border-y border-[#1D1B17] py-5 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Filter perfumes by category"
              className="flex flex-wrap items-center gap-1.5"
            >
              {categories.map((category) => {
                const isActive = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedCategory(category);
                      trackAnalyticsEvent('category_click', { label: `Category: ${category}` });
                    }}
                    className={`min-h-[38px] px-4 py-1.5 text-xs font-medium tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#C9A45C] text-[#060607]'
                        : 'border border-[#24211B] bg-[#0B0B0E] text-[#CFC8BC] hover:border-[#C9A45C]/60 hover:text-[#F5F1E8]'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D776D]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search perfumes..."
                aria-label="Search perfumes"
                className="min-h-[42px] w-full border border-[#24211B] bg-[#0C0C0F] py-2 pr-9 pl-10 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Product Grid */}
          {!storeLoaded && products.length === 0 ? (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:gap-7 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[420px] animate-pulse border border-[#1E1C17] bg-[#0C0C0F]"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="mt-12 border border-[#1E1C17] bg-[#0C0C0F] px-6 py-16 text-center">
              <h3 className="font-serif text-2xl text-[#F5F1E8]">Collection coming soon</h3>
              <p className="mt-2 text-sm text-[#9D968B]">
                Our signature fragrances are being curated. Check back shortly.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="mt-12 border border-[#1E1C17] bg-[#0C0C0F] px-6 py-16 text-center">
              <h3 className="font-serif text-2xl text-[#F5F1E8]">No matching fragrances found</h3>
              <p className="mt-2 text-sm text-[#9D968B]">
                Try clearing your search term or selecting another fragrance category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-6 border border-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:gap-7 xl:grid-cols-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={(p) => {
                    trackAnalyticsEvent('product_click', {
                      label: p.name,
                      productId: p.id,
                      productName: p.name,
                    });
                    setSelectedProduct(p);
                  }}
                  onAddToCart={(p) => handleAddToCart(p, 1)}
                />
              ))}
            </div>
          )}
        </section>

        {/* 3. Verified Customer Reviews Section */}
        <ReviewsSection
          reviews={reviews}
          products={products}
          onAddReview={handleAddReview}
        />

        {/* 4. Craftsmanship & Olfactory Architecture Section */}
        <CraftsmanshipSection settings={settings} />
      </main>

      {/* 5. Footer with Legal Policies */}
      <Footer
        settings={settings}
        onOpenLegal={(doc) => setActiveLegalDoc(doc)}
      />

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        settings={settings}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        settings={settings}
        customerProfile={customerProfile}
        customerToken={customerToken}
        onOrderConfirmed={handleCustomerOrderConfirmed}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onNotify={notify}
      />

      {/* Private Customer-to-Admin 1-on-1 Chat Modal */}
      <CustomerChatModal
        isOpen={isChatOpen}
        customerProfile={customerProfile}
        customerToken={customerToken}
        onClose={() => setIsChatOpen(false)}
        onRequestSignIn={() => {
          setIsChatOpen(false);
          setReturnToChatAfterAuth(true);
          setProfilePromptReason(
            'Sign in with Google or Email to open your private 1-on-1 chat with VYNOIR Admin.'
          );
          setIsProfileOpen(true);
        }}
        onClearUnread={() => setUnreadCustomerMessages(0)}
        onSessionExpired={handleCustomerSessionExpired}
        onNotify={notify}
      />

      {/* Customer Account Profile, Sign In & Sign Up Modal (Google + Email) */}
      <CustomerProfileModal
        isOpen={isProfileOpen}
        customerProfile={customerProfile}
        customerToken={customerToken}
        orders={customerOrders}
        unreadMessages={unreadCustomerMessages}
        promptReason={profilePromptReason}
        onClose={() => {
          setIsProfileOpen(false);
          setProfilePromptReason(null);
          setReturnToChatAfterAuth(false);
        }}
        onAuthSuccess={handleCustomerAuthSuccess}
        onProfileUpdated={(updated) => setCustomerProfile(updated)}
        onLogout={handleCustomerLogout}
        onOpenChat={() => {
          setIsProfileOpen(false);
          setIsChatOpen(true);
        }}
        onNotify={notify}
      />

      {/* Legal Policy Modal */}
      <LegalModal
        docType={activeLegalDoc}
        settings={settings}
        onClose={() => setActiveLegalDoc(null)}
      />

      {/* Clean Admin Login Gate / Admin Dashboard Router */}
      {isAdminOpen && (!adminSession || !adminToken) && (
        <AdminLoginModal
          initialMode={adminLoginInitialMode}
          onClose={() => setIsAdminOpen(false)}
          onLoginSuccess={handleAdminLoginSuccess}
          onNotify={notify}
        />
      )}

      {isAdminOpen && adminSession && adminToken && (
        <AdminDashboard
          isOpen
          session={adminSession}
          products={products}
          reviews={serverReviews}
          subAdmins={subAdmins}
          settings={settings}
          analyticsData={analyticsData}
          loadingAnalytics={loadingAnalytics}
          onRefreshAnalytics={fetchAdminAnalytics}
          onDeleteCustomerOrder={handleDeleteCustomerOrder}
          onResetAnalytics={handleResetAnalytics}
          chatThreads={adminChatThreads}
          totalUnreadMessages={adminUnreadMessages}
          loadingMessages={loadingAdminMessages}
          onRefreshMessages={fetchAdminMessages}
          onMarkThreadRead={handleMarkThreadRead}
          onReplyCustomerMessage={handleReplyCustomerMessage}
          onDeleteChatThread={handleDeleteChatThread}
          customersData={adminCustomersData}
          loadingCustomers={loadingAdminCustomers}
          onRefreshCustomers={fetchAdminCustomers}
          onDeleteCustomer={handleDeleteCustomerAccount}
          onClose={() => setIsAdminOpen(false)}
          onLogout={handleAdminLogout}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onSetAllProductsPrice={handleSetAllProductsPrice}
          onDeleteProduct={handleDeleteProduct}
          onUploadProductImage={handleUploadProductImage}
          onDeleteUploadedImage={handleDeleteUploadedImage}
          onCreateSubAdmin={handleCreateSubAdmin}
          onUpdateSubAdmin={handleUpdateSubAdmin}
          onDeleteSubAdmin={handleDeleteSubAdmin}
          onUpdateSettings={handleUpdateSettings}
          onAddAdminReview={handleAddAdminReview}
          onUpdateAdminReview={handleUpdateAdminReview}
          onDeleteAdminReview={handleDeleteAdminReview}
          onChangeAdminKey={handleChangeAdminKey}
          onNotify={notify}
        />
      )}

      {/* Fixed Bottom 4-Tab Navigation Bar (Home · Messages · Cart · Profile) */}
      <BottomNavBar
        activeTab={activeBottomTab}
        cartCount={cartCount}
        unreadMessages={unreadCustomerMessages}
        customerProfile={customerProfile}
        onSelectHome={handleBottomSelectHome}
        onSelectMessages={handleBottomSelectMessages}
        onSelectCart={handleBottomSelectCart}
        onSelectProfile={handleBottomSelectProfile}
      />

      {/* Floating Direct WhatsApp Icon Button */}
      <FloatingWhatsAppButton settings={settings} />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
