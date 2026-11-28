import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { formatCurrency, formatDateTime } from '@cafe/shared/utils/format.js';

export function AdminHistoryPage() {
  const [dateFilter, setDateFilter] = useState('');
  const [tableFilter, setTableFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [detailOrder, setDetailOrder] = useState(null);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['admin-orders', 'history', dateFilter, tableFilter, statusFilter, paymentFilter],
    queryFn: () =>
      api.getAdminOrders({
        scope: 'history',
        date: dateFilter || undefined,
        table_number: tableFilter,
        status: statusFilter,
        payment_status: paymentFilter,
      }),
  });

  const currency = outlet?.currency_symbol || '₹';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Order History</h1>
        <p className="text-xs text-[#6B6661] mt-0.5">Completed and cancelled orders archive</p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter by date"
          className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs"
        />
        <select
          value={tableFilter}
          onChange={(e) => setTableFilter(e.target.value)}
          aria-label="Filter by table"
          className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs"
        >
          <option value="All">All Tables</option>
          {Array.from({ length: 12 }).map((_, i) => (
            <option key={i + 1} value={i + 1}>
              Table {String(i + 1).padStart(2, '0')}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by order status"
          className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs"
        >
          <option value="All">Completed &amp; Cancelled</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          aria-label="Filter by payment status"
          className="h-10 px-3 rounded-xl border border-[#E7E5E0] bg-white text-xs"
        >
          <option value="All">All Payment Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partial</option>
          <option value="Unpaid">Unpaid</option>
        </select>
      </div>

      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-10 text-center text-sm text-[#6B6661]">
          No completed or cancelled orders match your filters.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {orders.map((ord) => (
              <div key={ord.id} className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-[#1C1917]">{ord.order_number}</div>
                    <div className="text-xs text-[#6B6661]">
                      {ord.order_type === 'local_delivery' || ord.table_number === 0
                        ? `Local Delivery${ord.customer_name ? ` · ${ord.customer_name}` : ''}`
                        : `Table ${String(ord.table_number).padStart(2, '0')}`} · {formatDateTime(ord.created_at)}
                    </div>
                  </div>
                  <StatusBadge status={ord.status} type="order" compact />
                </div>
                <div className="text-xs text-[#44403C] line-clamp-2">
                  {(ord.items || []).map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#F3F2EE]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums">
                      {formatCurrency(ord.total_amount, currency)}
                    </span>
                    <StatusBadge status={ord.payment_status || 'Unpaid'} type="payment" compact />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailOrder(ord)}
                    className="min-h-[36px] px-3 rounded-lg border border-[#E7E5E0] text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Clean Table */}
          <div className="hidden md:block bg-white border border-[#E7E5E0] rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5E0] bg-[#FAFAF8] text-xs font-semibold text-[#6B6661]">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Table</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F2EE] text-sm">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FAFAF8]">
                    <td className="py-3 px-4 font-mono text-xs font-semibold">{ord.order_number}</td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {ord.order_type === 'local_delivery' || ord.table_number === 0
                        ? `Local Delivery${ord.customer_name ? ` (${ord.customer_name})` : ''}`
                        : `Table ${String(ord.table_number).padStart(2, '0')}`}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6B6661]">{formatDateTime(ord.created_at)}</td>
                    <td className="py-3 px-4 text-xs max-w-xs truncate">
                      {(ord.items || []).map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}
                    </td>
                    <td className="py-3 px-4"><StatusBadge status={ord.status} type="order" compact /></td>
                    <td className="py-3 px-4"><StatusBadge status={ord.payment_status || 'Unpaid'} type="payment" compact /></td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums">
                      {formatCurrency(ord.total_amount, currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailOrder(ord)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E7E5E0] text-xs font-medium hover:bg-[#F3F2EE]"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ModalSheet
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={detailOrder?.order_number || 'Order Details'}
        subtitle={
          detailOrder
            ? `${
                detailOrder.order_type === 'local_delivery' || detailOrder.table_number === 0
                  ? `Local Delivery${detailOrder.customer_name ? ` · ${detailOrder.customer_name}` : ''}`
                  : `Table ${String(detailOrder.table_number).padStart(2, '0')}`
              } · ${formatDateTime(detailOrder.created_at)}`
            : ''
        }
      >
        {detailOrder && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <StatusBadge status={detailOrder.status} type="order" />
              <StatusBadge status={detailOrder.payment_status || 'Unpaid'} type="payment" />
            </div>
            {detailOrder.order_type === 'local_delivery' && detailOrder.delivery_address && (
              <div className="rounded-xl bg-[#FAFAF8] border border-[#E7E5E0] p-3 text-xs space-y-0.5">
                <div className="font-semibold text-[#1C1917]">
                  {detailOrder.customer_name} {detailOrder.customer_phone ? `· ${detailOrder.customer_phone}` : ''}
                </div>
                <div className="text-[#6B6661]">{detailOrder.delivery_address}</div>
              </div>
            )}
            <div className="divide-y divide-[#F3F2EE] border-t border-b border-[#E7E5E0]">
              {(detailOrder.items || []).map((it) => (
                <div key={it.id} className="py-2.5 flex justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium">
                      {it.quantity}× {it.product_name}
                      {it.variant_name ? ` (${it.variant_name})` : ''}
                    </div>
                    {it.addons?.length > 0 && (
                      <div className="text-xs text-[#6B6661]">+ {it.addons.map((a) => a.addon_name).join(', ')}</div>
                    )}
                    {it.special_instructions && (
                      <div className="text-xs text-amber-800">Note: {it.special_instructions}</div>
                    )}
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {formatCurrency(it.line_total, currency)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-[#6B6661]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(detailOrder.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-[#6B6661]">
                <span>Tax</span>
                <span className="font-mono tabular-nums">{formatCurrency(detailOrder.tax_amount, currency)}</span>
              </div>
              <div className="flex justify-between font-bold pt-2 border-t border-[#E7E5E0]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(detailOrder.total_amount, currency)}</span>
              </div>
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
}
