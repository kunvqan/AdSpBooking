import { Link } from 'react-router'
import { usePreferences } from '../lib/preferences.context'

export function ForbiddenPage() {
  const { t } = usePreferences()
  return (
    <section className="container not-found">
      <p className="eyebrow">{t('QUYỀN TRUY CẬP', 'ACCESS CONTROL')}</p>
      <span className="not-found-number" aria-hidden="true">
        403
      </span>
      <h1>{t('Bạn không có quyền truy cập', 'Access denied')}</h1>
      <p>
        {t(
          'Tài khoản hiện tại không có quyền sử dụng khu vực này.',
          'Your current account does not have permission to access this area.',
        )}
      </p>
      <Link className="button button-primary" to="/account">
        {t('Về tài khoản', 'Back to account')}
      </Link>
    </section>
  )
}
