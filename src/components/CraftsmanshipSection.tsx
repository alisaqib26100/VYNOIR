import atelierCraftImage from '../assets/images/vynoir_atelier_craft_1798203873900.jpg';
import { formatPKR, VYNOIR_LOGO_PATH } from '../data/defaults';
import { StoreSettings } from '../types';

interface CraftsmanshipSectionProps {
  settings: StoreSettings;
}

const OLFACTORY_STAGES = [
  {
    index: '01.',
    title: 'Opening Impression',
    duration: '0 – 30 Minutes',
    description:
      'Refined top notes deliver an immediate, balanced aura without any sharp alcohol burn.',
  },
  {
    index: '02.',
    title: 'Heart & Character',
    duration: '30 Minutes – 6 Hours',
    description:
      'The signature heart unfolds gradually as body warmth activates our high-oil Eau de Parfum core.',
  },
  {
    index: '03.',
    title: 'Enduring Sillage',
    duration: '6 – 14+ Hours',
    description:
      'Deep, long-lasting base accords anchor smoothly to skin and formal fabrics well into the following day.',
  },
];

export function CraftsmanshipSection({ settings }: CraftsmanshipSectionProps) {
  const rawThreshold = settings.freeDeliveryThreshold ?? 0;
  const freeThreshold = Number.isFinite(rawThreshold) && rawThreshold > 0 ? rawThreshold : 0;

  return (
    <section
      id="craftsmanship"
      className="relative overflow-hidden border-t border-[#1B1915] bg-[#08080A] py-20 lg:py-28"
    >
      {/* Subtle Ambient Gold Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/4 h-[380px] w-[540px] rounded-full bg-[#C9A45C]/[0.05] blur-[150px]"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Atelier Split */}
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="flex flex-col justify-center lg:col-span-6">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 bg-[#C9A45C]" />
              <p className="text-xs tracking-[0.2em] text-[#C9A45C]">The House of VYNOIR</p>
            </div>
            <h2 className="mt-4 font-serif text-3xl font-medium leading-[1.1] text-[#F5F1E8] sm:text-4xl lg:text-5xl">
              Macerated for Longevity in Pakistan’s Climate
            </h2>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#A8A196] sm:text-base">
              Most designer fragrances evaporate within two hours in South Asian heat. VYNOIR blends
              cold-macerated imported perfume oils at rich Eau de Parfum concentration so a single
              application carries from office hours through late-night celebrations.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-6 border-t border-[#1E1C17] pt-6 max-w-md">
              <div>
                <p className="font-serif text-2xl font-medium text-[#E2C587] tabular-nums">
                  Small Batch
                </p>
                <p className="mt-1 text-xs text-[#9D968B]">Hand-finished & inspected before seal</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-medium text-[#E2C587] tabular-nums">
                  Fine Oils
                </p>
                <p className="mt-1 text-xs text-[#9D968B]">Rich Eau de Parfum concentration</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full border border-[#242019] bg-[#0D0D10] p-2">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-px -right-px h-5 w-5 border-t border-r border-[#C9A45C]/65"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px -left-px h-5 w-5 border-b border-l border-[#C9A45C]/65"
              />
              <div className="group relative aspect-[4/3] h-full w-full overflow-hidden bg-[#0E0E12]">
                <img
                  src={atelierCraftImage}
                  alt="Fine golden perfume oil pipette over dark obsidian stone pedestal"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060607]/75 via-transparent to-transparent"
                />
                <p className="absolute right-5 bottom-4 text-xs tracking-[0.16em] text-[#E2C587]">
                  Cold-Macerated Essence
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Olfactory Architecture */}
        <div
          id="signature-notes"
          className="mt-16 grid grid-cols-1 divide-y divide-[#1E1C17] border-y border-[#1E1C17] md:grid-cols-3 md:divide-x md:divide-y-0"
        >
          {OLFACTORY_STAGES.map((stage) => (
            <div key={stage.index} className="py-8 md:px-8 first:md:pl-0 last:md:pr-0">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-serif text-2xl text-[#C9A45C] tabular-nums">
                  {stage.index}
                </span>
                <span className="text-xs text-[#9D968B] tabular-nums">{stage.duration}</span>
              </div>
              <h3 className="mt-4 font-serif text-2xl font-medium text-[#F5F1E8]">
                {stage.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#9D968B]">{stage.description}</p>
            </div>
          ))}
        </div>

        {/* Quiet Signature Quote */}
        <div className="mt-14 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img
              src={VYNOIR_LOGO_PATH}
              alt="VYNOIR Crest"
              referrerPolicy="no-referrer"
              className="h-11 w-11 object-contain mix-blend-screen shrink-0"
            />
            <div>
              <p className="font-serif text-xl italic text-[#F5F1E8]">
                “Luxury is not loud — it lingers.”
              </p>
              <p className="mt-0.5 text-xs text-[#9D968B]">
                VYNOIR Atelier · Hand-finished in small batches for Pakistan
              </p>
            </div>
          </div>
          <p className="text-xs text-[#9D968B] tabular-nums">
            {freeThreshold > 0
              ? `Complimentary delivery nationwide on orders above ${formatPKR(freeThreshold)}`
              : 'Express nationwide Cash on Delivery across Pakistan'}
          </p>
        </div>
      </div>
    </section>
  );
}
