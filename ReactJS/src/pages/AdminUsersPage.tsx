import { useCallback, useEffect, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { useAuth } from '../features/auth/auth.context'
import { roleNames } from '../features/auth/types'
import type { AuthUser, Role } from '../features/auth/types'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import type { VenueSummary } from '../features/venues/types'

type UserRow = Pick<
  AuthUser,
  'id' | 'name' | 'email' | 'phone' | 'role' | 'emailVerified' | 'venueIds'
>
type UserList = {
  items: UserRow[]
  total: number
  page: number
  totalPages: number
}

function AccessEditor({
  user,
  close,
  saved,
}: {
  user: UserRow
  close: () => void
  saved: (id: number) => void
}) {
  const auth = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const [role, setRole] = useState(user.role)
  const [venueIds, setVenueIds] = useState(user.venueIds)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<{ items: VenueSummary[] }>('/management/venues', signal),
    [],
  )
  const { resource, retry } = useApiResource('admin:venue-options', load)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await auth.post(
        `/admin/users/${user.id}/access`,
        {
          role,
          venueIds: role === 'OWNER' || role === 'STAFF' ? venueIds : [],
        },
        'PATCH',
      )
      saved(user.id)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể cập nhật quyền.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      className="access-dialog"
      ref={dialog}
      onCancel={(event) => {
        if (busy) event.preventDefault()
        else close()
      }}
      aria-labelledby="access-title"
    >
      <form onSubmit={submit}>
        <h2 id="access-title">Phân quyền tài khoản</h2>
        <p>
          {user.name} · {user.email}
        </p>
        <label htmlFor="access-role">Vai trò</label>
        <select
          id="access-role"
          value={role}
          onChange={(event) => {
            setRole(event.target.value as Role)
            if (
              event.target.value === 'ADMIN' ||
              event.target.value === 'CUSTOMER'
            )
              setVenueIds([])
          }}
        >
          {Object.entries(roleNames).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {(role === 'STAFF' || role === 'OWNER') && (
          <fieldset>
            <legend>Cụm sân được phân công</legend>
            {resource.status === 'loading' && (
              <LoadingState message="Đang tải cụm sân…" />
            )}
            {resource.status === 'error' && (
              <ErrorState message={resource.error.message} retry={retry} />
            )}
            {resource.status === 'success' &&
              (resource.data.items.length ? (
                resource.data.items.map((venue) => (
                  <label className="venue-checkbox" key={venue.id}>
                    <input
                      type="checkbox"
                      checked={venueIds.includes(venue.id)}
                      onChange={(event) =>
                        setVenueIds((old) =>
                          event.target.checked
                            ? [...old, venue.id]
                            : old.filter((id) => id !== venue.id),
                        )
                      }
                    />
                    {venue.name}
                  </label>
                ))
              ) : (
                <p>Chưa có cụm sân.</p>
              ))}
          </fieldset>
        )}
        <p className="auth-hint">
          Sau khi lưu, tài khoản được cập nhật cần đăng nhập lại.
        </p>
        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={close}
            disabled={busy}
          >
            Đóng
          </button>
          <button
            className="button button-primary"
            disabled={
              busy ||
              ((role === 'STAFF' || role === 'OWNER') &&
                resource.status !== 'success')
            }
          >
            {busy ? 'Đang lưu…' : 'Lưu phân quyền'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export function AdminUsersPage() {
  const auth = useAuth()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [message, setMessage] = useState('')
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<UserList>(
        `/admin/users?${new URLSearchParams({ q: query, page: String(page), pageSize: '10' })}`,
        signal,
      ),
    [query, page],
  )
  const { resource, retry } = useApiResource(
    `admin-users:${query}:${page}`,
    load,
  )
  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(draft.trim())
    setPage(1)
  }
  function saved(id: number) {
    setEditing(null)
    setMessage(
      'Đã cập nhật quyền và phân công. Tài khoản đó cần đăng nhập lại.',
    )
    retry()
    if (auth.session?.user?.id === id) void auth.refresh().catch(() => {})
  }
  return (
    <section className="container account-page">
      <p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p>
      <h1>Tài khoản và phân quyền</h1>
      <p className="page-description">
        Cấp vai trò và giới hạn phạm vi quản lý theo từng cụm sân.
      </p>
      <form className="admin-search" onSubmit={search}>
        <label className="sr-only" htmlFor="user-search">
          Tìm tài khoản
        </label>
        <input
          id="user-search"
          type="search"
          maxLength={100}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Tìm họ tên, email hoặc số điện thoại"
        />
        <button className="button button-primary">Tìm tài khoản</button>
      </form>
      {message && (
        <p role="status" className="auth-success">
          {message}
        </p>
      )}
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải tài khoản…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <>
          <p className="muted">{resource.data.total} tài khoản</p>
          {resource.data.items.length ? (
            <div className="table-scroll">
              <table className="admin-users-table">
                <thead>
                  <tr>
                    <th>Họ tên</th>
                    <th>Email / Số điện thoại</th>
                    <th>Vai trò</th>
                    <th>Phân công</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((user) => (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>
                        {user.email}
                        <small>{user.phone ?? 'Chưa có số điện thoại'}</small>
                      </td>
                      <td>{roleNames[user.role]}</td>
                      <td>
                        {user.role === 'ADMIN'
                          ? 'Toàn hệ thống'
                          : `${user.venueIds.length} cụm sân`}
                      </td>
                      <td>
                        <button
                          className="button button-secondary"
                          onClick={() => setEditing(user)}
                        >
                          Phân quyền
                          <span className="sr-only"> {user.email}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="request-state">
              <p>Không có tài khoản phù hợp.</p>
            </div>
          )}
          {resource.data.totalPages > 1 && (
            <div className="pagination">
              <button
                className="button button-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Trang trước
              </button>
              <span>
                Trang {page} / {resource.data.totalPages}
              </span>
              <button
                className="button button-secondary"
                disabled={page >= resource.data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                Trang sau
              </button>
            </div>
          )}
        </>
      )}
      {editing && (
        <AccessEditor
          key={editing.id}
          user={editing}
          close={() => setEditing(null)}
          saved={saved}
        />
      )}
    </section>
  )
}
