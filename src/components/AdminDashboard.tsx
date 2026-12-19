import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Power,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DEFAULT_CITY_DELIVERY_CHARGES,
  formatPKR,
  VYNOIR_BOTTLE_PATH,
  VYNOIR_LOGO_PATH,
} from '../data/defaults';
import {
  AdminAnalyticsPayload,
  AdminCustomersPayload,
  AdminSession,
  ChatThreadSummary,
  CityDeliveryCharge,
  Product,
  Review,
  StoreSettings,
  SubAdmin,
  SubAdminPermissions,
} from '../types';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminCustomersPanel } from './AdminCustomersPanel';
import { AdminMessagesPanel } from './AdminMessagesPanel';
import { AdminReviewsPanel } from './AdminReviewsPanel';
import { ProductImage } from './ProductImage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface AdminDashboardProps {
  isOpen: boolean;
  session: AdminSession | null;
  products: Product[];
  reviews: Review[];
  subAdmins: SubAdmin[];
  settings: StoreSettings;
  analyticsData: AdminAnalyticsPayload | null;
  loadingAnalytics: boolean;
  onRefreshAnalytics: () => Promise<void> | void;
  onDeleteCustomerOrder: (orderId: string) => Promise<void> | void;
  onResetAnalytics: () => Promise<void> | void;
  chatThreads: ChatThreadSummary[];
  totalUnreadMessages: number;
  loadingMessages: boolean;
  onRefreshMessages: () => Promise<void> | void;
  onMarkThreadRead: (customerId: string) => Promise<void> | void;
  onReplyCustomerMessage: (customerId: string, text: string) => Promise<boolean>;
  onDeleteChatThread: (customerId: string) => Promise<void> | void;
  customersData: AdminCustomersPayload | null;
  loadingCustomers: boolean;
  onRefreshCustomers: () => Promise<void> | void;
  onDeleteCustomer: (customerId: string) => Promise<void> | void;
  onClose: () => void;
  onLogout: () => void;
  onAddProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Promise<boolean> | boolean | void;
  onUpdateProduct: (product: Product) => Promise<boolean> | boolean | void;
  onSetAllProductsPrice: (price: number) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onUploadProductImage: (payload: {
    productId: string;
    fileName: string;
    dataUrl: string;
  }) => Promise<{ url: string; storage?: string } | null>;
  onDeleteUploadedImage: (url: string) => Promise<boolean>;
  onCreateSubAdmin: (
    username: string,
    password: string,
    label: string,
    permissions: SubAdminPermissions,
    active: boolean
  ) => Promise<void> | void;
  onUpdateSubAdmin: (
    subAdminId: string,
    updates: {
      active?: boolean;
      permissions?: SubAdminPermissions;
      label?: string;
      newPassword?: string;
    }
  ) => Promise<void> | void;
  onDeleteSubAdmin: (subAdminId: string) => Promise<void> | void;
  onUpdateSettings: (settings: StoreSettings) => Promise<void> | void;
  onAddAdminReview: (review: Omit<Review, 'id'>) => Promise<boolean>;
  onUpdateAdminReview: (reviewId: string, review: Omit<Review, 'id'>) => Promise<boolean>;
  onDeleteAdminReview: (reviewId: string) => Promise<boolean>;
  onChangeAdminKey: (currentKey: string, newKey: string) => Promise<boolean>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

type AdminTab =
  | 'products'
  | 'reviews'
  | 'delivery'
  | 'customers'
  | 'messages'
  | 'analytics'
  | 'subadmins'
  | 'security';

const PRESET_CATEGORIES: string[] = [];
const PRESET_SIZES = ['30 ml', '50 ml', '100 ml', '150 ml'];

const DEFAULT_NEW_SUB_PERMISSIONS: SubAdminPermissions = {
  manageProducts: true,
  viewOrders: false,
  viewMessages: false,
  viewAnalytics: false,
};

const SUB_ADMIN_PERMISSION_META: {
  key: keyof SubAdminPermissions;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    key: 'manageProducts',
    label: 'Manage Products & Prices',
    shortLabel: 'Products',
    description: 'Add, edit, delete perfumes and adjust prices',
  },
  {
    key: 'viewOrders',
    label: 'View Customer Orders',
    shortLabel: 'Orders',
    description: 'View saved WhatsApp & bag orders (no delete)',
  },
  {
    key: 'viewMessages',
    label: 'Reply Customer Messages',
    shortLabel: 'Messages',
    description: 'Read & reply in private customer chat inbox',
  },
  {
    key: 'viewAnalytics',
    label: 'View Visits & Clicks',
    shortLabel: 'Analytics',
    description: 'View store traffic, product clicks & sources',
  },
];

