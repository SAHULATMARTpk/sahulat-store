import { FormEvent, useEffect, useState } from 'react';
import { MessageCircle, Share2, Star, X } from 'lucide-react';
import {
  Product,
  Review,
  SocialPlatform,
  UserProfile,
} from '../types';
import { loadProductReviews, submitProductReview } from '../lib/storeService';
import { buildWhatsappLink, formatPkr, formatTimestamp } from '../lib/utils';
import { ProductImage } from './ProductImage';

interface ProductModalProps {
  product: Product | null;
  profile: UserProfile | null;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onShareToEarn: (product: Product, platform: SocialPlatform) => void;
  onRequestSignIn: () => void;
}

export function ProductModal({
  product,
  profile,
  onClose,
  onAddToCart,
  onShareToEarn,
  onRequestSignIn,
}: ProductModalProps) {
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isIncentivized, setIsIncentivized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');

  useEffect(() => {
    if (!product) return;
    setQty(1);
    setReviewNotice('');
    setLoadingReviews(true);
    loadProductReviews(product.id)
      .then((rows) => setReviews(rows))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  if (!product) return null;

  const productLink = `${window.location.origin}/?product=${encodeURIComponent(product.slug)}`;
  const waEnquiryUrl = buildWhatsappLink(
    `Assalam-o-Alaikum SAHULATMART.pk! I have an enquiry about:\n${product.name} (${formatPkr(product.price)})\nLink: ${productLink}`
  );

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (!profile) {
      onRequestSignIn();
      return;
    }
    if (comment.trim().length < 5) {
      setReviewNotice('Please share at least 5 characters of honest feedback.');
      return;
    }
    setSubmitting(true);
    setReviewNotice('');
    try {
      const saved = await submitProductReview({
        product,
        profile,
        rating,
        comment,
        isIncentivized,
      });
      setReviews((prev) => [saved, ...prev]);
      setComment('');
      setRating(5);
      setIsIncentivized(false);
      setReviewNotice('Thank you! Your honest review has been posted.');
    } catch (err) {
      setReviewNotice(
        err instanceof Error ? err.message : 'Unable to save review right now.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E5E3DE] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E3DE] sticky top-0 bg-white z-10">
          <div className="text-xs text-[#63605A]">
            <span>{product.category}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{product.inStock ? `${product.stock} in stock` : 'Out of stock'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-2 text-[#63605A] hover:text-[#18181B] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 md:p-8">
          <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#F2F0EC] border border-[#E5E3DE]">
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              category={product.category}
              title={product.name}
            />
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <h2 id="pdp-title" className="font-display text-2xl md:text-3xl text-[#18181B] leading-tight">
                {product.name}
              </h2>

              <div className="flex items-baseline gap-3 mt-3 tabular-nums">
                <span className="font-mono text-xl font-medium text-[#18181B]">
                  {formatPkr(product.price)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="font-mono text-sm text-[#63605A] line-through">
                    {formatPkr(product.compareAtPrice)}
                  </span>
                )}
                {avgRating && (
                  <span className="text-xs text-[#63605A] ml-auto">
                    {avgRating} / 5 · {reviews.length} reviews
                  </span>
                )}
              </div>

              <p className="text-sm text-[#63605A] leading-relaxed mt-4">
                {product.description}
              </p>

              {product.specs && product.specs.length > 0 && (
                <div className="mt-4 pt-4 border-t border-[#E5E3DE] text-xs text-[#63605A] flex flex-wrap gap-x-4 gap-y-1.5">
                  {product.specs.map((spec) => (
                    <span key={spec}>{spec}</span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-[#E5E3DE] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-sm text-[#18181B] hover:bg-[#F2F0EC] cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    -
                  </button>
                  <span className="px-3 py-2 font-mono text-sm tabular-nums min-w-[2.5rem] text-center">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stock || 20, q + 1))}
                    className="px-3 py-2 text-sm text-[#18181B] hover:bg-[#F2F0EC] cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => {
                    onAddToCart(product, qty);
                    onClose();
                  }}
                  className="flex-1 px-5 py-2.5 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Add to Bag
                </button>
              </div>

              <a
                href={waEnquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#E5E3DE] text-[#18181B] rounded-lg hover:bg-[#F2F0EC] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#0F5132]" />
                Enquire on WhatsApp
              </a>

              <div className="pt-3 border-t border-[#E5E3DE]">
                <div className="flex items-center gap-1.5 text-xs text-[#63605A] mb-2">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share this product to earn a reward voucher</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['facebook', 'Facebook'],
                      ['instagram', 'Instagram'],
                      ['tiktok', 'TikTok'],
                      ['whatsapp_status', 'WhatsApp Status'],
                    ] as [SocialPlatform, string][]
                  ).map(([platform, label]) => (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => {
                        onClose();
                        onShareToEarn(product, platform);
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-[#F2F0EC] text-[#18181B] rounded-md hover:bg-[#E5E3DE] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Honest Reviews Section */}
        <div className="px-6 md:px-8 pb-8 pt-6 border-t border-[#E5E3DE] bg-[#F9F8F6]/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-lg text-[#18181B]">Customer Reviews</h3>
              <p className="text-xs text-[#63605A] mt-0.5">
                Honest positive and negative feedback are welcomed equally. Reward eligibility never depends on rating.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onShareToEarn(product, 'review');
              }}
              className="text-xs font-medium text-[#0F5132] hover:underline cursor-pointer whitespace-nowrap shrink-0 text-left sm:text-right"
            >
              Claim review reward
            </button>
          </div>

          <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E5E3DE] rounded-lg p-4 mb-6 space-y-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <span className="text-xs font-medium text-[#18181B]">Rate your honest experience</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= rating ? 'fill-[#9A742B] text-[#9A742B]' : 'text-[#CFCAC0]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="Write your genuine experience with quality, delivery, or packaging..."
              className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#63605A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isIncentivized}
                  onChange={(e) => setIsIncentivized(e.target.checked)}
                  className="accent-[#0F5132]"
                />
                Disclose if submitting this review for a store reward voucher
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#27272A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {profile ? (submitting ? 'Posting...' : 'Post Review') : 'Sign in to Review'}
              </button>
            </div>
            {reviewNotice && (
              <p className="text-xs text-[#0F5132]">{reviewNotice}</p>
            )}
          </form>

          {loadingReviews ? (
            <p className="text-xs text-[#63605A]">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <p className="text-xs text-[#63605A]">
              No reviews yet for this product. Share your honest feedback above.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E3DE] bg-white border border-[#E5E3DE] rounded-lg">
              {reviews.map((r) => (
                <div key={r.id} className="p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#63605A]">
                    <span className="font-medium text-[#18181B]">{r.authorName}</span>
                    <span className="tabular-nums">
                      {r.rating} / 5 · {formatTimestamp(r.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-[#18181B] mt-1.5 leading-relaxed">{r.comment}</p>
                  {r.isIncentivized && (
                    <p className="text-xs text-[#63605A] mt-1.5">
                      Incentivized review disclosed — eligible for reward regardless of rating.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
