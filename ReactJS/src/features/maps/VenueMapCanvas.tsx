import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Map, Marker, Popup, NavigationControl, LngLatBounds } from './maplibre'
import {
  MAP_DEFAULT_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_STYLE_URL,
} from './map.config'
import { readBounds } from './map-state'
import { googleMapsUrl } from './google-maps'
import type { VenueMapItem } from '../venues/types'
import { usePreferences } from '../../lib/preferences.context'

type Props = {
  venues: VenueMapItem[]
  selectedId: number | null
  onSelect: (id: number | null) => void
  onBounds: (bounds: string) => void
  returnTo: string
  queryKey: string
  bounds: string
}

export function VenueMapCanvas(props: Props) {
  const container = useRef<HTMLDivElement>(null)
  const instance = useRef<Map | null>(null)
  const callbacks = useRef(props)
  const lastFit = useRef<string | null>(null)
  const navigate = useNavigate()
  const { t } = usePreferences()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  useEffect(() => {
    callbacks.current = props
  }, [props])

  useEffect(() => {
    if (!container.current) return
    let map: Map | undefined
    let disposed = false
    lastFit.current = null
    const timer = window.setTimeout(() => {
      if (!disposed) setState('error')
    }, 15000)
    try {
      // Fit result bounds after construction. Full-world maxBounds during
      // initialization produces an invalid transform in MapLibre 6.16.
      map = new Map({
        container: container.current,
        style: MAP_STYLE_URL,
        center: MAP_DEFAULT_CENTER,
        zoom: MAP_DEFAULT_ZOOM,
        minZoom: 2,
        renderWorldCopies: false,
      })
      instance.current = map
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      const ready = () => {
        if (!disposed) {
          window.clearTimeout(timer)
          setState('ready')
        }
      }
      map.on('load', ready)
      map.on('idle', () => {
        if (map?.isStyleLoaded()) ready()
      })
      map.on('error', () => {
        if (!disposed) setState('error')
      })
      map.on('moveend', () => {
        if (!map || disposed) return
        const b = map.getBounds()
        const west = Math.max(-180, b.getWest()),
          east = Math.min(180, b.getEast())
        const south = Math.max(-85.05112878, b.getSouth()),
          north = Math.min(85.05112878, b.getNorth())
        if (west < east && south < north)
          callbacks.current.onBounds(
            [west, south, east, north].map((v) => v.toFixed(7)).join(','),
          )
      })
      const resize = new ResizeObserver(() => map?.resize())
      resize.observe(container.current)
      return () => {
        disposed = true
        window.clearTimeout(timer)
        resize.disconnect()
        instance.current = null
        map?.remove()
      }
    } catch {
      window.clearTimeout(timer)
      instance.current = null
      map?.remove()
      container.current.replaceChildren()
      queueMicrotask(() => {
        if (!disposed) setState('error')
      })
      return () => {
        disposed = true
      }
    }
  }, [attempt])

  useEffect(() => {
    const map = instance.current
    if (!map) return
    const key = props.queryKey
    if (lastFit.current !== key) {
      const bounds = readBounds(props.bounds)
      if (bounds) {
        map.fitBounds(
          [
            [bounds[0], bounds[1]],
            [bounds[2], bounds[3]],
          ],
          { padding: 0, duration: 0, maxZoom: 17 },
        )
        lastFit.current = key
      } else if (props.venues.length) {
        const extent = new LngLatBounds()
        props.venues.forEach((venue) =>
          extent.extend([venue.kinhDo, venue.viDo]),
        )
        map.fitBounds(extent, { padding: 70, maxZoom: 14, duration: 0 })
        lastFit.current = key
      }
    }
    let disposed = false
    const popups: Popup[] = []
    const markers = props.venues.map((venue, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'venue-map-marker'
      button.setAttribute('aria-label', `${t('Chọn ghim', 'Select pin')} ${venue.name}`)
      button.setAttribute('aria-pressed', String(props.selectedId === venue.id))
      const number = document.createElement('span')
      number.textContent = String(index + 1)
      button.append(number)
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        callbacks.current.onSelect(venue.id)
      })
      const marker = new Marker({ element: button, anchor: 'bottom' })
        .setLngLat([venue.kinhDo, venue.viDo])
        .addTo(map)
      if (venue.id === props.selectedId) {
        const content = document.createElement('section')
        content.className = 'venue-map-popup'
        content.setAttribute('aria-label', `${t('Thông tin', 'Details for')} ${venue.name}`)
        const tag = document.createElement('span')
        tag.className = 'venue-map-sport'
        tag.textContent = t('Cầu lông', 'Badminton')
        const title = document.createElement('h2')
        title.textContent = venue.name
        const address = document.createElement('p')
        address.textContent = venue.address
        const meta = document.createElement('p')
        meta.className = 'venue-map-popup-meta'
        meta.textContent = `${venue.courtCount} ${t('sân', 'courts')} · ${venue.activeCourtCount} ${t('đang hoạt động', 'active')}`
        const hours = document.createElement('p')
        hours.textContent = `${venue.opensAt} – ${venue.closesAt} · ${t('Giờ Việt Nam', 'Vietnam Time')}`
        const actions = document.createElement('div')
        actions.className = 'venue-map-popup-actions'
        for (const [path, label] of [
          [`/venues/${venue.id}`, t('Xem chi tiết', 'View details')],
          [`/venues/${venue.id}/booking`, t('Đặt sân →', 'Book court →')],
        ]) {
          const link = document.createElement('a')
          link.href = path
          link.textContent = label
          if (path.endsWith('/booking') && venue.activeCourtCount === 0)
            continue
          link.addEventListener('click', (event) => {
            event.stopPropagation()
            if (
              event.button !== 0 ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              event.altKey
            )
              return
            event.preventDefault()
            navigate(path, { state: { from: callbacks.current.returnTo } })
          })
          actions.append(link)
        }
        const googleMaps = document.createElement('a')
        googleMaps.href = googleMapsUrl(venue)
        googleMaps.target = '_blank'
        googleMaps.rel = 'noopener noreferrer'
        googleMaps.textContent = t('Mở Google Maps ↗', 'Open Google Maps ↗')
        googleMaps.setAttribute(
          'aria-label',
          t(
            `Mở ${venue.name} trên Google Maps (tab mới)`,
            `Open ${venue.name} on Google Maps (new tab)`,
          ),
        )
        googleMaps.addEventListener('click', (event) => event.stopPropagation())
        actions.append(googleMaps)
        content.append(tag, title, address, meta, hours, actions)
        const popup = new Popup({
          offset: 42,
          maxWidth: '290px',
          focusAfterOpen: false,
          closeOnClick: true,
        })
          .setLngLat([venue.kinhDo, venue.viDo])
          .setDOMContent(content)
          .addTo(map)
        popup.on('close', () => {
          // Map.remove() also closes popups while React is leaving this page.
          // Do not let that cleanup navigate back to the old map URL.
          if (
            !disposed &&
            instance.current === map &&
            container.current?.isConnected
          )
            callbacks.current.onSelect(null)
        })
        popups.push(popup)
        if (!map.getBounds().contains([venue.kinhDo, venue.viDo]))
          map.easeTo({ center: [venue.kinhDo, venue.viDo], duration: 0 })
      }
      return marker
    })
    return () => {
      disposed = true
      popups.forEach((popup) => popup.remove())
      markers.forEach((marker) => marker.remove())
    }
  }, [
    props.venues,
    props.selectedId,
    props.queryKey,
    props.bounds,
    navigate,
    attempt,
    state,
    t,
  ])

  return (
    <div className="venue-map-canvas-shell">
      <div
        ref={container}
        className="venue-map-canvas"
        aria-label={t('Bản đồ vị trí các cụm sân', 'Badminton venue map')}
      />
      {state === 'loading' && (
        <div className="venue-map-loading" role="status">
          {t('Đang tải bản đồ…', 'Loading map…')}
        </div>
      )}
      {state === 'error' && (
        <div className="venue-map-error" role="status">
          <strong>
            {t('Chưa tải được bản đồ đầy đủ.', 'Could not fully load the map.')}
          </strong>
          <p>
            {t(
              'Kiểm tra kết nối hoặc hỗ trợ WebGL. Bạn vẫn có thể xem chi tiết và đặt sân từ danh sách bên cạnh.',
              'Check your connection or WebGL support. You can still browse details and book from the list beside the map.',
            )}
          </p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setState('loading')
              setAttempt((v) => v + 1)
            }}
          >
            {t('Thử tải lại bản đồ', 'Retry loading map')}
          </button>
        </div>
      )}
    </div>
  )
}
