import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingScreen } from '@/components/onboarding/OnboardingScreen';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DocsAndLogPage } from '@/features/docs/DocsAndLogPage';
import { FilesPage } from '@/features/files/FilesPage';
import { HandoffsPage } from '@/features/handoffs/HandoffsPage';
import { QcRiskPage } from '@/features/qc/QcRiskPage';
import { ScienceDataPage } from '@/features/science/ScienceDataPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TasksPage } from '@/features/tasks/TasksPage';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProjectStore } from '@/stores/useProjectStore';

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
    </HashRouter>
  );
}

export default App;
