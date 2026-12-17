import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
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
const namesVi = {
  PENDING: 'Chờ duyệt',
  NEEDS_CHANGES: 'Cần bổ sung',
  REJECTED: 'Đã từ chối',
  APPROVED: 'Đã duyệt',
  CANCELLED: 'Đã hủy đăng ký',
}
const namesEn = {
  PENDING: 'Pending review',
  NEEDS_CHANGES: 'Needs changes',
  REJECTED: 'Rejected',
  APPROVED: 'Approved',
  CANCELLED: 'Cancelled',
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
  const { t } = usePreferences()
  const [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function review(decision: 'APPROVED' | 'REJECTED' | 'NEEDS_CHANGES') {
    if (busy) return
    if (decision !== 'APPROVED' && note.trim().length < 2) {
      setError(
        t(
          'Vui lòng ghi rõ lý do hoặc thông tin cần bổ sung.',
          'Please provide a reason or required changes.',
        ),
      )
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
          ? t(
              'Đã duyệt, tạo cụm sân và phân công OWNER. Cụm mới đang ẩn với khách.',
              'Approved, venue created and assigned to owner. The new venue starts hidden.',
            )
          : t(
              'Đã xử lý hồ sơ và lưu phản hồi cho người đăng ký.',
              'Application reviewed and feedback saved for the applicant.',
            ),
      )
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409)
        conflict(cause.message)
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa xử lý được hồ sơ.', 'Unable to process application.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <fieldset className="application-review" disabled={busy}>
      <label htmlFor={`review-${application.id}`}>
        {t('Nhận xét xét duyệt', 'Review comment')}
      </label>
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
          {t('Duyệt và tạo cụm sân', 'Approve & Create Venue')}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => void review('NEEDS_CHANGES')}
        >
          {t('Yêu cầu bổ sung', 'Request changes')}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => void review('REJECTED')}
        >
          {t('Từ chối', 'Reject')}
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
  const { t } = usePreferences()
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
        t(
          'Đã hủy hồ sơ và giữ lại trong lịch sử. Bạn có thể đăng ký mới khi không còn hồ sơ đang xử lý.',
          'Application cancelled and kept in history. You can submit a new one once no active application remains.',
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa hủy được hồ sơ.', 'Unable to cancel application.'),
      )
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
            ? t('Sửa thông tin đăng ký', 'Edit application')
            : t('Sửa và gửi lại', 'Edit & Resubmit')}
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            setConfirming(true)
            setError('')
          }}
        >
          {t('Hủy đăng ký', 'Cancel application')}
        </button>
      </div>
      {confirming && (
        <div
          className="inline-notice"
          role="group"
          aria-label={t('Xác nhận hủy đăng ký', 'Confirm cancellation')}
        >
          <p>
            {t(
              `Hủy hồ sơ #${application.id}? ADMIN sẽ không thể duyệt hồ sơ này. Bạn có thể đăng ký hồ sơ mới, hồ sơ đã hủy vẫn được giữ trong lịch sử.`,
              `Cancel application #${application.id}? Admins will no longer be able to approve it. You can submit a new one while this remains in history.`,
            )}
          </p>
          <div className="managed-booking-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => void cancel()}
            >
              {busy
                ? t('Đang hủy…', 'Cancelling…')
                : t('Xác nhận hủy đăng ký', 'Confirm cancellation')}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setConfirming(false)}
            >
              {t('Giữ hồ sơ', 'Keep application')}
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
  const { t, lang } = usePreferences()
  const names = lang === 'en' ? namesEn : namesVi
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
          t(
            'Dữ liệu hồ sơ chưa đồng bộ. Vui lòng khởi động lại backend rồi tải lại danh sách hồ sơ.',
            'Application data is out of sync. Please restart the backend and reload.',
          ),
        )
      }
      return data
    },
    [admin, path, page, status, t],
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
        ← {admin ? t('Khu vực quản lý', 'Management Area') : t('Tài khoản của bạn', 'Your Account')}
      </Link>
      <h1>
        {admin
          ? t('Duyệt đăng ký chủ sân', 'Owner Applications Review')
          : t(
              'Đăng ký làm chủ sân / thêm cụm sân',
              'Apply as Venue Owner / Add Venue',
            )}
      </h1>
      <p className="page-description">
        {admin
          ? t(
              'Kiểm tra thông tin, ảnh và vị trí trước khi duyệt. Duyệt hồ sơ sẽ tạo cụm sân ở trạng thái ẩn và cấp quyền OWNER cho người đăng ký.',
              'Review details, photos, and map coordinates before approving. Approval creates a hidden venue and grants the OWNER role.',
            )
          : t(
              'Gửi thông tin cơ sở để ADMIN xét duyệt. Khi được duyệt, cụm sân sẽ được tạo từ hồ sơ này. Nếu được nâng quyền từ CUSTOMER, bạn cần đăng nhập lại để sử dụng quyền OWNER.',
              'Submit your venue details for admin review. Once approved, your venue will be created automatically. If upgraded from CUSTOMER, sign in again to activate OWNER access.',
            )}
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
          {t('Cập nhật trạng thái hồ sơ', 'Refresh status')}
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
            {t('Gửi hồ sơ cụm sân mới', 'Submit new venue application')}
          </button>
        )}
      </div>
      {admin && (
        <div className="form-field owner-application-filter">
          <label htmlFor="application-filter">
            {t('Trạng thái hồ sơ', 'Application status')}
          </label>
          <select
            id="application-filter"
            value={status}
            onChange={(event) => setParams({ status: event.target.value })}
          >
            <option value="">{t('Tất cả', 'All')}</option>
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
          {t(
            'Bạn đang có hồ sơ chờ duyệt hoặc cần bổ sung. Hãy xử lý hồ sơ đó trước khi gửi cụm mới.',
            'You already have a pending application or one requesting changes. Please resolve it before submitting a new venue.',
          )}
        </p>
      )}
      {form && (
        <div className="application-card">
          <h2>
            {editing
              ? `${t('Chỉnh sửa hồ sơ', 'Edit application')} #${editing.id}`
              : t('Thông tin cụm sân đăng ký', 'Venue Application Details')}
          </h2>
          <VenueProfileForm
            requirePosition
            key={editing?.id ?? 'new'}
            initial={editing ? profile(editing) : undefined}
            cancel={() => setForm(false)}
            submitLabel={t('Gửi ADMIN xét duyệt', 'Submit for admin review')}
            save={async (payload) => {
              await auth.post(
                editing
                  ? `/owner-applications/${editing.id}`
                  : '/owner-applications',
                editing ? { ...payload, version: editing.version } : payload,
                editing ? 'PATCH' : 'POST',
              )
              setForm(false)
              setNotice(
                t(
                  'Đã gửi hồ sơ. Bạn có thể theo dõi kết quả bên dưới.',
                  'Application submitted. You can track its status below.',
                ),
              )
              retry()
            }}
          />
        </div>
      )}
      {resource.status === 'loading' && (
        <LoadingState
          message={t('Đang tải hồ sơ…', 'Loading applications…')}
        />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <>
          <h2>
            {admin
              ? t('Hồ sơ đăng ký', 'Submitted Applications')
              : t('Lịch sử hồ sơ của bạn', 'Your Application History')}{' '}
            ({resource.data.total})
          </h2>
          {!resource.data.items.length && (
            <p>
              {t(
                'Chưa có hồ sơ trong danh sách này.',
                'No applications in this list yet.',
              )}
            </p>
          )}
          {items.map((item) => (
            <article className="application-card" key={item.id}>
              <span className="sport-tag-static">{names[item.status]}</span>
              <h2>
                #{item.id} · {item.name}
              </h2>
              {admin && (
                <p>
                  {t('Người đăng ký:', 'Applicant:')} {item.applicantName} ·{' '}
                  {item.applicantEmail}
                </p>
              )}
              <p>{item.address}</p>
              <p className="auth-hint">
                {item.longitude !== null && item.latitude !== null
                  ? t(
                      'Đã chọn vị trí ghim trên bản đồ.',
                      'Map pin location selected.',
                    )
                  : t(
                      'Chưa có vị trí ghim trên bản đồ.',
                      'No map pin selected.',
                    )}
              </p>
              <p>
                {t('Liên hệ:', 'Contact:')} {item.phone}
              </p>
              <a
                className="button button-secondary"
                href={googleMapsUrl({
                  address: item.address,
                })}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t(
                  'Kiểm tra vị trí trên Google Maps ↗',
                  'Verify location on Google Maps ↗',
                )}
              </a>
              <VenueImages images={item.images} name={item.name} />
              {item.note && (
                <p className="inline-notice">
                  {t('Phản hồi ADMIN:', 'Admin feedback:')} {item.note}
                </p>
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
                  {t('Mở cụm sân đã tạo', 'Open created venue')}
                </Link>
              )}
            </article>
          ))}
          {resource.data.totalPages > 1 && (
            <div className="managed-booking-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={resource.data.page <= 1}
                onClick={() =>
                  setParams({
                    ...(admin ? { status } : {}),
                    page: String(resource.data.page - 1),
                  })
                }
              >
                {t('Trang trước', 'Previous')}
              </button>
              <span>
                {t('Trang', 'Page')} {resource.data.page}/
                {resource.data.totalPages}
              </span>
              <button
                type="button"
                className="button button-secondary"
                disabled={resource.data.page >= resource.data.totalPages}
                onClick={() =>
                  setParams({
                    ...(admin ? { status } : {}),
                    page: String(resource.data.page + 1),
                  })
                }
              >
                {t('Trang sau', 'Next')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
