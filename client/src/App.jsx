/**
 * @file client/src/App.jsx
 * @description Root React Router configuration enforcing RBAC screen access
 * and wrapping protected views in the dark command-center sidebar layout.
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute, {
  getDefaultRouteForRole,
} from './components/ProtectedRoute';
import SidebarLayout from './components/SidebarLayout';
import LoginPage from './pages/LoginPage';
import ReporterDashboard from './pages/ReporterDashboard';
import ReportIncidentPage from './pages/ReportIncidentPage';
import CoordinatorBoardPage from './pages/CoordinatorBoardPage';
import IncidentDetailPage from './pages/IncidentDetailPage';
import TeamsPanelPage from './pages/TeamsPanelPage';
import ResponderDashboardPage from './pages/ResponderDashboardPage';
import MapViewPage from './pages/MapViewPage';
import AnalyticsPage from './pages/AnalyticsPage';

/**
 * Redirect authenticated users from "/" to their role-specific landing page.
 *
 * @returns {JSX.Element} Redirect component.
 */
function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

/**
 * Top-level application component.
 *
 * @returns {JSX.Element} Router + context providers.
 */
export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<HomeRedirect />} />

              <Route
                path="/reporter"
                element={
                  <ProtectedRoute roles={['reporter']}>
                    <SidebarLayout>
                      <ReporterDashboard />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/report"
                element={
                  <ProtectedRoute roles={['reporter', 'coordinator']}>
                    <SidebarLayout>
                      <ReportIncidentPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/coordinator"
                element={
                  <ProtectedRoute roles={['coordinator']}>
                    <SidebarLayout>
                      <CoordinatorBoardPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/map"
                element={
                  <ProtectedRoute roles={['coordinator', 'responder']}>
                    <SidebarLayout>
                      <MapViewPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/analytics"
                element={
                  <ProtectedRoute roles={['coordinator']}>
                    <SidebarLayout>
                      <AnalyticsPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/responder"
                element={
                  <ProtectedRoute roles={['responder']}>
                    <SidebarLayout>
                      <ResponderDashboardPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/teams"
                element={
                  <ProtectedRoute roles={['coordinator', 'responder']}>
                    <SidebarLayout>
                      <TeamsPanelPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/incidents/:id"
                element={
                  <ProtectedRoute roles={['reporter', 'coordinator', 'responder']}>
                    <SidebarLayout>
                      <IncidentDetailPage />
                    </SidebarLayout>
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
