import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  child,
  get,
  getDatabase,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update,
  type Database,
  type DatabaseReference,
  type Unsubscribe,
} from 'firebase/database';
import type {
  ActivityEntry,
  ChecklistItem,
  DbState,
  Directive,
  Staff,
  SyncState,
  Task,
  TaskPriority,
  TaskStatus,
  TaskUpdate,
} from '../types/domain';
import { safeKey } from '../utils/format';
import {
  computeTaskProgress,
  normalizeDb,
  serializeDbForCloud,
  serializeTaskForCloud,
  serializeUpdateForCloud,
  taskStaffIds,
} from '../utils/normalize';

export const CLOUD_ROOT =
  (import.meta.env.VITE_FIREBASE_ROOT as string | undefined)?.trim() ||
  'cax_cuu_an_enterprise_v1';

// Read-only fallback nodes from the legacy HTML app; NEVER write to these paths.
const LEGACY_V2_ROOT = 'cax_cuu_an_v2';
const LEGACY_V1_ROOT = 'cax_cuu_an_data';

const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ||
    'AIzaSyBsWR6PJkb4wF_La1PU7sOJyPM5YTNNa7w',
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() ||
    'dieuhanhchiendich.firebaseapp.com',
  databaseURL:
    (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined)?.trim() ||
    'https://dieuhanhchiendich-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ||
    'dieuhanhchiendich',
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() ||
    'dieuhanhchiendich.firebasestorage.app',
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() ||
    '604450916960',
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() ||
    '1:604450916960:web:c7e89729eb9d61ecbd9906',
};

export interface SyncCallbacks {
  getInitialDb: () => DbState;
  getInitialCommanderHash: () => string;
  onCloudData: (nextDb: DbState, commanderHash: string) => void;
  onSyncStateChange: (state: SyncState, detail?: string) => void;
  onErrorToast: (msg: string) => void;
}

export interface PasswordMutationResult {
  ok: boolean;
  conflict: boolean;
  existingHash?: string;
}

export interface LegacyImportPayload {
  db: DbState;
  commanderPasswordHash: string;
  source: string;
}

class FirebaseSyncService {
  private app: FirebaseApp | null = null;
  private rtdb: Database | null = null;
  private rootRef: DatabaseReference | null = null;
  private unsubValue: Unsubscribe | null = null;
  private unsubConnected: Unsubscribe | null = null;
  private callbacks: SyncCallbacks | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;

  private ensureDb(): Database | null {
    if (this.rtdb) return this.rtdb;
    try {
      const existing = getApps();
      this.app = existing.length ? existing[0] : initializeApp(firebaseConfig);
      this.rtdb = getDatabase(this.app);
      this.rootRef = ref(this.rtdb, CLOUD_ROOT);
      return this.rtdb;
    } catch (err) {
      console.error('Firebase init failed:', err);
      return null;
    }
  }

  private handleWriteError(err: unknown): void {
    console.error('Firebase write error:', err);
    const message = err instanceof Error ? err.message : 'Lỗi ghi dữ liệu lên máy chủ';
    this.callbacks?.onSyncStateChange('error', message);
    this.callbacks?.onErrorToast(
      `Cảnh báo: Không đồng bộ được lên máy chủ (${message}). Vui lòng kiểm tra kết nối.`
    );
  }

  public isReady(): boolean {
    return this.ready;
  }

