import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QrCode, Clock, ArrowRight, ExternalLink } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '@cafe/shared/services/api.js';
import { StatusBadge } from '@cafe/shared/components/ui/StatusBadge.jsx';
import { ModalSheet } from '@cafe/shared/components/ui/ModalSheet.jsx';
import { formatCurrency, formatDuration } from '@cafe/shared/utils/format.js';
import { USER_APP_URL } from '@cafe/shared/lib/appUrls.js';

export function AdminTablesPage() {
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const { data: outlet } = useQuery({ queryKey: ['outlet'], queryFn: api.getOutlet });
  const { data: tables = [], isLoading } = useQuery({
    queryKey: ['admin-tables'],
    queryFn: api.getAdminTables,
  });

  const currency = outlet?.currency_symbol || '₹';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] tracking-tight">Table Management</h1>
          <p className="text-xs text-[#6B6661] mt-0.5">
            18 tables · Available → Pending → Payment Pending after order confirmation
          </p>
        </div>

        <button
          type="button"
          onClick={() => setQrModalOpen(true)}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E7E5E0] bg-white hover:bg-[#F3F2EE] text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <QrCode className="w-4 h-4 text-[#1B4D3E]" />
          <span>Table QR Codes</span>
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-white border border-[#E7E5E0] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
          {tables.map((t) => {
            const sess = t.session;
            const isOccupied = t.status !== 'Available';
            const borderTone =
              t.status === 'Pending'
                ? 'border-amber-300'
                : t.status === 'Order Ready'
                ? 'border-[#1B4D3E]'
                : t.status === 'Payment Pending'
                ? 'border-rose-300'
                : t.status === 'Occupied'
                ? 'border-amber-300'
                : 'border-[#E7E5E0]';

            return (
              <Link
                key={t.id}
                to={`/admin/tables/${t.table_number}`}
                className={`bg-white border ${borderTone} rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between min-h-[144px] hover:shadow-sm transition-all active:scale-[0.98]`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-bold text-[#1C1917]">
                      Table {String(t.table_number).padStart(2, '0')}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#6B6661] shrink-0" />
                  </div>
                  <StatusBadge status={t.status} type="table" compact />
                </div>

                {isOccupied && sess ? (
                  <div className="pt-3 mt-3 border-t border-[#F3F2EE] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#6B6661]">{t.item_count} items</span>
                      <span className="font-mono text-sm font-bold text-[#1C1917] tabular-nums">
                        {formatCurrency(sess.total_amount, currency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-[#6B6661]">
                      <Clock className="w-3 h-3" />
                      <span>{formatDuration(sess.started_at)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sess.payment_status}</span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 mt-3 border-t border-[#F3F2EE] flex items-center justify-between text-xs text-[#6B6661]">
                    <span>{t.capacity} seats</span>
                    <span>Ready</span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {/* QR Codes Modal for All 18 Tables */}
      <ModalSheet
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Table Ordering QR Codes"
        subtitle="Scan or open a direct link to bind a customer device to that table"
        maxWidth="max-w-3xl"
      >
        <div className="max-h-96 grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto overscroll-contain pr-1">
          {tables.map((t) => {
            const url = `${USER_APP_URL}/table/${t.table_number}`;
            return (
              <div
                key={t.id}
                className="border border-[#E7E5E0] rounded-xl p-3 flex flex-col items-center text-center gap-2 bg-[#FAFAF8]"
              >
                <div className="font-mono text-xs font-bold text-[#1C1917]">
                  Table {String(t.table_number).padStart(2, '0')}
                </div>
                <div className="p-2 bg-white rounded-lg border border-[#E7E5E0]">
                  <QRCodeSVG value={url} size={96} level="M" />
                </div>
                <a
                  href={`${USER_APP_URL}/table/${t.table_number}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-medium text-[#1B4D3E] inline-flex items-center gap-1 hover:underline"
                >
                  <span>Open /table/{t.table_number}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })}
        </div>
      </ModalSheet>
    </div>
  );
}
