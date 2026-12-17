import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../common/Modal';

export const StaffFormModal: React.FC = () => {
  const { staffFormModal, closeStaffForm, saveStaff } = useApp();
  const editing = staffFormModal.editingStaff;

  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const [group, setGroup] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!staffFormModal.open) return;
    if (editing) {
      setName(editing.name);
      setPosition(editing.position);
      setGroup(editing.group);
      setActive(editing.active);
    } else {
      setName('');
      setPosition('Cán bộ');
      setGroup('');
      setActive(true);
    }
  }, [staffFormModal.open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const ok = await saveStaff({
        id: editing?.id,
        name,
        position,
        group,
        active,
      });
      if (ok) closeStaffForm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={staffFormModal.open}
      onClose={closeStaffForm}
      title={editing ? 'Chỉnh sửa hồ sơ cán bộ' : 'Thêm cán bộ mới'}
      subtitle="Quản lý thông tin cán bộ tham gia thực hiện nhiệm vụ."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Họ và tên *
          </label>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nhập họ và tên..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Chức vụ / chức danh
          </label>
          <input
            type="text"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="Ví dụ: Cán bộ, Phó Trưởng CAX..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Lĩnh vực / tổ công tác
          </label>
          <input
            type="text"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            placeholder="Ví dụ: Tổ Tổng hợp, Tổ Cảnh sát..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Trạng thái công tác
          </label>
          <select
            value={String(active)}
            onChange={(e) => setActive(e.target.value === 'true')}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
          >
            <option value="true">Đang công tác</option>
            <option value="false">Ngừng hiển thị</option>
          </select>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={closeStaffForm}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
          >
            {busy ? 'Đang lưu...' : 'Lưu hồ sơ'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
