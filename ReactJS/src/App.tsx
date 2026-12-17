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
import { BookingDetailPage } from './pages/BookingDetailPage'
import { MyBookingsPage } from './pages/MyBookingsPage'
import { BookingPage } from './pages/BookingPage'
import { PaymentResultPage } from './pages/PaymentResultPage'
import { ManagedBookingsPage } from './pages/ManagedBookingsPage'
import { ManagedBookingDetailPage } from './pages/ManagedBookingDetailPage'
import { VenueReportPage } from './pages/VenueReportPage'
import { OwnerApplicationsPage } from './pages/OwnerApplicationsPage'
import { MessagesPage } from './pages/MessagesPage'
import { lazy, Suspense } from 'react'
import {
  ErrorState,
  LoadingState,
  PageErrorBoundary,
} from './components/RequestState'
import { usePreferences } from './lib/preferences.context'
import './App.css'
import './auth.css'
import './booking.css'
import './managed-bookings.css'
import './theme.css'
import './features/chat/chat.css'

const VenuesMapPage = lazy(() => import('./pages/VenuesMapPage'))

function VenueDetailRoute({ managed = false }: { managed?: boolean }) {
  const { id = '' } = useParams()
  return <VenueDetailPage key={`${managed}:${id}`} id={id} managed={managed} />
}

function BookingDetailRoute() {
  const { id = '' } = useParams()
  return /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647 ? (
    <BookingDetailPage key={id} id={Number(id)} />
  ) : (
    <NotFoundPage />
  )
}
function VenueBookingRoute() {
  const { id = '' } = useParams()
  return /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647 ? (
    <BookingPage key={id} id={Number(id)} />
  ) : (
    <NotFoundPage />
  )
}

function ManagedBookingsRoute() {
  const { venueId = '', bookingId } = useParams()
  const validId = (id: string) =>
    /^[1-9]\d*$/.test(id) && Number(id) <= 2_147_483_647
  if (!validId(venueId) || (bookingId !== undefined && !validId(bookingId)))
    return <NotFoundPage backTo="/management" />
  return bookingId ? (
    <ManagedBookingDetailPage
      key={`${venueId}:${bookingId}`}
      venueId={venueId}
      bookingId={bookingId}
    />
  ) : (
    <ManagedBookingsPage venueId={venueId} />
  )
}

export default function App() {
  const { t } = usePreferences()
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
          <Route
            path="venues/map"
            element={
              <PageErrorBoundary
                fallback={
                  <ErrorState
                    message={t(
                      'Chưa thể mở bản đồ. Vui lòng tải lại trang để thử lại.',
                      'Unable to open the map. Please reload the page to try again.',
                    )}
                    retry={() => window.location.reload()}
                  />
                }
              >
                <Suspense
                  fallback={
                    <LoadingState
                      message={t('Đang mở bản đồ…', 'Opening map…')}
                    />
                  }
                >
                  <VenuesMapPage />
                </Suspense>
              </PageErrorBoundary>
            }
          />
          <Route path="venues/:id" element={<VenueDetailRoute />} />
          <Route path="venues/:id/booking" element={<VenueBookingRoute />} />
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="bookings/:id" element={<BookingDetailRoute />} />
          <Route path="payments/result" element={<PaymentResultPage />} />
          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="account" element={<AccountPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['CUSTOMER', 'OWNER']} />}>
            <Route
              path="owner-registration"
              element={<OwnerApplicationsPage />}
            />
          </Route>
          <Route element={<ProtectedRoute roles={['OWNER', 'ADMIN']} />}>
            <Route
              path="management/venues/:id/reports"
              element={<VenueReportPage />}
            />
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
          <Route element={<ProtectedRoute roles={['STAFF', 'OWNER']} />}>
            <Route path="management/venues/:id/messages" element={<MessagesPage managed />} />
            <Route
              path="management/venues/:venueId/bookings"
              element={<ManagedBookingsRoute />}
            />
            <Route
              path="management/venues/:venueId/bookings/:bookingId"
              element={<ManagedBookingsRoute />}
            />
          </Route>
          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="admin/users" element={<AdminUsersPage />} />
            <Route
              path="admin/owner-applications"
              element={<OwnerApplicationsPage admin />}
            />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
