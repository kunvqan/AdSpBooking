import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../auth/auth.context'
import { submitOnEnter, usePreferences } from '../../lib/preferences.context'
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
  const { t, lang } = usePreferences()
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
          cause instanceof Error
            ? cause.message
            : t('Chưa tải được tin nhắn.', 'Unable to load messages.'),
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
  }, [id, token, path, onUpdated, t])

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
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa tải được tin cũ.', 'Unable to load older messages.'),
      )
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
        setError(
          t(
            'Cuộc trò chuyện đã được nhân viên khác tiếp nhận.',
            'This conversation has already been claimed by another staff member.',
          ),
        )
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
        setError(
          cause instanceof Error
            ? cause.message
            : t('Chưa thể tiếp nhận.', 'Unable to claim conversation.'),
        )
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
        cause instanceof Error
          ? cause.message
          : t('Chưa gửi được tin nhắn.', 'Unable to send message.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const conversation = page?.conversation
  return (
    <section
      className="venue-chat-thread"
      aria-label={t('Nội dung trò chuyện', 'Conversation messages')}
    >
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
                ? `${t('Người phụ trách:', 'Assigned to:')} ${conversation.managerName}`
                : t(
                    'Đang chờ nhân viên hoặc chủ sân tiếp nhận.',
                    'Waiting for venue staff or owner to join.',
                  )}
            </p>
            <small role="status">
              {connected
                ? t('Đã kết nối', 'Connected')
                : t('Đang kết nối lại…', 'Reconnecting…')}
            </small>
          </div>
          {conversation.canClaim && (
            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => void claim()}
            >
              {t('Tiếp nhận trò chuyện', 'Claim conversation')}
            </button>
          )}
        </header>
      )}
      {!page && !error && (
        <p role="status">
          {t('Đang tải cuộc trò chuyện…', 'Loading conversation…')}
        </p>
      )}
      {hasOlder && (
        <button
          type="button"
          className="button button-secondary"
          disabled={olderBusy}
          onClick={() => void loadOlder()}
        >
          {t('Tải tin nhắn cũ hơn', 'Load older messages')}
        </button>
      )}
      {!unavailable && (
        <div
          className="venue-chat-log"
          role="log"
          aria-label={t('Tin nhắn cụm sân', 'Venue chat messages')}
          ref={list}
        >
          {page && !items.length && (
            <p className="page-description">
              {t(
                'Bạn có thể gửi câu hỏi ngay tại đây.',
                'Feel free to send a question right here.',
              )}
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
                {new Date(message.sentAt).toLocaleString(
                  lang === 'en' ? 'en-US' : 'vi-VN',
                  {
                    timeZone: 'Asia/Ho_Chi_Minh',
                  },
                )}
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
          <label htmlFor={inputId}>{t('Tin nhắn', 'Message')}</label>
          <textarea
            id={inputId}
            rows={3}
            maxLength={1000}
            value={draft}
            placeholder={t(
              'Nhập tin nhắn… (Enter để gửi, Shift+Enter xuống dòng)',
              'Type a message… (Enter to send, Shift+Enter for new line)',
            )}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) =>
              submitOnEnter(event, Boolean(draft.trim()) && !busy)
            }
            disabled={busy}
            required
          />
          <button
            type="submit"
            className="button button-primary"
            disabled={busy || !draft.trim()}
          >
            {busy ? t('Đang gửi…', 'Sending…') : t('Gửi tin nhắn', 'Send message')}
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
          type="button"
          className="button button-secondary"
          onClick={() => syncRef.current()}
        >
          {t('Thử lại', 'Try again')}
        </button>
      )}
    </section>
  )
}
