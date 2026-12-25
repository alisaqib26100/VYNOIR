import { ArrowDown, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import editorialBanner from '../assets/images/vynoir_editorial_banner_1798203870664.jpg';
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
      className="relative overflow-hidden border-b border-[#1D1B17] bg-[#060607]"
    >
      {/* Subtle Atmospheric Editorial Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={editorialBanner}
          alt=""
          className="vynoir-ambient-drift h-full w-full object-cover object-center opacity-[0.22]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060607]/90 via-[#060607]/82 to-[#060607]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060607]/95 via-[#060607]/65 to-[#060607]/85" />
        <div className="absolute -top-32 right-0 h-[520px] w-[520px] rounded-full bg-[#C9A45C]/[0.08] blur-[150px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pt-12 pb-14 sm:px-6 lg:px-8 lg:pt-20 lg:pb-20">
        <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Editorial Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-6 lg:py-6"
          >
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 bg-[#C9A45C]" />
              <div className="flex flex-wrap items-center gap-2 text-xs tracking-[0.18em] text-[#E2C587]">
                <span>Best Perfume in Pakistan</span>
                <span aria-hidden="true" className="text-[#5E584E]">
                  ·
                </span>
                <span className="text-[#A8A196]">Eau de Parfum</span>
              </div>
            </div>

            <h1 className="mt-6 font-serif text-4xl font-medium leading-[1.04] tracking-tight text-[#F5F1E8] sm:text-5xl lg:text-[4rem]">
              <span className="vynoir-gold-text block">VYNOIR</span>
              <span className="mt-1 block text-[#F5F1E8]">Long Lasting Luxury Perfume</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#BEB7AA] sm:text-lg">
              Distilled for presence that stays long after you leave the room. Every VYNOIR
              flacon is blended at rich Eau de Parfum concentration for Pakistan’s climate and
              evenings.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreCollection}
                className="inline-flex min-h-[50px] items-center gap-2.5 bg-[#C9A45C] px-7 py-3 text-sm font-semibold tracking-wide text-[#060607] transition-all duration-150 hover:bg-[#E2C587] hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore Collection</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href={conciergeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[50px] items-center gap-2.5 border border-[#302B22] bg-[#0B0B0E]/75 px-6 py-3 text-sm font-medium text-[#F5F1E8] backdrop-blur-sm transition-colors duration-150 hover:border-[#C9A45C] hover:text-[#E2C587] whitespace-nowrap shrink-0"
              >
                <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                <span>Order on WhatsApp</span>
              </a>
            </div>

            <div className="mt-10 flex items-center gap-4 border-t border-[#221F1A] pt-6">
              <img
                src={VYNOIR_LOGO_PATH}
                alt="VYNOIR Signature Crest"
                referrerPolicy="no-referrer"
                className="h-10 w-10 object-contain mix-blend-screen shrink-0"
              />
              <p className="max-w-md text-xs leading-relaxed text-[#A29B8F]">
                Presented in our matte-black embossed keepsake box with silver foil crest — crafted
                for gifting and personal signature wear.
              </p>
            </div>
          </motion.div>

          {/* Right Authentic VYNOIR Bottle Showcase Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative h-full p-2 border border-[#C9A45C]/20 bg-[#0A0A0C]/70 backdrop-blur-xs">
              {/* Architectural Corner Hairlines */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-px -left-px h-5 w-5 border-t border-l border-[#C9A45C]/70"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px -right-px h-5 w-5 border-b border-r border-[#C9A45C]/70"
              />

              <div className="group relative h-full min-h-[380px] overflow-hidden bg-[#0D0D10] sm:min-h-[470px] lg:min-h-[530px]">
                <img
                  src={VYNOIR_BOTTLE_PATH}
                  alt="VYNOIR Eau de Parfum luxury bottle and matte black embossed presentation box on dark marble"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060607]/85 via-[#060607]/10 to-[#060607]/20"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6">
                  <div>
                    <p className="text-xs tracking-[0.18em] text-[#E2C587]">Signature Flacon</p>
                    <p className="mt-1 font-serif text-xl text-[#F5F1E8] sm:text-2xl">
                      VYNOIR Eau de Parfum
                    </p>
                  </div>
                  {priceLabel && (
                    <span className="font-serif text-lg text-[#E2C587] tabular-nums whitespace-nowrap">
                      {priceLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Craft Proof Strip Below Hero Split */}
        <div className="mt-14 border-t border-[#1F1C17] pt-8">
          <div className="grid grid-cols-2 gap-y-6 gap-x-6 lg:grid-cols-4 lg:divide-x lg:divide-[#1F1C17]">
            {PROOF_ITEMS.map((item, idx) => (
              <div
                key={item.value}
                className={`space-y-1 ${idx > 0 ? 'lg:pl-8' : ''} ${idx < PROOF_ITEMS.length - 1 ? 'lg:pr-6' : ''}`}
              >
                <p className="font-serif text-xl font-medium text-[#E2C587] sm:text-2xl tabular-nums">
                  {item.value}
                </p>
                <p className="text-xs leading-relaxed text-[#9D968B]">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 hidden items-center justify-end lg:flex">
            <button
              type="button"
              onClick={onExploreCollection}
              className="group inline-flex items-center gap-2 text-xs tracking-[0.18em] text-[#9D968B] transition-colors hover:text-[#E2C587] cursor-pointer"
            >
              <span>Scroll to Collection</span>
              <ArrowDown className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
