import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { requestJson } from '../lib/api'
import { ChatThread } from '../features/chat/ChatThread'
import { chatSocket } from '../features/chat/realtime'
import { guestChats } from '../features/chat/storage'
import type { Conversation, ConversationList } from '../features/chat/types'

export function MessagesPage({ managed = false }: { managed?: boolean }) {
  const user = useAuth().session?.user
  const { id } = useParams()
  return (
    <MessagesView
      key={`${managed}:${id}:${user?.id ?? 'guest'}`}
      managed={managed}
      venueId={id}
    />
  )
}

function MessagesView({
  managed,
  venueId,
}: {
  managed: boolean
  venueId?: string
}) {
  const auth = useAuth()
  const user = auth.session?.user
  const [items, setItems] = useState<Conversation[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => {
    setLoading(true)
    setRevision((value) => value + 1)
  }, [])
  const validVenue =
    venueId !== undefined &&
    /^[1-9]\d*$/.test(venueId) &&
    Number(venueId) <= 2147483647
  useEffect(() => {
    document.title = `${managed ? 'Hộp thư cụm sân' : 'Tin nhắn'} | AdSpBooking`
    if (auth.status !== 'ready') return
    if (managed && !validVenue) return
    const saved: Conversation[] = guestChats().map((row) => ({
      id: row.id,
      venue: { id: row.venueId, name: row.venueName },
      customerName: 'Khách vãng lai',
      isGuest: true,
      managerName: null,
      status: 'WAITING',
      isManager: false,
      canClaim: false,
      canSend: true,
      updatedAt: '',
      accessToken: row.token,
    }))
    const controller = new AbortController()
    const path = managed
      ? `/management/venues/${venueId}/conversations`
      : '/chat/conversations'
    const load = user
      ? requestJson<ConversationList>(`${path}?page=${page}`, controller.signal)
      : Promise.resolve({ items: saved, totalPages: 1 })
    void load
      .then((result) => {
        if (controller.signal.aborted) return
        setItems(result.items)
        setTotalPages(result.totalPages)
        setError('')
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : 'Chưa tải được hộp thư.',
          )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [auth.status, user, managed, venueId, validVenue, page, revision])

  useEffect(() => {
    if (!managed || !validVenue || auth.status !== 'ready') return
    const socket = chatSocket({ venueId: Number(venueId) })
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 150)
    }
    socket.on('support:updated', update)
    socket.on('connect', update)
    socket.connect()
    return () => {
      clearTimeout(timer)
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [managed, validVenue, venueId, auth.status, refresh])

  const token =
    !user && selected !== null
      ? guestChats().find((row) => row.id === selected)?.token
      : undefined
  return (
    <section className="container account-page">
      <Link className="back-link" to={managed ? '/management' : '/venues'}>
        ← {managed ? 'Quản lý cụm sân' : 'Khám phá sân'}
      </Link>
      <p className="eyebrow">TRÒ CHUYỆN TRỰC TUYẾN</p>
      <h1>{managed ? 'Hộp thư cụm sân' : 'Tin nhắn của bạn'}</h1>
      <p className="page-description">
        {managed
          ? 'Tiếp nhận cuộc chat đang chờ hoặc tiếp tục hỗ trợ khách bạn phụ trách.'
          : user
            ? 'Các cuộc trò chuyện của bạn với cụm sân.'
            : 'Các cuộc chat Guest đã lưu trong phiên trình duyệt này.'}
      </p>
      <div className="venue-chat-layout">
        <aside className="venue-chat-sidebar" aria-label="Danh sách trò chuyện">
          <button
            className="button button-secondary"
            onClick={refresh}
            disabled={loading}
          >
            Làm mới hộp thư
          </button>
          {loading && (!managed || validVenue) && (
            <p role="status">Đang tải hộp thư…</p>
          )}
          {!loading && !items.length && !error && (
            <p>Chưa có cuộc trò chuyện.</p>
          )}
          {items.map((row) => (
            <button
              key={row.id}
              className={`venue-chat-list-item${selected === row.id ? ' is-selected' : ''}`}
              aria-pressed={selected === row.id}
              onClick={() => setSelected(row.id)}
            >
              <strong>{managed ? row.customerName : row.venue.name}</strong>
              <span>
                {managed && row.isGuest ? 'Guest · ' : ''}
                {!user
                  ? 'Mở cuộc trò chuyện'
                  : row.status === 'WAITING'
                    ? 'Chờ tiếp nhận'
                    : `Phụ trách: ${row.managerName}`}
              </span>
            </button>
          ))}
          {totalPages > 1 && (
            <div className="dialog-actions">
              <button
                className="button button-secondary"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Trước
              </button>
              <span>
                {page}/{totalPages}
              </span>
              <button
                className="button button-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Sau
              </button>
            </div>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {managed && !validVenue && (
            <p className="auth-error" role="alert">
              Mã cụm sân không hợp lệ.
            </p>
          )}
        </aside>
        {selected === null ? (
          <div className="venue-chat-empty">
            <h2>Chọn một cuộc trò chuyện</h2>
            <p>
              {managed
                ? 'Những cuộc chat mới sẽ xuất hiện trong hộp thư.'
                : 'Bạn có thể bắt đầu chat ngay tại trang chi tiết cụm sân.'}
            </p>
          </div>
        ) : (
          <ChatThread
            key={selected}
            id={selected}
            token={token}
            onUpdated={refresh}
          />
        )}
      </div>
    </section>
  )
}
