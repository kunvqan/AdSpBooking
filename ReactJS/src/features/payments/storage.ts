const contextKey = 'adspbooking:payment-returns'
type PaymentContext = {
  reference: string
  returnToken: string
  expires: number
}

function contexts(storage: Storage): PaymentContext[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(contextKey) ?? '[]')
    return Array.isArray(value)
      ? value
          .filter(
            (item): item is PaymentContext =>
              item &&
              typeof item.reference === 'string' &&
              /^ASB[a-f0-9]{32}$/.test(item.reference) &&
              typeof item.returnToken === 'string' &&
              /^[a-f0-9]{64,2048}$/.test(item.returnToken) &&
              Number.isFinite(item.expires) &&
              item.expires > Date.now(),
          )
          .slice(0, 20)
      : []
  } catch {
    return []
  }
}

export function savePaymentReturn(
  reference: string,
  returnToken: string,
): void {
  let saved = false
  for (const name of ['sessionStorage', 'localStorage'] as const) {
    try {
      const storage = window[name]
      // Persist only the server-encrypted context; no plain Guest token or login session.
      storage.setItem(
        contextKey,
        JSON.stringify(
          [
            { reference, returnToken, expires: Date.now() + 86400000 },
            ...contexts(storage).filter((item) => item.reference !== reference),
          ].slice(0, 20),
        ),
      )
      saved = true
    } catch {
      /* Try the other browser storage. */
    }
  }
  if (!saved)
    throw new Error(
      'Chưa lưu được thông tin quay về. Hãy cho phép lưu trữ trình duyệt rồi nhấn thanh toán lại.',
    )
}

export function paymentReturnToken(reference: string): string | undefined {
  for (const name of ['sessionStorage', 'localStorage'] as const) {
    try {
      const entry = contexts(window[name]).find(
        (item) => item.reference === reference,
      )
      if (entry) return entry.returnToken
    } catch {
      /* Storage can be disabled. */
    }
  }
}

const requestKeys = new Map<number, string>()
export function paymentRequestKey(id: number): string {
  const key = `adspbooking:payment-request:${id}`
  try {
    const saved = sessionStorage.getItem(key)
    if (saved && /^[a-f0-9-]{36}$/.test(saved)) return saved
  } catch {
    /* Keep the key in memory. */
  }
  const value = requestKeys.get(id) ?? crypto.randomUUID()
  requestKeys.set(id, value)
  try {
    sessionStorage.setItem(key, value)
  } catch {
    /* Keep the key in memory. */
  }
  return value
}

export function clearPaymentRequest(id: number): void {
  requestKeys.delete(id)
  try {
    sessionStorage.removeItem(`adspbooking:payment-request:${id}`)
  } catch {
    /* Storage can be disabled. */
  }
}
