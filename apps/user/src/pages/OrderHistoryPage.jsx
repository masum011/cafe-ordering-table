import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronUp, ReceiptText, Printer } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { OrderHistorySkeleton } from '@cafe/shared/components/ui/Skeletons.jsx';
import { PrintableReceipt } from '@cafe/shared/components/ui/PrintableReceipt.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { formatCurrency, formatDateTime } from '@cafe/shared/utils/format.js';

export function OrderHistoryPage() {
  const { tableNumber, historyTokens } = useSessionStore();
  const [expandedId, setExpandedId] = useState(null);
  const [receiptSession, setReceiptSession] = useState(null);

  const { data: outlet } = useQuery({
    queryKey: ['outlet'],
    queryFn: api.getOutlet,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['session-history', tableNumber, historyTokens],
    queryFn: () => api.getSessionHistory(tableNumber, historyTokens),
    enabled: Boolean(tableNumber || historyTokens.length > 0),
  });

  const currency = outlet?.currency_symbol || '₹';
  const sessions = data?.sessions || [];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="inline-flex p-1 rounded-xl bg-white border border-[#EAE7E1]">
        <Link
          to="/active-order"
          className="px-4 py-2 rounded-lg text-xs font-semibold text-[#6B6661] hover:text-[#1C1917]"
        >
          Active Order
        </Link>
        <Link
          to="/history"
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#D92626] text-white"
        >
          Order History
        </Link>
      </div>

      <div>
        <h1 className="text-xl font-bold text-[#1C1917] tracking-tight">Order History</h1>
        <p className="text-xs text-[#6B6661] mt-0.5">
          Your active and previous café and local delivery orders
        </p>
      </div>

      {isLoading ? (
        <OrderHistorySkeleton count={3} />
      ) : sessions.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-10 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#F3F2EE] text-[#6B6661] mx-auto flex items-center justify-center">
            <ReceiptText className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-[#1C1917]">No order history yet</p>
          <p className="text-xs text-[#6B6661]">Completed and active table orders will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((sess) => {
            const isExpanded = expandedId === sess.id || sess.status !== 'Closed';
            const orders = sess.orders || [];
            const itemCount = orders.reduce(
              (acc, o) => acc + (o.items || []).reduce((s, it) => s + it.quantity, 0),
              0
            );
            return (
              <div
                key={sess.id}
                className="bg-white border border-[#E7E5E0] rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded && sess.status === 'Closed' ? null : sess.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAF8] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-[#1C1917]">
                        {sess.order_type === 'local_delivery' || sess.table_number === 0
                          ? `Local Delivery${sess.customer_name ? ` · ${sess.customer_name}` : ''}`
                          : `Table ${String(sess.table_number).padStart(2, '0')}`}
                      </span>
                      <span className="text-xs text-[#6B6661]">
                        {sess.status === 'Closed' ? 'Completed' : 'Active Session'}
                      </span>
                      <StatusBadge status={sess.payment_status} type="payment" compact />
                    </div>
                    <div className="text-xs text-[#6B6661] mt-1">
                      {formatDateTime(sess.started_at)} · {orders.length} {orders.length === 1 ? 'round' : 'rounds'} · {itemCount} items
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono text-sm font-bold text-[#1C1917] tabular-nums">
                      {formatCurrency(sess.total_amount, currency)}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#6B6661]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#6B6661]" />
                    )}
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-[#E7E5E0] px-4 py-3 space-y-3 bg-[#FAFAF8]/60">
                        {orders.map((ord) => (
                          <div key={ord.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-semibold text-[#1C1917]">
                                Round {ord.round_number} · {ord.order_number}
                              </span>
                              <StatusBadge status={ord.status} type="order" compact />
                            </div>
                            <div className="space-y-1 pl-2 border-l border-[#E7E5E0]">
                              {(ord.items || []).map((it) => (
                                <div key={it.id} className="flex justify-between gap-2 text-xs text-[#44403C]">
                                  <div>
                                    <span>
                                      {it.quantity}× {it.product_name}
                                      {it.variant_name ? ` (${it.variant_name})` : ''}
                                    </span>
                                    {it.addons?.length > 0 && (
                                      <span className="text-[#6B6661]">
                                        {' '}
                                        + {it.addons.map((a) => a.addon_name).join(', ')}
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-mono tabular-nums shrink-0">
                                    {formatCurrency(it.line_total, currency)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}

                        <div className="flex items-center justify-between pt-2 border-t border-[#E7E5E0]">
                          <span className="text-xs text-[#6B6661]">
                            Tax included: {formatCurrency(sess.tax_amount, currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReceiptSession(sess)}
                            className="min-h-[36px] px-3 py-1 rounded-lg border border-[#E7E5E0] bg-white text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 hover:bg-[#F3F2EE] transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>View Receipt</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={Boolean(receiptSession)}
        onClose={() => setReceiptSession(null)}
        title="Table Receipt"
        maxWidth="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] text-white text-sm font-medium inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        }
      >
        <PrintableReceipt outlet={outlet} session={receiptSession} />
      </ModalSheet>
    </div>
  );
}
