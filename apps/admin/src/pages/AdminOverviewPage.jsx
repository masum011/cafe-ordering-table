import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { CheckCircle2, Clock } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ConfirmDialog } from '@cafe/shared/components/ui/ConfirmDialog.jsx';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { formatCurrency, formatTime } from '@cafe/shared/utils/format.js';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

export function AdminOverviewPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data, isLoading } = useQuery({ queryKey: ['admin-overview'], queryFn: api.getAdminOverview });

  const statusMut = useMutation({
    mutationFn: ({ orderId, status }) => api.updateOrderStatus(orderId, status),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-tables'] });
      if (variables.status === 'Cancelled') {
        setCancelOrderTarget(null);
        showToast('Order cancelled');
      } else {
        showToast('Order status updated');
      }
    },
    onError: (err) => showToast(err.message, 'error'),
  });

  if (isLoading) return <ListSkeleton rows={5} />;

  const currency = outlet?.currency_symbol || '₹';
  const stats = data?.stats || {};
  const tables = data?.tables || [];
  const pendingOrders = data?.pending_orders || [];
  const recentOrders = data?.recent_orders || [];
  const hourly = data?.hourly_activity || [];

  const kpis = [
    { label: 'Total Tables', value: stats.total_tables ?? 18 },
    { label: 'Available', value: stats.available_tables ?? 0, tone: 'text-[#1B4D3E]' },
    { label: 'Occupied', value: stats.occupied_tables ?? 0, tone: 'text-amber-700' },
    { label: 'Active Orders', value: stats.active_orders ?? 0 },
    { label: 'Pending Action', value: stats.pending_orders ?? 0, tone: stats.pending_orders > 0 ? 'text-amber-700' : '' },
    { label: "Today's Sales", value: formatCurrency(stats.today_sales ?? 0, currency), tone: 'text-[#1B4D3E]' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Outlet Overview</h1>
      </div>

      {/* Compact KPI Grid */}
      <div className="grid grid-cols-3 gap-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#E7E5E0] rounded-2xl p-3.5">
            <div className="text-xs text-[#6B6661] font-medium truncate">{kpi.label}</div>
            <div className={`text-xl md:text-2xl font-bold font-mono tabular-nums mt-1 ${kpi.tone || 'text-[#1C1917]'}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Pending Orders & Table Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Pending Orders */}
        <section className="lg:col-span-7 bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1917]">Pending Orders</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-[#1B4D3E] hover:underline">
              View All Orders
            </Link>
          </div>

          {pendingOrders.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B6661] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-[#1B4D3E]" />
              <span>All incoming orders are confirmed or being prepared.</span>
            </div>
          ) : (
            <div className="no-scrollbar max-h-96 space-y-2.5 overflow-y-auto overscroll-contain pr-1">
              {pendingOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1C1917]">
                        {ord.order_type === 'local_delivery' || ord.table_number === 0
                          ? `Local Delivery${ord.customer_name ? ` · ${ord.customer_name}` : ''}`
                          : `Table ${String(ord.table_number).padStart(2, '0')}`}
                      </span>
                      <span className="text-xs text-[#6B6661]">Round {ord.round_number}</span>
                      <span className="text-xs text-[#6B6661]">· {formatTime(ord.created_at)}</span>
                    </div>
                    <p className="text-xs text-[#44403C] mt-1 line-clamp-1">
                      {(ord.items || []).map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-bold tabular-nums mr-1">
                      {formatCurrency(ord.total_amount, currency)}
                    </span>
                    <button
                      type="button"
                      disabled={statusMut.isPending}
                      aria-busy={statusMut.isPending && statusMut.variables?.orderId === ord.id}
                      onClick={() => statusMut.mutate({ orderId: ord.id, status: 'Confirmed' })}
                      className="min-h-[36px] px-3 rounded-lg bg-[#1B4D3E] text-white text-xs font-semibold hover:bg-[#143A2E] disabled:opacity-60 inline-flex items-center gap-1.5"
                    >
                      {statusMut.isPending && statusMut.variables?.orderId === ord.id ? (
                        <><LoadingSpinner className="w-3.5 h-3.5" /> Confirming...</>
                      ) : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={statusMut.isPending}
                      onClick={() => setCancelOrderTarget(ord)}
                      aria-label={`Cancel order ${ord.order_number}`}
                      className="min-h-[36px] px-3 rounded-lg border border-red-200 bg-red-50 text-[#B91C1C] text-xs font-semibold hover:bg-[#B91C1C] hover:text-white disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Table Status Snapshot */}
        <section className="lg:col-span-5 bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1917]">18 Tables Snapshot</h2>
            <Link to="/admin/tables" className="text-xs font-medium text-[#1B4D3E] hover:underline">
              Open Grid
            </Link>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2">
            {tables.map((t) => {
              const colorCls =
                t.status === 'Available'
                  ? 'border-[#E7E5E0] bg-white text-[#1C1917]'
                  : t.status === 'Pending'
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : t.status === 'Order Ready'
                  ? 'border-[#1B4D3E] bg-[#1B4D3E]/10 text-[#1B4D3E]'
                  : t.status === 'Payment Pending'
                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                  : 'border-amber-300 bg-amber-50 text-amber-900';
              return (
                <Link
                  key={t.id}
                  to={`/admin/tables/${t.table_number}`}
                  className={`p-2.5 rounded-xl border text-center transition-colors hover:opacity-85 ${colorCls}`}
                >
                  <div className="font-mono text-xs font-bold">T{String(t.table_number).padStart(2, '0')}</div>
                  <div className="text-[10px] truncate mt-0.5">{t.status}</div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Today's Order Activity Chart & Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {hourly.length > 0 && (
          <section className="lg:col-span-5 bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1C1917]">Today&apos;s Hourly Sales</h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourly}>
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#6B6661' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B6661' }} axisLine={false} tickLine={false} width={42} />
                  <Tooltip
                    formatter={(val) => [formatCurrency(val, currency), 'Sales']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E7E5E0', fontSize: 12 }}
                  />
                  <Bar dataKey="sales" fill="#1B4D3E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <section className={`${hourly.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1917]">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-[#1B4D3E] hover:underline">
              Live Queue
            </Link>
          </div>
          <div className="divide-y divide-[#F3F2EE]">
            {recentOrders.map((ord) => {
              const isDelivery = ord.order_type === 'local_delivery' || ord.table_number === 0;
              return (
              <Link
                key={ord.id}
                to={isDelivery ? '/admin/orders' : `/admin/tables/${ord.table_number}`}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-[#FAFAF8] -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#1C1917]">
                      {ord.order_number}
                    </span>
                    <span className="text-xs text-[#6B6661]">
                      {isDelivery
                        ? `Local Delivery${ord.customer_name ? ` · ${ord.customer_name}` : ''}`
                        : `Table ${String(ord.table_number).padStart(2, '0')} · R${ord.round_number}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#6B6661] mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>{formatTime(ord.created_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-xs font-bold tabular-nums">
                    {formatCurrency(ord.total_amount, currency)}
                  </span>
                  <StatusBadge status={ord.status} type="order" compact />
                </div>
              </Link>
              );
            })}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(cancelOrderTarget)}
        onClose={() => {
          if (!statusMut.isPending) setCancelOrderTarget(null);
        }}
        onConfirm={() => {
          if (cancelOrderTarget) {
            statusMut.mutate({ orderId: cancelOrderTarget.id, status: 'Cancelled' });
          }
        }}
        loading={statusMut.isPending}
        title={`Cancel Round ${cancelOrderTarget?.round_number || ''}?`}
        description={`Cancel order ${cancelOrderTarget?.order_number || ''}? This action cannot be undone.`}
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        destructive
      />
    </div>
  );
}
