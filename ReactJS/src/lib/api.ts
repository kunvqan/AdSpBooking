export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function requestJson<T>(
  path: string,
  signal?: AbortSignal,
  options: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      signal,
      credentials: 'include',
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(
      'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối và thử lại.',
    )
  }

  if (!response.ok) {
    let message = 'Không thể tải dữ liệu. Vui lòng thử lại.'
    let code: string | undefined
    try {
      const body: unknown = await response.json()
      if (
        body &&
        typeof body === 'object' &&
        'code' in body &&
        typeof body.code === 'string'
      )
        code = body.code
      if (body && typeof body === 'object' && 'message' in body) {
        if (typeof body.message === 'string') message = body.message
        else if (Array.isArray(body.message)) {
          const messages = body.message.filter(
            (item): item is string => typeof item === 'string',
          )
          if (messages.length) message = messages.join(' ')
        }
      }
    } catch {
      // Non-JSON error pages use the same readable fallback.
    }
    if (response.status >= 500)
      message = 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'
    if (response.status === 401 && !path.startsWith('/auth/'))
      window.dispatchEvent(new Event('auth:expired'))
    throw new ApiError(response.status, message, code)
  }
  return response.json()
}

type HealthResponse = { status: 'ok'; mysql: 'up'; redis: 'up' }

export function checkApiConnection(signal?: AbortSignal) {
  return requestJson<HealthResponse>('/health', signal)
}
