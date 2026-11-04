import { useEffect, useState, type FormEvent } from 'react'
import { api, type Application, type User } from '../lib/api'

const statusText: Record<string, string> = { CHO_DUYET: 'Chờ duyệt', DA_DUYET: 'Đã duyệt', TU_CHOI: 'Từ chối' }

export function ApplyPage({ user, navigate }: { user: User | null; navigate: (path: string) => void }) {
  const [applications, setApplications] = useState<Application[]>([])
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState(user?.soDienThoai ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (user) api<Application[]>('/venue-applications/mine').then(setApplications).catch((reason: Error) => setError(reason.message)) }, [user])
  if (!user) return <div className="container section"><div className="empty"><h2>Đăng nhập để đăng ký cơ sở</h2><p>Hồ sơ sẽ gắn với tài khoản của bạn để Admin xét duyệt.</p><button className="button primary" onClick={() => navigate('/dang-nhap')}>Đăng nhập</button></div></div>
  if (!user.profileComplete) return <div className="container section"><div className="empty"><h2>Hoàn thiện hồ sơ trước khi đăng ký cơ sở</h2><p>Chúng tôi cần tên, email và số điện thoại liên hệ của người đăng ký.</p><button className="button primary" onClick={() => navigate('/hoan-thien-ho-so')}>Hoàn thiện hồ sơ</button></div></div>
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const created = await api<Application>('/venue-applications', 'POST', { maYeuCauGui: crypto.randomUUID(), tenCumSan: name, diaChi: address, soDienThoai: phone, email, moTa: description })
      setApplications((current) => [created, ...current]); setMessage('Hồ sơ đã gửi. Cơ sở chỉ xuất hiện khi được duyệt, cấu hình đủ và công khai.'); setName(''); setAddress(''); setDescription('')
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusy(false) }
  }
  return <div className="container section page-grid"><div><span className="eyebrow">Dành cho chủ sân</span><h1>Đưa cơ sở của bạn lên AdSpBooking</h1><p className="lead">Mỗi địa điểm là một cơ sở riêng. Gửi thông tin cơ bản, Admin sẽ duyệt; sau đó bạn cấu hình sân con, giờ mở cửa và bảng giá trước khi công khai.</p><div className="steps"><div><b>1</b><span>Gửi hồ sơ cơ sở</span></div><div><b>2</b><span>Admin xét duyệt</span></div><div><b>3</b><span>Cấu hình và công khai</span></div></div><h2 className="subheading">Hồ sơ của bạn</h2>{!applications.length && <p className="muted">Bạn chưa gửi hồ sơ nào.</p>}{applications.map((item) => <div className="list-card" key={item.maYeuCau}><div><strong>{item.tenCumSan}</strong><small>{item.diaChi}</small>{item.lyDoTuChoi && <small className="danger-text">Lý do: {item.lyDoTuChoi}</small>}</div><span className={`status-pill ${item.trangThai === 'DA_DUYET' ? 'good' : item.trangThai === 'TU_CHOI' ? 'bad' : ''}`}>{statusText[item.trangThai] || item.trangThai}</span></div>)}</div><form className="form-card" onSubmit={(event) => void submit(event)}><span className="eyebrow">Hồ sơ mới</span><h2>Thông tin cơ sở</h2><label>Tên cơ sở<input required maxLength={150} value={name} onChange={(event) => setName(event.target.value)} placeholder="Cầu lông ABC · Quận 7" /></label><label>Địa chỉ cụ thể<input required maxLength={255} value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Số nhà, đường, phường, quận…" /></label><label>Số điện thoại liên hệ<input required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0901234567" /></label><label>Email liên hệ<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com" /></label><label>Mô tả ngắn<textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Giới thiệu cơ sở, tiện ích…" /></label>{error && <p className="notice error">{error}</p>}{message && <p className="notice success">{message}</p>}<button disabled={busy} className="button primary full">{busy ? 'Đang gửi…' : 'Gửi hồ sơ xét duyệt'}</button></form></div>
}
