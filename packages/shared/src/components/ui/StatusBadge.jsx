import React from 'react';
import {
  CheckCircle2,
  Clock,
  BellRing,
  UtensilsCrossed,
  XCircle,
  CreditCard,
  Users,
} from 'lucide-react';

const ORDER_STATUS_STYLES = {
  Pending: { cls: 'text-amber-800 bg-amber-50 border-amber-200', Icon: Clock },
  Confirmed: { cls: 'text-sky-800 bg-sky-50 border-sky-200', Icon: CheckCircle2 },
  Served: { cls: 'text-[#1B4D3E] bg-[#1B4D3E]/10 border-[#1B4D3E]/20', Icon: UtensilsCrossed },
  Completed: { cls: 'text-stone-700 bg-stone-100 border-stone-200', Icon: CheckCircle2 },
  Cancelled: { cls: 'text-red-800 bg-red-50 border-red-200', Icon: XCircle },
};

const TABLE_STATUS_STYLES = {
  Available: { cls: 'text-emerald-800 bg-emerald-50 border-emerald-200', Icon: CheckCircle2 },
  Occupied: { cls: 'text-amber-800 bg-amber-50 border-amber-200', Icon: Users },
  'Order Ready': { cls: 'text-[#1B4D3E] bg-[#1B4D3E]/10 border-[#1B4D3E]/25', Icon: BellRing },
  'Payment Pending': { cls: 'text-rose-800 bg-rose-50 border-rose-200', Icon: CreditCard },
};

const PAYMENT_STATUS_STYLES = {
  Paid: { cls: 'text-emerald-800 bg-emerald-50 border-emerald-200', Icon: CheckCircle2 },
  Partial: { cls: 'text-amber-800 bg-amber-50 border-amber-200', Icon: CreditCard },
  Unpaid: { cls: 'text-stone-700 bg-stone-100 border-stone-200', Icon: Clock },
};

export function StatusBadge({ status, type = 'order', compact = false }) {
  const map =
    type === 'table'
      ? TABLE_STATUS_STYLES
      : type === 'payment'
      ? PAYMENT_STATUS_STYLES
      : ORDER_STATUS_STYLES;

  const entry = map[status] || { cls: 'text-stone-700 bg-stone-100 border-stone-200', Icon: Clock };
  const Icon = entry.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-lg font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${entry.cls}`}
    >
      <Icon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      <span>{status}</span>
    </span>
  );
}
