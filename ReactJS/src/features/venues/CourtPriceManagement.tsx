import { useCallback, useState, type FormEvent } from 'react'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { requestJson } from '../../lib/api'
import { usePreferences } from '../../lib/preferences.context'
import { useApiResource } from '../../lib/useApiResource'
import { useAuth } from '../auth/auth.context'
import { money, weekdayNamesEn } from '../bookings/types'
import { CourtPricePreview } from './PriceTable'
import type { VenueDetail } from './types'

const weekdaysVi = [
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
  const { t, lang } = usePreferences()
  const weekdays = lang === 'en' ? weekdayNamesEn : weekdaysVi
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
      aria-label={
        rule
          ? t('Sửa quy tắc giá', 'Edit price rule')
          : t('Thêm quy tắc giá', 'Add price rule')
      }
    >
      <fieldset disabled={busy} className="court-price-fields">
        <div className="form-field">
          <label htmlFor="manage-price-kind">
            {t('Áp dụng theo', 'Applies by')}
          </label>
          <select
            id="manage-price-kind"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="weekday">{t('Thứ trong tuần', 'Weekday')}</option>
            <option value="date">{t('Ngày cụ thể', 'Specific date')}</option>
          </select>
        </div>
        {kind === 'date' ? (
          <div className="form-field">
            <label htmlFor="manage-price-day">
              {t('Ngày áp dụng', 'Date')}
            </label>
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
            <label htmlFor="manage-price-weekday">
              {t('Thứ áp dụng', 'Day of week')}
            </label>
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
          <label htmlFor="manage-price-from">
            {t('Giờ bắt đầu', 'Start time')}
          </label>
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
          <label htmlFor="manage-price-to">
            {t('Giờ kết thúc', 'End time')}
          </label>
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
          <label htmlFor="manage-price-rate">
            {t('Giá mỗi giờ (₫)', 'Hourly rate (₫)')}
          </label>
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
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? t('Đang lưu…', 'Saving…') : t('Lưu giá', 'Save price')}
        </button>
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
          onClick={onCancel}
        >
          {t('Hủy', 'Cancel')}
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
  const { t, lang } = usePreferences()
  const weekdays = lang === 'en' ? weekdayNamesEn : weekdaysVi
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
            ? t('Đã thêm quy tắc giá.', 'Price rule added.')
            : t('Đã cập nhật quy tắc giá.', 'Price rule updated.'),
        )
      } else if (deleting !== null) {
        await auth.post(`${path}/${deleting}`, {}, 'DELETE')
        setNotice(t('Đã xóa quy tắc giá.', 'Price rule deleted.'))
      }
      setEditing(null)
      setDeleting(null)
      setRevision((value) => value + 1)
      retry()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Không thể cập nhật bảng giá.', 'Unable to update price rules.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="court-management-toolbar">
        <p className="muted">
          {t(
            'Giá ngày cụ thể được ưu tiên trong khung giờ đã cấu hình.',
            'Specific-date rates take priority over weekday rates for matching hours.',
          )}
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
          {t('Thêm giá', 'Add rule')}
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
        <LoadingState
          message={t('Đang tải quy tắc giá…', 'Loading price rules…')}
        />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' &&
        (resource.data.length ? (
          <div
            className="table-scroll"
            role="region"
            aria-label={t('Quy tắc giá', 'Price rules')}
            tabIndex={0}
          >
            <table className="price-table court-price-rules">
              <thead>
                <tr>
                  <th scope="col">{t('Áp dụng', 'Applies to')}</th>
                  <th scope="col">{t('Khung giờ', 'Time range')}</th>
                  <th scope="col">{t('Giá / giờ', 'Price / hour')}</th>
                  <th scope="col">{t('Thao tác', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {resource.data.map((rule) => {
                  const label = rule.date
                    ? rule.date.split('-').reverse().join('/')
                    : (weekdays[rule.weekday ?? -1] ??
                      t('Chưa xác định', 'Unknown'))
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
                              {t('Xác nhận xóa', 'Confirm delete')}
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
                              {t('Giữ lại', 'Keep')}
                            </button>
                          </div>
                        ) : (
                          <div className="court-management-actions">
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={editing !== null || deleting !== null}
                              aria-label={`${t('Sửa giá', 'Edit price')} ${label} ${rule.from}–${rule.to}`}
                              onClick={() => {
                                setEditing(rule)
                                setNotice('')
                                setError('')
                              }}
                            >
                              {t('Sửa', 'Edit')}
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={editing !== null || deleting !== null}
                              aria-label={`${t('Xóa giá', 'Delete price')} ${label} ${rule.from}–${rule.to}`}
                              onClick={() => {
                                setDeleting(rule.id)
                                setNotice('')
                                setError('')
                              }}
                            >
                              {t('Xóa', 'Delete')}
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
          <p className="muted">
            {t('Sân chưa có quy tắc giá.', 'No price rules configured yet.')}
          </p>
        ))}
      <div className="court-price-preview">
        <h3>{t('Xem giá khách sẽ thấy', 'Customer Price Preview')}</h3>
        <div className="form-field">
          <label htmlFor="manage-price-preview-date">
            {t('Ngày xem giá', 'Preview date')}
          </label>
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
