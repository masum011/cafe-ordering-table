import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export function ModalSheet({ open, onClose, title, subtitle, children, footer, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Dialog'}
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 360, mass: 0.8 }}
            className={`relative z-10 w-full ${maxWidth} bg-white rounded-t-3xl md:rounded-2xl border border-[#E7E5E0] shadow-2xl flex flex-col max-h-[90dvh] md:max-h-[85vh] overflow-hidden`}
          >
            {/* Mobile drag handle */}
            <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-[#D6D3CD]" />
            </div>

            {(title || onClose) && (
              <div className="flex items-start justify-between gap-3 px-4 md:px-6 pt-2 md:pt-5 pb-3 border-b border-[#E7E5E0] shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h2 className="text-base md:text-lg font-semibold text-[#1C1917] leading-tight truncate">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="text-xs text-[#6B6661] mt-0.5 truncate">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-[#6B6661] hover:text-[#1C1917] hover:bg-[#F3F2EE] transition-colors"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 md:px-6 py-4">
              {children}
            </div>

            {footer && (
              <div className="px-4 md:px-6 py-3.5 border-t border-[#E7E5E0] bg-white pb-safe shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
