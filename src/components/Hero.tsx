import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { formatPKR, toWhatsAppDigits, VYNOIR_BOTTLE_PATH, VYNOIR_LOGO_PATH } from '../data/defaults';
import { Product, StoreSettings } from '../types';
import { WhatsAppIcon } from './WhatsAppIcon';

interface HeroProps {
  settings: StoreSettings;
  products: Product[];
  onExploreCollection: () => void;
}

const PROOF_ITEMS = [
  {
    value: '12+ Hours',
    label: 'Lasting Skin & Fabric Projection',
  },
  {
    value: 'Eau de Parfum',
    label: 'High-Concentration Fine Oils',
  },
  {
    value: 'Pakistan Wide',
    label: 'Express Cash on Delivery',
  },
  {
    value: 'Direct Concierge',
    label: 'Instant WhatsApp Ordering',
  },
];

export function Hero({ settings, products, onExploreCollection }: HeroProps) {
  const cleanPhone = toWhatsAppDigits(settings.whatsappNumber);
  const conciergeUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    'Assalam-o-Alaikum VYNOIR! I would like recommendations from your luxury perfume collection.'
  )}`;

  const prices = products.map((p) => p.price).filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const priceLabel =
    minPrice === 0
      ? ''
      : minPrice === maxPrice
        ? formatPKR(minPrice)
        : `From ${formatPKR(minPrice)}`;

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#1B1915] bg-[#060607]"
    >
      {/* Subtle warm radial atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-[540px] w-[540px] rounded-full bg-[#C9A45C]/[0.07] blur-[140px]"
      />

      <div className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 lg:px-8 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-6 lg:py-6"
          >
            <div className="flex items-center gap-3 text-xs tracking-[0.2em] text-[#C9A45C]">
              <span>Best Perfume in Pakistan</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#9D968B]">Eau de Parfum Collection</span>
            </div>

            <h1 className="mt-5 font-serif text-4xl font-medium leading-[1.06] tracking-tight text-[#F5F1E8] sm:text-5xl lg:text-[3.75rem]">
              VYNOIR - Long Lasting Luxury Perfume
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#B6AFA3] sm:text-lg">
              Distilled for presence that stays long after you leave the room. Every VYNOIR
              flacon balances rare Cambodian oud, molten amber, and refined musk for Pakistan’s
              climate and evenings.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreCollection}
                className="inline-flex min-h-[48px] items-center gap-2.5 bg-[#C9A45C] px-7 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-colors duration-150 hover:bg-[#E2C587] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore Collection</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href={conciergeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2.5 border border-[#2C2820] px-6 py-3 text-sm font-medium text-[#F5F1E8] transition-colors duration-150 hover:border-[#C9A45C] hover:text-[#E2C587] whitespace-nowrap shrink-0"
              >
                <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                <span>Order on WhatsApp</span>
              </a>
            </div>

            <div className="mt-10 flex items-center gap-4 border-t border-[#1D1B17] pt-6">
              <img
                src={VYNOIR_LOGO_PATH}
                alt="VYNOIR Signature Crest"
                referrerPolicy="no-referrer"
                className="h-10 w-10 object-contain mix-blend-screen shrink-0"
              />
              <p className="text-xs leading-relaxed text-[#9D968B]">
                Presented in our matte-black embossed keepsake box with silver foil crest — crafted
                for gifting and personal signature wear.
              </p>
            </div>
          </motion.div>

          {/* Right Authentic VYNOIR Bottle Showcase Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative h-full min-h-[380px] overflow-hidden border border-[#242019] bg-[#0D0D10] sm:min-h-[480px] lg:min-h-[540px]">
              <img
                src={VYNOIR_BOTTLE_PATH}
                alt="VYNOIR Eau de Parfum luxury bottle and matte black embossed presentation box on dark marble"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060607]/80 via-transparent to-[#060607]/15"
              />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6">
                <div>
                  <p className="text-xs tracking-[0.18em] text-[#E2C587]">Signature Presentation</p>
                  <p className="mt-1 font-serif text-xl text-[#F5F1E8]">
                    VYNOIR Eau de Parfum · 100 ml
                  </p>
                </div>
                {priceLabel && (
                  <span className="text-xs text-[#CFC8BC] tabular-nums whitespace-nowrap">
                    {priceLabel}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Craft Proof Strip Below Hero Split */}
        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-[#1D1B17] pt-8 lg:grid-cols-4">
          {PROOF_ITEMS.map((item) => (
            <div key={item.value} className="space-y-1">
              <p className="font-serif text-xl font-medium text-[#E2C587] sm:text-2xl tabular-nums">
                {item.value}
              </p>
              <p className="text-xs leading-relaxed text-[#9D968B]">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
