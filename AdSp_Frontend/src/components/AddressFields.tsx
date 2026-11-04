import { useEffect, useState } from 'react'
import { getProvinces, getWards, type AddressInput, type Division } from '../lib/api'

export function AddressFields({ value, onChange }: { value: AddressInput; onChange: (value: AddressInput) => void }) {
  const [provinces, setProvinces] = useState<Division[]>([])
  const [wards, setWards] = useState<Division[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    getProvinces().then((items) => { if (live) setProvinces(items) }).catch(() => { if (live) setError('Không tải được danh sách tỉnh/thành. Vui lòng tải lại trang.') })
    return () => { live = false }
  }, [])

  useEffect(() => {
    if (!value.maTinh) return
    let live = true
    getWards(value.maTinh).then((items) => { if (live) { setWards(items); setError('') } }).catch(() => { if (live) setError('Không tải được danh sách xã/phường. Vui lòng chọn lại tỉnh/thành.') })
    return () => { live = false }
  }, [value.maTinh])

  return <div className="address-fields">
    <div className="address-selects">
      <label>Tỉnh/Thành phố<select required name="province" autoComplete="address-level1" value={value.maTinh} onChange={(event) => { setWards([]); onChange({ ...value, maTinh: event.target.value, maXa: '' }) }}><option value="">Chọn tỉnh/thành phố</option>{provinces.map((province) => <option value={province.code} key={province.code}>{province.name}</option>)}</select></label>
      <label>Xã/Phường<select required name="ward" autoComplete="address-level2" value={value.maXa} disabled={!value.maTinh || !wards.length} onChange={(event) => onChange({ ...value, maXa: event.target.value })}><option value="">Chọn xã/phường</option>{wards.map((ward) => <option value={ward.code} key={ward.code}>{ward.name}</option>)}</select></label>
    </div>
    <label>Số nhà, đường và địa chỉ chi tiết<input required name="street-address" autoComplete="street-address" minLength={3} maxLength={255} value={value.diaChiChiTiet} onChange={(event) => onChange({ ...value, diaChiChiTiet: event.target.value })} placeholder="Ví dụ: 12 Nguyễn Huệ…" /></label>
    <small className="address-source">Danh mục địa giới: <a href="https://github.com/open-admin-data/vietnam-administrative-divisions" target="_blank" rel="noreferrer">Open Admin Data</a>.</small>
    {error ? <p className="notice error" role="alert">{error}</p> : null}
  </div>
}
