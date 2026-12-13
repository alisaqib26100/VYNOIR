import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AdSlot, GlobalAdScripts } from './components/AdManager';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { CartDrawer } from './components/CartDrawer';
import { CraftsmanshipSection } from './components/CraftsmanshipSection';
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
  AdConfig,
  AdminSession,
  CartItem,
  Product,
  Review,
  StoreSettings,
  SubAdmin,
  ToastMessage,
  ToastType,
} from './types';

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

  // Admin Session & Bearer Token (held strictly in JS memory, never in localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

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
    void fetchStorefront();
    const handleFocus = () => {
      void fetchStorefront();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchStorefront]);

  // Listen for direct /admin or #admin URL changes
  useEffect(() => {
    const handleUrlAdminTrigger = () => {
      if (isAdminUrlRequested()) {
        setAdminLoginInitialMode(getRequestedAdminMode());
        setShowIntro(false);
        if (adminSession) {
          setIsAdminDashboardOpen(true);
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
  }, [adminSession]);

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

  // Fetch Sub-Admins list whenever Main Admin logs in
  const fetchSubAdmins = useCallback(async () => {
    if (adminSession?.role !== 'main' || !adminToken) {
      setSubAdmins([]);
      return;
    }
    const result = await adminFetch<{ subAdmins: SubAdmin[] }>('/api/admin/subadmins');
    if (result.ok && result.data?.subAdmins) {
      setSubAdmins(result.data.subAdmins);
    }
  }, [adminSession?.role, adminToken, adminFetch]);

  useEffect(() => {
    void fetchSubAdmins();
  }, [fetchSubAdmins]);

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

  // Main Admin ONLY: Create & Revoke Sub-Admin Accounts (Username + Password)
  const handleCreateSubAdmin = useCallback(
    async (username: string, password: string, label: string) => {
      const result = await adminFetch<{ subAdmin: SubAdmin; subAdmins: SubAdmin[] }>(
        '/api/admin/subadmins',
        {
          method: 'POST',
          body: JSON.stringify({ username, password, label }),
        }
      );
      if (!result.ok || !result.data) {
        notify('error', 'Failed to create Sub-Admin', result.error || 'Please try again.');
        return;
      }
      setSubAdmins(result.data.subAdmins);
      notify(
        'success',
        'Sub-Admin account created',
        `@${result.data.subAdmin.username} can now log in from any phone or laptop.`
      );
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

  // Main Admin ONLY: Change Main Admin Key
  const handleChangeAdminKey = useCallback(
    async (currentKey: string, newKey: string): Promise<boolean> => {
      const result = await adminFetch<{ ok: boolean }>('/api/admin/key', {
        method: 'PUT',
        body: JSON.stringify({ currentKey, newKey }),
      });
      if (!result.ok) {
        notify('error', 'Could not update Admin Key', result.error || 'Please try again.');
        return false;
      }
      notify('success', 'Main Admin Key updated', 'Use your new Admin Key on future logins.');
      return true;
    },
    [adminFetch, notify]
  );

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

  // Admin Modal Orchestration
  const handleOpenAdmin = () => {
    if (adminSession && adminToken) {
      setIsAdminDashboardOpen(true);
    } else {
      setAdminLoginInitialMode('main');
      setIsAdminLoginOpen(true);
    }
  };

  const handleAdminLoginSuccess = (token: string, session: AdminSession) => {
    setAdminToken(token);
    setAdminSession(session);
    setIsAdminLoginOpen(false);
    setIsAdminDashboardOpen(true);
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => undefined);
    }
    setAdminToken(null);
    setAdminSession(null);
    setSubAdmins([]);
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

      {/* Top Navigation Bar */}
      <Navbar cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} />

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
                    onClick={() => setSelectedCategory(category)}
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
                  onSelect={(p) => setSelectedProduct(p)}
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
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onNotify={notify}
      />

      {/* Legal Policy & AdSense Disclosure Modal */}
      <LegalModal
        docType={activeLegalDoc}
        settings={settings}
        onClose={() => setActiveLegalDoc(null)}
      />

      {/* Admin Key & Sub-Admin Username/Password Login Modal */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        initialMode={adminLoginInitialMode}
        onClose={() => setIsAdminLoginOpen(false)}
        onLoginSuccess={handleAdminLoginSuccess}
        onNotify={notify}
      />

      {/* Admin Management Dashboard */}
      <AdminDashboard
        isOpen={isAdminDashboardOpen}
        session={adminSession}
        products={products}
        subAdmins={subAdmins}
        settings={settings}
        adConfig={adConfig}
        onClose={() => setIsAdminDashboardOpen(false)}
        onLogout={handleAdminLogout}
        onAddProduct={handleAddProduct}
        onUpdateProduct={handleUpdateProduct}
        onSetAllProductsPrice={handleSetAllProductsPrice}
        onDeleteProduct={handleDeleteProduct}
        onCreateSubAdmin={handleCreateSubAdmin}
        onDeleteSubAdmin={handleDeleteSubAdmin}
        onUpdateSettings={handleUpdateSettings}
        onUpdateAdConfig={handleUpdateAdConfig}
        onChangeAdminKey={handleChangeAdminKey}
        onNotify={notify}
      />

      {/* Floating Direct WhatsApp Icon Button */}
      <FloatingWhatsAppButton settings={settings} />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
