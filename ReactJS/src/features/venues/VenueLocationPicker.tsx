import { useEffect, useRef, useState } from 'react'
import type { Map as MapInstance, Marker as MapMarker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { requestJson } from '../../lib/api'
import {
  LOCATION_TILE_URL,
  LOCATION_TILE_ATTRIBUTION,
  MAP_DEFAULT_CENTER,
} from '../maps/map.config'

export type VenuePosition = { longitude: number; latitude: number }
type Place = VenuePosition & { address: string }
type Props = {
  address: string
  position: VenuePosition | null
  disabled: boolean
  change: (position: VenuePosition | null, address?: string) => void
  working: (busy: boolean) => void
}

export function VenueLocationPicker(props: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapInstance | null>(null)
  const marker = useRef<MapMarker | null>(null)
  const interactive = useRef(false)
  const current = useRef(props)
  const request = useRef<{
    id: number
    controller?: AbortController
    timer?: ReturnType<typeof setTimeout>
  }>({ id: 0 })
  const [results, setResults] = useState<Place[]>([])
  const [resultQuery, setResultQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [mapError, setMapError] = useState('')
  const [mapReady, setMapReady] = useState(false)
  const [mapLoading, setMapLoading] = useState(true)
  const [mapAttempt, setMapAttempt] = useState(0)
  useEffect(() => {
    current.current = props
  })

  function begin() {
    request.current.controller?.abort()
    clearTimeout(request.current.timer)
    const id = ++request.current.id
    const controller = new AbortController()
    request.current.controller = controller
    setBusy(true)
    current.current.working(true)
    setMessage('')
    return { id, controller }
  }
  function finish(id: number) {
    if (request.current.id === id) {
      setBusy(false)
      current.current.working(false)
    }
  }
  function choose(position: VenuePosition, address?: string) {
    request.current.controller?.abort()
    clearTimeout(request.current.timer)
    const id = ++request.current.id
    finish(id)
    current.current.change(position, address)
    setResults([])
    setMessage('Đã chọn vị trí. Kiểm tra lại địa chỉ đầy đủ trước khi lưu.')
  }
  function pick(position: VenuePosition) {
    if (current.current.disabled) return
    const { id, controller } = begin()
    current.current.change(position)
    setResults([])
    // Reverse only after a user click/drag finishes, never on map move/zoom.
    request.current.timer = setTimeout(() => {
      void requestJson<{ item: Place | null }>(
        `/venue-locations/reverse?${new URLSearchParams({ longitude: String(position.longitude), latitude: String(position.latitude) })}`,
        controller.signal,
      )
        .then(({ item }) => {
          if (request.current.id !== id) return
          if (item) {
            // Keep the exact pin; reverse results can refer to a nearby OSM object.
            current.current.change(position, item.address)
            setMessage(
              'Đã điền địa chỉ gần ghim. Hãy kiểm tra số nhà/hẻm trước khi lưu.',
            )
          } else
            setMessage(
              'Chưa tìm thấy địa chỉ ở ghim này. Nhập địa chỉ, rồi dùng nút đặt ghim ở giữa bản đồ để giữ địa chỉ đã nhập.',
            )
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted && request.current.id === id)
            setMessage(
              error instanceof Error
                ? error.message
                : 'Chưa tra được địa chỉ. Ghim vẫn được giữ.',
            )
        })
        .finally(() => finish(id))
    }, 1200)
  }
  async function search() {
    if (current.current.disabled || busy) return
    const query = current.current.address.trim()
    if (query.length < 3) {
      setMessage('Nhập ít nhất 3 ký tự địa chỉ trước khi tìm.')
      return
    }
    const { id, controller } = begin()
    setResults([])
    setResultQuery(query)
    try {
      const data = await requestJson<{ items: Place[] }>(
        `/venue-locations/search?${new URLSearchParams({ q: query })}`,
        controller.signal,
      )
      if (request.current.id !== id) return
      setResults(data.items)
      if (!data.items.length)
        setMessage(
          'Không tìm thấy địa chỉ. Thử thêm phường, tỉnh/thành hoặc chọn ghim trên bản đồ.',
        )
    } catch (error) {
      if (!controller.signal.aborted && request.current.id === id)
        setMessage(
          error instanceof Error ? error.message : 'Chưa tìm được địa chỉ.',
        )
    } finally {
      finish(id)
    }
  }

  useEffect(() => {
    let disposed = false
    let removeMap: (() => void) | undefined
    const activeRequest = request.current
    const working = current.current.working
    const loadingTimeout = setTimeout(() => {
      if (!disposed && !interactive.current) {
        setMapLoading(false)
        setMapError(
          'Bản đồ tải quá lâu. Kiểm tra kết nối mạng rồi bấm Thử tải lại bản đồ; dữ liệu đang nhập vẫn được giữ.',
        )
      }
    }, 12000)
    void import('leaflet')
      .then(({ map: createMap, marker: createMarker, divIcon, tileLayer }) => {
        if (disposed || !container.current) return
        const position = current.current.position
        const instance = createMap(container.current, {
          center: position
            ? [position.latitude, position.longitude]
            : [MAP_DEFAULT_CENTER[1], MAP_DEFAULT_CENTER[0]],
          zoom: position ? 16 : 10,
          minZoom: 2,
          maxZoom: 19,
          maxBounds: [
            [-85.0511, -180],
            [85.0511, 180],
          ],
          maxBoundsViscosity: 1,
        })
        removeMap = () => instance.remove()
        const pin = createMarker(
          position
            ? [position.latitude, position.longitude]
            : [MAP_DEFAULT_CENTER[1], MAP_DEFAULT_CENTER[0]],
          {
            draggable: false,
            icon: divIcon({
              className: 'venue-location-pin',
              html: '<span></span>',
              iconSize: [24, 30],
              iconAnchor: [12, 30],
            }),
            title: 'Vị trí cụm sân — kéo để điều chỉnh',
            alt: 'Ghim vị trí cụm sân',
          },
        )
        pin.dragging?.disable()
        const observer =
          typeof ResizeObserver !== 'undefined'
            ? new ResizeObserver(() => instance.invalidateSize({ pan: false }))
            : undefined
        observer?.observe(container.current)
        const frame = requestAnimationFrame(() =>
          instance.invalidateSize({ pan: false }),
        )
        removeMap = () => {
          cancelAnimationFrame(frame)
          observer?.disconnect()
          pin.remove()
          instance.remove()
        }
        map.current = instance
        marker.current = pin
        if (position) pin.addTo(instance)
        const select = (lng: number, lat: number) => {
          const longitude = Number(lng.toFixed(7)),
            latitude = Number(lat.toFixed(7))
          if (interactive.current) pick({ longitude, latitude })
        }
        instance.on('click', (event) =>
          select(event.latlng.lng, event.latlng.lat),
        )
        pin.on('dragend', () => {
          const point = pin.getLatLng()
          select(point.lng, point.lat)
        })
        const tiles = tileLayer(LOCATION_TILE_URL, {
          attribution: LOCATION_TILE_ATTRIBUTION,
          maxZoom: 19,
          noWrap: true,
        })
        tiles.on('tileload', () => {
          if (disposed) return
          interactive.current = true
          clearTimeout(loadingTimeout)
          setMapReady(true)
          setMapLoading(false)
          setMapError('')
        })
        tiles.on('tileerror', () => {
          if (disposed) return
          clearTimeout(loadingTimeout)
          setMapLoading(false)
          setMapError(
            'Chưa tải được một phần ảnh bản đồ. Kiểm tra kết nối mạng rồi bấm Thử tải lại bản đồ; thông tin đang nhập vẫn được giữ.',
          )
        })
        tiles.addTo(instance)
      })
      .catch((error: unknown) => {
        if (!disposed) {
          clearTimeout(loadingTimeout)
          removeMap?.()
          removeMap = undefined
          marker.current = null
          map.current = null
          setMapLoading(false)
          console.error(
            '[AdSpBooking] Failed to initialize the location map.',
            error,
          )
          setMapError(
            'Chưa mở được bản đồ. Bấm Thử tải lại bản đồ hoặc dùng Tìm địa chỉ để chọn vị trí.',
          )
        }
      })
    return () => {
      disposed = true
      clearTimeout(loadingTimeout)
      activeRequest.controller?.abort()
      clearTimeout(activeRequest.timer)
      ++activeRequest.id
      working(false)
      interactive.current = false
      removeMap?.()
      marker.current = null
      map.current = null
    }
    // Map event handlers use current props, not the initial form values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapAttempt])

  const longitude = props.position?.longitude,
    latitude = props.position?.latitude
  useEffect(() => {
    const instance = map.current,
      pin = marker.current
    if (!instance || !pin) return
    if (longitude !== undefined && latitude !== undefined)
      pin.setLatLng([latitude, longitude]).addTo(instance)
    else pin.remove()
    if (props.disabled || !mapReady) pin.dragging?.disable()
    else pin.dragging?.enable()
  }, [longitude, latitude, props.disabled, mapReady])

  const visibleResults = resultQuery === props.address.trim() ? results : []
  return (
    <section
      className="venue-location-section"
      aria-label="Chọn vị trí cụm sân"
    >
      <p className="auth-hint">
        Nhập địa chỉ ở trên rồi bấm Tìm địa chỉ. Chọn kết quả hoặc click/kéo
        ghim để xác định vị trí; không cần nhập kinh độ, vĩ độ.
      </p>
      <button
        type="button"
        className="button button-secondary"
        disabled={props.disabled || busy}
        onClick={() => void search()}
      >
        Tìm địa chỉ
      </button>
      {visibleResults.length > 0 && (
        <ul className="venue-location-results">
          {visibleResults.map((item, index) => (
            <li key={`${item.longitude}:${item.latitude}:${index}`}>
              <button
                type="button"
                disabled={props.disabled}
                onClick={() => {
                  choose(
                    { longitude: item.longitude, latitude: item.latitude },
                    item.address,
                  )
                  map.current?.flyTo([item.latitude, item.longitude], 16)
                }}
              >
                {item.address}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div
        ref={container}
        className="venue-location-picker"
        aria-label="Bản đồ chọn vị trí cụm sân"
      />
      {mapLoading && <p role="status">Đang tải bản đồ…</p>}
      {mapError && <p role="status">{mapError}</p>}
      {mapError && (
        <button
          type="button"
          className="button button-secondary"
          disabled={props.disabled || busy}
          onClick={() => {
            setMapReady(false)
            setMapLoading(true)
            setMapError('')
            setMapAttempt((value) => value + 1)
          }}
        >
          Thử tải lại bản đồ
        </button>
      )}
      <div className="managed-booking-actions">
        <button
          type="button"
          className="button button-secondary"
          disabled={props.disabled || busy || !mapReady}
          onClick={() => {
            const center = map.current?.getCenter()
            if (!center) {
              setMessage('Chưa mở được bản đồ. Hãy chọn một kết quả tìm kiếm.')
              return
            }
            choose({
              longitude: Number(center.lng.toFixed(7)),
              latitude: Number(center.lat.toFixed(7)),
            })
          }}
        >
          Đặt ghim ở giữa bản đồ, giữ địa chỉ đã nhập
        </button>
        {props.position && (
          <button
            type="button"
            className="button button-secondary"
            disabled={props.disabled || busy}
            onClick={() => {
              current.current.change(null)
              setMessage('Đã bỏ vị trí ghim.')
            }}
          >
            Bỏ ghim
          </button>
        )}
      </div>
      <p className="auth-hint">
        {props.position
          ? 'Đã có vị trí ghim; cụm sẽ xuất hiện trên bản đồ khi công khai.'
          : 'Chưa có vị trí ghim. Nếu chỉ lưu địa chỉ, cụm sẽ chưa xuất hiện trên bản đồ tổng quan.'}
      </p>
      {busy && <p role="status">Đang tra địa chỉ…</p>}
      {message && <p role="status">{message}</p>}
      <p className="auth-hint">
        Khi tìm/chọn ghim, địa chỉ hoặc vị trí cơ sở được gửi tới Nominatim. Dữ
        liệu ©{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
        >
          OpenStreetMap contributors (ODbL)
        </a>
        .{' '}
        <a
          href="https://operations.osmfoundation.org/policies/nominatim/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Chính sách sử dụng
        </a>
        .
      </p>
    </section>
  )
}
