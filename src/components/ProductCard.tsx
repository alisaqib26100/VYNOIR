import { Plus } from 'lucide-react';
import { formatPKR } from '../data/defaults';
import { Product } from '../types';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onSelect, onAddToCart }: ProductCardProps) {
  return (
    <article className="group flex flex-col border border-[#1E1C17] bg-[#0D0D10] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9A45C]/50">
      {/* Product Image */}
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/5] w-full overflow-hidden bg-[#121216] text-left cursor-pointer"
        aria-label={`View details for ${product.name}`}
      >
        <ProductImage
          src={product.image}
          alt={product.name}
          tone={product.imageTone}
          className="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0D0D10]/85 via-[#0D0D10]/20 to-transparent"
        />
        <span className="absolute right-3.5 bottom-3 text-xs tracking-wider text-[#E2C587] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          View Details
        </span>
      </button>

      {/* Product Details */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-[#9D968B]">
          <span>{product.category}</span>
          <span aria-hidden="true">·</span>
          <span>{product.size}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-2 text-left cursor-pointer"
        >
          <h3 className="font-serif text-xl font-medium leading-snug text-[#F5F1E8] transition-colors group-hover:text-[#E2C587]">
            {product.name}
          </h3>
        </button>

        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[#9D968B]">
          {product.description}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#1D1B17] pt-4">
          <p className="text-base font-semibold text-[#E2C587] tabular-nums">
            {formatPKR(product.price)}
          </p>

          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#C9A45C]/70 bg-transparent px-3.5 py-2 text-xs font-semibold tracking-wider text-[#F5F1E8] transition-colors duration-150 hover:bg-[#C9A45C] hover:text-[#060607] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add to Cart</span>
          </button>
        </div>
      </div>
    </article>
  );
}
