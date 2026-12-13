import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Landmark,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatPakistanPhone, formatPKR, toWhatsAppDigits } from '../data/defaults';
import { CartItem, StoreSettings } from '../types';
import { ProductImage } from './ProductImage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const FREE_SHIPPING_THRESHOLD = 10000;
const STANDARD_SHIPPING_FEE = 250;

export function CartDrawer({
  isOpen,
  items,
  settings,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onNotify,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'bank'>('cod');
  const [copied, setCopied] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [placedOrderRef, setPlacedOrderRef] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPlacedOrderRef(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const shippingFee =
    items.length === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const grandTotal = subtotal + shippingFee;
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const buildOrderMessage = (orderRef?: string) => {
    const lines = [
      `Assalam-o-Alaikum VYNOIR Perfume!`,
      orderRef ? `Order Ref: ${orderRef}` : '',
      ``,
      `*New Perfume Order:*`,
      ...items.map(
        (item, index) =>
          `${index + 1}. ${item.product.name} (${item.product.size}) × ${
            item.quantity
          } — ${formatPKR(item.product.price * item.quantity)}`
      ),
      ``,
      `Subtotal: ${formatPKR(subtotal)}`,
      `Delivery: ${shippingFee === 0 ? 'Complimentary (Free)' : formatPKR(shippingFee)}`,
      `*Total Payable: ${formatPKR(grandTotal)}*`,
      `Payment Method: ${
        paymentMethod === 'bank'
          ? `Bank Transfer (${settings.bankName} · A/C ${settings.bankAccountNumber})`
          : 'Cash on Delivery (COD)'
      }`,
    ];

    if (customerName.trim() || customerPhone.trim() || customerAddress.trim()) {
      lines.push(``);
      lines.push(`*Customer Delivery Details:*`);
      if (customerName.trim()) lines.push(`Name: ${customerName.trim()}`);
      if (customerPhone.trim()) lines.push(`Phone: ${customerPhone.trim()}`);
      if (customerAddress.trim()) lines.push(`Address: ${customerAddress.trim()}`);
    }

    return lines.filter((line, i) => !(i === 1 && line === '')).join('\n');
  };

  const cleanPhone = toWhatsAppDigits(settings.whatsappNumber);
  const displayPhone = formatPakistanPhone(settings.whatsappNumber);
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    buildOrderMessage()
  )}`;

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(settings.bankAccountNumber);
      setCopiedAccount(true);
      onNotify(
        'success',
        'Account number copied',
        `${settings.bankName}: ${settings.bankAccountNumber}`
      );
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      onNotify('error', 'Clipboard unavailable', `Account: ${settings.bankAccountNumber}`);
    }
  };

  const handleCopyOrder = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderMessage());
      setCopied(true);
      onNotify('success', 'Order summary copied', 'Paste it directly into WhatsApp if needed.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'Clipboard unavailable', 'Please use the WhatsApp Order button directly.');
    }
  };

  const handleWhatsAppOrderClick = () => {
    const ref = `VYN-${Math.floor(1000 + Math.random() * 9000)}`;
    setPlacedOrderRef(ref);
    onNotify(
      'success',
      `WhatsApp checkout opened (${ref})`,
      'Complete sending the pre-filled message in WhatsApp.'
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Slide-Over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#24211B] bg-[#09090B] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#1D1B17] px-6 py-5">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#F5F1E8]">Your Bag</h2>
                <p className="mt-0.5 text-xs text-[#9D968B] tabular-nums">
                  {totalCount} {totalCount === 1 ? 'bottle' : 'bottles'} selected
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shopping bag"
                className="inline-flex h-10 w-10 items-center justify-center border border-[#24211B] text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-14 w-14 items-center justify-center border border-[#24211B] bg-[#111115] text-[#C9A45C]">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-serif text-2xl text-[#F5F1E8]">Your bag is empty</h3>
                  <p className="mt-2 max-w-xs text-sm text-[#9D968B]">
                    Explore our signature long-lasting Eau de Parfum fragrances and add your
                    favorites to order via WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 bg-[#C9A45C] px-6 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] cursor-pointer"
                  >
                    Browse Collection
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Free Shipping Progress Note */}
                  <div className="border-b border-[#1D1B17] pb-4 text-xs text-[#9D968B]">
                    {subtotal >= FREE_SHIPPING_THRESHOLD ? (
                      <p className="text-[#E2C587]">
                        Complimentary nationwide express delivery unlocked.
                      </p>
                    ) : (
                      <p className="tabular-nums">
                        Add {formatPKR(FREE_SHIPPING_THRESHOLD - subtotal)} more for complimentary
                        nationwide delivery.
                      </p>
                    )}
                  </div>

                  {/* Cart Item List */}
                  <ul className="divide-y divide-[#1A1814]">
                    {items.map(({ product, quantity }) => (
                      <li key={product.id} className="flex gap-4 py-4 first:pt-0">
                        <div className="h-24 w-20 shrink-0 overflow-hidden border border-[#221F1A] bg-[#111115]">
                          <ProductImage
                            src={product.image}
                            alt={product.name}
                            tone={product.imageTone}
                          />
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-serif text-lg font-medium text-[#F5F1E8]">
                                {product.name}
                              </h3>
                              <p className="text-xs text-[#9D968B]">
                                {product.category} · {product.size}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(product.id)}
                              aria-label={`Remove ${product.name}`}
                              className="p-1 text-[#7D776D] transition-colors hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center border border-[#26231D] bg-[#101014]">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(product.id, -1)}
                                aria-label={`Decrease quantity of ${product.name}`}
                                className="flex h-8 w-8 items-center justify-center text-[#CFC8BC] transition-colors hover:text-[#C9A45C] cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs font-medium text-[#F5F1E8] tabular-nums">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(product.id, 1)}
                                aria-label={`Increase quantity of ${product.name}`}
                                className="flex h-8 w-8 items-center justify-center text-[#CFC8BC] transition-colors hover:text-[#C9A45C] cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <span className="text-sm font-semibold text-[#E2C587] tabular-nums">
                              {formatPKR(product.price * quantity)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Payment Method Selector (COD / Bank Transfer UBL) */}
                  <div className="border-t border-[#1D1B17] pt-5">
                    <h3 className="font-serif text-lg font-medium text-[#F5F1E8]">
                      Payment Method
                    </h3>
                    <div className="mt-3 grid grid-cols-2 border border-[#24211B] bg-[#070709] p-1">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cod')}
                        className={`min-h-[38px] px-2 text-xs font-medium transition-colors cursor-pointer ${
                          paymentMethod === 'cod'
                            ? 'bg-[#C9A45C] text-[#060607]'
                            : 'text-[#9D968B] hover:text-[#F5F1E8]'
                        }`}
                      >
                        Cash on Delivery
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('bank')}
                        className={`min-h-[38px] px-2 text-xs font-medium transition-colors cursor-pointer ${
                          paymentMethod === 'bank'
                            ? 'bg-[#C9A45C] text-[#060607]'
                            : 'text-[#9D968B] hover:text-[#F5F1E8]'
                        }`}
                      >
                        Bank Transfer ({settings.bankName.split(' ')[0]})
                      </button>
                    </div>

                    {paymentMethod === 'bank' && (
                      <div className="mt-3 border border-[#2A251D] bg-[#101014] p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#E2C587]">
                          <Landmark className="h-3.5 w-3.5 shrink-0" />
                          <span>{settings.bankName}</span>
                        </div>
                        <dl className="mt-3 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-[#9D968B]">Account Title</dt>
                            <dd className="font-medium text-[#F5F1E8]">
                              {settings.bankAccountTitle}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-[#9D968B]">Account Number</dt>
                            <dd className="font-mono font-semibold text-[#E2C587] tabular-nums">
                              {settings.bankAccountNumber}
                            </dd>
                          </div>
                          {settings.walletNumber && settings.walletNumber.trim() && (
                            <div className="flex items-center justify-between gap-3 border-t border-[#1D1B17] pt-2">
                              <dt className="text-[#9D968B]">
                                {settings.walletName?.trim() || 'Mobile Wallet'}
                              </dt>
                              <dd className="font-mono font-semibold text-[#F5F1E8] tabular-nums">
                                {settings.walletNumber}
                              </dd>
                            </div>
                          )}
                        </dl>
                        <button
                          type="button"
                          onClick={handleCopyAccount}
                          className="mt-3 inline-flex min-h-[36px] w-full items-center justify-center gap-2 border border-[#2C271F] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer"
                        >
                          {copiedAccount ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#C9A45C]" />
                              <span>Account Number Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy Account Number</span>
                            </>
                          )}
                        </button>
                        <p className="mt-2.5 text-[11px] leading-relaxed text-[#9D968B]">
                          After transfer, share your payment receipt on WhatsApp ({displayPhone})
                          to confirm dispatch.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Delivery Details Form (Optional, enriches WhatsApp order) */}
                  <div className="border-t border-[#1D1B17] pt-5">
                    <h3 className="font-serif text-lg font-medium text-[#F5F1E8]">
                      Delivery Details (Optional)
                    </h3>
                    <p className="mt-1 text-xs text-[#9D968B]">
                      Pre-fills your delivery info in the WhatsApp order message.
                    </p>
                    <div className="mt-3.5 space-y-3">
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Full Name"
                        className="w-full border border-[#24211B] bg-[#101014] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Mobile / WhatsApp Number (e.g. 0302-7274010)"
                        className="w-full border border-[#24211B] bg-[#101014] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="City & Delivery Address"
                        className="w-full border border-[#24211B] bg-[#101014] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Inline Order Confirmation Banner after clicking WhatsApp */}
                  {placedOrderRef && (
                    <div className="border border-[#C9A45C]/40 bg-[#C9A45C]/10 p-4 text-xs leading-relaxed text-[#E2C587]">
                      <p className="font-semibold text-[#F5F1E8]">
                        Order {placedOrderRef} Ready for WhatsApp Confirmation
                      </p>
                      <p className="mt-1 text-[#CFC8BC]">
                        Send the pre-filled WhatsApp message to finalize your Cash on Delivery
                        dispatch.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Totals & WhatsApp Checkout CTA */}
            {items.length > 0 && (
              <div className="border-t border-[#1D1B17] bg-[#0B0B0E] px-6 py-5">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-[#9D968B]">
                    <span>Subtotal</span>
                    <span className="tabular-nums text-[#F5F1E8]">{formatPKR(subtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#9D968B]">
                    <span>Nationwide Delivery</span>
                    <span className="tabular-nums text-[#F5F1E8]">
                      {shippingFee === 0 ? 'Free' : formatPKR(shippingFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#1D1B17] pt-3 text-base font-semibold">
                    <span className="text-[#F5F1E8]">
                      Total ({paymentMethod === 'bank' ? 'Bank Transfer' : 'COD'})
                    </span>
                    <span className="text-[#E2C587] tabular-nums">{formatPKR(grandTotal)}</span>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleWhatsAppOrderClick}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#C9A45C] px-5 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors hover:bg-[#E2C587]"
                  >
                    <WhatsAppIcon className="h-4 w-4" />
                    <span>Order on WhatsApp</span>
                  </a>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleCopyOrder}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 border border-[#24211B] px-3 py-2 text-xs font-medium text-[#CFC8BC] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#C9A45C]" />
                          <span>Copied Summary</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Order Text</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onClearCart}
                      className="inline-flex min-h-[40px] items-center justify-center border border-[#24211B] px-3.5 py-2 text-xs text-[#9D968B] transition-colors hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
                    >
                      Clear Bag
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
