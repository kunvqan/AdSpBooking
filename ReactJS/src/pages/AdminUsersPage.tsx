import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { useAuth } from '../features/auth/auth.context'
import { parseLocation } from '../features/maps/map-state'
import { submitOnEnter, usePreferences } from '../lib/preferences.context'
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
  const { t, roleLabel } = usePreferences()
  const dialog = useRef<HTMLDialogElement>(null)
  const [role, setRole] = useState(user.role)
  const [venueIds, setVenueIds] = useState(user.venueIds)
  const [venueQuery, setVenueQuery] = useState('')
  const [venueProvince, setVenueProvince] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<{ items: VenueSummary[] }>('/management/venues', signal),
    [],
  )
  const { resource, retry } = useApiResource('admin:venue-options', load)
  const venueOptions = useMemo(
    () =>
      resource.status === 'success'
        ? resource.data.items.map((venue) => ({
            venue,
            province: parseLocation(venue.address).province,
          }))
        : [],
    [resource],
  )
  const provinceList = useMemo(
    () =>
      [
        ...new Set(venueOptions.map((item) => item.province).filter(Boolean)),
      ].sort((a, b) => a.localeCompare(b, 'vi')),
    [venueOptions],
  )
  const visibleVenues = useMemo(() => {
    const q = venueQuery.trim().toLowerCase()
    return venueOptions.filter(({ venue, province }) => {
      if (venueProvince && province !== venueProvince) return false
      if (!q) return true
      return (
        venue.name.toLowerCase().includes(q) ||
        venue.address.toLowerCase().includes(q)
      )
    })
  }, [venueOptions, venueQuery, venueProvince])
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
        cause instanceof Error
          ? cause.message
          : t('Không thể cập nhật quyền.', 'Unable to update access.'),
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
        <h2 id="access-title">{t('Phân quyền tài khoản', 'Account Access')}</h2>
        <p>
          {user.name} · {user.email}
        </p>
        <label htmlFor="access-role">{t('Vai trò', 'Role')}</label>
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
          {Object.keys(roleNames).map((value) => (
            <option key={value} value={value}>
              {roleLabel(value as Role)}
            </option>
          ))}
        </select>
        {(role === 'STAFF' || role === 'OWNER') && (
          <fieldset>
            <legend>
              {t('Cụm sân được phân công', 'Assigned Venues')} ({venueIds.length})
            </legend>
            {resource.status === 'loading' && (
              <LoadingState
                message={t('Đang tải cụm sân…', 'Loading venues…')}
              />
            )}
            {resource.status === 'error' && (
              <ErrorState message={resource.error.message} retry={retry} />
            )}
            {resource.status === 'success' &&
              (venueOptions.length ? (
                <>
                  <div className="venue-picker-controls">
                    <input
                      type="search"
                      value={venueQuery}
                      onChange={(event) => setVenueQuery(event.target.value)}
                      placeholder={t('Tìm nhanh cụm sân…', 'Filter venues…')}
                      aria-label={t('Tìm cụm sân phân công', 'Filter venues')}
                      disabled={busy}
                    />
                    {provinceList.length > 1 && (
                      <select
                        aria-label={t('Lọc cụm sân theo tỉnh / thành', 'Filter venues by province')}
                        value={venueProvince}
                        onChange={(event) =>
                          setVenueProvince(event.target.value)
                        }
                        disabled={busy}
                      >
                        <option value="">
                          {t('Tất cả tỉnh / thành', 'All provinces')}
                        </option>
                        {provinceList.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="venue-checkbox-list">
                    {visibleVenues.length ? (
                      visibleVenues.map(({ venue }) => (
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
                          <span>
                            {venue.name}
                            <small>{venue.address}</small>
                          </span>
                        </label>
                      ))
                    ) : (
                      <p className="muted">
                        {t('Không có cụm sân phù hợp.', 'No matching venues.')}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p>{t('Chưa có cụm sân.', 'No venues yet.')}</p>
              ))}
          </fieldset>
        )}
        <p className="auth-hint">
          {t(
            'Sau khi lưu, tài khoản được cập nhật cần đăng nhập lại.',
            'After saving, the updated account will need to sign in again.',
          )}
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
            {t('Đóng', 'Close')}
          </button>
          <button
            type="submit"
            className="button button-primary"
            disabled={
              busy ||
              ((role === 'STAFF' || role === 'OWNER') &&
                resource.status !== 'success')
            }
          >
            {busy
              ? t('Đang lưu…', 'Saving…')
              : t('Lưu phân quyền', 'Save access')}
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
  const { t, lang, roleLabel } = usePreferences()
  const [name, setName] = useState(user.name)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [reason, setReason] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const self = user.id === auth.session?.user?.id
  const title =
    action === 'detail'
      ? t('Chi tiết tài khoản', 'Account Details')
      : action === 'profile'
        ? t('Sửa thông tin tài khoản', 'Edit Account Info')
        : action === 'delete'
          ? t('Xóa tài khoản', 'Delete Account')
          : user.blocked
            ? t('Mở khóa tài khoản', 'Unlock Account')
            : t('Khóa tài khoản', 'Lock Account')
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
          : t('Chưa cập nhật được tài khoản.', 'Unable to update account.'),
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
          <dt>{t('Vai trò', 'Role')}</dt>
          <dd>{roleLabel(user.role)}</dd>
        </div>
        <div>
          <dt>{t('Trạng thái', 'Status')}</dt>
          <dd>{user.blocked ? t('Đã khóa', 'Locked') : t('Đang mở', 'Active')}</dd>
        </div>
        <div>
          <dt>{t('Số điện thoại', 'Phone number')}</dt>
          <dd>{user.phone ?? t('Chưa bổ sung', 'Not set')}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            {user.emailVerified
              ? t('Đã xác thực', 'Verified')
              : t('Chưa xác thực', 'Unverified')}
          </dd>
        </div>
        <div>
          <dt>{t('Mật khẩu website', 'Password')}</dt>
          <dd>
            {user.hasPassword
              ? t('Đã thiết lập', 'Set')
              : t('Chưa thiết lập', 'Not set')}
          </dd>
        </div>
        <div>
          <dt>Google</dt>
          <dd>
            {user.googleLinked
              ? t('Đã liên kết', 'Linked')
              : t('Chưa liên kết', 'Not linked')}
          </dd>
        </div>
      </dl>
      {user.blockReason && (
        <p>
          {t('Lý do khóa:', 'Lock reason:')} {user.blockReason}
        </p>
      )}
      {user.blockedAt && (
        <p>
          {t('Thời điểm khóa:', 'Locked at:')}{' '}
          {new Date(user.blockedAt).toLocaleString(
            lang === 'en' ? 'en-US' : 'vi-VN',
            {
              timeZone: 'Asia/Ho_Chi_Minh',
            },
          )}
        </p>
      )}
      <p>
        {t('Phân công:', 'Assigned venues:')}{' '}
        {user.venues.length
          ? user.venues.map((venue) => venue.name).join(', ')
          : t('Chưa có cụm sân', 'None')}
      </p>
      <div>
        <strong>{t('Dữ liệu liên quan', 'Related Data')}</strong>
        {user.relatedData.length ? (
          <ul>
            {user.relatedData.map((row) => (
              <li key={row.name}>
                {row.name}: {row.count}
              </li>
            ))}
          </ul>
        ) : (
          <p>{t('Chưa có dữ liệu liên quan.', 'No related records.')}</p>
        )}
      </div>
      {action === 'profile' && (
        <>
          <div className="form-field">
            <label htmlFor="admin-user-name">{t('Họ và tên', 'Full name')}</label>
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
            <label htmlFor="admin-user-phone">
              {t('Số điện thoại', 'Phone number')}
            </label>
            <input
              id="admin-user-phone"
              type="tel"
              maxLength={20}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              disabled={busy}
            />
            <p>
              {t(
                'Để trống để bỏ số điện thoại. Tài khoản được sửa cần đăng nhập lại; email, mật khẩu và liên kết Google được giữ nguyên.',
                'Leave blank to clear phone number. The edited user will need to sign in again; email, password, and Google link stay intact.',
              )}
            </p>
          </div>
        </>
      )}
      {action === 'status' && (
        <>
          <p>
            {user.blocked
              ? t(
                  'Mở khóa để người dùng đăng nhập lại. Các phiên cũ không được phục hồi.',
                  'Unlock to let the user sign in again. Old sessions will not be restored.',
                )
              : t(
                  'Khóa sẽ thu hồi các phiên đăng nhập hiện có và chặn đăng nhập mới, kể cả Google. Đơn đặt, thanh toán, hồ sơ và lịch sử vẫn được giữ.',
                  'Locking revokes active sessions and blocks future sign-ins including Google. Bookings, payments, and history are preserved.',
                )}
          </p>
          {!user.blocked && (
            <div className="form-field">
              <label htmlFor="admin-block-reason">
                {t('Lý do khóa', 'Lock reason')}
              </label>
              <textarea
                id="admin-block-reason"
                required
                minLength={2}
                maxLength={500}
                rows={3}
                value={reason}
                placeholder={t(
                  'Nhập lý do khóa… (Enter để xác nhận, Shift+Enter xuống dòng)',
                  'Enter lock reason… (Enter to confirm, Shift+Enter for new line)',
                )}
                onChange={(event) => setReason(event.target.value)}
                onKeyDown={(event) => submitOnEnter(event, !busy && !self)}
                disabled={busy}
              />
            </div>
          )}
          {user.role === 'OWNER' && !user.blocked && (
            <p>
              {t(
                'Trước khi khóa, mỗi cụm được phân công cần có một OWNER khác đã xác thực và đang hoạt động.',
                'Before locking, each assigned venue must have another verified active owner.',
              )}
            </p>
          )}
        </>
      )}
      {action === 'delete' && (
        <>
          {!user.canDelete ? (
            <p role="status">
              {t(
                'Không thể xóa tài khoản này vì là tài khoản đang đăng nhập hoặc đã có dữ liệu liên quan. Hãy dùng chức năng khóa tài khoản khi phù hợp.',
                'This account cannot be deleted because it is your active account or has linked data. Use account lock instead.',
              )}
            </p>
          ) : (
            <div className="form-field">
              <label htmlFor="admin-delete-confirm">
                {t(
                  `Nhập lại email ${user.email} để xác nhận xóa vĩnh viễn`,
                  `Type ${user.email} to confirm permanent deletion`,
                )}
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
            {t('Tải lại thông tin mới nhất', 'Reload latest info')}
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
          {t('Đóng', 'Close')}
        </button>
        {action !== 'detail' && (
          <button
            type="submit"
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
              ? t('Đang xử lý…', 'Processing…')
              : action === 'profile'
                ? t('Lưu thông tin', 'Save info')
                : action === 'delete'
                  ? t('Xác nhận xóa vĩnh viễn', 'Confirm permanent deletion')
                  : user.blocked
                    ? t('Xác nhận mở khóa', 'Confirm unlock')
                    : t('Xác nhận khóa', 'Confirm lock')}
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
  const { t } = usePreferences()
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
      aria-label={t('Quản lý tài khoản', 'Account Management')}
      onCancel={(event) => {
        if (busy) event.preventDefault()
        else close()
      }}
    >
      {resource.status === 'loading' && (
        <LoadingState message={t('Đang tải tài khoản…', 'Loading account…')} />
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
          {t('Đóng', 'Close')}
        </button>
      )}
    </dialog>
  )
}

export function AdminUsersPage() {
  const auth = useAuth()
  const { t, roleLabel } = usePreferences()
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
    notice = t(
      'Đã cập nhật quyền và phân công. Tài khoản đó cần đăng nhập lại.',
      'Access and venue assignments updated. The user will need to sign in again.',
    ),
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
      <p className="eyebrow">{t('QUẢN TRỊ HỆ THỐNG', 'SYSTEM ADMINISTRATION')}</p>
      <h1>{t('Tài khoản và phân quyền', 'Accounts & Access Control')}</h1>
      <p className="page-description">
        {t(
          'Xem, sửa thông tin, khóa/mở khóa và phân quyền. Chỉ xóa tài khoản chưa có dữ liệu liên quan.',
          'View, edit, lock/unlock accounts, and manage role permissions. Only accounts with no linked data can be deleted.',
        )}
      </p>
      <form className="admin-search" onSubmit={search}>
        <label className="sr-only" htmlFor="user-search">
          {t('Tìm tài khoản', 'Search accounts')}
        </label>
        <input
          id="user-search"
          type="search"
          maxLength={100}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t(
            'Tìm họ tên, email hoặc số điện thoại',
            'Search name, email, or phone number',
          )}
        />
        <button type="submit" className="button button-primary">
          {t('Tìm tài khoản', 'Search')}
        </button>
        <select
          aria-label={t('Lọc trạng thái tài khoản', 'Filter account status')}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
          <option value="active">{t('Đang mở', 'Active')}</option>
          <option value="blocked">{t('Đã khóa', 'Locked')}</option>
        </select>
        <select
          aria-label={t('Lọc vai trò', 'Filter role')}
          value={role}
          onChange={(event) => {
            setRole(event.target.value)
            setPage(1)
          }}
        >
          <option value="">{t('Tất cả vai trò', 'All roles')}</option>
          {Object.keys(roleNames).map((value) => (
            <option key={value} value={value}>
              {roleLabel(value as Role)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="button button-secondary"
          onClick={retry}
        >
          {t('Tải lại danh sách', 'Reload list')}
        </button>
      </form>
      {message && (
        <p role="status" className="auth-success">
          {message}
        </p>
      )}
      {resource.status === 'loading' && (
        <LoadingState
          message={t('Đang tải tài khoản…', 'Loading accounts…')}
        />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <>
          <p className="muted">
            {resource.data.total} {t('tài khoản', 'accounts')}
          </p>
          {resource.data.items.length ? (
            <div className="table-scroll">
              <table className="admin-users-table">
                <thead>
                  <tr>
                    <th>{t('Họ tên', 'Name')}</th>
                    <th>{t('Email / Số điện thoại', 'Email / Phone')}</th>
                    <th>{t('Vai trò', 'Role')}</th>
                    <th>{t('Trạng thái', 'Status')}</th>
                    <th>{t('Phân công', 'Assigned')}</th>
                    <th>{t('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((user) => (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>
                        {user.email}
                        <small>
                          {user.phone ?? t('Chưa có số điện thoại', 'No phone')}
                        </small>
                      </td>
                      <td>{roleLabel(user.role)}</td>
                      <td>
                        <span
                          className={`admin-account-status${user.blocked ? ' is-blocked' : ''}`}
                        >
                          {user.blocked
                            ? t('Đã khóa', 'Locked')
                            : t('Đang mở', 'Active')}
                        </span>
                        {!user.emailVerified && (
                          <small>
                            {t('Chưa xác thực email', 'Email unverified')}
                          </small>
                        )}
                      </td>
                      <td>
                        {user.role === 'ADMIN'
                          ? t('Toàn hệ thống', 'System-wide')
                          : `${user.venueIds.length} ${t('cụm sân', 'venues')}`}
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
                            {t('Chi tiết', 'Details')}
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() =>
                              setSelection({ id: user.id, action: 'profile' })
                            }
                          >
                            {t('Sửa thông tin', 'Edit')}
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() => setEditing(user)}
                          >
                            {t('Phân quyền', 'Access')}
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
                            {user.blocked
                              ? t('Mở khóa', 'Unlock')
                              : t('Khóa', 'Lock')}
                          </button>
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={user.id === auth.session?.user?.id}
                            onClick={() =>
                              setSelection({ id: user.id, action: 'delete' })
                            }
                          >
                            {t('Xóa', 'Delete')}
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
              <p>
                {t('Không có tài khoản phù hợp.', 'No matching accounts found.')}
              </p>
            </div>
          )}
          {resource.data.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="button button-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                {t('Trang trước', 'Previous')}
              </button>
              <span>
                {t('Trang', 'Page')} {page} / {resource.data.totalPages}
              </span>
              <button
                type="button"
                className="button button-secondary"
                disabled={page >= resource.data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                {t('Trang sau', 'Next')}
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