export function AdminDashboard({
  isOpen,
  session,
  products,
  reviews,
  subAdmins,
  settings,
  analyticsData,
  loadingAnalytics,
  onRefreshAnalytics,
  onDeleteCustomerOrder,
  onResetAnalytics,
  chatThreads,
  totalUnreadMessages,
  loadingMessages,
  onRefreshMessages,
  onMarkThreadRead,
  onReplyCustomerMessage,
  onDeleteChatThread,
  customersData,
  loadingCustomers,
  onRefreshCustomers,
  onDeleteCustomer,
  onClose,
  onLogout,
  onAddProduct,
  onUpdateProduct,
  onSetAllProductsPrice,
  onDeleteProduct,
  onUploadProductImage,
  onDeleteUploadedImage,
  onCreateSubAdmin,
  onUpdateSubAdmin,
  onDeleteSubAdmin,
  onUpdateSettings,
  onAddAdminReview,
  onUpdateAdminReview,
  onDeleteAdminReview,
  onChangeAdminKey,
  onNotify,
}: AdminDashboardProps) {
  const isMainAdmin = session?.role === 'main';
  const canManageProducts = isMainAdmin || Boolean(session?.permissions?.manageProducts);
  const canViewMessages = isMainAdmin || Boolean(session?.permissions?.viewMessages);
  const canViewAnalytics =
    isMainAdmin ||
    Boolean(session?.permissions?.viewAnalytics) ||
    Boolean(session?.permissions?.viewOrders);
  const hasAnySubPermission = canManageProducts || canViewMessages || canViewAnalytics;
  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodSize, setProdSize] = useState('100 ml');
  const [prodImage, setProdImage] = useState(VYNOIR_BOTTLE_PATH);
  const [prodNotes, setProdNotes] = useState('');
  const [prodLongevity, setProdLongevity] = useState('12+ Hours');
  const [prodDescription, setProdDescription] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Uniform Global Price Quick Action
  const [uniformPriceInput, setUniformPriceInput] = useState('');
  const [applyingUniformPrice, setApplyingUniformPrice] = useState(false);

  // Inline Delete Confirmation State
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);
  const [confirmDeleteSubAdmin, setConfirmDeleteSubAdmin] = useState<SubAdmin | null>(null);

  // Store Settings State (Main Admin Only)
  const [whatsappInput, setWhatsappInput] = useState(settings.whatsappNumber);
  const [bankNameInput, setBankNameInput] = useState(settings.bankName);
  const [bankAccountTitleInput, setBankAccountTitleInput] = useState(settings.bankAccountTitle);
  const [bankAccountNumberInput, setBankAccountNumberInput] = useState(settings.bankAccountNumber);
  const [walletNameInput, setWalletNameInput] = useState(settings.walletName || '');
  const [walletNumberInput, setWalletNumberInput] = useState(settings.walletNumber || '');
  const [instagramInput, setInstagramInput] = useState(settings.instagramHandle);
  const [emailInput, setEmailInput] = useState(settings.email);
  const [cityInput, setCityInput] = useState(settings.city);
  const [savingSettings, setSavingSettings] = useState(false);

  // Per-City Delivery Charges State (Main Admin Only)
  const [cityChargesList, setCityChargesList] = useState<CityDeliveryCharge[]>(
    settings.cityDeliveryCharges && settings.cityDeliveryCharges.length > 0
      ? settings.cityDeliveryCharges
      : DEFAULT_CITY_DELIVERY_CHARGES
  );
  const [defaultDeliveryInput, setDefaultDeliveryInput] = useState(
    String(settings.defaultDeliveryCharge ?? 250)
  );
  const [freeThresholdInput, setFreeThresholdInput] = useState(
    String(settings.freeDeliveryThreshold ?? 10000)
  );
  const [newCityNameInput, setNewCityNameInput] = useState('');
  const [newCityChargeInput, setNewCityChargeInput] = useState('250');
  const [savingDelivery, setSavingDelivery] = useState(false);

  // Change Main Admin Key State
  const [currentKeyInput, setCurrentKeyInput] = useState('');
  const [newKeyInput, setNewKeyInput] = useState('');
  const [confirmNewKeyInput, setConfirmNewKeyInput] = useState('');
  const [changingAdminKey, setChangingAdminKey] = useState(false);

  // Sub-Admin Creation & Password Reset State (Username, Hashed Password, Permissions, Active/Inactive)
  const [newSubUsername, setNewSubUsername] = useState('');
  const [newSubPassword, setNewSubPassword] = useState('');
  const [showNewSubPassword, setShowNewSubPassword] = useState(false);
  const [newSubLabel, setNewSubLabel] = useState('');
  const [newSubPermissions, setNewSubPermissions] = useState<SubAdminPermissions>({
    ...DEFAULT_NEW_SUB_PERMISSIONS,
  });
  const [newSubActive, setNewSubActive] = useState(true);
  const [creatingSubAdmin, setCreatingSubAdmin] = useState(false);
  const [updatingSubId, setUpdatingSubId] = useState<string | null>(null);
  const [resettingSubId, setResettingSubId] = useState<string | null>(null);
  const [resetSubPasswordInput, setResetSubPasswordInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingImage, setDeletingImage] = useState(false);
  const [pendingBlobUrl, setPendingBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (isMainAdmin) return;
    const isAllowed =
      (activeTab === 'products' && canManageProducts) ||
      (activeTab === 'messages' && canViewMessages) ||
      (activeTab === 'analytics' && canViewAnalytics);
    if (!isAllowed) {
      if (canManageProducts) setActiveTab('products');
      else if (canViewMessages) setActiveTab('messages');
      else if (canViewAnalytics) setActiveTab('analytics');
    }
  }, [isMainAdmin, activeTab, canManageProducts, canViewMessages, canViewAnalytics]);

  useEffect(() => {
    setWhatsappInput(settings.whatsappNumber);
    setBankNameInput(settings.bankName);
    setBankAccountTitleInput(settings.bankAccountTitle);
    setBankAccountNumberInput(settings.bankAccountNumber);
    setWalletNameInput(settings.walletName || '');
    setWalletNumberInput(settings.walletNumber || '');
    setInstagramInput(settings.instagramHandle);
    setEmailInput(settings.email);
    setCityInput(settings.city);
    setCityChargesList(
      settings.cityDeliveryCharges && settings.cityDeliveryCharges.length > 0
        ? settings.cityDeliveryCharges.map((c) => ({ ...c }))
        : DEFAULT_CITY_DELIVERY_CHARGES.map((c) => ({ ...c }))
    );
    setDefaultDeliveryInput(String(settings.defaultDeliveryCharge ?? 250));
    setFreeThresholdInput(String(settings.freeDeliveryThreshold ?? 10000));
  }, [settings]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDeleteProduct) {
          setConfirmDeleteProduct(null);
        } else if (confirmDeleteSubAdmin) {
          setConfirmDeleteSubAdmin(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmDeleteProduct, confirmDeleteSubAdmin, onClose]);

  const isVercelBlobUrl = (url: string) =>
    /^https:\/\/[^/]+\.blob\.vercel-storage\.com\/products\//i.test(url.trim());

  const cleanupPendingBlob = (keepUrl?: string) => {
    if (pendingBlobUrl && pendingBlobUrl !== keepUrl && isVercelBlobUrl(pendingBlobUrl)) {
      const toDelete = pendingBlobUrl;
      setPendingBlobUrl(null);
      void onDeleteUploadedImage(toDelete);
    } else {
      setPendingBlobUrl(null);
    }
  };

  const resetProductForm = (discardUnsavedBlob = true) => {
    if (discardUnsavedBlob) {
      cleanupPendingBlob();
    } else {
      setPendingBlobUrl(null);
    }
    setEditingProductId(null);
    setProdName('');
    setProdPrice('');
    setProdCategory('');
    setProdSize('100 ml');
    setProdImage(VYNOIR_BOTTLE_PATH);
    setProdNotes('');
    setProdLongevity('12+ Hours');
    setProdDescription('');
  };

  const openAddProductForm = () => {
    resetProductForm(true);
    setShowProductForm(true);
  };

  const openEditProductForm = (product: Product) => {
    cleanupPendingBlob();
    setEditingProductId(product.id);
    setProdName(product.name);
    setProdPrice(String(product.price));
    setProdCategory(product.category);
    setProdSize(product.size);
    setProdImage(product.image);
    setProdNotes(product.notes || '');
    setProdLongevity(product.longevity || '12+ Hours');
    setProdDescription(product.description);
    setShowProductForm(true);
  };

  const optimizeImageFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 900;
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Image optimizer unavailable.'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Try WebP first (best quality-to-size), fallback to JPEG
          let dataUrl = canvas.toDataURL('image/webp', 0.84);
          if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > 360_000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          }
          if (dataUrl.length > 420_000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not decode this image file. Please try a JPG, PNG, or WebP photo.'));
      };
      img.src = objectUrl;
    });
  };

  const handleImageFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const hasImageExt = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
    if (file.type && !file.type.startsWith('image/') && !hasImageExt) {
      onNotify('error', 'Invalid file type', 'Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (!file.type && !hasImageExt) {
      onNotify('error', 'Invalid file type', 'Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      onNotify('error', 'Image too large', 'Please choose an image smaller than 15 MB.');
      return;
    }

    setUploadingImage(true);
    try {
      const optimizedDataUrl = await optimizeImageFile(file);
      const uploaded = await onUploadProductImage({
        productId: editingProductId || 'new',
        fileName: file.name || 'photo.webp',
        dataUrl: optimizedDataUrl,
      });
      if (!uploaded?.url) {
        return;
      }
      if (pendingBlobUrl && pendingBlobUrl !== uploaded.url && isVercelBlobUrl(pendingBlobUrl)) {
        void onDeleteUploadedImage(pendingBlobUrl);
      }
      setProdImage(uploaded.url);
      setPendingBlobUrl(isVercelBlobUrl(uploaded.url) ? uploaded.url : null);
      onNotify(
        'success',
        uploaded.storage === 'blob' ? 'Uploaded to Vercel Blob' : 'Photo uploaded',
        'Permanent URL ready — click Update / Save Product to publish.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Could not upload image',
        err instanceof Error ? err.message : 'Please try another photo.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveUploadedPhoto = async () => {
    const current = prodImage.trim();
    if (pendingBlobUrl && current === pendingBlobUrl && isVercelBlobUrl(current)) {
      setDeletingImage(true);
      try {
        await onDeleteUploadedImage(current);
        setPendingBlobUrl(null);
        setProdImage(VYNOIR_BOTTLE_PATH);
        onNotify('info', 'Photo deleted', 'Image removed from Vercel Blob Storage.');
      } finally {
        setDeletingImage(false);
      }
      return;
    }

    setProdImage(VYNOIR_BOTTLE_PATH);
    if (isVercelBlobUrl(current)) {
      onNotify(
        'info',
        'Photo cleared',
        'Click Update Product to save and delete the previous photo from Vercel Blob.'
      );
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (uploadingImage) {
      onNotify('info', 'Uploading...', 'Please wait for the image upload to finish.');
      return;
    }
    const numericPrice = Number(prodPrice);
    if (!prodName.trim()) {
      onNotify('error', 'Product name required', 'Please enter a perfume title.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 10000000) {
      onNotify('error', 'Valid price required', 'Enter a positive price in PKR.');
      return;
    }
    if (!prodCategory.trim()) {
      onNotify('error', 'Category required', 'Please choose or enter a fragrance category.');
      return;
    }
    if (!prodSize.trim()) {
      onNotify('error', 'Bottle size required', 'For example: 100 ml.');
      return;
    }
    if (!prodDescription.trim()) {
      onNotify('error', 'Description required', 'Add a concise luxury description for customers.');
      return;
    }

    const finalImage = prodImage.trim() || VYNOIR_BOTTLE_PATH;
    if (finalImage.length > 850_000) {
      onNotify('error', 'Image data too large', 'Please re-upload the image or paste a direct image URL.');
      return;
    }

    setSavingProduct(true);
    try {
      let saved: boolean | void = false;
      if (editingProductId) {
        const existing = products.find((p) => p.id === editingProductId);
        saved = await onUpdateProduct({
          id: editingProductId,
          name: prodName.trim().slice(0, 120),
          price: Math.round(numericPrice),
          category: prodCategory.trim().slice(0, 60),
          size: prodSize.trim().slice(0, 40),
          image: finalImage,
          notes: prodNotes.trim().slice(0, 300) || undefined,
          longevity: prodLongevity.trim().slice(0, 60) || '12+ Hours',
          description: prodDescription.trim().slice(0, 2000),
          imageTone:
            finalImage === VYNOIR_BOTTLE_PATH ? existing?.imageTone || 'neutral' : 'neutral',
          createdAt: existing?.createdAt,
        });
      } else {
        saved = await onAddProduct({
          name: prodName.trim().slice(0, 120),
          price: Math.round(numericPrice),
          category: prodCategory.trim().slice(0, 60),
          size: prodSize.trim().slice(0, 40),
          image: finalImage,
          notes: prodNotes.trim().slice(0, 300) || undefined,
          longevity: prodLongevity.trim().slice(0, 60) || '12+ Hours',
          description: prodDescription.trim().slice(0, 2000),
          imageTone: 'neutral',
        });
      }

      if (saved !== false) {
        if (pendingBlobUrl && pendingBlobUrl !== finalImage && isVercelBlobUrl(pendingBlobUrl)) {
          void onDeleteUploadedImage(pendingBlobUrl);
        }
        resetProductForm(false);
        setShowProductForm(false);
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleUniformPriceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(uniformPriceInput);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 10000000) {
      onNotify('error', 'Valid price required', 'Enter a positive PKR amount to apply globally.');
      return;
    }
    setApplyingUniformPrice(true);
    try {
      await onSetAllProductsPrice(Math.round(numeric));
      setUniformPriceInput('');
    } finally {
      setApplyingUniformPrice(false);
    }
  };

  const handleCreateSubAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isMainAdmin) {
      onNotify('error', 'Permission denied', 'Only the Main Admin can create sub-admins.');
      return;
    }
    const cleanUsername = newSubUsername.trim().toLowerCase();
    const cleanLabel = newSubLabel.trim() || cleanUsername;
    if (!/^[a-z0-9._-]{3,40}$/.test(cleanUsername)) {
      onNotify(
        'error',
        'Invalid username',
        'Use 3–40 letters, numbers, dots, underscores, or hyphens (no spaces).'
      );
      return;
    }
    if (newSubPassword.length < 6 || newSubPassword.length > 100) {
      onNotify('error', 'Password too short', 'Password must be at least 6 characters long.');
      return;
    }
    if (subAdmins.some((s) => s.username.toLowerCase() === cleanUsername)) {
      onNotify('error', 'Username taken', `"${cleanUsername}" is already used by another sub-admin.`);
      return;
    }

    setCreatingSubAdmin(true);
    try {
      await onCreateSubAdmin(
        cleanUsername,
        newSubPassword,
        cleanLabel,
        newSubPermissions,
        newSubActive
      );
      setNewSubUsername('');
      setNewSubPassword('');
      setNewSubLabel('');
      setNewSubPermissions({ ...DEFAULT_NEW_SUB_PERMISSIONS });
      setNewSubActive(true);
      setShowNewSubPassword(false);
    } finally {
      setCreatingSubAdmin(false);
    }
  };

  const handleToggleSubAdminActive = async (sa: SubAdmin) => {
    setUpdatingSubId(sa.id);
    try {
      await onUpdateSubAdmin(sa.id, { active: !sa.active });
    } finally {
      setUpdatingSubId(null);
    }
  };

  const handleToggleSubAdminPermission = async (
    sa: SubAdmin,
    permKey: keyof SubAdminPermissions
  ) => {
    setUpdatingSubId(sa.id);
    try {
      await onUpdateSubAdmin(sa.id, {
        permissions: {
          ...sa.permissions,
          [permKey]: !sa.permissions[permKey],
        },
      });
    } finally {
      setUpdatingSubId(null);
    }
  };

  const handleSaveStoreSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!isMainAdmin) {
      onNotify(
        'error',
        'Permission denied',
        'Only the Main Admin can change WhatsApp number or Bank Account details.'
      );
      return;
    }
    const digits = whatsappInput.replace(/[^\d]/g, '');
    if (digits.length < 10) {
      onNotify(
        'error',
        'Invalid WhatsApp number',
        'Enter a valid Pakistani number like 03027274010 or 923027274010.'
      );
      return;
    }
    if (!bankAccountNumberInput.trim() || bankAccountNumberInput.trim().length < 4) {
      onNotify('error', 'Invalid bank account', 'Please enter a valid bank account number.');
      return;
    }

    setSavingSettings(true);
    try {
      await onUpdateSettings({
        ...settings,
        whatsappNumber: digits.slice(0, 30),
        bankName: (bankNameInput.trim() || 'UBL (United Bank Limited)').slice(0, 100),
        bankAccountTitle: (bankAccountTitleInput.trim() || 'VYNOIR Perfume').slice(0, 100),
        bankAccountNumber: bankAccountNumberInput.trim().slice(0, 60),
        walletName: walletNameInput.trim().slice(0, 60),
        walletNumber: walletNumberInput.trim().slice(0, 40),
        instagramHandle: (instagramInput.trim() || settings.instagramHandle).slice(0, 200),
        email: (emailInput.trim() || settings.email).slice(0, 120),
        city: (cityInput.trim() || settings.city).slice(0, 120),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && session && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="VYNOIR Admin Dashboard"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/85 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden border border-[#28241D] bg-[#09090B] shadow-2xl"
          >
            {/* Top Bar */}
            <header className="shrink-0 flex flex-wrap items-center justify-between gap-4 border-b border-[#1E1C17] bg-[#0D0D10] px-5 py-4 sm:px-7">
              <div className="flex items-center gap-3">
                <img
                  src={VYNOIR_LOGO_PATH}
                  alt="VYNOIR Logo"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 object-contain mix-blend-screen"
                />
                <div>
                  <h2 className="font-serif text-xl font-medium text-[#F5F1E8] sm:text-2xl">
                    VYNOIR Cloud Admin Dashboard
                  </h2>
                  <p className="text-xs text-[#9D968B]">
                    {isMainAdmin
                      ? 'Main Admin · Admin Key Verified · Full Access'
                      : `Sub-Admin (${session.label || session.username} · @${session.username}) · Permission-Scoped Access`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex min-h-[38px] items-center gap-2 border border-[#2C2820] px-3.5 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dashboard"
                  className="inline-flex h-9 w-9 items-center justify-center border border-[#2C2820] text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Navigation Tabs */}
            <div className="shrink-0 flex items-center gap-1 overflow-x-auto border-b border-[#1E1C17] bg-[#0B0B0E] px-5 py-2 sm:px-7">
              {canManageProducts && (
                <button
                  type="button"
                  onClick={() => setActiveTab('products')}
                  className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'products'
                      ? 'bg-[#C9A45C] text-[#060607]'
                      : 'text-[#9D968B] hover:text-[#F5F1E8]'
                  }`}
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Products &amp; Prices ({products.length})</span>
                </button>
              )}

              {isMainAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('delivery')}
                  className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'delivery'
                      ? 'bg-[#C9A45C] text-[#060607]'
                      : 'text-[#9D968B] hover:text-[#F5F1E8]'
                  }`}
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Delivery Charges ({cityChargesList.length})</span>
                </button>
              )}

              {isMainAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('customers');
                    void onRefreshCustomers();
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'customers'
                      ? 'bg-[#C9A45C] text-[#060607]'
                      : 'text-[#9D968B] hover:text-[#F5F1E8]'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Customers ({customersData?.totalCustomers ?? 0})</span>
                </button>
              )}

              {canViewMessages && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('messages');
                    void onRefreshMessages();
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'messages'
                      ? 'bg-[#C9A45C] text-[#060607]'
                      : 'text-[#9D968B] hover:text-[#F5F1E8]'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Messages ({chatThreads.length})</span>
                  {totalUnreadMessages > 0 && (
                    <span
                      className={`px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        activeTab === 'messages'
                          ? 'bg-[#060607] text-[#C9A45C]'
                          : 'bg-[#C9A45C] text-[#060607]'
                      }`}
                    >
                      {totalUnreadMessages}
                    </span>
                  )}
                </button>
              )}

              {canViewAnalytics && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('analytics');
                    void onRefreshAnalytics();
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'bg-[#C9A45C] text-[#060607]'
                      : 'text-[#9D968B] hover:text-[#F5F1E8]'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>
                    Visits &amp; Orders ({analyticsData?.analytics.totalVisits ?? 0})
                  </span>
                </button>
              )}

              {isMainAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTab('reviews')}
                    className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'reviews'
                        ? 'bg-[#C9A45C] text-[#060607]'
                        : 'text-[#9D968B] hover:text-[#F5F1E8]'
                    }`}
                  >
                    <Star className="h-3.5 w-3.5" />
                    <span>Reviews ({reviews.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('subadmins')}
                    className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'subadmins'
                        ? 'bg-[#C9A45C] text-[#060607]'
                        : 'text-[#9D968B] hover:text-[#F5F1E8]'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Sub-Admins ({subAdmins.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('security')}
                    className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'security'
                        ? 'bg-[#C9A45C] text-[#060607]'
                        : 'text-[#9D968B] hover:text-[#F5F1E8]'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Security, Bank &amp; Socials</span>
                  </button>
                </>
              )}
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-7">
              {!isMainAdmin && !hasAnySubPermission && (
                <div className="mx-auto max-w-md border border-[#2A251D] bg-[#0F0F13] p-8 text-center">
                  <Lock className="mx-auto h-8 w-8 text-[#C9A45C]" />
                  <h3 className="mt-4 font-serif text-xl font-medium text-[#F5F1E8]">
                    No Active Permissions Assigned
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#9D968B]">
                    Your Sub-Admin account (@{session.username}) currently has no modules enabled.
                    Ask the Super Admin to enable permissions for your account.
                  </p>
                </div>
              )}

              {/* TAB 1: PRODUCTS & GLOBAL PRICING */}
              {activeTab === 'products' && canManageProducts && (
                <div className="space-y-6">
                  {analyticsData?.storageMode === 'ephemeral_vercel' && (
                    <div className="flex items-start gap-3 border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <div>
                        <p className="font-semibold text-amber-200">
                          Vercel Blob Storage Not Connected Yet — Connect Once for Permanent Photos &amp; Keys
                        </p>
                        <p className="mt-0.5 text-amber-100/85">
                          Product photos, Admin Key, Sub-Admins, aur prices hamesha save rakhne ke
                          liye{' '}
                          <strong className="text-white">
                            Vercel Dashboard → Storage → Create Database → Blob
                          </strong>{' '}
                          connect karein (ye automatically{' '}
                          <code className="text-[#E2C587]">BLOB_READ_WRITE_TOKEN</code> set kar
                          dega), phir <strong className="text-white">Redeploy</strong> karein.
                        </p>
                      </div>
                    </div>
                  )}

                  {!isMainAdmin && (
                    <div className="flex items-start gap-3 border border-[#2A251D] bg-[#111115] px-4 py-3 text-xs text-[#CFC8BC]">
                      <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                      <span>
                        Signed in as Sub-Admin. You can add, edit, and delete products. WhatsApp
                        number, UBL Bank Account details, and Sub-Admin accounts are strictly locked
                        to the Main Administrator at the database level.
                      </span>
                    </div>
                  )}

                  {/* Quick Uniform Price Tool (Apply Same Price to ALL Perfumes Globally) */}
                  <form
                    onSubmit={handleUniformPriceSubmit}
                    className="flex flex-col gap-4 border border-[#2A251D] bg-[#0F0F13] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <Tag className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />
                      <div>
                        <p className="text-sm font-medium text-[#F5F1E8]">
                          Global Uniform Price (Syncs to Every Visitor)
                        </p>
                        <p className="mt-0.5 text-xs text-[#9D968B]">
                          Set one price once and apply it to all {products.length} perfumes in the
                          cloud — or edit individual products below.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={10000000}
                        value={uniformPriceInput}
                        onChange={(e) => setUniformPriceInput(e.target.value)}
                        placeholder="e.g. 4500"
                        className="min-h-[40px] w-36 border border-[#26231D] bg-[#08080A] px-3 py-2 text-sm text-[#F5F1E8] tabular-nums placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={applyingUniformPrice}
                        className="min-h-[40px] border border-[#C9A45C] bg-[#C9A45C]/15 px-4 py-2 text-xs font-semibold tracking-wider text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        {applyingUniformPrice ? 'Applying...' : 'Apply to All'}
                      </button>
                    </div>
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
                        Perfume Catalog
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#9D968B]">
                        <Cloud className="h-3.5 w-3.5 text-[#C9A45C]" />
                        <span>
                          Every price &amp; photo update saves to server storage and shows live to
                          all users on every device.
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (showProductForm) {
                          resetProductForm();
                          setShowProductForm(false);
                        } else {
                          openAddProductForm();
                        }
                      }}
                      className="inline-flex min-h-[42px] items-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] whitespace-nowrap cursor-pointer"
                    >
                      {showProductForm ? (
                        <>
                          <X className="h-4 w-4" />
                          <span>Close Form</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" />
                          <span>Add New Product</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Add / Edit Product Form */}
                  {showProductForm && (
                    <form
                      onSubmit={handleSaveProduct}
                      className="border border-[#2A261E] bg-[#0F0F13] p-5 sm:p-6"
                    >
                      <div className="flex items-center justify-between border-b border-[#1E1C17] pb-4">
                        <h4 className="font-serif text-xl font-medium text-[#E2C587]">
                          {editingProductId ? 'Edit Perfume Details' : 'Add New Perfume'}
                        </h4>
                        {editingProductId && (
                          <button
                            type="button"
                            onClick={openAddProductForm}
                            className="text-xs text-[#9D968B] underline hover:text-[#F5F1E8] cursor-pointer"
                          >
                            Switch to Add New
                          </button>
                        )}
                      </div>

                      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Perfume Name *
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={120}
                              value={prodName}
                              onChange={(e) => setProdName(e.target.value)}
                              placeholder="Enter perfume name"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Price (PKR) *
                            </label>
                            <input
                              type="number"
                              required
                              min={1}
                              max={10000000}
                              value={prodPrice}
                              onChange={(e) => setProdPrice(e.target.value)}
                              placeholder="7500"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] tabular-nums placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Category *
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={60}
                              list="vynoir-categories"
                              value={prodCategory}
                              onChange={(e) => setProdCategory(e.target.value)}
                              placeholder="e.g. Signature, Eau de Parfum, Luxury"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                            <datalist id="vynoir-categories">
                              {PRESET_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat} />
                              ))}
                            </datalist>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Bottle Size *
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={40}
                              list="vynoir-sizes"
                              value={prodSize}
                              onChange={(e) => setProdSize(e.target.value)}
                              placeholder="100 ml"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                            <datalist id="vynoir-sizes">
                              {PRESET_SIZES.map((sz) => (
                                <option key={sz} value={sz} />
                              ))}
                            </datalist>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Longevity (Optional)
                            </label>
                            <input
                              type="text"
                              maxLength={60}
                              value={prodLongevity}
                              onChange={(e) => setProdLongevity(e.target.value)}
                              placeholder="12+ Hours"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Key Fragrance Notes (Optional)
                            </label>
                            <input
                              type="text"
                              maxLength={300}
                              value={prodNotes}
                              onChange={(e) => setProdNotes(e.target.value)}
                              placeholder="e.g. Top, heart & base notes"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Image URL *
                            </label>
                            <input
                              type="text"
                              value={prodImage}
                              onChange={(e) => setProdImage(e.target.value)}
                              placeholder="Paste image URL or upload below"
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                            <div className="mt-2 flex flex-wrap items-center gap-2.5">
                              <label className="inline-flex items-center gap-1.5 border border-[#C9A45C]/45 bg-[#C9A45C]/10 px-3 py-1.5 text-xs font-medium text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer">
                                {uploadingImage ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {uploadingImage ? 'Uploading...' : 'Upload Photo (Vercel Blob)'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={uploadingImage || deletingImage}
                                  onChange={(ev) => void handleImageFileUpload(ev)}
                                  className="sr-only"
                                />
                              </label>
                              {prodImage.trim() && prodImage.trim() !== VYNOIR_BOTTLE_PATH && (
                                <button
                                  type="button"
                                  disabled={uploadingImage || deletingImage}
                                  onClick={() => void handleRemoveUploadedPhoto()}
                                  className="inline-flex items-center gap-1.5 border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300 transition-colors hover:bg-rose-500 hover:text-white disabled:opacity-50 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>{deletingImage ? 'Deleting...' : 'Delete Photo'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={uploadingImage || deletingImage}
                                onClick={() => void handleRemoveUploadedPhoto()}
                                className="inline-flex items-center gap-1.5 border border-[#2A261F] px-3 py-1.5 text-xs text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] disabled:opacity-50 cursor-pointer"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                <span>Use VYNOIR Signature Photo</span>
                              </button>
                            </div>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#CFC8BC]">
                              Description *
                            </label>
                            <textarea
                              required
                              maxLength={2000}
                              rows={3}
                              value={prodDescription}
                              onChange={(e) => setProdDescription(e.target.value)}
                              placeholder="Describe the scent character, projection, and best occasion..."
                              className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col justify-between lg:col-span-4">
                          <div>
                            <p className="text-xs font-medium text-[#CFC8BC]">Live Bottle Preview</p>
                            <div className="relative mt-2 aspect-[4/5] w-full overflow-hidden border border-[#26231D] bg-[#08080A]">
                              <ProductImage
                                src={prodImage || VYNOIR_BOTTLE_PATH}
                                alt={prodName || 'Perfume preview'}
                              />
                              {uploadingImage && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-xs font-medium text-[#E2C587]">
                                  <Loader2 className="h-6 w-6 animate-spin text-[#C9A45C]" />
                                  <span>Uploading...</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="mt-5 flex items-center gap-2.5">
                            <button
                              type="submit"
                              disabled={savingProduct || uploadingImage || deletingImage}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 bg-[#C9A45C] px-4 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                            >
                              <Check className="h-4 w-4" />
                              <span>
                                {uploadingImage
                                  ? 'Uploading...'
                                  : savingProduct
                                    ? 'Syncing...'
                                    : editingProductId
                                      ? 'Update Product'
                                      : 'Save Product'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                resetProductForm(true);
                                setShowProductForm(false);
                              }}
                              className="min-h-[44px] border border-[#2A261F] px-4 py-2.5 text-xs text-[#9D968B] transition-colors hover:text-[#F5F1E8] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Products List */}
                  <div className="border border-[#1E1C17] bg-[#0D0D10]">
                    {products.length === 0 ? (
                      <div className="p-12 text-center">
                        <p className="font-serif text-xl text-[#F5F1E8]">No products in catalog</p>
                        <p className="mt-1 text-xs text-[#9D968B]">
                          Add your first VYNOIR fragrance using the button above.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#1A1814]">
                        {products.map((product) => (
                          <div
                            key={product.id}
                            className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <div className="h-16 w-14 shrink-0 overflow-hidden border border-[#24211B] bg-[#121216]">
                                <ProductImage
                                  src={product.image}
                                  alt={product.name}
                                  tone={product.imageTone}
                                />
                              </div>
                              <div className="min-w-0">
                                <h4 className="truncate font-serif text-lg font-medium text-[#F5F1E8]">
                                  {product.name}
                                </h4>
                                <p className="mt-0.5 text-xs text-[#9D968B]">
                                  {product.category} · {product.size} ·{' '}
                                  <span className="font-semibold text-[#E2C587] tabular-nums">
                                    {formatPKR(product.price)}
                                  </span>
                                </p>
                                <p className="mt-1 line-clamp-1 text-xs text-[#7D776D]">
                                  {product.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditProductForm(product)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#2A261F] px-3.5 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProduct(product)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#2A261F] px-3.5 py-2 text-xs font-medium text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB: PER-CITY DELIVERY CHARGES (MAIN ADMIN ONLY) */}
              {activeTab === 'delivery' && isMainAdmin && (
                <div className="mx-auto max-w-3xl space-y-6">
                  <div className="border border-[#1E1C17] bg-[#0D0D10] p-5 sm:p-6">
                    <div className="flex items-center gap-2.5">
                      <Truck className="h-5 w-5 text-[#C9A45C]" />
                      <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
                        City Delivery Charges
                      </h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
                      Har city ke alag delivery charges (PKR) set karein. Customer jab checkout me
                      apna city select karega, wahi delivery charge automatically total me add ho
                      jayega. Kisi city me Free Delivery rakhni ho to charge <strong className="text-[#F5F1E8]">0</strong> kar dein.
                    </p>

                    {/* Add New City Row */}
                    <div className="mt-5 grid grid-cols-1 gap-3 border border-[#24211B] bg-[#08080A] p-4 sm:grid-cols-12 sm:items-end">
                      <div className="sm:col-span-6">
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Add New City
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={newCityNameInput}
                          onChange={(e) => setNewCityNameInput(e.target.value)}
                          placeholder="e.g. Bahawalpur, Abbottabad, Gujrat..."
                          className="mt-1.5 min-h-[40px] w-full border border-[#26231D] bg-[#0D0D10] px-3 py-2 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Charge (PKR)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={newCityChargeInput}
                          onChange={(e) => setNewCityChargeInput(e.target.value)}
                          placeholder="250"
                          className="mt-1.5 min-h-[40px] w-full border border-[#26231D] bg-[#0D0D10] px-3 py-2 text-sm text-[#F5F1E8] tabular-nums placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          onClick={() => {
                            const cleanCity = newCityNameInput.trim().slice(0, 60);
                            const numericCharge = Math.round(Number(newCityChargeInput));
                            if (!cleanCity) {
                              onNotify('error', 'City name required', 'Please enter a city name.');
                              return;
                            }
                            if (!Number.isFinite(numericCharge) || numericCharge < 0 || numericCharge > 100000) {
                              onNotify('error', 'Invalid charge', 'Enter 0 or a valid PKR amount.');
                              return;
                            }
                            if (
                              cityChargesList.some(
                                (item) => item.city.toLowerCase() === cleanCity.toLowerCase()
                              )
                            ) {
                              onNotify(
                                'error',
                                'City already exists',
                                `${cleanCity} pehle se list me maujood hai. Uska rate neeche se edit kar lein.`
                              );
                              return;
                            }
                            setCityChargesList((prev) => [
                              ...prev,
                              { city: cleanCity, charge: numericCharge },
                            ]);
                            setNewCityNameInput('');
                            setNewCityChargeInput('250');
                          }}
                          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 border border-[#C9A45C] bg-[#C9A45C]/15 px-4 py-2 text-xs font-semibold tracking-wider text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add City</span>
                        </button>
                      </div>
                    </div>

                    {/* Editable Per-City Charges List */}
                    <div className="mt-5 divide-y divide-[#1A1814] border border-[#1E1C17] bg-[#08080A]">
                      {cityChargesList.length === 0 ? (
                        <p className="p-6 text-center text-xs text-[#9D968B]">
                          No cities added yet. Add a city above to set custom delivery charges.
                        </p>
                      ) : (
                        cityChargesList.map((entry, idx) => (
                          <div
                            key={`${entry.city}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-[#F5F1E8]">{entry.city}</p>
                              <p className="text-[11px] text-[#8A8377] tabular-nums">
                                {entry.charge === 0 ? 'Free Delivery' : formatPKR(entry.charge)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs text-[#9D968B]">Rs.</span>
                              <input
                                type="number"
                                min={0}
                                max={100000}
                                aria-label={`Delivery charge for ${entry.city}`}
                                value={entry.charge}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const parsed = raw === '' ? 0 : Math.max(0, Math.min(100000, Math.round(Number(raw) || 0)));
                                  setCityChargesList((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, charge: parsed } : item
                                    )
                                  );
                                }}
                                className="min-h-[38px] w-28 border border-[#26231D] bg-[#0D0D10] px-3 py-1.5 text-sm text-[#F5F1E8] tabular-nums focus:border-[#C9A45C] focus:outline-none"
                              />
                              <button
                                type="button"
                                aria-label={`Remove ${entry.city}`}
                                onClick={() =>
                                  setCityChargesList((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="inline-flex h-[38px] w-[38px] items-center justify-center border border-[#26231D] text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Default Other-City Rate & Free Delivery Threshold */}
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Other Cities Default Charge (PKR)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={defaultDeliveryInput}
                          onChange={(e) => setDefaultDeliveryInput(e.target.value)}
                          placeholder="250"
                          className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] tabular-nums focus:border-[#C9A45C] focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-[#8A8377]">
                          Jo city list me na ho uske liye ye charge lagega.
                        </p>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Free Delivery Above (PKR)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          value={freeThresholdInput}
                          onChange={(e) => setFreeThresholdInput(e.target.value)}
                          placeholder="10000"
                          className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] tabular-nums focus:border-[#C9A45C] focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-[#8A8377]">
                          0 rakhein to free delivery off rahegi aur har order pe city charge lagega.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingDelivery}
                      onClick={async () => {
                        const defCharge = Math.max(
                          0,
                          Math.min(100000, Math.round(Number(defaultDeliveryInput) || 0))
                        );
                        const freeLimit = Math.max(
                          0,
                          Math.min(1000000, Math.round(Number(freeThresholdInput) || 0))
                        );
                        setSavingDelivery(true);
                        try {
                          await onUpdateSettings({
                            ...settings,
                            cityDeliveryCharges: cityChargesList.map((c) => ({
                              city: c.city.trim(),
                              charge: Math.max(0, Math.min(100000, Math.round(Number(c.charge) || 0))),
                            })),
                            defaultDeliveryCharge: defCharge,
                            freeDeliveryThreshold: freeLimit,
                          });
                        } finally {
                          setSavingDelivery(false);
                        }
                      }}
                      className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {savingDelivery ? 'Saving Delivery Charges...' : 'Save City Delivery Charges'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB: REGISTERED & LOGGED-IN CUSTOMERS (MAIN ADMIN ONLY) */}
              {activeTab === 'customers' && isMainAdmin && (
                <AdminCustomersPanel
                  data={customersData}
                  loading={loadingCustomers}
                  onRefresh={onRefreshCustomers}
                  onDeleteCustomer={onDeleteCustomer}
                />
              )}

              {/* TAB: PRIVATE CUSTOMER MESSAGES (SUPER ADMIN OR PERMITTED SUB-ADMIN) */}
              {activeTab === 'messages' && canViewMessages && (
                <AdminMessagesPanel
                  threads={chatThreads}
                  loading={loadingMessages}
                  canDelete={isMainAdmin}
                  onRefresh={onRefreshMessages}
                  onMarkThreadRead={onMarkThreadRead}
                  onReplyMessage={onReplyCustomerMessage}
                  onDeleteThread={onDeleteChatThread}
                />
              )}

              {/* TAB: VISITS, CLICKS & CUSTOMER ORDERS (SUPER ADMIN OR PERMITTED SUB-ADMIN) */}
              {activeTab === 'analytics' && canViewAnalytics && (
                <AdminAnalyticsPanel
                  data={analyticsData}
                  loading={loadingAnalytics}
                  canManageDestructive={isMainAdmin}
                  onRefresh={onRefreshAnalytics}
                  onDeleteOrder={onDeleteCustomerOrder}
                  onResetAnalytics={onResetAnalytics}
                />
              )}

              {/* TAB: REVIEWS MANAGEMENT (MAIN ADMIN ONLY) */}
              {activeTab === 'reviews' && isMainAdmin && (
                <AdminReviewsPanel
                  reviews={reviews}
                  products={products}
                  onAddReview={onAddAdminReview}
                  onUpdateReview={onUpdateAdminReview}
                  onDeleteReview={onDeleteAdminReview}
                />
              )}

              {/* TAB 2: SUB-ADMIN MANAGEMENT (MAIN ADMIN ONLY · SALTED HASHED PASSWORDS) */}
              {activeTab === 'subadmins' && isMainAdmin && (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <form
                      onSubmit={handleCreateSubAdminSubmit}
                      className="border border-[#1E1C17] bg-[#0D0D10] p-6"
                    >
                      <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
                        Create Sub-Admin Login
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
                        Saved on server with a salted cryptographic password hash (never plain
                        text). Sub-Admins log in from any device with just their Username &amp;
                        Password.
                      </p>

                      <div className="mt-5 space-y-4">
                        <div>
                          <label className="block text-xs font-medium text-[#CFC8BC]">
                            Sub-Admin Username *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={40}
                            value={newSubUsername}
                            onChange={(e) => setNewSubUsername(e.target.value)}
                            placeholder="e.g. lahore_manager"
                            className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#CFC8BC]">
                            Password (Stored Hashed Only) *
                          </label>
                          <div className="relative mt-1.5">
                            <input
                              type={showNewSubPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              maxLength={100}
                              value={newSubPassword}
                              onChange={(e) => setNewSubPassword(e.target.value)}
                              placeholder="Choose a strong password (min 6 chars)"
                              className="w-full border border-[#26231D] bg-[#08080A] py-2.5 pr-11 pl-3.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewSubPassword((prev) => !prev)}
                              aria-label={showNewSubPassword ? 'Hide password' : 'Show password'}
                              className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                            >
                              {showNewSubPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#CFC8BC]">
                            Name / Role Label *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={newSubLabel}
                            onChange={(e) => setNewSubLabel(e.target.value)}
                            placeholder="e.g. Lahore Store Manager"
                            className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                          />
                        </div>

                        {/* Granular Permissions */}
                        <div className="border-t border-[#1E1C17] pt-4">
                          <p className="text-xs font-medium text-[#CFC8BC]">
                            Assigned Permissions
                          </p>
                          <div className="mt-2.5 space-y-2">
                            {SUB_ADMIN_PERMISSION_META.map((perm) => (
                              <label
                                key={perm.key}
                                className="flex items-start gap-2.5 border border-[#221F1A] bg-[#09090C] p-2.5 cursor-pointer hover:border-[#C9A45C]/50"
                              >
                                <input
                                  type="checkbox"
                                  checked={newSubPermissions[perm.key]}
                                  onChange={(e) =>
                                    setNewSubPermissions((prev) => ({
                                      ...prev,
                                      [perm.key]: e.target.checked,
                                    }))
                                  }
                                  className="mt-0.5 h-4 w-4 accent-[#C9A45C]"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-[#F5F1E8]">
                                    {perm.label}
                                  </p>
                                  <p className="text-[11px] text-[#8A8377]">{perm.description}</p>
                                </div>
                              </label>
                            ))}
                          </div>
                        </div>

                        {/* Initial Active/Inactive Status */}
                        <div className="flex items-center justify-between border border-[#221F1A] bg-[#09090C] px-3.5 py-2.5">
                          <div>
                            <p className="text-xs font-medium text-[#F5F1E8]">Initial Status</p>
                            <p className="text-[11px] text-[#8A8377]">
                              Inactive accounts are blocked from logging in immediately.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNewSubActive((prev) => !prev)}
                            className={`border px-3 py-1.5 text-[11px] font-semibold tracking-wider cursor-pointer transition-colors ${
                              newSubActive
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                : 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {newSubActive ? 'ACTIVE' : 'INACTIVE'}
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={creatingSubAdmin}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>
                            {creatingSubAdmin
                              ? 'Creating Sub-Admin...'
                              : 'Create Sub-Admin Account'}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="border border-[#1E1C17] bg-[#0D0D10]">
                      <div className="border-b border-[#1E1C17] px-6 py-4">
                        <h3 className="font-serif text-xl font-medium text-[#F5F1E8]">
                          Administrator Accounts
                        </h3>
                        <p className="mt-0.5 text-xs text-[#9D968B]">
                          Toggle Active/Inactive status or edit permissions live for every Sub-Admin.
                        </p>
                      </div>

                      <div className="divide-y divide-[#1A1814]">
                        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111115]/60 px-6 py-4">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#E2C587]">
                              Main Administrator (Owner)
                            </p>
                            <p className="mt-0.5 text-xs text-[#9D968B]">
                              Protected with Main Admin Key · Full Store &amp; Team Access
                            </p>
                          </div>
                          <span className="border border-[#C9A45C]/40 bg-[#C9A45C]/10 px-2.5 py-1 text-[11px] font-medium text-[#E2C587]">
                            ADMIN KEY PROTECTED
                          </span>
                        </div>

                        {subAdmins.length === 0 ? (
                          <div className="px-6 py-10 text-center">
                            <p className="text-sm text-[#CFC8BC]">No sub-admins created yet.</p>
                            <p className="mt-1 text-xs text-[#7D776D]">
                              Create a username, hashed password, and permissions on the left.
                            </p>
                          </div>
                        ) : (
                          subAdmins.map((sa) => {
                            const origin =
                              typeof window !== 'undefined'
                                ? window.location.origin
                                : 'https://vynoir.store';
                            const subLoginUrl = `${origin}/admin?mode=sub`;
                            const inviteText = `Assalam-o-Alaikum ${sa.label}! Your VYNOIR Perfume Sub-Admin login is ready.\n\nOpen this link on any phone or laptop:\n${subLoginUrl}\n\nUsername: ${sa.username}\n(Use the password shared with you to log in from any device.)`;
                            const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
                              inviteText
                            )}`;
                            const isBusy = updatingSubId === sa.id;
                            const isResettingThis = resettingSubId === sa.id;

                            return (
                              <div key={sa.id} className="space-y-3.5 px-6 py-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-medium text-[#F5F1E8]">
                                        {sa.label}
                                      </p>
                                      <span
                                        className={`border px-2 py-0.5 text-[10px] font-semibold tracking-wider ${
                                          sa.active
                                            ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                                            : 'border-rose-500/45 bg-rose-500/12 text-rose-300'
                                        }`}
                                      >
                                        {sa.active ? 'ACTIVE' : 'INACTIVE'}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 font-mono text-xs text-[#E2C587]">
                                      @{sa.username}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-[#7D776D]">
                                      Server Account · Salted Hash · Added{' '}
                                      {new Date(sa.createdAt).toLocaleDateString('en-PK')}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleToggleSubAdminActive(sa)}
                                      className={`inline-flex min-h-[34px] items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                        sa.active
                                          ? 'border-amber-500/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                                          : 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                      }`}
                                    >
                                      <Power className="h-3.5 w-3.5" />
                                      <span>{sa.active ? 'Set Inactive' : 'Set Active'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        if (isResettingThis) {
                                          setResettingSubId(null);
                                          setResetSubPasswordInput('');
                                        } else {
                                          setResettingSubId(sa.id);
                                          setResetSubPasswordInput('');
                                        }
                                      }}
                                      className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#2A261F] px-2.5 py-1.5 text-xs text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer disabled:opacity-50"
                                    >
                                      <KeyRound className="h-3.5 w-3.5" />
                                      <span>Reset Password</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await navigator.clipboard.writeText(subLoginUrl);
                                          onNotify(
                                            'success',
                                            'Sub-Admin login link copied',
                                            `Send to @${sa.username} to log in from any device.`
                                          );
                                        } catch {
                                          onNotify('info', 'Sub-Admin Login Link', subLoginUrl);
                                        }
                                      }}
                                      className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#C9A45C]/45 bg-[#C9A45C]/10 px-2.5 py-1.5 text-xs text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer"
                                    >
                                      <Copy className="h-3.5 w-3.5" />
                                      <span>Copy Link</span>
                                    </button>

                                    <a
                                      href={whatsappShareUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#25D366]/45 bg-[#25D366]/10 px-2.5 py-1.5 text-xs text-[#6EE7A0] transition-colors hover:bg-[#25D366]/20"
                                    >
                                      <WhatsAppIcon className="h-3.5 w-3.5" />
                                      <span>Invite</span>
                                    </a>

                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSubAdmin(sa)}
                                      className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#2A261F] px-2.5 py-1.5 text-xs text-[#9D968B] transition-colors hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Revoke</span>
                                    </button>
                                  </div>
                                </div>

                                {isResettingThis && (
                                  <form
                                    onSubmit={async (ev) => {
                                      ev.preventDefault();
                                      const nextPass = resetSubPasswordInput.trim();
                                      if (nextPass.length < 6) {
                                        onNotify(
                                          'error',
                                          'Password too short',
                                          'Password kam az kam 6 characters ka hona chahiye.'
                                        );
                                        return;
                                      }
                                      setUpdatingSubId(sa.id);
                                      try {
                                        await onUpdateSubAdmin(sa.id, { newPassword: nextPass });
                                        setResettingSubId(null);
                                        setResetSubPasswordInput('');
                                      } finally {
                                        setUpdatingSubId(null);
                                      }
                                    }}
                                    className="flex flex-wrap items-center gap-2 border border-[#26231D] bg-[#08080A] p-3"
                                  >
                                    <input
                                      type="text"
                                      required
                                      minLength={6}
                                      maxLength={100}
                                      value={resetSubPasswordInput}
                                      onChange={(ev) => setResetSubPasswordInput(ev.target.value)}
                                      placeholder={`New password for @${sa.username} (min 6 chars)`}
                                      className="min-h-[36px] flex-1 border border-[#26231D] bg-[#0D0D10] px-3 py-1.5 text-xs text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                                    />
                                    <button
                                      type="submit"
                                      disabled={isBusy}
                                      className="min-h-[36px] bg-[#C9A45C] px-3.5 py-1.5 text-xs font-semibold text-[#060607] hover:bg-[#E2C587] disabled:opacity-50 cursor-pointer"
                                    >
                                      Save Password
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setResettingSubId(null);
                                        setResetSubPasswordInput('');
                                      }}
                                      className="min-h-[36px] border border-[#26231D] px-3 py-1.5 text-xs text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </form>
                                )}

                                {/* Live Permission Switches */}
                                <div className="flex flex-wrap items-center gap-2 border-t border-[#181612] pt-2.5">
                                  <span className="text-[11px] font-medium text-[#8A8377] mr-1">
                                    Permissions:
                                  </span>
                                  {SUB_ADMIN_PERMISSION_META.map((perm) => {
                                    const enabled = Boolean(sa.permissions?.[perm.key]);
                                    return (
                                      <button
                                        key={perm.key}
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleToggleSubAdminPermission(sa, perm.key)
                                        }
                                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                          enabled
                                            ? 'border-[#C9A45C]/60 bg-[#C9A45C]/15 text-[#E2C587]'
                                            : 'border-[#24211B] bg-[#08080A] text-[#6D685F] hover:text-[#CFC8BC]'
                                        }`}
                                      >
                                        <Check
                                          className={`h-3 w-3 ${
                                            enabled ? 'opacity-100' : 'opacity-25'
                                          }`}
                                        />
                                        <span>{perm.shortLabel}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: WHATSAPP, BANK, SOCIAL & ADMIN KEY SETTINGS (MAIN ADMIN ONLY) */}
              {activeTab === 'security' && isMainAdmin && (
                <>
                  <form
                    onSubmit={handleSaveStoreSettings}
                    className="mx-auto max-w-2xl border border-[#1E1C17] bg-[#0D0D10] p-6"
                  >
                    <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
                      WhatsApp, Bank Account &amp; Social Settings
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
                      Synced live on the server so every visitor sees your updated WhatsApp number,
                      UBL bank account, and social links immediately. Sub-Admins cannot edit these
                      fields.
                    </p>

                  <div className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#CFC8BC]">
                        WhatsApp Order Number *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={30}
                        value={whatsappInput}
                        onChange={(e) => setWhatsappInput(e.target.value)}
                        placeholder="03027274010"
                        className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] tabular-nums placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Bank Name *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={bankNameInput}
                          onChange={(e) => setBankNameInput(e.target.value)}
                          placeholder="UBL (United Bank Limited)"
                          className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Account Title *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={bankAccountTitleInput}
                          onChange={(e) => setBankAccountTitleInput(e.target.value)}
                          placeholder="VYNOIR Perfume"
                          className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#CFC8BC]">
                        Bank Account Number *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={bankAccountNumberInput}
                        onChange={(e) => setBankAccountNumberInput(e.target.value)}
                        placeholder="0553390397223"
                        className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 font-mono text-sm text-[#F5F1E8] tabular-nums placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          EasyPaisa / JazzCash Label (Optional)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={walletNameInput}
                          onChange={(e) => setWalletNameInput(e.target.value)}
                          placeholder="e.g. JazzCash / EasyPaisa"
                          className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Mobile Wallet Number (Optional)
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={walletNumberInput}
                          onChange={(e) => setWalletNumberInput(e.target.value)}
                          placeholder="e.g. 03027274010"
                          className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 font-mono text-sm text-[#F5F1E8] tabular-nums placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Instagram Handle or Profile Link
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          value={instagramInput}
                          onChange={(e) => setInstagramInput(e.target.value)}
                          placeholder="vynoir.perfume or https://instagram.com/..."
                          className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Contact Email
                        </label>
                        <input
                          type="email"
                          maxLength={120}
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="concierge@vynoir.store"
                          className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#CFC8BC]">
                        Cities / Location Line
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={cityInput}
                        onChange={(e) => setCityInput(e.target.value)}
                        placeholder="Lahore · Karachi · Islamabad"
                        className="mt-1.5 w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="min-h-[44px] w-full bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
                    >
                      {savingSettings ? 'Saving...' : 'Save All Account & Social Details'}
                    </button>
                  </div>
                </form>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const cur = currentKeyInput.trim();
                    const next = newKeyInput.trim();
                    if (!cur || next.length < 4) {
                      onNotify('error', 'Invalid Admin Key', 'New Admin Key kam az kam 4 characters ka hona chahiye.');
                      return;
                    }
                    if (next !== confirmNewKeyInput.trim()) {
                      onNotify('error', 'Key Mismatch', 'New Admin Key aur Confirm Key match nahi kar rahin.');
                      return;
                    }
                    setChangingAdminKey(true);
                    try {
                      const ok = await onChangeAdminKey(cur, next);
                      if (ok) {
                        setCurrentKeyInput('');
                        setNewKeyInput('');
                        setConfirmNewKeyInput('');
                      }
                    } finally {
                      setChangingAdminKey(false);
                    }
                  }}
                  className="mx-auto mt-6 max-w-2xl border border-[#26221A] bg-[#0D0D10] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-5 w-5 text-[#C9A45C]" />
                      <h3 className="font-serif text-xl font-medium text-[#F5F1E8]">
                        Main Admin Key Security
                      </h3>
                    </div>
                    <span className="border border-emerald-500/45 bg-emerald-500/12 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-emerald-300">
                      ADMIN KEY PROTECTED
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#9D968B]">
                    Main Admin access opens directly with your Admin Key. You can update your Admin
                    Key anytime below (if <code className="text-[#E2C587]">ADMIN_KEY</code> is set in
                    server environment variables, update it there).
                  </p>

                  <div className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-[#CFC8BC]">
                        Current Admin Key *
                      </label>
                      <input
                        type="password"
                        required
                        value={currentKeyInput}
                        onChange={(e) => setCurrentKeyInput(e.target.value)}
                        placeholder="Enter current Admin Key"
                        className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          New Admin Key *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={newKeyInput}
                          onChange={(e) => setNewKeyInput(e.target.value)}
                          placeholder="Enter new Admin Key"
                          className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#CFC8BC]">
                          Confirm New Admin Key *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={confirmNewKeyInput}
                          onChange={(e) => setConfirmNewKeyInput(e.target.value)}
                          placeholder="Re-enter new Admin Key"
                          className="mt-1.5 min-h-[42px] w-full border border-[#26231D] bg-[#08080A] px-3.5 py-2 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={changingAdminKey}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#C9A45C]/65 bg-[#C9A45C]/12 px-5 py-2 text-xs font-semibold tracking-wider text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] disabled:opacity-60 cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>{changingAdminKey ? 'Updating Admin Key...' : 'Update Main Admin Key'}</span>
                    </button>
                  </div>
                </form>
                </>
              )}
            </div>

            {/* Inline Delete Confirmation Overlay (Product) */}
            <AnimatePresence>
              {confirmDeleteProduct && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
                >
                  <div className="w-full max-w-sm border border-[#2F2A22] bg-[#101014] p-6 shadow-2xl">
                    <div className="flex items-center gap-3 text-rose-400">
                      <ShieldAlert className="h-5 w-5 shrink-0" />
                      <h4 className="font-serif text-xl text-[#F5F1E8]">Delete Product?</h4>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#9D968B]">
                      Are you sure you want to permanently remove{' '}
                      <span className="font-medium text-[#F5F1E8]">
                        {confirmDeleteProduct.name}
                      </span>{' '}
                      for all storefront visitors?
                    </p>
                    <div className="mt-6 flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProduct(null)}
                        className="min-h-[40px] border border-[#2A261F] px-4 py-2 text-xs text-[#CFC8BC] transition-colors hover:text-[#F5F1E8] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const targetId = confirmDeleteProduct.id;
                          setConfirmDeleteProduct(null);
                          await onDeleteProduct(targetId);
                          if (editingProductId === targetId) {
                            resetProductForm();
                            setShowProductForm(false);
                          }
                        }}
                        className="min-h-[40px] bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Inline Delete Confirmation Overlay (Sub-Admin) */}
            <AnimatePresence>
              {confirmDeleteSubAdmin && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
                >
                  <div className="w-full max-w-sm border border-[#2F2A22] bg-[#101014] p-6 shadow-2xl">
                    <div className="flex items-center gap-3 text-rose-400">
                      <ShieldAlert className="h-5 w-5 shrink-0" />
                      <h4 className="font-serif text-xl text-[#F5F1E8]">Revoke Sub-Admin?</h4>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#9D968B]">
                      Revoke catalog access for{' '}
                      <span className="font-medium text-[#F5F1E8]">
                        @{confirmDeleteSubAdmin.username} ({confirmDeleteSubAdmin.label})
                      </span>
                      ? They will be logged out immediately on all devices.
                    </p>
                    <div className="mt-6 flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSubAdmin(null)}
                        className="min-h-[40px] border border-[#2A261F] px-4 py-2 text-xs text-[#CFC8BC] transition-colors hover:text-[#F5F1E8] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const targetId = confirmDeleteSubAdmin.id;
                          setConfirmDeleteSubAdmin(null);
                          await onDeleteSubAdmin(targetId);
                        }}
                        className="min-h-[40px] bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
                      >
                        Revoke Access
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
