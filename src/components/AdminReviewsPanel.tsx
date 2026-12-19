import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { Product, Review } from '../types';

interface AdminReviewsPanelProps {
  reviews: Review[];
  products: Product[];
  onAddReview: (review: Omit<Review, 'id'>) => Promise<boolean>;
  onUpdateReview: (reviewId: string, review: Omit<Review, 'id'>) => Promise<boolean>;
  onDeleteReview: (reviewId: string) => Promise<boolean>;
}

export function AdminReviewsPanel({
  reviews,
  products,
  onAddReview,
  onUpdateReview,
  onDeleteReview,
}: AdminReviewsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [author, setAuthor] = useState('');
  const [city, setCity] = useState('');
  const [role, setRole] = useState('');
  const [productName, setProductName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [date, setDate] = useState('');
  const [verified, setVerified] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const productNames = useMemo(
    () => Array.from(new Set(products.map((p) => p.name.trim()).filter(Boolean))),
    [products]
  );

  useEffect(() => {
    if (!editingId && !productName && productNames.length > 0) {
      setProductName(productNames[0]);
    }
  }, [editingId, productName, productNames]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const resetForm = () => {
    setEditingId(null);
    setAuthor('');
    setCity('');
    setRole('');
    setProductName(productNames[0] || '');
    setRating(5);
    setComment('');
    setDate('');
    setVerified(true);
  };

  const openAddForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (review: Review) => {
    setEditingId(review.id);
    setAuthor(review.author);
    setCity(review.city);
    setRole(review.role || '');
    setProductName(review.productName);
    setRating(review.rating);
    setComment(review.comment);
    setDate(review.date || '');
    setVerified(review.verified !== false);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !city.trim() || !productName.trim() || comment.trim().length < 2) {
      return;
    }
    setSaving(true);
    try {
      const payload: Omit<Review, 'id'> = {
        author: author.trim(),
        city: city.trim(),
        role: role.trim() || 'Verified Customer',
        productName: productName.trim(),
        rating,
        comment: comment.trim(),
        date:
          date.trim() ||
          new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        verified,
      };
      const ok = editingId
        ? await onUpdateReview(editingId, payload)
        : await onAddReview(payload);
      if (ok) {
        resetForm();
        setShowForm(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (reviewId: string) => {
    setDeletingId(reviewId);
    try {
      const ok = await onDeleteReview(reviewId);
      if (ok) setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col gap-4 border border-[#242019] bg-[#0F0F13] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-serif text-2xl font-medium text-[#F5F1E8]">
            Customer Reviews ({reviews.length})
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#9D968B]">
            Sirf asli customer reviews aur jo reviews aap yahan se add ya edit karein wahi website
            par dikhte hain. Koi default ya fake review nahi hai.
            {averageRating ? ` Average Rating: ${averageRating} / 5.` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Review</span>
        </button>
      </div>

      {/* Add / Edit Review Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="border border-[#2A251D] bg-[#0D0D10] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E1C17] pb-4">
            <h4 className="font-serif text-xl font-medium text-[#E2C587]">
              {editingId ? 'Edit Review' : 'Add Customer Review'}
            </h4>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((starValue) => (
                <button
                  key={starValue}
                  type="button"
                  onClick={() => setRating(starValue)}
                  aria-label={`Rate ${starValue} out of 5 stars`}
                  className="p-1 text-[#C9A45C] cursor-pointer"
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

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">Customer Name *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Customer full name"
                className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">City *</label>
              <input
                type="text"
                required
                maxLength={60}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lahore"
                className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">
                Role / Label (Optional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Verified Customer"
                className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">Perfume Name *</label>
              {productNames.length > 0 ? (
                <select
                  required
                  value={productNames.includes(productName) ? productName : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setProductName('');
                    } else {
                      setProductName(e.target.value);
                    }
                  }}
                  className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] focus:border-[#C9A45C] focus:outline-none"
                >
                  {productNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  {!productNames.includes(productName) && productName && (
                    <option value="__custom__">{productName}</option>
                  )}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Enter perfume name"
                  className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CFC8BC]">Date (Optional)</label>
              <input
                type="text"
                maxLength={40}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="e.g. December 2026"
                className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs text-[#CFC8BC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                  className="h-4 w-4 accent-[#C9A45C]"
                />
                <span>Mark as Verified Review</span>
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-[#CFC8BC]">Review Message *</label>
              <textarea
                required
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write the customer review..."
                className="mt-1.5 w-full border border-[#26231D] bg-[#070709] px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6D685F] focus:border-[#C9A45C] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#2A261F] px-4 py-2 text-xs text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-2 bg-[#C9A45C] px-5 py-2 text-xs font-semibold tracking-wider text-[#060607] hover:bg-[#E2C587] disabled:opacity-60 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Review'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Reviews List */}
      {reviews.length === 0 ? (
        <div className="border border-[#1E1C17] bg-[#0C0C0F] px-6 py-14 text-center">
          <Star className="mx-auto h-7 w-7 text-[#4A4438]" />
          <p className="mt-3 font-serif text-xl text-[#F5F1E8]">No Reviews Yet</p>
          <p className="mt-1 text-xs text-[#9D968B]">
            Jab real customers review submit karein ge ya aap "Add Review" se add karein ge to yahan
            nazar aayenge.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {reviews.map((review) => {
            const isConfirming = confirmDeleteId === review.id;
            const isDeleting = deletingId === review.id;
            return (
              <div
                key={review.id}
                className="flex flex-col justify-between border border-[#1E1C17] bg-[#0D0D10] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-0.5 text-[#C9A45C]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < review.rating
                                ? 'fill-[#C9A45C] text-[#C9A45C]'
                                : 'text-[#2D2A24]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-xs font-medium text-[#E2C587]">
                        {review.productName}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#7D776D] tabular-nums">{review.date}</span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#D8D2C7]">
                    “{review.comment}”
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#1C1A16] pt-4">
                  <div>
                    <p className="font-serif text-base font-medium text-[#F5F1E8]">
                      {review.author}
                    </p>
                    <p className="text-[11px] text-[#9D968B]">
                      {review.role} · {review.city}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(review)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#26231D] px-3 py-1.5 text-xs text-[#CFC8BC] hover:border-[#C9A45C] hover:text-[#E2C587] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleConfirmDelete(review.id)}
                          className="min-h-[34px] bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] border border-[#2A261F] px-2.5 py-1.5 text-xs text-[#9D968B] hover:text-[#F5F1E8] cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(review.id)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#26231D] px-3 py-1.5 text-xs text-[#9D968B] hover:border-red-500/60 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
