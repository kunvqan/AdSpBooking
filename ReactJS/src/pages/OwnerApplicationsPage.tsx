import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { googleMapsUrl } from '../features/maps/google-maps'
import { ApiError, requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import {
  VenueImages,
  VenueProfileForm,
} from '../features/venues/VenueProfileForm'
import type {
  VenueImage,
  VenueProfile,
} from '../features/venues/VenueProfileForm'

type Application = {
  id: number
  version: number
  applicantId: number
  applicantName: string
  applicantEmail: string
  name: string
  address: string
  longitude: number | null
  latitude: number | null
  phone: string
  status: 'PENDING' | 'NEEDS_CHANGES' | 'REJECTED' | 'APPROVED' | 'CANCELLED'
  note: string | null
  venueId: number | null
  createdAt: string
  images: VenueImage[]
}
type Page = {
  items: Application[]
  total: number
  page: number
  totalPages: number
  activeApplication: Application | null
}
const names = {
  PENDING: 'Chờ duyệt',
  NEEDS_CHANGES: 'Cần bổ sung',
  REJECTED: 'Đã từ chối',
  APPROVED: 'Đã duyệt',
  CANCELLED: 'Đã hủy đăng ký',
}
const profile = (item: Application): VenueProfile => ({
  ...item,
})

function ReviewActions({
  application,
  done,
  conflict,
}: {
  application: Application
  done: (message: string) => void
  conflict: (message: string) => void
}) {
  const auth = useAuth()
  const [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function review(decision: 'APPROVED' | 'REJECTED' | 'NEEDS_CHANGES') {
    if (busy) return
    if (decision !== 'APPROVED' && note.trim().length < 2) {
      setError('Vui lòng ghi rõ lý do hoặc thông tin cần bổ sung.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await auth.post(`/admin/owner-applications/${application.id}/review`, {
        decision,
        version: application.version,
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      done(
        decision === 'APPROVED'
          ? 'Đã duyệt, tạo cụm sân và phân công OWNER. Cụm mới đang ẩn với khách.'
          : 'Đã xử lý hồ sơ và lưu phản hồi cho người đăng ký.',
      )
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409)
        conflict(cause.message)
      setError(
        cause instanceof Error ? cause.message : 'Chưa xử lý được hồ sơ.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <fieldset className="application-review" disabled={busy}>
      <label htmlFor={`review-${application.id}`}>Nhận xét xét duyệt</label>
      <textarea
        id={`review-${application.id}`}
        value={note}
        maxLength={2000}
        rows={3}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="managed-booking-actions">
        <button
          type="button"
          className="button button-primary"
          onClick={() => void review('APPROVED')}
        >
          Duyệt và tạo cụm sân
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => void review('NEEDS_CHANGES')}
        >
          Yêu cầu bổ sung
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => void review('REJECTED')}
        >
          Từ chối
        </button>
      </div>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}

function ApplicantActions({
  application,
  edit,
  done,
  disabled,
}: {
  application: Application
  edit: () => void
  done: (message: string) => void
  disabled: boolean
}) {
  const auth = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function cancel() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await auth.post(`/owner-applications/${application.id}/cancel`, {
        version: application.version,
      })
      done(
        'Đã hủy hồ sơ và giữ lại trong lịch sử. Bạn có thể đăng ký mới khi không còn hồ sơ đang xử lý.',
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa hủy được hồ sơ.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <fieldset className="application-review" disabled={disabled || busy}>
      <div className="managed-booking-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={edit}
        >
          {application.status === 'PENDING'
            ? 'Sửa thông tin đăng ký'
            : 'Sửa và gửi lại'}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            setConfirming(true)
            setError('')
          }}
        >
          Hủy đăng ký
        </button>
      </div>
      {confirming && (
        <div
          className="inline-notice"
          role="group"
          aria-label="Xác nhận hủy đăng ký"
        >
          <p>
            Hủy hồ sơ #{application.id}? ADMIN sẽ không thể duyệt hồ sơ này. Bạn
            có thể đăng ký hồ sơ mới, hồ sơ đã hủy vẫn được giữ trong lịch sử.
          </p>
          <div className="managed-booking-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => void cancel()}
            >
              {busy ? 'Đang hủy…' : 'Xác nhận hủy đăng ký'}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setConfirming(false)}
            >
              Giữ hồ sơ
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}

export function OwnerApplicationsPage({ admin = false }: { admin?: boolean }) {
  const auth = useAuth()
  const [params, setParams] = useSearchParams()
  const page = params.get('page') ?? '1',
    status = params.get('status') ?? (admin ? 'PENDING' : '')
  const path = admin ? '/admin/owner-applications' : '/owner-applications'
  const load = useCallback(
    async (signal: AbortSignal) => {
      const data = await requestJson<Page>(
        `${path}?${new URLSearchParams({ page, ...(admin ? { status } : {}) })}`,
        signal,
      )
      const applications = [
        ...data.items,
        ...(data.activeApplication ? [data.activeApplication] : []),
      ]
      if (
        applications.some(
          (item) => !Number.isSafeInteger(item.version) || item.version < 1,
        )
      ) {
        throw new Error(
          'Dữ liệu hồ sơ chưa đồng bộ. Vui lòng khởi động lại backend rồi tải lại danh sách hồ sơ.',
        )
      }
      return data
    },
    [admin, path, page, status],
  )
  const { resource, retry } = useApiResource(
    `applications:${auth.session?.user?.id}:${path}:${page}:${status}`,
    load,
  )
  const [form, setForm] = useState(false),
    [editing, setEditing] = useState<Application | null>(null),
    [notice, setNotice] = useState(''),
    [pageError, setPageError] = useState('')
  const pending =
    resource.status === 'success' && resource.data.activeApplication !== null
  const items =
    resource.status === 'success'
      ? resource.data.activeApplication &&
        !resource.data.items.some(
          (item) => item.id === resource.data.activeApplication?.id,
        )
        ? [resource.data.activeApplication, ...resource.data.items]
        : resource.data.items
      : []
  return (
    <section className="container account-page">
      <Link className="back-link" to={admin ? '/management' : '/account'}>
        ← {admin ? 'Khu vực quản lý' : 'Tài khoản của bạn'}
      </Link>
      <h1>
        {admin ? 'Duyệt đăng ký chủ sân' : 'Đăng ký làm chủ sân / thêm cụm sân'}
      </h1>
      <p className="page-description">
        {admin
          ? 'Kiểm tra thông tin, ảnh và vị trí trước khi duyệt. Duyệt hồ sơ sẽ tạo cụm sân ở trạng thái ẩn và cấp quyền OWNER cho người đăng ký.'
          : 'Gửi thông tin cơ sở để ADMIN xét duyệt. Khi được duyệt, cụm sân sẽ được tạo từ hồ sơ này. Nếu được nâng quyền từ CUSTOMER, bạn cần đăng nhập lại để sử dụng quyền OWNER.'}
      </p>
      {notice && (
        <p className="auth-success" role="status">
          {notice}
        </p>
      )}
      {pageError && (
        <p className="auth-error" role="alert">
          {pageError}
        </p>
      )}
      <div className="managed-booking-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={retry}
        >
          Cập nhật trạng thái hồ sơ
        </button>
        {!admin && !form && (
          <button
            className="button button-primary"
            type="button"
            disabled={pending || resource.status !== 'success'}
            onClick={() => {
              setEditing(null)
              setNotice('')
              setForm(true)
            }}
          >
            Gửi hồ sơ cụm sân mới
          </button>
        )}
      </div>
      {admin && (
        <div className="form-field owner-application-filter">
          <label htmlFor="application-filter">Trạng thái hồ sơ</label>
          <select
            id="application-filter"
            value={status}
            onChange={(event) => setParams({ status: event.target.value })}
          >
            <option value="">Tất cả</option>
            {Object.entries(names).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </div>
      )}
      {!admin && pending && !form && (
        <p className="auth-hint">
          Bạn đang có hồ sơ chờ duyệt hoặc cần bổ sung. Hãy xử lý hồ sơ đó trước
          khi gửi cụm mới.
        </p>
      )}
      {form && (
        <div className="application-card">
          <h2>
            {editing
              ? `Chỉnh sửa hồ sơ #${editing.id}`
              : 'Thông tin cụm sân đăng ký'}
          </h2>
          <VenueProfileForm
            requirePosition
            key={editing?.id ?? 'new'}
            initial={editing ? profile(editing) : undefined}
            cancel={() => setForm(false)}
            submitLabel="Gửi ADMIN xét duyệt"
            save={async (payload) => {
              await auth.post(
                editing
                  ? `/owner-applications/${editing.id}`
                  : '/owner-applications',
                editing ? { ...payload, version: editing.version } : payload,
                editing ? 'PATCH' : 'POST',
              )
              setForm(false)
              setNotice('Đã gửi hồ sơ. Bạn có thể theo dõi kết quả bên dưới.')
              retry()
            }}
          />
        </div>
      )}
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải hồ sơ…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <>
          <h2>
            {admin ? 'Hồ sơ đăng ký' : 'Lịch sử hồ sơ của bạn'} (
            {resource.data.total})
          </h2>
          {!resource.data.items.length && (
            <p>Chưa có hồ sơ trong danh sách này.</p>
          )}
          {items.map((item) => (
            <article className="application-card" key={item.id}>
              <span className="sport-tag-static">{names[item.status]}</span>
              <h2>
                #{item.id} · {item.name}
              </h2>
              {admin && (
                <p>
                  Người đăng ký: {item.applicantName} · {item.applicantEmail}
                </p>
              )}
              <p>{item.address}</p>
              <p className="auth-hint">
                {item.longitude !== null && item.latitude !== null
                  ? 'Đã chọn vị trí ghim trên bản đồ.'
                  : 'Chưa có vị trí ghim trên bản đồ.'}
              </p>
              <p>Liên hệ: {item.phone}</p>
              <a
                className="button button-secondary"
                href={googleMapsUrl({
                  address: item.address,
                })}
                target="_blank"
                rel="noopener noreferrer"
              >
                Kiểm tra vị trí trên Google Maps ↗
              </a>
              <VenueImages images={item.images} name={item.name} />
              {item.note && (
                <p className="inline-notice">Phản hồi ADMIN: {item.note}</p>
              )}
              {admin && item.status === 'PENDING' && (
                <ReviewActions
                  key={`${item.id}:${item.version}`}
                  application={item}
                  conflict={(message) => {
                    setPageError(message)
                    retry()
                  }}
                  done={(message) => {
                    setNotice(message)
                    retry()
                  }}
                />
              )}
              {!admin &&
                ['PENDING', 'NEEDS_CHANGES', 'REJECTED'].includes(
                  item.status,
                ) && (
                  <ApplicantActions
                    key={`${item.id}:${item.version}`}
                    application={item}
                    disabled={form}
                    done={(message) => {
                      setNotice(message)
                      retry()
                    }}
                    edit={() => {
                      setEditing(item)
                      setForm(true)
                      setNotice('')
                    }}
                  />
                )}
              {item.status === 'APPROVED' && item.venueId && (
                <Link
                  className="button button-primary"
                  to={`/management/venues/${item.venueId}`}
                >
                  Mở cụm sân đã tạo
                </Link>
              )}
            </article>
          ))}
          {resource.data.totalPages > 1 && (
            <div className="managed-booking-actions">
              <button
                className="button button-secondary"
                disabled={resource.data.page <= 1}
                onClick={() =>
                  setParams({
                    ...(admin ? { status } : {}),
                    page: String(resource.data.page - 1),
                  })
                }
              >
                Trang trước
              </button>
              <span>
                Trang {resource.data.page}/{resource.data.totalPages}
              </span>
              <button
                className="button button-secondary"
                disabled={resource.data.page >= resource.data.totalPages}
                onClick={() =>
                  setParams({
                    ...(admin ? { status } : {}),
                    page: String(resource.data.page + 1),
                  })
                }
              >
                Trang sau
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
