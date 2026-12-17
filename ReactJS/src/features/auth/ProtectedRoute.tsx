import { Navigate, Outlet, useLocation } from 'react-router'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { usePreferences } from '../../lib/preferences.context'
import { useAuth } from './auth.context'
import type { Role } from './types'

export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const auth = useAuth()
  const { t } = usePreferences()
  const location = useLocation()
  if (auth.status === 'loading')
    return (
      <div className="container">
        <LoadingState
          message={t('Đang kiểm tra phiên đăng nhập…', 'Checking session…')}
        />
      </div>
    )
  if (auth.status === 'error')
    return (
      <div className="container">
        <ErrorState
          message={t(
            'Không thể kiểm tra đăng nhập. Vui lòng thử lại.',
            'Unable to verify your login session. Please try again.',
          )}
          retry={() => {
            void auth.refresh().catch(() => {})
          }}
        />
      </div>
    )
  if (!auth.session?.user)
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    )
  if (roles && !roles.includes(auth.session.user.role))
    return <Navigate to="/forbidden" replace />
  return <Outlet />
}
