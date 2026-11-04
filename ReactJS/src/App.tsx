import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router'
import { PublicLayout } from './layouts/PublicLayout'
import { VenuesPage } from './pages/VenuesPage'
import { VenueDetailPage } from './pages/VenueDetailPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { VerifyOtpPage } from './pages/VerifyOtpPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { AccountPage } from './pages/AccountPage'
import { ForbiddenPage } from './pages/ForbiddenPage'
import { ManagementPage } from './pages/ManagementPage'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { ProtectedRoute } from './features/auth/ProtectedRoute'
import './App.css'
import './auth.css'

function VenueDetailRoute({ managed = false }: { managed?: boolean }) {
  const { id = '' } = useParams()
  return <VenueDetailPage key={`${managed}:${id}`} id={id} managed={managed} />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="verify-email" element={<VerifyOtpPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route element={<PublicLayout />}>
          <Route index element={<Navigate to="/venues" replace />} />
          <Route path="venues" element={<VenuesPage />} />
          <Route path="venues/:id" element={<VenueDetailRoute />} />
          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="account" element={<AccountPage />} />
          </Route>
          <Route
            element={<ProtectedRoute roles={['STAFF', 'OWNER', 'ADMIN']} />}
          >
            <Route path="management" element={<ManagementPage />} />
            <Route
              path="management/venues/:id"
              element={<VenueDetailRoute managed />}
            />
          </Route>
          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="admin/users" element={<AdminUsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
