import { useEffect, useState } from 'react';
import { VYNOIR_BOTTLE_PATH, VYNOIR_LOGO_PATH } from '../data/defaults';
import { Product } from '../types';

interface ProductImageProps {
  src: string;
  alt: string;
  tone?: Product['imageTone'];
  className?: string;
}

const TONE_FILTER_CLASSES: Record<NonNullable<Product['imageTone']>, string> = {
  royale: 'brightness-[0.98] contrast-[1.06] saturate-[1.08]',
  noir: 'brightness-[0.86] contrast-[1.14] saturate-[0.72]',
  amber: 'brightness-[1.03] contrast-[1.04] sepia-[0.14] saturate-[1.18]',
  musk: 'brightness-[1.02] contrast-[1.02] saturate-[0.88] hue-rotate-[-8deg]',
  neutral: '',
};

export function ProductImage({
  src,
  alt,
  tone = 'neutral',
  className = '',
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const isLegacyBottle = src === '/assets/aistudio/IMG-20261107-WA0001_dadc5239.jpg';
  const resolvedSrc = isLegacyBottle ? VYNOIR_BOTTLE_PATH : src;
  const isDefaultBottle = resolvedSrc === VYNOIR_BOTTLE_PATH;
  const toneClass = isDefaultBottle ? TONE_FILTER_CLASSES[tone] || '' : '';

  if (!src || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#141418] via-[#0B0B0E] to-[#060607] p-6 text-center ${className}`}
      >
        <img
          src={VYNOIR_LOGO_PATH}
          alt="VYNOIR monogram"
          referrerPolicy="no-referrer"
          className="h-14 w-14 object-contain mix-blend-screen opacity-80"
        />
        <span className="mt-3 font-serif text-sm tracking-[0.22em] text-[#C9A45C]">
          VYNOIR
        </span>
        <span className="mt-1 text-xs text-[#9D968B] line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover object-center ${toneClass} ${className}`}
    />
  );
}
