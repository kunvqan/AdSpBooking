import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { io } from 'socket.io-client'
import { API_URL, ApiError, requestJson } from '../../lib/api'
import { useAuth } from '../auth/auth.context'
import { bookingDate, bookingTime } from './types'

type ChatMessage = {
  id: number
  senderId: number
  text: string
  sentAt: string
}

type ChatPage = {
  canSend: boolean
  otherName: string
  hasMore: boolean
  items: ChatMessage[]
}

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const messages = new Map(current.map((message) => [message.id, message]))
  for (const message of incoming) messages.set(message.id, message)
  return [...messages.values()].sort((a, b) => a.id - b.id)
}

export function CancellationChat({
  bookingId,
  userId,
}: {
  bookingId: number
  userId: number
}) {
  const { post } = useAuth()
  const path = `/bookings/${bookingId}/cancellation/messages`
  const titleId = useId()
  const inputId = useId()
  const list = useRef<HTMLDivElement>(null)
  const olderScrollHeight = useRef<number | null>(null)
  const refresh = useRef<() => void>(() => {})
  const [page, setPage] = useState<ChatPage | null>(null)
  const [items, setItems] = useState<ChatMessage[]>([])
  const [connection, setConnection] = useState<
    'connecting' | 'connected' | 'offline'
  >('connecting')
  const [unavailable, setUnavailable] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [syncError, setSyncError] = useState('')
  const lastId = items.at(-1)?.id

  useEffect(() => {
    const controller = new AbortController()
    const base = new URL(API_URL, window.location.origin)
    const socket = io(base.origin, {
      path: base.pathname.replace(/\/$/, '') + '/booking-chat/socket.io',
      transports: ['websocket'],
      auth: { bookingId },
      autoConnect: false,
    })
    let syncedThrough: number | null = null
    let syncing = false
    let syncAgain = false

    async function sync() {
      if (controller.signal.aborted) return
      if (syncing) {
        syncAgain = true
        return
      }
      syncing = true
      try {
        let more: boolean
        do {
          const first = syncedThrough === null
          const query = first ? '' : `?after=${syncedThrough}`
          const result = await requestJson<ChatPage>(
            path + query,
            controller.signal,
          )
          if (controller.signal.aborted) return
          setPage((current) =>
            first || !current
              ? result
              : {
                  ...current,
                  canSend: result.canSend,
                  otherName: result.otherName,
                },
          )
          setItems((current) => mergeMessages(current, result.items))
          syncedThrough = result.items.at(-1)?.id ?? syncedThrough ?? 0
          more = !first && result.hasMore
          if (first && result.canSend && !socket.active) socket.connect()
        } while (more)
        setSyncError('')
      } catch (cause) {
        if (controller.signal.aborted) return
        if (cause instanceof ApiError && [401, 404].includes(cause.status)) {
          setUnavailable(true)
          socket.disconnect()
        } else {
          setSyncError(
            cause instanceof Error ? cause.message : 'Chưa tải được tin nhắn.',
          )
        }
      } finally {
        syncing = false
        if (syncAgain) {
          syncAgain = false
          void sync()
        }
      }
    }

    socket.on('chat:message', (message: ChatMessage) => {
      setItems((current) => mergeMessages(current, [message]))
    })
    socket.on('connect', () => {
      setConnection('connected')
      void sync()
    })
    socket.on('disconnect', (reason) => {
      setConnection('offline')
      if (reason === 'io server disconnect') void sync()
    })
    socket.on('connect_error', () => {
      setConnection('offline')
      if (!socket.active) void sync()
    })
    refresh.current = () => {
      if (!socket.connected && !socket.active) socket.connect()
      void sync()
    }
    void sync()
    return () => {
      controller.abort()
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [bookingId, path])

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [lastId])

  useEffect(() => {
    if (list.current && olderScrollHeight.current !== null) {
      list.current.scrollTop +=
        list.current.scrollHeight - olderScrollHeight.current
      olderScrollHeight.current = null
    }
  }, [items])

  async function loadOlder() {
    const first = items[0]
    if (!first || loadingOlder) return
    setLoadingOlder(true)
    setSendError('')
    try {
      const result = await requestJson<ChatPage>(`${path}?before=${first.id}`)
      olderScrollHeight.current = list.current?.scrollHeight ?? null
      setItems((current) => mergeMessages(current, result.items))
      setPage(result)
    } catch (cause) {
      if (cause instanceof ApiError && [401, 404].includes(cause.status))
        setUnavailable(true)
      else
        setSendError(
          cause instanceof Error ? cause.message : 'Chưa tải được tin cũ.',
        )
    } finally {
      setLoadingOlder(false)
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending || !page?.canSend) return
    setSending(true)
    setSendError('')
    try {
      const message = await post<ChatMessage>(path, { text })
      setItems((current) => mergeMessages(current, [message]))
      setDraft('')
    } catch (cause) {
      setSendError(
        cause instanceof Error ? cause.message : 'Chưa gửi được tin nhắn.',
      )
      if (cause instanceof ApiError && [401, 403, 404].includes(cause.status))
        refresh.current()
    } finally {
      setSending(false)
    }
  }

  if (unavailable) return null

  return (
    <section className="booking-chat" aria-labelledby={titleId}>
      <h3 id={titleId}>Trao đổi sau khi hủy</h3>
      {!page && !syncError && <p role="status">Đang tải cuộc chat…</p>}
      {page && (
        <>
          <p>
            Chat với <strong>{page.otherName}</strong>
          </p>
          <p role="status" className="booking-chat-status">
            {!page.canSend
              ? 'Cuộc chat chỉ cho phép xem lịch sử.'
              : connection === 'connected'
                ? 'Đã kết nối'
                : connection === 'connecting'
                  ? 'Đang kết nối…'
                  : 'Mất kết nối cập nhật tin mới.'}
          </p>
          {page.hasMore && (
            <button
              className="button button-secondary"
              type="button"
              disabled={loadingOlder}
              onClick={() => void loadOlder()}
            >
              {loadingOlder ? 'Đang tải…' : 'Tải tin nhắn cũ hơn'}
            </button>
          )}
          <div
            className="booking-chat-log"
            ref={list}
            role="log"
            aria-label="Tin nhắn"
          >
            {items.length === 0 && <p>Chưa có tin nhắn.</p>}
            {items.map((message) => {
              const own = message.senderId === userId
              return (
                <div
                  key={message.id}
                  className={`booking-chat-message${own ? ' is-own' : ''}`}
                >
                  <p>{message.text}</p>
                  <small>
                    {own ? 'Bạn' : page.otherName} ·{' '}
                    {bookingTime(message.sentAt)} {bookingDate(message.sentAt)}
                  </small>
                </div>
              )
            })}
          </div>
          {page.canSend && (
            <form
              className="booking-chat-form"
              onSubmit={(event) => void send(event)}
            >
              <label htmlFor={inputId}>Tin nhắn</label>
              <textarea
                id={inputId}
                rows={2}
                maxLength={1000}
                value={draft}
                disabled={sending}
                onChange={(event) => setDraft(event.target.value)}
              />
              <button
                type="submit"
                className="button button-primary"
                disabled={sending || !draft.trim()}
              >
                {sending ? 'Đang gửi…' : 'Gửi'}
              </button>
            </form>
          )}
        </>
      )}
      {sendError && <p role="alert">{sendError}</p>}
      {syncError && <p role="alert">{syncError}</p>}
      {(syncError || (page?.canSend && connection === 'offline')) && (
        <button
          className="button button-secondary"
          type="button"
          onClick={() => refresh.current()}
        >
          Thử kết nối lại
        </button>
      )}
    </section>
  )
}
