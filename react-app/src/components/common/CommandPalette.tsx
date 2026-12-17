import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  CornerDownLeft,
  Download,
  FileText,
  LayoutDashboard,
  Plus,
  Printer,
  Search,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { PageId } from '../../types/domain';
import { taskStaffIds } from '../../utils/normalize';

interface PaletteItem {
  id: string;
  section: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    db,
    commandPaletteOpen,
    setCommandPaletteOpen,
    setCurrentPage,
    isCommander,
    activeOfficerId,
    staffName,
    openTaskForm,
    openStaffForm,
    openTaskDetail,
    exportBackup,
    requestSwitchRole,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const close = () => setCommandPaletteOpen(false);
    const goPage = (p: PageId) => {
      setCurrentPage(p);
      close();
    };

    const navActions: PaletteItem[] = [
      {
        id: 'nav_dash',
        section: 'Điều hướng',
        label: 'Tổng quan điều hành',
        hint: 'Trang chủ',
        icon: <LayoutDashboard className="h-4 w-4 text-slate-500" />,
        run: () => goPage('dashboard'),
      },
      {
        id: 'nav_tasks',
        section: 'Điều hướng',
        label: 'Quản lý nhiệm vụ',
        hint: 'Bảng & Kanban',
        icon: <CheckSquare className="h-4 w-4 text-slate-500" />,
        run: () => goPage('tasks'),
      },
      ...(isCommander
        ? [
            {
              id: 'nav_reports',
              section: 'Điều hướng',
              label: 'Báo cáo tiến độ & Chỉ đạo',
              hint: 'Dành cho Chỉ huy',
              icon: <FileText className="h-4 w-4 text-slate-500" />,
              run: () => goPage('reports'),
            },
          ]
        : []),
      {
        id: 'nav_staff',
        section: 'Điều hướng',
        label: 'Danh sách cán bộ',
        icon: <Users className="h-4 w-4 text-slate-500" />,
        run: () => goPage('staff'),
      },
      {
        id: 'nav_analytics',
        section: 'Điều hướng',
        label: 'Thống kê, hiệu suất & Nhật ký',
        icon: <BarChart3 className="h-4 w-4 text-slate-500" />,
        run: () => goPage('analytics'),
      },
      {
        id: 'nav_settings',
        section: 'Điều hướng',
        label: 'Cài đặt, sao lưu & đồng bộ',
        icon: <Settings className="h-4 w-4 text-slate-500" />,
        run: () => goPage('settings'),
      },
    ];

    const quickActions: PaletteItem[] = [
      ...(isCommander
        ? [
            {
              id: 'act_new_task',
              section: 'Thao tác nhanh',
              label: 'Giao nhiệm vụ mới',
              hint: 'Mở biểu mẫu',
              icon: <Plus className="h-4 w-4 text-emerald-700" />,
              run: () => {
                close();
                openTaskForm(null);
              },
            },
            {
              id: 'act_new_staff',
              section: 'Thao tác nhanh',
              label: 'Thêm hồ sơ cán bộ mới',
              icon: <Users className="h-4 w-4 text-emerald-700" />,
              run: () => {
                close();
                openStaffForm(null);
              },
            },
          ]
        : []),
      {
        id: 'act_export_json',
        section: 'Thao tác nhanh',
        label: 'Tải bản sao lưu JSON',
        icon: <Download className="h-4 w-4 text-slate-600" />,
        run: () => {
          close();
          exportBackup();
        },
      },
      {
        id: 'act_print',
        section: 'Thao tác nhanh',
        label: 'In báo cáo thống kê (A4)',
        icon: <Printer className="h-4 w-4 text-slate-600" />,
        run: () => {
          setCurrentPage('analytics');
          close();
          setTimeout(() => window.print(), 250);
        },
      },
      {
        id: 'act_role',
        section: 'Thao tác nhanh',
        label: isCommander ? 'Chuyển sang chế độ Cán bộ' : 'Đăng nhập chế độ Chỉ huy',
        icon: <Shield className="h-4 w-4 text-[#0F3D2E]" />,
        run: () => {
          close();
          requestSwitchRole(isCommander ? 'officer' : 'commander');
        },
      },
    ];

    const visibleTasks = isCommander
      ? db.tasks
      : activeOfficerId
      ? db.tasks.filter((t) => taskStaffIds(t).includes(activeOfficerId))
      : [];

    const taskItems: PaletteItem[] = visibleTasks.slice(0, 40).map((t) => ({
      id: `task_${t.id}`,
      section: 'Nhiệm vụ',
      label: t.title,
      hint: `${t.status} · ${taskStaffIds(t).map(staffName).join(', ')}`,
      icon: <CheckSquare className="h-4 w-4 text-emerald-600" />,
      run: () => {
        close();
        openTaskDetail(t.id);
      },
    }));

    const all = [...quickActions, ...navActions, ...taskItems];
    const q = query.trim().toLowerCase();
    if (!q) return [...quickActions, ...navActions, ...taskItems.slice(0, 6)];
    return all
      .filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          (i.hint && i.hint.toLowerCase().includes(q)) ||
          i.section.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [
    db.tasks,
    isCommander,
    activeOfficerId,
    query,
    setCommandPaletteOpen,
    setCurrentPage,
    openTaskForm,
    openStaffForm,
    exportBackup,
    requestSwitchRole,
    staffName,
    openTaskDetail,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!commandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setCommandPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].run();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-4 pt-[12vh] backdrop-blur-[2px] no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm và thao tác nhanh"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 flex-shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhiệm vụ, chuyển trang hoặc thực hiện nhanh..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2">
          {!items.length ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Không tìm thấy lệnh hoặc nhiệm vụ phù hợp.
            </div>
          ) : (
            <div className="space-y-1">
              {items.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={item.run}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active ? 'bg-emerald-50 text-[#0F3D2E]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex-shrink-0">{item.icon}</span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{item.label}</div>
                        {item.hint && (
                          <div className="truncate text-[11px] text-slate-400">{item.hint}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        {item.section}
                      </span>
                      {active && <CornerDownLeft className="h-3.5 w-3.5 text-[#0F3D2E]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-400">
          <span>↑↓ để di chuyển · Enter để mở</span>
          <span>ESC để đóng</span>
        </div>
      </div>
    </div>
  );
};
