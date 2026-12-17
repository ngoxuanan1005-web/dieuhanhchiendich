import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Filter,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskUpdate } from '../types/domain';
import { fmtDateTime, isSafeDataUrl } from '../utils/format';
import { AvatarBadge } from '../components/common/AvatarBadge';

interface ReportEntry {
  task: Task;
  update: TaskUpdate;
  staffId: string;
}

const QUICK_DIRECTIVES = [
  'Đã tiếp nhận, tiếp tục thực hiện đúng tiến độ',
  'Bổ sung số liệu và tài liệu minh chứng',
  'Đẩy nhanh tiến độ đảm bảo hoàn thành đúng hạn',
];

export const ReportsPage: React.FC = () => {
  const {
    db,
    isCommander,
    staffName,
    submitDirective,
    completeTask,
    openTaskDetail,
    openLightbox,
  } = useApp();

  const [groupMode, setGroupMode] = useState<'byStaff' | 'timeline'>('byStaff');
  const [staffFilter, setStaffFilter] = useState('');
  const [onlyPendingDirective, setOnlyPendingDirective] = useState(false);
  const [onlyObstacle, setOnlyObstacle] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let total = 0;
    let pending = 0;
    let obstacle = 0;
    db.tasks.forEach((t) => {
      (t.updates || []).forEach((u) => {
        total += 1;
        if (!u.directives?.length && !u.directive) pending += 1;
        if (u.obstacle.trim()) obstacle += 1;
      });
    });
    return { total, pending, obstacle };
  }, [db.tasks]);

  const entries = useMemo<ReportEntry[]>(() => {
    const list: ReportEntry[] = [];
    db.tasks.forEach((task) => {
      (task.updates || []).forEach((update) => {
        const sid = update.staffId || task.staffId || 'unknown';
        if (staffFilter && sid !== staffFilter) return;
        if (onlyPendingDirective && (update.directives?.length || update.directive)) return;
        if (onlyObstacle && !update.obstacle.trim()) return;
        list.push({ task, update, staffId: sid });
      });
    });
    return list.sort((a, b) => b.update.date.localeCompare(a.update.date));
  }, [db.tasks, staffFilter, onlyPendingDirective, onlyObstacle]);

  const groupedByStaff = useMemo(() => {
    const map = new Map<string, ReportEntry[]>();
    entries.forEach((e) => {
      const arr = map.get(e.staffId) || [];
      arr.push(e);
      map.set(e.staffId, arr);
    });
    return Array.from(map.entries()).sort((a, b) =>
      staffName(a[0]).localeCompare(staffName(b[0]), 'vi')
    );
  }, [entries, staffName]);

  if (!isCommander) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center text-sm text-slate-500">
        Vui lòng chuyển sang chế độ <b>Chỉ huy</b> để xem toàn bộ báo cáo và ghi ý kiến chỉ đạo.
      </div>
    );
  }

  const triggerDownload = (dataUrl: string, name: string) => {
    if (!isSafeDataUrl(dataUrl)) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = name || 'tep-dinh-kem';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSendDirective = async (taskId: string, updateId: string) => {
    const val = drafts[updateId] || '';
    if (!val.trim()) return;
    setSendingId(updateId);
    try {
      const ok = await submitDirective(taskId, updateId, val);
      if (ok) {
        setDrafts((prev) => ({ ...prev, [updateId]: '' }));
      }
    } finally {
      setSendingId(null);
    }
  };

  const renderEntryCard = ({ task, update }: ReportEntry) => {
    const reporterName = staffName(update.staffId || task.staffId);
    return (
      <div
        key={`${task.id}_${update.id}`}
        className="surface-card rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <AvatarBadge name={reporterName} size="md" className="mt-0.5" />
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => openTaskDetail(task.id)}
                className="text-left text-sm font-bold text-slate-900 hover:text-[#0F3D2E]"
              >
                {task.title}
              </button>
              <div className="mt-0.5 text-xs text-slate-500">
                Người báo cáo: <b className="text-slate-700">{reporterName}</b>
                {' · '}
                {fmtDateTime(update.date)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700 tabular-nums">
              {update.progress}%
            </span>
            {task.status !== 'Hoàn thành' && (
              <button
                type="button"
                onClick={() => void completeTask(task.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3 w-3" />
                Duyệt hoàn thành
              </button>
            )}
          </div>
        </div>

        {update.content && (
          <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
            {update.content}
          </p>
        )}

        {update.obstacle && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            <b>Khó khăn, vướng mắc:</b> {update.obstacle}
          </div>
        )}

        {update.attachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {update.attachments.map((f, idx) =>
              f.type.startsWith('image/') && isSafeDataUrl(f.data) ? (
                <div key={f.name + idx} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openLightbox(f.data, f.name)}
                    className="overflow-hidden rounded-lg border border-slate-200 hover:opacity-90"
                    title="Phóng to hình ảnh"
                  >
                    <img src={f.data} alt={f.name} className="h-14 w-16 object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerDownload(f.data, f.name)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="inline h-3 w-3 mr-1" />
                    Tải
                  </button>
                </div>
              ) : (
                <button
                  key={f.name + idx}
                  type="button"
                  onClick={() => triggerDownload(f.data, f.name)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  {f.name}
                </button>
              )
            )}
          </div>
        )}

        {update.directive && (
          <div className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
            <b>Chỉ đạo:</b> {update.directive}
          </div>
        )}

        {update.directives.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-2.5 pl-3 border-l-2 border-l-sky-300">
            {update.directives.map((d) => (
              <div
                key={d.id}
                className="rounded-lg border border-sky-200/70 bg-sky-50/70 px-3 py-2 text-xs"
              >
                <div className="font-semibold text-sky-950">{d.content}</div>
                <div className="mt-0.5 text-[11px] text-sky-700">
                  {d.by || 'Chỉ huy'} · {fmtDateTime(d.date)}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="border-t border-slate-100 pt-2.5 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_DIRECTIVES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() =>
                  setDrafts((prev) => ({
                    ...prev,
                    [update.id]: tpl,
                  }))
                }
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#0F3D2E]/40 hover:bg-emerald-50/50 hover:text-[#0F3D2E] transition-colors"
              >
                + {tpl}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={drafts[update.id] || ''}
              onChange={(e) =>
                setDrafts((prev) => ({ ...prev, [update.id]: e.target.value }))
              }
              placeholder="Nhập ý kiến chỉ đạo tiếp theo, yêu cầu bổ sung hoặc thời hạn..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
            />
            <button
              type="button"
              disabled={sendingId === update.id}
              onClick={() => void handleSendDirective(task.id, update.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C] disabled:opacity-60 sm:self-end"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi chỉ đạo
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => {
            setOnlyPendingDirective(false);
            setOnlyObstacle(false);
          }}
          className="surface-card-interactive rounded-2xl p-4 text-left"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Tổng lượt báo cáo</span>
            <FileText className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOnlyPendingDirective((v) => !v)}
          className={`surface-card-interactive rounded-2xl p-4 text-left ${
            onlyPendingDirective ? 'ring-2 ring-amber-400' : ''
          }`}
        >
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-semibold">Chờ ý kiến chỉ đạo</span>
            <MessageSquarePlus className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700 tabular-nums">
            {summary.pending}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOnlyObstacle((v) => !v)}
          className={`surface-card-interactive rounded-2xl p-4 text-left ${
            onlyObstacle ? 'ring-2 ring-rose-400' : ''
          }`}
        >
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-semibold">Có khó khăn / vướng mắc</span>
            <AlertCircle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-700 tabular-nums">
            {summary.obstacle}
          </div>
        </button>
      </div>

      {/* Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
          >
            <option value="">Tất cả cán bộ</option>
            {db.staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyPendingDirective((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              onlyPendingDirective
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Chưa có chỉ đạo
          </button>

          <button
            type="button"
            onClick={() => setOnlyObstacle((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              onlyObstacle
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Có khó khăn / vướng mắc
          </button>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setGroupMode('byStaff')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              groupMode === 'byStaff'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Theo cán bộ
          </button>
          <button
            type="button"
            onClick={() => setGroupMode('timeline')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              groupMode === 'timeline'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Dòng thời gian
          </button>
        </div>
      </div>

      {!entries.length ? (
        <div className="surface-card rounded-2xl border-dashed py-14 text-center text-sm text-slate-400">
          Không có báo cáo nào phù hợp với bộ lọc.
        </div>
      ) : groupMode === 'timeline' ? (
        <div className="space-y-3">{entries.map(renderEntryCard)}</div>
      ) : (
        <div className="space-y-5">
          {groupedByStaff.map(([sid, items]) => (
            <div
              key={sid}
              className="rounded-2xl border border-slate-200 bg-slate-100/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <AvatarBadge name={staffName(sid)} size="sm" />
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#0F3D2E]">
                    Báo cáo của: {staffName(sid)}
                  </h3>
                </div>
                <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums">
                  {items.length} lượt
                </span>
              </div>
              <div className="space-y-3">{items.map(renderEntryCard)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
