export type Role = 'CUSTOMER' | 'STAFF' | 'OWNER' | 'ADMIN'
export const roleNames: Record<Role, string> = {
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên sân',
  OWNER: 'Chủ sân',
  ADMIN: 'Quản trị viên',
}
export type AuthUser = {
  id: number
  name: string
  email: string
  phone: string | null
  avatarUrl?: string | null
  role: Role
  emailVerified: boolean
  hasPassword: boolean
  googleLinked: boolean
  venueIds: number[]
}
export type SessionInfo = {
  user: AuthUser | null
  csrfToken: string
  googleEnabled: boolean
}
export type OtpChallenge = {
  kind: 'otp'
  challengeId: string
  emailHint: string
  purpose: 'register' | 'reset-password' | 'link-google'
  expiresAt: number
  resendAt: number
  serverNow: number
  receivedAt?: number
}
export type AuthResult =
  | OtpChallenge
  | { kind: 'authenticated'; session: SessionInfo }
  | { kind: 'registered'; message: string }
  | { kind: 'reset-authorized'; resetToken: string; expiresAt: number }
  | { kind: 'password-reset'; session: SessionInfo; message: string }

export function saveChallenge(challenge: OtpChallenge) {
  const value = { ...challenge, receivedAt: Date.now() }
  sessionStorage.setItem('adspbooking:otp', JSON.stringify(value))
  return value
}
export function loadChallenge(): OtpChallenge | null {
  try {
    const data = JSON.parse(sessionStorage.getItem('adspbooking:otp') ?? 'null')
    return data?.kind === 'otp' && typeof data.challengeId === 'string'
      ? data
      : null
  } catch {
    return null
  }
}
export function safeNext(value: string | null): string {
  return value &&
    /^\/(?:account|venues|bookings|management|admin)(?:[/?]|$)/.test(value)
    ? value
    : '/account'
}
