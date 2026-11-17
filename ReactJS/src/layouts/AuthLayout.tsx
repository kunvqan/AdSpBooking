import { useEffect } from 'react'
import { Link } from 'react-router'
import type { ReactNode } from 'react'
import { useAuth } from '../features/auth/auth.context'

export function AuthLayout({
  title,
  children,
  footer,
}: {
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const auth = useAuth()
  useEffect(() => {
    document.title = `${title} | AdSpBooking`
  }, [title])
  return (
    <main className="auth-page site-theme">
      <Link to="/venues" className="auth-home">
        ← AdSpBooking
      </Link>
      <div className="auth-container">
        <h1>{title}</h1>
        {auth.status === 'error' && (
          <div className="auth-connection-error" role="alert">
            Không thể kết nối máy chủ.{' '}
            <button
              type="button"
              onClick={() => {
                void auth.refresh().catch(() => {})
              }}
            >
              Thử lại
            </button>
          </div>
        )}
        <section className="auth-card" aria-label={title}>
          {children}
        </section>
        {footer && <div className="auth-footer">{footer}</div>}
      </div>
    </main>
  )
}
