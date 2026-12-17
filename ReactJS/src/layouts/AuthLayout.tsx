import { useEffect } from 'react'
import { Link } from 'react-router'
import type { ReactNode } from 'react'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { PreferenceControls } from './PublicLayout'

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
  const { t } = usePreferences()
  useEffect(() => {
    document.title = `${title} | AdSpBooking`
  }, [title])
  return (
    <main className="auth-page site-theme">
      <div className="auth-top-bar">
        <Link to="/venues" className="auth-home">
          ← AdSpBooking
        </Link>
        <PreferenceControls />
      </div>
      <div className="auth-container">
        <h1>{title}</h1>
        {auth.status === 'error' && (
          <div className="auth-connection-error" role="alert">
            {t('Không thể kết nối máy chủ.', 'Unable to connect to server.')}{' '}
            <button
              type="button"
              onClick={() => {
                void auth.refresh().catch(() => {})
              }}
            >
              {t('Thử lại', 'Retry')}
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