  public async bootstrap(callbacks: SyncCallbacks): Promise<void> {
    this.callbacks = callbacks;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      callbacks.onSyncStateChange('connecting');
      const rtdb = this.ensureDb();
      if (!rtdb || !this.rootRef) {
        this.ready = true;
        callbacks.onSyncStateChange('error', 'Không khởi tạo được kết nối Firebase');
        return;
      }

      if (this.unsubConnected) this.unsubConnected();
      if (this.unsubValue) this.unsubValue();

      const connectedRef = ref(rtdb, '.info/connected');
      this.unsubConnected = onValue(connectedRef, (snap) => {
        if (!this.ready) return;
        if (snap.val() === true) {
          callbacks.onSyncStateChange('online');
        } else {
          callbacks.onSyncStateChange('offline', 'Mất kết nối tới máy chủ Firebase');
        }
      });

      try {
        const snap = await Promise.race([
          get(this.rootRef),
          new Promise<never>((_, rej) =>
            setTimeout(() => rej(new Error('Quá thời gian chờ kết nối máy chủ (8s)')), 8000)
          ),
        ]);

        const val = snap.val() as Record<string, unknown> | null;
        if (val && (val.staff || val.tasks || val.commanderPasswordHash)) {
          const nextDb = normalizeDb(val);
          const hash =
            typeof val.commanderPasswordHash === 'string' ? val.commanderPasswordHash : '';
          callbacks.onCloudData(nextDb, hash);
          callbacks.onSyncStateChange('online');
        } else {
          const initialPayload = serializeDbForCloud(
            callbacks.getInitialDb(),
            callbacks.getInitialCommanderHash()
          );
          const tx = await runTransaction(this.rootRef, (cur) => {
            if (
              cur &&
              typeof cur === 'object' &&
              (cur.staff || cur.tasks || cur.commanderPasswordHash)
            ) {
              return undefined;
            }
            return initialPayload;
          });
          const finalVal = (tx.snapshot?.val() || initialPayload) as Record<string, unknown>;
          const nextDb = normalizeDb(finalVal);
          const hash =
            typeof finalVal.commanderPasswordHash === 'string'
              ? finalVal.commanderPasswordHash
              : '';
          callbacks.onCloudData(nextDb, hash);
          callbacks.onSyncStateChange('online');
        }

        this.unsubValue = onValue(
          this.rootRef,
          (liveSnap) => {
            if (liveSnap.exists()) {
              const val = liveSnap.val() as Record<string, unknown>;
              const nextDb = normalizeDb(val);
              const hash =
                typeof val.commanderPasswordHash === 'string'
                  ? val.commanderPasswordHash
                  : '';
              callbacks.onCloudData(nextDb, hash);
            }
            callbacks.onSyncStateChange('online');
          },
          (err) => {
            console.error('Firebase read error:', err);
            callbacks.onSyncStateChange('error', err.message || 'Lỗi đọc dữ liệu trực tuyến');
          }
        );

        this.ready = true;
      } catch (err) {
        console.error('Firebase bootstrap failed:', err);
        this.ready = true;
        const msg = err instanceof Error ? err.message : 'Không thể kết nối Firebase';
        callbacks.onSyncStateChange('error', msg);
        callbacks.onErrorToast(
          'Không kết nối được máy chủ đồng bộ. Đang dùng dữ liệu bộ nhớ tạm trên thiết bị.'
        );
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  public async reconnect(): Promise<void> {
    if (!this.callbacks) return;
    this.ready = false;
    await this.bootstrap(this.callbacks);
  }

  public disconnect(): void {
    if (this.unsubValue) {
      this.unsubValue();
      this.unsubValue = null;
    }
    if (this.unsubConnected) {
      this.unsubConnected();
      this.unsubConnected = null;
    }
  }

  public async setCommanderPassword(
    hash: string,
    isInitial: boolean
  ): Promise<PasswordMutationResult> {
    if (!this.rootRef) return { ok: true, conflict: false };
    const passRef = child(this.rootRef, 'commanderPasswordHash');
    try {
      if (isInitial) {
        let conflictHash = '';
        const tx = await runTransaction(passRef, (cur) => {
          if (cur) {
            conflictHash = String(cur);
            return undefined;
          }
          return hash;
        });
        if (!tx.committed) {
          const snap = await get(passRef);
          const existing = (snap.val() as string | null) || conflictHash;
          if (existing) return { ok: false, conflict: true, existingHash: existing };
        }
        return { ok: true, conflict: false };
      }
      await set(passRef, hash);
      return { ok: true, conflict: false };
    } catch (err) {
      this.handleWriteError(err);
      return { ok: false, conflict: false };
    }
  }

  public async setOfficerPassword(
    staffId: string,
    hash: string,
    isInitial: boolean
  ): Promise<PasswordMutationResult> {
    if (!this.rootRef) return { ok: true, conflict: false };
    const passRef = child(this.rootRef, `staff/${safeKey(staffId)}/passwordHash`);
    try {
      if (isInitial) {
        let conflictHash = '';
        const tx = await runTransaction(passRef, (cur) => {
          if (cur) {
            conflictHash = String(cur);
            return undefined;
          }
          return hash;
        });
        if (!tx.committed) {
          const snap = await get(passRef);
          const existing = (snap.val() as string | null) || conflictHash;
          if (existing) return { ok: false, conflict: true, existingHash: existing };
        }
        return { ok: true, conflict: false };
      }
      await set(passRef, hash);
      return { ok: true, conflict: false };
    } catch (err) {
      this.handleWriteError(err);
      return { ok: false, conflict: false };
    }
  }

  public async saveStaff(staffObj: Staff, isNew: boolean): Promise<void> {
    if (!this.rootRef) return;
    const sRef = child(this.rootRef, `staff/${staffObj.id}`);
    try {
      if (isNew) {
        await set(sRef, staffObj);
      } else {
        await update(sRef, {
          id: staffObj.id,
          name: staffObj.name,
          position: staffObj.position,
          group: staffObj.group,
          active: staffObj.active,
        });
      }
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async removeStaff(staffId: string): Promise<void> {
    if (!this.rootRef) return;
    try {
      await remove(child(this.rootRef, `staff/${safeKey(staffId)}`));
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async saveTask(taskObj: Task, isNew: boolean): Promise<void> {
    if (!this.rootRef) return;
    const tRef = child(this.rootRef, `tasks/${taskObj.id}`);
    try {
      if (isNew) {
        await set(tRef, serializeTaskForCloud(taskObj));
      } else {
        await update(tRef, {
          title: taskObj.title,
          staffIds: taskObj.staffIds,
          staffId: taskObj.staffId,
          group: taskObj.group,
          start: taskObj.start,
          due: taskObj.due,
          desc: taskObj.desc,
          priority: taskObj.priority,
          checklist: (taskObj.checklist || []).map((c) => ({
            id: c.id,
            text: c.text,
            done: Boolean(c.done),
            ...(c.doneBy ? { doneBy: c.doneBy } : {}),
            ...(c.doneAt ? { doneAt: c.doneAt } : {}),
          })),
        });
      }
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async updateTaskChecklist(
    taskId: string,
    checklist: ChecklistItem[]
  ): Promise<void> {
    if (!this.rootRef) return;
    try {
      const clean = checklist.map((c) => ({
        id: c.id,
        text: c.text,
        done: Boolean(c.done),
        ...(c.doneBy ? { doneBy: c.doneBy } : {}),
        ...(c.doneAt ? { doneAt: c.doneAt } : {}),
      }));
      await set(child(this.rootRef, `tasks/${safeKey(taskId)}/checklist`), clean);
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async bulkUpdateTasks(
    taskIds: string[],
    patch: Partial<{ status: TaskStatus; priority: TaskPriority }>
  ): Promise<void> {
    if (!this.rootRef || !taskIds.length) return;
    try {
      const updates: Record<string, unknown> = {};
      taskIds.forEach((id) => {
        const k = safeKey(id);
        if (patch.status !== undefined) updates[`tasks/${k}/status`] = patch.status;
        if (patch.priority !== undefined) updates[`tasks/${k}/priority`] = patch.priority;
      });
      if (Object.keys(updates).length) await update(this.rootRef, updates);
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async bulkRemoveTasks(taskIds: string[]): Promise<void> {
    if (!this.rootRef || !taskIds.length) return;
    try {
      const updates: Record<string, null> = {};
      taskIds.forEach((id) => {
        updates[`tasks/${safeKey(id)}`] = null;
      });
      await update(this.rootRef, updates);
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async removeTask(taskId: string): Promise<void> {
    if (!this.rootRef) return;
    try {
      await remove(child(this.rootRef, `tasks/${safeKey(taskId)}`));
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async setTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
    if (!this.rootRef) return;
    try {
      await update(child(this.rootRef, `tasks/${safeKey(taskId)}`), { status });
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async addReport(
    taskObj: Task,
    updateObj: TaskUpdate,
    staffId: string,
    myProgress: number
  ): Promise<{ progress: number; status: TaskStatus }> {
    const ids = taskStaffIds(taskObj);
    const localSp = { ...(taskObj.staffProgress || {}), [safeKey(staffId)]: myProgress };
    const localOverall = computeTaskProgress({
      staffIds: ids,
      staffProgress: localSp,
      progress: myProgress,
    });
    let localStatus = taskObj.status;
    if (localStatus !== 'Hoàn thành') {
      const allDone = ids.length > 0 && ids.every((id) => (Number(localSp[id]) || 0) >= 100);
      localStatus = allDone ? 'Chờ chỉ huy' : 'Đang thực hiện';
    }

    if (!this.rootRef) return { progress: localOverall, status: localStatus };

    const tRef = child(this.rootRef, `tasks/${taskObj.id}`);
    try {
      await update(tRef, {
        [`updates/${updateObj.id}`]: serializeUpdateForCloud(updateObj),
        [`staffProgress/${safeKey(staffId)}`]: myProgress,
      });

      const spSnap = await get(child(tRef, 'staffProgress'));
      const mergedSp = (spSnap.val() as Record<string, number> | null) || localSp;
      const overall = computeTaskProgress({
        staffIds: ids,
        staffProgress: mergedSp,
        progress: myProgress,
      });
      let nextStatus = taskObj.status;
      if (nextStatus !== 'Hoàn thành') {
        const allDone = ids.length > 0 && ids.every((id) => (Number(mergedSp[id]) || 0) >= 100);
        nextStatus = allDone ? 'Chờ chỉ huy' : 'Đang thực hiện';
      }
      await update(tRef, { progress: overall, status: nextStatus });
      return { progress: overall, status: nextStatus };
    } catch (err) {
      this.handleWriteError(err);
      return { progress: localOverall, status: localStatus };
    }
  }

  public async addDirective(
    taskId: string,
    updateId: string,
    directiveObj: Directive,
    nextStatus: TaskStatus
  ): Promise<void> {
    if (!this.rootRef) return;
    try {
      await update(child(this.rootRef, `tasks/${safeKey(taskId)}`), {
        [`updates/${safeKey(updateId)}/directives/${directiveObj.id}`]: directiveObj,
        status: nextStatus,
      });
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async pushActivity(entry: ActivityEntry, pruneIds: string[] = []): Promise<void> {
    if (!this.rootRef) return;
    try {
      const patch: Record<string, unknown> = {
        [`activity/${entry.id}`]: entry,
      };
      pruneIds.forEach((oldId) => {
        patch[`activity/${safeKey(oldId)}`] = null;
      });
      await update(this.rootRef, patch);
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async replaceWorkspaceData(
    nextDb: DbState,
    commanderHashOverride?: string
  ): Promise<void> {
    if (!this.rootRef) return;
    try {
      const payload = serializeDbForCloud(nextDb, commanderHashOverride ?? '');
      const patch: Record<string, unknown> = {
        staff: payload.staff,
        tasks: payload.tasks,
        activity: payload.activity,
      };
      if (commanderHashOverride !== undefined) {
        patch.commanderPasswordHash = commanderHashOverride;
      }
      await update(this.rootRef, patch);
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  /**
   * Read-only import from the legacy HTML app RTDB paths.
   * Strictly uses `get()` and NEVER modifies legacy nodes.
   */
  public async fetchLegacyCloudData(): Promise<LegacyImportPayload | null> {
    const rtdb = this.ensureDb();
    if (!rtdb) throw new Error('Không thể khởi tạo kết nối Firebase.');

    const v2Snap = await get(ref(rtdb, LEGACY_V2_ROOT));
    const v2Val = v2Snap.val() as Record<string, unknown> | null;
    if (v2Val && (v2Val.staff || v2Val.tasks || v2Val.commanderPasswordHash)) {
      return {
        db: normalizeDb(v2Val),
        commanderPasswordHash:
          typeof v2Val.commanderPasswordHash === 'string' ? v2Val.commanderPasswordHash : '',
        source: LEGACY_V2_ROOT,
      };
    }

    const v1Snap = await get(ref(rtdb, LEGACY_V1_ROOT));
    const v1Val = v1Snap.val() as Record<string, unknown> | null;
    if (v1Val && (typeof v1Val.cua_an_task_app_v1 === 'string' || v1Val.cua_an_commander_password_hash_v1)) {
      let parsed: unknown = {};
      if (typeof v1Val.cua_an_task_app_v1 === 'string') {
        parsed = JSON.parse(v1Val.cua_an_task_app_v1);
      }
      return {
        db: normalizeDb(parsed),
        commanderPasswordHash:
          typeof v1Val.cua_an_commander_password_hash_v1 === 'string'
            ? v1Val.cua_an_commander_password_hash_v1
            : '',
        source: LEGACY_V1_ROOT,
      };
    }

    return null;
  }
}

export const firebaseSync = new FirebaseSyncService();
