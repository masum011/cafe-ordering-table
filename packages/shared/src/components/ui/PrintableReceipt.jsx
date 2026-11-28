import React from 'react';
import { formatCurrency, formatDateTime } from '../../utils/format.js';

export function PrintableReceipt({ outlet, session }) {
  if (!session) return null;
  const currency = outlet?.currency_symbol || '₹';
  const validOrders = (session.orders || []).filter((o) => o.status !== 'Cancelled');
  const allItems = validOrders.flatMap((o) =>
    (o.items || []).map((item) => ({
      ...item,
      round_number: o.round_number,
    }))
  );
  const balance = Math.max(0, Number(session.total_amount || 0) - Number(session.paid_amount || 0));

  return (
    <div id="printable-receipt" className="bg-white text-[#1C1917] font-mono text-xs p-5 border border-[#E7E5E0] rounded-xl max-w-[360px] mx-auto">
      <div className="text-center border-b border-dashed border-[#D6D3CD] pb-3 mb-3">
        <div className="text-base font-bold tracking-tight font-display">{outlet?.name || 'ApnaTea'}</div>
        <div className="text-[11px] text-[#6B6661]">{outlet?.address || 'Ashapur Road, Chanchal, Malda Division, West Bengal'}</div>
        <div className="text-[11px] text-[#6B6661]">{outlet?.phone}</div>
      </div>

      <div className="flex justify-between text-[11px] mb-1">
        <span>{session.order_type === 'local_delivery' ? 'Order Type' : 'Table'}</span>
        <span className="font-semibold">
          {session.order_type === 'local_delivery'
            ? 'Local Delivery'
            : `Table ${String(session.table_number).padStart(2, '0')}`}
        </span>
      </div>
      {session.order_type === 'local_delivery' && session.customer_name && (
        <div className="text-[11px] space-y-0.5 mb-1">
          <div className="flex justify-between">
            <span>Customer</span>
            <span className="font-semibold">{session.customer_name}</span>
          </div>
          {session.customer_phone && (
            <div className="flex justify-between">
              <span>Phone</span>
              <span>{session.customer_phone}</span>
            </div>
          )}
          {session.delivery_address && (
            <div className="text-[10px] text-[#6B6661] text-right pt-0.5">{session.delivery_address}</div>
          )}
        </div>
      )}
      <div className="flex justify-between text-[11px] mb-1">
        <span>Session Start</span>
        <span>{formatDateTime(session.started_at)}</span>
      </div>
      <div className="flex justify-between text-[11px] border-b border-dashed border-[#D6D3CD] pb-2 mb-3">
        <span>Rounds</span>
        <span>{validOrders.length}</span>
      </div>

      <div className="space-y-2 border-b border-dashed border-[#D6D3CD] pb-3 mb-3">
        {allItems.map((it) => (
          <div key={it.id} className="flex justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-medium">
                {it.quantity}x {it.product_name}
                {it.variant_name ? ` (${it.variant_name})` : ''}
              </div>
              {it.addons?.length > 0 && (
                <div className="text-[10px] text-[#6B6661]">
                  + {it.addons.map((a) => a.addon_name).join(', ')}
                </div>
              )}
            </div>
            <div className="tabular-nums shrink-0">{formatCurrency(it.line_total, currency)}</div>
          </div>
        ))}
      </div>

      <div className="space-y-1 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatCurrency(session.subtotal_amount, currency)}</span>
        </div>
        <div className="flex justify-between">
          <span>Tax ({Math.round((outlet?.tax_rate ?? 0.05) * 100)}%)</span>
          <span className="tabular-nums">{formatCurrency(session.tax_amount, currency)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-dashed border-[#D6D3CD]">
          <span>Total Bill</span>
          <span className="tabular-nums">{formatCurrency(session.total_amount, currency)}</span>
        </div>
        <div className="flex justify-between text-[#1B4D3E] pt-1">
          <span>Paid ({session.payment_status})</span>
          <span className="tabular-nums">{formatCurrency(session.paid_amount, currency)}</span>
        </div>
        {balance > 0.01 && (
          <div className="flex justify-between text-[#B91C1C] font-semibold">
            <span>Balance Due</span>
            <span className="tabular-nums">{formatCurrency(balance, currency)}</span>
          </div>
        )}
      </div>

      <div className="text-center text-[10px] text-[#6B6661] border-t border-dashed border-[#D6D3CD] mt-4 pt-3">
        Thank you for visiting {outlet?.name || 'ApnaTea'}
      </div>
    </div>
  );
}
