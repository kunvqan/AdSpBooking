import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../auth/auth.context'
import { ApiError, requestJson } from '../../lib/api'
import { chatSocket } from './realtime'
import type { ChatMessage, MessagePage } from './types'

function merge(current: ChatMessage[], incoming: ChatMessage[]) {
  const rows = new Map(current.map((row) => [row.id, row]))
  for (const row of incoming) rows.set(row.id, row)
  return [...rows.values()].sort((a, b) => a.id - b.id)
}

export function ChatThread({
  id,
  token,
  onUpdated,
}: {
  id: number
  token?: string
  onUpdated?: () => void
}) {
  const auth = useAuth()
  const inputId = useId()
  const [page, setPage] = useState<MessagePage | null>(null)
  const [items, setItems] = useState<ChatMessage[]>([])
  const [hasOlder, setHasOlder] = useState(false)
  const [connected, setConnected] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [olderBusy, setOlderBusy] = useState(false)
  const pending = useRef<{ text: string; key: string } | null>(null)
  const syncRef = useRef<() => void>(() => {})
  const list = useRef<HTMLDivElement>(null)
  const olderHeight = useRef<number | null>(null)
  const lastId = items.at(-1)?.id
  const path = `/chat/conversations/${id}`

  useEffect(() => {
    const controller = new AbortController()
    const socket = chatSocket({ conversationId: id, accessToken: token })
    let cursor: number | null = null,
      running = false,
      again = false,
      closed = false
    async function sync() {
      if (controller.signal.aborted) return
      if (running) {
        again = true
        return
      }
      running = true
      try {
        let more: boolean
        do {
          const first = cursor === null
          const result = await requestJson<MessagePage>(
            `${path}/messages${first ? '' : `?after=${cursor}`}`,
            controller.signal,
            { headers: token ? { 'X-Chat-Token': token } : {} },
          )
          if (controller.signal.aborted) return
          setPage(result)
          setItems((current) => merge(current, result.items))
          if (first) setHasOlder(result.hasMore)
          cursor = result.items.at(-1)?.id ?? cursor ?? 0
          more = !first && result.hasMore
          if (first && !socket.active) socket.connect()
        } while (more)
        setError('')
      } catch (cause) {
        if (controller.signal.aborted) return
        if (cause instanceof ApiError && [401, 404].includes(cause.status)) {
          closed = true
          setUnavailable(true)
          setItems([])
          setPage(null)
          socket.disconnect()
        }
        setError(
          cause instanceof Error ? cause.message : 'Chưa tải được tin nhắn.',
        )
      } finally {
        running = false
        if (again) {
          again = false
          void sync()
        }
      }
    }
    socket.on('support:updated', () => {
      void sync()
      onUpdated?.()
    })
    socket.on('connect', () => {
      setConnected(true)
      void sync()
    })
    socket.on('disconnect', () => {
      setConnected(false)
      void sync()
    })
    socket.on('connect_error', () => setConnected(false))
    const refresh = () => {
      if (closed) return
      if (!socket.active) socket.connect()
      void sync()
    }
    syncRef.current = refresh
    window.addEventListener('focus', refresh)
    void sync()
    return () => {
      controller.abort()
      socket.removeAllListeners()
      socket.disconnect()
      window.removeEventListener('focus', refresh)
    }
  }, [id, token, path, onUpdated])

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [lastId])
  useEffect(() => {
    if (list.current && olderHeight.current !== null) {
      list.current.scrollTop += list.current.scrollHeight - olderHeight.current
      olderHeight.current = null
    }
  }, [items])

  async function loadOlder() {
    if (!items[0] || olderBusy) return
    setOlderBusy(true)
    try {
      const result = await requestJson<MessagePage>(
        `${path}/messages?before=${items[0].id}`,
        undefined,
        { headers: token ? { 'X-Chat-Token': token } : {} },
      )
      olderHeight.current = list.current?.scrollHeight ?? null
      setItems((current) => merge(current, result.items))
      setHasOlder(result.hasMore)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa tải được tin cũ.')
    } finally {
      setOlderBusy(false)
    }
  }

  async function claim() {
    setBusy(true)
    setError('')
    try {
      await auth.post(`${path}/claim`)
      syncRef.current()
      onUpdated?.()
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError('Cuộc trò chuyện đã được nhân viên khác tiếp nhận.')
        setPage((current) =>
          current
            ? {
                ...current,
                conversation: {
                  ...current.conversation,
                  canClaim: false,
                  canSend: false,
                },
              }
            : current,
        )
      } else {
        setError(cause instanceof Error ? cause.message : 'Chưa thể tiếp nhận.')
        syncRef.current()
      }
      onUpdated?.()
    } finally {
      setBusy(false)
    }
  }

  async function send() {
    const text = draft.trim()
    if (!text || busy || !page?.conversation.canSend) return
    if (pending.current?.text !== text)
      pending.current = { text, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const message = await auth.post<ChatMessage>(`${path}/messages`, {
        text,
        requestKey: pending.current.key,
        accessToken: token,
      })
      setItems((current) => merge(current, [message]))
      setDraft('')
      pending.current = null
      onUpdated?.()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Chưa gửi được tin nhắn.',
      )
    } finally {
      setBusy(false)
    }
  }

  const conversation = page?.conversation
  return (
    <section className="venue-chat-thread" aria-label="Nội dung trò chuyện">
      {conversation && (
        <header className="venue-chat-thread-heading">
          <div>
            <h2>
              {conversation.isManager
                ? conversation.customerName
                : conversation.venue.name}
            </h2>
            <p>
              {conversation.managerName
                ? `Người phụ trách: ${conversation.managerName}`
                : 'Đang chờ nhân viên hoặc chủ sân tiếp nhận.'}
            </p>
            <small role="status">
              {connected ? 'Đã kết nối' : 'Đang kết nối lại…'}
            </small>
          </div>
          {conversation.canClaim && (
            <button
              className="button button-primary"
              disabled={busy}
              onClick={() => void claim()}
            >
              Tiếp nhận trò chuyện
            </button>
          )}
        </header>
      )}
      {!page && !error && <p role="status">Đang tải cuộc trò chuyện…</p>}
      {hasOlder && (
        <button
          className="button button-secondary"
          disabled={olderBusy}
          onClick={() => void loadOlder()}
        >
          Tải tin nhắn cũ hơn
        </button>
      )}
      {!unavailable && (
        <div
          className="venue-chat-log"
          role="log"
          aria-label="Tin nhắn cụm sân"
          ref={list}
        >
          {page && !items.length && (
            <p className="page-description">
              Bạn có thể gửi câu hỏi ngay tại đây.
            </p>
          )}
          {items.map((message) => (
            <article
              key={message.id}
              className={`venue-chat-message${(conversation?.isManager ? message.side === 'MANAGER' : message.side === 'CUSTOMER') ? ' is-own' : ''}`}
            >
              <p>{message.text}</p>
              <small>
                {message.senderName} ·{' '}
                {new Date(message.sentAt).toLocaleString('vi-VN', {
                  timeZone: 'Asia/Ho_Chi_Minh',
                })}
              </small>
            </article>
          ))}
        </div>
      )}
      {conversation?.canSend && (
        <form
          className="venue-chat-form"
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
        >
          <label htmlFor={inputId}>Tin nhắn</label>
          <textarea
            id={inputId}
            rows={3}
            maxLength={1000}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={busy}
            required
          />
          <button
            className="button button-primary"
            disabled={busy || !draft.trim()}
          >
            {busy ? 'Đang gửi…' : 'Gửi tin nhắn'}
          </button>
        </form>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {!unavailable && error && (
        <button
          className="button button-secondary"
          onClick={() => syncRef.current()}
        >
          Thử lại
        </button>
      )}
    </section>
  )
}
