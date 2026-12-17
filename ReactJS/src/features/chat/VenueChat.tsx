import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/auth.context'
import { usePreferences } from '../../lib/preferences.context'
import { requestJson } from '../../lib/api'
import { ChatThread } from './ChatThread'
import { guestChats, saveGuestChat } from './storage'
import type { Conversation } from './types'

export function VenueChat({
  venueId,
  venueName,
}: {
  venueId: number
  venueName: string
}) {
  const auth = useAuth()
  const { t } = usePreferences()
  const user = auth.session?.user
  const [open, setOpen] = useState(false)
  const [conversation, setConversation] = useState<{
    id: number
    accessToken?: string
  } | null>(null)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const requestKey = useRef(crypto.randomUUID())
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const saved = !user && guestChats().find((row) => row.venueId === venueId)
    const load = saved
      ? Promise.resolve({ id: saved.id, accessToken: saved.token })
      : user
        ? requestJson<{ conversation: Conversation | null }>(
            `/chat/venues/${venueId}/conversation`,
            controller.signal,
          ).then((result) => result.conversation)
        : Promise.resolve(null)
    void load
      .then((result) => {
        if (!controller.signal.aborted) setConversation(result)
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : t('Chưa mở được chat.', 'Unable to open chat.'),
          )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [open, user, venueId, t])

  async function start() {
    setLoading(true)
    setError('')
    try {
      const result = await auth.post<Conversation>(
        `/chat/venues/${venueId}/conversation`,
        {
          requestKey: requestKey.current,
          ...(!user ? { guestName: name.trim() } : {}),
        },
      )
      setConversation(result)
      if (
        result.accessToken &&
        !saveGuestChat({
          id: result.id,
          token: result.accessToken,
          venueId,
          venueName,
        })
      )
        setError(
          t(
            'Trình duyệt không lưu được mã chat. Hãy giữ trang này mở để tiếp tục trò chuyện.',
            'Your browser could not save the chat token. Keep this page open to continue chatting.',
          ),
        )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa bắt đầu được trò chuyện.', 'Unable to start conversation.'),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="venue-chat-entry">
      <div className="venue-chat-entry-heading">
        <div>
          <h2>{t('Chat với cụm sân', 'Chat with Venue')}</h2>
          <p>
            {t(
              'Hỏi về sân, lịch chơi và thông tin đặt sân.',
              'Ask about courts, availability, and booking details.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="button button-primary"
          aria-expanded={open}
          disabled={auth.status !== 'ready'}
          onClick={() => {
            setOpen(!open)
            setLoading(!open)
          }}
        >
          {open
            ? t('Thu gọn chat', 'Hide chat')
            : t('Chat với cụm sân', 'Chat with venue')}
        </button>
      </div>
      {open && (
        <>
          {loading && (
            <p role="status">{t('Đang mở trò chuyện…', 'Opening chat…')}</p>
          )}
          {!loading && !conversation && (
            <form
              className="venue-chat-start"
              onSubmit={(event) => {
                event.preventDefault()
                void start()
              }}
            >
              {user ? (
                <p>
                  {t('Bắt đầu trò chuyện với tên', 'Start chatting as')}{' '}
                  <strong>{user.name}</strong>.
                </p>
              ) : (
                <div className="form-field">
                  <label htmlFor={`chat-name-${venueId}`}>
                    {t('Tên của bạn', 'Your name')}
                  </label>
                  <input
                    id={`chat-name-${venueId}`}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    required
                    autoComplete="name"
                  />
                  <p className="page-description">
                    {t(
                      'Cuộc chat Guest được mở lại trong cùng phiên trình duyệt. Không chia sẻ mã truy cập của bạn.',
                      'Guest chats can be reopened within the same browser session. Do not share your access token.',
                    )}
                  </p>
                </div>
              )}
              <button
                type="submit"
                className="button button-primary"
                disabled={loading || (!user && !name.trim())}
              >
                {t('Bắt đầu trò chuyện', 'Start conversation')}
              </button>
            </form>
          )}
          {conversation && (
            <ChatThread
              key={conversation.id}
              id={conversation.id}
              token={conversation.accessToken}
            />
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <Link className="back-link" to="/messages">
            {t('Mở danh sách trò chuyện →', 'Open all conversations →')}
          </Link>
        </>
      )}
    </section>
  )
}
