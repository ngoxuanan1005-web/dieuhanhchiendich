import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  const iconMap = {
    success: <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />,
    error: <AlertCircle className="h-4 w-4 text-rose-500 flex-shrink-0" />,
    warning: <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0" />,
    info: <Info className="h-4 w-4 text-sky-500 flex-shrink-0" />,
  };

  const accentMap = {
    success: 'border-emerald-200 border-l-4 border-l-emerald-500',
    error: 'border-rose-200 border-l-4 border-l-rose-500',
    warning: 'border-amber-200 border-l-4 border-l-amber-500',
    info: 'border-slate-200 border-l-4 border-l-sky-500',
  };

  return (
    <div className="fixed bottom-16 lg:bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white px-4 py-3 text-sm text-slate-800 shadow-lg ring-1 ring-slate-900/5 ${accentMap[t.type]}`}
        >
          <div className="mt-0.5">{iconMap[t.type]}</div>
          <p className="flex-1 text-[13px] font-medium leading-snug">{t.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="rounded p-0.5 text-slate-400 hover:text-slate-700"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
