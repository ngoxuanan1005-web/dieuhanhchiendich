import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../common/Modal';

export const CommanderAuthModal: React.FC = () => {
  const { commanderAuthModal, closeCommanderAuthModal, submitCommanderAuth } = useApp();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (commanderAuthModal.open) {
      setPassword('');
      setError('');
    }
  }, [commanderAuthModal.open, commanderAuthModal.setup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await submitCommanderAuth(password);
      if (!res.ok) setError(res.error || 'Không thể xác thực.');
    } finally {
      setBusy(false);
    }
  };

  const isSetup = commanderAuthModal.setup;

  return (
    <Modal
      open={commanderAuthModal.open}
      onClose={closeCommanderAuthModal}
      title={isSetup ? 'Thiết lập mật khẩu Chỉ huy' : 'Xác thực chế độ Chỉ huy'}
      subtitle={
        isSetup
          ? 'Tạo mật khẩu riêng để bảo vệ quyền giao việc và duyệt báo cáo (tối thiểu 8 ký tự).'
          : 'Nhập mật khẩu chỉ huy để mở quyền điều hành.'
      }
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
          <ShieldCheck className="h-5 w-5 flex-shrink-0 text-emerald-700" />
          <span>
            Mật khẩu được mã hóa SHA-256 trên trình duyệt và đồng bộ an toàn lên nhánh Enterprise.
          </span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            {isSetup ? 'Tạo mật khẩu chỉ huy (≥ 8 ký tự) *' : 'Mật khẩu chỉ huy *'}
          </label>
          <input
            type="password"
            required
            minLength={8}
            autoFocus
            autoComplete={isSetup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={closeCommanderAuthModal}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
          >
            {busy ? 'Đang kiểm tra...' : isSetup ? 'Lưu mật khẩu' : 'Đăng nhập'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
