import type {
  ActivityEntry,
  Attachment,
  ChecklistItem,
  DbState,
  Directive,
  Staff,
  Task,
  TaskPriority,
  TaskStatus,
  TaskUpdate,
} from '../types/domain';
import { genId, isSafeDataUrl, localDateStr, safeKey, toArray } from './format';

const VALID_STATUSES: TaskStatus[] = ['Mới giao', 'Đang thực hiện', 'Chờ chỉ huy', 'Hoàn thành'];
const VALID_PRIORITIES: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];

function parseIdTime(id: string): number {
  const m = String(id || '').match(/^[a-z]+(\d{10,})/);
  return m ? Number(m[1]) : 0;
}

export function sampleDb(): DbState {
  const today = localDateStr();
  const inTwoDays = localDateStr(new Date(Date.now() + 2 * 86400000));
  const inFourDays = localDateStr(new Date(Date.now() + 4 * 86400000));
  return {
    staff: [
      { id: 's1', name: 'Nguyễn Văn A', position: 'Cán bộ', group: 'Tổ Tổng hợp', active: true, passwordHash: '', createdAt: 1 },
      { id: 's2', name: 'Trần Văn B', position: 'Cán bộ', group: 'Tổ Cảnh sát', active: true, passwordHash: '', createdAt: 2 },
      { id: 's3', name: 'Lê Văn C', position: 'Cán bộ', group: 'Tổ An ninh', active: true, passwordHash: '', createdAt: 3 },
    ],
    tasks: [
      {
        id: 't1',
        title: 'Tham mưu báo cáo tình hình ANTT tháng',
        staffIds: ['s1'],
        staffId: 's1',
        group: 'Tổ Tổng hợp',
        start: today,
        due: inFourDays,
        desc: 'Rà soát số liệu, hoàn thiện dự thảo và báo cáo chỉ huy.',
        status: 'Đang thực hiện',
        priority: 'high',
        progress: 50,
        staffProgress: { s1: 50 },
        checklist: [
          { id: 'c_sample_1', text: 'Tổng hợp số liệu tuần tra & cư trú', done: true, doneBy: 'Nguyễn Văn A' },
          { id: 'c_sample_2', text: 'Hoàn thiện dự thảo báo cáo gửi chỉ huy', done: false },
        ],
        createdAt: 1,
        updates: [
          {
            id: 'u_sample_1',
            staffId: 's1',
            date: new Date().toISOString(),
            progress: 50,
            content: 'Đã thu thập số liệu, đang hoàn thiện dự thảo.',
            obstacle: 'Chưa có',
            attachments: [],
            directives: [],
            directive: '',
            by: 'Cán bộ',
          },
        ],
      },
      {
        id: 't2',
        title: 'Kiểm tra, cập nhật danh sách địa bàn phụ trách',
        staffIds: ['s2'],
        staffId: 's2',
        group: 'Tổ Cảnh sát',
        start: today,
        due: inTwoDays,
        desc: 'Kiểm tra thông tin và báo cáo kết quả.',
        status: 'Mới giao',
        priority: 'medium',
        progress: 0,
        staffProgress: {},
        checklist: [],
        createdAt: 2,
        updates: [],
      },
    ],
    activity: [],
  };
}

export function normalizeStaff(raw: unknown, idx = 0): Staff {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const id = safeKey(s.id || genId('s'));
  return {
    id,
    name: String(s.name ?? '').trim(),
    position: String(s.position ?? '').trim(),
    group: String(s.group ?? '').trim(),
    active: s.active !== false && s.active !== 'false',
    passwordHash: typeof s.passwordHash === 'string' ? s.passwordHash : '',
    createdAt: Number(s.createdAt) || parseIdTime(id) || idx + 1,
  };
}

export function normalizeDirective(raw: unknown, idx = 0): Directive {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: safeKey(d.id || `d_legacy_${idx}`),
    date: typeof d.date === 'string' && d.date ? d.date : new Date().toISOString(),
    content: String(d.content ?? ''),
    by: String(d.by ?? 'Chỉ huy'),
  };
}

