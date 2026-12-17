import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { firebaseSync } from '../services/firebaseSync';
import type {
  Attachment,
  ChecklistItem,
  ConfirmOptions,
  DbState,
  Directive,
  PageId,
  RoleMode,
  Staff,
  SyncState,
  Task,
  TaskPriority,
  TaskStatus,
  TaskUpdate,
  ToastItem,
} from '../types/domain';
import { digestPassword } from '../utils/crypto';
import { exportJsonBackup } from '../utils/export';
import { genId, localDateStr, safeKey } from '../utils/format';
import {
  computeTaskProgress,
  normalizeDb,
  sampleDb,
  taskStaffIds,
} from '../utils/normalize';

const CACHE_KEY = 'cax_ent_cache_v1';
const PASS_KEY = 'cax_ent_pass_v1';
const OFFICER_KEY = 'cax_ent_officer_v1';
const VALID_PAGES: PageId[] = ['dashboard', 'tasks', 'reports', 'staff', 'analytics', 'settings'];

function hasCachedDb(): boolean {
  try {
    return Boolean(localStorage.getItem(CACHE_KEY));
  } catch {
    return false;
  }
}

function readUrlParams(): { page: PageId; taskId: string | null } {
  try {
    const sp = new URLSearchParams(window.location.search);
    const p = sp.get('page') as PageId | null;
    const t = sp.get('task');
    return {
      page: p && VALID_PAGES.includes(p) ? p : 'dashboard',
      taskId: t || null,
    };
  } catch {
    return { page: 'dashboard', taskId: null };
  }
}

function loadCachedDb(): DbState {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return normalizeDb(JSON.parse(raw));
  } catch {
    // ignore corrupt cache
  }
  return normalizeDb(sampleDb());
}

function saveCachedDb(nextDb: DbState): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(nextDb));
  } catch {
    // quota exceeded handled by caller
  }
}

export interface TaskFormPayload {
  id?: string;
  title: string;
  staffIds: string[];
  group: string;
  start: string;
  due: string;
  desc: string;
  priority: TaskPriority;
  checklist?: ChecklistItem[];
}

export interface StaffFormPayload {
  id?: string;
  name: string;
  position: string;
  group: string;
  active: boolean;
}

export interface TaskPresetFilter {
  status?: string;
  priority?: string;
  staffId?: string;
  onlyLate?: boolean;
}

export interface ReportPayload {
  taskId: string;
  progress: number;
  content: string;
  obstacle: string;
  attachments: Attachment[];
}

interface AppContextValue {
  db: DbState;
  syncState: SyncState;
  syncError: string;
  initialSyncDone: boolean;
  hasLocalCache: boolean;
  lastSyncedAt: string | null;
  currentPage: PageId;
  setCurrentPage: (p: PageId) => void;
  pendingTaskFilter: TaskPresetFilter | null;
  navigateToTasks: (filter?: TaskPresetFilter) => void;
  clearPendingTaskFilter: () => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // Roles & Auth
  role: RoleMode;
  commanderAuthenticated: boolean;
  isCommander: boolean;
  commanderPassHash: string;
  selectedOfficerId: string;
  authenticatedOfficerId: string;
  isOfficerVerified: boolean;
  activeOfficerId: string;
  requestSwitchRole: (wanted: RoleMode) => void;
  logoutCommander: () => void;

  // Modals & Drawers state
  commanderAuthModal: { open: boolean; setup: boolean };
  closeCommanderAuthModal: () => void;
  submitCommanderAuth: (password: string) => Promise<{ ok: boolean; error?: string }>;

  officerAuthModal: { open: boolean; officerId: string };
  openOfficerAuthModal: (officerId: string) => void;
  closeOfficerAuthModal: () => void;
  submitOfficerAuth: (
    officerId: string,
    password: string,
    confirmPassword?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOfficerIdentity: (id: string) => void;
  logoutOfficer: () => void;

  officerChangeModalOpen: boolean;
  setOfficerChangeModalOpen: (v: boolean) => void;

  taskFormModal: { open: boolean; editingTask: Task | null };
  openTaskForm: (task?: Task | null) => void;
  closeTaskForm: () => void;

  staffFormModal: { open: boolean; editingStaff: Staff | null };
  openStaffForm: (staff?: Staff | null) => void;
  closeStaffForm: () => void;

  reportModalTaskId: string | null;
  openReportModal: (taskId: string) => void;
  closeReportModal: () => void;

  detailTaskId: string | null;
  openTaskDetail: (taskId: string) => void;
  closeTaskDetail: () => void;

  lightboxImage: { src: string; name: string } | null;
  openLightbox: (src: string, name: string) => void;
  closeLightbox: () => void;

  // Toasts & Confirm
  toasts: ToastItem[];
  pushToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  confirmState: ConfirmOptions | null;
  openConfirm: (opts: ConfirmOptions) => void;
  closeConfirm: () => void;

  // Helpers & Actions
  staffName: (id: string) => string;
  saveTask: (payload: TaskFormPayload) => Promise<boolean>;
  duplicateTask: (taskId: string) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  toggleTaskChecklistItem: (taskId: string, itemId: string) => Promise<void>;
  addTaskChecklistItem: (taskId: string, text: string) => Promise<void>;
  removeTaskChecklistItem: (taskId: string, itemId: string) => Promise<void>;
  bulkCompleteTasks: (taskIds: string[]) => Promise<void>;
  bulkSetPriority: (taskIds: string[], priority: TaskPriority) => Promise<void>;
  bulkDeleteTasks: (taskIds: string[]) => void;
  deleteTask: (taskId: string) => void;
  completeTask: (taskId: string) => Promise<void>;
  reopenTask: (taskId: string) => Promise<void>;
  submitProgressReport: (payload: ReportPayload) => Promise<boolean>;
  submitDirective: (taskId: string, updateId: string, content: string) => Promise<boolean>;
  saveStaff: (payload: StaffFormPayload) => Promise<boolean>;
  deleteStaff: (staffId: string) => void;
  resetOfficerPassword: (staffId: string) => void;
  changeCommanderPassword: (
    oldPass: string,
    newPass: string,
    confirmPass: string
  ) => Promise<{ ok: boolean; error?: string }>;
  changeOfficerPassword: (
    oldPass: string,
    newPass: string,
    confirmPass: string
  ) => Promise<{ ok: boolean; error?: string }>;
  exportBackup: () => void;
  importBackupJson: (fileText: string) => boolean;
  importFromLegacyCloud: (includeCommanderPassword: boolean) => Promise<void>;
  resetSampleData: () => void;
  reconnectCloud: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasLocalCache] = useState<boolean>(() => hasCachedDb());
  const [db, setDb] = useState<DbState>(() => loadCachedDb());
  const [syncState, setSyncState] = useState<SyncState>('connecting');
  const [syncError, setSyncError] = useState('');
  const [initialSyncDone, setInitialSyncDone] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const initialUrl = useMemo(() => readUrlParams(), []);
  const [currentPage, setCurrentPage] = useState<PageId>(initialUrl.page);
  const [pendingTaskFilter, setPendingTaskFilter] = useState<TaskPresetFilter | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const navigateToTasks = useCallback((filter?: TaskPresetFilter) => {
    setPendingTaskFilter(filter ?? null);
    setCurrentPage('tasks');
  }, []);

