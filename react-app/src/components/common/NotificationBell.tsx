import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fmtDateTime, getDeadlineMeta, isLate } from '../../utils/format';
import { taskStaffIds } from '../../utils/normalize';

interface NoticeItem {
  id: string;
  title: string;
  detail: string;
  tone: 'late' | 'wait' | 'info';
  onClick: () => void;
}

export const NotificationBell: React.FC = () => {
  const {
    db,
    isCommander,
    isOfficerVerified,
    activeOfficerId,
    staffName,
    openTaskDetail,
    setCurrentPage,
  } = useApp();

  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const notifications = useMemo<NoticeItem[]>(() => {
    const items: NoticeItem[] = [];

    if (isCommander) {
      db.tasks.forEach((t) => {
        if (isLate(t)) {
          const meta = getDeadlineMeta(t);
          items.push({
            id: `late_${t.id}`,
            title: `Quá hạn: ${t.title}`,
            detail: `${meta.label} · ${taskStaffIds(t).map(staffName).join(', ')}`,
            tone: 'late',
            onClick: () => {
              setOpen(false);
              openTaskDetail(t.id);
            },
          });
        } else if (t.status === 'Chờ chỉ huy') {
          items.push({
            id: `wait_${t.id}`,
            title: `Chờ duyệt hoàn thành: ${t.title}`,
            detail: `${taskStaffIds(t).map(staffName).join(', ')} đã đạt 100%`,
            tone: 'wait',
            onClick: () => {
              setOpen(false);
              openTaskDetail(t.id);
            },
          });
        }
        (t.updates || []).forEach((u) => {
          if (!u.directives?.length && !u.directive) {
            items.push({
              id: `dir_${u.id}`,
              title: `Báo cáo mới chưa chỉ đạo: ${staffName(u.staffId || t.staffId)}`,
              detail: `${t.title} · ${fmtDateTime(u.date)}`,
              tone: 'info',
              onClick: () => {
                setOpen(false);
                setCurrentPage('reports');
              },
            });
          }
        });
      });
    } else if (isOfficerVerified && activeOfficerId) {
      const mine = db.tasks.filter((t) => taskStaffIds(t).includes(activeOfficerId));
      mine.forEach((t) => {
        const meta = getDeadlineMeta(t);
        if (meta.tone === 'late' || meta.tone === 'today' || meta.tone === 'soon') {
          items.push({
            id: `sla_${t.id}`,
            title: `${meta.label}: ${t.title}`,
            detail: `Trạng thái: ${t.status}`,
            tone: meta.tone === 'late' ? 'late' : 'wait',
            onClick: () => {
              setOpen(false);
              openTaskDetail(t.id);
            },
          });
        }
        (t.updates || []).forEach((u) => {
          if (u.staffId !== activeOfficerId) return;
          (u.directives || []).forEach((d) => {
            items.push({
              id: `cdir_${d.id}`,
              title: `Chỉ đạo mới từ Chỉ huy`,
              detail: `${t.title}: "${d.content}"`,
              tone: 'info',
              onClick: () => {
                setOpen(false);
                openTaskDetail(t.id);
              },
            });
          });
        });
      });
    }

    return items.slice(0, 12);
  }, [
    db.tasks,
    isCommander,
    isOfficerVerified,
    activeOfficerId,
    staffName,
    openTaskDetail,
    setCurrentPage,
  ]);

  const urgentCount = notifications.length;

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 transition-colors"
        aria-label="Thông báo công việc"
        title="Thông báo & nhắc việc"
      >
        <Bell className="h-4 w-4" />
        {urgentCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
            {urgentCount > 9 ? '9+' : urgentCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl z-30">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
            <span className="text-xs font-bold text-slate-900">
              Trung tâm nhắc việc ({urgentCount})
            </span>
            <span className="text-[11px] text-slate-400">
              {isCommander ? 'Chế độ Chỉ huy' : 'Cá nhân'}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {!notifications.length ? (
              <div className="py-10 text-center text-xs text-slate-400">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
                Không có cảnh báo hay việc chờ xử lý.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={n.onClick}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="mt-0.5 flex-shrink-0">
                    {n.tone === 'late' ? (
                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                    ) : n.tone === 'wait' ? (
                      <Clock className="h-4 w-4 text-amber-600" />
                    ) : (
                      <MessageSquare className="h-4 w-4 text-sky-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      {n.title}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                      {n.detail}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
