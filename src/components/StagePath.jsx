import { useT } from '../lib/i18n.js'

// The stages of an island as a winding path of round buttons with up to three stars each. The one
// being played can be tapped. `before` (stars at the start of a session) marks stars just won.
export default function StagePath({ stages, current, before, onPlay }) {
  const t = useT()
  return (
    <ol className="stage-path" aria-label={t('Stages')}>
      {stages.map((s, i) => {
        const here = i === current
        const state = s.stars ? 'done' : here ? 'here' : 'ahead'
        const label = s.stars
          ? t('Stage {n}, {stars} of 3 stars', { n: i + 1, stars: s.stars })
          : t('Stage {n}, {done} of {total} words answered', { n: i + 1, done: s.done, total: s.words.length })
        const node = s.stars ? '✓' : i + 1
        return (
          <li key={i} className={`stage-stop is-${state}`}>
            {here && onPlay ? (
              <button type="button" className="stage-node" onClick={onPlay} aria-label={label}>
                {node}
              </button>
            ) : (
              <span className="stage-node" role="img" aria-label={label}>
                {node}
              </span>
            )}
            <span className="stage-stars" aria-hidden="true">
              {[0, 1, 2].map((k) => (
                <span key={k} className={k < s.stars ? `is-on ${before && k >= before[i] ? 'is-new' : ''}` : ''}>
                  ★
                </span>
              ))}
            </span>
            {here && (
              <span className="stage-count tabular" aria-hidden="true">
                {s.done}/{s.words.length}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
