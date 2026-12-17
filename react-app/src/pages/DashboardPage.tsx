import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Hourglass,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fmtDate, fmtDateTime, isLate, localDateStr } from '../utils/format';
import { computeTaskProgress, officerTaskProgress, taskStaffIds } from '../utils/normalize';
import { AvatarBadge } from '../components/common/AvatarBadge';
import {
  DailyReportBarChart,
  TaskStatusDonutChart,
  type DailyChartPoint,
} from '../components/common/Charts';
import { DeadlineBadge, PriorityBadge, TaskStatusBadge } from '../components/common/StatusBadge';

export const DashboardPage: React.FC = () => {
  const {
    db,
    isCommander,
    isOfficerVerified,
    activeOfficerId,
    selectedOfficerId,
    staffName,
    setCurrentPage,
    navigateToTasks,
    openTaskForm,
    openTaskDetail,
    openReportModal,
    openOfficerAuthModal,
  } = useApp();

  const stats = useMemo(() => {
    const base = isCommander
      ? db.tasks
      : activeOfficerId
      ? db.tasks.filter((t) => taskStaffIds(t).includes(activeOfficerId))
      : [];

    const total = base.length;
    const doing = base.filter((t) => t.status === 'Đang thực hiện').length;
    const waiting = base.filter((t) => t.status === 'Chờ chỉ huy').length;
    const done = base.filter((t) => t.status === 'Hoàn thành').length;
    const late = base.filter((t) => isLate(t)).length;
    const fresh = base.filter((t) => t.status === 'Mới giao').length;
    const completionRate = total ? Math.round((done / total) * 100) : 0;

    return { base, total, doing, waiting, done, late, fresh, completionRate };
  }, [db.tasks, isCommander, activeOfficerId]);

  const urgentTasks = useMemo(() => {
    return [...stats.base]
      .filter((t) => t.status !== 'Hoàn thành')
      .sort((a, b) => {
        const aLate = isLate(a) ? 0 : 1;
        const bLate = isLate(b) ? 0 : 1;
        if (aLate !== bLate) return aLate - bLate;
        const aWait = a.status === 'Chờ chỉ huy' ? 0 : 1;
        const bWait = b.status === 'Chờ chỉ huy' ? 0 : 1;
        if (aWait !== bWait) return aWait - bWait;
        return (a.due || '9999').localeCompare(b.due || '9999');
      })
      .slice(0, 6);
  }, [stats.base]);

  const last7DaysChart = useMemo<DailyChartPoint[]>(() => {
    const dayMap = new Map<string, { count: number; sumProg: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      dayMap.set(localDateStr(d), { count: 0, sumProg: 0 });
    }
    db.tasks.forEach((t) =>
      (t.updates || []).forEach((u) => {
        const key = localDateStr(u.date);
        const bucket = dayMap.get(key);
        if (bucket) {
          bucket.count += 1;
          bucket.sumProg += Number(u.progress) || 0;
        }
      })
    );
    return Array.from(dayMap.entries()).map(([dateKey, v]) => ({
      dateKey,
      label: dateKey.slice(8, 10) + '/' + dateKey.slice(5, 7),
      count: v.count,
      avgProgress: v.count ? Math.round(v.sumProg / v.count) : 0,
    }));
  }, [db.tasks]);

  const teamWorkload = useMemo(() => {
    if (!isCommander) return [];
    return db.staff
      .filter((s) => s.active)
      .map((s) => {
        const assigned = db.tasks.filter((t) => taskStaffIds(t).includes(s.id));
        const activeCount = assigned.filter((t) => t.status !== 'Hoàn thành').length;
        const lateCount = assigned.filter((t) => isLate(t)).length;
        const avg = assigned.length
          ? Math.round(
              assigned.reduce((acc, t) => acc + officerTaskProgress(t, s.id), 0) /
                assigned.length
            )
          : 0;
        return { staff: s, total: assigned.length, activeCount, lateCount, avg };
      })
      .sort((a, b) => b.activeCount - a.activeCount || b.total - a.total)
      .slice(0, 5);
  }, [db.staff, db.tasks, isCommander]);

  const recentDirectives = useMemo(() => {
    if (!activeOfficerId) return [];
    const list: Array<{
      taskId: string;
      taskTitle: string;
      content: string;
      by: string;
      date: string;
    }> = [];
    stats.base.forEach((t) =>
      (t.updates || []).forEach((u) => {
        if (u.staffId !== activeOfficerId) return;
        (u.directives || []).forEach((d) => {
          list.push({
            taskId: t.id,
            taskTitle: t.title,
            content: d.content,
            by: d.by || 'Chỉ huy',
            date: d.date,
          });
        });
      })
    );
    return list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  }, [activeOfficerId, stats.base]);

  const recentActivities = useMemo(
    () => [...db.activity].slice(-7).reverse(),
    [db.activity]
  );

  const todayLabel = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const kpiPct = (n: number) => (stats.total ? Math.round((n / stats.total) * 100) : 0);

  return (
    <div className="space-y-6">
      {/* Executive Command Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B2E23] via-[#0F3D2E] to-[#14503C] p-6 text-white shadow-md">
        <div
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-0.5 text-[11px] font-semibold text-amber-200 capitalize">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              {todayLabel}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {isCommander
                ? 'Trung tâm Chỉ huy & Điều hành Công việc'
                : isOfficerVerified
                ? `Xin chào, ${staffName(activeOfficerId)}`
                : 'Không gian Tác nghiệp Cán bộ'}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-2xl">
              {isCommander
                ? `Đang theo dõi ${stats.total} nhiệm vụ (${stats.waiting} chờ duyệt, ${stats.late} quá hạn) trên toàn đơn vị.`
                : isOfficerVerified
                ? `Bạn hiện có ${stats.total} nhiệm vụ được giao (${stats.doing} đang thực hiện, ${stats.late} quá hạn).`
                : 'Vui lòng chọn họ tên và xác thực mật khẩu cá nhân để theo dõi công việc và gửi báo cáo tiến độ.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-xs">
              <div>
                <div className="text-[11px] font-medium text-emerald-100/80">
                  Tỷ lệ hoàn thành
                </div>
                <div className="text-2xl font-extrabold text-amber-300 tabular-nums">
                  {stats.completionRate}%
                </div>
              </div>
              <div className="h-10 w-px bg-white/15" />
              <div>
                <div className="text-[11px] font-medium text-emerald-100/80">Xong / Tổng</div>
                <div className="text-sm font-bold text-white tabular-nums">
                  {stats.done} / {stats.total}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isCommander && (
                <button
                  type="button"
                  onClick={() => openTaskForm(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  Giao nhiệm vụ
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateToTasks()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
              >
                Danh sách việc
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Officer Authentication Banner */}
      {!isCommander && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-2xs ${
            isOfficerVerified
              ? 'border-emerald-200 bg-emerald-50/75'
              : 'border-amber-200 bg-amber-50/75'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                isOfficerVerified
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              {isOfficerVerified ? (
                <UserCheck className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">
                {isOfficerVerified
                  ? `Đang đăng nhập: ${staffName(activeOfficerId)}`
                  : selectedOfficerId
                  ? `Đã chọn ${staffName(selectedOfficerId)} – Chờ nhập mật khẩu`
                  : 'Chưa xác thực tài khoản cán bộ'}
              </div>
              <div className="text-xs text-slate-600">
                {isOfficerVerified
                  ? 'Bạn có thể xem nhiệm vụ được phân công và gửi báo cáo tiến độ.'
                  : 'Chọn họ tên của bạn và xác thực mật khẩu cá nhân để xem công việc.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (selectedOfficerId && !isOfficerVerified) {
                openOfficerAuthModal(selectedOfficerId);
              } else {
                setCurrentPage('tasks');
              }
            }}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
          >
            {isOfficerVerified
              ? 'Quản lý nhiệm vụ'
              : selectedOfficerId
              ? 'Nhập mật khẩu mở khóa'
              : 'Chọn cán bộ / Đăng nhập'}
          </button>
        </div>
      )}

      {/* Interactive Drill-down KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => navigateToTasks({})}
          className="surface-card-interactive rounded-2xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              {isCommander ? 'Tổng nhiệm vụ' : 'Được giao'}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <ClipboardList className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.total}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>{stats.fresh} mới giao</span>
            <span className="font-semibold text-[#0F3D2E]">Xem tất cả →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateToTasks({ status: 'Đang thực hiện' })}
          className="surface-card-interactive rounded-2xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-700">Đang thực hiện</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.doing}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-sky-500"
              style={{ width: `${kpiPct(stats.doing)}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateToTasks({ status: 'Chờ chỉ huy' })}
          className="surface-card-interactive rounded-2xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">Chờ chỉ huy duyệt</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Hourglass className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.waiting}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-amber-500"
              style={{ width: `${kpiPct(stats.waiting)}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateToTasks({ status: 'Hoàn thành' })}
          className="surface-card-interactive rounded-2xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700">Hoàn thành</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.done}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-600"
              style={{ width: `${kpiPct(stats.done)}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateToTasks({ onlyLate: true })}
          className="col-span-2 lg:col-span-1 surface-card-interactive rounded-2xl border-rose-200/80 bg-rose-50/35 p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">Quá hạn xử lý</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-700 tabular-nums">
            {stats.late}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-rose-600/90 font-semibold">
            <span>Cần đôn đốc ngay</span>
            <span>Lọc →</span>
          </div>
        </button>
      </div>

      {/* Commander Charts */}
      {isCommander && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 surface-card rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Phân bổ trạng thái nhiệm vụ</h3>
              <span className="text-xs text-slate-400">Thời gian thực</span>
            </div>
            <TaskStatusDonutChart
              slices={[
                { label: 'Mới giao', value: stats.fresh, color: '#94a3b8' },
                { label: 'Đang thực hiện', value: stats.doing, color: '#0284c7' },
                { label: 'Chờ chỉ huy', value: stats.waiting, color: '#d97706' },
                { label: 'Hoàn thành', value: stats.done, color: '#16a34a' },
              ]}
            />
          </div>

          <div className="lg:col-span-7 surface-card rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Nhịp độ báo cáo tiến độ (7 ngày gần nhất)
              </h3>
              <button
                type="button"
                onClick={() => setCurrentPage('analytics')}
                className="text-xs font-semibold text-[#0F3D2E] hover:underline"
              >
                Xem thống kê chi tiết
              </button>
            </div>
            <DailyReportBarChart data={last7DaysChart} />
          </div>
        </div>
      )}

      {/* Priority Tasks + Team Workload / Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {isCommander ? 'Nhiệm vụ cần quan tâm / đôn đốc' : 'Nhiệm vụ ưu tiên của bạn'}
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">
              {urgentTasks.length} mục
            </span>
          </div>

          {!urgentTasks.length ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
              {isCommander || isOfficerVerified
                ? 'Không có nhiệm vụ tồn đọng cần xử lý.'
                : 'Đăng nhập tài khoản cán bộ để xem danh sách nhiệm vụ ưu tiên.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {urgentTasks.map((t) => {
                const prog = isCommander
                  ? computeTaskProgress(t)
                  : officerTaskProgress(t, activeOfficerId);
                return (
                  <div
                    key={t.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => openTaskDetail(t.id)}
                      className="min-w-0 flex-1 text-left group"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#0F3D2E]">
                          {t.title}
                        </span>
                        <PriorityBadge priority={t.priority} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {taskStaffIds(t).map(staffName).join(', ')}
                        </span>
                        <span>·</span>
                        <span>Hạn {fmtDate(t.due)}</span>
                        <DeadlineBadge task={t} />
                      </div>
                    </button>

                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <TaskStatusBadge task={t} />
                      <span className="w-10 text-right text-xs font-bold text-slate-700 tabular-nums">
                        {prog}%
                      </span>
                      {!isCommander && isOfficerVerified && (
                        <button
                          type="button"
                          onClick={() => openReportModal(t.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14503C]"
                        >
                          <Send className="h-3 w-3" />
                          Báo cáo
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          {isCommander && (
            <div className="surface-card rounded-2xl p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Users className="h-4 w-4 text-[#0F3D2E]" />
                  Tải công việc đội ngũ
                </h3>
                <button
                  type="button"
                  onClick={() => setCurrentPage('staff')}
                  className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                >
                  Tất cả cán bộ
                </button>
              </div>

              {!teamWorkload.length ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Chưa có dữ liệu phân công cán bộ.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {teamWorkload.map((row) => (
                    <button
                      key={row.staff.id}
                      type="button"
                      onClick={() => navigateToTasks({ staffId: row.staff.id })}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left hover:border-slate-200 hover:bg-slate-100/70 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarBadge name={row.staff.name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-800">
                            {row.staff.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.activeCount} đang xử lý
                            {row.lateCount > 0 && (
                              <span className="ml-1.5 font-semibold text-rose-600">
                                · {row.lateCount} quá hạn
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-24 flex-shrink-0">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-[#1D7A4B]"
                            style={{ width: `${row.avg}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-[11px] font-bold text-slate-700 tabular-nums">
                          {row.avg}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="surface-card rounded-2xl p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Activity className="h-4 w-4 text-[#0F3D2E]" />
                {isCommander ? 'Hoạt động gần đây' : 'Chỉ đạo mới từ Chỉ huy'}
              </h3>
            </div>

            {isCommander ? (
              !recentActivities.length ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Chưa có nhật ký hoạt động nào.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recentActivities.slice(0, 5).map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                    >
                      <div className="text-xs font-medium text-slate-800">{a.text}</div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {fmtDateTime(a.date)}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : !recentDirectives.length ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                {isOfficerVerified
                  ? 'Chưa có ý kiến chỉ đạo mới nào dành cho báo cáo của bạn.'
                  : 'Đăng nhập để xem ý kiến chỉ đạo mới nhất.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentDirectives.map((d, idx) => (
                  <button
                    key={d.taskId + idx}
                    type="button"
                    onClick={() => openTaskDetail(d.taskId)}
                    className="w-full text-left rounded-xl border border-sky-200/70 bg-sky-50/60 px-3.5 py-2.5 hover:bg-sky-50 transition-colors"
                  >
                    <div className="text-[11px] font-bold text-sky-900 truncate">
                      {d.taskTitle}
                    </div>
                    <div className="mt-1 text-xs text-slate-800 line-clamp-2">
                      {d.content}
                    </div>
                    <div className="mt-1 text-[11px] text-sky-700">
                      {d.by} · {fmtDateTime(d.date)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
