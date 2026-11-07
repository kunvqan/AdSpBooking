import { Link } from 'react-router'
export function ForbiddenPage() {
  return (
    <section className="container not-found">
      <p className="eyebrow">QUYỀN TRUY CẬP</p>
      <span className="not-found-number" aria-hidden="true">
        403
      </span>
      <h1>Bạn không có quyền truy cập</h1>
      <p>Tài khoản hiện tại không có quyền sử dụng khu vực này.</p>
      <Link className="button button-primary" to="/account">
        Về tài khoản
      </Link>
    </section>
  )
}
