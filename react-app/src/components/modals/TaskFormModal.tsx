import React, { useEffect, useMemo, useState } from 'react';
import { Check, ListChecks, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ChecklistItem, TaskPriority } from '../../types/domain';
import { genId, localDateStr } from '../../utils/format';
import { taskStaffIds } from '../../utils/normalize';
import { Modal } from '../common/Modal';

export const TaskFormModal: React.FC = () => {
  const { db, taskFormModal, closeTaskForm, saveTask } = useApp();
  const editing = taskFormModal.editingTask;

  const [title, setTitle] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<string[]>([]);
  const [staffFilter, setStaffFilter] = useState('');
  const [group, setGroup] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [start, setStart] = useState(localDateStr());
  const [due, setDue] = useState('');
  const [desc, setDesc] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!taskFormModal.open) return;
    setError('');
    setStaffFilter('');
    setNewCheckItem('');
    if (editing) {
      setTitle(editing.title);
      setSelectedStaff(taskStaffIds(editing));
      setGroup(editing.group);
      setPriority(editing.priority || 'medium');
      setStart(editing.start || localDateStr());
      setDue(editing.due || '');
      setDesc(editing.desc || '');
      setChecklist(editing.checklist || []);
    } else {
      setTitle('');
      setSelectedStaff([]);
      setGroup('');
      setPriority('medium');
      setStart(localDateStr());
      setDue(localDateStr(new Date(Date.now() + 3 * 86400000)));
      setDesc('');
      setChecklist([]);
    }
  }, [taskFormModal.open, editing]);

  const addChecklistRow = () => {
    const clean = newCheckItem.trim();
    if (!clean) return;
    setChecklist((prev) => [...prev, { id: genId('chk_'), text: clean, done: false }]);
    setNewCheckItem('');
  };

  const activeStaff = useMemo(
    () =>
      db.staff.filter(
        (s) =>
          s.active &&
          `${s.name} ${s.group} ${s.position}`
            .toLowerCase()
            .includes(staffFilter.toLowerCase())
      ),
    [db.staff, staffFilter]
  );

  const toggleStaff = (id: string) => {
    setSelectedStaff((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tên / nội dung nhiệm vụ.');
      return;
    }
    if (!selectedStaff.length) {
      setError('Vui lòng chọn ít nhất một cán bộ thực hiện.');
      return;
    }
    if (!due) {
      setError('Vui lòng chọn thời hạn hoàn thành.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      const ok = await saveTask({
        id: editing?.id,
        title,
        staffIds: selectedStaff,
        group,
        start,
        due,
        desc,
        priority,
        checklist,
      });
      if (ok) closeTaskForm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={taskFormModal.open}
      onClose={closeTaskForm}
      title={editing ? 'Chỉnh sửa nhiệm vụ' : 'Giao nhiệm vụ mới'}
      subtitle="Phân công trực tiếp cho một hoặc nhiều cán bộ thực hiện song song."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Tên / nội dung nhiệm vụ *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Rà soát dữ liệu cư trú tháng..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Cán bộ thực hiện * ({selectedStaff.length} đã chọn)
            </label>
            <div className="relative w-48">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={staffFilter}
                onChange={(e) => setStaffFilter(e.target.value)}
                placeholder="Lọc tên cán bộ..."
                className="w-full rounded-lg border border-slate-200 py-1 pl-7 pr-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeStaff.map((s) => {
              const checked = selectedStaff.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleStaff(s.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all ${
                    checked
                      ? 'border-[#0F3D2E] bg-emerald-50 text-[#0F3D2E] font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{s.name}</div>
                    {s.group && (
                      <div className="truncate text-[11px] font-normal text-slate-500">
                        {s.group}
                      </div>
                    )}
                  </div>
                  <span
                    className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border ${
                      checked
                        ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
            {!activeStaff.length && (
              <div className="col-span-full py-4 text-center text-xs text-slate-400">
                Không tìm thấy cán bộ phù hợp.
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Lĩnh vực công tác
            </label>
            <input
              type="text"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              placeholder="Ví dụ: Cư trú, PCCC, Tổng hợp..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Mức độ ưu tiên
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
            >
              <option value="urgent">Khẩn cấp</option>
              <option value="high">Cao</option>
              <option value="medium">Trung bình</option>
              <option value="low">Thấp</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Ngày giao
            </label>
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Thời hạn hoàn thành *
            </label>
            <input
              type="date"
              required
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Yêu cầu, nội dung chỉ đạo
          </label>
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Nêu rõ yêu cầu, sản phẩm cần hoàn thành..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        {/* Checklist đầu việc con */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <ListChecks className="h-4 w-4 text-[#0F3D2E]" />
              Checklist đầu việc cần làm ({checklist.length})
            </label>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCheckItem}
              onChange={(e) => setNewCheckItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addChecklistRow();
                }
              }}
              placeholder="Thêm đầu việc con (Enter để thêm nhanh)..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
            />
            <button
              type="button"
              onClick={addChecklistRow}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm
            </button>
          </div>
          {checklist.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {checklist.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                >
                  <span className={`truncate ${c.done ? 'line-through text-slate-400' : 'text-slate-700'}`}>
                    {c.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((x) => x.id !== c.id))}
                    className="rounded p-1 text-slate-400 hover:text-rose-600"
                    aria-label="Xóa đầu việc"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={closeTaskForm}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
          >
            {busy ? 'Đang lưu...' : editing ? 'Cập nhật nhiệm vụ' : 'Lưu & Giao nhiệm vụ'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
