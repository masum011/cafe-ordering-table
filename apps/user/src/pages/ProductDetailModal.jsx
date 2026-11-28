import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, X, ShoppingCart, ShieldAlert, Check } from 'lucide-react';
import { ProductMedia } from '@cafe/shared/components/ui/ProductMedia.jsx';
import { formatCurrency } from '@cafe/shared/utils/format.js';
import { useCartStore } from '@cafe/shared/store/useCartStore.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';

export function ProductDetailModal({ product, initialVariantName = null, open, onClose, currency = '₹' }) {
  const addItem = useCartStore((s) => s.addItem);
  const { ageVerified, setAgeVerified } = useSessionStore();
  const { showToast } = useToast();

  // Map of variantName (or '__base__') -> quantity
  const [variantQtys, setVariantQtys] = useState({});
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [instructions, setInstructions] = useState('');
  const [localAgeConfirm, setLocalAgeConfirm] = useState(false);

  useEffect(() => {
    if (!product || !open) return;
    const variants = product.variants || [];
    if (variants.length > 0) {
      const initialKey = initialVariantName && variants.some((v) => v.name === initialVariantName)
        ? initialVariantName
        : variants[0].name;
      const map = {};
      variants.forEach((v) => {
        map[v.name] = v.name === initialKey ? 1 : 0;
      });
      setVariantQtys(map);
    } else {
      setVariantQtys({ __base__: 1 });
    }
    setSelectedAddons([]);
    setInstructions('');
    setLocalAgeConfirm(ageVerified);
  }, [product, initialVariantName, open, ageVerified]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  const variants = product?.variants || [];
  const addonGroups = product?.addon_groups || [];
  const addonsTotal = selectedAddons.reduce((acc, a) => acc + Number(a.price || 0), 0);

  const updateQty = (key, delta) => {
    setVariantQtys((prev) => {
      const next = Math.max(0, Math.min(20, (prev[key] || 0) + delta));
      return { ...prev, [key]: next };
    });
  };

  const toggleAddon = (group, addon) => {
    if (group.selection_type === 'single') {
      const groupAddonIds = new Set((group.addons || []).map((a) => a.id));
      const already = selectedAddons.some((a) => a.id === addon.id);
      const filtered = selectedAddons.filter((a) => !groupAddonIds.has(a.id));
      setSelectedAddons(already ? filtered : [...filtered, addon]);
    } else {
      const exists = selectedAddons.some((a) => a.id === addon.id);
      setSelectedAddons(
        exists ? selectedAddons.filter((a) => a.id !== addon.id) : [...selectedAddons, addon]
      );
    }
  };

  // Compute total quantity and total price across all selected variants
  const basePrice = Number(product?.price || 0);
  let totalQty = 0;
  let totalPrice = 0;

  if (variants.length > 0) {
    variants.forEach((v) => {
      const q = variantQtys[v.name] || 0;
      if (q > 0) {
        totalQty += q;
        totalPrice += (basePrice + Number(v.priceDelta || 0) + addonsTotal) * q;
      }
    });
  } else {
    totalQty = variantQtys.__base__ || 0;
    totalPrice = (basePrice + addonsTotal) * totalQty;
  }

  const missingRequiredGroup = addonGroups.find((g) => {
    if (!g.is_required) return false;
    const ids = new Set((g.addons || []).map((a) => a.id));
    return !selectedAddons.some((sa) => ids.has(sa.id));
  });

  const needsAgeCheck = Boolean(product?.requires_age_verification) && !localAgeConfirm;
  const isDisabled = !product || product.is_sold_out || totalQty === 0 || Boolean(missingRequiredGroup) || needsAgeCheck;

  const handleAdd = () => {
    if (!product) return;
    if (product.requires_age_verification && localAgeConfirm) {
      setAgeVerified(true);
    }

    if (variants.length > 0) {
      variants.forEach((v) => {
        const q = variantQtys[v.name] || 0;
        if (q > 0) {
          addItem({
            product,
            variantName: v.name,
            variantPriceDelta: Number(v.priceDelta || 0),
            addons: selectedAddons,
            quantity: q,
            specialInstructions: instructions.trim(),
          });
        }
      });
    } else if (totalQty > 0) {
      addItem({
        product,
        variantName: '',
        variantPriceDelta: 0,
        addons: selectedAddons,
        quantity: totalQty,
        specialInstructions: instructions.trim(),
      });
    }

    showToast(`Added ${totalQty} × ${product.name} to cart`);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && product && (
        <motion.div
          key={product.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/35"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          {/* Transparent dimmed backdrop click-to-close */}
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

          {/* Bottom Sheet (mobile) / Centered Compact Card (desktop) */}
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: 'spring', damping: 30, stiffness: 380, mass: 0.85 }}
            className="relative z-10 w-full md:max-w-md bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-[#EAE7E1]/80 flex flex-col max-h-[85dvh]"
          >
        {/* Drag Handle */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#D6D3CD]" />
        </div>

        {/* Floating Circular Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white border border-[#EAE7E1] shadow-md flex items-center justify-center text-[#1C1917] hover:bg-[#F7F6F3] transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4 space-y-4">
          {/* Compact Top Product Row: Square Image Left + Title & Description Right */}
          <div className="flex items-start gap-3.5 pr-8">
            <div className="w-24 h-24 rounded-2xl overflow-hidden shrink-0 border border-[#EAE7E1] bg-[#F7F6F3]">
              <ProductMedia
                src={product.image_url}
                name={product.name}
                requiresAge={product.requires_age_verification}
                aspectClass="w-full h-full"
              />
            </div>

            <div className="min-w-0 flex-1 pt-0.5 space-y-1">
              <h2 className="text-lg font-bold text-[#1C1917] leading-snug">
                {product.name}
              </h2>
              {product.description && (
                <p className="text-xs text-[#6B6661] leading-relaxed line-clamp-3">
                  {product.description}
                </p>
              )}
              {product.is_sold_out && (
                <span className="inline-block text-[11px] font-semibold text-[#D92626]">
                  Currently Sold Out
                </span>
              )}
            </div>
          </div>

          {/* Side-by-Side Variant / Base Price + Stepper Boxes */}
          <div className={`grid gap-2.5 ${variants.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {variants.length > 0 ? (
              variants.map((v) => {
                const qty = variantQtys[v.name] || 0;
                const price = basePrice + Number(v.priceDelta || 0);
                return (
                  <div
                    key={v.name}
                    className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                      qty > 0
                        ? 'bg-[#FDF2F2] border-[#FECACA]'
                        : 'bg-[#FEF7F7] border-[#F5E1E1]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-[#6B6661] truncate">
                        {v.name}
                      </div>
                      <div className="font-mono text-sm font-bold text-[#1C1917] tabular-nums mt-0.5">
                        {formatCurrency(price, currency)}
                      </div>
                    </div>

                    <div className="flex items-center bg-white rounded-xl border border-[#EAE7E1] shadow-2xs h-9 px-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(v.name, -1)}
                        className="w-7 h-8 flex items-center justify-center text-[#D92626] hover:bg-[#FDF2F2] rounded-lg transition-colors"
                        aria-label={`Decrease ${v.name}`}
                      >
                        <Minus className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold text-[#1C1917] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(v.name, 1)}
                        className="w-7 h-8 flex items-center justify-center text-[#D92626] hover:bg-[#FDF2F2] rounded-lg transition-colors"
                        aria-label={`Increase ${v.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-[#FECACA] bg-[#FDF2F2] p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#6B6661]">
                    Price
                  </div>
                  <div className="font-mono text-base font-bold text-[#1C1917] tabular-nums">
                    {formatCurrency(basePrice, currency)}
                  </div>
                </div>

                <div className="flex items-center bg-white rounded-xl border border-[#EAE7E1] shadow-2xs h-10 px-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty('__base__', -1)}
                    className="w-9 h-8 flex items-center justify-center text-[#D92626] hover:bg-[#FDF2F2] rounded-lg"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-bold text-[#1C1917] tabular-nums">
                    {variantQtys.__base__ || 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty('__base__', 1)}
                    className="w-9 h-8 flex items-center justify-center text-[#D92626] hover:bg-[#FDF2F2] rounded-lg"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Optional Add-on Groups (Compact Chips) */}
          {addonGroups.length > 0 && (
            <div className="space-y-3 pt-1">
              {addonGroups.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1C1917]">{group.name}</span>
                    <span className="text-[11px] text-[#6B6661]">
                      {group.is_required ? 'Required' : 'Optional'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(group.addons || []).map((addon) => {
                      const checked = selectedAddons.some((a) => a.id === addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddon(group, addon)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs inline-flex items-center gap-1.5 transition-colors ${
                            checked
                              ? 'border-[#D92626] bg-[#FDF2F2] text-[#D92626] font-semibold'
                              : 'border-[#EAE7E1] bg-white text-[#44403C] hover:bg-[#F7F6F3]'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{addon.name}</span>
                          {Number(addon.price) > 0 && (
                            <span className="font-mono text-[11px] opacity-80">
                              +{formatCurrency(addon.price, currency)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Age Verification for Smoking Products */}
          {product.requires_age_verification && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>18+ Age Verification Required</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer text-xs text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={localAgeConfirm}
                  onChange={(e) => setLocalAgeConfirm(e.target.checked)}
                  className="w-4 h-4 accent-[#D92626] rounded"
                />
                <span>I confirm I am 18+ years old.</span>
              </label>
            </div>
          )}

          {/* Slim 1-Line Special Instructions */}
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Special note (e.g. less sugar, extra hot)..."
            className="w-full h-10 px-3.5 rounded-xl border border-[#EAE7E1] bg-[#F7F6F3] text-xs text-[#1C1917] placeholder:text-[#6B6661] focus:outline-none focus:border-[#D92626] focus:bg-white"
          />
        </div>

        {/* Bottom Action CTA */}
        <div className="px-4 pb-4 pt-1 pb-safe shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            disabled={isDisabled}
            onClick={handleAdd}
            className="w-full h-12 px-5 rounded-2xl bg-[#D92626] hover:bg-[#B91C1C] disabled:bg-[#E7E4DC] disabled:text-[#8E8A82] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <ShoppingCart className="w-4 h-4 shrink-0" />
            <span>
              {product.is_sold_out
                ? 'Sold Out'
                : totalQty === 0
                ? 'Select quantity'
                : missingRequiredGroup
                ? `Select ${missingRequiredGroup.name}`
                : needsAgeCheck
                ? 'Confirm 18+ Above'
                : `Add to Cart · ${formatCurrency(totalPrice, currency)}`}
            </span>
          </motion.button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
