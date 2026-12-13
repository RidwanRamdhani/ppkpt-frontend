import { Routes, Route, Navigate } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout'
import StaffLayout from './layouts/StaffLayout'
import ProtectedRoute from './routes/ProtectedRoute'
import HomePage from './pages/public/HomePage'
import HowToReportPage from './pages/public/HowToReportPage'
import LoginPage from './pages/auth/LoginPage'
import { ROLES } from './constants/roles'
import { ReportProvider } from './features/report-form/ReportContext'
import ReportWizard from './pages/public/ReportWizard'
import ReportSuccessPage from './pages/public/ReportSuccessPage'
import StatusCheckPage from './pages/public/StatusCheckPage'
import StatusResultPage from './pages/public/StatusResultPage'
import CompleteReportPage from './pages/public/CompleteReportPage'
import DashboardPage from './pages/satgas/DashboardPage'
import CasesPage from './pages/satgas/CasesPage'
import ManualEntryPage from './pages/satgas/ManualEntryPage'
import CaseDetailPage from './features/case-detail/CaseDetailPage'
import OfficialCasesPage from './pages/pejabat/OfficialCasesPage'
import RecommendationPage from './pages/pejabat/RecommendationPage'
import OfficialDashboardPage from './pages/pejabat/OfficialDashboardPage'
import DecisionHistoryPage from './pages/pejabat/DecisionHistoryPage'
import AdminCasesPage from './pages/admin/AdminCasesPage'
import AuditLogsPage from './pages/admin/AuditLogsPage'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/cara-melapor" element={<HowToReportPage />} />
        <Route path="/lapor" element={<ReportProvider><ReportWizard /></ReportProvider>} />
        <Route path="/lapor/berhasil" element={<ReportSuccessPage />} />
        <Route path="/cek-status" element={<StatusCheckPage />} />
        <Route path="/status" element={<StatusResultPage />} />
        <Route path="/status/lengkapi" element={<CompleteReportPage />} />
      </Route>

      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute allowedRoles={[ROLES.SATGAS]}><StaffLayout /></ProtectedRoute>}>
        <Route path="/satgas/dashboard" element={<DashboardPage />} />
        <Route path="/satgas/kasus" element={<CasesPage />} />
        <Route path="/satgas/kasus/:id" element={<CaseDetailPage />} />
        <Route path="/satgas/input-manual" element={<ManualEntryPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[ROLES.PEJABAT]}><StaffLayout /></ProtectedRoute>}>
        <Route path="/pejabat/kasus" element={<OfficialCasesPage />} />
        <Route path="/pejabat/kasus/:id" element={<RecommendationPage />} />
        <Route path="/pejabat/dashboard" element={<OfficialDashboardPage />} />
        <Route path="/pejabat/riwayat" element={<DecisionHistoryPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]}><StaffLayout /></ProtectedRoute>}>
        <Route path="/admin/kasus" element={<AdminCasesPage />} />
        <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
