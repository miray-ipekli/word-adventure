import { useT } from '../lib/i18n.js'
import { TOP_LEVEL } from '../lib/places.js'

// The level of the place where a mini game is played, on its first card, with the way to a better one.
export default function PlaceLevel({ place }) {
  const t = useT()
  if (!place) return null
  return (
    <div className="place-level">
      <span>
        <span className="place-stars" aria-hidden="true">
          {Array.from({ length: TOP_LEVEL }, (_, i) => (
            <i key={i} className={i < place.level ? 'is-on' : ''}>
              ★
            </i>
          ))}
        </span>{' '}
        {t('Level {n}', { n: place.level })}
      </span>
      {place.level < TOP_LEVEL && (
        <button type="button" className="btn btn-ghost" onClick={place.onImprove}>
          <span aria-hidden="true">🔨</span> {t('Improve this place')}
        </button>
      )}
    </div>
  )
}
