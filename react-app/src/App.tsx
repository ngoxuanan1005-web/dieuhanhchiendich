import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageSkeleton } from './components/common/PageSkeleton';
import { CommandPalette } from './components/common/CommandPalette';
import { ToastContainer } from './components/common/ToastContainer';
import { ConfirmDialog } from './components/common/ConfirmDialog';
import { LightboxModal } from './components/common/LightboxModal';
import { CommanderAuthModal } from './components/modals/CommanderAuthModal';
import { OfficerAuthModal } from './components/modals/OfficerAuthModal';
import { OfficerChangePassModal } from './components/modals/OfficerChangePassModal';
import { TaskFormModal } from './components/modals/TaskFormModal';
import { StaffFormModal } from './components/modals/StaffFormModal';
import { ReportProgressModal } from './components/modals/ReportProgressModal';
import { TaskDetailDrawer } from './components/tasks/TaskDetailDrawer';
import { DashboardPage } from './pages/DashboardPage';
import { TasksPage } from './pages/TasksPage';

const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const StaffPage = lazy(() =>
  import('./pages/StaffPage').then((m) => ({ default: m.StaffPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const MainRouter: React.FC = () => {
  const { currentPage, initialSyncDone, hasLocalCache } = useApp();

  if (!initialSyncDone && !hasLocalCache) {
    return <PageSkeleton />;
  }

  switch (currentPage) {
    case 'tasks':
      return <TasksPage />;
    case 'reports':
      return <ReportsPage />;
    case 'staff':
      return <StaffPage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'dashboard':
    default:
      return <DashboardPage />;
  }
};

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell>
          <Suspense fallback={<PageSkeleton />}>
            <MainRouter />
          </Suspense>
        </AppShell>

        <CommandPalette />
        <TaskDetailDrawer />
        <CommanderAuthModal />
        <OfficerAuthModal />
        <OfficerChangePassModal />
        <TaskFormModal />
        <StaffFormModal />
        <ReportProgressModal />
        <LightboxModal />
        <ConfirmDialog />
        <ToastContainer />
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
