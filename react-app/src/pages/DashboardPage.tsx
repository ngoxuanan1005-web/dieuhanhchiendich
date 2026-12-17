import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ClipboardList,
  Hourglass,
  Lock,
  Send,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fmtDate, fmtDateTime, isLate, localDateStr } from '../utils/format';
import { computeTaskProgress, officerTaskProgress, taskStaffIds } from '../utils/normalize';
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

    return { base, total, doing, waiting, done, late, fresh };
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            {isCommander
              ? 'Bảng điều hành Chỉ huy'
              : isOfficerVerified
              ? `Xin chào, ${staffName(activeOfficerId)}`
              : 'Không gian làm việc Cán bộ'}
          </h2>
          <p className="text-xs text-slate-500 capitalize">{todayLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentPage('tasks')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
        >
          Xem toàn bộ nhiệm vụ
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Officer Authentication Banner */}
      {!isCommander && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-2xs ${
            isOfficerVerified
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-amber-200 bg-amber-50/70'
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">
              {isCommander ? 'Tổng nhiệm vụ' : 'Được giao'}
            </span>
            <ClipboardList className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.total}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {stats.fresh} nhiệm vụ mới giao
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-sky-700">
            <span className="text-xs font-semibold">Đang thực hiện</span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.doing}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Đang cập nhật tiến độ</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-semibold">Chờ chỉ huy duyệt</span>
            <Hourglass className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.waiting}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Đã đạt 100% tiến độ</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-semibold">Hoàn thành</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {stats.done}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Tỷ lệ {stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-semibold">Quá hạn xử lý</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-700 tabular-nums">
            {stats.late}
          </div>
          <div className="mt-1 text-[11px] text-rose-600/80">Cần đôn đốc ngay</div>
        </div>
      </div>

      {/* Commander Charts */}
      {isCommander && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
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

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Nhịp độ báo cáo tiến độ (7 ngày gần nhất)
              </h3>
              <button
                type="button"
                onClick={() => setCurrentPage('analytics')}
                className="text-xs font-semibold text-[#0F3D2E] hover:underline"
              >
                Xem báo cáo chi tiết
              </button>
            </div>
            <DailyReportBarChart data={last7DaysChart} />
          </div>
        </div>
      )}

      {/* Priority Tasks & Activity / Directives */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {isCommander ? 'Nhiệm vụ cần quan tâm / đôn đốc' : 'Nhiệm vụ ưu tiên của bạn'}
            </h3>
            <span className="text-xs text-slate-400">{urgentTasks.length} mục</span>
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

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity className="h-4 w-4 text-[#0F3D2E]" />
              {isCommander ? 'Hoạt động gần đây' : 'Chỉ đạo mới từ Chỉ huy'}
            </h3>
          </div>

          {isCommander ? (
            !recentActivities.length ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                Chưa có nhật ký hoạt động nào.
              </div>
            ) : (
              <div className="space-y-3">
                {recentActivities.map((a) => (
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
            <div className="space-y-3">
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
  );
};
