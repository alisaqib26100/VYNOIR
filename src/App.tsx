import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
  auth,
  db,
  emailToSubAdminId,
  googleProvider,
  handleFirestoreError,
  isMainAdminEmail,
  OperationType,
} from './firebase';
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

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

function sanitizeProductForFirestore(product: Product, uid: string, isCreate: boolean) {
  const payload: Record<string, unknown> = {
    id: product.id,
    name: product.name.trim().slice(0, 120),
    price: Math.max(1, Math.min(10000000, Math.round(product.price))),
    category: product.category.trim().slice(0, 60),
    size: product.size.trim().slice(0, 40),
    image: product.image.trim().slice(0, 400000),
    description: product.description.trim().slice(0, 2000),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  if (product.notes && product.notes.trim()) {
    payload.notes = product.notes.trim().slice(0, 300);
  }
  if (product.longevity && product.longevity.trim()) {
    payload.longevity = product.longevity.trim().slice(0, 60);
  }
  if (product.imageTone) {
    payload.imageTone = product.imageTone;
  }
  return payload;
}

export default function App() {
  // Cloud-Synced Global State (Single Source of Truth across all visitors & devices)
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [hasCloudProducts, setHasCloudProducts] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [adConfig, setAdConfig] = useState<AdConfig>(DEFAULT_AD_CONFIG);
  const [cloudReviews, setCloudReviews] = useState<Review[]>([]);
  const [subAdmins, setSubAdmins] = useState<SubAdmin[]>([]);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  // Personal Visitor Cart (browser-local, prices auto-synced to live cloud products)
  const [cart, setCart] = useState<CartItem[]>(() =>
    loadFromStorage<CartItem[]>(STORAGE_KEYS.CART, [])
  );

  // Storefront UI State
  const [showIntro, setShowIntro] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const productsRef = useRef<Product[]>(products);
  productsRef.current = products;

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

  // 1. Firebase Auth Listener: Restore Main Admin or Sub-Admin session automatically
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user || !user.email || !user.emailVerified) {
        setAdminSession(null);
        return;
      }

      const email = user.email.trim().toLowerCase();
      if (isMainAdminEmail(email)) {
        setAdminSession({
          role: 'main',
          username: user.displayName || 'Main Admin',
          email,
          uid: user.uid,
          loggedInAt: new Date().toISOString(),
        });
        return;
      }

      try {
        const subId = emailToSubAdminId(email);
        const snap = await getDoc(doc(db, 'subAdmins', subId));
        if (snap.exists()) {
          const data = snap.data() as { label?: string };
          setAdminSession({
            role: 'sub',
            username: data.label || user.displayName || email,
            email,
            uid: user.uid,
            loggedInAt: new Date().toISOString(),
          });
        } else {
          setAdminSession(null);
        }
      } catch {
        setAdminSession(null);
      }
    });

    return unsubscribe;
  }, []);

  // 2. Live Firestore Subscription: Products Catalog (Every visitor sees the exact same live prices!)
  useEffect(() => {
    const path = 'products';
    const q = query(
      collection(db, path),
      where('price', '>', 0),
      where('price', '<=', 10000000),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setHasCloudProducts(false);
          setProducts(DEFAULT_PRODUCTS);
          return;
        }

        const fetched: Product[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: typeof data.id === 'string' ? data.id : docSnap.id,
            name: String(data.name || ''),
            price: Number(data.price) || 0,
            category: String(data.category || 'Signature'),
            size: String(data.size || '100 ml'),
            image: String(data.image || ''),
            description: String(data.description || ''),
            notes: typeof data.notes === 'string' ? data.notes : undefined,
            longevity: typeof data.longevity === 'string' ? data.longevity : undefined,
            imageTone: data.imageTone as Product['imageTone'],
            createdAt: timestampToIso(data.createdAt),
          };
        });

        fetched.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

        setHasCloudProducts(true);
        setProducts(fetched);

        // Keep cart item prices & open product modal synchronized with latest cloud prices
        const byId = new Map(fetched.map((p) => [p.id, p]));
        setCart((prev) =>
          prev
            .map((item) => {
              const latest = byId.get(item.product.id);
              return latest ? { ...item, product: latest } : null;
            })
            .filter((item): item is CartItem => item !== null)
        );
        setSelectedProduct((prev) => (prev ? byId.get(prev.id) ?? null : null));
      },
      (error) => {
        console.error('Products listener error:', error);
      }
    );

    return unsubscribe;
  }, []);

  // 3. Live Firestore Subscription: Public Store Config (WhatsApp, UBL Bank, Instagram, Email)
  useEffect(() => {
    const docRef = doc(db, 'storeConfig', 'public');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setSettings({
          whatsappNumber: String(data.whatsappNumber || DEFAULT_STORE_SETTINGS.whatsappNumber),
          bankName: String(data.bankName || DEFAULT_STORE_SETTINGS.bankName),
          bankAccountTitle: String(
            data.bankAccountTitle || DEFAULT_STORE_SETTINGS.bankAccountTitle
          ),
          bankAccountNumber: String(
            data.bankAccountNumber || DEFAULT_STORE_SETTINGS.bankAccountNumber
          ),
          walletName: typeof data.walletName === 'string' ? data.walletName : '',
          walletNumber: typeof data.walletNumber === 'string' ? data.walletNumber : '',
          instagramHandle: String(
            data.instagramHandle || DEFAULT_STORE_SETTINGS.instagramHandle
          ),
          email: String(data.email || DEFAULT_STORE_SETTINGS.email),
          city: String(data.city || DEFAULT_STORE_SETTINGS.city),
        });
      },
      (error) => {
        console.error('StoreConfig listener error:', error);
      }
    );

    return unsubscribe;
  }, []);

  // 4. Live Firestore Subscription: Global AdSense / Adsterra Config
  useEffect(() => {
    const docRef = doc(db, 'adConfig', 'public');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<AdConfig>;
        setAdConfig({
          ...DEFAULT_AD_CONFIG,
          enabled: typeof data.enabled === 'boolean' ? data.enabled : DEFAULT_AD_CONFIG.enabled,
          showSlotGuides:
            typeof data.showSlotGuides === 'boolean'
              ? data.showSlotGuides
              : DEFAULT_AD_CONFIG.showSlotGuides,
          adsenseClientId: typeof data.adsenseClientId === 'string' ? data.adsenseClientId : '',
          adsTxt: typeof data.adsTxt === 'string' ? data.adsTxt : '',
          headCode: typeof data.headCode === 'string' ? data.headCode : '',
          bodyCode: typeof data.bodyCode === 'string' ? data.bodyCode : '',
          slots: {
            ...DEFAULT_AD_CONFIG.slots,
            ...(data.slots || {}),
          },
        });
      },
      (error) => {
        console.error('AdConfig listener error:', error);
      }
    );

    return unsubscribe;
  }, []);

  // 5. Live Firestore Subscription: Customer Reviews
  useEffect(() => {
    const q = query(
      collection(db, 'reviews'),
      where('rating', '>=', 1),
      where('rating', '<=', 5),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched: Review[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: typeof data.id === 'string' ? data.id : docSnap.id,
            author: String(data.author || 'Customer'),
            city: String(data.city || 'Pakistan'),
            role: String(data.role || 'Verified Customer'),
            productName: String(data.productName || 'VYNOIR Perfume'),
            rating: Number(data.rating) || 5,
            comment: String(data.comment || ''),
            date: String(data.date || ''),
            verified: Boolean(data.verified),
            authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
          };
        });
        setCloudReviews(fetched);
      },
      (error) => {
        console.error('Reviews listener error:', error);
      }
    );

    return unsubscribe;
  }, []);

  // 6. Live Firestore Subscription: Sub-Admins (Main Admin ONLY)
  const mainAdminUid = adminSession?.role === 'main' ? adminSession.uid : null;
  useEffect(() => {
    if (!mainAdminUid) {
      setSubAdmins([]);
      return;
    }

    const path = 'subAdmins';
    const q = query(
      collection(db, path),
      where('addedBy', '==', mainAdminUid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: SubAdmin[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: typeof data.id === 'string' ? data.id : docSnap.id,
            email: String(data.email || ''),
            label: String(data.label || ''),
            addedBy: typeof data.addedBy === 'string' ? data.addedBy : undefined,
            createdAt: timestampToIso(data.createdAt),
          };
        });
        setSubAdmins(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [mainAdminUid]);

  // Combined Reviews (Cloud reviews first, followed by curated initial reviews)
  const reviews = useMemo(() => {
    const cloudIds = new Set(cloudReviews.map((r) => r.id));
    return [...cloudReviews, ...DEFAULT_REVIEWS.filter((r) => !cloudIds.has(r.id))];
  }, [cloudReviews]);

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
      notify('success', 'Added to bag', `${product.name} (${product.size}) × ${quantity}`);
    },
    [notify]
  );

  const handleUpdateCartQuantity = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const handleRemoveCartItem = useCallback(
    (productId: string) => {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      notify('info', 'Item removed', 'Updated your shopping bag.');
    },
    [notify]
  );

  const handleClearCart = useCallback(() => {
    setCart([]);
    notify('info', 'Bag cleared', 'All items have been removed from your bag.');
  }, [notify]);

  // Helper: Seed default catalog into Firestore on first admin catalog write so every item syncs globally
  const ensureCatalogSeededInBatch = useCallback(
    (batch: ReturnType<typeof writeBatch>, uid: string, excludeId?: string) => {
      if (hasCloudProducts) return;
      DEFAULT_PRODUCTS.forEach((p) => {
        if (excludeId && p.id === excludeId) return;
        batch.set(doc(db, 'products', p.id), sanitizeProductForFirestore(p, uid, true));
      });
    },
    [hasCloudProducts]
  );

  // Cloud Product CRUD Actions (Main Admin & Authorized Sub-Admins)
  const handleAddProduct = useCallback(
    async (newProductData: Omit<Product, 'id' | 'createdAt'>) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !adminSession) {
        notify('error', 'Sign-in required', 'Please sign in as Admin to add products.');
        return;
      }

      const id = createSafeId('vynoir');
      const created: Product = { ...newProductData, id };
      const path = `products/${id}`;

      try {
        const batch = writeBatch(db);
        ensureCatalogSeededInBatch(batch, uid);
        batch.set(doc(db, 'products', id), sanitizeProductForFirestore(created, uid, true));
        await batch.commit();
        notify('success', 'Product published globally', `${created.name} is now live for everyone.`);
      } catch (error) {
        notify('error', 'Cloud save failed', 'Could not add product to Firestore.');
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [adminSession, ensureCatalogSeededInBatch, notify]
  );

  const handleUpdateProduct = useCallback(
    async (updated: Product) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !adminSession) {
        notify('error', 'Sign-in required', 'Please sign in as Admin to edit products.');
        return;
      }

      const path = `products/${updated.id}`;
      try {
        if (!hasCloudProducts) {
          const batch = writeBatch(db);
          DEFAULT_PRODUCTS.forEach((p) => {
            const target = p.id === updated.id ? updated : p;
            batch.set(
              doc(db, 'products', target.id),
              sanitizeProductForFirestore(target, uid, true)
            );
          });
          await batch.commit();
        } else {
          const ref = doc(db, 'products', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const existingData = snap.data();
            await updateDoc(ref, {
              name: updated.name.trim().slice(0, 120),
              price: Math.max(1, Math.min(10000000, Math.round(updated.price))),
              category: updated.category.trim().slice(0, 60),
              size: updated.size.trim().slice(0, 40),
              image: updated.image.trim().slice(0, 400000),
              description: updated.description.trim().slice(0, 2000),
              notes: (updated.notes || '').trim().slice(0, 300),
              longevity: (updated.longevity || '12+ Hours').trim().slice(0, 60),
              imageTone: updated.imageTone || existingData.imageTone || 'neutral',
              updatedAt: serverTimestamp(),
              updatedBy: uid,
            });
          } else {
            await setDoc(ref, sanitizeProductForFirestore(updated, uid, true));
          }
        }
        notify(
          'success',
          'Price & details synced globally',
          `${updated.name} is now ${formatPKR(updated.price)} for all visitors.`
        );
      } catch (error) {
        notify('error', 'Update failed', 'Could not update product in Firestore.');
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [adminSession, hasCloudProducts, notify]
  );

  const handleSetAllProductsPrice = useCallback(
    async (price: number) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !adminSession) {
        notify('error', 'Sign-in required', 'Please sign in as Admin to update prices.');
        return;
      }

      const safePrice = Math.max(1, Math.min(10000000, Math.round(price)));
      const currentList = productsRef.current;

      try {
        const batch = writeBatch(db);
        if (!hasCloudProducts) {
          currentList.forEach((p) => {
            batch.set(
              doc(db, 'products', p.id),
              sanitizeProductForFirestore({ ...p, price: safePrice }, uid, true)
            );
          });
        } else {
          currentList.forEach((p) => {
            batch.update(doc(db, 'products', p.id), {
              price: safePrice,
              updatedAt: serverTimestamp(),
              updatedBy: uid,
            });
          });
        }
        await batch.commit();
        notify(
          'success',
          `All perfumes set to ${formatPKR(safePrice)}`,
          'Every visitor across all devices now sees this exact price.'
        );
      } catch (error) {
        notify('error', 'Bulk price update failed', 'Could not update prices in Firestore.');
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    },
    [adminSession, hasCloudProducts, notify]
  );

  const handleDeleteProduct = useCallback(
    async (productId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !adminSession) {
        notify('error', 'Sign-in required', 'Please sign in as Admin to delete products.');
        return;
      }

      const target = productsRef.current.find((p) => p.id === productId);
      const path = `products/${productId}`;

      try {
        if (!hasCloudProducts) {
          const batch = writeBatch(db);
          ensureCatalogSeededInBatch(batch, uid, productId);
          await batch.commit();
        } else {
          await deleteDoc(doc(db, 'products', productId));
        }
        notify(
          'success',
          'Product deleted globally',
          target ? `${target.name} removed for all visitors.` : 'Product removed.'
        );
      } catch (error) {
        notify('error', 'Delete failed', 'Could not delete product from Firestore.');
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [adminSession, ensureCatalogSeededInBatch, hasCloudProducts, notify]
  );

  // Main Admin ONLY: Sub-Admin Authorization (Cloud Firestore)
  const handleCreateSubAdmin = useCallback(
    async (email: string, label: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || adminSession?.role !== 'main') {
        notify('error', 'Access denied', 'Only the Main Admin can authorize sub-admins.');
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      const subId = emailToSubAdminId(cleanEmail);
      const path = `subAdmins/${subId}`;

      try {
        await setDoc(doc(db, 'subAdmins', subId), {
          id: subId,
          email: cleanEmail.slice(0, 120),
          label: label.trim().slice(0, 80),
          addedBy: uid,
          createdAt: serverTimestamp(),
        });
        notify(
          'success',
          'Sub-Admin authorized',
          `${cleanEmail} can now sign in with Google to manage products.`
        );
      } catch (error) {
        notify('error', 'Failed to add Sub-Admin', 'Please check your Main Admin session.');
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [adminSession, notify]
  );

  const handleDeleteSubAdmin = useCallback(
    async (subAdminId: string) => {
      if (adminSession?.role !== 'main') {
        notify('error', 'Access denied', 'Only the Main Admin can revoke sub-admins.');
        return;
      }

      const path = `subAdmins/${subAdminId}`;
      try {
        await deleteDoc(doc(db, 'subAdmins', subAdminId));
        notify('success', 'Sub-Admin revoked', 'Catalog access removed immediately.');
      } catch (error) {
        notify('error', 'Failed to revoke Sub-Admin', 'Please try again.');
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [adminSession, notify]
  );

  // Main Admin ONLY: Store Contact, WhatsApp & Bank Account Settings
  const handleUpdateSettings = useCallback(
    async (updatedSettings: StoreSettings) => {
      const uid = auth.currentUser?.uid;
      if (!uid || adminSession?.role !== 'main') {
        notify(
          'error',
          'Access denied',
          'Only the Main Admin can change WhatsApp or Bank Account details.'
        );
        return;
      }

      const path = 'storeConfig/public';
      try {
        await setDoc(doc(db, 'storeConfig', 'public'), {
          whatsappNumber: updatedSettings.whatsappNumber.slice(0, 30),
          bankName: updatedSettings.bankName.slice(0, 100),
          bankAccountTitle: updatedSettings.bankAccountTitle.slice(0, 100),
          bankAccountNumber: updatedSettings.bankAccountNumber.slice(0, 60),
          walletName: (updatedSettings.walletName || '').slice(0, 60),
          walletNumber: (updatedSettings.walletNumber || '').slice(0, 40),
          instagramHandle: updatedSettings.instagramHandle.slice(0, 200),
          email: updatedSettings.email.slice(0, 120),
          city: updatedSettings.city.slice(0, 120),
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
        notify(
          'success',
          'WhatsApp & Bank saved globally',
          'All visitors now see your updated WhatsApp and UBL bank details.'
        );
      } catch (error) {
        notify('error', 'Failed to save settings', 'Could not update store configuration.');
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [adminSession, notify]
  );

  // Main Admin ONLY: Global AdSense / Adsterra Monetization Config
  const handleUpdateAdConfig = useCallback(
    async (updatedConfig: AdConfig) => {
      const uid = auth.currentUser?.uid;
      if (!uid || adminSession?.role !== 'main') {
        notify(
          'error',
          'Access denied',
          'Only the Main Admin can manage AdSense, Adsterra, or custom ad codes.'
        );
        return;
      }

      const detectedClient = extractAdSenseClientId(
        updatedConfig.adsenseClientId,
        updatedConfig.headCode
      );
      const path = 'adConfig/public';

      try {
        await setDoc(doc(db, 'adConfig', 'public'), {
          enabled: Boolean(updatedConfig.enabled),
          showSlotGuides: Boolean(updatedConfig.showSlotGuides),
          adsenseClientId: detectedClient.slice(0, 80),
          adsTxt: (updatedConfig.adsTxt || '').slice(0, 5000),
          headCode: (updatedConfig.headCode || '').slice(0, 15000),
          bodyCode: (updatedConfig.bodyCode || '').slice(0, 15000),
          slots: {
            topBanner: {
              ...updatedConfig.slots.topBanner,
              id: 'topBanner',
              code: (updatedConfig.slots.topBanner.code || '').slice(0, 12000),
            },
            midCatalog: {
              ...updatedConfig.slots.midCatalog,
              id: 'midCatalog',
              code: (updatedConfig.slots.midCatalog.code || '').slice(0, 12000),
            },
            beforeFooter: {
              ...updatedConfig.slots.beforeFooter,
              id: 'beforeFooter',
              code: (updatedConfig.slots.beforeFooter.code || '').slice(0, 12000),
            },
            stickyBottom: {
              ...updatedConfig.slots.stickyBottom,
              id: 'stickyBottom',
              code: (updatedConfig.slots.stickyBottom.code || '').slice(0, 12000),
            },
          },
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });

        await fetch('/api/ads-cache-bust', { method: 'POST' }).catch(() => undefined);

        notify(
          'success',
          'Ad codes deployed to server & cloud',
          detectedClient
            ? `Server <head> & /ads.txt updated for ${detectedClient}.`
            : 'Your ad configuration is saved to Firestore.'
        );
      } catch (error) {
        notify('error', 'Failed to save ad codes', 'Could not update AdSense/Adsterra settings.');
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [adminSession, notify]
  );

  // Verified Customer Review Creation (Cloud Firestore)
  const handleAddReview = useCallback(
    async (newReview: Omit<Review, 'id' | 'date' | 'verified'>) => {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        try {
          const result = await signInWithPopup(auth, googleProvider);
          currentUser = result.user;
        } catch {
          notify(
            'info',
            'Google sign-in required',
            'Please sign in with Google to publish a verified customer review.'
          );
          return;
        }
      }

      if (!currentUser.emailVerified) {
        notify('error', 'Verified email required', 'Please use a verified Google account.');
        return;
      }

      const id = createSafeId('rev');
      const monthYear = new Date().toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      const path = `reviews/${id}`;

      try {
        await setDoc(doc(db, 'reviews', id), {
          id,
          author: newReview.author.trim().slice(0, 80),
          city: newReview.city.trim().slice(0, 60),
          role: (newReview.role || 'Verified Customer').trim().slice(0, 80),
          productName: newReview.productName.trim().slice(0, 120),
          rating: Math.max(1, Math.min(5, Math.round(newReview.rating))),
          comment: newReview.comment.trim().slice(0, 1000),
          date: monthYear,
          verified: true,
          authorUid: currentUser.uid,
          createdAt: serverTimestamp(),
        });
        notify('success', 'Thank you for your review', 'Your verified review is now live globally.');
      } catch (error) {
        notify('error', 'Could not publish review', 'Please try again.');
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [notify]
  );

  // Admin Modal Orchestration
  const handleOpenAdmin = () => {
    if (adminSession) {
      setIsAdminDashboardOpen(true);
    } else {
      setIsAdminLoginOpen(true);
    }
  };

  const handleAdminLoginSuccess = (session: AdminSession) => {
    setAdminSession(session);
    setIsAdminLoginOpen(false);
    setIsAdminDashboardOpen(true);
  };

  const handleAdminLogout = async () => {
    await signOut(auth).catch(() => undefined);
    setAdminSession(null);
    setIsAdminDashboardOpen(false);
    notify('info', 'Signed out', 'You have been logged out of the Cloud Admin Dashboard.');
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

      {/* Cloud Admin Login Modal */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onLoginSuccess={handleAdminLoginSuccess}
        onNotify={notify}
      />

      {/* Cloud Admin Management Dashboard */}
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
        onNotify={notify}
      />

      {/* Floating Direct WhatsApp Icon Button */}
      <FloatingWhatsAppButton settings={settings} />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
