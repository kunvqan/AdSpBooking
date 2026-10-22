import { useEffect, useRef, useState } from 'react'
import { checkApiConnection } from './lib/api'
import './App.css'

const examples = [
  ['React + TypeScript', 'Giao diện được xây dựng bằng các component React.'],
  ['CSS thuần', 'Kiểu dáng được quản lý trực tiếp trong các file CSS.'],
  ['Tương tác trực quan', 'Nhập thông tin và xem trước bằng hộp thoại của trình duyệt.'],
]

function App() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const previewDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const controller = new AbortController()

    void checkApiConnection(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) {
          console.info('Frontend kết nối backend, MySQL và Redis thành công')
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error('Kiểm tra kết nối thất bại', error)
        }
      })

    return () => controller.abort()
  }, [])

  function resetPreview() {
    setName('')
    setPhone('')
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-content container">
          <a href="/" className="brand" aria-label="AdSpBooking — trang chủ">
            <span className="brand-mark" aria-hidden="true">A</span>
            <span>AdSpBooking<span className="brand-dot">.</span></span>
          </a>
          <span className="status-badge"><span className="status-dot" aria-hidden="true" />Giao diện khởi tạo</span>
        </div>
      </header>

      <main className="preview-layout container">
        <section className="introduction" aria-labelledby="page-title">
          <p className="eyebrow">ĐẶT SÂN CẦU LÔNG TRỰC TUYẾN</p>
          <h1 id="page-title">Một nền tảng.<br /><span>Mọi lịch sân.</span></h1>
          <p className="intro-description">
            Bản xem trước giao diện React và CSS thuần cho AdSpBooking.
            Thử nhập thông tin và mở hộp thoại để kiểm tra tương tác.
          </p>
          <ul className="feature-list">
            {examples.map(([title, description]) => (
              <li key={title}>
                <span className="feature-check" aria-hidden="true">✓</span>
                <div><h2>{title}</h2><p>{description}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="info-card" aria-labelledby="contact-title">
          <div className="card-header">
            <div className="card-heading-row"><p className="card-eyebrow">Bản xem trước</p><span className="ready-badge">Sẵn sàng</span></div>
            <h2 id="contact-title">Thông tin liên hệ</h2>
            <p>Minh họa biểu mẫu dùng trong luồng đặt sân.</p>
          </div>
          <div className="card-body">
            <div className="form-field">
              <label htmlFor="contact-name">Họ và tên</label>
              <input id="contact-name" autoComplete="name" placeholder="Nhập họ và tên" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="contact-phone">Số điện thoại</label>
              <input id="contact-phone" type="tel" autoComplete="tel" placeholder="Nhập số điện thoại" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </div>
            <p className="form-note">Form minh họa. Thông tin chỉ hiển thị trên trang này, chưa được gửi đến máy chủ hoặc dùng để tạo đơn.</p>
          </div>
          <div className="card-actions">
            <button type="button" className="button button-primary" onClick={() => previewDialog.current?.showModal()}>Xem thông tin <span aria-hidden="true">→</span></button>
            <button type="button" className="button button-secondary" onClick={resetPreview}>Nhập lại</button>
          </div>
        </section>
      </main>

      <dialog ref={previewDialog} className="preview-dialog" aria-labelledby="preview-title" aria-describedby="preview-description">
        <h2 id="preview-title">Thông tin xem trước</h2>
        <p id="preview-description">Đây là hộp thoại minh họa. Chưa có đơn đặt sân nào được tạo.</p>
        <dl className="preview-details">
          <div><dt>Họ và tên</dt><dd>{name.trim() || 'Chưa nhập'}</dd></div>
          <div><dt>Số điện thoại</dt><dd>{phone.trim() || 'Chưa nhập'}</dd></div>
        </dl>
        <form method="dialog" className="dialog-actions"><button type="submit" className="button button-secondary">Đóng</button></form>
      </dialog>

      <footer className="site-footer container"><p>AdSpBooking · Bộ giao diện ban đầu</p><div><span>React + TypeScript</span><span>CSS thuần</span><span>Vite</span></div></footer>
    </div>
  )
}

export default App
