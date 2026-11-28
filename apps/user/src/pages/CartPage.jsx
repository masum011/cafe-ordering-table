import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, Trash2, ShoppingBag, ArrowLeft, CheckCircle2, Store, Bike, Phone } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useCartStore } from '@cafe/shared/store/useCartStore.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { ProductMedia } from '@cafe/shared/components/ui/ProductMedia.jsx';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { formatCurrency } from '@cafe/shared/utils/format.js';

function isValidMobileNumber(value = '') {
  const digits = String(value).replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function CartPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { items, orderNotes, updateQuantity, updateInstructions, removeItem, setOrderNotes, clearCart } =
    useCartStore();
  const {
    orderPreference,
    tableNumber,
    customerPhone,
    deliveryInfo,
    getCurrentSessionToken,
    setTableSessionToken,
    setDeliverySessionToken,
    setCustomerPhone,
    setDeliveryInfo,
  } = useSessionStore();
  const [confirmClear, setConfirmClear] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const phoneInputRef = useRef(null);

  const isLocalDelivery = orderPreference === 'local_delivery';

  const { data: outlet } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const sessionToken = getCurrentSessionToken();
  const { data: sessionData } = useQuery({
    queryKey: ['current-session', orderPreference, tableNumber, sessionToken],
    queryFn: () => api.getCurrentSession(tableNumber, sessionToken, orderPreference),
    enabled: isLocalDelivery ? Boolean(deliveryInfo?.address) : Boolean(tableNumber),
  });

  const activeSession = sessionData?.session || null;
  const nextRound = activeSession ? (activeSession.orders?.length || 0) + 1 : 1;

  const currency = outlet?.currency_symbol || '₹';
  const taxRate = outlet?.tax_rate ?? 0.05;

  const subtotal = items.reduce((acc, it) => acc + (it.unitPrice + it.addonsTotal) * it.quantity, 0);
  const tax = Math.round(subtotal * taxRate * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  const effectivePhone = isLocalDelivery
    ? deliveryInfo?.phone ?? ''
    : customerPhone || activeSession?.customer_phone || deliveryInfo?.phone || '';

  const placeOrderMutation = useMutation({
    mutationFn: () => {
      const cleanPhone = String(effectivePhone || '').trim();
      if (!isValidMobileNumber(cleanPhone)) {
        setPhoneError('Please enter a valid 10-digit mobile number.');
        phoneInputRef.current?.focus();
        throw new Error('Mobile number is required before confirming your order.');
      }
      if (isLocalDelivery && (!deliveryInfo?.name?.trim() || !deliveryInfo?.address?.trim())) {
        throw new Error('Please enter your name and local delivery address.');
      }
      setPhoneError('');
      return api.placeOrder({
        order_type: orderPreference,
        table_number: isLocalDelivery ? 0 : tableNumber,
        session_token: sessionToken,
        customer_name: isLocalDelivery ? deliveryInfo.name.trim() : '',
        customer_phone: cleanPhone,
        delivery_address: isLocalDelivery ? deliveryInfo.address.trim() : '',
        notes: orderNotes.trim(),
        items: items.map((it) => ({
          product_id: it.productId,
          variant_name: it.variantName,
          quantity: it.quantity,
          addon_ids: (it.addons || []).map((a) => a.id),
          special_instructions: it.specialInstructions || '',
        })),
      });
    },
    onSuccess: (res) => {
      if (res.session?.session_token) {
        if (isLocalDelivery) {
          setDeliverySessionToken(res.session.session_token);
        } else if (tableNumber) {
          setTableSessionToken(tableNumber, res.session.session_token);
        }
      }
      clearCart();
      queryClient.invalidateQueries({ queryKey: ['current-session'] });
      queryClient.invalidateQueries({ queryKey: ['session-history'] });
      showToast(
        isLocalDelivery
          ? `Delivery order ${res.order?.order_number || ''} placed`
          : `Order ${res.order?.order_number || ''} placed for Table ${String(tableNumber).padStart(2, '0')}`
      );
      navigate('/active-order');
    },
    onError: (err) => {
      showToast(err.message || 'Could not submit order', 'error');
    },
  });

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-white border border-[#E7E5E0] mx-auto flex items-center justify-center text-[#6B6661]">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-[#1C1917]">Your cart is empty</h1>
          <p className="text-sm text-[#6B6661]">
            {isLocalDelivery
              ? 'Browse our beverages and café menu to place a local delivery order.'
              : `Browse our beverages and café menu to start an order for Table ${String(tableNumber || 1).padStart(2, '0')}.`}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/menu"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D92626] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#B91C1C]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Browse Menu</span>
          </Link>
          {activeSession && (
            <Link
              to="/active-order"
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E7E5E0] bg-white text-sm font-medium text-[#1C1917]"
            >
              View Active Order
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1C1917] tracking-tight">Review Order</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">
            {isLocalDelivery
              ? `Local Delivery · ${activeSession ? `Adding Round ${nextRound}` : 'New delivery order'}`
              : `At Outlet · Table ${String(tableNumber || 1).padStart(2, '0')} · ${activeSession ? `Adding Round ${nextRound} to active session` : 'Starting new table session'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#B91C1C] hover:bg-red-50 transition-colors"
        >
          Clear Cart
        </button>
      </div>

      {/* Order Preference Summary Card */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FEF2F2] text-[#D92626] flex items-center justify-center shrink-0">
              {isLocalDelivery ? <Bike className="w-4 h-4" /> : <Store className="w-4 h-4" />}
            </div>
            <div>
              <div className="text-xs font-bold text-[#1C1917]">
                {isLocalDelivery
                  ? 'Order Preference: Local Delivery'
                  : `Order Preference: At Outlet (Table ${String(tableNumber || 1).padStart(2, '0')})`}
              </div>
              <div className="text-[11px] text-[#6B6661]">
                {isLocalDelivery
                  ? 'Delivered to your local Chanchal address'
                  : 'Served directly to your table'}
              </div>
            </div>
          </div>
          <Link
            to="/?switch=1"
            className="text-xs font-semibold text-[#D92626] hover:underline shrink-0"
          >
            Change
          </Link>
        </div>

        {isLocalDelivery ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#F3F2EE]">
            <input
              type="text"
              value={deliveryInfo?.name || ''}
              onChange={(e) => setDeliveryInfo({ name: e.target.value })}
              placeholder="Your name *"
              required
              className="h-10 px-3 rounded-lg bg-[#FAFAF8] border border-[#E7E5E0] text-xs text-[#1C1917] focus:outline-none focus:border-[#D92626]"
            />
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-[#6B6661] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={phoneInputRef}
                type="tel"
                inputMode="tel"
                required
                value={effectivePhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                  if (phoneError) setPhoneError('');
                }}
                placeholder="Mobile number (10 digits) *"
                className={`w-full h-10 pl-8 pr-3 rounded-lg bg-[#FAFAF8] border text-xs text-[#1C1917] focus:outline-none ${
                  phoneError
                    ? 'border-[#D92626] ring-2 ring-[#D92626]/15'
                    : 'border-[#E7E5E0] focus:border-[#D92626]'
                }`}
              />
            </div>
            <input
              type="text"
              value={deliveryInfo?.address || ''}
              onChange={(e) => setDeliveryInfo({ address: e.target.value })}
              placeholder="Local delivery address *"
              required
              className="sm:col-span-2 h-10 px-3 rounded-lg bg-[#FAFAF8] border border-[#E7E5E0] text-xs text-[#1C1917] focus:outline-none focus:border-[#D92626]"
            />
            {phoneError && (
              <p className="sm:col-span-2 text-[11px] font-medium text-[#D92626]">{phoneError}</p>
            )}
          </div>
        ) : (
          <div className="pt-2.5 border-t border-[#F3F2EE] space-y-1.5">
            <label htmlFor="outlet-mobile" className="flex items-center justify-between text-xs font-semibold text-[#1C1917]">
              <span>
                Mobile Number <span className="text-[#D92626]">*</span>
              </span>
              <span className="text-[11px] font-normal text-[#6B6661]">Required to confirm order</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#6B6661] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={phoneInputRef}
                id="outlet-mobile"
                type="tel"
                inputMode="tel"
                required
                value={effectivePhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                  if (phoneError) setPhoneError('');
                }}
                placeholder="Enter 10-digit mobile number"
                className={`w-full h-10 pl-9 pr-3 rounded-xl bg-[#FAFAF8] border text-sm text-[#1C1917] placeholder:text-[#6B6661] focus:outline-none transition-colors ${
                  phoneError
                    ? 'border-[#D92626] ring-2 ring-[#D92626]/15'
                    : 'border-[#E7E5E0] focus:border-[#D92626]'
                }`}
              />
            </div>
            {phoneError && (
              <p className="text-[11px] font-medium text-[#D92626]">{phoneError}</p>
            )}
          </div>
        )}
      </div>

      {/* Cart Items */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl divide-y divide-[#E7E5E0] overflow-hidden">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const lineTotal = (item.unitPrice + item.addonsTotal) * item.quantity;
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="p-3.5 sm:p-4 space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  <ProductMedia
                    src={item.imageUrl}
                    name={item.productName}
                    requiresAge={item.requiresAgeVerification}
                    aspectClass="w-16 h-16 shrink-0"
                    className="rounded-xl border border-[#E7E5E0]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1C1917] leading-snug">
                        {item.productName}
                      </h3>
                      <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums shrink-0">
                        {formatCurrency(lineTotal, currency)}
                      </span>
                    </div>

                    {item.variantName && (
                      <p className="text-xs text-[#6B6661] mt-0.5">{item.variantName}</p>
                    )}

                    {item.addons?.length > 0 && (
                      <p className="text-xs text-[#6B6661] mt-0.5">
                        Add-ons: {item.addons.map((a) => a.name).join(', ')}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-2.5">
                      <div className="flex items-center border border-[#E7E5E0] rounded-xl bg-[#FAFAF8] h-9">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          className="min-w-[36px] h-9 flex items-center justify-center text-[#1C1917] hover:bg-white rounded-l-xl transition-colors"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          className="min-w-[36px] h-9 flex items-center justify-center text-[#1C1917] hover:bg-white rounded-r-xl transition-colors"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="min-h-[36px] px-2.5 rounded-lg text-xs text-[#6B6661] hover:text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1 transition-colors"
                        aria-label={`Remove ${item.productName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>

                <input
                  type="text"
                  value={item.specialInstructions || ''}
                  onChange={(e) => updateInstructions(item.id, e.target.value)}
                  placeholder="Add item note (optional)..."
                  className="w-full h-9 px-3 rounded-lg bg-[#FAFAF8] border border-[#E7E5E0] text-xs text-[#1C1917] placeholder:text-[#6B6661] focus:outline-none focus:border-[#D92626] transition-colors"
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Round Notes */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-2">
        <label htmlFor="order-notes" className="block text-xs font-semibold text-[#1C1917]">
          Kitchen / Barista Note (Optional)
        </label>
        <textarea
          id="order-notes"
          rows={2}
          value={orderNotes}
          onChange={(e) => setOrderNotes(e.target.value)}
          placeholder="Any general request for this round..."
          className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#6B6661] focus:outline-none focus:border-[#D92626]"
        />
      </div>

      {/* Totals Breakdown */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-2.5 text-sm">
        <div className="flex justify-between text-[#6B6661]">
          <span>Subtotal</span>
          <span className="font-mono tabular-nums text-[#1C1917]">{formatCurrency(subtotal, currency)}</span>
        </div>
        <div className="flex justify-between text-[#6B6661]">
          <span>Taxes ({Math.round(taxRate * 100)}%)</span>
          <span className="font-mono tabular-nums text-[#1C1917]">{formatCurrency(tax, currency)}</span>
        </div>
        <div className="flex justify-between font-bold text-base pt-2.5 border-t border-[#E7E5E0]">
          <span>Round Total</span>
          <span className="font-mono tabular-nums text-[#D92626]">{formatCurrency(total, currency)}</span>
        </div>
        <p className="text-[11px] text-[#6B6661]">
          Final pricing is validated securely by the outlet server upon confirmation.
        </p>
      </div>

      {/* Confirm CTA */}
      <div className="flex items-center gap-3 pt-1">
        <Link
          to="/menu"
          className="min-h-[48px] px-4 rounded-xl border border-[#E7E5E0] bg-white text-sm font-medium text-[#1C1917] inline-flex items-center justify-center hover:bg-[#F3F2EE]"
        >
          Add More
        </Link>
        <button
          type="button"
          disabled={placeOrderMutation.isPending}
          onClick={() => placeOrderMutation.mutate()}
          className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#D92626] hover:bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
        >
          <CheckCircle2 className="w-4.5 h-4.5" />
          <span>
            {placeOrderMutation.isPending
              ? 'Submitting Order...'
              : `Confirm Order · ${formatCurrency(total, currency)}`}
          </span>
        </button>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearCart();
          setConfirmClear(false);
          showToast('Cart cleared', 'info');
        }}
        title="Clear Cart?"
        description="Remove all selected items from your cart?"
        confirmLabel="Clear Cart"
        destructive
      />
    </div>
  );
}