export function normalizeUpdate(raw: unknown, taskId: string, idx = 0): TaskUpdate {
  const u = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const id = safeKey(u.id || `u_${safeKey(taskId)}_${idx}`);
  const directives = toArray<unknown>(u.directives)
    .map((d, i) => normalizeDirective(d, i))
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const attachments: Attachment[] = toArray<unknown>(u.attachments)
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object' && isSafeDataUrl((f as Record<string, unknown>).data)))
    .map((f) => ({
      name: String(f.name || 'tep-dinh-kem'),
      type: String(f.type || 'application/octet-stream'),
      size: Number(f.size) || 0,
      data: String(f.data),
    }));

  return {
    id,
    staffId: u.staffId ? safeKey(u.staffId) : '',
    date: typeof u.date === 'string' && u.date ? u.date : new Date().toISOString(),
    progress: Math.max(0, Math.min(100, Number(u.progress) || 0)),
    content: String(u.content ?? ''),
    obstacle: String(u.obstacle ?? ''),
    attachments,
    directives,
    directive: String(u.directive ?? ''),
    by: String(u.by ?? ''),
  };
}

export function taskStaffIds(t: Pick<Task, 'staffIds' | 'staffId'>): string[] {
  if (Array.isArray(t.staffIds) && t.staffIds.length) return t.staffIds;
  return t.staffId ? [t.staffId] : [];
}

export function computeTaskProgress(t: {
  staffIds?: string[];
  staffId?: string;
  staffProgress?: Record<string, number>;
  progress?: number;
}): number {
  const ids = Array.isArray(t.staffIds) && t.staffIds.length ? t.staffIds : t.staffId ? [t.staffId] : [];
  const sp = t.staffProgress;
  if (sp && typeof sp === 'object' && ids.length) {
    const hasAny = ids.some((id) => typeof sp[id] === 'number' && !Number.isNaN(sp[id]));
    if (hasAny) {
      const sum = ids.reduce(
        (acc, id) => acc + Math.max(0, Math.min(100, Number(sp[id]) || 0)),
        0
      );
      return Math.round(sum / ids.length);
    }
  }
  return Math.max(0, Math.min(100, Number(t.progress) || 0));
}

export function officerTaskProgress(t: Task, officerId: string): number {
  if (t.staffProgress && typeof t.staffProgress[officerId] === 'number') {
    return t.staffProgress[officerId];
  }
  const own = (t.updates || []).filter((u) => u.staffId === officerId);
  if (own.length) return Number(own[own.length - 1].progress) || 0;
  return taskStaffIds(t).length <= 1 ? Number(t.progress) || 0 : 0;
}

export function normalizeChecklist(raw: unknown): ChecklistItem[] {
  return toArray<unknown>(raw)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: safeKey(item.id || `chk_${idx}`),
      text: String(item.text ?? '').trim(),
      done: Boolean(item.done),
      doneBy: typeof item.doneBy === 'string' && item.doneBy ? item.doneBy : undefined,
      doneAt: typeof item.doneAt === 'string' && item.doneAt ? item.doneAt : undefined,
    }))
    .filter((item) => item.text.length > 0);
}