  const clearPendingTaskFilter = useCallback(() => {
    setPendingTaskFilter(null);
  }, []);

  const [role, setRole] = useState<RoleMode>('officer');
  const [commanderAuthenticated, setCommanderAuthenticated] = useState(false);
  const [commanderPassHash, setCommanderPassHash] = useState<string>(
    () => localStorage.getItem(PASS_KEY) || ''
  );

  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(
    () => localStorage.getItem(OFFICER_KEY) || ''
  );
  const [authenticatedOfficerId, setAuthenticatedOfficerId] = useState('');

  const [commanderAuthModal, setCommanderAuthModal] = useState<{ open: boolean; setup: boolean }>({
    open: false,
    setup: false,
  });
  const [officerAuthModal, setOfficerAuthModal] = useState<{ open: boolean; officerId: string }>({
    open: false,
    officerId: '',
  });
  const [officerChangeModalOpen, setOfficerChangeModalOpen] = useState(false);
  const [taskFormModal, setTaskFormModal] = useState<{ open: boolean; editingTask: Task | null }>({
    open: false,
    editingTask: null,
  });
  const [staffFormModal, setStaffFormModal] = useState<{ open: boolean; editingStaff: Staff | null }>({
    open: false,
    editingStaff: null,
  });
  const [reportModalTaskId, setReportModalTaskId] = useState<string | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(initialUrl.taskId);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string } | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);

  const dbRef = useRef(db);
  dbRef.current = db;
  const commanderHashRef = useRef(commanderPassHash);
  commanderHashRef.current = commanderPassHash;
  const authOfficerRef = useRef(authenticatedOfficerId);
  authOfficerRef.current = authenticatedOfficerId;
  const selectedOfficerRef = useRef(selectedOfficerId);
  selectedOfficerRef.current = selectedOfficerId;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = genId('toast_');
      setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
      setTimeout(() => dismissToast(id), 3600);
    },
    [dismissToast]
  );

  const openConfirm = useCallback((opts: ConfirmOptions) => {
    setConfirmState(opts);
  }, []);
  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  const isCommander = role === 'commander' && commanderAuthenticated;
  const isOfficerVerified = Boolean(
    selectedOfficerId && authenticatedOfficerId === selectedOfficerId
  );
  const activeOfficerId = isOfficerVerified ? selectedOfficerId : '';

  const staffName = useCallback(
    (id: string) => db.staff.find((s) => s.id === id)?.name || 'Cán bộ đã ngừng hiển thị',
    [db.staff]
  );

  // Redirect away from commander-only page when not authenticated as commander
  useEffect(() => {
    if (!isCommander && currentPage === 'reports') {
      setCurrentPage('dashboard');
    }
  }, [isCommander, currentPage]);

  // Sync URL query params (?page=...&task=...)
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (currentPage === 'dashboard') sp.delete('page');
      else sp.set('page', currentPage);
      if (detailTaskId) sp.set('task', detailTaskId);
      else sp.delete('task');
      const qs = sp.toString();
      const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, '', target);
    } catch {
      // ignore history errors
    }
  }, [currentPage, detailTaskId]);

  useEffect(() => {
    const onPop = () => {
      const { page, taskId } = readUrlParams();
      setCurrentPage(page);
      setDetailTaskId(taskId);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Bootstrap Firebase realtime sync
  useEffect(() => {
    let active = true;
    firebaseSync
      .bootstrap({
        getInitialDb: () => dbRef.current,
        getInitialCommanderHash: () => commanderHashRef.current,
        onCloudData: (nextDb, nextPassHash) => {
          if (!active) return;
          setDb(nextDb);
          saveCachedDb(nextDb);
          setLastSyncedAt(new Date().toISOString());

          if (nextPassHash !== commanderHashRef.current) {
            setCommanderPassHash(nextPassHash);
            if (nextPassHash) localStorage.setItem(PASS_KEY, nextPassHash);
            else localStorage.removeItem(PASS_KEY);
          }

          if (authOfficerRef.current) {
            const curStaff = nextDb.staff.find((s) => s.id === authOfficerRef.current);
            if (!curStaff || !curStaff.active || !curStaff.passwordHash) {
              setAuthenticatedOfficerId('');
              pushToast(
                'Phiên cán bộ đã khóa do hồ sơ hoặc mật khẩu vừa được cập nhật.',
                'warning'
              );
            }
          }

          if (
            selectedOfficerRef.current &&
            !nextDb.staff.some((s) => s.id === selectedOfficerRef.current && s.active)
          ) {
            setSelectedOfficerId('');
            setAuthenticatedOfficerId('');
            localStorage.removeItem(OFFICER_KEY);
          }
        },
        onSyncStateChange: (state, detail) => {
          if (!active) return;
          setSyncState(state);
          setSyncError(detail || '');
        },
        onErrorToast: (msg) => {
          if (!active) return;
          pushToast(msg, 'error');
        },
      })
      .finally(() => {
        if (active) setInitialSyncDone(true);
      });

    return () => {
      active = false;
      firebaseSync.disconnect();
    };
  }, [pushToast]);

  const appendActivity = useCallback((text: string, currentDb: DbState): DbState => {
    const entry = { id: genId('a'), text, date: new Date().toISOString() };
    const combined = [...currentDb.activity, entry];
    const overflowCount = Math.max(0, combined.length - 150);
    const pruneIds = combined.slice(0, overflowCount).map((a) => a.id);
    void firebaseSync.pushActivity(entry, pruneIds);
    return {
      ...currentDb,
      activity: combined.slice(-150),
    };
  }, []);

  const requestSwitchRole = useCallback(
    (wanted: RoleMode) => {
      if (wanted === 'officer') {
        setRole('officer');
        setCommanderAuthenticated(false);
        return;
      }
      if (commanderAuthenticated) {
        setRole('commander');
        return;
      }
      if (!firebaseSync.isReady() && !initialSyncDone) {
        pushToast('Đang đồng bộ dữ liệu từ máy chủ, vui lòng đợi giây lát...', 'info');
        return;
      }
      setCommanderAuthModal({ open: true, setup: !commanderPassHash });
    },
    [commanderAuthenticated, commanderPassHash, initialSyncDone, pushToast]
  );

  const logoutCommander = useCallback(() => {
    setCommanderAuthenticated(false);
    setRole('officer');
    pushToast('Đã thoát chế độ chỉ huy', 'info');
  }, [pushToast]);

  const closeCommanderAuthModal = useCallback(() => {
    setCommanderAuthModal({ open: false, setup: false });
  }, []);

  const submitCommanderAuth = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      if (password.length < 8) {
        return { ok: false, error: 'Mật khẩu chỉ huy phải có ít nhất 8 ký tự.' };
      }
      try {
        const hash = await digestPassword(password);
        if (!commanderPassHash) {
          const res = await firebaseSync.setCommanderPassword(hash, true);
          if (res.conflict && res.existingHash) {
            localStorage.setItem(PASS_KEY, res.existingHash);
            setCommanderPassHash(res.existingHash);
            setCommanderAuthModal({ open: true, setup: false });
            return {
              ok: false,
              error:
                'Chỉ huy khác vừa thiết lập mật khẩu trên hệ thống. Vui lòng đăng nhập bằng mật khẩu đó.',
            };
          }
          localStorage.setItem(PASS_KEY, hash);
          setCommanderPassHash(hash);
          setCommanderAuthenticated(true);
          setRole('commander');
          setCommanderAuthModal({ open: false, setup: false });
          pushToast('Đã thiết lập mật khẩu và bật chế độ chỉ huy', 'success');
          return { ok: true };
        }
        if (hash !== commanderPassHash) {
          return { ok: false, error: 'Mật khẩu chỉ huy không chính xác.' };
        }
        setCommanderAuthenticated(true);
        setRole('commander');
        setCommanderAuthModal({ open: false, setup: false });
        pushToast('Đăng nhập chế độ chỉ huy thành công', 'success');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Trình duyệt không hỗ trợ chức năng mã hóa mật khẩu.',
        };
      }
    },
    [commanderPassHash, pushToast]
  );

  const openOfficerAuthModal = useCallback((officerId: string) => {
    setOfficerAuthModal({ open: true, officerId });
  }, []);

  const closeOfficerAuthModal = useCallback(() => {
    setOfficerAuthModal({ open: false, officerId: '' });
    if (!authenticatedOfficerId || authenticatedOfficerId !== selectedOfficerId) {
      setSelectedOfficerId('');
      setAuthenticatedOfficerId('');
      localStorage.removeItem(OFFICER_KEY);
    }
  }, [authenticatedOfficerId, selectedOfficerId]);

  const logoutOfficer = useCallback(() => {
    setAuthenticatedOfficerId('');
    setSelectedOfficerId('');
    localStorage.removeItem(OFFICER_KEY);
    pushToast('Đã khóa / thoát phiên làm việc của cán bộ', 'info');
  }, [pushToast]);

  const selectOfficerIdentity = useCallback(
    (id: string) => {
      if (!id) {
        logoutOfficer();
        return;
      }
      setSelectedOfficerId(id);
      if (authenticatedOfficerId !== id) {
        setAuthenticatedOfficerId('');
        setOfficerAuthModal({ open: true, officerId: id });
      }
    },
    [authenticatedOfficerId, logoutOfficer]
  );

  const submitOfficerAuth = useCallback(
    async (
      officerId: string,
      password: string,
      confirmPassword?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const staff = dbRef.current.staff.find((s) => s.id === officerId);
      if (!staff) return { ok: false, error: 'Không tìm thấy hồ sơ cán bộ.' };
      if (password.length < 6) {
        return { ok: false, error: 'Mật khẩu cán bộ phải có ít nhất 6 ký tự.' };
      }
      try {
        const hash = await digestPassword(password);
        const isSetup = !staff.passwordHash;
        if (isSetup) {
          if (password !== confirmPassword) {
            return { ok: false, error: 'Mật khẩu nhập lại không khớp.' };
          }
          const res = await firebaseSync.setOfficerPassword(staff.id, hash, true);
          if (res.conflict && res.existingHash) {
            setDb((prev) => {
              const next: DbState = {
                ...prev,
                staff: prev.staff.map((x) =>
                  x.id === staff.id ? { ...x, passwordHash: res.existingHash! } : x
                ),
              };
              saveCachedDb(next);
              return next;
            });
            return {
              ok: false,
              error:
                'Tài khoản này vừa được tạo mật khẩu trên thiết bị khác. Vui lòng nhập mật khẩu để mở khóa.',
            };
          }

          setDb((prev) => {
            const updated: DbState = {
              ...prev,
              staff: prev.staff.map((x) =>
                x.id === staff.id ? { ...x, passwordHash: hash } : x
              ),
            };
            const withLog = appendActivity(
              `Cán bộ ${staff.name} đã thiết lập mật khẩu cá nhân`,
              updated
            );
            saveCachedDb(withLog);
            return withLog;
          });

          setSelectedOfficerId(staff.id);
          setAuthenticatedOfficerId(staff.id);
          localStorage.setItem(OFFICER_KEY, staff.id);
          setOfficerAuthModal({ open: false, officerId: '' });
          pushToast(`Đã tạo mật khẩu và mở khóa tài khoản ${staff.name}`, 'success');
          return { ok: true };
        }

        if (hash !== staff.passwordHash) {
          return { ok: false, error: 'Mật khẩu cá nhân không chính xác.' };
        }

        setSelectedOfficerId(staff.id);
        setAuthenticatedOfficerId(staff.id);
        localStorage.setItem(OFFICER_KEY, staff.id);
        setOfficerAuthModal({ open: false, officerId: '' });
        pushToast(`Xác thực thành công: ${staff.name}`, 'success');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Trình duyệt không hỗ trợ mã hóa mật khẩu.',
        };
      }
    },
    [appendActivity, pushToast]
  );

  const openTaskForm = useCallback(
    (task: Task | null = null) => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền giao hoặc sửa nhiệm vụ.', 'warning');
        return;
      }
      if (!dbRef.current.staff.some((s) => s.active)) {
        pushToast('Vui lòng thêm cán bộ đang công tác trước khi giao nhiệm vụ.', 'warning');
        return;
      }
      setTaskFormModal({ open: true, editingTask: task });
    },
    [isCommander, pushToast]
  );

  const closeTaskForm = useCallback(() => {
    setTaskFormModal({ open: false, editingTask: null });
  }, []);

  const openStaffForm = useCallback(
    (staff: Staff | null = null) => {
      if (!isCommander) {
        pushToast('Chỉ huy mới có quyền thêm hoặc sửa hồ sơ cán bộ.', 'warning');
        return;
      }
      setStaffFormModal({ open: true, editingStaff: staff });
    },
    [isCommander, pushToast]
  );

  const closeStaffForm = useCallback(() => {
    setStaffFormModal({ open: false, editingStaff: null });
  }, []);

  const openReportModal = useCallback(
    (taskId: string) => {
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      if (isCommander) {
        pushToast('Chỉ huy xem và chỉ đạo báo cáo tại mục Báo cáo & Chỉ đạo.', 'info');
        setCurrentPage('reports');
        return;
      }
      if (!selectedOfficerId) {
        pushToast('Vui lòng chọn họ tên cán bộ trước khi gửi báo cáo.', 'warning');
        setCurrentPage('tasks');
        return;
      }
      if (!isOfficerVerified) {
        pushToast('Vui lòng nhập mật khẩu cá nhân để xác thực trước khi báo cáo.', 'warning');
        setOfficerAuthModal({ open: true, officerId: selectedOfficerId });
        return;
      }
      if (!taskStaffIds(t).includes(selectedOfficerId)) {
        pushToast('Nhiệm vụ này không được giao cho cán bộ đang đăng nhập.', 'warning');
        return;
      }
      setReportModalTaskId(taskId);
    },
    [isCommander, isOfficerVerified, pushToast, selectedOfficerId]
  );

  const closeReportModal = useCallback(() => {
    setReportModalTaskId(null);
  }, []);

  const openTaskDetail = useCallback((taskId: string) => {
    setDetailTaskId(taskId);
  }, []);

  const closeTaskDetail = useCallback(() => {
    setDetailTaskId(null);
  }, []);

  const openLightbox = useCallback((src: string, name: string) => {
    setLightboxImage({ src, name });
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxImage(null);
  }, []);

  const saveTask = useCallback(
    async (payload: TaskFormPayload): Promise<boolean> => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền giao hoặc sửa nhiệm vụ.', 'error');
        return false;
      }
      if (!payload.staffIds.length) {
        pushToast('Vui lòng chọn ít nhất một cán bộ thực hiện.', 'warning');
        return false;
      }
      const old = payload.id
        ? dbRef.current.tasks.find((t) => t.id === payload.id)
        : undefined;
      const isNew = !old;
      const nextTask: Task = {
        id: old?.id || genId('t'),
        title: payload.title.trim(),
        staffIds: payload.staffIds,
        staffId: payload.staffIds[0],
        group: payload.group.trim(),
        start: payload.start,
        due: payload.due,
        desc: payload.desc.trim(),
        status: old?.status || 'Mới giao',
        priority: payload.priority,
        progress: old
          ? computeTaskProgress({
              staffIds: payload.staffIds,
              staffProgress: old.staffProgress,
              progress: old.progress,
            })
          : 0,
        staffProgress: old?.staffProgress || {},
        checklist: payload.checklist ?? old?.checklist ?? [],
        createdAt: old?.createdAt || Date.now(),
        updates: old?.updates || [],
      };

      const names = payload.staffIds.map((id) => staffName(id)).join(', ');
      setDb((prev) => {
        const nextTasks = isNew
          ? [nextTask, ...prev.tasks]
          : prev.tasks.map((t) => (t.id === nextTask.id ? nextTask : t));
        const withLog = appendActivity(
          `${isNew ? 'Giao' : 'Cập nhật'} nhiệm vụ: ${nextTask.title} cho ${names}`,
          { ...prev, tasks: nextTasks }
        );
        saveCachedDb(withLog);
        return withLog;
      });

      void firebaseSync.saveTask(nextTask, isNew);
      pushToast(isNew ? 'Đã giao nhiệm vụ mới' : 'Đã cập nhật nhiệm vụ', 'success');
      return true;
    },
    [appendActivity, isCommander, pushToast, staffName]
  );

  const duplicateTask = useCallback(
    (taskId: string) => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền nhân bản nhiệm vụ.', 'warning');
        return;
      }
      const orig = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!orig) return;
      const cloned: Task = {
        ...orig,
        id: genId('t'),
        title: `${orig.title} (Bản sao)`,
        start: localDateStr(),
        status: 'Mới giao',
        progress: 0,
        staffProgress: {},
        checklist: (orig.checklist || []).map((c) => ({
          id: genId('chk_'),
          text: c.text,
          done: false,
        })),
        createdAt: Date.now(),
        updates: [],
      };
      setDb((prev) => {
        const withLog = appendActivity(`Nhân bản nhiệm vụ: ${orig.title}`, {
          ...prev,
          tasks: [cloned, ...prev.tasks],
        });
        saveCachedDb(withLog);
        return withLog;
      });
      void firebaseSync.saveTask(cloned, true);
      setDetailTaskId(cloned.id);
      pushToast('Đã nhân bản nhiệm vụ mới', 'success');
    },
    [appendActivity, isCommander, pushToast]
  );

  const updateTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền chuyển trạng thái nhiệm vụ.', 'warning');
        return;
      }
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t || t.status === status) return;
      setDb((prev) => {
        const nextTasks = prev.tasks.map((x) => (x.id === taskId ? { ...x, status } : x));
        const withLog = appendActivity(
          `Chuyển trạng thái "${t.title}" sang ${status}`,
          { ...prev, tasks: nextTasks }
        );
        saveCachedDb(withLog);
        return withLog;
      });
      await firebaseSync.setTaskStatus(taskId, status);
      pushToast(`Đã chuyển sang "${status}"`, 'success');
    },
    [appendActivity, isCommander, pushToast]
  );

  const toggleTaskChecklistItem = useCallback(
    async (taskId: string, itemId: string) => {
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      const canEdit =
        isCommander || (isOfficerVerified && taskStaffIds(t).includes(activeOfficerId));
      if (!canEdit) {
        pushToast('Bạn không có quyền cập nhật đầu việc của nhiệm vụ này.', 'warning');
        return;
      }
      const actor = isCommander ? 'Chỉ huy' : staffName(activeOfficerId);
      const nextList: ChecklistItem[] = (t.checklist || []).map((c) => {
        if (c.id !== itemId) return c;
        const nextDone = !c.done;
        return {
          ...c,
          done: nextDone,
          doneBy: nextDone ? actor : undefined,
          doneAt: nextDone ? new Date().toISOString() : undefined,
        };
      });
      setDb((prev) => {
        const next = {
          ...prev,
          tasks: prev.tasks.map((x) => (x.id === taskId ? { ...x, checklist: nextList } : x)),
        };
        saveCachedDb(next);
        return next;
      });
      await firebaseSync.updateTaskChecklist(taskId, nextList);
    },
    [activeOfficerId, isCommander, isOfficerVerified, pushToast, staffName]
  );

  const addTaskChecklistItem = useCallback(
    async (taskId: string, text: string) => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền thêm đầu việc.', 'warning');
        return;
      }
      const clean = text.trim();
      if (!clean) return;
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      const nextList: ChecklistItem[] = [
        ...(t.checklist || []),
        { id: genId('chk_'), text: clean, done: false },
      ];
      setDb((prev) => {
        const next = {
          ...prev,
          tasks: prev.tasks.map((x) => (x.id === taskId ? { ...x, checklist: nextList } : x)),
        };
        saveCachedDb(next);
        return next;
      });
      await firebaseSync.updateTaskChecklist(taskId, nextList);
    },
    [isCommander, pushToast]
  );

  const removeTaskChecklistItem = useCallback(
    async (taskId: string, itemId: string) => {
      if (!isCommander) return;
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      const nextList = (t.checklist || []).filter((c) => c.id !== itemId);
      setDb((prev) => {
        const next = {
          ...prev,
          tasks: prev.tasks.map((x) => (x.id === taskId ? { ...x, checklist: nextList } : x)),
        };
        saveCachedDb(next);
        return next;
      });
      await firebaseSync.updateTaskChecklist(taskId, nextList);
    },
    [isCommander]
  );

  const bulkCompleteTasks = useCallback(
    async (taskIds: string[]) => {
      if (!isCommander || !taskIds.length) return;
      const idSet = new Set(taskIds);
      setDb((prev) => {
        const nextTasks = prev.tasks.map((x) =>
          idSet.has(x.id) ? { ...x, status: 'Hoàn thành' as TaskStatus } : x
        );
        const withLog = appendActivity(
          `Chỉ huy duyệt hoàn thành hàng loạt ${taskIds.length} nhiệm vụ`,
          { ...prev, tasks: nextTasks }
        );
        saveCachedDb(withLog);
        return withLog;
      });
      await firebaseSync.bulkUpdateTasks(taskIds, { status: 'Hoàn thành' });
      pushToast(`Đã duyệt hoàn thành ${taskIds.length} nhiệm vụ`, 'success');
    },
    [appendActivity, isCommander, pushToast]
  );

  const bulkSetPriority = useCallback(
    async (taskIds: string[], priority: TaskPriority) => {
      if (!isCommander || !taskIds.length) return;
      const idSet = new Set(taskIds);
      setDb((prev) => {
        const nextTasks = prev.tasks.map((x) =>
          idSet.has(x.id) ? { ...x, priority } : x
        );
        const withLog = appendActivity(
          `Cập nhật mức độ ưu tiên hàng loạt cho ${taskIds.length} nhiệm vụ`,
          { ...prev, tasks: nextTasks }
        );
        saveCachedDb(withLog);
        return withLog;
      });
      await firebaseSync.bulkUpdateTasks(taskIds, { priority });
      pushToast(`Đã cập nhật mức độ ưu tiên cho ${taskIds.length} nhiệm vụ`, 'success');
    },
    [appendActivity, isCommander, pushToast]
  );

  const bulkDeleteTasks = useCallback(
    (taskIds: string[]) => {
      if (!isCommander || !taskIds.length) return;
      openConfirm({
        title: `Xóa ${taskIds.length} nhiệm vụ đã chọn`,
        message: `Bạn có chắc muốn xóa vĩnh viễn ${taskIds.length} nhiệm vụ đã chọn? Thao tác này không thể hoàn tác.`,
        confirmLabel: `Xóa ${taskIds.length} nhiệm vụ`,
        tone: 'danger',
        onConfirm: async () => {
          const idSet = new Set(taskIds);
          setDb((prev) => {
            const nextTasks = prev.tasks.filter((x) => !idSet.has(x.id));
            const withLog = appendActivity(`Xóa hàng loạt ${taskIds.length} nhiệm vụ`, {
              ...prev,
              tasks: nextTasks,
            });
            saveCachedDb(withLog);
            return withLog;
          });
          if (detailTaskId && idSet.has(detailTaskId)) setDetailTaskId(null);
          await firebaseSync.bulkRemoveTasks(taskIds);
          pushToast(`Đã xóa ${taskIds.length} nhiệm vụ`, 'info');
        },
      });
    },
    [appendActivity, detailTaskId, isCommander, openConfirm, pushToast]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      if (!isCommander) return;
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      openConfirm({
        title: 'Xóa nhiệm vụ',
        message: `Bạn có chắc muốn xóa nhiệm vụ "${t.title}"? Toàn bộ lịch sử báo cáo của nhiệm vụ này sẽ bị xóa.`,
        confirmLabel: 'Xóa nhiệm vụ',
        tone: 'danger',
        onConfirm: () => {
          setDb((prev) => {
            const nextTasks = prev.tasks.filter((x) => x.id !== taskId);
            const withLog = appendActivity(`Xóa nhiệm vụ: ${t.title}`, {
              ...prev,
              tasks: nextTasks,
            });
            saveCachedDb(withLog);
            return withLog;
          });
          if (detailTaskId === taskId) setDetailTaskId(null);
          void firebaseSync.removeTask(taskId);
          pushToast('Đã xóa nhiệm vụ', 'info');
        },
      });
    },
    [appendActivity, detailTaskId, isCommander, openConfirm, pushToast]
  );

  const completeTask = useCallback(
    async (taskId: string) => {
      if (!isCommander) return;
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      setDb((prev) => {
        const nextTasks = prev.tasks.map((x) =>
          x.id === taskId ? { ...x, status: 'Hoàn thành' as TaskStatus } : x
        );
        const withLog = appendActivity(`Chỉ huy duyệt hoàn thành nhiệm vụ: ${t.title}`, {
          ...prev,
          tasks: nextTasks,
        });
        saveCachedDb(withLog);
        return withLog;
      });
      await firebaseSync.setTaskStatus(taskId, 'Hoàn thành');
      pushToast('Đã duyệt hoàn thành nhiệm vụ', 'success');
    },
    [appendActivity, isCommander, pushToast]
  );

  const reopenTask = useCallback(
    async (taskId: string) => {
      if (!isCommander) return;
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      if (!t) return;
      setDb((prev) => {
        const nextTasks = prev.tasks.map((x) =>
          x.id === taskId ? { ...x, status: 'Đang thực hiện' as TaskStatus } : x
        );
        const withLog = appendActivity(`Chỉ huy mở lại nhiệm vụ: ${t.title}`, {
          ...prev,
          tasks: nextTasks,
        });
        saveCachedDb(withLog);
        return withLog;
      });
      await firebaseSync.setTaskStatus(taskId, 'Đang thực hiện');
      pushToast('Đã mở lại nhiệm vụ', 'info');
    },
    [appendActivity, isCommander, pushToast]
  );

  const submitProgressReport = useCallback(
    async (payload: ReportPayload): Promise<boolean> => {
      const t = dbRef.current.tasks.find((x) => x.id === payload.taskId);
      if (!t) return false;
      if (!isOfficerVerified) {
        pushToast('Phiên xác thực cán bộ không hợp lệ. Vui lòng nhập mật khẩu.', 'error');
        return false;
      }
      const reportingStaff = activeOfficerId;
      if (!reportingStaff || !taskStaffIds(t).includes(reportingStaff)) {
        pushToast('Nhiệm vụ không thuộc phạm vi phân công của bạn.', 'error');
        return false;
      }

      const p = Math.max(0, Math.min(100, Number(payload.progress) || 0));
      const newUpdate: TaskUpdate = {
        id: genId('u'),
        staffId: reportingStaff,
        date: new Date().toISOString(),
        progress: p,
        content: payload.content.trim(),
        obstacle: payload.obstacle.trim(),
        attachments: payload.attachments,
        directives: [],
        directive: '',
        by: staffName(reportingStaff),
      };

      const nextSp = { ...(t.staffProgress || {}), [safeKey(reportingStaff)]: p };
      const ids = taskStaffIds(t);
      const nextOverall = computeTaskProgress({
        staffIds: ids,
        staffProgress: nextSp,
        progress: p,
      });
      let nextStatus = t.status;
      if (nextStatus !== 'Hoàn thành') {
        const allDone = ids.length > 0 && ids.every((id) => (Number(nextSp[id]) || 0) >= 100);
        nextStatus = allDone ? 'Chờ chỉ huy' : 'Đang thực hiện';
      }

      const nextTaskSnapshot: Task = {
        ...t,
        staffProgress: nextSp,
        progress: nextOverall,
        status: nextStatus,
        updates: [...(t.updates || []), newUpdate],
      };

      try {
        const candidateDb: DbState = {
          ...dbRef.current,
          tasks: dbRef.current.tasks.map((x) => (x.id === t.id ? nextTaskSnapshot : x)),
        };
        localStorage.setItem(CACHE_KEY, JSON.stringify(candidateDb));
      } catch {
        pushToast(
          'Không đủ dung lượng bộ nhớ trình duyệt. Hãy giảm dung lượng tệp đính kèm.',
          'error'
        );
        return false;
      }

      setDb((prev) => {
        const nextTasks = prev.tasks.map((x) => (x.id === t.id ? nextTaskSnapshot : x));
        const withLog = appendActivity(
          `${staffName(reportingStaff)} báo cáo tiến độ (${p}%): ${t.title}`,
          { ...prev, tasks: nextTasks }
        );
        saveCachedDb(withLog);
        return withLog;
      });

      pushToast(`Đã gửi báo cáo riêng của ${staffName(reportingStaff)}`, 'success');

      const synced = await firebaseSync.addReport(t, newUpdate, reportingStaff, p);
      if (
        synced.progress !== nextOverall ||
        synced.status !== nextStatus
      ) {
        setDb((prev) => {
          const nextTasks = prev.tasks.map((x) =>
            x.id === t.id
              ? { ...x, progress: synced.progress, status: synced.status }
              : x
          );
          const next = { ...prev, tasks: nextTasks };
          saveCachedDb(next);
          return next;
        });
      }
      return true;
    },
    [activeOfficerId, appendActivity, isOfficerVerified, pushToast, staffName]
  );

  const submitDirective = useCallback(
    async (taskId: string, updateId: string, content: string): Promise<boolean> => {
      if (!isCommander) {
        pushToast('Chỉ chế độ chỉ huy đã xác thực mới được ghi ý kiến chỉ đạo.', 'error');
        return false;
      }
      const trimmed = content.trim();
      if (!trimmed) {
        pushToast('Vui lòng nhập nội dung chỉ đạo.', 'warning');
        return false;
      }
      const t = dbRef.current.tasks.find((x) => x.id === taskId);
      const u = t?.updates.find((x) => x.id === updateId);
      if (!t || !u) return false;

      const dirObj: Directive = {
        id: genId('d'),
        date: new Date().toISOString(),
        content: trimmed,
        by: 'Chỉ huy',
      };
      const nextStatus: TaskStatus = t.status === 'Hoàn thành' ? 'Hoàn thành' : 'Đang thực hiện';

      setDb((prev) => {
        const nextTasks = prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          return {
            ...task,
            status: nextStatus,
            updates: task.updates.map((upd) =>
              upd.id === updateId
                ? { ...upd, directives: [...upd.directives, dirObj] }
                : upd
            ),
          };
        });
        const withLog = appendActivity(`Chỉ huy chỉ đạo tiếp theo: ${t.title}`, {
          ...prev,
          tasks: nextTasks,
        });
        saveCachedDb(withLog);
        return withLog;
      });

      await firebaseSync.addDirective(taskId, updateId, dirObj, nextStatus);
      pushToast('Đã ghi ý kiến chỉ đạo tiếp theo', 'success');
      return true;
    },
    [appendActivity, isCommander, pushToast]
  );

  const saveStaff = useCallback(
    async (payload: StaffFormPayload): Promise<boolean> => {
      if (!isCommander) {
        pushToast('Không có quyền chỉnh sửa danh sách cán bộ.', 'error');
        return false;
      }
      const old = payload.id
        ? dbRef.current.staff.find((s) => s.id === payload.id)
        : undefined;
      const isNew = !old;
      const nextStaff: Staff = {
        id: old?.id || genId('s'),
        name: payload.name.trim(),
        position: payload.position.trim(),
        group: payload.group.trim(),
        active: payload.active,
        passwordHash: old?.passwordHash || '',
        createdAt: old?.createdAt || Date.now(),
      };

      setDb((prev) => {
        const nextList = isNew
          ? [...prev.staff, nextStaff]
          : prev.staff.map((x) => (x.id === nextStaff.id ? nextStaff : x));
        const withLog = appendActivity(
          `${isNew ? 'Thêm' : 'Sửa'} hồ sơ cán bộ: ${nextStaff.name}`,
          { ...prev, staff: nextList }
        );
        saveCachedDb(withLog);
        return withLog;
      });

      await firebaseSync.saveStaff(nextStaff, isNew);
      pushToast(isNew ? 'Đã thêm hồ sơ cán bộ' : 'Đã cập nhật hồ sơ cán bộ', 'success');
      return true;
    },
    [appendActivity, isCommander, pushToast]
  );

  const deleteStaff = useCallback(
    (staffId: string) => {
      if (!isCommander) return;
      const s = dbRef.current.staff.find((x) => x.id === staffId);
      if (!s) return;
      openConfirm({
        title: 'Xóa hồ sơ cán bộ',
        message: `Xóa cán bộ "${s.name}" khỏi danh sách? Các nhiệm vụ cũ vẫn giữ lịch sử mã cán bộ.`,
        confirmLabel: 'Xóa cán bộ',
        tone: 'danger',
        onConfirm: () => {
          setDb((prev) => {
            const nextList = prev.staff.filter((x) => x.id !== staffId);
            const withLog = appendActivity(`Xóa cán bộ khỏi danh sách: ${s.name}`, {
              ...prev,
              staff: nextList,
            });
            saveCachedDb(withLog);
            return withLog;
          });
          if (selectedOfficerId === staffId) {
            setSelectedOfficerId('');
            setAuthenticatedOfficerId('');
            localStorage.removeItem(OFFICER_KEY);
          }
          void firebaseSync.removeStaff(staffId);
          pushToast(`Đã xóa cán bộ ${s.name}`, 'info');
        },
      });
    },
    [appendActivity, isCommander, openConfirm, pushToast, selectedOfficerId]
  );

  const resetOfficerPassword = useCallback(
    (staffId: string) => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền đặt lại mật khẩu cán bộ.', 'error');
        return;
      }
      const s = dbRef.current.staff.find((x) => x.id === staffId);
      if (!s) return;
      openConfirm({
        title: 'Đặt lại mật khẩu cá nhân',
        message: `Đặt lại (xóa) mật khẩu cá nhân của cán bộ "${s.name}"? Lần đăng nhập tiếp theo cán bộ sẽ được tạo mật khẩu mới.`,
        confirmLabel: 'Đặt lại mật khẩu',
        tone: 'primary',
        onConfirm: async () => {
          setDb((prev) => {
            const nextList = prev.staff.map((x) =>
              x.id === staffId ? { ...x, passwordHash: '' } : x
            );
            const withLog = appendActivity(
              `Chỉ huy đặt lại mật khẩu cá nhân của cán bộ: ${s.name}`,
              { ...prev, staff: nextList }
            );
            saveCachedDb(withLog);
            return withLog;
          });
          if (authenticatedOfficerId === staffId) {
            setAuthenticatedOfficerId('');
          }
          await firebaseSync.setOfficerPassword(staffId, '', false);
          pushToast(`Đã đặt lại mật khẩu của ${s.name}`, 'success');
        },
      });
    },
    [appendActivity, authenticatedOfficerId, isCommander, openConfirm, pushToast]
  );

  const changeCommanderPassword = useCallback(
    async (
      oldPass: string,
      newPass: string,
      confirmPass: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!commanderAuthenticated) {
        return { ok: false, error: 'Vui lòng đăng nhập chế độ chỉ huy.' };
      }
      if (newPass.length < 8) {
        return { ok: false, error: 'Mật khẩu mới phải có ít nhất 8 ký tự.' };
      }
      if (newPass !== confirmPass) {
        return { ok: false, error: 'Mật khẩu nhập lại không khớp.' };
      }
      try {
        const oldHash = await digestPassword(oldPass);
        if (oldHash !== commanderPassHash) {
          return { ok: false, error: 'Mật khẩu hiện tại không chính xác.' };
        }
        const nextHash = await digestPassword(newPass);
        localStorage.setItem(PASS_KEY, nextHash);
        setCommanderPassHash(nextHash);
        await firebaseSync.setCommanderPassword(nextHash, false);
        pushToast('Đã đổi mật khẩu chỉ huy thành công', 'success');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : 'Không thể cập nhật mật khẩu trên trình duyệt này.',
        };
      }
    },
    [commanderAuthenticated, commanderPassHash, pushToast]
  );

  const changeOfficerPassword = useCallback(
    async (
      oldPass: string,
      newPass: string,
      confirmPass: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isOfficerVerified) {
        return { ok: false, error: 'Vui lòng xác thực tài khoản cán bộ trước.' };
      }
      const staff = dbRef.current.staff.find((s) => s.id === selectedOfficerId);
      if (!staff) return { ok: false, error: 'Không tìm thấy cán bộ.' };
      if (newPass.length < 6) {
        return { ok: false, error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' };
      }
      if (newPass !== confirmPass) {
        return { ok: false, error: 'Mật khẩu mới nhập lại không khớp.' };
      }
      try {
        if ((await digestPassword(oldPass)) !== staff.passwordHash) {
          return { ok: false, error: 'Mật khẩu hiện tại không chính xác.' };
        }
        const nextHash = await digestPassword(newPass);
        setDb((prev) => {
          const nextList = prev.staff.map((x) =>
            x.id === staff.id ? { ...x, passwordHash: nextHash } : x
          );
          const withLog = appendActivity(
            `Cán bộ ${staff.name} đã đổi mật khẩu cá nhân`,
            { ...prev, staff: nextList }
          );
          saveCachedDb(withLog);
          return withLog;
        });
        await firebaseSync.setOfficerPassword(staff.id, nextHash, false);
        pushToast('Đã cập nhật mật khẩu cá nhân thành công', 'success');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : 'Không thể cập nhật mật khẩu trên trình duyệt này.',
        };
      }
    },
    [appendActivity, isOfficerVerified, pushToast, selectedOfficerId]
  );

  const exportBackup = useCallback(() => {
    exportJsonBackup(dbRef.current);
    pushToast('Đã tải tệp sao lưu JSON', 'success');
  }, [pushToast]);

  const importBackupJson = useCallback(
    (fileText: string): boolean => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền nhập bản sao lưu lên hệ thống.', 'error');
        return false;
      }
      try {
        const parsed = JSON.parse(fileText) as Record<string, unknown>;
        if (!Array.isArray(parsed.staff) || !Array.isArray(parsed.tasks)) {
          throw new Error('Invalid format');
        }
        const normalized = normalizeDb(parsed);
        openConfirm({
          title: 'Khôi phục dữ liệu từ bản sao lưu',
          message: `Tệp chứa ${normalized.staff.length} cán bộ và ${normalized.tasks.length} nhiệm vụ. Thao tác này sẽ thay thế dữ liệu hiện tại trên bản Enterprise. Tiếp tục?`,
          confirmLabel: 'Khôi phục dữ liệu',
          tone: 'primary',
          onConfirm: async () => {
            setDb(normalized);
            setAuthenticatedOfficerId('');
            saveCachedDb(normalized);
            await firebaseSync.replaceWorkspaceData(normalized);
            pushToast('Đã khôi phục dữ liệu thành công', 'success');
          },
        });
        return true;
      } catch {
        pushToast('Tệp không đúng định dạng sao lưu của ứng dụng.', 'error');
        return false;
      }
    },
    [isCommander, openConfirm, pushToast]
  );

  const importFromLegacyCloud = useCallback(
    async (includeCommanderPassword: boolean) => {
      if (!isCommander) {
        pushToast('Chỉ chỉ huy mới có quyền sao chép dữ liệu từ bản cũ.', 'error');
        return;
      }
      try {
        const legacy = await firebaseSync.fetchLegacyCloudData();
        if (!legacy) {
          pushToast('Không tìm thấy dữ liệu trên bản cũ (cax_cuu_an_v2).', 'warning');
          return;
        }
        openConfirm({
          title: 'Sao chép dữ liệu từ bản cũ (Chỉ đọc)',
          message: `Đã đọc từ nhánh "${legacy.source}": ${legacy.db.staff.length} cán bộ, ${legacy.db.tasks.length} nhiệm vụ. Thao tác này chỉ sao chép sang nhánh Enterprise mới và hoàn toàn không ảnh hưởng web GitHub Pages cũ. Tiếp tục?`,
          confirmLabel: 'Sao chép sang bản Enterprise',
          tone: 'primary',
          onConfirm: async () => {
            setDb(legacy.db);
            setAuthenticatedOfficerId('');
            saveCachedDb(legacy.db);
            if (includeCommanderPassword && legacy.commanderPasswordHash) {
              localStorage.setItem(PASS_KEY, legacy.commanderPasswordHash);
              setCommanderPassHash(legacy.commanderPasswordHash);
              await firebaseSync.replaceWorkspaceData(
                legacy.db,
                legacy.commanderPasswordHash
              );
            } else {
              await firebaseSync.replaceWorkspaceData(legacy.db);
            }
            pushToast(
              `Đã sao chép ${legacy.db.tasks.length} nhiệm vụ và ${legacy.db.staff.length} cán bộ từ bản cũ.`,
              'success'
            );
          },
        });
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'Lỗi khi đọc dữ liệu từ bản cũ.',
          'error'
        );
      }
    },
    [isCommander, openConfirm, pushToast]
  );

  const resetSampleData = useCallback(() => {
    if (!isCommander) {
      pushToast('Chỉ chỉ huy mới có quyền khởi tạo lại dữ liệu.', 'error');
      return;
    }
    openConfirm({
      title: 'Khởi tạo lại dữ liệu mẫu',
      message:
        'Xóa toàn bộ dữ liệu công việc hiện tại trên bản Enterprise và tạo lại dữ liệu minh họa? Mật khẩu chỉ huy không bị thay đổi.',
      confirmLabel: 'Khởi tạo lại',
      tone: 'danger',
      onConfirm: async () => {
        const fresh = normalizeDb(sampleDb());
        setDb(fresh);
        setSelectedOfficerId('');
        setAuthenticatedOfficerId('');
        localStorage.removeItem(OFFICER_KEY);
        saveCachedDb(fresh);
        await firebaseSync.replaceWorkspaceData(fresh);
        pushToast('Đã khởi tạo lại dữ liệu mẫu', 'info');
      },
    });
  }, [isCommander, openConfirm, pushToast]);

  const reconnectCloud = useCallback(() => {
    void firebaseSync.reconnect();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      syncState,
      syncError,
      initialSyncDone,
      hasLocalCache,
      lastSyncedAt,
      currentPage,
      setCurrentPage,
      pendingTaskFilter,
      navigateToTasks,
      clearPendingTaskFilter,
      globalSearch,
      setGlobalSearch,
      commandPaletteOpen,
      setCommandPaletteOpen,
      role,
      commanderAuthenticated,
      isCommander,
      commanderPassHash,
      selectedOfficerId,
      authenticatedOfficerId,
      isOfficerVerified,
      activeOfficerId,
      requestSwitchRole,
      logoutCommander,
      commanderAuthModal,
      closeCommanderAuthModal,
      submitCommanderAuth,
      officerAuthModal,
      openOfficerAuthModal,
      closeOfficerAuthModal,
      submitOfficerAuth,
      selectOfficerIdentity,
      logoutOfficer,
      officerChangeModalOpen,
      setOfficerChangeModalOpen,
      taskFormModal,
      openTaskForm,
      closeTaskForm,
      staffFormModal,
      openStaffForm,
      closeStaffForm,
      reportModalTaskId,
      openReportModal,
      closeReportModal,
      detailTaskId,
      openTaskDetail,
      closeTaskDetail,
      lightboxImage,
      openLightbox,
      closeLightbox,
      toasts,
      pushToast,
      dismissToast,
      confirmState,
      openConfirm,
      closeConfirm,
      staffName,
      saveTask,
      duplicateTask,
      updateTaskStatus,
      toggleTaskChecklistItem,
      addTaskChecklistItem,
      removeTaskChecklistItem,
      bulkCompleteTasks,
      bulkSetPriority,
      bulkDeleteTasks,
      deleteTask,
      completeTask,
      reopenTask,
      submitProgressReport,
      submitDirective,
      saveStaff,
      deleteStaff,
      resetOfficerPassword,
      changeCommanderPassword,
      changeOfficerPassword,
      exportBackup,
      importBackupJson,
      importFromLegacyCloud,
      resetSampleData,
      reconnectCloud,
    }),
    [
      db,
      syncState,
      syncError,
      initialSyncDone,
      hasLocalCache,
      lastSyncedAt,
      currentPage,
      pendingTaskFilter,
      navigateToTasks,
      clearPendingTaskFilter,
      globalSearch,
      commandPaletteOpen,
      role,
      commanderAuthenticated,
      isCommander,
      commanderPassHash,
      selectedOfficerId,
      authenticatedOfficerId,
      isOfficerVerified,
      activeOfficerId,
      requestSwitchRole,
      logoutCommander,
      commanderAuthModal,
      closeCommanderAuthModal,
      submitCommanderAuth,
      officerAuthModal,
      openOfficerAuthModal,
      closeOfficerAuthModal,
      submitOfficerAuth,
      selectOfficerIdentity,
      logoutOfficer,
      officerChangeModalOpen,
      taskFormModal,
      openTaskForm,
      closeTaskForm,
      staffFormModal,
      openStaffForm,
      closeStaffForm,
      reportModalTaskId,
      openReportModal,
      closeReportModal,
      detailTaskId,
      openTaskDetail,
      closeTaskDetail,
      lightboxImage,
      openLightbox,
      closeLightbox,
      toasts,
      pushToast,
      dismissToast,
      confirmState,
      openConfirm,
      closeConfirm,
      staffName,
      saveTask,
      duplicateTask,
      updateTaskStatus,
      toggleTaskChecklistItem,
      addTaskChecklistItem,
      removeTaskChecklistItem,
      bulkCompleteTasks,
      bulkSetPriority,
      bulkDeleteTasks,
      deleteTask,
      completeTask,
      reopenTask,
      submitProgressReport,
      submitDirective,
      saveStaff,
      deleteStaff,
      resetOfficerPassword,
      changeCommanderPassword,
      changeOfficerPassword,
      exportBackup,
      importBackupJson,
      importFromLegacyCloud,
      resetSampleData,
      reconnectCloud,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
