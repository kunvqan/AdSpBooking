import { useEffect, useState } from 'react'
import { api, type Application, type User } from '../lib/api'

export function AdminPage({ user, navigate }: { user: User | null; navigate: (path: string) => void }) {
  const [items, setItems] = useState<Application[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  useEffect(() => { if (user?.admin) api<Application[]>('/admin/venue-applications').then(setItems).catch((reason: Error) => setError(reason.message)) }, [user])
  if (!user) return <div className="container section empty"><h2>Cần đăng nhập</h2><button className="button primary" onClick={() => navigate('/dang-nhap')}>Đăng nhập</button></div>
  if (!user.admin) return <div className="container section empty"><h2>Bạn không có quyền quản trị nền tảng</h2><button className="button outline" onClick={() => navigate('/')}>Về trang chủ</button></div>
  const decide = async (item: Application, approve: boolean) => {
    const reason = approve ? '' : window.prompt(`Lý do từ chối ${item.tenCumSan}:`)?.trim()
    if (!approve && !reason) return
    setBusyId(item.maYeuCau); setError(''); setMessage('')
    try {
      const changed = await api<Application>(`/admin/venue-applications/${item.maYeuCau}/${approve ? 'approve' : 'reject'}`, 'POST', approve ? undefined : { lyDo: reason })
      setItems((current) => current.map((row) => row.maYeuCau === item.maYeuCau ? { ...row, ...changed } : row))
      setMessage(approve ? 'Đã duyệt. Cơ sở hiện chưa công khai; chủ sân cần cấu hình trước.' : 'Đã từ chối hồ sơ và lưu lý do.')
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusyId(null) }
  }
  const pending = items.filter((item) => item.trangThai === 'CHO_DUYET')
  const processed = items.filter((item) => item.trangThai !== 'CHO_DUYET')
  return <div className="container section"><span className="eyebrow">Quản trị nền tảng</span><div className="section-heading"><div><h1>Duyệt cơ sở mới</h1><p>Kiểm tra hồ sơ thủ công trước khi cấp quyền chủ sân cho người đăng ký.</p></div><div className="metric"><strong>{pending.length}</strong><span>Hồ sơ chờ duyệt</span></div></div>{error && <p className="notice error">{error}</p>}{message && <p className="notice success">{message}</p>}<div className="admin-layout"><div><h2 className="subheading">Chờ xử lý</h2>{!pending.length && <div className="empty compact-empty">Không có hồ sơ đang chờ.</div>}{pending.map((item) => <article className="review-card" key={item.maYeuCau}><div className="review-top"><span className="status-pill">Chờ duyệt</span><small>#{item.maYeuCau}</small></div><h3>{item.tenCumSan}</h3><p>⌖ {item.diaChi}</p><dl><div><dt>Người đăng ký</dt><dd>{item.nguoiNop?.hoTen || '—'}</dd></div><div><dt>Liên hệ</dt><dd>{item.soDienThoai}</dd></div></dl><div className="inline-actions"><button disabled={busyId === item.maYeuCau} className="button primary" onClick={() => void decide(item, true)}>Chấp thuận</button><button disabled={busyId === item.maYeuCau} className="button outline" onClick={() => void decide(item, false)}>Từ chối</button></div></article>)}</div><div><h2 className="subheading">Đã xử lý</h2>{!processed.length && <p className="muted">Chưa có hồ sơ đã xử lý.</p>}{processed.map((item) => <div className="list-card" key={item.maYeuCau}><div><strong>{item.tenCumSan}</strong><small>{item.diaChi}</small>{item.lyDoTuChoi && <small>Lý do: {item.lyDoTuChoi}</small>}</div><span className={`status-pill ${item.trangThai === 'DA_DUYET' ? 'good' : 'bad'}`}>{item.trangThai === 'DA_DUYET' ? 'Đã duyệt' : 'Từ chối'}</span></div>)}</div></div></div>
}
