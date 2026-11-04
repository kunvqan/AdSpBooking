const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '')

export type User = { id: number; hoTen: string; soDienThoai: string | null; email: string | null; emailVerified: boolean; ngaySinh: string | null; maTinh: string | null; tenTinh: string | null; maXa: string | null; tenXa: string | null; diaChiChiTiet: string | null; admin: boolean; profileComplete: boolean }
export type AddressInput = { maTinh: string; maXa: string; diaChiChiTiet: string }
export type Division = { code: string; name: string }
export type AuthResult = { accessToken: string; expiresIn: number; user: User }
export type Venue = { maCumSan: number; tenCumSan: string; diaChi: string; congKhai: boolean; vaiTroCoSo: string; quyen: string[] }
export type Application = { maYeuCau: number; tenCumSan: string; diaChi: string; soDienThoai: string; trangThai: string; lyDoTuChoi: string | null; maCumSan: number | null; nguoiNop?: { hoTen: string; soDienThoai: string | null } }
export type OtpStart = { challengeId: string; expiresIn: number; devCode?: string }
export type AuthOptions = { googleClientId: string | null; emailMode: 'development' | 'smtp' }

let accessToken: string | null = null
export function setAccessToken(token: string | null) { accessToken = token }

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function raw<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const value = data as { message?: string | string[] } | null
    const message = Array.isArray(value?.message) ? value.message.join(', ') : value?.message
    throw new ApiError(response.status, message || `Yêu cầu thất bại (HTTP ${response.status})`)
  }
  return data as T
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  try { return await raw<T>(path, method, body) }
  catch (error) {
    if (error instanceof ApiError && error.status === 401 && accessToken && !path.startsWith('/auth/')) {
      const auth = await raw<AuthResult>('/auth/refresh', 'POST')
      accessToken = auth.accessToken
      return raw<T>(path, method, body)
    }
    throw error
  }
}

export async function restoreSession(): Promise<User | null> {
  try {
    const result = await raw<AuthResult>('/auth/refresh', 'POST')
    accessToken = result.accessToken
    return result.user
  } catch { return null }
}

export async function login(identity: string, password: string): Promise<User> {
  const result = await raw<AuthResult>('/auth/login', 'POST', { dinhDanh: identity, matKhau: password })
  accessToken = result.accessToken
  return result.user
}

export function authOptions(): Promise<AuthOptions> { return raw<AuthOptions>('/auth/options') }

export function startRegistration(data: { hoTen: string; soDienThoai: string; email: string; matKhau: string; ngaySinh: string } & AddressInput): Promise<OtpStart> {
  return raw<OtpStart>('/auth/register/start', 'POST', data)
}

export async function confirmRegistration(challengeId: string, code: string): Promise<User> {
  const result = await raw<AuthResult>('/auth/register/confirm', 'POST', { challengeId, code })
  accessToken = result.accessToken
  return result.user
}

export async function loginGoogle(credential: string): Promise<User> {
  const result = await raw<AuthResult>('/auth/google', 'POST', { credential })
  accessToken = result.accessToken
  return result.user
}

export function startPasswordReset(email: string): Promise<OtpStart> {
  return raw<OtpStart>('/auth/password/reset/start', 'POST', { email })
}

export function confirmPasswordReset(challengeId: string, code: string, password: string): Promise<{ ok: boolean }> {
  return raw('/auth/password/reset/confirm', 'POST', { challengeId, code, matKhauMoi: password })
}

export function completeProfile(data: { hoTen: string; soDienThoai: string; ngaySinh: string } & AddressInput): Promise<User> {
  return api<User>('/auth/profile', 'PATCH', data)
}

export function startEmailVerification(email: string): Promise<OtpStart> {
  return api<OtpStart>('/auth/email/start', 'POST', { email })
}

export function confirmEmailVerification(challengeId: string, code: string): Promise<User> {
  return api<User>('/auth/email/confirm', 'POST', { challengeId, code })
}

export function getProvinces(): Promise<Division[]> { return raw<Division[]>('/locations/provinces') }
export function getWards(provinceCode: string): Promise<Division[]> { return raw<Division[]>(`/locations/provinces/${encodeURIComponent(provinceCode)}/wards`) }

export async function logout(): Promise<void> {
  try { await raw('/auth/logout', 'POST') } finally { accessToken = null }
}
