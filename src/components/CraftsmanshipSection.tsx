import { VYNOIR_LOGO_PATH } from '../data/defaults';

const OLFACTORY_STAGES = [
  {
    index: '01.',
    title: 'Opening Impression',
    duration: '0 – 30 Minutes',
    description:
      'Calabrian bergamot, black cardamom, and wild saffron deliver an immediate, crisp aura without sharp alcohol burn.',
  },
  {
    index: '02.',
    title: 'Heart & Character',
    duration: '30 Minutes – 6 Hours',
    description:
      'Damask rose, white musk, and velvety leather unfold gradually as body warmth activates our high-oil Eau de Parfum core.',
  },
  {
    index: '03.',
    title: 'Enduring Sillage',
    duration: '6 – 14+ Hours',
    description:
      'Aged Cambodian oud, golden ambergris, and Madagascar vanilla anchor to skin and formal fabrics well into the following day.',
  },
];

export function CraftsmanshipSection() {
  return (
    <section
      id="craftsmanship"
      className="border-t border-[#1B1915] bg-[#08080A] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Intro */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs tracking-[0.2em] text-[#C9A45C]">The House of VYNOIR</p>
            <h2 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#F5F1E8] sm:text-4xl lg:text-5xl">
              Macerated for Longevity in Pakistan’s Climate
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm leading-relaxed text-[#A8A196] sm:text-base">
              Most designer fragrances evaporate within two hours in South Asian heat. VYNOIR blends
              cold-macerated imported perfume oils at rich Eau de Parfum concentration so a single
              application carries from office hours through late-night celebrations.
            </p>
          </div>
        </div>

        {/* Olfactory Architecture */}
        <div
          id="signature-notes"
          className="mt-14 grid grid-cols-1 divide-y divide-[#1E1C17] border-y border-[#1E1C17] md:grid-cols-3 md:divide-x md:divide-y-0"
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
              className="h-11 w-11 object-contain mix-blend-screen"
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
            Complimentary delivery nationwide on orders above Rs. 10,000
          </p>
        </div>
      </div>
    </section>
  );
}
