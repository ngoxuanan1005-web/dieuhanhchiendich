import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../common/Modal';

export const OfficerAuthModal: React.FC = () => {
  const { db, officerAuthModal, closeOfficerAuthModal, submitOfficerAuth } = useApp();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const staff = db.staff.find((s) => s.id === officerAuthModal.officerId);
  const isSetup = Boolean(staff && !staff.passwordHash);

  useEffect(() => {
    if (officerAuthModal.open) {
      setPassword('');
      setConfirm('');
      setError('');
    }
  }, [officerAuthModal.open, officerAuthModal.officerId]);

  if (!staff && officerAuthModal.open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff) return;
    setError('');
    setBusy(true);
    try {
      const res = await submitOfficerAuth(staff.id, password, confirm);
      if (!res.ok) setError(res.error || 'Xác thực không thành công.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={officerAuthModal.open}
      onClose={closeOfficerAuthModal}
      title={
        isSetup
          ? `Tạo mật khẩu cá nhân – ${staff?.name}`
          : `Xác thực cán bộ – ${staff?.name}`
      }
      subtitle={
        isSetup
          ? 'Lần đầu sử dụng: tạo mật khẩu riêng (tối thiểu 6 ký tự) để bảo vệ tên và báo cáo của bạn.'
          : 'Nhập mật khẩu cá nhân để mở khóa danh sách nhiệm vụ và gửi báo cáo.'
      }
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <KeyRound className="h-5 w-5 flex-shrink-0 text-[#0F3D2E]" />
          <span>
            Tên cán bộ đang chọn chỉ lưu cục bộ trên máy này và không làm thay đổi phiên của đồng đội khác.
          </span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            {isSetup ? 'Tạo mật khẩu cá nhân (≥ 6 ký tự) *' : 'Mật khẩu cá nhân *'}
          </label>
          <input
            type="password"
            required
            minLength={6}
            autoFocus
            autoComplete={isSetup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        {isSetup && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nhập lại mật khẩu cá nhân *
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Nhập lại mật khẩu để xác nhận..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={closeOfficerAuthModal}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
          >
            {busy
              ? 'Đang xác thực...'
              : isSetup
              ? 'Tạo mật khẩu & Đăng nhập'
              : 'Xác nhận mở khóa'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
