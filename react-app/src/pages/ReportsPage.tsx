import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Filter,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskUpdate } from '../types/domain';
import { fmtDateTime, isSafeDataUrl } from '../utils/format';

interface ReportEntry {
  task: Task;
  update: TaskUpdate;
  staffId: string;
}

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
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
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

  const renderEntryCard = ({ task, update }: ReportEntry) => (
    <div
      key={`${task.id}_${update.id}`}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <button
            type="button"
            onClick={() => openTaskDetail(task.id)}
            className="text-left text-sm font-bold text-slate-900 hover:text-[#0F3D2E]"
          >
            {task.title}
          </button>
          <div className="mt-0.5 text-xs text-slate-500">
            Người báo cáo: <b className="text-slate-700">{staffName(update.staffId || task.staffId)}</b>
            {' · '}
            {fmtDateTime(update.date)}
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
                  className="overflow-hidden rounded-lg border border-slate-200"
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
        <div className="space-y-2 border-t border-slate-100 pt-2.5">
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

      <div className="border-t border-slate-100 pt-2.5">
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

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-sm text-slate-400">
          Không có báo cáo nào phù hợp với bộ lọc.
        </div>
      ) : groupMode === 'timeline' ? (
        <div className="space-y-3">{entries.map(renderEntryCard)}</div>
      ) : (
        <div className="space-y-5">
          {groupedByStaff.map(([sid, items]) => (
            <div
              key={sid}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#0F3D2E]">
                  Báo cáo của: {staffName(sid)}
                </h3>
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
