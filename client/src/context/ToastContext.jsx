/**
 * @file client/src/context/ToastContext.jsx
 * @description Global toast notification provider supporting success, error,
 * warning, and info banners with auto-dismissal.
 */

import { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    box: 'border-emerald-500/60 bg-slate-900/95 text-emerald-100',
    Icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
  error: {
    box: 'border-red-500/70 bg-slate-900/95 text-red-100',
    Icon: XCircle,
    iconColor: 'text-red-400',
  },
  warning: {
    box: 'border-orange-500/70 bg-slate-900/95 text-orange-100',
    Icon: AlertTriangle,
    iconColor: 'text-orange-400',
  },
  info: {
    box: 'border-sky-500/60 bg-slate-900/95 text-sky-100',
    Icon: Info,
    iconColor: 'text-sky-400',
  },
};

/**
 * Provide toast notification state and render the top-right toast stack.
 *
 * @param {{ children: React.ReactNode }} props - Component props.
 * @returns {JSX.Element} ToastContext provider.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /**
   * Display a temporary toast notification.
   *
   * @param {string} message - Toast text.
   * @param {'success'|'error'|'warning'|'info'} [type='info'] - Visual variant.
   * @param {number} [duration=4500] - Auto-dismiss delay in milliseconds.
   * @returns {void}
   */
  const addToast = useCallback(
    (message, type = 'info', duration = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
          const Icon = style.Icon;
          return (
            <div
              key={toast.id}
              className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${style.box}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} />
              <p className="flex-1 text-sm leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Hook returning addToast(message, type, duration).
 *
 * @returns {{ addToast: Function }}
 */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside a ToastProvider');
  }
  return ctx;
}
