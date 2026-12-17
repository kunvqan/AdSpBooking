import { useEffect, useRef, useState } from 'react'
import type { Map as MapInstance, Marker as MapMarker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { requestJson } from '../../lib/api'
import { usePreferences } from '../../lib/preferences.context'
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
  const { t } = usePreferences()
  const tRef = useRef(t)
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
    tRef.current = t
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
    setMessage(
      tRef.current(
        'Đã chọn vị trí. Kiểm tra lại địa chỉ đầy đủ trước khi lưu.',
        'Location selected. Please verify the full address before saving.',
      ),
    )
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
              tRef.current(
                'Đã điền địa chỉ gần ghim. Hãy kiểm tra số nhà/hẻm trước khi lưu.',
                'Filled nearby address for this pin. Please check street number/alley before saving.',
              ),
            )
          } else
            setMessage(
              tRef.current(
                'Chưa tìm thấy địa chỉ ở ghim này. Nhập địa chỉ, rồi dùng nút đặt ghim ở giữa bản đồ để giữ địa chỉ đã nhập.',
                'No address found at this pin. Type your address and use "Drop pin at map center" to keep it.',
              ),
            )
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted && request.current.id === id)
            setMessage(
              error instanceof Error
                ? error.message
                : tRef.current(
                    'Chưa tra được địa chỉ. Ghim vẫn được giữ.',
                    'Could not look up address. Your pin is still preserved.',
                  ),
            )
        })
        .finally(() => finish(id))
    }, 1200)
  }
  async function search() {
    if (current.current.disabled || busy) return
    const query = current.current.address.trim()
    if (query.length < 3) {
      setMessage(
        t(
          'Nhập ít nhất 3 ký tự địa chỉ trước khi tìm.',
          'Enter at least 3 characters of the address to search.',
        ),
      )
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
          tRef.current(
            'Không tìm thấy địa chỉ. Thử thêm phường, tỉnh/thành hoặc chọn ghim trên bản đồ.',
            'No address found. Try adding ward, province/city, or drop a pin on the map.',
          ),
        )
    } catch (error) {
      if (!controller.signal.aborted && request.current.id === id)
        setMessage(
          error instanceof Error
            ? error.message
            : tRef.current(
                'Chưa tìm được địa chỉ.',
                'Unable to search address.',
              ),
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
          tRef.current(
            'Bản đồ tải quá lâu. Kiểm tra kết nối mạng rồi bấm Thử tải lại bản đồ; dữ liệu đang nhập vẫn được giữ.',
            'Map took too long to load. Check your connection and retry; your form input will be kept.',
          ),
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
            title: tRef.current(
              'Vị trí cụm sân — kéo để điều chỉnh',
              'Venue location — drag to adjust',
            ),
            alt: tRef.current('Ghim vị trí cụm sân', 'Venue location pin'),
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
            tRef.current(
              'Chưa tải được một phần ảnh bản đồ. Kiểm tra kết nối mạng rồi bấm Thử tải lại bản đồ; thông tin đang nhập vẫn được giữ.',
              'Some map tiles failed to load. Check your connection and retry; your form data is kept.',
            ),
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
            tRef.current(
              'Chưa mở được bản đồ. Bấm Thử tải lại bản đồ hoặc dùng Tìm địa chỉ để chọn vị trí.',
              'Could not initialize map. Retry loading or use Address Search to pick a location.',
            ),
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
      aria-label={t('Chọn vị trí cụm sân', 'Pick venue location')}
    >
      <p className="auth-hint">
        {t(
          'Nhập địa chỉ ở trên rồi bấm Tìm địa chỉ. Chọn kết quả hoặc click/kéo ghim để xác định vị trí; không cần nhập kinh độ, vĩ độ.',
          'Enter the address above and click Search Address. Choose a result or click/drag the map pin — no need to type coordinates manually.',
        )}
      </p>
      <button
        type="button"
        className="button button-secondary"
        disabled={props.disabled || busy}
        onClick={() => void search()}
      >
        {t('Tìm địa chỉ', 'Search Address')}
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
        aria-label={t('Bản đồ chọn vị trí cụm sân', 'Venue location map picker')}
      />
      {mapLoading && (
        <p role="status">{t('Đang tải bản đồ…', 'Loading map…')}</p>
      )}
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
          {t('Thử tải lại bản đồ', 'Retry loading map')}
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
              setMessage(
                t(
                  'Chưa mở được bản đồ. Hãy chọn một kết quả tìm kiếm.',
                  'Map is not ready yet. Please select a search result.',
                ),
              )
              return
            }
            choose({
              longitude: Number(center.lng.toFixed(7)),
              latitude: Number(center.lat.toFixed(7)),
            })
          }}
        >
          {t(
            'Đặt ghim ở giữa bản đồ, giữ địa chỉ đã nhập',
            'Drop pin at map center, keep typed address',
          )}
        </button>
        {props.position && (
          <button
            type="button"
            className="button button-secondary"
            disabled={props.disabled || busy}
            onClick={() => {
              current.current.change(null)
              setMessage(t('Đã bỏ vị trí ghim.', 'Map pin removed.'))
            }}
          >
            {t('Bỏ ghim', 'Remove pin')}
          </button>
        )}
      </div>
      <p className="auth-hint">
        {props.position
          ? t(
              'Đã có vị trí ghim; cụm sẽ xuất hiện trên bản đồ khi công khai.',
              'Pin location set; this venue will appear on the public map once published.',
            )
          : t(
              'Chưa có vị trí ghim. Nếu chỉ lưu địa chỉ, cụm sẽ chưa xuất hiện trên bản đồ tổng quan.',
              'No map pin set. Saving only text address will not show this venue on the map.',
            )}
      </p>
      {busy && <p role="status">{t('Đang tra địa chỉ…', 'Looking up address…')}</p>}
      {message && <p role="status">{message}</p>}
      <p className="auth-hint">
        {t(
          'Khi tìm/chọn ghim, địa chỉ hoặc vị trí cơ sở được gửi tới Nominatim. Dữ liệu © ',
          'When searching/pinning, the address or coordinates are sent to Nominatim. Data © ',
        )}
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
          {t('Chính sách sử dụng', 'Usage Policy')}
        </a>
        .
      </p>
    </section>
  )
}
