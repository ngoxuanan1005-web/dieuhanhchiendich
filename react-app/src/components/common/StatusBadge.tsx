import React from 'react';
import { ArrowDown, ArrowUp, Clock, Flame, Minus } from 'lucide-react';
import type { Task, TaskPriority } from '../../types/domain';
import { getDeadlineMeta, isLate, PRIORITY_LABEL } from '../../utils/format';

export const TaskStatusBadge: React.FC<{ task: Pick<Task, 'status' | 'due'> }> = ({
  task,
}) => {
  if (isLate(task)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-600" />
        </span>
        Quá hạn
      </span>
    );
  }

  const map: Record<string, string> = {
    'Hoàn thành': 'border-emerald-200 bg-emerald-50 text-emerald-700',
    'Đang thực hiện': 'border-sky-200 bg-sky-50 text-sky-700',
    'Chờ chỉ huy': 'border-amber-200 bg-amber-50 text-amber-800',
    'Mới giao': 'border-slate-200 bg-slate-100 text-slate-700',
  };
  const dot: Record<string, string> = {
    'Hoàn thành': 'bg-emerald-600',
    'Đang thực hiện': 'bg-sky-600',
    'Chờ chỉ huy': 'bg-amber-500',
    'Mới giao': 'bg-slate-500',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
        map[task.status] || 'border-slate-200 bg-slate-100 text-slate-700'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${dot[task.status] || 'bg-slate-500'} ${
          task.status === 'Chờ chỉ huy' ? 'animate-pulse' : ''
        }`}
      />
      {task.status}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority?: TaskPriority }> = ({
  priority = 'medium',
}) => {
  const styles: Record<TaskPriority, string> = {
    urgent: 'border-rose-200 bg-rose-50 text-rose-700',
    high: 'border-orange-200 bg-orange-50 text-orange-700',
    medium: 'border-slate-200 bg-slate-50 text-slate-600',
    low: 'border-slate-200 bg-white text-slate-500',
  };

  const icons: Record<TaskPriority, React.ReactNode> = {
    urgent: <Flame className="h-3 w-3 text-rose-600" />,
    high: <ArrowUp className="h-3 w-3 text-orange-600" />,
    medium: <Minus className="h-3 w-3 text-slate-400" />,
    low: <ArrowDown className="h-3 w-3 text-slate-400" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        styles[priority] || styles.medium
      }`}
    >
      {icons[priority] || icons.medium}
      {PRIORITY_LABEL[priority] || 'Trung bình'}
    </span>
  );
};

export const DeadlineBadge: React.FC<{ task: Pick<Task, 'status' | 'due'> }> = ({
  task,
}) => {
  const meta = getDeadlineMeta(task);
  if (meta.tone === 'done') return null;

  const styles = {
    late: 'text-rose-700 bg-rose-50 border-rose-200',
    today: 'text-amber-800 bg-amber-50 border-amber-200',
    soon: 'text-orange-700 bg-orange-50 border-orange-200',
    normal: 'text-slate-600 bg-slate-50 border-slate-200',
  }[meta.tone];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles}`}
    >
      <Clock className="h-2.5 w-2.5 opacity-75" />
      {meta.label}
    </span>
  );
};
