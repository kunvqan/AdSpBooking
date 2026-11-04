import { useState, type FormEvent } from 'react'
import { AddressFields } from '../components/AddressFields'
import { completeProfile, confirmEmailVerification, startEmailVerification, type User } from '../lib/api'

export function ProfilePage({ user, onUser, navigate, completion }: { user: User | null; onUser: (user: User) => void; navigate: (path: string) => void; completion: boolean }) {
  const [name, setName] = useState(user?.hoTen || '')
  const [phone, setPhone] = useState(user?.soDienThoai || '')
  const [birth, setBirth] = useState(user?.ngaySinh || '')
  const [address, setAddress] = useState({ maTinh: user?.maTinh || '', maXa: user?.maXa || '', diaChiChiTiet: user?.diaChiChiTiet || '' })
  const [email, setEmail] = useState(user?.email || '')
  const [challengeId, setChallengeId] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  if (!user) return <div className="container section empty"><h2>Vui lòng đăng nhập</h2><button className="button primary" onClick={() => navigate('/dang-nhap')}>Đăng nhập</button></div>

  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const updated = await completeProfile({ hoTen: name, soDienThoai: phone, ngaySinh: birth, ...address })
      onUser(updated)
      if (updated.profileComplete && completion) navigate('/')
      else setMessage(updated.profileComplete ? 'Đã lưu hồ sơ.' : 'Đã lưu thông tin. Hãy xác minh email để hoàn tất hồ sơ.')
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusy(false) }
  }

  const sendEmail = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const result = await startEmailVerification(email)
      setChallengeId(result.challengeId); setCode(''); setDevCode(result.devCode || '')
      setMessage(`Đã gửi mã xác minh tới ${email}. Mã có hiệu lực 5 phút.`)
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusy(false) }
  }

  const verifyEmail = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const updated = await confirmEmailVerification(challengeId, code)
      onUser(updated); setChallengeId(''); setCode(''); setDevCode('')
      if (updated.profileComplete && completion) navigate('/')
      else setMessage(updated.profileComplete ? 'Email đã được xác minh.' : 'Email đã được xác minh. Hãy lưu các thông tin hồ sơ còn thiếu.')
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusy(false) }
  }

  return <div className="container section profile-layout">
    <div className="profile-intro"><span className="eyebrow">Tài khoản AdSpBooking</span><h1>{completion ? 'Hoàn thiện hồ sơ' : 'Hồ sơ của bạn'}</h1><p className="lead">{completion ? 'Bổ sung đủ thông tin và xác minh email trước khi sử dụng website.' : 'Xem và cập nhật thông tin cá nhân dùng khi đặt sân.'}</p><div className="profile-summary"><div className="profile-avatar" aria-hidden="true">{user.hoTen?.charAt(0).toLocaleUpperCase('vi') || 'A'}</div><div><strong>{user.hoTen}</strong><span>{user.email || 'Chưa có email'} · {user.soDienThoai || 'Chưa có số điện thoại'}</span></div></div><div className="auth-note"><strong>{user.profileComplete ? 'Hồ sơ đã đầy đủ' : 'Cần hoàn thiện hồ sơ'}</strong><span>Thông tin của bạn chỉ dùng để quản lý tài khoản và liên hệ về đơn đặt sân. Chủ sân chỉ xem thông tin gắn với đơn tại cơ sở của họ.</span></div></div>
    <div className="profile-forms"><form className="form-card" onSubmit={(event) => void save(event)}><span className="eyebrow">Thông tin cá nhân</span><h2>Thông tin liên hệ</h2><label>Họ và tên<input required name="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" /></label><div className="form-two"><label>Số điện thoại<input required name="tel" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0901234567…" /></label><label>Ngày sinh<input required name="birth" type="date" autoComplete="bday" value={birth} onChange={(event) => setBirth(event.target.value)} /></label></div><h3 className="form-section-title">Địa chỉ</h3><AddressFields value={address} onChange={setAddress} /><button disabled={busy} className="button primary full">{busy ? 'Đang lưu…' : 'Lưu thông tin cá nhân'}</button></form>
    <form className="form-card email-card" onSubmit={(event) => void (challengeId ? verifyEmail(event) : sendEmail(event))}><span className="eyebrow">Bảo mật tài khoản</span><h2>Email xác minh</h2><p>{user.emailVerified ? `Email hiện tại: ${user.email}. Bạn có thể đổi sang email khác bằng mã xác minh.` : 'Thêm email và nhập mã xác minh để hoàn tất hồ sơ.'}</p><label>Địa chỉ email<input required name="email" type="email" autoComplete="email" spellCheck={false} value={email} onChange={(event) => { setEmail(event.target.value); setChallengeId(''); setCode('') }} placeholder="email@example.com…" /></label>{challengeId ? <><label>Mã xác minh<input required name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6 chữ số…" /></label>{devCode ? <p className="notice success">Mã thử trên localhost: <strong>{devCode}</strong></p> : null}</> : null}<button disabled={busy || (!challengeId && user.emailVerified && email.trim().toLowerCase() === user.email?.toLowerCase())} className="button outline full">{busy ? 'Đang xử lý…' : challengeId ? 'Xác minh email' : user.emailVerified ? 'Đổi email' : 'Gửi mã xác minh'}</button></form>
    {error ? <p className="notice error" role="alert">{error}</p> : null}{message ? <p className="notice success" role="status">{message}</p> : null}</div>
  </div>
}
