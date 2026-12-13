import { useEffect } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { StoreSettings } from '../types';

export type LegalDocType = 'privacy' | 'terms' | null;

interface LegalModalProps {
  docType: LegalDocType;
  settings: StoreSettings;
  onClose: () => void;
}

export function LegalModal({ docType, settings, onClose }: LegalModalProps) {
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
              aria-label="Close legal notice"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center border border-[#24211B] text-[#9D968B] transition-colors hover:border-[#C9A45C] hover:text-[#F5F1E8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {docType === 'privacy' ? (
              <div className="space-y-4 text-sm leading-relaxed text-[#B6AFA3]">
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">VYNOIR Perfume Pakistan</p>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-3xl font-medium text-[#F5F1E8]"
                >
                  Privacy Policy &amp; Advertising Disclosure
                </h2>
                <p>
                  VYNOIR Perfume respects your privacy. Shopping cart selections and customer
                  preferences are stored locally in your browser to provide a fast, reliable
                  shopping experience. When you place an order via WhatsApp, your delivery details
                  are used solely to process and deliver your order across Pakistan.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Cookies &amp; Third-Party Advertising (Google AdSense &amp; Adsterra)
                </h3>
                <p>
                  This website may display advertisements served by third-party advertising
                  partners, including Google AdSense, Adsterra, and other approved ad networks.
                  These third-party vendors may use cookies, web beacons, or similar technologies
                  to serve ads based on a visitor’s prior visits to this website or other websites
                  on the internet.
                </p>
                <p>
                  Users may opt out of personalized Google advertising by visiting Google Ads
                  Settings, or manage cookie preferences directly in their browser settings.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">Contact</h3>
                <p>
                  For any privacy or order inquiries, contact VYNOIR Concierge at{' '}
                  <span className="text-[#E2C587]">{settings.email}</span>.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-sm leading-relaxed text-[#B6AFA3]">
                <p className="text-xs tracking-[0.2em] text-[#C9A45C]">VYNOIR Perfume Pakistan</p>
                <h2
                  id="legal-modal-title"
                  className="font-serif text-3xl font-medium text-[#F5F1E8]"
                >
                  Terms &amp; Conditions
                </h2>
                <p>
                  By browsing or ordering from VYNOIR Perfume, you agree to the terms below. All
                  prices are listed in Pakistani Rupees (PKR). Complimentary nationwide shipping
                  applies on orders of Rs. 10,000 or above; standard delivery charges of Rs. 250
                  apply otherwise.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">
                  Orders, COD &amp; Bank Transfer
                </h3>
                <p>
                  Orders are confirmed via our official WhatsApp concierge. Both Cash on Delivery
                  (COD) and Bank Transfer ({settings.bankName}) are accepted. For bank transfer
                  orders, dispatch begins immediately once the payment receipt is verified on
                  WhatsApp.
                </p>
                <h3 className="pt-2 font-serif text-xl text-[#F5F1E8]">Returns &amp; Quality</h3>
                <p>
                  If a bottle arrives damaged in transit, please share an unboxing photo on
                  WhatsApp within 48 hours of delivery for a prompt replacement.
                </p>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
