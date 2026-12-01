import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CreditCard, Eye, RotateCcw, Search } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { formatCurrency, formatDateTime } from '@cafe/shared/utils/format.js';

export function AdminHistoryPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailOrder, setDetailOrder] = useState(null);
  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const {
    data: orders = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['admin-orders', 'history', startDate, endDate, statusFilter, paymentFilter],
    queryFn: () =>
      api.getAdminOrders({
        scope: 'history',
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        status: statusFilter,
        payment_status: paymentFilter,
      }),
    enabled: !invalidDateRange,
  });
  const {
    data: paymentData,
    isLoading: paymentsLoading,
    isError: paymentsError,
  } = useQuery({
    queryKey: ['admin-history-payments', startDate, endDate],
    queryFn: () =>
      api.getAdminPaymentsByDateRange({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      }),
    enabled: Boolean(startDate || endDate) && !invalidDateRange,
  });

  const currency = outlet?.currency_symbol || '₹';
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredOrders = invalidDateRange
    ? []
    : orders.filter((order) => {
        if (!normalizedSearch) return true;
        const searchable = [
          order.order_number,
          order.customer_name,
          order.table_number === 0 ? 'local delivery' : `table ${order.table_number}`,
          ...(order.items || []).map((item) => item.product_name),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return searchable.includes(normalizedSearch);
      });
  const orderValue = filteredOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  const hasDateRange = Boolean(startDate || endDate);
  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setStatusFilter('All');
    setPaymentFilter('All');
    setSearchQuery('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Order History</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">
            Review archived orders and payment activity across a date range.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[#E7E5E0] bg-white px-3 py-2 text-xs text-[#6B6661]">
          <CreditCard className="h-4 w-4 text-[#1B4D3E]" />
          <span>{filteredOrders.length} matching orders</span>
        </div>
      </div>

      {/* Filters */}
      <section className="space-y-3 rounded-2xl border border-[#E7E5E0] bg-white p-3 sm:p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#44403C]">From date</span>
            <span className="relative block">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6661]" />
              <input
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date"
                className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] pl-9 pr-3 text-sm"
              />
            </span>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#44403C]">To date</span>
            <span className="relative block">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6661]" />
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End date"
                className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] pl-9 pr-3 text-sm"
              />
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(200px,1fr)_minmax(160px,0.65fr)_minmax(180px,0.75fr)_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6661]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order, product, or table..."
              aria-label="Search order history"
              className="h-10 w-full rounded-xl border border-[#E7E5E0] bg-white pl-9 pr-3 text-sm"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by order status"
            className="h-10 rounded-xl border border-[#E7E5E0] bg-white px-3 text-sm"
          >
            <option value="All">Closed &amp; Cancelled</option>
            <option value="Confirmed">Closed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            aria-label="Filter by payment status"
            className="h-10 rounded-xl border border-[#E7E5E0] bg-white px-3 text-sm"
          >
            <option value="All">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
          <button
            type="button"
            onClick={resetFilters}
            disabled={!startDate && !endDate && statusFilter === 'All' && paymentFilter === 'All' && !searchQuery}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#F3F2EE] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
        {invalidDateRange && (
          <p className="text-xs font-medium text-[#B91C1C]">The start date must be on or before the end date.</p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
          <p className="text-xs font-medium text-[#6B6661]">Orders in results</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#1C1917]">{filteredOrders.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-3.5">
          <p className="text-xs font-medium text-[#6B6661]">Order value</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#1B4D3E]">
            {formatCurrency(orderValue, currency)}
          </p>
        </div>
      </div>

      {hasDateRange && (
        <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#E7E5E0] px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-[#1C1917]">Payment activity</h2>
              <p className="text-xs text-[#6B6661]">Transactions recorded within the selected dates</p>
            </div>
            {paymentData && (
              <span className="font-mono text-sm font-bold tabular-nums text-[#1B4D3E]">
                {formatCurrency(paymentData.total, currency)}
              </span>
            )}
          </div>
          {paymentsLoading ? (
            <div className="p-4 text-sm text-[#6B6661]">Loading payments...</div>
          ) : paymentsError ? (
            <div className="p-4 text-sm text-[#B91C1C]">Could not load payment activity. Please try again.</div>
          ) : paymentData?.payments.length ? (
            <>
              <div className="grid grid-cols-2 gap-2 border-b border-[#E7E5E0] bg-[#FAFAF8] p-3 sm:grid-cols-5">
                <div className="rounded-lg bg-white p-2.5">
                  <p className="text-[11px] text-[#6B6661]">Transactions</p>
                  <p className="mt-0.5 font-mono text-sm font-bold">{paymentData.count}</p>
                </div>
                {['Cash', 'UPI', 'Card', 'Other'].map((method) => {
                  const methodSummary = paymentData.summary.find((entry) => entry.method === method);
                  return (
                    <div key={method} className="rounded-lg bg-white p-2.5">
                      <p className="text-[11px] text-[#6B6661]">{method}</p>
                      <p className="mt-0.5 truncate font-mono text-sm font-semibold">
                        {formatCurrency(methodSummary?.total || 0, currency)}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="divide-y divide-[#F3F2EE]">
                {paymentData.payments.map((payment) => {
                  const isDelivery =
                    payment.table_sessions?.order_type === 'local_delivery' || payment.table_number === 0;
                  return (
                    <div key={payment.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1C1917]">
                          {isDelivery
                            ? `Local Delivery${payment.table_sessions?.customer_name ? ` · ${payment.table_sessions.customer_name}` : ''}`
                            : `Table ${String(payment.table_number).padStart(2, '0')}`}
                          <span className="font-normal text-[#6B6661]"> · {payment.method}</span>
                        </p>
                        <p className="truncate text-[11px] text-[#6B6661]">
                          {formatDateTime(payment.created_at)}
                          {payment.reference_note ? ` · ${payment.reference_note}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#1C1917]">
                        {formatCurrency(payment.amount, currency)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="p-4 text-sm text-[#6B6661]">No payments were recorded during this date range.</p>
          )}
        </section>
      )}

      {invalidDateRange ? null : isLoading ? (
        <ListSkeleton rows={5} />
      ) : isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-[#B91C1C]">
          Could not load order history. Please try again.
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-10 text-center text-sm text-[#6B6661]">
          No orders match your filters. Try a wider date range or reset the filters.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredOrders.map((ord) => (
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
                {filteredOrders.map((ord) => (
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
            {detailOrder.session_total != null && detailOrder.session_paid != null && (
              <div className="rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] p-3">
                <h3 className="mb-2 text-xs font-semibold text-[#44403C]">Session payment</h3>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3 text-[#6B6661]">
                    <span>Session total</span>
                    <span className="font-mono tabular-nums text-[#1C1917]">
                      {formatCurrency(detailOrder.session_total, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 text-[#6B6661]">
                    <span>Paid</span>
                    <span className="font-mono tabular-nums text-[#1C1917]">
                      {formatCurrency(detailOrder.session_paid, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-[#E7E5E0] pt-1.5 font-semibold text-[#1C1917]">
                    <span>Balance</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(
                        Math.max(0, Number(detailOrder.session_total) - Number(detailOrder.session_paid)),
                        currency
                      )}
                    </span>
                  </div>
                </div>
              </div>
            )}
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
