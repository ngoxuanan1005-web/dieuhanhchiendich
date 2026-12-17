import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ListChecks,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fmtDate, fmtDateTime, isSafeDataUrl } from '../../utils/format';
import { computeTaskProgress, officerTaskProgress, taskStaffIds } from '../../utils/normalize';
import { SlideOverDrawer } from '../common/Modal';
import { DeadlineBadge, PriorityBadge, TaskStatusBadge } from '../common/StatusBadge';
import { AvatarBadge } from '../common/AvatarBadge';

export const TaskDetailDrawer: React.FC = () => {
  const {
    db,
    detailTaskId,
    closeTaskDetail,
    isCommander,
    activeOfficerId,
    isOfficerVerified,
    staffName,
    openTaskForm,
    duplicateTask,
    toggleTaskChecklistItem,
    addTaskChecklistItem,
    removeTaskChecklistItem,
    deleteTask,
    completeTask,
    reopenTask,
    openReportModal,
    submitDirective,
    openLightbox,
  } = useApp();

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [newCheckText, setNewCheckText] = useState('');

  const task = db.tasks.find((t) => t.id === detailTaskId) || null;
  if (!task) return null;

  const staffIds = taskStaffIds(task);
  const overall = computeTaskProgress(task);
  const updates = [...(task.updates || [])]
    .filter((u) => isCommander || u.staffId === activeOfficerId)
    .sort((a, b) => b.date.localeCompare(a.date));

  const canOfficerReport =
    !isCommander && isOfficerVerified && staffIds.includes(activeOfficerId);

  const triggerDownload = (dataUrl: string, name: string) => {
    if (!isSafeDataUrl(dataUrl)) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = name || 'tep-dinh-kem';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSendDirective = async (updateId: string) => {
    const val = drafts[updateId] || '';
    if (!val.trim()) return;
    setSendingId(updateId);
    try {
      const ok = await submitDirective(task.id, updateId, val);
      if (ok) {
        setDrafts((prev) => ({ ...prev, [updateId]: '' }));
      }
    } finally {
      setSendingId(null);
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(detailTaskId)}
      onClose={closeTaskDetail}
      title={task.title}
      subtitle={`${task.group || 'Chưa xác định lĩnh vực'} · Giao ngày ${fmtDate(task.start)}`}
      headerExtra={
        <div className="flex flex-wrap items-center gap-2">
          <TaskStatusBadge task={task} />
          <PriorityBadge priority={task.priority} />
          <DeadlineBadge task={task} />
        </div>
      }
    >
      <div className="space-y-6">
        {/* Action bar */}
        <div className="flex flex-wrap items-center gap-2">
          {isCommander ? (
            <>
              <button
                type="button"
                onClick={() => openTaskForm(task)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Sửa
              </button>
              <button
                type="button"
                onClick={() => duplicateTask(task.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                Nhân bản
              </button>
              {task.status !== 'Hoàn thành' ? (
                <button
                  type="button"
                  onClick={() => void completeTask(task.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Duyệt hoàn thành
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void reopenTask(task.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Mở lại nhiệm vụ
                </button>
              )}
              <button
                type="button"
                onClick={() => deleteTask(task.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 ml-auto"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Xóa
              </button>
            </>
          ) : canOfficerReport ? (
            <button
              type="button"
              onClick={() => openReportModal(task.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi báo cáo tiến độ
            </button>
          ) : null}
        </div>

        {/* Description & Meta */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">Ngày giao:</span>{' '}
              <b className="text-slate-800">{fmtDate(task.start)}</b>
            </div>
            <div>
              <span className="text-slate-500">Thời hạn:</span>{' '}
              <b className="text-slate-800">{fmtDate(task.due)}</b>
            </div>
          </div>

          {task.desc && (
            <div className="border-t border-slate-200 pt-2.5 text-xs leading-relaxed text-slate-700">
              <div className="mb-1 font-semibold text-slate-900">Yêu cầu / nội dung chỉ đạo:</div>
              <p className="whitespace-pre-wrap">{task.desc}</p>
            </div>
          )}

          <div className="border-t border-slate-200 pt-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Tiến độ tổng thể</span>
              <span className="font-bold text-[#0F3D2E] tabular-nums">{overall}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#1D7A4B] transition-all"
                style={{ width: `${overall}%` }}
              />
            </div>
          </div>
        </div>

        {/* Per-officer progress */}
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            Tiến độ theo từng cán bộ ({staffIds.length})
          </h4>
          <div className="space-y-2">
            {staffIds.map((sid) => {
              const p = officerTaskProgress(task, sid);
              const name = staffName(sid);
              return (
                <div
                  key={sid}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarBadge name={name} size="sm" />
                    <span className="text-xs font-semibold text-slate-800 truncate">
                      {name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 w-40 flex-shrink-0">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${p}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-xs font-bold text-slate-700 tabular-nums">
                      {p}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Checklist đầu việc con */}
        {(task.checklist?.length > 0 || isCommander) && (
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <ListChecks className="h-3.5 w-3.5" />
                Checklist đầu việc (
                {(task.checklist || []).filter((c) => c.done).length}/
                {(task.checklist || []).length})
              </h4>
            </div>

            <div className="space-y-1.5">
              {(task.checklist || []).map((c) => {
                const canToggle =
                  isCommander || (isOfficerVerified && staffIds.includes(activeOfficerId));
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2"
                  >
                    <button
                      type="button"
                      disabled={!canToggle}
                      onClick={() => void toggleTaskChecklistItem(task.id, c.id)}
                      className="flex flex-1 items-start gap-2.5 text-left disabled:cursor-default"
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border ${
                          c.done
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {c.done && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-medium ${
                            c.done ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {c.text}
                        </div>
                        {c.done && c.doneBy && (
                          <div className="text-[10px] text-emerald-700">
                            Hoàn thành bởi {c.doneBy}
                          </div>
                        )}
                      </div>
                    </button>
                    {isCommander && (
                      <button
                        type="button"
                        onClick={() => void removeTaskChecklistItem(task.id, c.id)}
                        className="rounded p-1 text-slate-400 hover:text-rose-600"
                        title="Xóa đầu việc"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              {isCommander && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (newCheckText.trim()) {
                          void addTaskChecklistItem(task.id, newCheckText);
                          setNewCheckText('');
                        }
                      }
                    }}
                    placeholder="Thêm đầu việc con mới..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0F3D2E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newCheckText.trim()) {
                        void addTaskChecklistItem(task.id, newCheckText);
                        setNewCheckText('');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Updates & Directives Timeline */}
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Lịch sử báo cáo & Ý kiến chỉ đạo ({updates.length})
          </h4>

          {!updates.length ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center text-xs text-slate-400">
              {isCommander || isOfficerVerified
                ? 'Chưa có báo cáo tiến độ nào.'
                : 'Đăng nhập tài khoản cán bộ để xem lịch sử báo cáo của bạn.'}
            </div>
          ) : (
            <div className="space-y-3">
              {updates.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900">
                      {staffName(u.staffId || task.staffId)}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
                        {u.progress}%
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {fmtDateTime(u.date)}
                      </span>
                    </div>
                  </div>

                  {u.content && (
                    <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                      {u.content}
                    </p>
                  )}

                  {u.obstacle && (
                    <div className="rounded-lg border border-amber-200/70 bg-amber-50/60 px-3 py-2 text-xs text-amber-900">
                      <b>Khó khăn:</b> {u.obstacle}
                    </div>
                  )}

                  {u.attachments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {u.attachments.map((f, idx) =>
                        f.type.startsWith('image/') && isSafeDataUrl(f.data) ? (
                          <div key={f.name + idx} className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openLightbox(f.data, f.name)}
                              className="group relative overflow-hidden rounded-lg border border-slate-200"
                              title="Bấm xem ảnh lớn"
                            >
                              <img
                                src={f.data}
                                alt={f.name}
                                className="h-14 w-16 object-cover group-hover:scale-105 transition-transform"
                              />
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

                  {u.directive && (
                    <div className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
                      <b>Chỉ đạo:</b> {u.directive}
                    </div>
                  )}

                  {u.directives.length > 0 && (
                    <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                      {u.directives.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-lg border border-sky-200/70 bg-sky-50/70 px-3 py-2 text-xs"
                        >
                          <div className="font-semibold text-sky-950">{d.content}</div>
                          <div className="mt-1 text-[11px] text-sky-700">
                            {d.by || 'Chỉ huy'} · {fmtDateTime(d.date)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {isCommander && (
                    <div className="border-t border-slate-100 pt-2.5">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={drafts[u.id] || ''}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          placeholder="Nhập ý kiến chỉ đạo tiếp theo..."
                          className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0F3D2E] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={sendingId === u.id}
                          onClick={() => void handleSendDirective(u.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                          Gửi
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
