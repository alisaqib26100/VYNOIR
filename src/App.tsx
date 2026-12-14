import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { Search, X } from 'lucide-react';
import { AdSlot, GlobalAdScripts } from './components/AdManager';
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
  DEFAULT_AD_CONFIG,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_STORE_SETTINGS,
  extractAdSenseClientId,
  formatPKR,
  loadFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './data/defaults';
import {
  ADMIN_REDIRECT_PENDING_KEY,
  auth,
  deleteSubAdminFromFirestore,
  ensureSuperAdminUidBound,
  fetchAllSubAdminsFromFirestore,
  isMainAdminEmail,
  saveSubAdminToFirestore,
  updateSubAdminInFirestore,
} from './firebase';
import {
  AdConfig,
  AdminAnalyticsPayload,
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
  // Server-Synced Global Storefront State (Same live prices, settings & ads for every visitor)
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [adConfig, setAdConfig] = useState<AdConfig>(DEFAULT_AD_CONFIG);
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

  // Admin Session & Bearer Token (held strictly in JS memory, never in localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  // Live Firebase Auth State for Zero-Flash Super Admin Guard & Instant Auto-Login
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [firebaseUserUid, setFirebaseUserUid] = useState<string | null>(null);
  const [lastAttemptedAdminUid, setLastAttemptedAdminUid] = useState<string | null>(null);
  const [adminLoginExternalError, setAdminLoginExternalError] = useState('');
  const [isAutoVerifyingAdmin, setIsAutoVerifyingAdmin] = useState(false);
  const autoVerifyInFlightRef = useRef<string | null>(null);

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
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(() => isAdminUrlRequested());
  const [adminLoginInitialMode, setAdminLoginInitialMode] = useState<'main' | 'sub'>(() =>
    getRequestedAdminMode()
  );
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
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

  // Fetch global storefront data from server (runs on mount & when tab regains focus)
  const fetchStorefront = useCallback(async () => {
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        products?: Product[];
        settings?: StoreSettings;
        adConfig?: AdConfig;
        reviews?: Review[];
      };

      if (Array.isArray(data.products) && data.products.length > 0) {
        applyLiveProducts(data.products);
      }
      if (data.settings) {
        setSettings({ ...DEFAULT_STORE_SETTINGS, ...data.settings });
      }
      if (data.adConfig) {
        setAdConfig({
          ...DEFAULT_AD_CONFIG,
          ...data.adConfig,
          slots: {
            ...DEFAULT_AD_CONFIG.slots,
            ...(data.adConfig.slots || {}),
          },
        });
      }
      if (Array.isArray(data.reviews)) {
        setServerReviews(data.reviews);
      }
    } catch {
      // Keep current storefront state if offline
    }
  }, [applyLiveProducts]);

  useEffect(() => {
    trackStorefrontVisitOnce();
    void fetchStorefront();
    const handleFocus = () => {
      void fetchStorefront();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchStorefront]);

  // Fast (<2s) Firebase Super Admin token exchange helper
  const exchangeSuperAdminToken = useCallback(
    async (
      firebaseUser: FirebaseUser,
      options: { openDashboardOnSuccess?: boolean; showErrors?: boolean } = {}
    ): Promise<boolean> => {
      const { openDashboardOnSuccess = false, showErrors = false } = options;

      setLastAttemptedAdminUid(firebaseUser.uid);

      // Instant check — never wait or hang for wrong Gmail
      if (!isMainAdminEmail(firebaseUser.email)) {
        if (showErrors) {
          await signOut(auth).catch(() => undefined);
          setAdminLoginExternalError('UID Mismatch — Ye Gmail Super Admin nahi hai');
          setIsAdminLoginOpen(true);
          notify('error', 'UID Mismatch', 'Ye Gmail Super Admin nahi hai');
        }
        return false;
      }

      if (autoVerifyInFlightRef.current === firebaseUser.uid) {
        return false;
      }
      autoVerifyInFlightRef.current = firebaseUser.uid;
      if (openDashboardOnSuccess) {
        setIsAutoVerifyingAdmin(true);
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 1900);

      try {
        const idToken = await firebaseUser.getIdToken();
        const res = await fetch('/api/admin/login/firebase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
          signal: controller.signal,
        });
        const payload = (await res.json().catch(() => ({}))) as {
          token?: string;
          session?: AdminSession;
          error?: string;
        };

        if (!res.ok || !payload.token || !payload.session) {
          if (res.status === 403 && showErrors) {
            await signOut(auth).catch(() => undefined);
            setAdminLoginExternalError('UID Mismatch — Ye Gmail Super Admin nahi hai');
            setIsAdminLoginOpen(true);
            notify('error', 'UID Mismatch', 'Ye Gmail Super Admin nahi hai');
          } else if (showErrors) {
            const msg = payload.error || 'Firebase verification fail ho gayi. Dobara try karein.';
            setAdminLoginExternalError(msg);
            setIsAdminLoginOpen(true);
          }
          return false;
        }

        // Bind exact Firebase UID in Firestore in background (never block dashboard opening!)
        void ensureSuperAdminUidBound(firebaseUser.uid, firebaseUser.email || '').catch(
          () => undefined
        );

        setFirebaseUserUid(firebaseUser.uid);
        setFirebaseAuthReady(true);
        setAdminToken(payload.token);
        setAdminSession(payload.session);
        setAdminLoginExternalError('');
        if (openDashboardOnSuccess) {
          setIsAdminLoginOpen(false);
          setIsAdminDashboardOpen(true);
        }
        return true;
      } catch (err) {
        if (showErrors) {
          const isTimeout = err instanceof DOMException && err.name === 'AbortError';
          const msg = isTimeout
            ? 'Verification timeout (2s). Dobara click karein.'
            : 'Server se connection nahi ho saka. Dobara try karein.';
          setAdminLoginExternalError(msg);
          setIsAdminLoginOpen(true);
        }
        return false;
      } finally {
        window.clearTimeout(timeoutId);
        autoVerifyInFlightRef.current = null;
        if (openDashboardOnSuccess) {
          setIsAutoVerifyingAdmin(false);
        }
      }
    },
    [notify]
  );

  const adminSessionRef = useRef<AdminSession | null>(adminSession);
  const adminTokenRef = useRef<string | null>(adminToken);
  const isAdminLoginOpenRef = useRef<boolean>(isAdminLoginOpen);
  useEffect(() => {
    adminSessionRef.current = adminSession;
    adminTokenRef.current = adminToken;
    isAdminLoginOpenRef.current = isAdminLoginOpen;
  }, [adminSession, adminToken, isAdminLoginOpen]);

  // Handle Mobile Google Redirect Return + Live Firebase Auth Observer
  useEffect(() => {
    let hadPendingRedirect = false;
    try {
      hadPendingRedirect = window.sessionStorage.getItem(ADMIN_REDIRECT_PENDING_KEY) === '1';
      if (hadPendingRedirect) {
        window.sessionStorage.removeItem(ADMIN_REDIRECT_PENDING_KEY);
        setShowIntro(false);
        setIsAdminLoginOpen(true);
      }
    } catch {
      // Ignore storage errors
    }

    // Surface any mobile redirect errors cleanly in debug box (never hang)
    void getRedirectResult(auth).catch((err: unknown) => {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Google redirect login fail ho gaya.';
      setAdminLoginExternalError(msg);
      setIsAutoVerifyingAdmin(false);
      if (hadPendingRedirect) {
        setIsAdminLoginOpen(true);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUserUid(user ? user.uid : null);
      setFirebaseAuthReady(true);

      const wantsAdminNow =
        hadPendingRedirect || isAdminUrlRequested() || isAdminLoginOpenRef.current;

      if (!user) {
        if (hadPendingRedirect) {
          hadPendingRedirect = false;
          setIsAutoVerifyingAdmin(false);
        }
        if (adminSessionRef.current?.role === 'main') {
          setAdminToken(null);
          setAdminSession(null);
          setSubAdmins([]);
          setAnalyticsData(null);
          setAdminChatThreads([]);
          setAdminUnreadMessages(0);
          setAdminCustomersData(null);
          setIsAdminDashboardOpen(false);
        }
        return;
      }

      // User IS logged in via Firebase
      if (isMainAdminEmail(user.email)) {
        const alreadyVerified =
          Boolean(adminTokenRef.current) &&
          adminSessionRef.current?.role === 'main' &&
          adminSessionRef.current.firebaseUid === user.uid;

        if (alreadyVerified) {
          if (wantsAdminNow) {
            hadPendingRedirect = false;
            setIsAdminLoginOpen(false);
            setIsAdminDashboardOpen(true);
          }
          return;
        }

        // Auto-verify immediately — if user wants admin open, open dashboard straight away!
        const shouldOpen = wantsAdminNow;
        hadPendingRedirect = false;
        void exchangeSuperAdminToken(user, {
          openDashboardOnSuccess: shouldOpen,
          showErrors: shouldOpen,
        });
      } else if (wantsAdminNow) {
        // Non-Super-Admin Google account tried to log into Admin -> show UID & instant error!
        hadPendingRedirect = false;
        setLastAttemptedAdminUid(user.uid);
        setIsAutoVerifyingAdmin(false);
        setAdminLoginExternalError('UID Mismatch — Ye Gmail Super Admin nahi hai');
        setIsAdminLoginOpen(true);
        void signOut(auth).catch(() => undefined);
      }
    });

    return () => unsubscribe();
  }, [exchangeSuperAdminToken]);

  useEffect(() => {
    if (!firebaseAuthReady) return;
    if (adminSession?.role === 'main') {
      const liveUid = firebaseUserUid || auth.currentUser?.uid || null;
      const uidMatches = Boolean(liveUid && adminSession.firebaseUid === liveUid);
      if (!uidMatches) {
        setAdminToken(null);
        setAdminSession(null);
        setSubAdmins([]);
        setAnalyticsData(null);
        setAdminChatThreads([]);
        setAdminUnreadMessages(0);
        setAdminCustomersData(null);
        setIsAdminDashboardOpen(false);
      }
    }
  }, [firebaseAuthReady, firebaseUserUid, adminSession]);

  // Listen for direct /admin or #admin URL changes
  useEffect(() => {
    const handleUrlAdminTrigger = () => {
      if (isAdminUrlRequested()) {
        setAdminLoginInitialMode(getRequestedAdminMode());
        setShowIntro(false);
        const liveUid = firebaseUserUid || auth.currentUser?.uid || null;
        const isSuperAdminVerified =
          adminSession?.role === 'main' &&
          firebaseAuthReady &&
          Boolean(liveUid) &&
          adminSession.firebaseUid === liveUid;
        if (adminToken && (adminSession?.role === 'sub' || isSuperAdminVerified)) {
          setIsAdminDashboardOpen(true);
        } else if (auth.currentUser && isMainAdminEmail(auth.currentUser.email)) {
          void exchangeSuperAdminToken(auth.currentUser, {
            openDashboardOnSuccess: true,
            showErrors: true,
          });
        } else {
          setIsAdminLoginOpen(true);
        }
      }
    };

    window.addEventListener('hashchange', handleUrlAdminTrigger);
    window.addEventListener('popstate', handleUrlAdminTrigger);
    return () => {
      window.removeEventListener('hashchange', handleUrlAdminTrigger);
      window.removeEventListener('popstate', handleUrlAdminTrigger);
    };
  }, [adminSession, adminToken, firebaseAuthReady, firebaseUserUid, exchangeSuperAdminToken]);

  // Authenticated Admin API Helper
  const adminFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<{ ok: boolean; data?: T; error?: string }> => {
      if (!adminToken) {
        return { ok: false, error: 'Please sign in to Admin Dashboard first.' };
      }

      try {
        const res = await fetch(url, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
            ...(options.headers || {}),
          },
        });

        const payload = (await res.json().catch(() => ({}))) as T & { error?: string };

        if (res.status === 401) {
          setAdminToken(null);
          setAdminSession(null);
          setSubAdmins([]);
          setIsAdminDashboardOpen(false);
          setIsAdminLoginOpen(true);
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

  // Fetch & sync Firestore `subAdmins` whenever verified Super Admin logs in
  const fetchSubAdmins = useCallback(async () => {
    if (
      adminSession?.role !== 'main' ||
      !adminToken ||
      !adminSession.firebaseUid ||
      firebaseUserUid !== adminSession.firebaseUid
    ) {
      setSubAdmins([]);
      return;
    }

    // Hydrate backend from Firestore `subAdmins` (hashed passwords only) if available
    try {
      const firestoreRecords = await fetchAllSubAdminsFromFirestore(adminSession.firebaseUid);
      if (firestoreRecords.length > 0) {
        const synced = await adminFetch<{ subAdmins: SubAdmin[] }>('/api/admin/subadmins/sync', {
          method: 'POST',
          body: JSON.stringify({ subAdmins: firestoreRecords }),
        });
        if (synced.ok && synced.data?.subAdmins) {
          setSubAdmins(synced.data.subAdmins);
          return;
        }
      }
    } catch {
      // Fallback to server sub-admin list if Firestore is temporarily unreachable
    }

    const result = await adminFetch<{ subAdmins: SubAdmin[] }>('/api/admin/subadmins');
    if (result.ok && result.data?.subAdmins) {
      setSubAdmins(result.data.subAdmins);
    }
  }, [adminSession?.role, adminSession?.firebaseUid, adminToken, firebaseUserUid, adminFetch]);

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

  useEffect(() => {
    void fetchSubAdmins();
    void fetchAdminAnalytics();
    void fetchAdminMessages();
    void fetchAdminCustomers();
  }, [fetchSubAdmins, fetchAdminAnalytics, fetchAdminMessages, fetchAdminCustomers]);

  // Customer Account Data Sync (Orders + Unread Admin Replies)
  const fetchCustomerMe = useCallback(async (tokenOverride?: string) => {
    const activeToken = tokenOverride ?? customerToken;
    if (!activeToken) return;
    try {
      const res = await fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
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

  // Combined Reviews (Live server reviews first, followed by curated initial reviews)
  const reviews = useMemo(() => {
    const serverIds = new Set(serverReviews.map((r) => r.id));
    return [...serverReviews, ...DEFAULT_REVIEWS.filter((r) => !serverIds.has(r.id))];
  }, [serverReviews]);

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
    async (newProductData: Omit<Product, 'id' | 'createdAt'>) => {
      const result = await adminFetch<{ product: Product; products: Product[] }>(
        '/api/admin/products',
        {
          method: 'POST',
          body: JSON.stringify(newProductData),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Failed to add product', result.error || 'Please try again.');
        return;
      }
      applyLiveProducts(result.data.products);
      notify(
        'success',
        'Product published globally',
        `${result.data.product.name} is now live for all visitors.`
      );
    },
    [adminFetch, applyLiveProducts, notify]
  );

  const handleUpdateProduct = useCallback(
    async (updated: Product) => {
      const result = await adminFetch<{ product: Product; products: Product[] }>(
        `/api/admin/products/${encodeURIComponent(updated.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(updated),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Update failed', result.error || 'Could not update product.');
        return;
      }
      applyLiveProducts(result.data.products);
      notify(
        'success',
        'Price & details synced globally',
        `${updated.name} is now ${formatPKR(updated.price)} for all visitors.`
      );
    },
    [adminFetch, applyLiveProducts, notify]
  );

  const handleSetAllProductsPrice = useCallback(
    async (price: number) => {
      const result = await adminFetch<{ products: Product[] }>(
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
      notify(
        'success',
        `All perfumes set to ${formatPKR(price)}`,
        'Every visitor across all devices now sees this exact price.'
      );
    },
    [adminFetch, applyLiveProducts, notify]
  );

  const handleDeleteProduct = useCallback(
    async (productId: string) => {
      const target = products.find((p) => p.id === productId);
      const result = await adminFetch<{ products: Product[] }>(
        `/api/admin/products/${encodeURIComponent(productId)}`,
        { method: 'DELETE' }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Delete failed', result.error || 'Could not delete product.');
        return;
      }
      applyLiveProducts(result.data.products);
      notify(
        'success',
        'Product deleted globally',
        target ? `${target.name} removed for all visitors.` : 'Product removed.'
      );
    },
    [adminFetch, applyLiveProducts, notify, products]
  );

  // Super Admin ONLY: Create, Update & Revoke Sub-Admin Accounts (Firestore `subAdmins` + Hashed Password)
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
        passwordHashForFirestore?: string;
        subAdmins: SubAdmin[];
      }>('/api/admin/subadmins', {
        method: 'POST',
        body: JSON.stringify({ username, password, label, permissions, active }),
      });
      if (!result.ok || !result.data) {
        notify('error', 'Failed to create Sub-Admin', result.error || 'Please try again.');
        return;
      }

      if (result.data.passwordHashForFirestore && adminSession?.firebaseUid) {
        try {
          await saveSubAdminToFirestore(
            {
              id: result.data.subAdmin.id,
              username: result.data.subAdmin.username,
              label: result.data.subAdmin.label,
              passwordHash: result.data.passwordHashForFirestore,
              permissions: result.data.subAdmin.permissions,
              active: result.data.subAdmin.active,
            },
            adminSession.firebaseUid
          );
        } catch {
          notify(
            'info',
            'Saved on server (Firestore sync retry pending)',
            'Sub-Admin can sign in immediately; Firestore will sync on next reload.'
          );
        }
      }

      setSubAdmins(result.data.subAdmins);
      notify(
        'success',
        'Sub-Admin saved to Firestore',
        `@${result.data.subAdmin.username} stored with salted password hash (no Firebase account needed).`
      );
    },
    [adminFetch, adminSession?.firebaseUid, notify]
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
        passwordHashForFirestore?: string;
        subAdmins: SubAdmin[];
      }>(`/api/admin/subadmins/${encodeURIComponent(subAdminId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (!result.ok || !result.data) {
        notify('error', 'Update failed', result.error || 'Could not update Sub-Admin.');
        return;
      }

      try {
        await updateSubAdminInFirestore(subAdminId, {
          label: updates.label,
          active: updates.active,
          permissions: updates.permissions,
          passwordHash: result.data.passwordHashForFirestore,
        });
      } catch {
        // Non-blocking if doc was created prior to Firestore migration
      }

      setSubAdmins(result.data.subAdmins);
      const statusNote =
        typeof updates.active === 'boolean'
          ? updates.active
            ? `@${result.data.subAdmin.username} is now Active.`
            : `@${result.data.subAdmin.username} is now Inactive and blocked immediately.`
          : `Permissions updated for @${result.data.subAdmin.username}.`;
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
      try {
        await deleteSubAdminFromFirestore(subAdminId);
      } catch {
        // Non-blocking cleanup
      }
      setSubAdmins(result.data.subAdmins);
      notify('success', 'Sub-Admin revoked', 'Access removed immediately across all devices.');
    },
    [adminFetch, notify]
  );

  // Main Admin ONLY: Store Contact, WhatsApp & Bank Account Settings
  const handleUpdateSettings = useCallback(
    async (updatedSettings: StoreSettings) => {
      const result = await adminFetch<{ settings: StoreSettings }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(updatedSettings),
      });
      if (!result.ok || !result.data) {
        notify('error', 'Failed to save settings', result.error || 'Please try again.');
        return;
      }
      setSettings(result.data.settings);
      notify(
        'success',
        'WhatsApp & Bank saved globally',
        'All visitors now see your updated WhatsApp and UBL bank details.'
      );
    },
    [adminFetch, notify]
  );

  // Main Admin ONLY: AdSense / Adsterra Monetization Config
  const handleUpdateAdConfig = useCallback(
    async (updatedAdConfig: AdConfig) => {
      const result = await adminFetch<{ adConfig: AdConfig }>('/api/admin/ads', {
        method: 'PUT',
        body: JSON.stringify(updatedAdConfig),
      });
      if (!result.ok || !result.data) {
        notify('error', 'Failed to save ad codes', result.error || 'Please try again.');
        return;
      }
      setAdConfig(result.data.adConfig);
      const detectedClient = extractAdSenseClientId(
        result.data.adConfig.adsenseClientId,
        result.data.adConfig.headCode
      );
      notify(
        'success',
        'Ad codes deployed to server',
        detectedClient
          ? `Server <head> & /ads.txt updated for ${detectedClient}.`
          : 'Your ad configuration is now live.'
      );
    },
    [adminFetch, notify]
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

  // Strict Zero-Flash Admin Panel Gate
  const activeFirebaseUid = firebaseUserUid || auth.currentUser?.uid || null;
  const isVerifiedSuperAdminSession =
    adminSession?.role === 'main' &&
    firebaseAuthReady &&
    Boolean(activeFirebaseUid) &&
    adminSession.firebaseUid === activeFirebaseUid;

  const canRenderAdminDashboard =
    firebaseAuthReady &&
    isAdminDashboardOpen &&
    Boolean(adminToken) &&
    Boolean(adminSession) &&
    (adminSession?.role === 'sub' || isVerifiedSuperAdminSession);

  // Admin Modal Orchestration — If already logged in as Super Admin, open dashboard directly!
  const handleOpenAdmin = () => {
    if (adminToken && (adminSession?.role === 'sub' || isVerifiedSuperAdminSession)) {
      setIsAdminDashboardOpen(true);
      return;
    }
    if (auth.currentUser && isMainAdminEmail(auth.currentUser.email)) {
      void exchangeSuperAdminToken(auth.currentUser, {
        openDashboardOnSuccess: true,
        showErrors: true,
      });
      return;
    }
    setAdminLoginInitialMode('main');
    setIsAdminLoginOpen(true);
  };

  const handleAdminLoginSuccess = (token: string, session: AdminSession) => {
    if (session.role === 'main' && session.firebaseUid) {
      setFirebaseUserUid(session.firebaseUid);
      setFirebaseAuthReady(true);
    }
    setAdminToken(token);
    setAdminSession(session);
    setAdminLoginExternalError('');
    setIsAdminLoginOpen(false);
    setIsAdminDashboardOpen(true);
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
    if (customerToken) {
      await fetch('/api/customer/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
      }).catch(() => undefined);
    }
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
    const wasMainAdmin = adminSession?.role === 'main';
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => undefined);
    }
    if (wasMainAdmin) {
      await signOut(auth).catch(() => undefined);
    }
    setAdminToken(null);
    setAdminSession(null);
    setSubAdmins([]);
    setAnalyticsData(null);
    setAdminChatThreads([]);
    setAdminUnreadMessages(0);
    setAdminCustomersData(null);
    setIsAdminDashboardOpen(false);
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
      {/* Global AdSense / Adsterra / Custom Ad Script Loader */}
      <GlobalAdScripts config={adConfig} />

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

        {/* Ad Slot 1: Below Hero Leaderboard */}
        <AdSlot
          slot={adConfig.slots.topBanner}
          adsEnabled={adConfig.enabled}
          showGuide={adConfig.showSlotGuides}
        />

        {/* 2. Featured Collection Grid with Search & Category Filters */}
        <section id="collection" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs tracking-[0.2em] text-[#C9A45C]">Signature Eau de Parfum</p>
              <h2 className="mt-2 font-serif text-3xl font-medium text-[#F5F1E8] sm:text-4xl lg:text-5xl">
                The VYNOIR Collection
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#9D968B]">
              Select any bottle to explore its olfactory profile, or add directly to your bag for
              seamless Cash on Delivery or UBL Bank Transfer via WhatsApp.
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
                placeholder="Search perfume, oud, amber, musk..."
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
          {filteredProducts.length === 0 ? (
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

        {/* Ad Slot 2: Mid-Page Native / Display Banner */}
        <AdSlot
          slot={adConfig.slots.midCatalog}
          adsEnabled={adConfig.enabled}
          showGuide={adConfig.showSlotGuides}
        />

        {/* 3. Verified Customer Reviews Section */}
        <ReviewsSection
          reviews={reviews}
          products={products}
          onAddReview={handleAddReview}
        />

        {/* 4. Craftsmanship & Olfactory Architecture Section */}
        <CraftsmanshipSection />

        {/* Ad Slot 3: Pre-Footer Display Banner */}
        <AdSlot
          slot={adConfig.slots.beforeFooter}
          adsEnabled={adConfig.enabled}
          showGuide={adConfig.showSlotGuides}
        />
      </main>

      {/* 5. Footer with Legal Policies & Subtle Admin Entry */}
      <Footer
        settings={settings}
        adminSession={adminSession}
        onOpenAdmin={handleOpenAdmin}
        onOpenLegal={(doc) => setActiveLegalDoc(doc)}
      />

      {/* Ad Slot 4: Optional Compact Dismissible Sticky Bottom Banner */}
      <AdSlot
        slot={adConfig.slots.stickyBottom}
        adsEnabled={adConfig.enabled}
        showGuide={adConfig.showSlotGuides}
        compact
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

      {/* Legal Policy & AdSense Disclosure Modal */}
      <LegalModal
        docType={activeLegalDoc}
        settings={settings}
        onClose={() => setActiveLegalDoc(null)}
      />

      {/* Admin Security Gate Modal (Super Admin Firebase Auth + Sub-Admin Username/Password) */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        initialMode={adminLoginInitialMode}
        externalError={adminLoginExternalError}
        loggedInUid={activeFirebaseUid}
        lastAttemptedUid={lastAttemptedAdminUid}
        isAutoVerifying={isAutoVerifyingAdmin}
        onClearExternalError={() => setAdminLoginExternalError('')}
        onClose={() => setIsAdminLoginOpen(false)}
        onLoginSuccess={handleAdminLoginSuccess}
        onNotify={notify}
      />

      {/* Admin Management Dashboard — Zero-Flash Guard: NEVER mounts unless verified */}
      {canRenderAdminDashboard && (
        <AdminDashboard
          isOpen={canRenderAdminDashboard}
          session={adminSession}
          products={products}
          subAdmins={subAdmins}
          settings={settings}
          adConfig={adConfig}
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
          onClose={() => setIsAdminDashboardOpen(false)}
          onLogout={handleAdminLogout}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onSetAllProductsPrice={handleSetAllProductsPrice}
          onDeleteProduct={handleDeleteProduct}
          onCreateSubAdmin={handleCreateSubAdmin}
          onUpdateSubAdmin={handleUpdateSubAdmin}
          onDeleteSubAdmin={handleDeleteSubAdmin}
          onUpdateSettings={handleUpdateSettings}
          onUpdateAdConfig={handleUpdateAdConfig}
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
