import { useMemo, useState } from 'react';
import { ArrowRight, Plus, Share2 } from 'lucide-react';
import { HERO_IMAGE_URL } from '../lib/defaults';
import { formatPkr } from '../lib/utils';
import { LoyaltyTier, Product, STORE_WHATSAPP_NUMBER, SocialPlatform } from '../types';
import { ProductImage } from './ProductImage';

interface ShopViewProps {
  products: Product[];
  tiers: LoyaltyTier[];
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, qty: number) => void;
  onNavigateRewards: () => void;
  onShareProduct: (product: Product, platform: SocialPlatform) => void;
}

export function ShopView({
  products,
  tiers,
  onSelectProduct,
  onAddToCart,
  onNavigateRewards,
  onShareProduct,
}: ShopViewProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const p of products) {
      if (p.category) unique.add(p.category);
    }
    return ['All', ...Array.from(unique)];
  }, [products]);

  const filtered = useMemo(() => {
    const base = products.filter((p) => {
      const catOk = activeCategory === 'All' || p.category === activeCategory;
      const stockOk = !inStockOnly || (p.inStock && p.stock > 0);
      const q = searchTerm.trim().toLowerCase();
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catOk && stockOk && qOk;
    });
    if (sortBy === 'price_asc') return [...base].sort((a, b) => a.price - b.price);
    if (sortBy === 'price_desc') return [...base].sort((a, b) => b.price - a.price);
    return base;
  }, [products, activeCategory, inStockOnly, searchTerm, sortBy]);

  const platinumTier = tiers.find((t) => t.id === 'platinum_member') || tiers[tiers.length - 1];

  return (
    <div className="space-y-16 md:space-y-20">
      {/* Split Editorial Hero */}
      <section className="max-w-[1280px] mx-auto px-6 pt-8 md:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div className="space-y-5">
              <p className="text-xs font-medium text-[#63605A]">
                Multan flagship · Cash on Delivery nationwide
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] tracking-tight text-[#18181B]">
                Everyday essentials built to reward every order.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#63605A] max-w-[46ch]">
                Curated homeware, audio, fragrance, and personal care from SAHULATMART.pk. Earn automated birthday gifts, social sharing vouchers, and free shipping as you move up five loyalty levels.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-8">
              <a
                href="#collection"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] transition-colors whitespace-nowrap shrink-0"
              >
                Explore collection
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={onNavigateRewards}
                className="px-5 py-3 text-sm font-medium text-[#18181B] border border-[#E5E3DE] bg-white rounded-lg hover:bg-[#F2F0EC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                View rewards
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[300px] rounded-xl overflow-hidden border border-[#E5E3DE] bg-[#ECEAE4]">
              <img
                src={HERO_IMAGE_URL}
                alt="Curated SAHULATMART.pk home, kitchen, fragrance, and textile essentials"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column overview strip below hero */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 mt-8 border-t border-[#E5E3DE]">
          <div>
            <p className="text-xs text-[#63605A]">Store location</p>
            <p className="text-sm font-medium text-[#18181B] mt-1">Bahawalpur Bypass Chowk</p>
          </div>
          <div>
            <p className="text-xs text-[#63605A]">Loyalty tiers</p>
            <p className="text-sm font-medium text-[#18181B] mt-1 tabular-nums">
              {tiers.length} levels · Up to {platinumTier?.birthdayDiscountPct || 25}% bday
            </p>
          </div>
          <div>
            <p className="text-xs text-[#63605A]">Social rewards</p>
            <p className="text-sm font-medium text-[#18181B] mt-1">Facebook, Instagram, TikTok</p>
          </div>
          <div>
            <p className="text-xs text-[#63605A]">WhatsApp desk</p>
            <p className="text-sm font-mono font-medium text-[#18181B] mt-1 tabular-nums">
              {STORE_WHATSAPP_NUMBER}
            </p>
          </div>
        </div>
      </section>

      {/* Featured Collection */}
      <section id="collection" className="max-w-[1280px] mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E3DE]">
          <div>
            <h2 className="font-display text-2xl md:text-3xl text-[#18181B]">
              Featured Collection
            </h2>
            <p className="text-sm text-[#63605A] mt-1">
              Click any item for specs, honest customer reviews, WhatsApp enquiry, or share-to-earn links.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="text-sm border border-[#E5E3DE] bg-white rounded-lg px-3.5 py-2 w-48 focus:outline-2 focus:outline-[#0F5132]"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
              aria-label="Sort products"
              className="text-sm border border-[#E5E3DE] bg-white rounded-lg px-3 py-2 focus:outline-2 focus:outline-[#0F5132]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#63605A] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#0F5132]"
              />
              In stock only
            </label>
          </div>
        </div>

        {/* Interactive category filter controls */}
        <div className="flex items-center gap-1 p-1 bg-[#F2F0EC] rounded-lg w-fit max-w-full overflow-x-auto mt-6">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeCategory === category
                  ? 'bg-white text-[#18181B] shadow-sm'
                  : 'text-[#63605A] hover:text-[#18181B]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#63605A]">
            No products matched your filter. Try selecting All categories.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 mt-8">
            {filtered.map((product) => (
              <article
                key={product.id}
                className="group bg-white border border-[#E5E3DE] rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#F2F0EC] text-left cursor-pointer block"
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    category={product.category}
                    title={product.name}
                  />
                </button>

                <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#63605A]">
                      {product.category} · {product.inStock ? 'In stock' : 'Out of stock'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left mt-1 cursor-pointer block"
                    >
                      <h3 className="text-base font-semibold text-[#18181B] group-hover:text-[#0F5132] transition-colors">
                        {product.name}
                      </h3>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E5E3DE]">
                    <div className="tabular-nums">
                      <span className="font-mono text-sm font-medium text-[#18181B]">
                        {formatPkr(product.price)}
                      </span>
                      {product.compareAtPrice && product.compareAtPrice > product.price && (
                        <span className="font-mono text-xs text-[#63605A] line-through ml-2">
                          {formatPkr(product.compareAtPrice)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onShareProduct(product, 'facebook')}
                        aria-label={`Share ${product.name} to earn`}
                        title="Share to earn voucher"
                        className="p-2 text-[#63605A] hover:text-[#0F5132] hover:bg-[#F2F0EC] rounded-lg transition-colors cursor-pointer"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!product.inStock}
                        onClick={() => onAddToCart(product, 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#0F5132] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Rewards Program Callout Section */}
      <section className="max-w-[1280px] mx-auto px-6 pb-8">
        <div className="bg-white border border-[#E5E3DE] rounded-xl p-8 md:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-8 space-y-2.5">
            <p className="text-xs font-medium text-[#63605A]">Automated rewards &amp; social sharing</p>
            <h2 className="font-display text-2xl md:text-3xl text-[#18181B]">
              Earn unique discount vouchers for honest reviews and shares.
            </h2>
            <p className="text-sm text-[#63605A] leading-relaxed max-w-[60ch]">
              Positive and critical feedback qualify equally. Submit your Facebook, Instagram, TikTok, or WhatsApp Status link for verification, receive a unique reference ID, and get an automatically issued voucher on approval.
            </p>
          </div>
          <div className="md:col-span-4 flex md:justify-end">
            <button
              type="button"
              onClick={onNavigateRewards}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Rewards Hub
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
