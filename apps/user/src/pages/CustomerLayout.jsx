import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ReceiptText, ChevronRight, ShoppingBag, ArrowLeft, Coffee } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { useCartStore } from '@cafe/shared/store/useCartStore.js';
import { formatCurrency } from '@cafe/shared/utils/format.js';

export function CustomerLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const outletEl = useOutlet();
  const {
    orderPreference,
    tableNumber,
    deliveryInfo,
    getCurrentSessionToken,
    setTableSessionToken,
    setDeliverySessionToken,
  } = useSessionStore();
  const cartItems = useCartStore((s) => s.items);

  const isLocalDelivery = orderPreference === 'local_delivery';
  const hasValidContext = isLocalDelivery
    ? Boolean(deliveryInfo?.address?.trim())
    : Boolean(tableNumber);

  useEffect(() => {
    if (!hasValidContext) {
      navigate('/', { replace: true });
    }
  }, [hasValidContext, navigate]);

  const { data: outlet } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const sessionToken = getCurrentSessionToken();
  const { data: sessionData } = useQuery({
    queryKey: ['current-session', orderPreference, tableNumber, sessionToken],
    queryFn: () => api.getCurrentSession(tableNumber, sessionToken, orderPreference),
    enabled: hasValidContext,
    refetchInterval: 10000,
  });

  const activeSession = sessionData?.session || null;

  useEffect(() => {
    if (activeSession?.session_token) {
      if (isLocalDelivery) {
        setDeliverySessionToken(activeSession.session_token);
      } else if (tableNumber) {
        setTableSessionToken(tableNumber, activeSession.session_token);
      }
    }
  }, [activeSession?.session_token, isLocalDelivery, tableNumber, setTableSessionToken, setDeliverySessionToken]);

  const currency = outlet?.currency_symbol || '₹';
  const totalCartQty = cartItems.reduce((acc, it) => acc + it.quantity, 0);
  const totalCartAmount = cartItems.reduce(
    (acc, it) => acc + (it.unitPrice + it.addonsTotal) * it.quantity,
    0
  );

  const isMenuRoute = location.pathname === '/menu';
  const activeRoundsCount = (activeSession?.orders || []).filter((o) => o.status !== 'Cancelled').length;

  return (
    <div className="customer-theme min-h-dvh bg-[#F7F6F3] text-[#1C1917] flex flex-col">
      {/* Ultra-Clean Single-Row Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#EAE7E1]">
        <div className="max-w-7xl mx-auto px-3.5 md:px-6 h-[72px] sm:h-20 flex items-center justify-between gap-3">
          {/* Left: Back (if not menu) + Brand Emblem + Title + Order Preference Info */}
          <div className="flex items-center gap-2.5 min-w-0">
            {!isMenuRoute && (
              <Link
                to="/menu"
                className="min-w-[38px] min-h-[38px] -ml-1 rounded-xl flex items-center justify-center text-[#1C1917] hover:bg-[#F3F1EC] transition-colors shrink-0"
                aria-label="Back to menu"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <Link
                to="/menu"
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-amber-500 flex items-center justify-center shrink-0"
                aria-label="ApnaTea Menu"
              >
                <Coffee className="w-6 h-6 sm:w-7 sm:h-7 text-[#75451D]" strokeWidth={1.6} />
              </Link>
              <div className="min-w-0">
                <Link
                  to="/menu"
                  className="block font-display font-bold text-xl sm:text-3xl tracking-tight leading-tight text-[#1C1917] truncate"
                >
                  {outlet?.name || 'ApnaTea'}
                </Link>
                <Link
                  to="/?switch=1"
                  className="block text-[11px] text-[#6B6661] hover:text-[#D92626] leading-tight mt-0.5 truncate"
                  title="Change Order Preference"
                >
                  {isLocalDelivery
                    ? `Local Delivery · ${deliveryInfo?.name || 'Delivery'} · Change`
                    : `At Outlet · Table ${String(tableNumber || 1).padStart(2, '0')} · Change`}
                </Link>
              </div>
            </div>
          </div>

          {/* Right: Simple Orders Button */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={activeSession ? '/active-order' : '/history'}
              className="min-h-[38px] px-3 py-1.5 rounded-full bg-[#FEF2F2] border border-[#FECACA]/70 text-[#D92626] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FEE2E2] transition-colors whitespace-nowrap"
            >
              <ReceiptText className="w-3.5 h-3.5" />
              <span>{activeSession ? `Orders (${activeRoundsCount})` : 'Orders'}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content with Smooth Route Transitions */}
      <main className={`flex-1 w-full max-w-7xl mx-auto ${isMenuRoute ? '' : 'px-3.5 md:px-6 py-4 md:py-6 pb-24'}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {outletEl}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Single Sticky Cart Bar on Menu when items > 0 */}
      <AnimatePresence>
        {isMenuRoute && totalCartQty > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ type: 'spring', damping: 26, stiffness: 340 }}
            className="fixed bottom-3 left-0 right-0 md:left-auto md:right-6 z-40 px-3.5 md:px-0 pointer-events-none pb-safe"
          >
            <Link
              to="/cart"
              className="pointer-events-auto max-w-md md:w-80 mx-auto h-12 px-4 rounded-2xl bg-[#D92626] hover:bg-[#B91C1C] text-white shadow-lg flex items-center justify-between gap-3 transition-transform active:scale-[0.98]"
            >
              <div className="flex items-center gap-2.5 text-sm font-medium whitespace-nowrap">
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="font-mono tabular-nums font-semibold">
                  {totalCartQty} {totalCartQty === 1 ? 'Item' : 'Items'}
                </span>
                <span aria-hidden="true" className="opacity-60">·</span>
                <span className="font-mono tabular-nums font-bold">
                  {formatCurrency(totalCartAmount, currency)}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap">
                <span>View Cart</span>
                <ChevronRight className="w-4 h-4" />
              </span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
