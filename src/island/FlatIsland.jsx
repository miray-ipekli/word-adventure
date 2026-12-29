import Parrot from '../components/Parrot.jsx'
import { useT } from '../lib/i18n.js'
import { MASCOT_NAME } from '../lib/mascot.js'
import { PARTS, REGIONS } from '../lib/village.js'
import { LAND_NAMES } from './buildings.js'

export const GAME_NAMES = { dive: 'Dive', falling: 'Crates', memory: 'Cards' }
export const GAME_ICONS = { dive: '🤿', falling: '📦', memory: '🃏' }

// The island without 3D, for devices that cannot draw it: the same places as buttons.
export default function FlatIsland({ plots, open, flags, stage, places, week, onWeek, onPlot, onGame, onMist, onPip }) {
  const t = useT()
  const place = (key, icon, name, go, extra = '') => (
    <button key={key} type="button" className={`plot-sign ${extra}`} onClick={go}>
      <span aria-hidden="true">{icon}</span> {name}
    </button>
  )
  return (
    <main className="flat-island">
      <button type="button" className="pip-tap" onClick={onPip}>
        <Parrot stage={stage} mood="idle" label={t('{name} the parrot', { name: MASCOT_NAME })} />
      </button>
      {week && (
        <p className="flat-week">
          {place('week', '⛵', `${t(week.theme.name)} ${week.won ? '✓' : `${week.tasks.filter((x) => x.done).length}/3`}`, onWeek, 'is-week')}
        </p>
      )}
      {REGIONS.map((r) => (
        <section key={r.id}>
          <h2>{t(LAND_NAMES[r.id])}</h2>
          {open.includes(r.id)
            ? plots.filter((p) => r.plots.includes(p.id)).map((p) => place(p.id, p.step === 4 ? (flags.includes(p.id) ? '🚩' : p.icon) : '🔨', `${p.name}${p.stage > 0 && p.stage < PARTS.length ? ` ${p.stage}/${PARTS.length}` : ''}${p.wish ? ' 💬' : ''}`, () => onPlot(p.id), p.step === 4 ? '' : 'is-empty'))
            : place(r.id, '☁️', t('In the mist'), () => onMist(r.id), 'is-mist')}
          {r.id === 'first' && [place('home', '🏠', t('Your home'), () => onPlot('home')), place('castle', '🏰', t('Castle'), () => onPlot('castle')), ...Object.keys(GAME_NAMES).map((id) => place(id, places[id] ? GAME_ICONS[id] : '🔧', `${t(GAME_NAMES[id])}${places[id] > 1 ? ` ${'★'.repeat(places[id])}` : ''}`, () => onGame(id), 'is-game'))]}
        </section>
      ))}
    </main>
  )
}
