const API_URL = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'
).replace(/\/$/, '')

type HealthResponse = {
  status: 'ok'
  mysql: 'up'
  redis: 'up'
}

export async function checkApiConnection(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch(`${API_URL}/health`, { signal })

  if (!response.ok) {
    throw new Error(`Kiểm tra kết nối thất bại: HTTP ${response.status}`)
  }

  return response.json()
}
