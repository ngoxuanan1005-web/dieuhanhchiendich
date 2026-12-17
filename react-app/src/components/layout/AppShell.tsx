import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { PageId } from '../../types/domain';
import { isLate } from '../../utils/format';
import { taskStaffIds } from '../../utils/normalize';
import { NotificationBell } from '../common/NotificationBell';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Tổng quan điều hành',
  tasks: 'Quản lý nhiệm vụ',
  reports: 'Báo cáo tiến độ & Chỉ đạo',
  staff: 'Danh sách cán bộ',
  analytics: 'Thống kê & Hiệu suất',
  settings: 'Cài đặt & Dữ liệu',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    syncState,
    syncError,
    lastSyncedAt,
    reconnectCloud,
    currentPage,
    setCurrentPage,
    setCommandPaletteOpen,
    isCommander,
    requestSwitchRole,
    logoutCommander,
    isOfficerVerified,
    activeOfficerId,
    staffName,
    openTaskForm,
    openOfficerAuthModal,
    selectedOfficerId,
    logoutOfficer,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cax_ent_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [noticeDismissed, setNoticeDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('cax_ent_notice_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cax_ent_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const dismissNotice = () => {
    setNoticeDismissed(true);
    try {
      sessionStorage.setItem('cax_ent_notice_dismissed_v1', '1');
    } catch {
      // ignore
    }
  };

  const navCounts = useMemo(() => {
    const visibleTasks = isCommander
      ? db.tasks
      : activeOfficerId
      ? db.tasks.filter((t) => taskStaffIds(t).includes(activeOfficerId))
      : [];

    const attentionTasks = visibleTasks.filter(
      (t) => isLate(t) || t.status === 'Chờ chỉ huy'
    ).length;

    let pendingDirectives = 0;
    db.tasks.forEach((t) =>
      (t.updates || []).forEach((u) => {
        if (!u.directives?.length && !u.directive) pendingDirectives += 1;
      })
    );

    return { attentionTasks, pendingDirectives };
  }, [db.tasks, isCommander, activeOfficerId]);

  const navItems: Array<{
    id: PageId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    commanderOnly?: boolean;
  }> = [
    {
      id: 'dashboard',
      label: 'Tổng quan',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'tasks',
      label: 'Nhiệm vụ',
      icon: <CheckSquare className="h-4 w-4" />,
      badge: navCounts.attentionTasks || undefined,
    },
    {
      id: 'reports',
      label: 'Báo cáo & Chỉ đạo',
      icon: <FileText className="h-4 w-4" />,
      badge: navCounts.pendingDirectives || undefined,
      commanderOnly: true,
    },
    {
      id: 'staff',
      label: 'Cán bộ',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'analytics',
      label: 'Thống kê',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: 'settings',
      label: 'Dữ liệu & Bảo mật',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const handleNav = (id: PageId) => {
    setCurrentPage(id);
    setMobileMenuOpen(false);
  };

  const renderSyncPill = () => {
    const syncTime = lastSyncedAt
      ? new Date(lastSyncedAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    if (syncState === 'online') {
      return (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-2.5 py-1 text-xs font-semibold text-emerald-800 shadow-2xs"
          title={
            syncTime
              ? `Đồng bộ thời gian thực lần cuối lúc ${syncTime}`
              : 'Dữ liệu đang được đồng bộ thời gian thực trên nhánh Enterprise'
          }
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
          </span>
          <Wifi className="h-3 w-3 text-emerald-600 sm:hidden" />
          <span className="hidden sm:inline">
            {syncTime ? `Trực tuyến · ${syncTime}` : 'Đồng bộ trực tuyến'}
          </span>
        </span>
      );
    }
    if (syncState === 'connecting') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-600" />
          <span className="hidden sm:inline">Đang kết nối...</span>
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={reconnectCloud}
        title={syncError || 'Mất kết nối máy chủ. Bấm để kết nối lại.'}
        className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
      >
        <WifiOff className="h-3.5 w-3.5 text-rose-600" />
        <span className="hidden sm:inline">
          {syncState === 'offline' ? 'Ngoại tuyến (Thử lại)' : 'Lỗi đồng bộ (Thử lại)'}
        </span>
      </button>
    );
  };

  const renderSidebar = (compact: boolean) => (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0A2B20] via-[#0F3D2E] to-[#08221A] text-white border-r border-emerald-950/40">
      <div
        className={`flex items-center border-b border-white/10 py-4.5 ${
          compact ? 'justify-center px-2' : 'justify-between gap-2 px-4'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/25 to-emerald-400/10 border border-amber-400/40 text-amber-300 shadow-inner">
            <Shield className="h-5 w-5" />
          </div>
          {!compact && (
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold tracking-wide text-white">
                CÔNG AN XÃ CỬU AN
              </div>
              <div className="flex items-center gap-1.5 truncate text-[11px] font-medium text-amber-200/85">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
                Điều hành Enterprise
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          title={compact ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-emerald-200/75 hover:bg-white/10 hover:text-white transition-colors"
        >
          {compact ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-2.5 py-4 overflow-y-auto">
        {!compact && (
          <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200/60">
            Phân hệ điều hành
          </div>
        )}
        {navItems
          .filter((item) => !item.commanderOnly || isCommander)
          .map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={compact ? item.label : undefined}
                className={`relative flex w-full items-center ${
                  compact ? 'justify-center px-2 py-2.5' : 'justify-between gap-2.5 px-3.5 py-2.5'
                } rounded-xl text-left text-[13px] font-semibold transition-all ${
                  active
                    ? 'bg-white text-[#0F3D2E] shadow-md'
                    : 'text-emerald-50/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {active && !compact && (
                  <span className="absolute left-1 top-2 bottom-2 w-1 rounded-full bg-amber-400" />
                )}
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? 'text-[#0F3D2E]' : 'text-emerald-300/85'}>
                    {item.icon}
                  </span>
                  {!compact && <span className="truncate">{item.label}</span>}
                </span>
                {item.badge !== undefined &&
                  (compact ? (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400" />
                  ) : (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        active
                          ? 'bg-[#0F3D2E]/10 text-[#0F3D2E]'
                          : 'bg-amber-400/20 text-amber-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ))}
              </button>
            );
          })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {compact ? (
          <div className="flex flex-col items-center gap-2">
            {isCommander ? (
              <button
                type="button"
                onClick={logoutCommander}
                title="Chế độ Chỉ huy (Bấm để thoát)"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-300 hover:bg-white/20"
              >
                <ShieldCheck className="h-5 w-5" />
              </button>
            ) : isOfficerVerified ? (
              <button
                type="button"
                onClick={logoutOfficer}
                title={`${staffName(activeOfficerId)} (Bấm để khóa phiên)`}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-300 hover:bg-white/20"
              >
                <UserCheck className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (selectedOfficerId) openOfficerAuthModal(selectedOfficerId);
                  else handleNav('tasks');
                }}
                title="Đăng nhập tài khoản cán bộ"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
              >
                <Lock className="h-5 w-5" />
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-white/10 p-3">
            {isCommander ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-300 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">Chế độ Chỉ huy</div>
                    <div className="text-[11px] text-emerald-200/80">Đã xác thực quyền điều hành</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logoutCommander}
                  className="w-full rounded-lg bg-white/10 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  Chuyển về Cán bộ
                </button>
              </div>
            ) : isOfficerVerified ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-300 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">
                      {staffName(activeOfficerId)}
                    </div>
                    <div className="text-[11px] text-emerald-200/80">Tài khoản cán bộ đã mở khóa</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logoutOfficer}
                  className="w-full rounded-lg bg-white/10 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  Khóa phiên cán bộ
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-amber-300 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">Chế độ Cán bộ</div>
                    <div className="text-[11px] text-emerald-200/80">
                      {selectedOfficerId ? 'Chờ xác thực mật khẩu' : 'Chưa chọn cán bộ'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedOfficerId) openOfficerAuthModal(selectedOfficerId);
                    else handleNav('tasks');
                  }}
                  className="w-full rounded-lg bg-emerald-500/25 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/35 transition-colors"
                >
                  {selectedOfficerId ? 'Nhập mật khẩu mở khóa' : 'Chọn cán bộ / Đăng nhập'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7f6] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block lg:flex-shrink-0 lg:sticky lg:top-0 lg:h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        {renderSidebar(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-slate-950/50 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="relative h-full w-68 max-w-[82vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-emerald-100 hover:bg-white/10"
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebar(false)}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Mở menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <span>Công an xã Cửu An</span>
                  <span>/</span>
                  <span className="text-slate-600">{PAGE_TITLES[currentPage]}</span>
                </div>
                <h1 className="truncate text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                  {PAGE_TITLES[currentPage]}
                </h1>
              </div>
            </div>

            <div className="hidden md:flex flex-1 max-w-xs items-center">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400 hover:border-slate-300 hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <span>Tìm nhanh, mở lệnh...</span>
                </span>
                <kbd className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-500">
                  Ctrl K
                </kbd>
              </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {renderSyncPill()}
              <NotificationBell />

              <div
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                role="group"
                aria-label="Chuyển chế độ"
              >
                <button
                  type="button"
                  onClick={() => requestSwitchRole('officer')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                    !isCommander
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Cán bộ
                </button>
                <button
                  type="button"
                  onClick={() => requestSwitchRole('commander')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                    isCommander
                      ? 'bg-[#0F3D2E] text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Chỉ huy
                </button>
              </div>

              {isCommander && (
                <button
                  type="button"
                  onClick={() => openTaskForm(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14503C] transition-colors shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Giao nhiệm vụ</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 lg:pb-8 sm:px-6">
          {!noticeDismissed && (
            <div className="no-print mb-5 rounded-xl border border-amber-200/80 bg-amber-50/75 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span>
                <b>Phiên bản Enterprise:</b> Dữ liệu đồng bộ thời gian thực trên nhánh riêng (
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                  cax_cuu_an_enterprise_v1
                </code>
                ). Không nhập bí mật nhà nước khi chưa có hạ tầng được phê duyệt.
              </span>
              <button
                type="button"
                onClick={dismissNotice}
                className="rounded-lg p-1 text-amber-700 hover:bg-amber-200/60 flex-shrink-0"
                aria-label="Ẩn thông báo này"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div key={currentPage} className="animate-fade-up">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          className="no-print fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur lg:hidden"
          aria-label="Điều hướng di động"
        >
          <div className="flex items-center justify-around px-1 py-1.5">
            {navItems
              .filter((item) => (!item.commanderOnly || isCommander) && item.id !== 'settings')
              .slice(0, 5)
              .map((item) => {
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors ${
                      active ? 'text-[#0F3D2E]' : 'text-slate-500'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                        active ? 'bg-emerald-100/90 text-[#0F3D2E]' : ''
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate max-w-[68px]">
                      {item.id === 'reports' ? 'Chỉ đạo' : item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="absolute right-3 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white tabular-nums">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </nav>
      </div>
    </div>
  );
};
