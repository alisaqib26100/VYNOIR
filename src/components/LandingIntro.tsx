import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';

interface LandingIntroProps {
  onComplete: () => void;
}

const BRAND_LETTERS = ['V', 'Y', 'N', 'O', 'I', 'R'];
const INTRO_DURATION_MS = 2650;

function GoldDividerOrnament({ delay = 0.25 }: { delay?: number }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0.2, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={{ delay, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      className="flex w-52 items-center justify-center gap-3 origin-center sm:w-72"
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C9A45C]/65 to-[#E2C587]" />
      <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0 text-[#E2C587]" aria-hidden="true">
        <path
          d="M9 1L11.2 6.8L17 9L11.2 11.2L9 17L6.8 11.2L1 9L6.8 6.8L9 1Z"
          fill="currentColor"
        />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C9A45C]/65 to-[#E2C587]" />
    </motion.div>
  );
}

function CornerBracket({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  const posClass =
    position === 'tl'
      ? '-top-px -left-px border-t border-l'
      : position === 'tr'
        ? '-top-px -right-px border-t border-r'
        : position === 'bl'
          ? '-bottom-px -left-px border-b border-l'
          : '-bottom-px -right-px border-b border-r';

  const diamondClass =
    position === 'tl'
      ? '-top-[3px] -left-[3px]'
      : position === 'tr'
        ? '-top-[3px] -right-[3px]'
        : position === 'bl'
          ? '-bottom-[3px] -left-[3px]'
          : '-bottom-[3px] -right-[3px]';

  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute h-8 w-8 border-[#C9A45C]/70 sm:h-10 sm:w-10 ${posClass}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute h-[5px] w-[5px] rotate-45 bg-[#E2C587] ${diamondClass}`}
      />
    </>
  );
}

export function LandingIntro({ onComplete }: LandingIntroProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setVisible(false);
      onComplete();
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, INTRO_DURATION_MS);

    const failsafeTimer = window.setTimeout(() => {
      document.body.style.overflow = originalOverflow;
      onComplete();
    }, INTRO_DURATION_MS + 950);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        setVisible(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(failsafeTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [onComplete]);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          key="vynoir-landing-intro"
          initial={{ y: 0, opacity: 1 }}
          exit={{
            y: '-100%',
            transition: { duration: 0.78, ease: [0.76, 0, 0.24, 1] },
          }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#040405] px-6 select-none"
          aria-label="VYNOIR Luxury Intro"
        >
          {/* Ambient Warm Champagne Radial Illumination */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-[540px] w-[540px] rounded-full bg-[#C9A45C]/[0.13] blur-[150px]"
          />

          {/* Soft Diagonal Studio Light Beam */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, x: '-20%' }}
            animate={{ opacity: 0.35, x: '20%' }}
            transition={{ duration: 2.5, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute -inset-y-24 w-64 rotate-18 bg-gradient-to-r from-transparent via-[#E2C587]/[0.12] to-transparent blur-2xl"
          />

          {/* Outer Double Architectural Couture Frame */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.975 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-4 border border-[#C9A45C]/18 sm:inset-7"
          >
            <CornerBracket position="tl" />
            <CornerBracket position="tr" />
            <CornerBracket position="bl" />
            <CornerBracket position="br" />
          </motion.div>

          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-6 border border-[#C9A45C]/[0.08] sm:inset-9"
          />

          {/* Centerpiece Crest + Embossed Gold-Foil VYNOIR Wordmark */}
          <div className="relative z-10 flex flex-col items-center text-center">
            {/* Crest Medallion with Rotating Delicate Arc */}
            <motion.div
              initial={{ opacity: 0, scale: 0.84, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border border-[#C9A45C]/25"
              />
              <motion.svg
                viewBox="0 0 120 120"
                initial={{ rotate: -40, opacity: 0 }}
                animate={{ rotate: 140, opacity: 1 }}
                transition={{ duration: 2.6, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] text-[#E2C587]/60"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="56"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.75"
                  strokeDasharray="48 180 18 120"
                  strokeLinecap="round"
                />
              </motion.svg>
              <img
                src={VYNOIR_LOGO_PATH}
                alt="VYNOIR Monogram"
                referrerPolicy="no-referrer"
                className="h-18 w-18 object-contain mix-blend-screen sm:h-22 sm:w-22"
              />
            </motion.div>

            {/* Top Diamond Hairline Ornament */}
            <div className="mt-7">
              <GoldDividerOrnament delay={0.28} />
            </div>

            {/* Engraved Brushed Gold-Foil VYNOIR Wordmark */}
            <div
              className="mt-5 flex items-center justify-center pl-[0.38em] font-serif text-[clamp(3.15rem,11vw,6.1rem)] font-medium leading-none tracking-[0.38em]"
              aria-label="VYNOIR"
            >
              {BRAND_LETTERS.map((letter, index) => (
                <motion.span
                  key={`${letter}-${index}`}
                  initial={{ opacity: 0, y: 20, scale: 0.94, filter: 'blur(7px)' }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  transition={{
                    delay: 0.34 + index * 0.08,
                    duration: 0.62,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="vynoir-foil-shimmer inline-block"
                >
                  {letter}
                </motion.span>
              ))}
            </div>

            {/* Fine Engraved Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.96, duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 font-serif text-base italic tracking-[0.16em] text-[#D8CFC0] sm:text-lg"
            >
              Haute Parfumerie · Pakistan
            </motion.p>

            {/* Bottom Hairline Flourish */}
            <div className="mt-4">
              <GoldDividerOrnament delay={1.04} />
            </div>

            {/* Quiet Minimal Progress Hairline */}
            <div className="mt-7 h-px w-44 overflow-hidden bg-[#1D1B17] sm:w-56">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: INTRO_DURATION_MS / 1000, ease: 'linear' }}
                className="h-full w-full origin-left bg-gradient-to-r from-[#8D7039] via-[#F2D99E] to-[#C9A45C]"
              />
            </div>
          </div>

          {/* Refined Enter Store Control */}
          <motion.button
            type="button"
            onClick={() => setVisible(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.85 }}
            whileHover={{ opacity: 1 }}
            transition={{ delay: 0.65, duration: 0.35 }}
            className="absolute right-8 bottom-8 z-10 inline-flex min-h-[38px] items-center border border-[#C9A45C]/35 bg-[#060607]/60 px-4 py-1.5 text-xs tracking-[0.2em] text-[#D8CFC0] transition-colors hover:border-[#E2C587] hover:text-[#FAF5E9] whitespace-nowrap sm:right-12 sm:bottom-12 cursor-pointer"
          >
            Enter Store
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
