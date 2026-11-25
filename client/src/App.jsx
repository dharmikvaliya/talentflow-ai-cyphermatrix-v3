import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import WorkspaceLayout from './components/WorkspaceLayout';
import LandingPage from './pages/LandingPage';
import DemoPage from './pages/DemoPage';
import AuthPage from './pages/AuthPage';
import OverviewPage from './pages/OverviewPage';
import JobsPage from './pages/JobsPage';
import CandidatesPage from './pages/CandidatesPage';
import UploadPage from './pages/UploadPage';
import RunPage from './pages/RunPage';
import HistoryPage from './pages/HistoryPage';
import ComparePage from './pages/ComparePage';
import AdminPage from './pages/AdminPage';

function ProtectedWorkspace({ children }) {
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/demo/runs/:id" element={<RunPage isTrialMode />} />
          <Route path="/auth" element={<AuthPage />} />

          {/* Authenticated Workspace Routes */}
          <Route path="/app" element={<ProtectedWorkspace><UploadPage /></ProtectedWorkspace>} />
          <Route path="/app/overview" element={<ProtectedWorkspace><OverviewPage /></ProtectedWorkspace>} />
          <Route path="/app/jobs" element={<ProtectedWorkspace><JobsPage /></ProtectedWorkspace>} />
          <Route path="/app/candidates" element={<ProtectedWorkspace><CandidatesPage /></ProtectedWorkspace>} />
          <Route path="/app/compare" element={<ProtectedWorkspace><ComparePage /></ProtectedWorkspace>} />
          <Route path="/app/history" element={<ProtectedWorkspace><HistoryPage /></ProtectedWorkspace>} />
          <Route path="/runs/:id" element={<ProtectedWorkspace><RunPage /></ProtectedWorkspace>} />

          {/* Admin-Only Routes */}
          <Route path="/app/admin/users" element={<ProtectedWorkspace><AdminPage section="users" /></ProtectedWorkspace>} />
          <Route path="/app/admin/roles" element={<ProtectedWorkspace><AdminPage section="roles" /></ProtectedWorkspace>} />
          <Route path="/app/admin/providers" element={<ProtectedWorkspace><AdminPage section="providers" /></ProtectedWorkspace>} />
          <Route path="/app/admin/trial" element={<ProtectedWorkspace><AdminPage section="trial" /></ProtectedWorkspace>} />
          <Route path="/app/admin/monitoring" element={<ProtectedWorkspace><AdminPage section="monitoring" /></ProtectedWorkspace>} />
          <Route path="/app/admin/audit-logs" element={<ProtectedWorkspace><AdminPage section="audit-logs" /></ProtectedWorkspace>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
