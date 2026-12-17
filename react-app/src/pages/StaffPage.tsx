import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isLate } from '../utils/format';
import { officerTaskProgress, taskStaffIds } from '../utils/normalize';
import { AvatarBadge } from '../components/common/AvatarBadge';

export const StaffPage: React.FC = () => {
  const {
    db,
    isCommander,
    openStaffForm,
    deleteStaff,
    resetOfficerPassword,
    navigateToTasks,
  } = useApp();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const summary = useMemo(() => {
    const total = db.staff.length;
    const active = db.staff.filter((s) => s.active).length;
    const secured = db.staff.filter((s) => Boolean(s.passwordHash)).length;
    const withLate = db.staff.filter((s) =>
      db.tasks.some((t) => taskStaffIds(t).includes(s.id) && isLate(t))
    ).length;
    return { total, active, secured, withLate };
  }, [db.staff, db.tasks]);

  const staffRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.staff
      .filter((s) => {
        if (statusFilter === 'active' && !s.active) return false;
        if (statusFilter === 'inactive' && s.active) return false;
        if (q) {
          const hay = `${s.name} ${s.position} ${s.group}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((s) => {
        const assigned = db.tasks.filter((t) => taskStaffIds(t).includes(s.id));
        const done = assigned.filter((t) => t.status === 'Hoàn thành').length;
        const late = assigned.filter((t) => isLate(t)).length;
        const activeCount = assigned.length - done;
        const avgProgress = assigned.length
          ? Math.round(
              assigned.reduce((acc, t) => acc + officerTaskProgress(t, s.id), 0) /
                assigned.length
            )
          : 0;
        return { staff: s, total: assigned.length, activeCount, done, late, avgProgress };
      });
  }, [db.staff, db.tasks, query, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Staff Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Tổng hồ sơ</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.total}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-semibold">Đang công tác</span>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.active}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-sky-700">
            <span className="text-xs font-semibold">Đã tạo mật khẩu</span>
            <ShieldCheck className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.secured}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-semibold">Có việc quá hạn</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-700 tabular-nums">
            {summary.withLate}
          </div>
        </div>
      </div>

      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo họ tên, chức vụ, lĩnh vực..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang công tác</option>
            <option value="inactive">Ngừng hiển thị</option>
          </select>
        </div>

        {isCommander && (
          <button
            type="button"
            onClick={() => openStaffForm(null)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm cán bộ
          </button>
        )}
      </div>

      {!staffRows.length ? (
        <div className="surface-card rounded-2xl border-dashed py-14 text-center text-sm text-slate-400">
          Chưa có hồ sơ cán bộ phù hợp.
        </div>
      ) : (
        <div className="surface-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Cán bộ</th>
                  <th className="px-4 py-3">Chức vụ / Tổ</th>
                  <th className="px-4 py-3">Khối lượng việc</th>
                  <th className="px-4 py-3">Mật khẩu cá nhân</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  {isCommander && <th className="px-4 py-3 text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {staffRows.map(({ staff, total, activeCount, done, late, avgProgress }) => (
                  <tr key={staff.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <AvatarBadge name={staff.name} size="md" />
                        <div className="font-bold text-slate-900">{staff.name}</div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-700">
                        {staff.position || 'Cán bộ'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {staff.group || 'Chưa phân tổ'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {total} việc
                        </span>
                        <span className="text-sky-700">{activeCount} đang làm</span>
                        <span className="text-emerald-700">{done} xong</span>
                        {late > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                            <ShieldAlert className="h-3 w-3" />
                            {late} quá hạn
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 w-36">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#1D7A4B]"
                            style={{ width: `${avgProgress}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                          {avgProgress}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {staff.passwordHash ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Đã thiết lập
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Chưa tạo
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-semibold ${
                          staff.active ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {staff.active ? 'Đang công tác' : 'Ngừng hiển thị'}
                      </span>
                    </td>
                    {isCommander && (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigateToTasks({ staffId: staff.id })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            title="Xem các nhiệm vụ giao cho cán bộ này"
                          >
                            <Eye className="h-3 w-3" />
                            Xem việc
                          </button>
                          <button
                            type="button"
                            onClick={() => openStaffForm(staff)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            Sửa
                          </button>
                          {staff.passwordHash && (
                            <button
                              type="button"
                              onClick={() => resetOfficerPassword(staff.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              title="Xóa mật khẩu để cán bộ tự tạo lại"
                            >
                              <KeyRound className="h-3 w-3" />
                              Đặt lại MK
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteStaff(staff.id)}
                            className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Xóa cán bộ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
