import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X, Plus, Coffee, CupSoda, Droplets, Sparkles, Flame, Wine, LayoutGrid } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useCartStore } from '@cafe/shared/store/useCartStore.js';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { ProductMedia } from '@cafe/shared/components/ui/ProductMedia.jsx';
import { MenuCatalogSkeleton, MenuSidebarSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { ProductDetailModal } from './ProductDetailModal.jsx';
import { formatCurrency } from '@cafe/shared/utils/format.js';
import bottledWaterImage from '@/src/assets/images/cafe_bottled_water_1795810097773.jpg';
import energyDrinkImage from '@/src/assets/images/cafe_energy_drink_1795810098941.jpg';
import chocolateShakeImage from '@/src/assets/images/cafe_chocolate_shake_1795810099119.jpg';

const LEGACY_CATEGORY_IMAGES = {
  '/src/assets/images/cafe_bottled_water_1795810097773.jpg': bottledWaterImage,
  '/src/assets/images/cafe_energy_drink_1795810098941.jpg': energyDrinkImage,
  '/src/assets/images/cafe_chocolate_shake_1795810099119.jpg': chocolateShakeImage,
};

function getCategoryThumb(cat, products) {
  if (cat.image_url) return LEGACY_CATEGORY_IMAGES[cat.image_url] || cat.image_url;
  const match = products.find((p) => p.category_id === cat.id && p.image_url);
  return LEGACY_CATEGORY_IMAGES[match?.image_url] || match?.image_url || '';
}

function getCategoryFallbackIcon(name = '') {
  const n = name.toLowerCase();
  if (n.includes('smok')) return Flame;
  if (n.includes('water')) return Droplets;
  if (n.includes('energy')) return Sparkles;
  if (n.includes('shake')) return CupSoda;
  if (n.includes('soft')) return Wine;
  return Coffee;
}

export function MenuPage() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProduct, setActiveProduct] = useState(null);
  const [preselectedVariant, setPreselectedVariant] = useState(null);

  const addItem = useCartStore((s) => s.addItem);
  const { showToast } = useToast();

  const { data: outlet } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const { data: catalog, isLoading, isError, refetch } = useQuery({
    queryKey: ['catalog'],
    queryFn: api.getCatalog,
  });

  const currency = outlet?.currency_symbol || '₹';
  const categories = catalog?.categories || [];
  const products = catalog?.products || [];

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = selectedCategory === 'all' || p.category_id === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  // Group by category for clean bold headings like the reference screenshot
  const groupedSections = useMemo(() => {
    if (selectedCategory !== 'all') {
      const cat = categories.find((c) => c.id === selectedCategory);
      return cat ? [{ category: cat, items: filteredProducts }] : [];
    }
    return categories
      .map((cat) => ({
        category: cat,
        items: filteredProducts.filter((p) => p.category_id === cat.id),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [categories, filteredProducts, selectedCategory]);

  const openModal = (product, variantName = null) => {
    setPreselectedVariant(variantName);
    setActiveProduct(product);
  };

  const handleQuickAdd = (e, product) => {
    e.stopPropagation();
    if (product.is_sold_out) return;

    const hasOptions =
      (product.variants && product.variants.length > 0) ||
      (product.addon_groups && product.addon_groups.length > 0) ||
      product.requires_age_verification;

    if (hasOptions) {
      openModal(product, product.variants?.[0]?.name || null);
      return;
    }

    addItem({
      product,
      variantName: '',
      variantPriceDelta: 0,
      addons: [],
      quantity: 1,
      specialInstructions: '',
    });
    showToast(`Added ${product.name}`);
  };

  return (
    <div className="flex min-h-[calc(100dvh-72px)] sm:min-h-[calc(100dvh-80px)]">
      {/* Left Vertical Category Sidebar */}
      <aside
        aria-label="Category sidebar"
        className="w-[84px] sm:w-44 md:w-52 shrink-0 bg-white border-r border-[#EAE7E1] sticky top-[72px] sm:top-20 h-[calc(100dvh-72px)] sm:h-[calc(100dvh-80px)] overflow-y-auto no-scrollbar py-3 px-1.5 sm:px-3 space-y-1.5"
      >
        {isLoading ? (
          <MenuSidebarSkeleton count={6} />
        ) : (
          <>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`w-full rounded-xl p-1.5 sm:px-2.5 sm:py-2 flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 text-center sm:text-left transition-colors ${
                selectedCategory === 'all'
                  ? 'text-[#D92626]'
                  : 'text-[#44403C] hover:bg-[#F7F6F3]'
              }`}
            >
              <div
                className={`w-11 h-11 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
                  selectedCategory === 'all'
                    ? 'border-[#D92626] bg-white text-[#D92626]'
                    : 'border-[#EAE7E1] bg-[#F7F6F3] text-[#6B6661]'
                }`}
              >
                <LayoutGrid className="w-4.5 h-4.5" />
              </div>
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-tight leading-tight line-clamp-2">
                All
              </span>
            </button>

            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              const thumb = getCategoryThumb(cat, products);
              const FallbackIcon = getCategoryFallbackIcon(cat.name);

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full rounded-xl p-1.5 sm:px-2.5 sm:py-2 flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 text-center sm:text-left transition-colors ${
                    active
                      ? 'text-[#D92626]'
                      : 'text-[#44403C] hover:bg-[#F7F6F3]'
                  }`}
                >
                  <div
                    className={`w-12 h-12 sm:w-10 sm:h-10 rounded-full overflow-hidden shrink-0 border-2 flex items-center justify-center bg-[#F7F6F3] transition-colors ${
                      active ? 'border-[#D92626]' : 'border-transparent'
                    }`}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={cat.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FallbackIcon className={`w-4.5 h-4.5 ${active ? 'text-[#D92626]' : 'text-[#6B6661]'}`} />
                    )}
                  </div>
                  <span className="text-[10px] sm:text-xs font-bold uppercase tracking-tight leading-tight line-clamp-2">
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </>
        )}
      </aside>

      {/* Right Product List Area */}
      <div className="flex-1 min-w-0 px-3 sm:px-5 pt-3 pb-24 space-y-4">
        {/* Simple Search Field */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B6661] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu..."
            className="w-full h-10 pl-9 pr-9 rounded-xl bg-white border border-[#EAE7E1] text-sm text-[#1C1917] placeholder:text-[#6B6661] focus:outline-none focus:border-[#D92626]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#6B6661]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Product List */}
        {isLoading ? (
          <MenuCatalogSkeleton />
        ) : isError ? (
          <div className="bg-white border border-[#EAE7E1] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-[#B91C1C]">Unable to load menu.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-[40px] px-4 rounded-xl bg-[#D92626] text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : groupedSections.length === 0 ? (
          <div className="bg-white border border-[#EAE7E1] rounded-2xl p-8 text-center space-y-2">
            <p className="text-sm font-medium text-[#1C1917]">No items found</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="min-h-[38px] px-4 rounded-xl border border-[#EAE7E1] text-xs font-medium"
            >
              Show All Items
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedCategory}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              {groupedSections.map(({ category, items }) => (
                <section key={category.id} className="space-y-2">
                  <h2 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-tight text-[#1C1917]">
                    {category.name}
                  </h2>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {items.map((product) => {
                      const variants = product.variants || [];
                      return (
                        <motion.article
                          key={product.id}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => openModal(product, variants[0]?.name || null)}
                          className={`h-full bg-white rounded-2xl border border-[#EAE7E1] shadow-[0_1px_4px_rgba(0,0,0,0.03)] pl-0 pr-2 py-2 flex items-stretch gap-2 cursor-pointer transition-shadow hover:shadow-sm ${
                            product.is_sold_out ? 'opacity-60' : ''
                          }`}
                        >
                        {/* Left Square Thumbnail */}
                        <div className="relative w-[76px] h-[76px] sm:w-24 sm:h-24 shrink-0 rounded-xl overflow-hidden bg-[#F7F6F3]">
                          <ProductMedia
                            src={product.image_url}
                            name={product.name}
                            requiresAge={product.requires_age_verification}
                            aspectClass="w-full h-full"
                          />
                          {product.is_sold_out && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <span className="text-[11px] font-semibold text-white">Sold Out</span>
                            </div>
                          )}
                        </div>

                        {/* Right Info + Variant Price Boxes + Red '+' Button */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                          <div>
                            <h3 className="text-[13px] sm:text-sm font-semibold text-[#1C1917] leading-snug line-clamp-2">
                              {product.name}
                            </h3>
                            {product.requires_age_verification && (
                              <span className="text-[11px] text-[#6B6661] block mt-0.5">18+ Age Verified</span>
                            )}
                          </div>

                          <div className="flex items-end justify-between gap-1.5 mt-1.5">
                            {/* Variant Price Chips (Soft blush box style from reference) */}
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              {variants.length > 0 ? (
                                variants.slice(0, 2).map((v) => {
                                  const vPrice = Number(product.price) + Number(v.priceDelta || 0);
                                  return (
                                    <button
                                      key={v.name}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openModal(product, v.name);
                                      }}
                                      className="bg-[#FDF2F2] hover:bg-[#FEE2E2] rounded-lg px-1.5 py-0.5 text-left transition-colors"
                                    >
                                      <div className="text-[9px] font-semibold uppercase tracking-wide text-[#6B6661] leading-none">
                                        {v.name}
                                      </div>
                                      <div className="font-mono text-xs sm:text-sm font-bold text-[#D92626] tabular-nums leading-tight mt-0.5">
                                        {formatCurrency(vPrice, currency)}
                                      </div>
                                    </button>
                                  );
                                })
                              ) : (
                                <div className="bg-[#FDF2F2] rounded-lg px-2 py-1">
                                  <div className="font-mono text-xs sm:text-sm font-bold text-[#D92626] tabular-nums leading-none">
                                    {formatCurrency(product.price, currency)}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Square Red '+' Add Button */}
                            <button
                              type="button"
                              disabled={product.is_sold_out}
                              onClick={(e) => handleQuickAdd(e, product)}
                              className="w-9 h-9 rounded-lg bg-[#D92626] hover:bg-[#B91C1C] disabled:bg-[#D6D3CD] text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-xs"
                              aria-label={`Add ${product.name}`}
                            >
                              <Plus className="w-5 h-5" strokeWidth={2.5} />
                            </button>
                          </div>
                        </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      <ProductDetailModal
        product={activeProduct}
        initialVariantName={preselectedVariant}
        open={Boolean(activeProduct)}
        onClose={() => setActiveProduct(null)}
        currency={currency}
      />
    </div>
  );
}
