import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from './Modal';

export const ConfirmDialog: React.FC = () => {
  const { confirmState, closeConfirm } = useApp();
  const [busy, setBusy] = useState(false);

  if (!confirmState) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await confirmState.onConfirm();
      closeConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(confirmState)}
      onClose={closeConfirm}
      title={confirmState.title}
      maxWidthClass="max-w-md"
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${
            confirmState.tone === 'danger'
              ? 'bg-rose-100 text-rose-600'
              : 'bg-emerald-100 text-emerald-700'
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{confirmState.message}</p>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={closeConfirm}
          disabled={busy}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          {confirmState.cancelLabel || 'Hủy'}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={busy}
          className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
            confirmState.tone === 'danger'
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-[#0F3D2E] hover:bg-[#14503C]'
          }`}
        >
          {busy ? 'Đang xử lý...' : confirmState.confirmLabel || 'Xác nhận'}
        </button>
      </div>
    </Modal>
  );
};
