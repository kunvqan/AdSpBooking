import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/auth.context'
import { usePreferences } from '../../lib/preferences.context'
import { courtStatus, courtStatuses } from './court-status'
import { CourtPriceManagement } from './CourtPriceManagement'
import type { Court, VenueDetail } from './types'
import './court-management.css'

type Status = keyof typeof courtStatuses

function CourtForm({
  venueId,
  court,
  onCancel,
  onSaved,
}: {
  venueId: number
  court?: Court
  onCancel: () => void
  onSaved: (court: Court) => void
}) {
  const auth = useAuth()
  const { t, lang } = usePreferences()
  const [name, setName] = useState(court?.name ?? '')
  const initialStatus: Status =
    court?.status === 'ACTIVE' || court?.status === 'MAINTENANCE'
      ? court.status
      : 'INACTIVE'
  const [status, setStatus] = useState(initialStatus)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const trimmedName = name.trim()
  const changes = {
    name: trimmedName !== court?.name.trim() ? trimmedName : undefined,
    status: status !== initialStatus ? status : undefined,
  }
  const canSave =
    !!trimmedName &&
    (!court || changes.name !== undefined || changes.status !== undefined)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !canSave) return
    setBusy(true)
    setError('')
    const path = `/management/venues/${venueId}/courts`
    try {
      onSaved(
        court
          ? await auth.post<Court>(`${path}/${court.id}`, changes, 'PATCH')
          : await auth.post<Court>(path, { name: trimmedName }),
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Không thể lưu sân.', 'Unable to save court.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="court-management-form"
      onSubmit={save}
      aria-label={
        court ? t('Chỉnh sửa sân', 'Edit court') : t('Thêm sân', 'Add court')
      }
    >
      <div className="form-field">
        <label htmlFor="manage-court-name">{t('Tên sân', 'Court name')}</label>
        <input
          id="manage-court-name"
          maxLength={50}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      {court && (
        <div className="form-field">
          <label htmlFor="manage-court-status">
            {t('Trạng thái', 'Status')}
          </label>
          <select
            id="manage-court-status"
            value={status}
            onChange={(event) => {
              const value = event.target.value
              if (
                value === 'ACTIVE' ||
                value === 'MAINTENANCE' ||
                value === 'INACTIVE'
              )
                setStatus(value)
            }}
          >
            {Object.keys(courtStatuses).map((value) => (
              <option key={value} value={value}>
                {courtStatus(value, lang)}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && (
        <p className="inline-notice maintenance-notice" role="alert">
          {error}
        </p>
      )}
      <div className="court-management-actions">
        <button
          type="submit"
          className="button button-primary"
          disabled={busy || !canSave}
        >
          {busy ? t('Đang lưu…', 'Saving…') : t('Lưu sân', 'Save court')}
        </button>
        <button
          className="button button-secondary"
          type="button"
          onClick={onCancel}
          disabled={busy}
        >
          {t('Hủy', 'Cancel')}
        </button>
      </div>
    </form>
  )
}

export function CourtManagement({
  venueId,
  courts,
  opensAt,
  closesAt,
  blockMinutes,
  date,
  onDateChange,
  onCourtSaved,
}: Pick<VenueDetail, 'courts' | 'opensAt' | 'closesAt' | 'blockMinutes'> & {
  venueId: number
  date: string
  onDateChange: (date: string) => void
  onCourtSaved: (court: Court) => void
}) {
  const { t, lang } = usePreferences()
  const [selectedId, setSelectedId] = useState(courts[0]?.id)
  const [editing, setEditing] = useState<'create' | 'edit' | null>(null)
  const [notice, setNotice] = useState('')
  const court = courts.find((item) => item.id === selectedId)

  function saved(updated: Court) {
    onCourtSaved(updated)
    setSelectedId(updated.id)
    setNotice(
      editing === 'create'
        ? t('Đã thêm sân.', 'Court added.')
        : t('Đã cập nhật sân.', 'Court updated.'),
    )
    setEditing(null)
  }

  return (
    <div className="detail-grid court-management">
      <section className="courts-panel" aria-labelledby="manage-courts-title">
        <div className="panel-heading court-management-toolbar">
          <h2 id="manage-courts-title">{t('Danh sách sân', 'Courts List')}</h2>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setEditing('create')
              setNotice('')
            }}
            disabled={editing !== null}
          >
            {t('Thêm sân', 'Add court')}
          </button>
        </div>
        {courts.length > 0 ? (
          <ul className="court-list">
            {courts.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`court-choice ${item.id === selectedId ? 'is-selected' : ''}`}
                  aria-pressed={item.id === selectedId}
                  disabled={editing !== null}
                  onClick={() => {
                    setSelectedId(item.id)
                    setNotice('')
                  }}
                >
                  <span className="court-choice-copy">
                    <strong>{item.name}</strong>
                    <span>{courtStatus(item.status, lang)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            {t('Cụm sân chưa có sân.', 'No courts in this venue yet.')}
          </p>
        )}
        {editing ? (
          <CourtForm
            key={editing}
            venueId={venueId}
            court={editing === 'edit' ? court : undefined}
            onCancel={() => setEditing(null)}
            onSaved={saved}
          />
        ) : (
          court && (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setEditing('edit')
                setNotice('')
              }}
            >
              {t('Chỉnh sửa sân', 'Edit court')}
            </button>
          )
        )}
        {notice && (
          <p className="inline-notice" role="status">
            {notice}
          </p>
        )}
      </section>
      <section className="pricing-panel" aria-labelledby="manage-prices-title">
        <div className="panel-heading">
          <h2 id="manage-prices-title">
            {t('Bảng giá', 'Pricing')}
            {court && ` · ${court.name}`}
          </h2>
        </div>
        {court ? (
          <CourtPriceManagement
            key={court.id}
            venueId={venueId}
            courtId={court.id}
            opensAt={opensAt}
            closesAt={closesAt}
            blockMinutes={blockMinutes}
            date={date}
            onDateChange={onDateChange}
          />
        ) : (
          <p className="muted">
            {t('Thêm sân để cấu hình bảng giá.', 'Add a court to configure pricing.')}
          </p>
        )}
      </section>
    </div>
  )
}
