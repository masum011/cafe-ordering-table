import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-3 left-1/2 -translate-x-1/2 md:left-auto md:right-5 md:translate-x-0 z-50 flex flex-col gap-2 w-[calc(100%-24px)] max-w-sm pointer-events-none"
      >
        {toasts.map((t) => {
          const Icon = t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
          const accent =
            t.type === 'error'
              ? 'border-[#B91C1C]/25 bg-white text-[#991B1B]'
              : t.type === 'info'
              ? 'border-[#E7E5E0] bg-white text-[#1C1917]'
              : 'border-[#1B4D3E]/25 bg-white text-[#1B4D3E]';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-sm font-medium transition-all duration-150 ${accent}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 leading-snug text-[#1C1917]">{t.message}</span>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="p-1 text-[#6B6661] hover:text-[#1C1917] rounded-lg"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: () => {} };
  }
  return ctx;
}
