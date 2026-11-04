import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { authOptions, confirmPasswordReset, confirmRegistration, login, loginGoogle, startPasswordReset, startRegistration, type AuthOptions, type User } from '../lib/api'
import { AddressFields } from '../components/AddressFields'

type GoogleApi = { accounts: { id: { initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void; renderButton: (element: HTMLElement, options: { theme: string; size: string; width: number; text: string }) => void } } }
type GoogleWindow = Window & { google?: GoogleApi }

export function AuthPage({ mode, onUser, navigate }: { mode: 'login' | 'register' | 'reset'; onUser: (user: User) => void; navigate: (path: string) => void }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [birth, setBirth] = useState('')
  const [address, setAddress] = useState({ maTinh: '', maXa: '', diaChiChiTiet: '' })
  const [email, setEmail] = useState('')
  const [identity, setIdentity] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [devCode, setDevCode] = useState('')
  const [options, setOptions] = useState<AuthOptions | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const googleSlot = useRef<HTMLDivElement>(null)

  const signedIn = useCallback((user: User) => { onUser(user); navigate(user.admin ? '/quan-tri' : user.profileComplete ? '/' : '/hoan-thien-ho-so') }, [onUser, navigate])

  useEffect(() => {
    let active = true
    authOptions().then((value) => { if (active) setOptions(value) }).catch(() => { if (active) setOptions(null) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!options?.googleClientId || !googleSlot.current || mode === 'reset') return
    let active = true
    const mount = () => {
      if (!active || !googleSlot.current) return
      const google = (window as GoogleWindow).google
      if (!google) return
      google.accounts.id.initialize({ client_id: options.googleClientId!, callback: (response) => {
        setError('')
        void loginGoogle(response.credential).then(signedIn).catch((reason: Error) => setError(reason.message))
      } })
      googleSlot.current.replaceChildren()
      google.accounts.id.renderButton(googleSlot.current, { theme: 'outline', size: 'large', width: 320, text: 'signin_with' })
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (existing) { if ((window as GoogleWindow).google) mount(); else existing.addEventListener('load', mount, { once: true }) }
    else {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.dataset.googleIdentity = 'true'
      script.addEventListener('load', mount, { once: true })
      script.addEventListener('error', () => { if (active) setError('Không tải được đăng nhập Google. Hãy thử lại sau.') }, { once: true })
      document.head.appendChild(script)
    }
    return () => { active = false; existing?.removeEventListener('load', mount) }
  }, [options, mode, signedIn])

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      if (mode === 'login') signedIn(await login(identity, password))
      else if (mode === 'register') {
        if (challengeId) signedIn(await confirmRegistration(challengeId, code))
        else {
          const result = await startRegistration({ hoTen: name, soDienThoai: phone, email, matKhau: password, ngaySinh: birth, ...address })
          setChallengeId(result.challengeId); setDevCode(result.devCode || ''); setCode('')
        }
      } else if (challengeId) {
        await confirmPasswordReset(challengeId, code, password)
        navigate('/dang-nhap')
      } else {
        const result = await startPasswordReset(email)
        setChallengeId(result.challengeId); setDevCode(result.devCode || ''); setCode('')
      }
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusy(false) }
  }

  const title = mode === 'login' ? 'Chào mừng trở lại' : mode === 'register' ? 'Tạo tài khoản để ra sân' : 'Lấy lại mật khẩu'
  return <div className={`auth-wrap container ${mode === 'register' ? 'auth-register' : ''}`}><div className="auth-intro"><span className="eyebrow">AdSpBooking · Tài khoản người chơi</span><h1>{title}<span className="accent-dot">.</span></h1><p>{mode === 'login' ? 'Chọn sân, xem lịch trống và quản lý buổi chơi của bạn trong một tài khoản.' : mode === 'register' ? 'Điền đầy đủ hồ sơ và xác minh email để tạo tài khoản. Số điện thoại chỉ dùng để liên hệ về buổi đặt sân.' : 'Nhập email đã xác minh để nhận mã đặt lại mật khẩu.'}</p><div className="auth-note"><strong>Đặt lịch linh hoạt</strong><span>Chọn buổi 30 phút, 60 phút hoặc dài hơn theo lịch sân còn trống. Giá và trạng thái được kiểm tra lại trước khi giữ chỗ.</span></div></div><form className="form-card auth-form" onSubmit={(event) => void submit(event)}><span className="eyebrow">{mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Đăng ký' : 'Khôi phục tài khoản'}</span><h2>{challengeId ? 'Nhập mã xác minh email' : title}</h2>
    {mode === 'login' && <><label>Số điện thoại hoặc email<input required autoComplete="username" value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="0901234567 hoặc email@example.com" /></label><label>Mật khẩu<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Nhập mật khẩu" /></label><button type="button" className="text-button forgot-link" onClick={() => navigate('/quen-mat-khau')}>Quên mật khẩu?</button></>}
    {mode === 'register' && !challengeId && <><label>Họ và tên<input required name="name" maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nguyễn Văn A…" /></label><div className="form-two"><label>Số điện thoại liên hệ<input required name="tel" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0901234567…" /></label><label>Ngày sinh<input required name="birth" type="date" autoComplete="bday" value={birth} onChange={(event) => setBirth(event.target.value)} /></label></div><label>Email xác minh<input required name="email" type="email" autoComplete="email" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com…" /></label><label>Mật khẩu<input required name="password" type="password" minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ít nhất 8 ký tự…" /></label><h3 className="form-section-title">Địa chỉ của bạn</h3><AddressFields value={address} onChange={setAddress} /></>}
    {mode === 'reset' && !challengeId && <label>Email đã xác minh<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com" /></label>}
    {challengeId && <><p className="otp-hint">Mã gồm 6 chữ số, có hiệu lực 5 phút. Kiểm tra hộp thư của <strong>{email}</strong>.</p><label>Mã xác minh<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" /></label>{mode === 'reset' && <label>Mật khẩu mới<input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ít nhất 8 ký tự" /></label>}{devCode && <p className="notice success">Môi trường thử nghiệm: mã của bạn là <strong>{devCode}</strong>. Khi cấu hình SMTP, mã sẽ được gửi qua email.</p>}</>}
    {error && <p className="notice error" role="alert">{error}</p>}<button className="button primary full" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : challengeId ? mode === 'register' ? 'Xác minh và tạo tài khoản' : 'Đặt lại mật khẩu' : mode === 'register' ? 'Gửi mã xác minh email' : 'Gửi mã qua email'}</button>
    {challengeId && <button type="button" className="text-button retry-link" onClick={() => { setChallengeId(''); setCode(''); setDevCode('') }}>Nhập lại thông tin hoặc yêu cầu mã mới</button>}
    {mode !== 'reset' && <><div className="auth-divider"><span>hoặc</span></div>{options?.googleClientId ? <div ref={googleSlot} className="google-slot" aria-label="Đăng nhập với Google" /> : <div className="google-unavailable">Đăng nhập Google sẽ xuất hiện sau khi cấu hình Google Client ID.</div>}</>}
    <p className="form-switch">{mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'} <button type="button" onClick={() => navigate(mode === 'login' ? '/dang-ky' : '/dang-nhap')}>{mode === 'login' ? 'Đăng ký' : 'Đăng nhập'}</button></p>
  </form></div>
}
