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
> & { blocked: boolean; version: number }

type UserDetail = UserRow & {
  hasPassword: boolean
  googleLinked: boolean
  blockReason: string | null
  blockedAt: string | null
  venues: { id: number; name: string }[]
  relatedData: { name: string; count: number }[]
  canDelete: boolean
}
type Action = 'detail' | 'profile' | 'status' | 'delete'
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
          version: user.version,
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
          disabled={busy}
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
                      disabled={busy}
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

function UserManagementForm({
  user,
  action,
  busy,
  setBusy,
  close,
  saved,
  reload,
}: {
  user: UserDetail
  action: Action
  busy: boolean
  setBusy: (value: boolean) => void
  close: () => void
  saved: (id: number, message: string, deleted: boolean) => void
  reload: () => void
}) {
  const auth = useAuth()
  const [name, setName] = useState(user.name)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [reason, setReason] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const self = user.id === auth.session?.user?.id
  const title =
    action === 'detail'
      ? 'Chi tiết tài khoản'
      : action === 'profile'
        ? 'Sửa thông tin tài khoản'
        : action === 'delete'
          ? 'Xóa tài khoản'
          : user.blocked
            ? 'Mở khóa tài khoản'
            : 'Khóa tài khoản'
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || action === 'detail') return
    setBusy(true)
    setError('')
    try {
      const path = `/admin/users/${user.id}`
      const result =
        action === 'profile'
          ? await auth.post<{ message: string }>(
              path + '/profile',
              { name, phone, version: user.version },
              'PATCH',
            )
          : action === 'status'
            ? await auth.post<{ message: string }>(
                path + '/status',
                {
                  blocked: !user.blocked,
                  ...(!user.blocked ? { reason } : {}),
                  version: user.version,
                },
                'PATCH',
              )
            : await auth.post<{ message: string }>(
                path,
                { version: user.version, confirmationEmail: confirmation },
                'DELETE',
              )
      saved(user.id, result.message, action === 'delete')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Chưa cập nhật được tài khoản.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit}>
      <h2 id="user-management-title">{title}</h2>
      <p>
        <strong>{user.name}</strong> · {user.email}
      </p>
      <dl className="admin-account-details">
        <div>
          <dt>Vai trò</dt>
          <dd>{roleNames[user.role]}</dd>
        </div>
        <div>
          <dt>Trạng thái</dt>
          <dd>{user.blocked ? 'Đã khóa' : 'Đang mở'}</dd>
        </div>
        <div>
          <dt>Số điện thoại</dt>
          <dd>{user.phone ?? 'Chưa bổ sung'}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{user.emailVerified ? 'Đã xác thực' : 'Chưa xác thực'}</dd>
        </div>
        <div>
          <dt>Mật khẩu website</dt>
          <dd>{user.hasPassword ? 'Đã thiết lập' : 'Chưa thiết lập'}</dd>
        </div>
        <div>
          <dt>Google</dt>
          <dd>{user.googleLinked ? 'Đã liên kết' : 'Chưa liên kết'}</dd>
        </div>
      </dl>
      {user.blockReason && <p>Lý do khóa: {user.blockReason}</p>}
      {user.blockedAt && (
        <p>
          Thời điểm khóa:{' '}
          {new Date(user.blockedAt).toLocaleString('vi-VN', {
            timeZone: 'Asia/Ho_Chi_Minh',
          })}
        </p>
      )}
      <p>
        Phân công:{' '}
        {user.venues.length
          ? user.venues.map((venue) => venue.name).join(', ')
          : 'Chưa có cụm sân'}
      </p>
      <div>
        <strong>Dữ liệu liên quan</strong>
        {user.relatedData.length ? (
          <ul>
            {user.relatedData.map((row) => (
              <li key={row.name}>
                {row.name}: {row.count}
              </li>
            ))}
          </ul>
        ) : (
          <p>Chưa có dữ liệu liên quan.</p>
        )}
      </div>
      {action === 'profile' && (
        <>
          <div className="form-field">
            <label htmlFor="admin-user-name">Họ và tên</label>
            <input
              id="admin-user-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={100}
              required
              disabled={busy}
            />
          </div>
          <div className="form-field">
            <label htmlFor="admin-user-phone">Số điện thoại</label>
            <input
              id="admin-user-phone"
              type="tel"
              maxLength={20}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              disabled={busy}
            />
            <p>
              Để trống để bỏ số điện thoại. Tài khoản được sửa cần đăng nhập
              lại; email, mật khẩu và liên kết Google được giữ nguyên.
            </p>
          </div>
        </>
      )}
      {action === 'status' && (
        <>
          <p>
            {user.blocked
              ? 'Mở khóa để người dùng đăng nhập lại. Các phiên cũ không được phục hồi.'
              : 'Khóa sẽ thu hồi các phiên đăng nhập hiện có và chặn đăng nhập mới, kể cả Google. Đơn đặt, thanh toán, hồ sơ và lịch sử vẫn được giữ.'}
          </p>
          {!user.blocked && (
            <div className="form-field">
              <label htmlFor="admin-block-reason">Lý do khóa</label>
              <textarea
                id="admin-block-reason"
                required
                minLength={2}
                maxLength={500}
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                disabled={busy}
              />
            </div>
          )}
          {user.role === 'OWNER' && !user.blocked && (
            <p>
              Trước khi khóa, mỗi cụm được phân công cần có một OWNER khác đã
              xác thực và đang hoạt động.
            </p>
          )}
        </>
      )}
      {action === 'delete' && (
        <>
          {!user.canDelete ? (
            <p role="status">
              Không thể xóa tài khoản này vì là tài khoản đang đăng nhập hoặc đã
              có dữ liệu liên quan. Hãy dùng chức năng khóa tài khoản khi phù
              hợp.
            </p>
          ) : (
            <div className="form-field">
              <label htmlFor="admin-delete-confirm">
                Nhập lại email {user.email} để xác nhận xóa vĩnh viễn
              </label>
              <input
                id="admin-delete-confirm"
                type="email"
                autoComplete="off"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
                disabled={busy}
              />
            </div>
          )}
        </>
      )}
      {error && (
        <>
          <p className="auth-error" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="button button-secondary"
            onClick={reload}
            disabled={busy}
          >
            Tải lại thông tin mới nhất
          </button>
        </>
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
        {action !== 'detail' && (
          <button
            className="button button-primary"
            disabled={
              busy ||
              (action === 'status' && self) ||
              (action === 'delete' &&
                (!user.canDelete ||
                  confirmation.trim().toLowerCase() !== user.email))
            }
          >
            {busy
              ? 'Đang xử lý…'
              : action === 'profile'
                ? 'Lưu thông tin'
                : action === 'delete'
                  ? 'Xác nhận xóa vĩnh viễn'
                  : user.blocked
                    ? 'Xác nhận mở khóa'
                    : 'Xác nhận khóa'}
          </button>
        )}
      </div>
    </form>
  )
}

