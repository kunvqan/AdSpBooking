import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { imageUrl } from './api'
import { useAuth } from '../auth/auth.context'
import { usePreferences } from '../../lib/preferences.context'
import { VenueLocationPicker } from './VenueLocationPicker'

export type VenueImage = { id: number; url: string }
export type VenueProfile = {
  name: string
  address: string
  phone: string
  images: VenueImage[]
  longitude?: number | null
  latitude?: number | null
}
export type VenueProfilePayload = {
  name: string
  address: string
  phone: string
  imageIds: number[]
  longitude: number | null
  latitude: number | null
}

export function VenueImages({
  images,
  name,
}: {
  images: VenueImage[]
  name: string
}) {
  const { t } = usePreferences()
  return (
    <div className="venue-gallery">
      {images.map((image, index) => (
        <a
          key={image.id}
          href={imageUrl(image.url)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src={imageUrl(image.url)}
            alt={`${name} — ${t('ảnh', 'photo')} ${index + 1}`}
            loading="lazy"
          />
        </a>
      ))}
    </div>
  )
}

export function VenueProfileForm({
  initial,
  save,
  cancel,
  submitLabel,
  requirePosition = false,
}: {
  initial?: VenueProfile
  save: (payload: VenueProfilePayload) => Promise<void>
  cancel: () => void
  submitLabel?: string
  requirePosition?: boolean
}) {
  const auth = useAuth()
  const { t } = usePreferences()
  const resolvedSubmitLabel = submitLabel ?? t('Lưu thông tin', 'Save details')
  const [fields, setFields] = useState<VenueProfile>(
    initial ?? {
      name: '',
      address: '',
      phone: '',
      images: [],
    },
  )
  const [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState(''),
    [locating, setLocating] = useState(false)
  const change = (key: 'name' | 'address' | 'phone', value: string) =>
    setFields((current) => ({
      ...current,
      [key]: value,
      ...(key === 'address' ? { longitude: null, latitude: null } : {}),
    }))
  async function upload(files: FileList | null) {
    if (!files?.length || uploading) return
    setUploading(true)
    setError('')
    try {
      if (fields.images.length + files.length > 6)
        throw new Error(
          t('Mỗi hồ sơ tối đa 6 ảnh.', 'Up to 6 photos per profile.'),
        )
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024)
          throw new Error(
            t('Mỗi ảnh tối đa 5 MB.', 'Each photo must be at most 5 MB.'),
          )
        const data = new FormData()
        data.append('file', file)
        const image = await auth.post<VenueImage>('/media/images', data)
        setFields((current) => ({
          ...current,
          images: [...current.images, image],
        }))
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa tải được ảnh.', 'Unable to upload photo.'),
      )
    } finally {
      setUploading(false)
    }
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uploading || locating) return
    if (!fields.images.length) {
      setError(
        t(
          'Vui lòng thêm ít nhất một ảnh cơ sở.',
          'Please upload at least one venue photo.',
        ),
      )
      return
    }
    if (
      requirePosition &&
      (typeof fields.longitude !== 'number' ||
        typeof fields.latitude !== 'number')
    ) {
      setError(
        t(
          'Vui lòng tìm và chọn địa chỉ hoặc đặt ghim trên bản đồ trước khi gửi hồ sơ.',
          'Please search and select an address or place a map pin before submitting.',
        ),
      )
      return
    }
    setBusy(true)
    setError('')
    try {
      await save({
        name: fields.name.trim(),
        address: fields.address.trim(),
        phone: fields.phone,
        imageIds: fields.images.map((image) => image.id),
        longitude: fields.longitude ?? null,
        latitude: fields.latitude ?? null,
      })
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa lưu được thông tin.', 'Unable to save details.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="venue-profile-form" onSubmit={submit}>
      <fieldset disabled={busy || uploading || locating}>
        <div className="form-field">
          <label htmlFor="venue-name">{t('Tên cụm sân', 'Venue name')}</label>
          <input
            id="venue-name"
            value={fields.name}
            required
            minLength={2}
            maxLength={150}
            onChange={(event) => change('name', event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="venue-address">
            {t('Địa chỉ đầy đủ', 'Full address')}
          </label>
          <input
            id="venue-address"
            value={fields.address}
            required
            minLength={5}
            maxLength={255}
            autoComplete="street-address"
            onChange={(event) => change('address', event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="venue-contact">
            {t('Số điện thoại liên hệ cụm sân', 'Venue contact phone')}
          </label>
          <input
            id="venue-contact"
            type="tel"
            value={fields.phone}
            required
            maxLength={20}
            autoComplete="tel"
            onChange={(event) => change('phone', event.target.value)}
          />
        </div>
        <VenueLocationPicker
          address={fields.address}
          position={
            typeof fields.longitude === 'number' &&
            typeof fields.latitude === 'number'
              ? { longitude: fields.longitude, latitude: fields.latitude }
              : null
          }
          disabled={busy || uploading}
          working={setLocating}
          change={(position, address) =>
            setFields((current) => ({
              ...current,
              longitude: position?.longitude ?? null,
              latitude: position?.latitude ?? null,
              ...(address !== undefined ? { address } : {}),
            }))
          }
        />
        <div className="form-field">
          <label htmlFor="venue-images">
            {t(
              'Ảnh cơ sở (1–6 ảnh JPEG, PNG hoặc WebP, mỗi ảnh tối đa 5 MB)',
              'Venue photos (1–6 JPEG, PNG, or WebP images, max 5 MB each)',
            )}
          </label>
          <input
            id="venue-images"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => {
              void upload(event.target.files)
              event.target.value = ''
            }}
          />
        </div>
        <div className="venue-gallery">
          {fields.images.map((image, index) => (
            <figure key={image.id}>
              <img
                src={imageUrl(image.url)}
                alt={`${t('Ảnh cơ sở', 'Venue photo')} ${index + 1}`}
              />
              <button
                type="button"
                className="button button-secondary"
                onClick={() =>
                  setFields((current) => ({
                    ...current,
                    images: current.images.filter(
                      (item) => item.id !== image.id,
                    ),
                  }))
                }
              >
                {t('Bỏ ảnh', 'Remove photo')} {index + 1}
              </button>
            </figure>
          ))}
        </div>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <div className="managed-booking-actions">
          <button type="submit" className="button button-primary">
            {busy
              ? t('Đang lưu…', 'Saving…')
              : uploading
                ? t('Đang tải ảnh…', 'Uploading photos…')
                : resolvedSubmitLabel}
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={cancel}
          >
            {t('Đóng biểu mẫu', 'Close form')}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
