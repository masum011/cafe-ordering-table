import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Plus, Clock, Check, XCircle, Utensils, Bike, MapPin, Phone } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ActiveOrderSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { formatCurrency, formatDuration, formatTime, ORDER_STATUS_FLOW } from '@cafe/shared/utils/format.js';

function OrderTimeline({ status }) {
  if (status === 'Cancelled') {
    return (
      <div className="flex items-center gap-2 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
        <XCircle className="w-4 h-4 shrink-0" />
        <span className="font-medium">This order round was cancelled</span>
      </div>
    );
  }

  const effectiveStatus =
    status === 'Completed'
      ? 'Served'
      : status === 'Preparing' || status === 'Ready'
      ? 'Confirmed'
      : status;
  const activeIdx = Math.max(0, ORDER_STATUS_FLOW.indexOf(effectiveStatus));

  return (
    <div className="grid grid-cols-3 gap-1.5 pt-1">
      {ORDER_STATUS_FLOW.map((step, idx) => {
        const done = idx <= activeIdx;
        const current = idx === activeIdx;
        return (
          <div key={step} className="flex flex-col items-center text-center gap-1">
            <div className="w-full h-1.5 rounded-full bg-[#E7E5E0] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: done ? 1 : 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                style={{ originX: 0 }}
                className="h-full w-full rounded-full bg-[#1B4D3E]"
              />
            </div>
            <span
              className={`text-[10px] leading-tight truncate max-w-full ${
                current
                  ? 'font-bold text-[#1B4D3E]'
                  : done
                  ? 'font-medium text-[#1C1917]'
                  : 'text-[#6B6661]'
              }`}
            >
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ActiveOrderPage() {
  const { orderPreference, tableNumber, deliveryInfo, getCurrentSessionToken } = useSessionStore();
  const sessionToken = getCurrentSessionToken();
  const isLocalDelivery = orderPreference === 'local_delivery';

  const { data: outlet } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['current-session', orderPreference, tableNumber, sessionToken],
    queryFn: () => api.getCurrentSession(tableNumber, sessionToken, orderPreference),
    enabled: isLocalDelivery ? Boolean(sessionToken) : Boolean(tableNumber),
  });

  const currency = outlet?.currency_symbol || '₹';
  const session = data?.session || null;

  if (isLoading) {
    return <ActiveOrderSkeleton />;
  }

  if (!session) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-white border border-[#E7E5E0] mx-auto flex items-center justify-center text-[#6B6661]">
          {isLocalDelivery ? <Bike className="w-6 h-6" /> : <Utensils className="w-6 h-6" />}
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-[#1C1917]">
            {isLocalDelivery ? 'No active delivery order' : 'No active table order'}
          </h1>
          <p className="text-sm text-[#6B6661]">
            {isLocalDelivery
              ? `No open local delivery order found for ${deliveryInfo?.name || 'your address'}. Add items from the menu to place one.`
              : `Table ${String(tableNumber || 1).padStart(2, '0')} does not have an open order yet. Start by adding items from the menu.`}
          </p>
        </div>
        <Link
          to="/menu"
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D92626] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#B91C1C]"
        >
          <Plus className="w-4 h-4" />
          <span>Order from Menu</span>
        </Link>
      </div>
    );
  }

  const orders = session.orders || [];
  const balance = Math.max(0, Number(session.total_amount || 0) - Number(session.paid_amount || 0));
  const sessionIsDelivery = session.order_type === 'local_delivery' || session.table_number === 0;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="inline-flex p-1 rounded-xl bg-white border border-[#EAE7E1]">
        <Link
          to="/active-order"
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#D92626] text-white"
        >
          Active Order
        </Link>
        <Link
          to="/history"
          className="px-4 py-2 rounded-lg text-xs font-semibold text-[#6B6661] hover:text-[#1C1917]"
        >
          Order History
        </Link>
      </div>

      {/* Session Header Summary */}
      <div className="bg-white border border-[#EAE7E1] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-bold text-[#1C1917]">
              {sessionIsDelivery
                ? `Local Delivery · ${session.customer_name || 'Order'}`
                : `Table ${String(session.table_number).padStart(2, '0')} Session`}
            </h1>
            <StatusBadge status={session.payment_status} type="payment" compact />
          </div>
          {(session.customer_phone || (sessionIsDelivery && session.delivery_address)) && (
            <div className="text-xs text-[#44403C] flex flex-wrap items-center gap-x-3 gap-y-1">
              {session.customer_phone && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="w-3 h-3 text-[#6B6661]" />
                  {session.customer_phone}
                </span>
              )}
              {sessionIsDelivery && session.delivery_address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#6B6661]" />
                  {session.delivery_address}
                </span>
              )}
            </div>
          )}
          <div className="flex items-center gap-2 text-xs text-[#6B6661]">
            <Clock className="w-3.5 h-3.5" />
            <span>Started {formatTime(session.started_at)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDuration(session.started_at)} elapsed</span>
            <span aria-hidden="true">·</span>
            <span>{orders.length} {orders.length === 1 ? 'round' : 'rounds'}</span>
          </div>
        </div>

        <Link
          to="/menu"
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D92626] hover:bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add More Items</span>
        </Link>
      </div>

      {/* Order Rounds */}
      <div className="space-y-3">
        {orders.map((order, idx) => (
          <motion.section
            key={order.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-[#F3F2EE] text-[#1C1917]">
                  Round {order.round_number}
                </span>
                <span className="font-mono text-xs text-[#6B6661]">{order.order_number}</span>
                <span className="text-xs text-[#6B6661]">· {formatTime(order.created_at)}</span>
              </div>
              <StatusBadge status={order.status} type="order" compact />
            </div>

            <OrderTimeline status={order.status} />

            <div className="divide-y divide-[#F3F2EE] pt-1">
              {(order.items || []).map((item) => (
                <div key={item.id} className="py-2 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-[#1C1917]">
                      <span className="font-mono text-xs font-semibold mr-1.5">{item.quantity}×</span>
                      <span>{item.product_name}</span>
                      {item.variant_name && (
                        <span className="text-xs text-[#6B6661] font-normal"> ({item.variant_name})</span>
                      )}
                    </div>
                    {item.addons?.length > 0 && (
                      <div className="text-xs text-[#6B6661] mt-0.5">
                        + {item.addons.map((a) => a.addon_name).join(', ')}
                      </div>
                    )}
                    {item.special_instructions && (
                      <div className="text-xs text-amber-800 mt-0.5">
                        Note: {item.special_instructions}
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-xs sm:text-sm font-medium tabular-nums shrink-0">
                    {formatCurrency(item.line_total, currency)}
                  </span>
                </div>
              ))}
            </div>

            {order.notes && (
              <div className="text-xs text-[#6B6661] bg-[#FAFAF8] border border-[#E7E5E0] rounded-xl px-3 py-2">
                Round note: {order.notes}
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-[#E7E5E0] text-xs text-[#6B6661]">
              <span>Round Total (incl. tax)</span>
              <span className="font-mono font-semibold text-sm text-[#1C1917] tabular-nums">
                {formatCurrency(order.total_amount, currency)}
              </span>
            </div>
          </motion.section>
        ))}
      </div>

      {/* Cumulative Session Bill */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-2 text-sm">
        <h2 className="text-sm font-bold text-[#1C1917] mb-2">Total Session Bill</h2>
        <div className="flex justify-between text-[#6B6661]">
          <span>Items Subtotal</span>
          <span className="font-mono tabular-nums text-[#1C1917]">
            {formatCurrency(session.subtotal_amount, currency)}
          </span>
        </div>
        <div className="flex justify-between text-[#6B6661]">
          <span>Taxes</span>
          <span className="font-mono tabular-nums text-[#1C1917]">
            {formatCurrency(session.tax_amount, currency)}
          </span>
        </div>
        <div className="flex justify-between font-bold text-base pt-2 border-t border-[#E7E5E0]">
          <span>Total Payable</span>
          <span className="font-mono tabular-nums text-[#1C1917]">
            {formatCurrency(session.total_amount, currency)}
          </span>
        </div>
        {Number(session.paid_amount) > 0 && (
          <div className="flex justify-between text-xs text-[#1B4D3E] font-medium pt-1">
            <span className="inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              Paid
            </span>
            <span className="font-mono tabular-nums">{formatCurrency(session.paid_amount, currency)}</span>
          </div>
        )}
        {balance > 0.01 && (
          <div className="flex justify-between text-xs text-[#6B6661]">
            <span>Balance Due at Counter / Table</span>
            <span className="font-mono tabular-nums font-semibold text-[#1C1917]">
              {formatCurrency(balance, currency)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
