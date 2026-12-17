import { useEffect } from 'react'
import { Link } from 'react-router'
import { usePreferences } from '../lib/preferences.context'

export function NotFoundPage({
  venue = false,
  backTo = '/venues',
}: {
  venue?: boolean
  backTo?: string
}) {
  const { t } = usePreferences()
  useEffect(() => {
    document.title = `${t('Không tìm thấy', 'Not Found')} | AdSpBooking`
  }, [t])
  return (
    <section className="container not-found">
      <p className="eyebrow">{t('KHÔNG TÌM THẤY', 'NOT FOUND')}</p>
      <span className="not-found-number" aria-hidden="true">
        404
      </span>
      <h1>
        {venue
          ? t('Không tìm thấy cụm sân', 'Venue not found')
          : t('Trang này không tồn tại', 'Page not found')}
      </h1>
      <p>
        {venue
          ? t(
              'Cụm sân không tồn tại hoặc đường dẫn không hợp lệ.',
              'This venue does not exist or the link is invalid.',
            )
          : t(
              'Đường dẫn có thể đã thay đổi. Hãy tiếp tục khám phá các cụm sân.',
              'The link may have changed. Continue exploring available venues.',
            )}
      </p>
      <Link to={backTo} className="button button-primary">
        {t('Về danh sách cụm sân', 'Back to venues')}
      </Link>
    </section>
  )
}
