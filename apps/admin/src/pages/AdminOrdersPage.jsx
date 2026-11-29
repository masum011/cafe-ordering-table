import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Clock, Bike, MapPin, Phone, CreditCard } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { ALL_ORDER_STATUSES, formatCurrency, formatTime } from '@cafe/shared/utils/format.js';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

const NEXT_STAGE = {
  Pending: 'Confirmed',
  Confirmed: 'Served',
  Served: 'Completed',
};

export function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('All');
  const [tableFilter, setTableFilter] = useState('All');
  const [orderTypeFilter, setOrderTypeFilter] = useState('All');
  const [payOrder, setPayOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('Cash');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['admin-orders', 'active', statusFilter, tableFilter, orderTypeFilter],
    queryFn: () =>
      api.getAdminOrders({
        scope: 'active',
        status: statusFilter,
        table_number: orderTypeFilter === 'local_delivery' ? 'All' : tableFilter,
        order_type: orderTypeFilter,
      }),
  });

  const statusMut = useMutation({
    mutationFn: ({ orderId, status }) => api.updateOrderStatus(orderId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-tables'] });
      showToast('Order updated');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const payMut = useMutation({
    mutationFn: () =>
      api.recordPayment(payOrder.session_id, {
        amount: Number(payAmount),
        method: payMethod,
        reference_note: payRef,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      setPayOrder(null);
      setPayRef('');
      showToast('Payment recorded');
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  const currency = outlet?.currency_symbol || '₹';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Live Orders</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">Real-time queue for At Outlet tables and Local Delivery</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={orderTypeFilter}
            onChange={(e) => setOrderTypeFilter(e.target.value)}
            aria-label="Filter by order preference"
            className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs font-medium"
          >
            <option value="All">All Preferences</option>
            <option value="at_outlet">At Outlet</option>
            <option value="local_delivery">Local Delivery</option>
          </select>

          {orderTypeFilter !== 'local_delivery' && (
            <select
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              aria-label="Filter by table"
              className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs font-medium"
            >
              <option value="All">All Tables</option>
              {Array.from({ length: 12 }).map((_, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  Table {String(idx + 1).padStart(2, '0')}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Status Filter Strip */}
      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {['All', 'Pending', 'Confirmed', 'Served'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              statusFilter === st
                ? 'bg-[#1B4D3E] text-white'
                : 'bg-white border border-[#E7E5E0] text-[#44403C]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-10 text-center space-y-1">
          <p className="text-sm font-medium text-[#1C1917]">No active orders matching filter</p>
          <p className="text-xs text-[#6B6661]">New table and local delivery orders will appear here automatically.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {orders.map((ord) => {
            const nextStatus = NEXT_STAGE[ord.status];
            const isDelivery = ord.order_type === 'local_delivery' || ord.table_number === 0;
            const dueBalance = Math.max(0, Number(ord.session_total || ord.total_amount || 0) - Number(ord.session_paid || 0));

            return (
              <article
                key={ord.id}
                className="bg-white border border-[#E7E5E0] rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isDelivery ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900">
                            <Bike className="w-3.5 h-3.5" />
                            <span>Local Delivery</span>
                          </span>
                        ) : (
                          <span className="font-mono text-sm font-bold text-[#1C1917]">
                            Table {String(ord.table_number).padStart(2, '0')}
                          </span>
                        )}
                        <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-[#F3F2EE] text-[#1C1917]">
                          Round {ord.round_number}
                        </span>
                        <span className="text-xs text-[#6B6661] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTime(ord.created_at)}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#6B6661] mt-0.5">
                        {ord.order_number} · Payment: {ord.payment_status || 'Unpaid'}
                      </div>
                    </div>
                    <StatusBadge status={ord.status} type="order" compact />
                  </div>

                  {(ord.customer_phone || (isDelivery && (ord.customer_name || ord.delivery_address))) && (
                    <div className="rounded-xl bg-[#FAFAF8] border border-[#E7E5E0] px-3 py-2 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#1C1917]">
                        <span>{ord.customer_name || (isDelivery ? 'Delivery Guest' : `Table ${String(ord.table_number).padStart(2, '0')} Guest`)}</span>
                        {ord.customer_phone && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#44403C]">
                            <Phone className="w-3 h-3" />
                            {ord.customer_phone}
                          </span>
                        )}
                      </div>
                      {isDelivery && ord.delivery_address && (
                        <div className="flex items-start gap-1.5 text-[11px] text-[#6B6661]">
                          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{ord.delivery_address}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="divide-y divide-[#F3F2EE] border-t border-b border-[#F3F2EE]">
                    {(ord.items || []).map((it) => (
                      <div key={it.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono font-semibold mr-1.5">{it.quantity}×</span>
                          <span className="font-medium text-[#1C1917]">{it.product_name}</span>
                          {it.variant_name && <span className="text-[#6B6661]"> ({it.variant_name})</span>}
                          {it.addons?.length > 0 && (
                            <div className="text-[11px] text-[#6B6661]">
                              + {it.addons.map((a) => a.addon_name).join(', ')}
                            </div>
                          )}
                          {it.special_instructions && (
                            <div className="text-[11px] text-amber-800">Note: {it.special_instructions}</div>
                          )}
                        </div>
                        <span className="font-mono tabular-nums text-[#1C1917] shrink-0">
                          {formatCurrency(it.line_total, currency)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {ord.notes && (
                    <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                      Round Note: {ord.notes}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#1C1917] tabular-nums">
                      {formatCurrency(ord.total_amount, currency)}
                    </span>
                    {isDelivery ? (
                      ord.payment_status !== 'Paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayOrder(ord);
                            setPayAmount(String(dueBalance > 0 ? dueBalance : ord.total_amount));
                          }}
                          className="text-xs font-semibold text-[#1B4D3E] hover:underline inline-flex items-center gap-1"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Collect</span>
                        </button>
                      )
                    ) : (
                      <Link
                        to={`/admin/tables/${ord.table_number}`}
                        className="text-xs font-medium text-[#1B4D3E] hover:underline inline-flex items-center gap-0.5"
                      >
                        <span>Modify</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={ord.status}
                      onChange={(e) => statusMut.mutate({ orderId: ord.id, status: e.target.value })}
                      disabled={statusMut.isPending}
                      aria-busy={statusMut.isPending && statusMut.variables?.orderId === ord.id}
                      className="h-9 px-2 rounded-lg border border-[#E7E5E0] bg-[#FAFAF8] text-xs font-medium"
                      aria-label="Set order status"
                    >
                      {ALL_ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {statusMut.isPending && statusMut.variables?.orderId === ord.id && <LoadingSpinner className="w-3.5 h-3.5" />}

                    {nextStatus && (
                      <button
                        type="button"
                        disabled={statusMut.isPending}
                        onClick={() => statusMut.mutate({ orderId: ord.id, status: nextStatus })}
                        aria-busy={statusMut.isPending && statusMut.variables?.orderId === ord.id}
                        className="min-h-[36px] px-3 rounded-lg bg-[#1B4D3E] hover:bg-[#143A2E] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        {statusMut.isPending && statusMut.variables?.orderId === ord.id ? (
                          <><LoadingSpinner className="w-3.5 h-3.5" /> Updating...</>
                        ) : `Mark ${nextStatus}`}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Payment Modal for Local Delivery */}
      <ModalSheet
        open={Boolean(payOrder)}
        onClose={() => setPayOrder(null)}
        title="Collect Delivery Payment"
        subtitle={payOrder ? `${payOrder.order_number} · ${payOrder.customer_name}` : ''}
      >
        {payOrder && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              payMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5">Method</label>
              <div className="grid grid-cols-4 gap-2">
                {['Cash', 'UPI', 'Card', 'Other'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                      payMethod === m
                        ? 'bg-[#1B4D3E] border-[#1B4D3E] text-white'
                        : 'bg-white border-[#E7E5E0] text-[#1C1917]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Amount ({currency})</label>
              <input
                type="number"
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Reference Note (Optional)</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI ref or cash collected by..."
                className="w-full h-11 px-3 rounded-xl border border-[#E7E5E0] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={payMut.isPending}
              aria-busy={payMut.isPending}
              className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-semibold"
            >
              {payMut.isPending
                ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Saving...</span>
                : 'Record Payment'}
            </button>
          </form>
        )}
      </ModalSheet>
    </div>
  );
}
