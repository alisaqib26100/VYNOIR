import { useEffect } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatPakistanPhone } from '../data/defaults';
import { StoreSettings } from '../types';

export type LegalDocType = 'privacy' | 'terms' | 'shipping' | 'about' | null;

interface LegalModalProps {
  docType: LegalDocType;
  settings: StoreSettings;
  onClose: () => void;
}

export function LegalModal({ docType, settings, onClose }: LegalModalProps) {
  const displayPhone = formatPakistanPhone(settings.whatsappNumber);

  useEffect(() => {
    if (!docType) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [docType, onClose]);

  return (
    <AnimatePresence>
      {docType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[85vh] w-full max-w-2xl overflow-y-auto border border-[#26231D] bg-[#0B0B0E] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close policy page"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center border border-[#24211B] text-[#9D968B] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {docType === 'privacy' && (
              <div className="space-y-4 text-sm leading-relaxed text-[#B6AFA3]">
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">VYNOIR Perfume Pakistan</p>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-3xl font-medium text-[#F5F1E8]"
                >
                  Privacy Policy &amp; Data Protection
                </h2>
                <p>
                  VYNOIR Perfume respects your privacy. When you create a customer profile via
                  Google Account or Email, place an order, or message VYNOIR Concierge, your name,
                  email, phone number, and delivery address are collected strictly to process orders,
                  provide private 1-on-1 support, and deliver your fragrances across Pakistan.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Private Customer Messaging &amp; Account Security
                </h3>
                <p>
                  All messages sent through the VYNOIR Messages chat are strictly private between
                  your signed-in account and the VYNOIR Main Administrator. Other customers can never
                  view your messages, profile details, or order history. Account passwords are
                  protected with cryptographic salted hashing.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Cookies &amp; Third-Party Advertising (Google AdSense &amp; Adsterra)
                </h3>
                <p>
                  This website may display advertisements served by third-party advertising
                  partners, including Google AdSense, Adsterra, and other approved ad networks.
                  These partners may use cookies or similar technologies to serve relevant ads. You
                  can manage cookie preferences in your browser settings or opt out via Google Ads
                  Settings.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">Contact</h3>
                <p>
                  For any privacy, account, or data removal requests, contact VYNOIR Concierge at{' '}
                  <span className="text-[#E2C587]">{settings.email}</span> or WhatsApp{' '}
                  <span className="text-[#E2C587] tabular-nums">{displayPhone}</span>.
                </p>
              </div>
            )}

            {docType === 'terms' && (
              <div className="space-y-4 text-sm leading-relaxed text-[#B6AFA3]">
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">VYNOIR Perfume Pakistan</p>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-3xl font-medium text-[#F5F1E8]"
                >
                  Terms &amp; Conditions
                </h2>
                <p>
                  By browsing, registering an account, or placing an order on VYNOIR Perfume
                  (vynoir.store), you agree to the terms outlined below. All prices are displayed in
                  Pakistani Rupees (PKR) and may be updated from time to time.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Orders, COD &amp; Bank Transfer
                </h3>
                <p>
                  Orders can be confirmed directly inside your Shopping Cart or via our official
                  WhatsApp concierge ({displayPhone}). Both Cash on Delivery (COD) and Bank Transfer
                  ({settings.bankName} — {settings.bankAccountTitle}) are accepted nationwide. For
                  bank transfers, dispatch begins promptly once your receipt is verified.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Customer Accounts &amp; Conduct
                </h3>
                <p>
                  Customers are responsible for maintaining accurate delivery details and keeping
                  their login credentials confidential. Abusive messages or fraudulent orders may
                  result in account suspension.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">Authenticity &amp; Quality</h3>
                <p>
                  Every VYNOIR bottle is sealed, quality-checked, and dispatched directly from our
                  atelier. Please inspect your parcel upon delivery.
                </p>
              </div>
            )}

            {docType === 'shipping' && (
              <div className="space-y-4 text-sm leading-relaxed text-[#B6AFA3]">
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">VYNOIR Perfume Pakistan</p>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-3xl font-medium text-[#F5F1E8]"
                >
                  Shipping, Delivery &amp; Returns Policy
                </h2>
                <h3 className="pt-1 font-serif text-xl text-[#F5F1E8]">
                  Nationwide Delivery Across Pakistan
                </h3>
                <p>
                  We deliver to all major cities and towns across Pakistan including Lahore,
                  Karachi, Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, and Quetta. Orders
                  typically arrive within 2–4 working days after confirmation.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">Delivery Charges</h3>
                <p>
                  Complimentary (Free) nationwide express shipping applies automatically on orders
                  of <span className="text-[#E2C587] tabular-nums">Rs. 10,000</span> or above. A
                  flat standard shipping fee of{' '}
                  <span className="text-[#E2C587] tabular-nums">Rs. 250</span> applies to orders
                  below Rs. 10,000.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Damaged Parcel Replacement (48-Hour Guarantee)
                </h3>
                <p>
                  Because perfumes are sealed personal-care items, opened bottles cannot be
                  returned. However, if a bottle arrives damaged or leaking during transit, share a
                  clear unboxing photo on WhatsApp ({displayPhone}) or via Private Messages within
                  48 hours of delivery for a prompt, hassle-free replacement.
                </p>
              </div>
            )}

            {docType === 'about' && (
              <div className="space-y-4 text-sm leading-relaxed text-[#B6AFA3]">
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">The House of VYNOIR</p>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-3xl font-medium text-[#F5F1E8]"
                >
                  About VYNOIR Perfume
                </h2>
                <p>
                  Born in Pakistan for collectors of bold, unforgettable scent architecture, VYNOIR
                  crafts high-concentration Eau de Parfum built around aged oud, smoked saffron,
                  ambergris, Madagascar vanilla, and clean white musk.
                </p>
                <p>
                  Every creation is macerated for depth and formulated to perform effortlessly
                  through Pakistan&apos;s climate with 12+ hours of refined skin and fabric
                  longevity.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">Direct Concierge</h3>
                <p>
                  City Hubs: <span className="text-[#F5F1E8]">{settings.city}</span>
                  <br />
                  WhatsApp Concierge:{' '}
                  <span className="text-[#E2C587] tabular-nums">{displayPhone}</span>
                  <br />
                  Email: <span className="text-[#E2C587]">{settings.email}</span>
                </p>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
