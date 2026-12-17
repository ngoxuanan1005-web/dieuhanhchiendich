import type { Task, TaskPriority } from '../types/domain';

export function genId(prefix: string): string {
  return `${prefix}${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function safeKey(id: unknown): string {
  return String(id ?? '').replace(/[.#$[\]/]/g, '_');
}

export function toArray<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (v && typeof v === 'object') return Object.values(v as Record<string, T>);
  return [];
}

export function isSafeDataUrl(u: unknown): u is string {
  return typeof u === 'string' && /^data:(?!text\/html|image\/svg\+xml)/i.test(u);
}

export function localDateStr(d: Date | string | number = new Date()): string {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function fmtDate(ymd: string | undefined): string {
  if (!ymd) return 'Chưa xác định';
  const dt = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return ymd;
  return dt.toLocaleDateString('vi-VN');
}

export function fmtDateTime(iso: string | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isLate(task: Pick<Task, 'status' | 'due'>, now = new Date()): boolean {
  if (task.status === 'Hoàn thành' || !task.due) return false;
  const dueEnd = new Date(`${task.due}T23:59:59`);
  if (Number.isNaN(dueEnd.getTime())) return false;
  return dueEnd.getTime() < now.getTime();
}

export interface DeadlineMeta {
  label: string;
  tone: 'late' | 'today' | 'soon' | 'normal' | 'done';
  daysDiff: number | null;
}

export function getDeadlineMeta(
  task: Pick<Task, 'status' | 'due'>,
  now = new Date()
): DeadlineMeta {
  if (task.status === 'Hoàn thành') {
    return { label: 'Đã hoàn thành', tone: 'done', daysDiff: null };
  }
  if (!task.due) {
    return { label: 'Chưa có hạn', tone: 'normal', daysDiff: null };
  }
  const todayStr = localDateStr(now);
  const todayMid = new Date(`${todayStr}T00:00:00`);
  const dueMid = new Date(`${task.due}T00:00:00`);
  if (Number.isNaN(dueMid.getTime())) {
    return { label: task.due, tone: 'normal', daysDiff: null };
  }
  const diffDays = Math.round((dueMid.getTime() - todayMid.getTime()) / 86400000);
  if (diffDays < 0) {
    return { label: `Quá hạn ${Math.abs(diffDays)} ngày`, tone: 'late', daysDiff: diffDays };
  }
  if (diffDays === 0) {
    return { label: 'Hạn hôm nay', tone: 'today', daysDiff: 0 };
  }
  if (diffDays <= 2) {
    return { label: `Còn ${diffDays} ngày`, tone: 'soon', daysDiff: diffDays };
  }
  return { label: `Còn ${diffDays} ngày`, tone: 'normal', daysDiff: diffDays };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  urgent: 'Khẩn cấp',
  high: 'Cao',
  medium: 'Trung bình',
  low: 'Thấp',
};

export const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};