function UserManagementDialog({
  userId,
  action,
  close,
  saved,
}: {
  userId: number
  action: Action
  close: () => void
  saved: (id: number, message: string, deleted: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<UserDetail>(`/admin/users/${userId}`, signal),
    [userId],
  )
  const { resource, retry } = useApiResource(`admin-user:${userId}`, load)
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="access-dialog"
      aria-label="Quản lý tài khoản"
      onCancel={(event) => {
        if (busy) event.preventDefault()
        else close()
      }}
    >
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải tài khoản…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <UserManagementForm
          key={`${resource.data.id}:${resource.data.version}`}
          user={resource.data}
          action={action}
          busy={busy}
          setBusy={setBusy}
          close={close}
          saved={saved}
          reload={retry}
        />
      )}
      {resource.status !== 'success' && (
        <button
          type="button"
          className="button button-secondary"
          onClick={close}
        >
          Đóng
        </button>
      )}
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
  const [selection, setSelection] = useState<{
    id: number
    action: Action
  } | null>(null)
  const [status, setStatus] = useState('all')
  const [role, setRole] = useState('')
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<UserList>(
        `/admin/users?${new URLSearchParams({ q: query, page: String(page), pageSize: '10', status, role })}`,
        signal,
      ),
    [query, page, status, role],
  )
  const { resource, retry } = useApiResource(
    `admin-users:${query}:${page}:${status}:${role}`,
    load,
  )
  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(draft.trim())
    setPage(1)
  }
  function saved(
    id: number,
    notice = 'Đã cập nhật quyền và phân công. Tài khoản đó cần đăng nhập lại.',
    deleted = false,
  ) {
    setEditing(null)
    setSelection(null)
    setMessage(notice)
    if (
      deleted &&
      page > 1 &&
      resource.status === 'success' &&
      resource.data.items.length === 1
    )
      setPage(page - 1)
    else retry()
    if (auth.session?.user?.id === id) void auth.refresh().catch(() => {})
  }
  return (
    <section className="container account-page">
      <p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p>
      <h1>Tài khoản và phân quyền</h1>
      <p className="page-description">
        Xem, sửa thông tin, khóa/mở khóa và phân quyền. Chỉ xóa tài khoản chưa
        có dữ liệu liên quan.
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
        <select
          aria-label="Lọc trạng thái tài khoản"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang mở</option>
          <option value="blocked">Đã khóa</option>
        </select>
        <select
          aria-label="Lọc vai trò"
          value={role}
          onChange={(event) => {
            setRole(event.target.value)
            setPage(1)
          }}
        >
          <option value="">Tất cả vai trò</option>
          {Object.entries(roleNames).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="button button-secondary"
          onClick={retry}
        >
          Tải lại danh sách
        </button>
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
                    <th>Trạng thái</th>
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
                        <span
                          className={`admin-account-status${user.blocked ? ' is-blocked' : ''}`}
                        >
                          {user.blocked ? 'Đã khóa' : 'Đang mở'}
                        </span>
                        {!user.emailVerified && (
                          <small>Chưa xác thực email</small>
                        )}
                      </td>
                      <td>
                        {user.role === 'ADMIN'
                          ? 'Toàn hệ thống'
                          : `${user.venueIds.length} cụm sân`}
                      </td>
                      <td>
                        <div className="admin-user-actions">
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() =>
                              setSelection({ id: user.id, action: 'detail' })
                            }
                          >
                            Chi tiết
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() =>
                              setSelection({ id: user.id, action: 'profile' })
                            }
                          >
                            Sửa thông tin
                          </button>
                          <button
                            className="button button-secondary"
                            onClick={() => setEditing(user)}
                          >
                            Phân quyền
                            <span className="sr-only"> {user.email}</span>
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={user.id === auth.session?.user?.id}
                            onClick={() =>
                              setSelection({ id: user.id, action: 'status' })
                            }
                          >
                            {user.blocked ? 'Mở khóa' : 'Khóa'}
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={user.id === auth.session?.user?.id}
                            onClick={() =>
                              setSelection({ id: user.id, action: 'delete' })
                            }
                          >
                            Xóa
                          </button>
                        </div>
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
      {selection && (
        <UserManagementDialog
          key={`${selection.id}:${selection.action}`}
          userId={selection.id}
          action={selection.action}
          close={() => setSelection(null)}
          saved={saved}
        />
      )}
    </section>
  )
}
