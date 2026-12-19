import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, PenLine, Star, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Product, Review } from '../types';

interface ReviewsSectionProps {
  reviews: Review[];
  products: Product[];
  onAddReview: (review: Omit<Review, 'id' | 'date' | 'verified'>) => void;
}

export function ReviewsSection({
  reviews,
  products,
  onAddReview,
}: ReviewsSectionProps) {
  const [selectedFragrance, setSelectedFragrance] = useState('All');
  const [showWriteForm, setShowWriteForm] = useState(false);

  // Write Review Form State (strictly synced to Admin-configured perfume names)
  const [author, setAuthor] = useState('');
  const [city, setCity] = useState('');
  const [role, setRole] = useState('');
  const [productName, setProductName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const productNames = useMemo(
    () => Array.from(new Set(products.map((p) => p.name.trim()).filter(Boolean))),
    [products]
  );

  useEffect(() => {
    if (productNames.length > 0 && !productNames.includes(productName)) {
      setProductName(productNames[0]);
    }
  }, [productNames, productName]);

  useEffect(() => {
    if (selectedFragrance !== 'All' && !productNames.includes(selectedFragrance)) {
      setSelectedFragrance('All');
    }
  }, [productNames, selectedFragrance]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const roundedStars = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return Math.round(sum / reviews.length);
  }, [reviews]);

  const filterOptions = useMemo(() => ['All', ...productNames], [productNames]);

  const filteredReviews = useMemo(() => {
    if (selectedFragrance === 'All') return reviews;
    return reviews.filter((r) => r.productName === selectedFragrance);
  }, [reviews, selectedFragrance]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const chosenProduct = productName.trim() || productNames[0] || '';
    if (!author.trim() || !city.trim() || !comment.trim() || !chosenProduct) return;

    onAddReview({
      author: author.trim(),
      city: city.trim(),
      role: role.trim() || 'Verified Customer',
      productName: chosenProduct,
      rating,
      comment: comment.trim(),
    });

    setAuthor('');
    setCity('');
    setRole('');
    setRating(5);
    setComment('');
    setShowWriteForm(false);
    setSelectedFragrance('All');
  };

  return (
    <section
      id="reviews"
      className="border-t border-[#1B1915] bg-[#060607] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header + Real Rating Summary */}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#C9A45C]">Customer Reviews</p>
            <h2 className="mt-2 font-serif text-3xl font-medium text-[#F5F1E8] sm:text-4xl lg:text-5xl">
              Worn Across Pakistan
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-6 sm:gap-8">
            {averageRating !== null && (
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-4xl font-medium text-[#E2C587] tabular-nums">
                  {averageRating}
                </span>
                <div className="space-y-1">
                  <div
                    className="flex items-center gap-0.5 text-[#C9A45C]"
                    aria-label={`${averageRating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < roundedStars ? 'fill-current' : 'text-[#2D2A24]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-[#9D968B] tabular-nums">
                    Based on {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowWriteForm((prev) => !prev)}
              className="inline-flex min-h-[42px] items-center gap-2 border border-[#C9A45C]/70 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#F5F1E8] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showWriteForm ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span>Close Form</span>
                </>
              ) : (
                <>
                  <PenLine className="h-3.5 w-3.5" />
                  <span>Write a Review</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Write a Review Form */}
        <AnimatePresence>
          {showWriteForm && (
            <motion.form
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleSubmit}
              className="mt-8 border border-[#28241D] bg-[#0C0C0F] p-6 sm:p-7"
            >
              <div className="flex items-center justify-between border-b border-[#1D1B17] pb-4">
                <h3 className="font-serif text-2xl font-medium text-[#E2C587]">
                  Share Your VYNOIR Experience
                </h3>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((starValue) => (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => setRating(starValue)}
                      aria-label={`Rate ${starValue} out of 5 stars`}
                      className="p-1 text-[#C9A45C] transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          starValue <= rating ? 'fill-[#C9A45C] text-[#C9A45C]' : 'text-[#3F3B33]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-[#CFC8BC]">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="e.g. Ali Raza"
                    className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#CFC8BC]">City *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Lahore"
                    className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#CFC8BC]">
                    Profession / Role (Optional)
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Verified Customer"
                    className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#CFC8BC]">Fragrance *</label>
                  {productNames.length > 0 ? (
                    <select
                      required
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] focus:border-[#C9A45C] focus:outline-none"
                    >
                      {productNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="Enter perfume name"
                      className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                    />
                  )}
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-medium text-[#CFC8BC]">Your Review *</label>
                  <textarea
                    required
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how the scent performed, its longevity, and packaging..."
                    className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowWriteForm(false)}
                  className="min-h-[40px] border border-[#2A261F] px-4 py-2 text-xs text-[#9D968B] transition-colors hover:text-[#F5F1E8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-2 bg-[#C9A45C] px-5 py-2 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Publish Review</span>
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Interactive Fragrance Filter Bar (Only when reviews & admin products exist) */}
        {reviews.length > 0 && productNames.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter reviews by fragrance"
            className="mt-10 flex flex-wrap items-center gap-1.5 border-y border-[#1D1B17] py-4"
          >
            {filterOptions.map((option) => {
              const isActive = selectedFragrance === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedFragrance(option)}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#C9A45C] text-[#060607]'
                      : 'border border-[#24211B] bg-[#0B0B0E] text-[#CFC8BC] hover:border-[#C9A45C]/60 hover:text-[#F5F1E8]'
                  }`}
                >
                  {option === 'All' ? `All Reviews (${reviews.length})` : option}
                </button>
              );
            })}
          </div>
        )}

        {/* Real Reviews Grid or Clean Empty State */}
        {reviews.length === 0 ? (
          <div className="mt-10 border border-[#1E1C17] bg-[#0C0C0F] px-6 py-16 text-center">
            <Star className="mx-auto h-7 w-7 text-[#4A4438]" />
            <h3 className="mt-4 font-serif text-2xl font-medium text-[#F5F1E8]">
              No customer reviews yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#9D968B]">
              Have you experienced VYNOIR? Be the first to share your honest review with our
              community.
            </p>
            <button
              type="button"
              onClick={() => setShowWriteForm(true)}
              className="mt-6 inline-flex min-h-[42px] items-center gap-2 border border-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#E2C587] transition-colors hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>Write the First Review</span>
            </button>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="mt-10 border border-[#1E1C17] bg-[#0C0C0F] px-6 py-14 text-center">
            <p className="font-serif text-xl text-[#F5F1E8]">
              No reviews for {selectedFragrance} yet
            </p>
            <button
              type="button"
              onClick={() => setSelectedFragrance('All')}
              className="mt-4 border border-[#C9A45C] px-4 py-2 text-xs text-[#E2C587] hover:bg-[#C9A45C] hover:text-[#060607] cursor-pointer"
            >
              View All Reviews
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {filteredReviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between border border-[#1E1C17] bg-[#0D0D10] p-6 transition-colors duration-200 hover:border-[#C9A45C]/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-0.5 text-[#C9A45C]"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star
                          key={index}
                          className={`h-3.5 w-3.5 ${
                            index < review.rating
                              ? 'fill-[#C9A45C] text-[#C9A45C]'
                              : 'text-[#2D2A24]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#7D776D] tabular-nums">{review.date}</span>
                  </div>

                  <p className="mt-3 text-xs tracking-wider text-[#C9A45C]">
                    {review.productName}
                  </p>

                  <blockquote className="mt-3 text-sm leading-relaxed text-[#D8D2C7]">
                    “{review.comment}”
                  </blockquote>
                </div>

                <div className="mt-6 border-t border-[#1C1A16] pt-4">
                  <p className="font-serif text-lg font-medium text-[#F5F1E8]">{review.author}</p>
                  <p className="mt-0.5 text-xs text-[#9D968B]">
                    {review.role} · {review.city}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
