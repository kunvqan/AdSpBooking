import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { imageUrl } from './api'
import type { VenueSummary } from './types'
import { usePreferences } from '../../lib/preferences.context'

export function CourtArtwork({ variant = 0 }: { variant?: number }) {
  return (
    <div className={`court-artwork artwork-${variant % 2}`} aria-hidden="true">
      <span className="artwork-orbit" />
      <svg viewBox="0 0 360 220" fill="none">
        <g
          transform="translate(66 25) rotate(-13 115 85)"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path fill="currentColor" fillOpacity=".06" d="M0 0h230v170H0z" />
          <path d="M0 0h230v170H0zM0 85h230M20 0v170M210 0v170M20 38h190M20 132h190M115 0v38M115 132v38" />
          <path strokeWidth="3" d="M-9 85h248" />
        </g>
        <circle cx="290" cy="167" r="13" fill="currentColor" fillOpacity=".2" />
        <path
          d="m287 147 4-28 21 11-21 20Zm-4 0 2-30m7 30 14-26"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export function VenueCard({
  venue,
  returnTo,
}: {
  venue: VenueSummary
  returnTo: string
}) {
  const { t } = usePreferences()
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const cover = venue.coverImageUrl ? imageUrl(venue.coverImageUrl) : null
  return (
    <article className="venue-card">
      <Link
        className="venue-card-art"
        to={`/venues/${venue.id}`}
        state={{ from: returnTo }}
        aria-label={`Xem chi tiết ${venue.name}`}
      >
        {cover && cover !== failedImage ? (
          <img
            key={cover}
            className="venue-card-image"
            src={cover}
            alt={venue.name}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(cover)}
          />
        ) : (
          <CourtArtwork variant={venue.id} />
        )}
        <span className="sport-tag">
          <Icon name="court" />
          {t('Cầu lông', 'Badminton')}
        </span>
      </Link>
      <div className="venue-card-body">
        <div className="card-title-row">
          <h3>
            <Link to={`/venues/${venue.id}`} state={{ from: returnTo }}>
              {venue.name}
            </Link>
          </h3>
          <span className="venue-number" aria-hidden="true">
            {String(venue.id).padStart(2, '0')}
          </span>
        </div>
        <p className="address">
          <Icon name="pin" />
          <span>{venue.address}</span>
        </p>
        <div className="venue-card-meta">
          <span>
            <strong>{venue.courtCount}</strong> {t('sân', 'courts')}
          </span>
          <span className="active-count">
            <span className="status-dot" />
            {venue.activeCourtCount} {t('sân đang hoạt động', 'active')}
          </span>
        </div>
        <Link
          className="card-link"
          to={`/venues/${venue.id}`}
          state={{ from: returnTo }}
          aria-label={t(`Xem chi tiết ${venue.name}`, `View details for ${venue.name}`)}
        >
          {t('Xem chi tiết', 'View details')}
          <Icon name="arrow" />
        </Link>
      </div>
    </article>
  )
}
