export type TaskStatus = 'Mới giao' | 'Đang thực hiện' | 'Chờ chỉ huy' | 'Hoàn thành';

export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

export type RoleMode = 'officer' | 'commander';

export type SyncState = 'connecting' | 'online' | 'offline' | 'error';

export type PageId = 'dashboard' | 'tasks' | 'reports' | 'staff' | 'analytics' | 'settings';

export interface Staff {
  id: string;
  name: string;
  position: string;
  group: string;
  active: boolean;
  passwordHash: string;
  createdAt: number;
}

export interface Attachment {
  name: string;
  type: string;
  size: number;
  data: string;
}

export interface Directive {
  id: string;
  date: string;
  content: string;
  by: string;
}

export interface TaskUpdate {
  id: string;
  staffId: string;
  date: string;
  progress: number;
  content: string;
  obstacle: string;
  attachments: Attachment[];
  directives: Directive[];
  directive: string;
  by: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  doneBy?: string;
  doneAt?: string;
}

export interface Task {
  id: string;
  title: string;
  staffIds: string[];
  staffId: string;
  group: string;
  start: string;
  due: string;
  desc: string;
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  staffProgress: Record<string, number>;
  checklist: ChecklistItem[];
  createdAt: number;
  updates: TaskUpdate[];
}

export interface ActivityEntry {
  id: string;
  text: string;
  date: string;
}

export interface DbState {
  staff: Staff[];
  tasks: Task[];
  activity: ActivityEntry[];
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void | Promise<void>;
}
