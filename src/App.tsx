import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingScreen } from '@/components/onboarding/OnboardingScreen';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProjectStore } from '@/stores/useProjectStore';

const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
);
const DocsAndLogPage = lazy(() =>
  import('@/features/docs/DocsAndLogPage').then((module) => ({
    default: module.DocsAndLogPage,
  })),
);
const FilesPage = lazy(() =>
  import('@/features/files/FilesPage').then((module) => ({ default: module.FilesPage })),
);
const HandoffsPage = lazy(() =>
  import('@/features/handoffs/HandoffsPage').then((module) => ({
    default: module.HandoffsPage,
  })),
);
const QcRiskPage = lazy(() =>
  import('@/features/qc/QcRiskPage').then((module) => ({ default: module.QcRiskPage })),
);
const ScienceDataPage = lazy(() =>
  import('@/features/science/ScienceDataPage').then((module) => ({
    default: module.ScienceDataPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);
const TasksPage = lazy(() =>
  import('@/features/tasks/TasksPage').then((module) => ({ default: module.TasksPage })),
);

export function App() {
  const { session, restoreSession } = useAuthStore();
  const { collections, initLastFolderId } = useProjectStore();

  useEffect(() => {
    restoreSession();
    initLastFolderId();
  }, [restoreSession, initLastFolderId]);

  if (!session || !collections) {
    return <OnboardingScreen />;
  }

  return (
    <HashRouter>
      <Suspense
        fallback={
          <div
            className="flex min-h-[50vh] items-center justify-center gap-2 text-sm font-semibold text-teal-800"
            role="status"
          >
            <Loader2 className="h-5 w-5 animate-spin" />
            Memuat halaman...
          </div>
        }
      >
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/tugas" element={<TasksPage />} />
            <Route path="/handoff" element={<HandoffsPage />} />
            <Route path="/berkas" element={<FilesPage />} />
            <Route path="/catatan" element={<DocsAndLogPage />} />
            <Route path="/data-ilmiah" element={<ScienceDataPage />} />
            <Route path="/qc-risiko" element={<QcRiskPage />} />
            <Route path="/pengaturan" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  );
}

export default App;
