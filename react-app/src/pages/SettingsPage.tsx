import React, { useState } from 'react';
import {
  CloudDownload,
  Copy,
  Database,
  Download,
  HardDrive,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CLOUD_ROOT } from '../services/firebaseSync';
import { fmtDateTime } from '../utils/format';

type SettingsTab = 'sync' | 'security' | 'backup';

export const SettingsPage: React.FC = () => {
  const {
    isCommander,
    isOfficerVerified,
    activeOfficerId,
    staffName,
    syncState,
    syncError,
    lastSyncedAt,
    reconnectCloud,
    changeCommanderPassword,
    changeOfficerPassword,
    exportBackup,
    importBackupJson,
    importFromLegacyCloud,
    resetSampleData,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<SettingsTab>('sync');

  // Commander change pass state
  const [cmdOld, setCmdOld] = useState('');
  const [cmdNew, setCmdNew] = useState('');
  const [cmdConfirm, setCmdConfirm] = useState('');
  const [cmdErr, setCmdErr] = useState('');
  const [cmdBusy, setCmdBusy] = useState(false);

  // Officer change pass state
  const [offOld, setOffOld] = useState('');
  const [offNew, setOffNew] = useState('');
  const [offConfirm, setOffConfirm] = useState('');
  const [offErr, setOffErr] = useState('');
  const [offBusy, setOffBusy] = useState(false);

  // Legacy migration options
  const [copyLegacyPass, setCopyLegacyPass] = useState(false);
  const [legacyBusy, setLegacyBusy] = useState(false);

  const handleCmdPassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCmdErr('');
    setCmdBusy(true);
    try {
      const res = await changeCommanderPassword(cmdOld, cmdNew, cmdConfirm);
      if (res.ok) {
        setCmdOld('');
        setCmdNew('');
        setCmdConfirm('');
      } else {
        setCmdErr(res.error || 'Không thể cập nhật mật khẩu.');
      }
    } finally {
      setCmdBusy(false);
    }
  };

  const handleOffPassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOffErr('');
    setOffBusy(true);
    try {
      const res = await changeOfficerPassword(offOld, offNew, offConfirm);
      if (res.ok) {
        setOffOld('');
        setOffNew('');
        setOffConfirm('');
      } else {
        setOffErr(res.error || 'Không thể cập nhật mật khẩu.');
      }
    } finally {
      setOffBusy(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importBackupJson(String(reader.result || ''));
    };
    reader.onerror = () => {
      pushToast('Không đọc được tệp đã chọn.', 'error');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLegacyImport = async () => {
    setLegacyBusy(true);
    try {
      await importFromLegacyCloud(copyLegacyPass);
    } finally {
      setLegacyBusy(false);
    }
  };

  const copyRootPath = async () => {
    try {
      await navigator.clipboard.writeText(CLOUD_ROOT);
      pushToast(`Đã sao chép tên nhánh "${CLOUD_ROOT}"`, 'success');
    } catch {
      pushToast(`Nhánh RTDB: ${CLOUD_ROOT}`, 'info');
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'sync', label: 'Hệ thống & Đồng bộ', icon: <Database className="h-4 w-4" /> },
    { id: 'security', label: 'Bảo mật & Mật khẩu', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'backup', label: 'Sao lưu & Dữ liệu cũ', icon: <HardDrive className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Tab Navigation */}
      <div className="surface-card inline-flex flex-wrap gap-1 rounded-2xl p-1.5">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                active
                  ? 'bg-[#0F3D2E] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: System & Sync */}
      {tab === 'sync' && (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#0F3D2E] border border-emerald-200/70">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Kết nối Firebase Realtime Database (Enterprise)
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Mọi thay đổi nhiệm vụ, tiến độ và chỉ đạo được đồng bộ nguyên tử theo từng bản ghi, tách biệt với web GitHub Pages cũ.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={reconnectCloud}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Kết nối lại
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Trạng thái kết nối</div>
                <div className="mt-1 text-sm font-bold text-slate-900 capitalize">
                  {syncState === 'online'
                    ? 'Đang trực tuyến'
                    : syncState === 'connecting'
                    ? 'Đang kết nối...'
                    : syncState}
                </div>
                {syncError && <div className="mt-0.5 text-[11px] text-rose-600">{syncError}</div>}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Nhánh dữ liệu RTDB</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-xs font-bold text-[#0F3D2E]">
                    {CLOUD_ROOT}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyRootPath()}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    title="Sao chép tên nhánh"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Đồng bộ gần nhất</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {lastSyncedAt ? fmtDateTime(lastSyncedAt) : 'Chưa ghi nhận'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Security & Passwords */}
      {tab === 'security' && (
        <div className="space-y-5">
          {isCommander ? (
            <div className="surface-card rounded-2xl p-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#0F3D2E]" />
                Đổi mật khẩu chế độ Chỉ huy
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Đổi mật khẩu điều hành và đồng bộ lên nhánh Enterprise. Tối thiểu 8 ký tự.
              </p>

              <form onSubmit={handleCmdPassSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mật khẩu hiện tại
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={cmdOld}
                      onChange={(e) => setCmdOld(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mật khẩu mới (≥ 8 ký tự)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={cmdNew}
                      onChange={(e) => setCmdNew(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nhập lại mật khẩu mới
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={cmdConfirm}
                      onChange={(e) => setCmdConfirm(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
                    />
                  </div>
                </div>
                {cmdErr && <div className="text-xs font-medium text-rose-600">{cmdErr}</div>}
                <button
                  type="submit"
                  disabled={cmdBusy}
                  className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
                >
                  {cmdBusy ? 'Đang cập nhật...' : 'Cập nhật mật khẩu Chỉ huy'}
                </button>
              </form>
            </div>
          ) : isOfficerVerified ? (
            <div className="surface-card rounded-2xl p-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <KeyRound className="h-4 w-4 text-[#0F3D2E]" />
                Đổi mật khẩu cá nhân ({staffName(activeOfficerId)})
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Cán bộ tự quản lý mật khẩu riêng (tối thiểu 6 ký tự).
              </p>

              <form onSubmit={handleOffPassSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mật khẩu hiện tại
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={offOld}
                      onChange={(e) => setOffOld(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mật khẩu mới (≥ 6 ký tự)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={offNew}
                      onChange={(e) => setOffNew(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nhập lại mật khẩu mới
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={offConfirm}
                      onChange={(e) => setOffConfirm(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none"
                    />
                  </div>
                </div>
                {offErr && <div className="text-xs font-medium text-rose-600">{offErr}</div>}
                <button
                  type="submit"
                  disabled={offBusy}
                  className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
                >
                  {offBusy ? 'Đang cập nhật...' : 'Cập nhật mật khẩu cá nhân'}
                </button>
              </form>
            </div>
          ) : (
            <div className="surface-card rounded-2xl p-8 text-center text-xs text-slate-500">
              Vui lòng đăng nhập chế độ <b>Chỉ huy</b> hoặc xác thực tài khoản <b>Cán bộ</b> để đổi mật khẩu.
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Backup & Legacy Data */}
      {tab === 'backup' && (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Sao lưu & Khôi phục dữ liệu JSON
            </h3>
            <p className="text-xs text-slate-500">
              Xuất toàn bộ danh sách cán bộ, nhiệm vụ, báo cáo và tệp đính kèm ra tệp JSON. Chỉ Chỉ huy mới được phép khôi phục dữ liệu lên hệ thống.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={exportBackup}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
              >
                <Download className="h-3.5 w-3.5" />
                Tải bản sao lưu JSON
              </button>

              {isCommander && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" />
                  Nhập bản sao lưu JSON
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {isCommander && (
            <>
              <div className="rounded-2xl border border-sky-200 bg-sky-50/55 p-6 space-y-3 shadow-2xs">
                <h3 className="flex items-center gap-2 text-sm font-bold text-sky-950">
                  <CloudDownload className="h-4 w-4 text-sky-700" />
                  Sao chép dữ liệu từ bản web cũ (Chỉ đọc – An toàn 100%)
                </h3>
                <p className="text-xs text-sky-900/80 leading-relaxed">
                  Đọc dữ liệu hiện có từ nhánh cũ (<code className="font-mono">cax_cuu_an_v2</code>)
                  để đưa sang nhánh Enterprise mới. Quá trình này <b>chỉ đọc</b>, tuyệt đối không chỉnh sửa hay làm ảnh hưởng đến web GitHub Pages cũ.
                </p>

                <label className="flex items-center gap-2 text-xs text-sky-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={copyLegacyPass}
                    onChange={(e) => setCopyLegacyPass(e.target.checked)}
                    className="rounded border-sky-300 accent-[#0F3D2E]"
                  />
                  Đồng bộ luôn mật khẩu Chỉ huy từ bản cũ sang bản mới
                </label>

                <button
                  type="button"
                  disabled={legacyBusy}
                  onClick={() => void handleLegacyImport()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  <CloudDownload className="h-3.5 w-3.5" />
                  {legacyBusy
                    ? 'Đang đọc từ bản cũ...'
                    : 'Sao chép dữ liệu từ bản cũ sang Enterprise'}
                </button>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-rose-50/45 p-6 space-y-3">
                <h3 className="text-sm font-bold text-rose-900">
                  Khu vực nguy hiểm – Khởi tạo lại dữ liệu mẫu
                </h3>
                <p className="text-xs text-rose-800/80">
                  Xóa dữ liệu công việc trên nhánh Enterprise và tạo lại dữ liệu minh họa. Mật khẩu chỉ huy và dữ liệu web cũ không bị thay đổi.
                </p>
                <button
                  type="button"
                  onClick={resetSampleData}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Khởi tạo lại dữ liệu mẫu
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
