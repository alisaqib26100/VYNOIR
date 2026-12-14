import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatPKR, toWhatsAppDigits } from '../data/defaults';
import { Product, StoreSettings } from '../types';
import { recordCustomerOrder, trackAnalyticsEvent } from '../utils/analytics';
import { ProductImage } from './ProductImage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ProductDetailModalProps {
  product: Product | null;
  settings: StoreSettings;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  settings,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  const cleanPhone = toWhatsAppDigits(settings.whatsappNumber);
  const directWhatsappUrl = product
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        `Assalam-o-Alaikum VYNOIR!\n\nI would like to order:\n• ${product.name} (${product.size}) × ${quantity}\n• Total: ${formatPKR(
          product.price * quantity
        )}\n\nPlease confirm Cash on Delivery details.`
      )}`
    : '#';

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          {/* Modal Dialog */}
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto border border-[#26231D] bg-[#0B0B0E] shadow-2xl md:grid-cols-12"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="absolute top-4 right-4 z-20 inline-flex h-10 w-10 items-center justify-center border border-[#2A261F] bg-[#0B0B0E]/90 text-[#F5F1E8] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Left Visual Showcase */}
            <div className="relative aspect-[4/4] w-full bg-[#111115] md:col-span-6 md:aspect-auto md:min-h-[520px]">
              <ProductImage
                src={product.image}
                alt={product.name}
                tone={product.imageTone}
              />
            </div>

            {/* Right Contiguous Purchase Module */}
            <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
              <div>
                <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-[#C9A45C]">
                  <span>{product.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Eau de Parfum</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.size}</span>
                </div>

                <h2
                  id="product-modal-title"
                  className="mt-3 font-serif text-3xl font-medium leading-tight text-[#F5F1E8] sm:text-4xl"
                >
                  {product.name}
                </h2>

                <p className="mt-4 text-2xl font-semibold text-[#E2C587] tabular-nums">
                  {formatPKR(product.price)}
                </p>

                <p className="mt-5 text-sm leading-relaxed text-[#B6AFA3]">
                  {product.description}
                </p>

                {/* Specification Rows */}
                <dl className="mt-6 divide-y divide-[#1D1B17] border-y border-[#1D1B17] text-sm">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-[#9D968B]">Bottle Size</dt>
                    <dd className="font-medium text-[#F5F1E8]">{product.size}</dd>
                  </div>
                  {product.notes && (
                    <div className="flex items-start justify-between gap-4 py-3">
                      <dt className="shrink-0 text-[#9D968B]">Key Notes</dt>
                      <dd className="text-right font-medium text-[#F5F1E8]">{product.notes}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-[#9D968B]">Longevity</dt>
                    <dd className="font-medium text-[#F5F1E8]">
                      {product.longevity || '12+ Hours'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-[#9D968B]">Payment</dt>
                    <dd className="text-right font-medium text-[#F5F1E8]">
                      COD & {settings.bankName.split(' ')[0]} Bank Transfer
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Quantity & Primary Actions */}
              <div className="mt-7 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="inline-flex h-12 items-center border border-[#28251F] bg-[#111115]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-full w-11 items-center justify-center text-[#CFC8BC] transition-colors hover:text-[#C9A45C] cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-medium text-[#F5F1E8] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      aria-label="Increase quantity"
                      className="flex h-full w-11 items-center justify-center text-[#CFC8BC] transition-colors hover:text-[#C9A45C] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, quantity);
                      onClose();
                    }}
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 bg-[#C9A45C] px-5 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587] whitespace-nowrap cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>Add to Cart · {formatPKR(product.price * quantity)}</span>
                  </button>
                </div>

                <a
                  href={directWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    const ref = `VYN-${Math.floor(1000 + Math.random() * 9000)}`;
                    trackAnalyticsEvent('whatsapp_click', {
                      label: `Direct Order: ${product.name}`,
                      productId: product.id,
                      productName: product.name,
                    });
                    recordCustomerOrder({
                      orderRef: ref,
                      customerName: 'Direct WhatsApp Inquiry',
                      customerPhone: 'Shared on WhatsApp',
                      customerAddress: 'Shared on WhatsApp',
                      paymentMethod: 'cod',
                      itemsSummary: `${product.name} (${product.size}) × ${quantity}`,
                      itemCount: quantity,
                      totalPKR: product.price * quantity,
                    });
                  }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 border border-[#2A261F] px-5 text-sm font-medium text-[#F5F1E8] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587]"
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                  <span>Direct Order via WhatsApp</span>
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
