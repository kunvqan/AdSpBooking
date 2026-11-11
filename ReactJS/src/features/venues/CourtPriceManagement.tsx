import { useCallback, useState, type FormEvent } from 'react'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { requestJson } from '../../lib/api'
import { useApiResource } from '../../lib/useApiResource'
import { useAuth } from '../auth/auth.context'
import { money } from '../bookings/types'
import { CourtPricePreview } from './PriceTable'
import type { VenueDetail } from './types'

const weekdays = [
  'Chủ nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
]

type PriceRule = {
  id: number
  weekday: number | null
  date: string | null
  from: string
  to: string
  hourlyRate: string
}
type PriceInput = Omit<PriceRule, 'id'>
type Hours = Pick<VenueDetail, 'opensAt' | 'closesAt' | 'blockMinutes'>

function PriceRuleForm({
  rule,
  previewDate,
  opensAt,
  closesAt,
  blockMinutes,
  busy,
  onSave,
  onCancel,
}: Hours & {
  rule?: PriceRule
  previewDate: string
  busy: boolean
  onSave: (input: PriceInput) => void
  onCancel: () => void
}) {
  const [kind, setKind] = useState(rule?.date ? 'date' : 'weekday')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    onSave({
      weekday: kind === 'weekday' ? Number(values.get('weekday')) : null,
      date: kind === 'date' ? String(values.get('date')) : null,
      from: String(values.get('from')),
      to: String(values.get('to')),
      hourlyRate: String(values.get('hourlyRate')),
    })
  }

  return (
    <form
      className="court-management-form"
      onSubmit={submit}
      aria-label={rule ? 'Sửa quy tắc giá' : 'Thêm quy tắc giá'}
    >
      <fieldset disabled={busy} className="court-price-fields">
        <div className="form-field">
          <label htmlFor="manage-price-kind">Áp dụng theo</label>
          <select
            id="manage-price-kind"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="weekday">Thứ trong tuần</option>
            <option value="date">Ngày cụ thể</option>
          </select>
        </div>
        {kind === 'date' ? (
          <div className="form-field">
            <label htmlFor="manage-price-day">Ngày áp dụng</label>
            <input
              id="manage-price-day"
              name="date"
              type="date"
              min="1000-01-01"
              max="9999-12-31"
              required
              defaultValue={rule?.date ?? previewDate}
            />
          </div>
        ) : (
          <div className="form-field">
            <label htmlFor="manage-price-weekday">Thứ áp dụng</label>
            <select
              id="manage-price-weekday"
              name="weekday"
              defaultValue={rule?.weekday ?? 1}
            >
              {weekdays.map((label, value) => (
                <option key={label} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="form-field">
          <label htmlFor="manage-price-from">Giờ bắt đầu</label>
          <input
            id="manage-price-from"
            name="from"
            type="time"
            min={opensAt}
            max={closesAt}
            step={blockMinutes * 60}
            required
            defaultValue={rule?.from ?? opensAt}
          />
        </div>
        <div className="form-field">
          <label htmlFor="manage-price-to">Giờ kết thúc</label>
          <input
            id="manage-price-to"
            name="to"
            type="time"
            min={opensAt}
            max={closesAt}
            step={blockMinutes * 60}
            required
            defaultValue={rule?.to ?? closesAt}
          />
        </div>
        <div className="form-field">
          <label htmlFor="manage-price-rate">Giá mỗi giờ (₫)</label>
          <input
            id="manage-price-rate"
            name="hourlyRate"
            inputMode="numeric"
            pattern="[1-9][0-9]{0,9}"
            maxLength={10}
            required
            defaultValue={rule?.hourlyRate.replace(/\.00$/, '') ?? ''}
          />
        </div>
      </fieldset>
      <div className="court-management-actions">
        <button className="button button-primary" disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu giá'}
        </button>
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
          onClick={onCancel}
        >
          Hủy
        </button>
      </div>
    </form>
  )
}

export function CourtPriceManagement({
  venueId,
  courtId,
  date,
  onDateChange,
  ...hours
}: Hours & {
  venueId: number
  courtId: number
  date: string
  onDateChange: (date: string) => void
}) {
  const auth = useAuth()
  const path = `/management/venues/${venueId}/courts/${courtId}/prices`
  const load = useCallback(
    (signal: AbortSignal) => requestJson<PriceRule[]>(path, signal),
    [path],
  )
  const { resource, retry } = useApiResource(path, load)
  const [editing, setEditing] = useState<PriceRule | 'create' | null>(null)
  const [deleting, setDeleting] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  async function save(input?: PriceInput) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (input && editing) {
        if (editing === 'create') await auth.post(path, input)
        else await auth.post(`${path}/${editing.id}`, input, 'PATCH')
        if (input.date) onDateChange(input.date)
        setNotice(
          editing === 'create'
            ? 'Đã thêm quy tắc giá.'
            : 'Đã cập nhật quy tắc giá.',
        )
      } else if (deleting !== null) {
        await auth.post(`${path}/${deleting}`, {}, 'DELETE')
        setNotice('Đã xóa quy tắc giá.')
      }
      setEditing(null)
      setDeleting(null)
      setRevision((value) => value + 1)
      retry()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể cập nhật bảng giá.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="court-management-toolbar">
        <p className="muted">
          Giá ngày cụ thể được ưu tiên trong khung giờ đã cấu hình.
        </p>
        <button
          type="button"
          className="button button-primary"
          disabled={busy || editing !== null || deleting !== null}
          onClick={() => {
            setEditing('create')
            setNotice('')
            setError('')
          }}
        >
          Thêm giá
        </button>
      </div>
      {editing && (
        <PriceRuleForm
          key={editing === 'create' ? 'new' : editing.id}
          {...hours}
          rule={editing === 'create' ? undefined : editing}
          previewDate={date}
          busy={busy}
          onSave={(input) => void save(input)}
          onCancel={() => {
            setEditing(null)
            setError('')
          }}
        />
      )}
      {error && (
        <p className="inline-notice maintenance-notice" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải quy tắc giá…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' &&
        (resource.data.length ? (
          <div
            className="table-scroll"
            role="region"
            aria-label="Quy tắc giá"
            tabIndex={0}
          >
            <table className="price-table court-price-rules">
              <thead>
                <tr>
                  <th scope="col">Áp dụng</th>
                  <th scope="col">Khung giờ</th>
                  <th scope="col">Giá / giờ</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {resource.data.map((rule) => {
                  const label = rule.date
                    ? rule.date.split('-').reverse().join('/')
                    : (weekdays[rule.weekday ?? -1] ?? 'Chưa xác định')
                  return (
                    <tr key={rule.id}>
                      <th scope="row">{label}</th>
                      <td>
                        {rule.from}–{rule.to}
                      </td>
                      <td>{money(rule.hourlyRate)}</td>
                      <td>
                        {deleting === rule.id ? (
                          <div className="court-management-actions">
                            <button
                              className="button button-primary"
                              type="button"
                              disabled={busy}
                              onClick={() => void save()}
                            >
                              Xác nhận xóa
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setDeleting(null)
                                setError('')
                              }}
                            >
                              Giữ lại
                            </button>
                          </div>
                        ) : (
                          <div className="court-management-actions">
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={editing !== null || deleting !== null}
                              aria-label={`Sửa giá ${label} ${rule.from}–${rule.to}`}
                              onClick={() => {
                                setEditing(rule)
                                setNotice('')
                                setError('')
                              }}
                            >
                              Sửa
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={editing !== null || deleting !== null}
                              aria-label={`Xóa giá ${label} ${rule.from}–${rule.to}`}
                              onClick={() => {
                                setDeleting(rule.id)
                                setNotice('')
                                setError('')
                              }}
                            >
                              Xóa
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Sân chưa có quy tắc giá.</p>
        ))}
      <div className="court-price-preview">
        <h3>Xem giá khách sẽ thấy</h3>
        <div className="form-field">
          <label htmlFor="manage-price-preview-date">Ngày xem giá</label>
          <input
            id="manage-price-preview-date"
            type="date"
            min="1000-01-01"
            max="9999-12-31"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </div>
        {/^\d{4}-\d{2}-\d{2}$/.test(date) && (
          <CourtPricePreview
            courtId={courtId}
            date={date}
            revision={revision}
          />
        )}
      </div>
    </>
  )
}
