import React, { useMemo, useState } from 'react';
import { Award, Calendar, Download, History, Printer, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportDailyStatsCsv, type ReportRow } from '../utils/export';
import { fmtDate, fmtDateTime, isLate, localDateStr } from '../utils/format';
import { officerTaskProgress, taskStaffIds } from '../utils/normalize';
import { DailyReportBarChart, type DailyChartPoint } from '../components/common/Charts';

export const AnalyticsPage: React.FC = () => {
  const { db, staffName, pushToast } = useApp();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [auditQuery, setAuditQuery] = useState('');

  const allReportRows = useMemo<ReportRow[]>(() => {
    const rows: ReportRow[] = [];
    db.tasks.forEach((task) => {
      (task.updates || []).forEach((update) => {
        const date = new Date(update.date);
        if (!Number.isNaN(date.getTime())) {
          rows.push({ task, update, date });
        }
      });
    });
    return rows;
  }, [db.tasks]);

  const filteredRows = useMemo(() => {
    return allReportRows.filter((r) => {
      const d = localDateStr(r.date);
      return (!fromDate || d >= fromDate) && (!toDate || d <= toDate);
    });
  }, [allReportRows, fromDate, toDate]);

  const dailyGroups = useMemo(() => {
    const map = new Map<string, ReportRow[]>();
    filteredRows.forEach((r) => {
      const d = localDateStr(r.date);
      const arr = map.get(d) || [];
      arr.push(r);
      map.set(d, arr);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredRows]);

  const chartPoints = useMemo<DailyChartPoint[]>(() => {
    return [...dailyGroups]
      .reverse()
      .slice(-14)
      .map(([dateKey, rows]) => ({
        dateKey,
        label: dateKey.slice(8, 10) + '/' + dateKey.slice(5, 7),
        count: rows.length,
        avgProgress: Math.round(
          rows.reduce((n, r) => n + (Number(r.update.progress) || 0), 0) / rows.length
        ),
      }));
  }, [dailyGroups]);

  const summary = useMemo(() => {
    const total = filteredRows.length;
    const people = new Set(
      filteredRows.map((r) => r.update.staffId || r.task.staffId)
    ).size;
    const avg = total
      ? Math.round(
          filteredRows.reduce((a, r) => a + (Number(r.update.progress) || 0), 0) / total
        )
      : 0;
    return { total, days: dailyGroups.length, people, avg };
  }, [filteredRows, dailyGroups]);

  const staffPerformance = useMemo(() => {
    return db.staff
      .filter((s) => s.active)
      .map((s) => {
        const assigned = db.tasks.filter((t) => taskStaffIds(t).includes(s.id));
        const done = assigned.filter((t) => t.status === 'Hoàn thành').length;
        const late = assigned.filter((t) => isLate(t)).length;
        const reportsCount = filteredRows.filter(
          (r) => (r.update.staffId || r.task.staffId) === s.id
        ).length;
        const avgTaskProg = assigned.length
          ? Math.round(
              assigned.reduce((acc, t) => acc + officerTaskProgress(t, s.id), 0) /
                assigned.length
            )
          : 0;
        const doneRate = assigned.length ? Math.round((done / assigned.length) * 100) : 0;
        return {
          staff: s,
          total: assigned.length,
          done,
          late,
          reportsCount,
          avgTaskProg,
          doneRate,
        };
      })
      .sort((a, b) => b.doneRate - a.doneRate || b.reportsCount - a.reportsCount);
  }, [db.staff, db.tasks, filteredRows]);

  const applyPreset = (days: number | 'month' | 'all') => {
    if (days === 'all') {
      setFromDate('');
      setToDate('');
      return;
    }
    const today = localDateStr();
    if (days === 'month') {
      const now = new Date();
      setFromDate(localDateStr(new Date(now.getFullYear(), now.getMonth(), 1)));
      setToDate(today);
      return;
    }
    setFromDate(localDateStr(new Date(Date.now() - (days - 1) * 86400000)));
    setToDate(today);
  };

  const handleExportCsv = () => {
    exportDailyStatsCsv(filteredRows, staffName);
    pushToast('Đã xuất tệp thống kê Excel/CSV', 'success');
  };

  const filteredAuditLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return [...db.activity]
      .reverse()
      .filter((a) => !q || a.text.toLowerCase().includes(q));
  }, [db.activity, auditQuery]);

  return (
    <div className="space-y-6">
      {/* Print header (only visible when printing) */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <div className="text-xs font-bold uppercase">CÔNG AN XÃ CỬU AN</div>
        <h1 className="text-lg font-extrabold uppercase mt-1">
          BÁO CÁO THỐNG KÊ TIẾN ĐỘ & HIỆU SUẤT CÔNG VIỆC
        </h1>
        <div className="text-xs text-slate-600 mt-1">
          Khoảng thời gian: {fromDate ? fmtDate(fromDate) : 'Từ đầu'} –{' '}
          {toDate ? fmtDate(toDate) : 'Hiện tại'} · Ngày xuất: {fmtDate(localDateStr())}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Thống kê báo cáo tiến độ theo ngày
            </h2>
            <p className="text-xs text-slate-500">
              Tính theo giờ địa phương Việt Nam (UTC+7), không tính ý kiến chỉ đạo của chỉ huy.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              In báo cáo (A4)
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất Excel / CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Từ ngày
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Đến ngày
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset(7)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              7 ngày
            </button>
            <button
              type="button"
              onClick={() => applyPreset(30)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              30 ngày
            </button>
            <button
              type="button"
              onClick={() => applyPreset('month')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Tháng này
            </button>
            <button
              type="button"
              onClick={() => applyPreset('all')}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Toàn bộ
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Tổng lượt báo cáo</div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Số ngày có báo cáo</div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.days}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Cán bộ đã báo cáo</div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.people}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Tiến độ TB ghi nhận</div>
          <div className="mt-2 text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
            {summary.avg}%
          </div>
        </div>
      </div>

      {/* Chart + Daily Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Calendar className="h-4 w-4 text-[#0F3D2E]" />
            Biểu đồ báo cáo theo ngày (tối đa 14 ngày gần nhất)
          </h3>
          <DailyReportBarChart data={chartPoints} height={220} />
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Chi tiết theo từng ngày</h3>
          {!dailyGroups.length ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-xs text-slate-400">
              Không có báo cáo trong khoảng thời gian đã chọn.
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                    <th className="px-3 py-2">Ngày</th>
                    <th className="px-3 py-2">Lượt</th>
                    <th className="px-3 py-2">Cán bộ báo cáo</th>
                    <th className="px-3 py-2 text-right">TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyGroups.map(([d, rows]) => {
                    const names = Array.from(
                      new Set(rows.map((r) => staffName(r.update.staffId || r.task.staffId)))
                    );
                    const avg = Math.round(
                      rows.reduce((n, r) => n + (Number(r.update.progress) || 0), 0) /
                        rows.length
                    );
                    return (
                      <tr key={d}>
                        <td className="px-3 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                          {fmtDate(d)}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">{rows.length}</td>
                        <td className="px-3 py-2.5 text-slate-600">{names.join(', ')}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                          {avg}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Staff Leaderboard */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Award className="h-4 w-4 text-[#0F3D2E]" />
          Bảng tổng hợp hiệu suất cán bộ
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Cán bộ</th>
                <th className="px-4 py-3">Tổ / Lĩnh vực</th>
                <th className="px-4 py-3 text-right">Được giao</th>
                <th className="px-4 py-3 text-right">Hoàn thành</th>
                <th className="px-4 py-3 text-right">Quá hạn</th>
                <th className="px-4 py-3 text-right">Lượt báo cáo (lọc)</th>
                <th className="px-4 py-3 text-right">Tiến độ TB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffPerformance.map((row) => (
                <tr key={row.staff.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{row.staff.name}</td>
                  <td className="px-4 py-3 text-slate-500">{row.staff.group || '–'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.total}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                    {row.done} ({row.doneRate}%)
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-600 tabular-nums">
                    {row.late}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.reportsCount}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-800 tabular-nums">
                    {row.avgTaskProg}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {/* Audit Log */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <History className="h-4 w-4 text-[#0F3D2E]" />
            Nhật ký kiểm toán hoạt động ({filteredAuditLogs.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Lọc lịch sử thao tác..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {!filteredAuditLogs.length ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
            Không có nhật ký nào khớp từ khóa.
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-100">
            {filteredAuditLogs.map((a) => (
              <div
                key={a.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-2.5 text-xs"
              >
                <span className="font-medium text-slate-800">{a.text}</span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  {fmtDateTime(a.date)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
