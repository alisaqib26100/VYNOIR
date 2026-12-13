import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { VYNOIR_LOGO_PATH } from '../data/defaults';

interface LandingIntroProps {
  onComplete: () => void;
}

const BRAND_LETTERS = ['V', 'Y', 'N', 'O', 'I', 'R'];
const INTRO_DURATION_MS = 2300;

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
            transition: { duration: 0.72, ease: [0.76, 0, 0.24, 1] },
          }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#040405] px-6 select-none"
          aria-label="VYNOIR Luxury Intro"
        >
          {/* Subtle Champagne Gold Ambient Glow */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-[#C9A45C]/[0.09] blur-[120px]"
          />

          {/* Architectural Fine Gold Framing Box */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-4 border border-[#C9A45C]/15 sm:inset-8"
          />

          {/* Centerpiece Monogram + Animated VYNOIR Title */}
          <div className="relative z-10 flex flex-col items-center text-center">
            <motion.img
              src={VYNOIR_LOGO_PATH}
              alt="VYNOIR Monogram"
              referrerPolicy="no-referrer"
              initial={{ opacity: 0, scale: 0.88, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="h-20 w-20 object-contain mix-blend-screen sm:h-24 sm:w-24"
            />

            {/* Expanding Gold Hairline */}
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.28, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 h-px w-28 origin-center bg-gradient-to-r from-transparent via-[#C9A45C] to-transparent sm:w-36"
            />

            {/* Letter-by-Letter VYNOIR Reveal */}
            <div
              className="mt-5 flex items-center justify-center pl-[0.3em] font-serif text-5xl font-medium tracking-[0.34em] text-[#F5F1E8] sm:text-7xl"
              aria-label="VYNOIR"
            >
              {BRAND_LETTERS.map((letter, index) => (
                <motion.span
                  key={`${letter}-${index}`}
                  initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{
                    delay: 0.36 + index * 0.08,
                    duration: 0.52,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="inline-block bg-gradient-to-b from-[#FAF5E9] via-[#E2C587] to-[#C9A45C] bg-clip-text text-transparent"
                >
                  {letter}
                </motion.span>
              ))}
            </div>

            {/* Luxury Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.92, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 text-xs tracking-[0.28em] text-[#B8AE9E] sm:text-sm"
            >
              LONG LASTING LUXURY PERFUME · PAKISTAN
            </motion.p>

            {/* Sleek Golden Progress Hairline */}
            <div className="mt-8 h-px w-44 overflow-hidden bg-[#1E1C17] sm:w-56">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: INTRO_DURATION_MS / 1000, ease: 'linear' }}
                className="h-full w-full origin-left bg-gradient-to-r from-[#8D7039] via-[#E2C587] to-[#C9A45C]"
              />
            </div>
          </div>

          {/* Quiet Skip Control */}
          <motion.button
            type="button"
            onClick={() => setVisible(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.7 }}
            whileHover={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.3 }}
            className="absolute right-7 bottom-7 z-10 min-h-[36px] px-3 py-1.5 text-xs tracking-[0.2em] text-[#9D968B] transition-colors hover:text-[#E2C587] sm:right-12 sm:bottom-11 cursor-pointer"
          >
            Enter Store
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
