import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Columns3,
  Copy,
  Edit3,
  Eye,
  KeyRound,
  ListChecks,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  Send,
  Table2,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskPriority, TaskStatus } from '../types/domain';
import { fmtDate, isLate, PRIORITY_ORDER } from '../utils/format';
import { computeTaskProgress, officerTaskProgress, taskStaffIds } from '../utils/normalize';
import { AvatarGroup } from '../components/common/AvatarBadge';
import { DeadlineBadge, PriorityBadge, TaskStatusBadge } from '../components/common/StatusBadge';

const KANBAN_COLUMNS: Array<{ status: TaskStatus; accent: string }> = [
  { status: 'Mới giao', accent: 'border-t-slate-400' },
  { status: 'Đang thực hiện', accent: 'border-t-sky-500' },
  { status: 'Chờ chỉ huy', accent: 'border-t-amber-500' },
  { status: 'Hoàn thành', accent: 'border-t-emerald-600' },
];

type SortMode = 'priority' | 'due' | 'progress' | 'newest';

export const TasksPage: React.FC = () => {
  const {
    db,
    isCommander,
    isOfficerVerified,
    activeOfficerId,
    selectedOfficerId,
    selectOfficerIdentity,
    openOfficerAuthModal,
    setOfficerChangeModalOpen,
    logoutOfficer,
    staffName,
    globalSearch,
    setGlobalSearch,
    pendingTaskFilter,
    clearPendingTaskFilter,
    openTaskForm,
    duplicateTask,
    updateTaskStatus,
    bulkCompleteTasks,
    bulkSetPriority,
    bulkDeleteTasks,
    openTaskDetail,
    openReportModal,
    completeTask,
    deleteTask,
  } = useApp();

  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [staffFilter, setStaffFilter] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<string>('');
  const [onlyLate, setOnlyLate] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>('priority');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  useEffect(() => {
    if (!pendingTaskFilter) return;
    setStatusFilter(pendingTaskFilter.status ?? '');
    setPriorityFilter(pendingTaskFilter.priority ?? '');
    setStaffFilter(pendingTaskFilter.staffId ?? '');
    setOnlyLate(Boolean(pendingTaskFilter.onlyLate));
    clearPendingTaskFilter();
  }, [pendingTaskFilter, clearPendingTaskFilter]);

  const activeStaff = useMemo(() => db.staff.filter((s) => s.active), [db.staff]);
  const groups = useMemo(() => {
    const set = new Set<string>();
    db.tasks.forEach((t) => {
      if (t.group) set.add(t.group);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [db.tasks]);

  const roleScopedTasks = useMemo(() => {
    if (isCommander) return db.tasks;
    if (!activeOfficerId) return [];
    return db.tasks.filter((t) => taskStaffIds(t).includes(activeOfficerId));
  }, [db.tasks, isCommander, activeOfficerId]);

  const quickCounts = useMemo(() => {
    return {
      all: roleScopedTasks.length,
      late: roleScopedTasks.filter((t) => isLate(t)).length,
      wait: roleScopedTasks.filter((t) => t.status === 'Chờ chỉ huy').length,
      urgent: roleScopedTasks.filter((t) => t.priority === 'urgent').length,
      done: roleScopedTasks.filter((t) => t.status === 'Hoàn thành').length,
    };
  }, [roleScopedTasks]);

  const filteredTasks = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return roleScopedTasks
      .filter((t) => {
        if (statusFilter && t.status !== statusFilter) return false;
        if (priorityFilter && (t.priority || 'medium') !== priorityFilter) return false;
        if (staffFilter && !taskStaffIds(t).includes(staffFilter)) return false;
        if (groupFilter && t.group !== groupFilter) return false;
        if (onlyLate && !isLate(t)) return false;
        if (q) {
          const hay = `${t.title} ${t.group} ${t.desc} ${taskStaffIds(t)
            .map(staffName)
            .join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'due') {
          return (a.due || '9999').localeCompare(b.due || '9999');
        }
        if (sortBy === 'progress') {
          return computeTaskProgress(a) - computeTaskProgress(b);
        }
        if (sortBy === 'newest') {
          return b.createdAt - a.createdAt;
        }
        const pDiff =
          (PRIORITY_ORDER[a.priority || 'medium'] ?? 2) -
          (PRIORITY_ORDER[b.priority || 'medium'] ?? 2);
        if (pDiff !== 0) return pDiff;
        return b.createdAt - a.createdAt;
      });
  }, [
    roleScopedTasks,
    statusFilter,
    priorityFilter,
    staffFilter,
    groupFilter,
    onlyLate,
    globalSearch,
    staffName,
    sortBy,
  ]);

  // Clear selection for tasks no longer visible or when switching role
  useEffect(() => {
    if (!isCommander) {
      setSelectedIds([]);
      return;
    }
    const visibleSet = new Set(filteredTasks.map((t) => t.id));
    setSelectedIds((prev) => prev.filter((id) => visibleSet.has(id)));
  }, [filteredTasks, isCommander]);

  const hasActiveFilters = Boolean(
    globalSearch || statusFilter || priorityFilter || staffFilter || groupFilter || onlyLate
  );

  const clearFilters = () => {
    setGlobalSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setStaffFilter('');
    setGroupFilter('');
    setOnlyLate(false);
  };

  const applyQuickChip = (chip: 'all' | 'late' | 'wait' | 'urgent' | 'done') => {
    setStatusFilter('');
    setPriorityFilter('');
    setOnlyLate(false);
    if (chip === 'late') setOnlyLate(true);
    else if (chip === 'wait') setStatusFilter('Chờ chỉ huy');
    else if (chip === 'urgent') setPriorityFilter('urgent');
    else if (chip === 'done') setStatusFilter('Hoàn thành');
  };

  const allSelected =
    filteredTasks.length > 0 && selectedIds.length === filteredTasks.length;

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filteredTasks.map((t) => t.id));
  };

  const toggleRowSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedOfficerObj = db.staff.find((s) => s.id === selectedOfficerId);

  const renderProgressCell = (t: Task) => {
    const overall = computeTaskProgress(t);
    const multi = !isCommander && taskStaffIds(t).length > 1;
    const val = multi ? officerTaskProgress(t, activeOfficerId) : overall;
    const barColor = isLate(t)
      ? 'bg-rose-500'
      : val >= 100
      ? 'bg-emerald-600'
      : 'bg-[#1D7A4B]';
    return (
      <div className="w-32">
        <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
          <span className="font-semibold text-slate-700">{val}%</span>
          {multi && <span className="text-slate-400">Chung {overall}%</span>}
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${val}%` }}
          />
        </div>
      </div>
    );
  };

  const renderChecklistMini = (t: Task) => {
    const list = t.checklist || [];
    if (!list.length) return null;
    const done = list.filter((c) => c.done).length;
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
          done === list.length
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-slate-100 text-slate-600'
        }`}
        title={`Đầu việc hoàn thành: ${done}/${list.length}`}
      >
        <ListChecks className="h-3 w-3" />
        {done}/{list.length}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Officer Identity Workspace */}
      {!isCommander && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1 max-w-md">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Chọn họ tên cán bộ đang sử dụng thiết bị này
              </label>
              <select
                value={selectedOfficerId}
                onChange={(e) => selectOfficerIdentity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-[#0F3D2E] focus:outline-none"
              >
                <option value="">-- Chọn cán bộ --</option>
                {activeStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.group ? ` – ${s.group}` : ''}
                    {s.passwordHash ? ' (Đã đặt mật khẩu)' : ' (Chưa tạo mật khẩu)'}
                  </option>
                ))}
              </select>
            </div>

            {selectedOfficerObj && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 flex-1 ${
                  isOfficerVerified
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-amber-200 bg-amber-50/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isOfficerVerified ? (
                    <UserCheck className="h-5 w-5 text-emerald-700 flex-shrink-0" />
                  ) : (
                    <Lock className="h-5 w-5 text-amber-600 flex-shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {isOfficerVerified
                        ? `Đã xác thực: ${selectedOfficerObj.name}`
                        : `Tài khoản đang khóa: ${selectedOfficerObj.name}`}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {isOfficerVerified
                        ? 'Bạn có thể xem yêu cầu chỉ đạo và gửi báo cáo tiến độ.'
                        : selectedOfficerObj.passwordHash
                        ? 'Nhập mật khẩu cá nhân để mở khóa danh sách nhiệm vụ.'
                        : 'Chưa có mật khẩu cá nhân. Bấm nút bên cạnh để tạo.'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isOfficerVerified ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setOfficerChangeModalOpen(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Đổi MK
                      </button>
                      <button
                        type="button"
                        onClick={logoutOfficer}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Thoát
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openOfficerAuthModal(selectedOfficerObj.id)}
                        className="rounded-lg bg-[#0F3D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14503C]"
                      >
                        {selectedOfficerObj.passwordHash
                          ? 'Nhập mật khẩu'
                          : 'Tạo mật khẩu'}
                      </button>
                      <button
                        type="button"
                        onClick={logoutOfficer}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Đổi tên
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Filter Chips & Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyQuickChip('all')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                !statusFilter && !priorityFilter && !onlyLate
                  ? 'bg-[#0F3D2E] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả ({quickCounts.all})
            </button>
            <button
              type="button"
              onClick={() => applyQuickChip('late')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                onlyLate
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              Quá hạn ({quickCounts.late})
            </button>
            <button
              type="button"
              onClick={() => applyQuickChip('wait')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                statusFilter === 'Chờ chỉ huy'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              Chờ duyệt ({quickCounts.wait})
            </button>
            <button
              type="button"
              onClick={() => applyQuickChip('urgent')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                priorityFilter === 'urgent'
                  ? 'bg-orange-600 text-white'
                  : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
              }`}
            >
              Khẩn cấp ({quickCounts.urgent})
            </button>
            <button
              type="button"
              onClick={() => applyQuickChip('done')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                statusFilter === 'Hoàn thành'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              Hoàn thành ({quickCounts.done})
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
                Xóa lọc
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Bảng
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'kanban'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Kanban
              </button>
            </div>

            {isCommander && (
              <button
                type="button"
                onClick={() => openTaskForm(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Giao nhiệm vụ
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Tìm tên nhiệm vụ, cán bộ, lĩnh vực..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="Mới giao">Mới giao</option>
            <option value="Đang thực hiện">Đang thực hiện</option>
            <option value="Chờ chỉ huy">Chờ chỉ huy</option>
            <option value="Hoàn thành">Hoàn thành</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
          >
            <option value="">Mọi mức ưu tiên</option>
            <option value="urgent">Khẩn cấp</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>

          {isCommander && (
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
            >
              <option value="">Mọi cán bộ</option>
              {db.staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          {groups.length > 0 && (
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
            >
              <option value="">Mọi lĩnh vực</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0F3D2E] focus:outline-none ml-auto"
          >
            <option value="priority">Sắp xếp: Ưu tiên cao</option>
            <option value="due">Sắp xếp: Hạn gần nhất</option>
            <option value="progress">Sắp xếp: Tiến độ thấp → cao</option>
            <option value="newest">Sắp xếp: Mới giao nhất</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar (Commander + Table mode) */}
      {isCommander && selectedIds.length > 0 && viewMode === 'table' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0F3D2E]/30 bg-[#0F3D2E] px-4 py-3 text-white shadow-md">
          <div className="text-xs font-bold">
            Đã chọn <span className="tabular-nums">{selectedIds.length}</span> nhiệm vụ
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void bulkCompleteTasks(selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Duyệt hoàn thành
            </button>

            <select
              defaultValue=""
              onChange={(e) => {
                const p = e.target.value as TaskPriority;
                if (!p) return;
                void bulkSetPriority(selectedIds, p);
                e.target.value = '';
              }}
              className="rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none"
            >
              <option value="" className="text-slate-900">
                Đổi ưu tiên...
              </option>
              <option value="urgent" className="text-slate-900">
                Khẩn cấp
              </option>
              <option value="high" className="text-slate-900">
                Cao
              </option>
              <option value="medium" className="text-slate-900">
                Trung bình
              </option>
              <option value="low" className="text-slate-900">
                Thấp
              </option>
            </select>

            <button
              type="button"
              onClick={() => {
                bulkDeleteTasks(selectedIds);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-white/20"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Empty State / Task Views */}
      {!filteredTasks.length ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center">
          <p className="text-sm font-medium text-slate-500">
            {isCommander
              ? 'Không có nhiệm vụ nào khớp bộ lọc hiện tại.'
              : isOfficerVerified
              ? 'Hiện chưa có nhiệm vụ nào được giao cho bạn.'
              : 'Vui lòng chọn họ tên cán bộ và xác thực mật khẩu ở trên để xem nhiệm vụ.'}
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isCommander && (
                    <th className="w-10 px-4 py-3">
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          allSelected
                            ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                        aria-label="Chọn tất cả nhiệm vụ"
                      >
                        {allSelected && <Check className="h-3 w-3" />}
                      </button>
                    </th>
                  )}
                  <th className="px-4 py-3">Nhiệm vụ & Lĩnh vực</th>
                  <th className="px-4 py-3">Cán bộ thực hiện</th>
                  <th className="px-4 py-3">Ưu tiên</th>
                  <th className="px-4 py-3">Thời hạn</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Tiến độ</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTasks.map((t) => {
                  const sIds = taskStaffIds(t);
                  const staffNamesList = sIds.map(staffName);
                  const ownUpdates = (t.updates || []).filter(
                    (u) => isCommander || u.staffId === activeOfficerId
                  );
                  const checked = selectedIds.includes(t.id);
                  return (
                    <tr
                      key={t.id}
                      className={`transition-colors ${
                        checked ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      {isCommander && (
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleRowSelect(t.id)}
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              checked
                                ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                            aria-label={`Chọn nhiệm vụ ${t.title}`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </button>
                        </td>
                      )}
                      <td className="px-4 py-3.5 max-w-xs">
                        <button
                          type="button"
                          onClick={() => openTaskDetail(t.id)}
                          className="text-left font-bold text-slate-900 hover:text-[#0F3D2E] line-clamp-2"
                        >
                          {t.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span>{t.group || 'Chưa phân lĩnh vực'}</span>
                          <span>·</span>
                          <span>{ownUpdates.length} báo cáo</span>
                          {renderChecklistMini(t)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <AvatarGroup names={staffNamesList} />
                      </td>

                      <td className="px-4 py-3.5">
                        <PriorityBadge priority={t.priority} />
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{fmtDate(t.due)}</div>
                        <div className="mt-1">
                          <DeadlineBadge task={t} />
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <TaskStatusBadge task={t} />
                      </td>

                      <td className="px-4 py-3.5">{renderProgressCell(t)}</td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openTaskDetail(t.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            title="Xem chi tiết & chỉ đạo"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Chi tiết
                          </button>

                          {isCommander ? (
                            <>
                              {t.status !== 'Hoàn thành' && (
                                <button
                                  type="button"
                                  onClick={() => void completeTask(t.id)}
                                  className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                  title="Duyệt hoàn thành"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => duplicateTask(t.id)}
                                className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
                                title="Nhân bản nhiệm vụ"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openTaskForm(t)}
                                className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
                                title="Chỉnh sửa"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteTask(t.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Xóa nhiệm vụ"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openReportModal(t.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#14503C]"
                            >
                              <Send className="h-3 w-3" />
                              Báo cáo
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban View (supports Drag & Drop for Commander) */
        <div className="space-y-2">
          {isCommander && (
            <div className="text-[11px] text-slate-500 px-1">
              Mẹo: Chỉ huy có thể kéo thả thẻ nhiệm vụ giữa các cột để cập nhật trạng thái nhanh.
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {KANBAN_COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.status);
              const isDropTarget = dragOverStatus === col.status;
              return (
                <div
                  key={col.status}
                  onDragOver={(e) => {
                    if (!isCommander || !dragTaskId) return;
                    e.preventDefault();
                    setDragOverStatus(col.status);
                  }}
                  onDragLeave={() => {
                    if (dragOverStatus === col.status) setDragOverStatus(null);
                  }}
                  onDrop={(e) => {
                    if (!isCommander) return;
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData('text/plain') || dragTaskId;
                    setDragOverStatus(null);
                    setDragTaskId(null);
                    if (droppedId) void updateTaskStatus(droppedId, col.status);
                  }}
                  className={`flex flex-col rounded-2xl border border-t-4 ${col.accent} p-3 transition-colors ${
                    isDropTarget
                      ? 'border-[#0F3D2E] bg-emerald-50/70'
                      : 'border-slate-200 bg-slate-100/70'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-slate-800">{col.status}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums shadow-2xs">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colTasks.map((t) => {
                      const overall = computeTaskProgress(t);
                      const prog =
                        !isCommander && taskStaffIds(t).length > 1
                          ? officerTaskProgress(t, activeOfficerId)
                          : overall;
                      const staffNamesList = taskStaffIds(t).map(staffName);
                      return (
                        <div
                          key={t.id}
                          draggable={isCommander}
                          onDragStart={(e) => {
                            if (!isCommander) return;
                            setDragTaskId(t.id);
                            e.dataTransfer.setData('text/plain', t.id);
                          }}
                          onDragEnd={() => {
                            setDragTaskId(null);
                            setDragOverStatus(null);
                          }}
                          className={`rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-[#0F3D2E]/40 transition-colors space-y-2.5 ${
                            isCommander ? 'cursor-grab active:cursor-grabbing' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <PriorityBadge priority={t.priority} />
                            <DeadlineBadge task={t} />
                          </div>

                          <button
                            type="button"
                            onClick={() => openTaskDetail(t.id)}
                            className="block text-left text-xs font-bold text-slate-900 hover:text-[#0F3D2E] leading-snug"
                          >
                            {t.title}
                          </button>

                          <div className="flex items-center justify-between gap-2">
                            <AvatarGroup names={staffNamesList} max={3} />
                            {renderChecklistMini(t)}
                          </div>

                          <div>
                            <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
                              <span className="text-slate-400">Hạn {fmtDate(t.due)}</span>
                              <span className="font-bold text-slate-700">{prog}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-[#1D7A4B]"
                                style={{ width: `${prog}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <button
                              type="button"
                              onClick={() => openTaskDetail(t.id)}
                              className="text-[11px] font-semibold text-slate-600 hover:text-[#0F3D2E]"
                            >
                              Xem chi tiết
                            </button>
                            {isCommander ? (
                              <select
                                value={t.status}
                                onChange={(e) =>
                                  void updateTaskStatus(t.id, e.target.value as TaskStatus)
                                }
                                className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 focus:outline-none"
                                aria-label="Chuyển trạng thái"
                              >
                                <option value="Mới giao">Mới giao</option>
                                <option value="Đang thực hiện">Đang thực hiện</option>
                                <option value="Chờ chỉ huy">Chờ chỉ huy</option>
                                <option value="Hoàn thành">Hoàn thành</option>
                              </select>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openReportModal(t.id)}
                                className="rounded-lg bg-[#0F3D2E] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#14503C]"
                              >
                                Báo cáo
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {!colTasks.length && (
                      <div className="rounded-xl border border-dashed border-slate-300/70 py-8 text-center text-[11px] text-slate-400">
                        Trống
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
