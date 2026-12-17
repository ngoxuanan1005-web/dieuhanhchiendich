import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../common/Modal';

export const OfficerChangePassModal: React.FC = () => {
  const {
    officerChangeModalOpen,
    setOfficerChangeModalOpen,
    activeOfficerId,
    staffName,
    changeOfficerPassword,
  } = useApp();

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (officerChangeModalOpen) {
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      setError('');
    }
  }, [officerChangeModalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await changeOfficerPassword(oldPass, newPass, confirmPass);
      if (res.ok) setOfficerChangeModalOpen(false);
      else setError(res.error || 'Không thể đổi mật khẩu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={officerChangeModalOpen}
      onClose={() => setOfficerChangeModalOpen(false)}
      title={`Đổi mật khẩu – ${staffName(activeOfficerId)}`}
      subtitle="Thay đổi mật khẩu cá nhân bảo vệ tên và báo cáo của riêng bạn."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Mật khẩu hiện tại *
          </label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={oldPass}
            onChange={(e) => setOldPass(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Mật khẩu mới (tối thiểu 6 ký tự) *
          </label>
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Nhập lại mật khẩu mới *
          </label>
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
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
            onClick={() => setOfficerChangeModalOpen(false)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
          >
            {busy ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
