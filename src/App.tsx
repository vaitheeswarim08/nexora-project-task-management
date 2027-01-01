import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { NexoraProvider, useNexora } from './context/NexoraContext.tsx';
import { AppLayout } from './components/AppLayout.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { TasksPage } from './pages/TasksPage.tsx';
import { KanbanPage } from './pages/KanbanPage.tsx';
import { TeamPage } from './pages/TeamPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { CalendarPage } from './pages/CalendarPage.tsx';
import { WorkloadPage } from './pages/WorkloadPage.tsx';
import { TimelinePage } from './pages/TimelinePage.tsx';
import { DecisionsPage } from './pages/DecisionsPage.tsx';
import { TemplatesPage } from './pages/TemplatesPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

function ProtectedShell({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useNexora();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

function PublicAuthGate({ mode }: { mode: 'login' | 'register' }) {
  const { isAuthenticated } = useNexora();
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AuthPage initialMode={mode} />;
}

export default function App() {
  return (
    <NexoraProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PublicAuthGate mode="login" />} />
          <Route path="/register" element={<PublicAuthGate mode="register" />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedShell>
                <DashboardPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/projects"
            element={
              <ProtectedShell>
                <ProjectsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/tasks"
            element={
              <ProtectedShell>
                <TasksPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/kanban"
            element={
              <ProtectedShell>
                <KanbanPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/team"
            element={
              <ProtectedShell>
                <TeamPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedShell>
                <AnalyticsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedShell>
                <NotificationsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/calendar"
            element={
              <ProtectedShell>
                <CalendarPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/workload"
            element={
              <ProtectedShell>
                <WorkloadPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/timeline"
            element={
              <ProtectedShell>
                <TimelinePage />
              </ProtectedShell>
            }
          />
          <Route
            path="/decisions"
            element={
              <ProtectedShell>
                <DecisionsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/templates"
            element={
              <ProtectedShell>
                <TemplatesPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedShell>
                <SettingsPage />
              </ProtectedShell>
            }
          />
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </NexoraProvider>
  );
}