export function normalizeTask(raw: unknown, idx = 0): Task {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const id = safeKey(t.id || genId('t'));
  const rawStaffIds = toArray<unknown>(t.staffIds).map(safeKey).filter(Boolean);
  const staffIds = rawStaffIds.length ? rawStaffIds : t.staffId ? [safeKey(t.staffId)] : [];

  const updates = toArray<unknown>(t.updates)
    .map((u, i) => normalizeUpdate(u, id, i))
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const staffProgress: Record<string, number> = {};
  if (t.staffProgress && typeof t.staffProgress === 'object') {
    Object.entries(t.staffProgress as Record<string, unknown>).forEach(([k, val]) => {
      const v = Number(val);
      if (!Number.isNaN(v)) staffProgress[safeKey(k)] = Math.max(0, Math.min(100, v));
    });
  }

  const rawStatus = String(t.status ?? 'Mới giao') as TaskStatus;
  const status: TaskStatus = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'Mới giao';

  const rawPriority = String(t.priority ?? 'medium') as TaskPriority;
  const priority: TaskPriority = VALID_PRIORITIES.includes(rawPriority) ? rawPriority : 'medium';

  const progress = computeTaskProgress({
    staffIds,
    staffProgress,
    progress: Number(t.progress) || 0,
  });

  return {
    id,
    title: String(t.title ?? ''),
    staffIds,
    staffId: staffIds[0] || '',
    group: String(t.group ?? ''),
    start: String(t.start ?? ''),
    due: String(t.due ?? ''),
    desc: String(t.desc ?? ''),
    status,
    priority,
    progress,
    staffProgress,
    checklist: normalizeChecklist(t.checklist),
    createdAt: Number(t.createdAt) || parseIdTime(id) || idx + 1,
    updates,
  };
}

export function normalizeDb(raw: unknown): DbState {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const staff = toArray<unknown>(src.staff)
    .map((s, i) => normalizeStaff(s, i))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));

  const tasks = toArray<unknown>(src.tasks)
    .map((t, i) => normalizeTask(t, i))
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));

  const activity: ActivityEntry[] = toArray<unknown>(src.activity)
    .map((a, i) => {
      const entry = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
      return {
        id: safeKey(entry.id || `a_legacy_${i}_${String(entry.date || '')}`),
        text: String(entry.text ?? ''),
        date: typeof entry.date === 'string' && entry.date ? entry.date : new Date().toISOString(),
      };
    })
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(-150);

  return { staff, tasks, activity };
}

export function serializeUpdateForCloud(u: TaskUpdate): Record<string, unknown> {
  const directivesMap: Record<string, Directive> = {};
  (u.directives || []).forEach((d) => {
    directivesMap[d.id] = d;
  });
  return {
    id: u.id,
    staffId: u.staffId || '',
    date: u.date,
    progress: Number(u.progress) || 0,
    content: u.content || '',
    obstacle: u.obstacle || '',
    attachments: u.attachments || [],
    directives: directivesMap,
    directive: u.directive || '',
    by: u.by || '',
  };
}

export function serializeTaskForCloud(t: Task): Record<string, unknown> {
  const updatesMap: Record<string, Record<string, unknown>> = {};
  (t.updates || []).forEach((u) => {
    updatesMap[u.id] = serializeUpdateForCloud(u);
  });
  return {
    id: t.id,
    title: t.title,
    staffIds: t.staffIds || [],
    staffId: t.staffId || '',
    group: t.group || '',
    start: t.start || '',
    due: t.due || '',
    desc: t.desc || '',
    status: t.status || 'Mới giao',
    priority: t.priority || 'medium',
    progress: Number(t.progress) || 0,
    staffProgress: t.staffProgress || {},
    checklist: (t.checklist || []).map((c) => ({
      id: c.id,
      text: c.text,
      done: Boolean(c.done),
      ...(c.doneBy ? { doneBy: c.doneBy } : {}),
      ...(c.doneAt ? { doneAt: c.doneAt } : {}),
    })),
    createdAt: Number(t.createdAt) || Date.now(),
    updates: updatesMap,
  };
}

export function serializeDbForCloud(
  srcDb: DbState,
  commanderHash: string
): Record<string, unknown> {
  const staffMap: Record<string, Staff> = {};
  const tasksMap: Record<string, Record<string, unknown>> = {};
  const actMap: Record<string, ActivityEntry> = {};
  (srcDb.staff || []).forEach((s) => {
    staffMap[s.id] = s;
  });
  (srcDb.tasks || []).forEach((t) => {
    tasksMap[t.id] = serializeTaskForCloud(t);
  });
  (srcDb.activity || []).forEach((a) => {
    actMap[a.id] = a;
  });
  return {
    commanderPasswordHash: commanderHash || '',
    staff: staffMap,
    tasks: tasksMap,
    activity: actMap,
  };
}
