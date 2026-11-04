import { Navigate, Outlet, useLocation } from 'react-router'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { useAuth } from './auth.context'
import type { Role } from './types'

export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth.status === 'loading')
    return (
      <div className="container">
        <LoadingState message="Đang kiểm tra phiên đăng nhập…" />
      </div>
    )
  if (auth.status === 'error')
    return (
      <div className="container">
        <ErrorState
          message="Không thể kiểm tra đăng nhập. Vui lòng thử lại."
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
