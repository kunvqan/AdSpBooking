import { useEffect } from 'react'
import { Link } from 'react-router'

export function NotFoundPage({
  venue = false,
  backTo = '/venues',
}: {
  venue?: boolean
  backTo?: string
}) {
  useEffect(() => {
    document.title = 'Không tìm thấy | AdSpBooking'
  }, [])
  return (
    <section className="container not-found">
      <p className="eyebrow">KHÔNG TÌM THẤY</p>
      <span className="not-found-number" aria-hidden="true">
        404
      </span>
      <h1>{venue ? 'Không tìm thấy cụm sân' : 'Trang này không tồn tại'}</h1>
      <p>
        {venue
          ? 'Cụm sân không tồn tại hoặc đường dẫn không hợp lệ.'
          : 'Đường dẫn có thể đã thay đổi. Hãy tiếp tục khám phá các cụm sân.'}
      </p>
      <Link to={backTo} className="button button-primary">
        Về danh sách cụm sân
      </Link>
    </section>
  )
}
