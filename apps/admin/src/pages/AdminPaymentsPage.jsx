import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, ArrowRight } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { ListSkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { formatCurrency, formatDateTime } from '@cafe/shared/utils/format.js';

export function AdminPaymentsPage() {
  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data, isLoading } = useQuery({ queryKey: ['admin-payments'], queryFn: api.getAdminPayments });

  const currency = outlet?.currency_symbol || '₹';
  const payments = data?.payments || [];
  const summary = data?.summary || [];
  const totalCollected = summary.reduce((acc, s) => acc + Number(s.total || 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Payments</h1>
        <p className="text-xs text-[#6B6661] mt-0.5">Payment breakdown by Cash, UPI, Card, and Other</p>
      </div>

      {/* Method Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-3.5">
          <div className="text-xs text-[#6B6661] font-medium">Total Collected</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1B4D3E] mt-1">
            {formatCurrency(totalCollected, currency)}
          </div>
        </div>
        {['Cash', 'UPI', 'Card', 'Other'].map((method) => {
          const row = summary.find((s) => s.method === method);
          return (
            <div key={method} className="bg-white border border-[#E7E5E0] rounded-2xl p-3.5">
              <div className="text-xs text-[#6B6661] font-medium">{method}</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#1C1917] mt-1">
                {formatCurrency(row?.total || 0, currency)}
              </div>
              <div className="text-[11px] text-[#6B6661] mt-0.5">{row?.count || 0} txns</div>
            </div>
          );
        })}
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : payments.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-10 text-center space-y-2">
          <CreditCard className="w-7 h-7 text-[#6B6661] mx-auto" />
          <p className="text-sm font-medium text-[#1C1917]">No payments recorded yet</p>
          <p className="text-xs text-[#6B6661]">Open an occupied table to record Cash, UPI, or Card settlements.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl divide-y divide-[#F3F2EE]">
          {payments.map((p) => {
            const isDelivery = p.order_type === 'local_delivery' || p.table_number === 0;
            return (
            <div key={p.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1C1917]">
                    {isDelivery
                      ? `Local Delivery${p.customer_name ? ` · ${p.customer_name}` : ''}`
                      : `Table ${String(p.table_number).padStart(2, '0')}`}
                  </span>
                  <span className="text-xs font-semibold text-[#1B4D3E]">{p.method}</span>
                  {p.reference_note && (
                    <span className="text-xs text-[#6B6661] truncate">· {p.reference_note}</span>
                  )}
                </div>
                <div className="text-[11px] text-[#6B6661] mt-0.5">
                  {formatDateTime(p.created_at)} · Recorded by {p.recorded_by}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-sm font-bold text-[#1C1917] tabular-nums">
                  {formatCurrency(p.amount, currency)}
                </span>
                {!isDelivery && (
                  <Link
                    to={`/admin/tables/${p.table_number}`}
                    className="text-xs text-[#1B4D3E] hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>Table</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
