import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { imageUrl } from './api'
import { useAuth } from '../auth/auth.context'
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
            alt={`${name} — ảnh ${index + 1}`}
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
  submitLabel = 'Lưu thông tin',
  requirePosition = false,
}: {
  initial?: VenueProfile
  save: (payload: VenueProfilePayload) => Promise<void>
  cancel: () => void
  submitLabel?: string
  requirePosition?: boolean
}) {
  const auth = useAuth()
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
        throw new Error('Mỗi hồ sơ tối đa 6 ảnh.')
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024) throw new Error('Mỗi ảnh tối đa 5 MB.')
        const data = new FormData()
        data.append('file', file)
        const image = await auth.post<VenueImage>('/media/images', data)
        setFields((current) => ({
          ...current,
          images: [...current.images, image],
        }))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa tải được ảnh.')
    } finally {
      setUploading(false)
    }
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uploading || locating) return
    if (!fields.images.length) {
      setError('Vui lòng thêm ít nhất một ảnh cơ sở.')
      return
    }
    if (
      requirePosition &&
      (typeof fields.longitude !== 'number' ||
        typeof fields.latitude !== 'number')
    ) {
      setError(
        'Vui lòng tìm và chọn địa chỉ hoặc đặt ghim trên bản đồ trước khi gửi hồ sơ.',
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
        cause instanceof Error ? cause.message : 'Chưa lưu được thông tin.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="venue-profile-form" onSubmit={submit}>
      <fieldset disabled={busy || uploading || locating}>
        <div className="form-field">
          <label htmlFor="venue-name">Tên cụm sân</label>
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
          <label htmlFor="venue-address">Địa chỉ đầy đủ</label>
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
          <label htmlFor="venue-contact">Số điện thoại liên hệ cụm sân</label>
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
            Ảnh cơ sở (1–6 ảnh JPEG, PNG hoặc WebP, mỗi ảnh tối đa 5 MB)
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
              <img src={imageUrl(image.url)} alt={`Ảnh cơ sở ${index + 1}`} />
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
                Bỏ ảnh {index + 1}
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
            {busy ? 'Đang lưu…' : uploading ? 'Đang tải ảnh…' : submitLabel}
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={cancel}
          >
            Đóng biểu mẫu
          </button>
        </div>
      </fieldset>
    </form>
  )
}
