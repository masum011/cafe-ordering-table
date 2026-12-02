import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { ModalSheet } from './ModalSheet.jsx';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  description = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
}) {
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-sm"
      footer={
        <div className="flex items-center justify-end gap-2.5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E7E5E0] text-sm font-medium text-[#1C1917] hover:bg-[#F3F2EE] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            style={destructive ? { backgroundColor: '#B91C1C' } : undefined}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors disabled:opacity-50 ${
              destructive
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#1B4D3E] hover:bg-[#143A2E]'
            }`}
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="inline-block w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin" />
                Processing...
              </span>
            ) : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        {destructive && (
          <div className="w-10 h-10 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        )}
        <p className="text-sm text-[#44403C] leading-relaxed">{description}</p>
      </div>
    </ModalSheet>
  );
}
