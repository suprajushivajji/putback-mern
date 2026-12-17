import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import AppShell from './components/AppShell'
import ProtectedRoute from './components/ProtectedRoute'
import { ToastProvider } from './components/ToastProvider'
import AuthPage from './pages/AuthPage'
import DashboardPage from './pages/DashboardPage'
import LandingPage from './pages/LandingPage'
import ChangeLedgerPage from './pages/ChangeLedgerPage'
import CreateChangePage from './pages/CreateChangePage'
import ChangeDetailPage from './pages/ChangeDetailPage'
import VerificationCenterPage from './pages/VerificationCenterPage'
import DemoLabPage from './pages/DemoLabPage'
import ExtensionApprovalsPage from './pages/ExtensionApprovalsPage'
import AuditLogsPage from './pages/AuditLogsPage'
import IntelligencePage from './pages/IntelligencePage'
import SettingsPage from './pages/SettingsPage'
import NotFoundPage from './pages/NotFoundPage'

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/changes" element={<ChangeLedgerPage />} />
                <Route path="/changes/new" element={<CreateChangePage />} />
                <Route path="/changes/:id" element={<ChangeDetailPage />} />
                <Route path="/verifications" element={<VerificationCenterPage />} />
                <Route path="/demo" element={<DemoLabPage />} />
                <Route element={<ProtectedRoute roles={['team_lead']} />}>
                  <Route path="/extensions" element={<ExtensionApprovalsPage />} />
                </Route>
                <Route path="/audit" element={<AuditLogsPage />} />
                <Route path="/intelligence" element={<IntelligencePage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
